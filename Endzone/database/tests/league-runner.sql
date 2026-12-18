-- Background league runner (Step 37): service-only due-fixture kickoff and playoff
-- advancement without any member session.
-- Part 1: overdue round-1 fixtures nobody started are opened (accepted 15-minute window,
-- no duplicates), returned with the home coach, gated by earlier fixtures, skipped once
-- initialized, resumed while captured-but-unacknowledged; browsers cannot call it.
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
select set_config('endzone.code',public.endzone_create_league('a2000000-0000-4000-8000-000000000001','Ready League',4,'single')->'active'->>'inviteCode',true);
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000003',true);
select public.endzone_join_league(current_setting('endzone.code'));
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000004',true);
select public.endzone_join_league(current_setting('endzone.code'));
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000005',true);
select public.endzone_join_league(current_setting('endzone.code'));
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',true);
select public.endzone_start_league((select (public.endzone_league_snapshot()->'active'->>'leagueId')::uuid));
reset role;
-- Round 1 has two independent games; remember both, ordered by match ID.
do $$declare a endzone_private.endzone_season_fixtures%rowtype;b endzone_private.endzone_season_fixtures%rowtype;later uuid;begin
 select * into a from endzone_private.endzone_season_fixtures where round_no=1 order by match_id limit 1;
 select * into b from endzone_private.endzone_season_fixtures where round_no=1 order by match_id offset 1 limit 1;
 select match_id into later from endzone_private.endzone_season_fixtures where round_no=3 and a.home_user in(home_user,away_user);
 if a.match_id is null or b.match_id is null or later is null then raise exception 'fixtures missing';end if;
 perform set_config('endzone.a',a.match_id::text,true);perform set_config('endzone.a_home',a.home_user::text,true);perform set_config('endzone.a_away',a.away_user::text,true);
 perform set_config('endzone.b',b.match_id::text,true);perform set_config('endzone.b_home',b.home_user::text,true);perform set_config('endzone.b_away',b.away_user::text,true);
 perform set_config('endzone.later',later::text,true);
end$$;

do $$declare d jsonb;begin
 -- Nothing is overdue yet.
 set local role service_role;
 d:=public.endzone_runtime_league_due(10);
 if jsonb_array_length(d)<>0 then raise exception 'nothing due yet %',d;end if;
 reset role;
 -- Every round opened long ago: only round 1 can start (later rounds wait for earlier games).
 update endzone_private.endzone_season_fixtures set not_before=not_before-interval '60 days';
 set local role service_role;
 d:=public.endzone_runtime_league_due(10);
 reset role;
 if jsonb_array_length(d)<>2 or not d @> jsonb_build_array(jsonb_build_object('matchId',current_setting('endzone.a'),'coach',current_setting('endzone.a_home')),jsonb_build_object('matchId',current_setting('endzone.b'),'coach',current_setting('endzone.b_home')))
 then raise exception 'due round 1 %',d;end if;
 if (select count(*) from endzone_private.endzone_match_invitations where invitation_id in(current_setting('endzone.a')::uuid,current_setting('endzone.b')::uuid) and status='accepted' and expires_at between clock_timestamp()+interval '14 minutes' and clock_timestamp()+interval '16 minutes')<>2
 then raise exception 'start windows not opened';end if;
 if exists(select 1 from endzone_private.endzone_match_invitations where invitation_id=current_setting('endzone.later')::uuid) then raise exception 'later round opened early';end if;
 -- A second tick returns the same games and creates nothing new.
 set local role service_role;
 d:=public.endzone_runtime_league_due(1);
 reset role;
 if jsonb_array_length(d)<>1 then raise exception 'limit %',d;end if;
 if (select count(*) from endzone_private.endzone_match_invitations)<>2 then raise exception 'duplicate invitations';end if;
 -- Kick off A through the normal runtime (what the match object does): it stops being due.
 set local role service_role;
 perform public.endzone_runtime_prepare(current_setting('endzone.a')::uuid,current_setting('endzone.a_home')::uuid);
 perform public.endzone_runtime_ack(current_setting('endzone.a')::uuid,current_setting('endzone.a_home')::uuid);
 -- B captured but never acknowledged (interrupted kickoff): still due so the runner resumes it.
 perform public.endzone_runtime_prepare(current_setting('endzone.b')::uuid,current_setting('endzone.b_home')::uuid);
 d:=public.endzone_runtime_league_due(10);
 reset role;
 if d<>jsonb_build_array(jsonb_build_object('matchId',current_setting('endzone.b'),'coach',current_setting('endzone.b_home'))) then raise exception 'after kickoff %',d;end if;
 -- Browsers and anonymous callers cannot reach either runner function.
 if has_function_privilege('authenticated','public.endzone_runtime_league_due(int)','execute') or has_function_privilege('anon','public.endzone_runtime_league_due(int)','execute')
  or has_function_privilege('authenticated','public.endzone_runtime_league_advance(int)','execute') or has_function_privilege('authenticated','endzone_private.endzone_advance_league_core(uuid)','execute')
  or has_function_privilege('authenticated','endzone_private.endzone_accept_league_fixture(uuid)','execute')
 then raise exception 'unsafe grant';end if;
 begin set local role service_role;perform public.endzone_runtime_league_due(0);raise exception 'limit accepted';exception when others then if sqlerrm<>'INVALID_LIMIT' then raise;end if;end;
end$$;
reset role;
rollback;

-- Part 2: a full regular season and bracket advance with only the service runner.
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
select set_config('endzone.code',public.endzone_create_league('a3000000-0000-4000-8000-000000000001','Playoff League',4,'single')->'active'->>'inviteCode',true);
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


do $$declare f record;n int;begin
 for f in select match_id from endzone_private.endzone_season_fixtures where season_id=(select season_id from endzone_private.endzone_leagues where league_id=current_setting('endzone.league')::uuid) order by round_no,match_id loop
  perform pg_temp.play_by_strength(f.match_id);
 end loop;
 set local role service_role;
 n:=public.endzone_runtime_league_advance(20);
 if n<>1 then raise exception 'advanced %',n;end if;
 perform public.endzone_runtime_league_advance(20);
 reset role;
 if (select playoff_status from endzone_private.endzone_leagues where league_id=current_setting('endzone.league')::uuid)<>'active' then raise exception 'playoffs not started by runner';end if;
 if (select count(*) from endzone_private.endzone_league_playoff_games where league_id=current_setting('endzone.league')::uuid)<>2 then raise exception 'repeat tick duplicated semis';end if;
 for f in select match_id from endzone_private.endzone_league_playoff_games where league_id=current_setting('endzone.league')::uuid and playoff_round=1 order by slot loop perform pg_temp.play_by_strength(f.match_id);end loop;
 set local role service_role;perform public.endzone_runtime_league_advance(20);reset role;
 select count(*) into n from endzone_private.endzone_league_playoff_games where league_id=current_setting('endzone.league')::uuid and playoff_round=2;
 if n<>1 then raise exception 'final not created';end if;
 perform pg_temp.play_by_strength((select match_id from endzone_private.endzone_league_playoff_games where league_id=current_setting('endzone.league')::uuid and playoff_round=2));
 set local role service_role;n:=public.endzone_runtime_league_advance(20);reset role;
 if (select playoff_status from endzone_private.endzone_leagues where league_id=current_setting('endzone.league')::uuid)<>'complete'
  or (select champion_user from endzone_private.endzone_leagues where league_id=current_setting('endzone.league')::uuid)<>'10000000-0000-4000-8000-000000000002' then raise exception 'champion not crowned by runner';end if;
 -- Finished leagues are no longer visited.
 set local role service_role;n:=public.endzone_runtime_league_advance(20);reset role;
 if n<>0 then raise exception 'complete league revisited';end if;
end$$;
rollback;
