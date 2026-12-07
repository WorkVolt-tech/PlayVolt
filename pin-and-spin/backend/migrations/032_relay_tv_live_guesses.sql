-- Show both teams' submitted guesses on the paired TV during Rally Relay.
create or replace function public.pin_and_spin_relay_view(rid uuid,pid uuid,snapshot jsonb)
returns jsonb language plpgsql stable set search_path='' as $$
declare puzzle_no integer := (snapshot->>'puzzle')::integer; teams jsonb; own jsonb; own_team integer;
  current_code public.pin_and_spin_rally_codes; results jsonb; show_clues boolean;
begin
  if snapshot->>'status'='lobby' then
    return snapshot || jsonb_build_object('teams','[]'::jsonb,'players',coalesce((
      select jsonb_agg(p.value || jsonb_build_object('relayTeam',t.team) order by p.position)
        from jsonb_array_elements(snapshot->'players') with ordinality p(value,position)
        join public.pin_and_spin_relay_lobby_teams(rid) t on t.id=(p.value->>'id')::uuid
    ),'[]'::jsonb));
  end if;
  select * into current_code from public.pin_and_spin_rally_codes
    where room_id=rid and puzzle=puzzle_no and stage=(snapshot->>'round')::integer and relay_synchronized;
  -- The room API passes a null player only for its authenticated read-only TV link.
  show_clues := pid is null or current_code.relay_resolved_at is not null or snapshot->>'status'='finished';
  select team into own_team from public.pin_and_spin_relay_members where room_id=rid and puzzle=puzzle_no and player_id=pid;
  select coalesce(jsonb_agg(jsonb_build_object(
    'id',t.team,'members',t.members,'stage',r.stage,'completed',r.completed,'state',r.state,
    'deadline',r.deadline,'totalGuesses',r.total_guesses,'slots',case r.stage when 3 then 5 when 4 then 6 else 4 end,
    'turnId',case when r.state='racing' then public.pin_and_spin_relay_turn(rid,puzzle_no,r.player_id,r.relay_last_seat) end,
    'guessCount',(select count(*) from public.pin_and_spin_rally_guesses g
      where g.room_id=rid and g.puzzle=puzzle_no and g.player_id=r.player_id and g.stage=r.stage),
    'cluesHidden',not (coalesce(t.team=own_team,false) or show_clues),
    'guesses',case when t.team=own_team or show_clues then coalesce((select jsonb_agg(jsonb_build_object('attempt',g.attempt,'colors',g.colors,'pins',g.pins,'spins',g.spins,'revealed',true) order by g.attempt)
      from public.pin_and_spin_rally_guesses g where g.room_id=rid and g.puzzle=puzzle_no and g.player_id=r.player_id and g.stage=r.stage),'[]'::jsonb) else '[]'::jsonb end
  ) order by t.team),'[]'::jsonb) into teams
  from (select team,anchor,jsonb_agg(player_id) members from public.pin_and_spin_relay_members where room_id=rid and puzzle=puzzle_no group by team,anchor) t
  join public.pin_and_spin_rally_runs r on r.room_id=rid and r.puzzle=puzzle_no and r.player_id=t.anchor;
  own := teams->own_team;
  if current_code.relay_synchronized then
    select coalesce(jsonb_agg(jsonb_build_object(
      'stage',c.stage,'winner',c.relay_winner,'answer',c.secret,
      'teams',(select jsonb_agg(jsonb_build_object('id',t.team,'guesses',coalesce((
         select jsonb_agg(jsonb_build_object('attempt',g.attempt,'colors',g.colors,
           'pins',g.pins,'spins',g.spins,'revealed',true) order by g.attempt)
         from public.pin_and_spin_rally_guesses g
         where g.room_id=rid and g.puzzle=puzzle_no and g.stage=c.stage and g.player_id=t.anchor
       ),'[]'::jsonb)) order by t.team)
       from (select distinct team,anchor from public.pin_and_spin_relay_members where room_id=rid and puzzle=puzzle_no) t)
    ) order by c.stage),'[]'::jsonb) into results
    from public.pin_and_spin_rally_codes c where c.room_id=rid and c.puzzle=puzzle_no
      and c.relay_resolved_at is not null;
    snapshot := snapshot || jsonb_build_object('relayResults',results,
      'relayReviewAt',case when current_code.stage<4 then current_code.relay_resolved_at+interval '10 seconds' end);
  end if;
  return snapshot || jsonb_build_object('teams',teams,'team',own_team,'stage',coalesce(own->'stage',teams->0->'stage','1'),
    'slots',coalesce(own->'slots','4'),'colors',6,'deadline',own->'deadline','turnId',own->'turnId',
    'runState',own->'state','answer',null,
    'guesses',coalesce((select jsonb_agg(g || jsonb_build_object('playerId',pid) order by (g->>'attempt')::int)
      from jsonb_array_elements(own->'guesses') g),'[]'::jsonb));
end;
$$;

revoke all on function public.pin_and_spin_relay_view(uuid,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.pin_and_spin_relay_view(uuid,uuid,jsonb) to service_role;
