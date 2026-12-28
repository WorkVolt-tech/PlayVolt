-- Step 109: a solo ZoneBowl season — schedule, due computer games, the coach's games through computer matches,
-- standings, semi-finals, the ZoneBowl final and the champion; guards and grants.
begin;
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',true);
select public.endzone_create_career('coach','Coach B','Team B','#123456','QB',1);
do $$declare r jsonb;r2 jsonb;o jsonb;begin
 if public.endzone_zb_overview()->'season'<>'null'::jsonb then raise exception 'no season yet';end if;
 r:=public.endzone_zb_start('d9000000-0000-4000-8000-000000000001');r2:=public.endzone_zb_start('d9000000-0000-4000-8000-000000000001');
 if r<>r2 then raise exception 'idempotent start';end if;
 begin perform public.endzone_zb_start(gen_random_uuid());raise exception 'expected one open season';exception when others then if sqlerrm<>'SEASON_OPEN' then raise;end if;end;
 o:=public.endzone_zb_overview()->'season';
 if o->>'status'<>'regular' or (o->>'round')::int<>1 or jsonb_array_length(o->'standings')<>8 or jsonb_array_length(o->'fixtures')<>28 then raise exception 'overview: %',o->>'status';end if;
 perform set_config('test.season',r->>'seasonId',true);
end$$;
reset role;
do $$declare s uuid:=current_setting('test.season')::uuid;coach uuid:='10000000-0000-4000-8000-000000000002';t record;due jsonb;f record;m uuid;j jsonb;r int;champ uuid;begin
 -- Schedule: 7 rounds of 4; every team plays every other once; the coach is at home in his 7 games.
 if (select count(*) from endzone_private.endzone_zb_fixtures where season_id=s)<>28 or exists(select round_no from endzone_private.endzone_zb_fixtures where season_id=s group by round_no having count(*)<>4) then raise exception 'rounds';end if;
 for t in select unnest(array[coach]||teams) id from endzone_private.endzone_zb_seasons where season_id=s loop
  if (select count(*) from endzone_private.endzone_zb_fixtures where season_id=s and t.id in(home_id,away_id))<>7
   or (select count(distinct case when home_id=t.id then away_id else home_id end) from endzone_private.endzone_zb_fixtures where season_id=s and t.id in(home_id,away_id))<>7
   or (select count(distinct round_no) from endzone_private.endzone_zb_fixtures where season_id=s and t.id in(home_id,away_id))<>7 then raise exception 'each team plays each other once a round';end if;
 end loop;
 if exists(select 1 from endzone_private.endzone_zb_fixtures where season_id=s and away_id=coach) then raise exception 'coach at home';end if;
 -- Opponents near the coach's tier (a starting roster is tier 3): sorted by |tier − 3| + random 0–1.5, so tiers 2–4 (9 teams,
 -- key ≤ 2.5) always fill the 7 places ahead of tier 6+ (key ≥ 3); tier 1 or 5 can sneak in (was > 4: failed about 1 run in 20).
 if exists(select 1 from endzone_private.endzone_cpu_teams c,endzone_private.endzone_zb_seasons z where z.season_id=s and c.team_id=any(z.teams) and c.tier>5) then raise exception 'teams near your tier';end if;
 -- Due: only the 3 computer games of round 1.
 due:=public.endzone_runtime_zb_due(50);
 if jsonb_array_length(due)<>3 or exists(select 1 from jsonb_array_elements(due) x join endzone_private.endzone_zb_fixtures ff on ff.match_id=(x->>'matchId')::uuid where ff.round_no<>1 or coach in(ff.home_id,ff.away_id) or x->>'coach'<>coach::text) then raise exception 'due: %',due;end if;
 -- A computer game: snapshot (both sides computer teams), ack once.
 m:=(due->0->>'matchId')::uuid;
 begin perform public.endzone_runtime_prepare(m,'10000000-0000-4000-8000-000000000001');raise exception 'expected coach check';exception when others then if sqlerrm<>'MATCH_REQUIRED' then raise;end if;end;
 j:=public.endzone_runtime_prepare(m,coach);
 if j->>'cpu'<>'both' or jsonb_array_length(j->'home')<>32 or jsonb_array_length(j->'away')<>32 or j->'leadership'->'home'->'attributes'->>'leadership' is null or j->'leadership'->'away'->'attributes'->>'leadership' is null then raise exception 'snapshot';end if;
 if public.endzone_runtime_prepare(m,coach)<>j then raise exception 'prepare idempotent';end if;
 if not public.endzone_runtime_ack(m,coach) or public.endzone_runtime_ack(m,coach) then raise exception 'ack once';end if;
 if jsonb_array_length(public.endzone_runtime_zb_due(50))<>2 then raise exception 'locked game no longer due';end if;
 -- Play the season out. Computer games: recorded as the settlement would (scores, then advance). The coach's game:
 -- through a computer match whose settlement the trigger records. The coach wins every game.
 for r in 1..7 loop
  if (select round_no from endzone_private.endzone_zb_seasons where season_id=s)<>r then raise exception 'round % open',r;end if;
  for f in select * from endzone_private.endzone_zb_fixtures where season_id=s and round_no=r loop
   if coach in(f.home_id,f.away_id) then
    perform set_config('request.jwt.claim.sub',coach::text,true);
    set local role authenticated;
    if r>1 then perform 1;end if;
    m:=(public.endzone_zb_play(f.match_id,gen_random_uuid())->>'matchId')::uuid;
    reset role;
    update endzone_private.endzone_cpu_matches set status='settled',final=jsonb_build_object('phase','finished','quarter',4,'seconds',0,'playNumber',100,'score',jsonb_build_object('home',28,'away',10)),closed_at=clock_timestamp() where match_id=m;
   else
    update endzone_private.endzone_zb_fixtures set status='settled',home_score=20+(abs(hashtext(match_id::text))%10),away_score=10+(abs(hashtext(match_id::text||'a'))%9),settled_at=clock_timestamp() where match_id=f.match_id;
    perform endzone_private.endzone_zb_advance(s);
   end if;
  end loop;
 end loop;
 if (select status from endzone_private.endzone_zb_seasons where season_id=s)<>'playoffs' then raise exception 'playoffs start';end if;
 if (select seed from endzone_private.endzone_zb_standings(s) where team=coach)<>1 or (select wins from endzone_private.endzone_zb_standings(s) where team=coach)<>7 then raise exception 'coach 7-0 top seed';end if;
 if (select count(*) from endzone_private.endzone_zb_fixtures where season_id=s and playoff_round=1)<>2 then raise exception 'two semi-finals';end if;
 if not exists(select 1 from endzone_private.endzone_zb_fixtures where season_id=s and playoff_round=1 and home_id=coach and home_seed=1 and away_seed=4) then raise exception '1 v 4';end if;
 if not exists(select 1 from endzone_private.endzone_zb_fixtures where season_id=s and playoff_round=1 and home_seed=2 and away_seed=3) then raise exception '2 v 3';end if;
 -- Semi-finals: the coach wins; the other is void (better seed through).
 for f in select * from endzone_private.endzone_zb_fixtures where season_id=s and playoff_round=1 loop
  if f.home_id=coach then
   set local role authenticated;
   m:=(public.endzone_zb_play(f.match_id,gen_random_uuid())->>'matchId')::uuid;
   reset role;
   update endzone_private.endzone_cpu_matches set status='settled',final=jsonb_build_object('phase','finished','quarter',4,'seconds',0,'playNumber',100,'score',jsonb_build_object('home',21,'away',17)),closed_at=clock_timestamp() where match_id=m;
  else
   update endzone_private.endzone_zb_fixtures set status='void',settled_at=clock_timestamp() where match_id=f.match_id;perform endzone_private.endzone_zb_advance(s);
  end if;
 end loop;
 select * into f from endzone_private.endzone_zb_fixtures where season_id=s and playoff_round=2;
 if not found or f.home_id<>coach or f.away_id<>(select team from endzone_private.endzone_zb_standings(s) where seed=2) then raise exception 'ZoneBowl: coach v seed 2';end if;
 -- An aborted computer match frees the fixture to be played again.
 set local role authenticated;
 m:=(public.endzone_zb_play(f.match_id,gen_random_uuid())->>'matchId')::uuid;
 if (public.endzone_zb_play(f.match_id,gen_random_uuid())->>'matchId')::uuid<>m then raise exception 'same open match';end if;
 reset role;
 update endzone_private.endzone_cpu_matches set status='aborted',closed_at=clock_timestamp() where match_id=m;
 if (select cpu_match_id from endzone_private.endzone_zb_fixtures where match_id=f.match_id) is not null then raise exception 'freed';end if;
 set local role authenticated;
 m:=(public.endzone_zb_play(f.match_id,gen_random_uuid())->>'matchId')::uuid;
 reset role;
 update endzone_private.endzone_cpu_matches set status='settled',final=jsonb_build_object('phase','finished','quarter',4,'seconds',0,'playNumber',100,'score',jsonb_build_object('home',31,'away',24)),closed_at=clock_timestamp() where match_id=m;
 select champion into champ from endzone_private.endzone_zb_seasons where season_id=s and status='complete';
 if champ is distinct from coach then raise exception 'coach is champion';end if;
 if jsonb_array_length(public.endzone_runtime_zb_due(50))<>0 then raise exception 'nothing due after the season';end if;
end$$;
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',true);
do $$declare o jsonb:=public.endzone_zb_overview();r jsonb;begin
 if (o->>'titles')::int<>1 or o->'season'->>'status'<>'complete' or (o->'season'->'champion'->>'you')::boolean is not true then raise exception 'overview after: %',o->>'titles';end if;
 -- A new season after a complete one; abandon it.
 r:=public.endzone_zb_start(gen_random_uuid());
 if not public.endzone_zb_abandon((r->>'seasonId')::uuid) or public.endzone_zb_abandon((r->>'seasonId')::uuid) then raise exception 'abandon';end if;
end$$;
reset role;
do $$begin
 if has_function_privilege('authenticated','public.endzone_runtime_zb_due(int)','execute') or has_function_privilege('anon','public.endzone_zb_overview()','execute')
  or not has_function_privilege('authenticated','public.endzone_zb_play(uuid,uuid)','execute') or has_table_privilege('authenticated','endzone_private.endzone_zb_fixtures','select') then raise exception 'grants';end if;
end$$;
rollback;
