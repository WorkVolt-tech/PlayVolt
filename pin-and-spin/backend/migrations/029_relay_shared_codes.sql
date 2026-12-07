-- Finish Relay timeouts without colliding with the players.wins column.
-- New matches share stage secrets; active legacy matches keep their original code.
-- Only teammates see live clues, even on a shared TV.
create or replace function public.pin_and_spin_rally_start(rid uuid) returns void
language plpgsql set search_path='' as $$
declare r public.pin_and_spin_rooms; s integer; code integer[]; stamp timestamptz:=clock_timestamp();
begin
 select * into r from public.pin_and_spin_rooms where id=rid;
 for s in 1..4 loop
   if s=1 then
     select array_agg(c) into code from (select c from generate_series(0,5) c order by random() limit 4) x;
   else
     loop
       select array_agg(floor(random()*6)::integer) into code from generate_series(1,case when s=2 then 4 when s=3 then 5 else 6 end);
       exit when s<>2 or (select count(distinct c) from unnest(code) c)<4;
     end loop;
   end if;
   insert into public.pin_and_spin_rally_codes(room_id,puzzle,stage,secret)
     values(rid,r.puzzle,s,code);
 end loop;
 if r.mode='relay' then
   insert into public.pin_and_spin_relay_members(room_id,puzzle,player_id,team,anchor)
   select rid,r.puzzle,id,team,first_value(id) over(partition by team order by seat)
   from (select id,seat,((row_number() over(order by seat)-1)%2)::integer team
     from public.pin_and_spin_players where room_id=rid and active) roster;
 end if;
 insert into public.pin_and_spin_rally_runs(room_id,puzzle,player_id,deadline,started_at)
 select rid,r.puzzle,id,stamp+interval '3 minutes',stamp from public.pin_and_spin_players where room_id=rid and active
 and (r.mode<>'relay' or id in (select anchor from public.pin_and_spin_relay_members where room_id=rid and puzzle=r.puzzle));
 update public.pin_and_spin_rooms set colors=6,slots=4,secret=null,deadline=null,turn_id=null where id=rid;
end; $$;

create or replace function public.pin_and_spin_rally_advance(rid uuid) returns void
language plpgsql set search_path='' as $$
declare r public.pin_and_spin_rooms; winner_ids uuid[];
begin
 select * into r from public.pin_and_spin_rooms where id=rid;
 if r.status<>'playing' then return; end if;
 update public.pin_and_spin_rally_runs x set state='out',deadline=null
 where x.room_id=rid and x.puzzle=r.puzzle and x.state='racing' and
 (x.deadline<=clock_timestamp() or not exists(select 1 from public.pin_and_spin_players p where p.active and
   ((r.mode<>'relay' and p.id=x.player_id) or
    (r.mode='relay' and exists(select 1 from public.pin_and_spin_relay_members m
     where m.room_id=rid and m.puzzle=r.puzzle and m.anchor=x.player_id and m.player_id=p.id)))));
 if not exists(select 1 from public.pin_and_spin_rally_runs where room_id=rid and puzzle=r.puzzle and state='racing') then
   -- Equal results share the win. Zero solved codes is a no-winner match.
   select array_agg(player_id) into winner_ids from (
     select x.player_id,x.completed, dense_rank() over(order by x.completed desc,x.total_guesses,x.progress_at-x.started_at) place
     from public.pin_and_spin_rally_runs x join public.pin_and_spin_players p on p.id=x.player_id
     where x.room_id=rid and x.puzzle=r.puzzle and (p.active or (r.mode='relay' and exists (select 1 from public.pin_and_spin_relay_members m join public.pin_and_spin_players member on member.id=m.player_id and member.active where m.room_id=rid and m.puzzle=r.puzzle and m.anchor=x.player_id)))
   ) ranked where place=1 and completed>0;
   if r.mode='relay' then
     select array_agg(m.player_id) into winner_ids from public.pin_and_spin_relay_members m
     join public.pin_and_spin_players p on p.id=m.player_id and p.active
     where m.room_id=rid and m.puzzle=r.puzzle and m.anchor=any(winner_ids);
   end if;
   update public.pin_and_spin_rooms set status='finished',winners=coalesce(winner_ids,'{}') where id=rid;
 end if;
end; $$;

create or replace function public.pin_and_spin_rally_guess(rid uuid,pid uuid,data jsonb) returns void
language plpgsql set search_path='' as $$
declare r public.pin_and_spin_rooms; run public.pin_and_spin_rally_runs; code integer[]; choices integer[]; score integer[]; a integer; stamp timestamptz;
begin
 select * into r from public.pin_and_spin_rooms where id=rid;
 select * into run from public.pin_and_spin_rally_runs where room_id=rid and puzzle=r.puzzle and player_id=pid;
 if r.status<>'playing' or run.state<>'racing' or run.deadline<=clock_timestamp() or
 (data->>'puzzle')::integer is distinct from r.puzzle or (data->>'stage')::integer is distinct from run.stage then return; end if;
 select count(*)+1 into a from public.pin_and_spin_rally_guesses where room_id=rid and puzzle=r.puzzle and player_id=pid and stage=run.stage;
 if a>6 or (data->>'attempt')::integer is distinct from a then return; end if;
 select case when r.mode='relay' and exists(select 1 from public.pin_and_spin_relay_members
   where room_id=rid and puzzle=r.puzzle and player_id=pid and team=1) then coalesce(relay_secret,secret) else secret end
   into code from public.pin_and_spin_rally_codes where room_id=rid and puzzle=r.puzzle and stage=run.stage;
 if jsonb_typeof(data->'colors') is distinct from 'array' or jsonb_array_length(data->'colors')<>cardinality(code) then raise exception 'Fill every slot'; end if;
 select array_agg(value::integer) into choices from jsonb_array_elements_text(data->'colors');
 if exists(select 1 from unnest(choices) c where c is null or c<0 or c>5) then raise exception 'Invalid color'; end if;
 score:=public.pin_and_spin_score(code,choices); stamp:=clock_timestamp();
 insert into public.pin_and_spin_rally_guesses values(rid,r.puzzle,pid,run.stage,a,choices,score[1],score[2]);
 update public.pin_and_spin_rally_runs set total_guesses=total_guesses+1 where room_id=rid and puzzle=r.puzzle and player_id=pid;
 if score[1]=cardinality(code) then
   update public.pin_and_spin_rally_runs set completed=run.stage,progress_at=stamp,
     stage=least(4,run.stage+1),state=case when run.stage=4 then 'finished' else 'racing' end,
     deadline=case when run.stage<4 then stamp+interval '3 minutes' end
     where room_id=rid and puzzle=r.puzzle and player_id=pid;
   if run.stage=4 then
     update public.pin_and_spin_rooms set status='finished',winners=case when r.mode='relay' then array(select m.player_id from public.pin_and_spin_relay_members m
       join public.pin_and_spin_players p on p.id=m.player_id and p.active where m.room_id=rid and m.puzzle=r.puzzle and m.anchor=pid) else array[pid] end where id=rid;
   end if;
 elsif a=6 then
   update public.pin_and_spin_rally_runs set state='out',deadline=null where room_id=rid and puzzle=r.puzzle and player_id=pid;
 end if;
end; $$;


create or replace function public.pin_and_spin_relay_turn(rid uuid, puzzle_no integer, anchor_id uuid, last_seat integer)
returns uuid language sql stable set search_path='' as $$
  select p.id from public.pin_and_spin_relay_members m
  join public.pin_and_spin_players p on p.id=m.player_id
  where m.room_id=rid and m.puzzle=puzzle_no and m.anchor=anchor_id and p.active
  order by (p.last_seen < statement_timestamp()-interval '45 seconds'), (last_seat is not null and p.seat<=last_seat),p.seat limit 1;
$$;

create or replace function public.pin_and_spin_relay_view(rid uuid,pid uuid,snapshot jsonb)
returns jsonb language plpgsql stable set search_path='' as $$
declare puzzle_no integer := (snapshot->>'puzzle')::integer; teams jsonb; own jsonb; own_team integer;
begin
  select team into own_team from public.pin_and_spin_relay_members where room_id=rid and puzzle=puzzle_no and player_id=pid;
  select coalesce(jsonb_agg(jsonb_build_object(
    'id',t.team,'members',t.members,'stage',r.stage,'completed',r.completed,'state',r.state,
    'deadline',r.deadline,'totalGuesses',r.total_guesses,'slots',case r.stage when 3 then 5 when 4 then 6 else 4 end,
    'turnId',case when r.state='racing' then public.pin_and_spin_relay_turn(rid,puzzle_no,r.player_id,r.relay_last_seat) end,
    'guessCount',(select count(*) from public.pin_and_spin_rally_guesses g
      where g.room_id=rid and g.puzzle=puzzle_no and g.player_id=r.player_id and g.stage=r.stage),
    'cluesHidden',not (coalesce(t.team=own_team,false) or snapshot->>'status'='finished'),
    'guesses',case when t.team=own_team or snapshot->>'status'='finished' then coalesce((select jsonb_agg(jsonb_build_object('attempt',g.attempt,'colors',g.colors,'pins',g.pins,'spins',g.spins,'revealed',true) order by g.attempt)
      from public.pin_and_spin_rally_guesses g where g.room_id=rid and g.puzzle=puzzle_no and g.player_id=r.player_id and g.stage=r.stage),'[]'::jsonb) else '[]'::jsonb end
  ) order by t.team),'[]'::jsonb) into teams
  from (select team,anchor,jsonb_agg(player_id) members from public.pin_and_spin_relay_members where room_id=rid and puzzle=puzzle_no group by team,anchor) t
  join public.pin_and_spin_rally_runs r on r.room_id=rid and r.puzzle=puzzle_no and r.player_id=t.anchor;
  if snapshot->>'status'='lobby' then teams:='[]'::jsonb; end if;
  own := teams->own_team;
  return snapshot || jsonb_build_object('teams',teams,'team',own_team,'stage',coalesce(own->'stage','1'),
    'slots',coalesce(own->'slots','4'),'colors',6,'deadline',own->'deadline','turnId',own->'turnId',
    'runState',own->'state','answer',null,
    'guesses',coalesce((select jsonb_agg(g || jsonb_build_object('playerId',pid) order by (g->>'attempt')::int)
      from jsonb_array_elements(own->'guesses') g),'[]'::jsonb));
end;
$$;

