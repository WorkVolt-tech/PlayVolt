-- Pin & Spin migration 038: Speed Points now plays like Timed Reveal, with points.
-- Each code: everyone submits one guess at a time on a 3-minute clock (up to 4 guesses). All
-- guesses and clues reveal together when everyone has submitted or the clock runs out; a missed
-- clock uses that guess. Whoever cracks the code in a reveal scores by who sent the winning guess
-- first: 10, 7, 5, 3, then 1 (no bonus). A code ends when someone cracks it or after the 4th reveal
-- (no points); its answer shows for 8 seconds, then a new code starts. First to 60 points
-- (checked when a code ends) wins: most points, then less total time to send winning guesses;
-- an exact tie shares the win. Safety stop: after code 30 the leader wins.
-- Replaces migration 036's speed functions (same tables, plus a guess step per code). Rooms keep
-- `round` = code number; the snapshot shows `round` = guess step (like Timed Reveal) and
-- `codeNo` = code number. pin_and_spin_api, pin_and_spin_advance and the admin view are unchanged.
-- Safe to run more than once.
alter table public.pin_and_spin_speed_rounds add column if not exists step integer not null default 1;
alter table public.pin_and_spin_speed_rounds add column if not exists step_started_at timestamptz;
alter table public.pin_and_spin_speed_guesses alter column colors drop not null;
alter table public.pin_and_spin_speed_guesses alter column pins drop not null;
alter table public.pin_and_spin_speed_guesses alter column spins drop not null;

-- Points for one solve, by who sent the winning guess first in that reveal.
create or replace function public.pin_and_spin_speed_points(place integer, guesses integer)
returns integer language sql immutable set search_path = '' as $$
  select case place when 1 then 10 when 2 then 7 when 3 then 5 when 4 then 3 else 1 end;
$$;

-- A new code: 4 balls from the room's colors (6, or 8 with 4+ players); guess 1's clock starts.
create or replace function public.pin_and_spin_speed_new_round(rid uuid, round_no integer)
returns void language plpgsql set search_path = '' as $$
declare r public.pin_and_spin_rooms; code integer[]; stamp timestamptz := clock_timestamp();
begin
  select * into r from public.pin_and_spin_rooms where id = rid;
  select array_agg(floor(random() * r.colors)::integer) into code from generate_series(1, 4);
  insert into public.pin_and_spin_speed_rounds(room_id, puzzle, round, secret, started_at, deadline, step, step_started_at)
    values (rid, r.puzzle, round_no, code, stamp, stamp + interval '3 minutes', 1, stamp)
    on conflict (room_id, puzzle, round) do nothing;
  update public.pin_and_spin_rooms set round = round_no, slots = 4, secret = null, deadline = null, turn_id = null
    where id = rid;
end;
$$;

-- One sealed guess for the current step. Clues stay hidden until the reveal.
create or replace function public.pin_and_spin_speed_guess(rid uuid, pid uuid, data jsonb)
returns void language plpgsql set search_path = '' as $$
declare r public.pin_and_spin_rooms; rd public.pin_and_spin_speed_rounds; choices integer[]; score integer[];
begin
  select * into r from public.pin_and_spin_rooms where id = rid;
  -- A late or repeated request changes nothing (the player just gets the current state).
  if r.status <> 'playing' or (data->>'puzzle')::integer is distinct from r.puzzle
     or (data->>'round')::integer is distinct from r.round then return; end if;
  select * into rd from public.pin_and_spin_speed_rounds where room_id = rid and puzzle = r.puzzle and round = r.round;
  if not found or rd.ended_at is not null or rd.deadline <= clock_timestamp()
     or (data->>'attempt')::integer is distinct from rd.step then return; end if;
  if exists (select 1 from public.pin_and_spin_speed_guesses where room_id = rid and puzzle = r.puzzle
     and round = r.round and player_id = pid and attempt = rd.step) then return; end if;
  if jsonb_typeof(data->'colors') is distinct from 'array' or jsonb_array_length(data->'colors') <> 4 then
    raise exception 'Choose 4 colors';
  end if;
  select array_agg(value::integer) into choices from jsonb_array_elements_text(data->'colors');
  if exists (select 1 from unnest(choices) c where c is null or c < 0 or c >= r.colors) then raise exception 'Invalid color'; end if;
  score := public.pin_and_spin_score(rd.secret, choices);
  insert into public.pin_and_spin_speed_guesses(room_id, puzzle, round, player_id, attempt, colors, pins, spins, submitted_at)
    values (rid, r.puzzle, r.round, pid, rd.step, choices, score[1], score[2], clock_timestamp());
end;
$$;

-- Reveals a step (everyone submitted, or time up), scores the solvers, ends the code, finishes
-- the match at 60 points, and starts the next code after the 8-second review.
create or replace function public.pin_and_spin_speed_advance(rid uuid)
returns void language plpgsql set search_path = '' as $$
declare r public.pin_and_spin_rooms; rd public.pin_and_spin_speed_rounds; top integer; wins uuid[]; solvers integer;
begin
  select * into r from public.pin_and_spin_rooms where id = rid;
  if r.status <> 'playing' then return; end if;
  select * into rd from public.pin_and_spin_speed_rounds where room_id = rid and puzzle = r.puzzle and round = r.round;
  if not found then perform public.pin_and_spin_speed_new_round(rid, greatest(r.round, 1)); return; end if;
  if rd.ended_at is null then
    if rd.deadline > clock_timestamp() and exists (
      select 1 from public.pin_and_spin_players p where p.room_id = rid and p.active
        and not exists (select 1 from public.pin_and_spin_speed_guesses g where g.room_id = rid and g.puzzle = r.puzzle
          and g.round = r.round and g.player_id = p.id and g.attempt = rd.step)
    ) then return; end if;
    -- Reveal. A missed clock uses that guess (an empty row, as in Timed Reveal).
    insert into public.pin_and_spin_speed_guesses(room_id, puzzle, round, player_id, attempt, submitted_at)
      select rid, r.puzzle, r.round, p.id, rd.step, least(clock_timestamp(), rd.deadline)
      from public.pin_and_spin_players p where p.room_id = rid and p.active
      on conflict (room_id, puzzle, round, player_id, attempt) do nothing;
    insert into public.pin_and_spin_speed_solves(room_id, puzzle, round, player_id, place, guesses, solve_ms, points)
      select rid, r.puzzle, r.round, x.player_id, x.place, rd.step, x.ms, public.pin_and_spin_speed_points(x.place, rd.step)
      from (select g.player_id, row_number() over (order by g.submitted_at, p.seat)::integer place,
              greatest(0, (extract(epoch from (g.submitted_at - coalesce(rd.step_started_at, rd.started_at))) * 1000))::integer ms
            from public.pin_and_spin_speed_guesses g join public.pin_and_spin_players p on p.id = g.player_id and p.active
            where g.room_id = rid and g.puzzle = r.puzzle and g.round = r.round and g.attempt = rd.step and g.pins = 4) x
      on conflict (room_id, puzzle, round, player_id) do nothing;
    get diagnostics solvers = row_count;
    if solvers = 0 and rd.step < 4 then
      update public.pin_and_spin_speed_rounds set step = rd.step + 1, step_started_at = clock_timestamp(),
        deadline = clock_timestamp() + interval '3 minutes'
        where room_id = rid and puzzle = r.puzzle and round = r.round;
      return;
    end if;
    update public.pin_and_spin_speed_rounds set ended_at = least(clock_timestamp(), rd.deadline)
      where room_id = rid and puzzle = r.puzzle and round = r.round;
    select max(t.points) into top from public.pin_and_spin_speed_totals(rid, r.puzzle) t;
    if coalesce(top, 0) >= 60 or r.round >= 30 then
      select array_agg(x.player_id) into wins from (
        select t.player_id, t.points, dense_rank() over (order by t.points desc, t.total_ms) place
        from public.pin_and_spin_speed_totals(rid, r.puzzle) t
      ) x where x.place = 1 and x.points > 0;
      update public.pin_and_spin_rooms set status = 'finished', winners = coalesce(wins, '{}'), deadline = null where id = rid;
    end if;
    return;
  end if;
  if clock_timestamp() >= rd.ended_at + interval '8 seconds' then
    perform public.pin_and_spin_speed_new_round(rid, r.round + 1);
  end if;
end;
$$;

-- What a phone (pid) or the TV (pid null) sees: like Timed Reveal. Everyone's revealed guesses
-- with clues; your own sealed guess without clues; nobody else's sealed guess.
create or replace function public.pin_and_spin_speed_view(rid uuid, pid uuid, snapshot jsonb)
returns jsonb language plpgsql stable set search_path = '' as $$
declare r public.pin_and_spin_rooms; rd public.pin_and_spin_speed_rounds; over boolean; sent boolean;
begin
  select * into r from public.pin_and_spin_rooms where id = rid;
  if snapshot->>'status' = 'lobby' then return snapshot || jsonb_build_object('target', 60); end if;
  select * into rd from public.pin_and_spin_speed_rounds where room_id = rid and puzzle = r.puzzle and round = r.round;
  over := rd.ended_at is not null or r.status <> 'playing';
  sent := exists (select 1 from public.pin_and_spin_speed_guesses where room_id = rid and puzzle = r.puzzle
    and round = r.round and player_id = pid and attempt = rd.step);
  return snapshot || jsonb_build_object(
    'target', 60, 'codeNo', r.round, 'round', coalesce(rd.step, 1), 'stage', r.round, 'slots', 4, 'colors', r.colors,
    'deadline', case when not over then rd.deadline end,
    'roundEndedAt', rd.ended_at,
    'nextRoundAt', case when r.status = 'playing' and rd.ended_at is not null then rd.ended_at + interval '8 seconds' end,
    'runState', case when over then 'review' when sent then 'submitted' else 'racing' end,
    'answer', case when over then to_jsonb(rd.secret) end,
    'players', coalesce((select jsonb_agg(p.value || jsonb_build_object(
        'submitted', exists (select 1 from public.pin_and_spin_speed_guesses g where g.room_id = rid and g.puzzle = r.puzzle
          and g.round = r.round and g.attempt = rd.step and g.player_id = (p.value->>'id')::uuid and not over),
        'submittedCount', (select count(*) from public.pin_and_spin_speed_guesses g where g.room_id = rid and g.puzzle = r.puzzle
          and g.round = r.round and g.player_id = (p.value->>'id')::uuid),
        'speed', jsonb_build_object(
        'points', coalesce((select sum(s.points) from public.pin_and_spin_speed_solves s
          where s.room_id = rid and s.puzzle = r.puzzle and s.player_id = (p.value->>'id')::uuid), 0),
        'totalMs', coalesce((select sum(s.solve_ms) from public.pin_and_spin_speed_solves s
          where s.room_id = rid and s.puzzle = r.puzzle and s.player_id = (p.value->>'id')::uuid), 0),
        'place', (select s.place from public.pin_and_spin_speed_solves s
          where s.room_id = rid and s.puzzle = r.puzzle and s.round = r.round and s.player_id = (p.value->>'id')::uuid),
        'roundPoints', (select s.points from public.pin_and_spin_speed_solves s
          where s.room_id = rid and s.puzzle = r.puzzle and s.round = r.round and s.player_id = (p.value->>'id')::uuid)
      )) order by p.n) from jsonb_array_elements(snapshot->'players') with ordinality p(value, n)), '[]'::jsonb),
    'guesses', coalesce((select jsonb_agg(jsonb_build_object('playerId', g.player_id, 'stage', g.round, 'attempt', g.attempt,
        'colors', g.colors,
        'pins', case when g.attempt < rd.step or over then g.pins end,
        'spins', case when g.attempt < rd.step or over then g.spins end,
        'revealed', g.attempt < rd.step or over) order by g.attempt, g.submitted_at)
      from public.pin_and_spin_speed_guesses g
      where g.room_id = rid and g.puzzle = r.puzzle and g.round = r.round
        and (g.attempt < rd.step or over or (pid is not null and g.player_id = pid))), '[]'::jsonb),
    'speedRounds', coalesce((select jsonb_agg(jsonb_build_object('round', x.round, 'answer', x.secret, 'guesses', x.step,
        'solves', coalesce((select jsonb_agg(jsonb_build_object('playerId', s.player_id, 'place', s.place, 'points', s.points,
            'guesses', s.guesses, 'ms', s.solve_ms) order by s.place)
          from public.pin_and_spin_speed_solves s where s.room_id = rid and s.puzzle = r.puzzle and s.round = x.round), '[]'::jsonb))
        order by x.round desc)
      from public.pin_and_spin_speed_rounds x where x.room_id = rid and x.puzzle = r.puzzle and x.ended_at is not null), '[]'::jsonb)
  );
end;
$$;

revoke all on function public.pin_and_spin_speed_points(integer, integer), public.pin_and_spin_speed_new_round(uuid, integer),
  public.pin_and_spin_speed_guess(uuid, uuid, jsonb), public.pin_and_spin_speed_advance(uuid),
  public.pin_and_spin_speed_view(uuid, uuid, jsonb) from public, anon, authenticated;
grant execute on function public.pin_and_spin_speed_points(integer, integer), public.pin_and_spin_speed_new_round(uuid, integer),
  public.pin_and_spin_speed_guess(uuid, uuid, jsonb), public.pin_and_spin_speed_advance(uuid),
  public.pin_and_spin_speed_view(uuid, uuid, jsonb) to service_role;
