-- Medical no-contest replays: makeup game after both teams' other games, capture order,
-- deadlines untouched, two-replay limit then void, replay results count, playoff replays
-- decide the bracket, year-end void falls back to seeding, rollover no longer blocked.
begin;
insert into auth.users values ('10000000-0000-4000-8000-000000000003'),('10000000-0000-4000-8000-000000000004'),('10000000-0000-4000-8000-000000000005'),('10000000-0000-4000-8000-000000000006');
insert into endzone_private.endzone_world_years(year_no,starts_at,ends_at) values(1,now()-interval '1 hour',now()+interval '30 days') on conflict do nothing;
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',true);
select public.endzone_create_career('coach','Coach B','Bears B','#123456','QB',1);
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000003',true);
select public.endzone_create_career('coach','Coach C','Comets C','#654321','QB',1);
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000004',true);
select public.endzone_create_career('coach','Coach D','Dragons D','#abcdef','QB',1);
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000005',true);
select public.endzone_create_career('coach','Coach E','Eagles E','#fedcba','QB',1);
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000006',true);
select public.endzone_create_career('coach','Coach F','Falcons F','#0a0b0c','QB',1);
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',true);
select set_config('endzone.code',public.endzone_create_league('a3000000-0000-4000-8000-000000000002','Replay League',4,'single')->'active'->>'inviteCode',true);
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000003',true);
select public.endzone_join_league(current_setting('endzone.code'));
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000004',true);
select public.endzone_join_league(current_setting('endzone.code'));
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000005',true);
select public.endzone_join_league(current_setting('endzone.code'));
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',true);
select set_config('endzone.league',public.endzone_start_league((select (public.endzone_league_snapshot()->'active'->>'leagueId')::uuid))->'active'->>'leagueId',true);
reset role;

-- Trusted settlement of one fixture, the same four steps the runtime performs.
create function pg_temp.play(m uuid,hs int,aws int,no_contest boolean default false) returns void language plpgsql as $$
declare f endzone_private.endzone_season_fixtures%rowtype;fm jsonb;
begin
 select * into f from endzone_private.endzone_season_fixtures where match_id=m;
 update endzone_private.endzone_season_fixtures set not_before=least(not_before,clock_timestamp()-interval '1 second') where match_id=m;
 fm:=jsonb_build_object('phase','finished','quarter',4,'seconds',0,'playNumber',80,'score',jsonb_build_object('home',hs,'away',aws))||case when no_contest then '{"medicalNoContest":true}'::jsonb else '{}'::jsonb end;
 perform endzone_private.endzone_capture_match_rosters(m,f.home_user,f.away_user);
 perform endzone_private.settle_career_franchises(m,f.home_user,f.away_user,fm);
 insert into endzone_private.endzone_registered_match_receipts(match_id,final_match,player_results) values(m,fm,'[]');
 perform endzone_private.endzone_close_match_rosters(m,false);
end$$;
-- Strength order Bears > Comets > Dragons > Eagles (lower account suffix wins).
create function pg_temp.play_by_strength(m uuid) returns void language plpgsql as $$
declare f endzone_private.endzone_season_fixtures%rowtype;
begin
 select * into f from endzone_private.endzone_season_fixtures where match_id=m;
 if f.home_user<f.away_user then perform pg_temp.play(m,21,14);else perform pg_temp.play(m,14,21);end if;
end$$;


create function pg_temp.season() returns uuid language sql as $$select season_id from endzone_private.endzone_leagues where league_id=current_setting('endzone.league')::uuid$$;
-- X = Bears' round-1 game, Y = the other round-1 game.
select set_config('endzone.x',(select match_id::text from endzone_private.endzone_season_fixtures where season_id=pg_temp.season() and round_no=1 and '10000000-0000-4000-8000-000000000002' in(home_user,away_user)),true);
select set_config('endzone.y',(select match_id::text from endzone_private.endzone_season_fixtures where season_id=pg_temp.season() and round_no=1 and '10000000-0000-4000-8000-000000000002' not in(home_user,away_user)),true);
select set_config('endzone.bears2',(select match_id::text from endzone_private.endzone_season_fixtures where season_id=pg_temp.season() and round_no=2 and '10000000-0000-4000-8000-000000000002' in(home_user,away_user)),true);
select set_config('endzone.dl',endzone_private.endzone_league_fixture_deadline(current_setting('endzone.bears2')::uuid)::text,true);
do $$declare x endzone_private.endzone_season_fixtures%rowtype;r endzone_private.endzone_season_fixtures%rowtype;begin
 select * into x from endzone_private.endzone_season_fixtures where match_id=current_setting('endzone.x')::uuid;
 perform pg_temp.play(x.match_id,0,7,true);
 select * into r from endzone_private.endzone_season_fixtures where replay_of=x.match_id;
 if not found or r.replay_no<>1 or r.home_user<>x.home_user or r.away_user<>x.away_user or r.playoff_round is not null then raise exception 'replay not scheduled %',r;end if;
 if (select no_contest_resolution from endzone_private.endzone_season_fixtures where match_id=x.match_id)<>'replay' then raise exception 'resolution';end if;
 if r.round_no<>(select max(round_no) from endzone_private.endzone_season_fixtures where season_id=x.season_id) or r.round_no<=3 then raise exception 'replay must be the last round, got %',r.round_no;end if;
 if r.not_before<(select max(not_before) from endzone_private.endzone_season_fixtures f where f.season_id=x.season_id and f.match_id<>r.match_id and (x.home_user in(f.home_user,f.away_user) or x.away_user in(f.home_user,f.away_user))) then raise exception 'replay opens before the teams'' last game';end if;
 if endzone_private.endzone_league_fixture_deadline(current_setting('endzone.bears2')::uuid)::text<>current_setting('endzone.dl') then raise exception 'replay shortened an earlier deadline';end if;
 -- Makeup game waits for both teams' other games.
 begin perform pg_temp.play(r.match_id,7,0);raise exception 'replay played early';exception when others then if sqlerrm<>'EARLIER_FIXTURE_REQUIRED' then raise;end if;end;
 if endzone_private.endzone_season_no_contest_unresolved(x.season_id) then raise exception 'replayed no-contest still blocks rollover';end if;
 -- Y: no-contest, then the replay decides it.
 perform pg_temp.play(current_setting('endzone.y')::uuid,10,3,true);
 -- Rest of the regular season, original rounds only.
 perform pg_temp.play_by_strength(f.match_id) from endzone_private.endzone_season_fixtures f where f.season_id=x.season_id and f.round_no between 2 and 3 order by f.round_no,f.match_id;
end$$;
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',true);
do $$declare j jsonb;o jsonb;begin
 j:=public.endzone_advance_league(current_setting('endzone.league')::uuid);
 if j->'active'->'playoffStatus'<>'null'::jsonb then raise exception 'playoffs began with replays pending';end if;
 o:=public.endzone_league_overview(null);
 if (select count(*) from jsonb_array_elements(o->'fixtures') x where (x->>'replay')::boolean)<>2 or (select count(*) from jsonb_array_elements(o->'fixtures') x where x->>'resolution'='replay')<>2 then raise exception 'overview replay fields %',o->'fixtures';end if;
end$$;
reset role;
do $$declare x uuid:=current_setting('endzone.x')::uuid;r1 uuid;r2 uuid;y uuid;s uuid:=pg_temp.season();begin
 select match_id into r1 from endzone_private.endzone_season_fixtures where replay_of=x;
 perform pg_temp.play(r1,0,0,true);
 select match_id into r2 from endzone_private.endzone_season_fixtures where replay_of=r1;
 if r2 is null or (select replay_no from endzone_private.endzone_season_fixtures where match_id=r2)<>2 then raise exception 'second replay';end if;
 perform pg_temp.play(r2,0,0,true);
 if exists(select 1 from endzone_private.endzone_season_fixtures where replay_of=r2) or (select no_contest_resolution from endzone_private.endzone_season_fixtures where match_id=r2)<>'void' then raise exception 'limit: third no-contest must void';end if;
 select match_id into y from endzone_private.endzone_season_fixtures where replay_of=current_setting('endzone.y')::uuid;
 perform pg_temp.play_by_strength(y);
 if endzone_private.endzone_season_no_contest_unresolved(s) then raise exception 'void still blocks rollover';end if;
end$$;
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000003',true);
do $$declare o jsonb;begin
 perform public.endzone_advance_league(current_setting('endzone.league')::uuid);
 o:=public.endzone_league_overview(null);
 -- Bears' voided game counts for nobody (2 played); the Y replay counts (3 played).
 if (select (x->>'played')::int from jsonb_array_elements(o->'standings') x where x->>'name'='Bears B')<>2 then raise exception 'void counted %',o->'standings';end if;
 if (select sum((x->>'played')::int) from jsonb_array_elements(o->'standings') x)<>10 then raise exception 'replay result not counted %',o->'standings';end if;
 if (select count(*) from jsonb_array_elements(o->'fixtures') x where x->>'resolution'='void')<>1 then raise exception 'void resolution in overview';end if;
end$$;
reset role;
do $$declare s uuid:=pg_temp.season();a uuid;b uuid;rb uuid;fin endzone_private.endzone_season_fixtures%rowtype;seed3 uuid;seed1 uuid;begin
 if (select playoff_status from endzone_private.endzone_leagues where league_id=current_setting('endzone.league')::uuid)<>'active' then raise exception 'playoffs not started';end if;
 select match_id into a from endzone_private.endzone_league_playoff_games where league_id=current_setting('endzone.league')::uuid and home_seed=1;
 select match_id into b from endzone_private.endzone_league_playoff_games where league_id=current_setting('endzone.league')::uuid and home_seed=2;
 select home_user into seed1 from endzone_private.endzone_season_fixtures where match_id=a;
 select away_user into seed3 from endzone_private.endzone_season_fixtures where match_id=b;
 perform pg_temp.play(a,28,7);
 perform pg_temp.play(b,3,0,true);
 select match_id into rb from endzone_private.endzone_season_fixtures where replay_of=b;
 if rb is null or (select playoff_round from endzone_private.endzone_season_fixtures where match_id=rb)<>1 then raise exception 'playoff replay';end if;
 if endzone_private.endzone_playoff_winner(b) is not null then raise exception 'winner before replay';end if;
 perform set_config('endzone.rb',rb::text,true);
end$$;
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000004',true);
select public.endzone_advance_league(current_setting('endzone.league')::uuid);
reset role;
do $$declare s uuid:=pg_temp.season();fin endzone_private.endzone_season_fixtures%rowtype;b uuid;seed1 uuid;seed3 uuid;begin
 if exists(select 1 from endzone_private.endzone_season_fixtures where season_id=s and playoff_round=2) then raise exception 'final before the replay was played';end if;
 -- Replay: the road team (seed 3) wins and goes through.
 perform pg_temp.play(current_setting('endzone.rb')::uuid,14,17);
 select f.away_user into seed3 from endzone_private.endzone_season_fixtures f join endzone_private.endzone_league_playoff_games g using(match_id) where g.league_id=current_setting('endzone.league')::uuid and g.home_seed=2;
 select f.home_user into seed1 from endzone_private.endzone_season_fixtures f join endzone_private.endzone_league_playoff_games g using(match_id) where g.league_id=current_setting('endzone.league')::uuid and g.home_seed=1;
 perform set_config('endzone.seed1',seed1::text,true);
end$$;
set local role authenticated;
select public.endzone_advance_league(current_setting('endzone.league')::uuid);
reset role;
do $$declare s uuid:=pg_temp.season();fin endzone_private.endzone_season_fixtures%rowtype;begin
 select * into fin from endzone_private.endzone_season_fixtures where season_id=s and playoff_round=2;
 if not found or fin.home_user<>current_setting('endzone.seed1')::uuid or fin.round_no<=(select round_no from endzone_private.endzone_season_fixtures where match_id=current_setting('endzone.rb')::uuid) then raise exception 'final pairing/order %',fin;end if;
 if (select count(*) from endzone_private.endzone_season_fixtures f where f.season_id=s and fin.home_user in(f.home_user,f.away_user) and f.round_no=fin.round_no)<>1 then raise exception 'closing fixture not unique';end if;
 -- The world year closes its window as the final is played: a no-contest can no longer be
 -- replayed inside the year, so it is voided and the better seed is champion.
 update endzone_private.endzone_world_years set ends_at=clock_timestamp() where year_no=(select world_year from endzone_private.endzone_league_seasons where season_id=s);
 perform pg_temp.play(fin.match_id,0,3,true);
 if exists(select 1 from endzone_private.endzone_season_fixtures where replay_of=fin.match_id) or (select no_contest_resolution from endzone_private.endzone_season_fixtures where match_id=fin.match_id)<>'void' then raise exception 'year-end no-contest must void';end if;
end$$;
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000005',true);
do $$declare j jsonb;l jsonb;o jsonb;begin
 j:=public.endzone_advance_league(current_setting('endzone.league')::uuid);
 l:=coalesce(j->'active',j->'recent'->0);
 if l->>'playoffStatus'<>'complete' or l->>'champion'<>(select recruitment_id::text from public.endzone_franchises where user_id=current_setting('endzone.seed1')::uuid) then raise exception 'voided final: better seed should be champion %',l;end if;
 o:=public.endzone_league_overview(null);
 if (select count(*) from jsonb_array_elements(o->'fixtures') x where (x->>'playoffRound')::int=1 and not (x->>'replay')::boolean)<>2 then raise exception 'playoff round 1 originals';end if;
end$$;
reset role;
do $$declare s uuid:=pg_temp.season();begin
 if endzone_private.endzone_season_no_contest_unresolved(s) then raise exception 'unresolved after season';end if;
 if not endzone_private.endzone_complete_league_calendar(s) then raise exception 'calendar did not complete';end if;
 -- Every team's closing fixture (last round) is unique, as rollover payroll requires.
 if exists(select 1 from (select t,max(round_no) r from endzone_private.endzone_season_fixtures f cross join lateral unnest(array[f.home_user,f.away_user]) t where f.season_id=s group by t) c
  where (select count(*) from endzone_private.endzone_season_fixtures f where f.season_id=s and f.round_no=c.r and c.t in(f.home_user,f.away_user))<>1) then raise exception 'closing fixture ambiguous';end if;
 -- Without a resolution (e.g. a trigger skipped) rollover still refuses.
 update endzone_private.endzone_season_fixtures set no_contest_resolution=null where match_id=current_setting('endzone.y')::uuid;
 if not endzone_private.endzone_season_no_contest_unresolved(s) then raise exception 'unresolved detection';end if;
 if has_function_privilege('authenticated','endzone_private.endzone_schedule_fixture_replay(uuid)','execute') or has_function_privilege('authenticated','endzone_private.endzone_season_no_contest_unresolved(uuid)','execute') then raise exception 'unsafe grant';end if;
end$$;
rollback;
