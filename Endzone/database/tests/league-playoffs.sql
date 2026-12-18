-- Playoffs: seeding from regular-season standings, fixed bracket, upsets, medical
-- no-contest tiebreak by seed, champion, standings unaffected, season completes.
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

set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000003',true);
do $$declare j jsonb;begin
 j:=public.endzone_advance_league(current_setting('endzone.league')::uuid);
 if j->'active'->'playoffStatus'<>'null'::jsonb then raise exception 'playoffs before regular season %',j->'active';end if;
end$$;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000006',true);
do $$begin
 begin perform public.endzone_advance_league(current_setting('endzone.league')::uuid);raise exception 'outsider advanced';exception when others then if sqlerrm<>'LEAGUE_REQUIRED' then raise;end if;end;
end$$;
reset role;
-- Play the whole regular season in round order.
do $$declare m uuid;begin
 for m in select match_id from endzone_private.endzone_season_fixtures order by round_no,match_id loop perform pg_temp.play_by_strength(m);end loop;
end$$;
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000004',true);
do $$declare j jsonb;begin
 j:=public.endzone_advance_league(current_setting('endzone.league')::uuid);
 if j->'active'->>'playoffStatus'<>'active' then raise exception 'playoffs not started %',j->'active';end if;
 perform public.endzone_advance_league(current_setting('endzone.league')::uuid);
end$$;
reset role;
do $$declare s uuid:=(select season_id from endzone_private.endzone_leagues where league_id=current_setting('endzone.league')::uuid);begin
 if (select count(*) from endzone_private.endzone_season_fixtures where season_id=s and playoff_round=1)<>2 then raise exception 'semifinal count (repeat advance must not duplicate)';end if;
 -- Seed 1 hosts seed 4; seed 2 hosts seed 3; playoff rounds come after the regular season.
 if not exists(select 1 from endzone_private.endzone_season_fixtures f join endzone_private.endzone_league_playoff_games g using(match_id) where f.season_id=s and f.home_user='10000000-0000-4000-8000-000000000002' and f.away_user='10000000-0000-4000-8000-000000000005' and g.home_seed=1 and g.away_seed=4 and f.round_no=4) then raise exception '1 v 4';end if;
 if not exists(select 1 from endzone_private.endzone_season_fixtures f join endzone_private.endzone_league_playoff_games g using(match_id) where f.season_id=s and f.home_user='10000000-0000-4000-8000-000000000003' and f.away_user='10000000-0000-4000-8000-000000000004' and g.home_seed=2 and g.away_seed=3) then raise exception '2 v 3';end if;
 -- Bears beat Eagles; Comets v Dragons ends in a medical no-contest even though Dragons led: better seed (Comets) advances.
 perform pg_temp.play((select match_id from endzone_private.endzone_season_fixtures where season_id=s and playoff_round=1 and home_user='10000000-0000-4000-8000-000000000002'),35,10);
 perform pg_temp.play((select match_id from endzone_private.endzone_season_fixtures where season_id=s and playoff_round=1 and home_user='10000000-0000-4000-8000-000000000003'),3,7,true);
end$$;
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000005',true);
do $$declare j jsonb;o jsonb;f jsonb;begin
 j:=public.endzone_advance_league(current_setting('endzone.league')::uuid);
 if j->'recent'->0->>'playoffStatus'<>'active' and j->'active'->>'playoffStatus'<>'active' then raise exception 'eliminated team view %',j;end if;
 o:=public.endzone_league_overview(null);
 select x into f from jsonb_array_elements(o->'fixtures') x where (x->>'playoffRound')::int=2;
 if f is null or f->>'status'<>'scheduled' then raise exception 'final missing %',o->'fixtures';end if;
 -- Standings stay regular-season only: Bears 3-0, Eagles 0-3 despite playoff games.
 if (o->'standings'->0->>'wins')::int<>3 or (o->'standings'->0->>'played')::int<>3 or (o->'standings'->3->>'losses')::int<>3 or (o->'standings'->3->>'played')::int<>3 then raise exception 'playoffs leaked into standings %',o->'standings';end if;
end$$;
reset role;
do $$declare s uuid:=(select season_id from endzone_private.endzone_leagues where league_id=current_setting('endzone.league')::uuid);fin uuid;begin
 select match_id into fin from endzone_private.endzone_season_fixtures where season_id=s and playoff_round=2;
 if (select home_user from endzone_private.endzone_season_fixtures where match_id=fin)<>'10000000-0000-4000-8000-000000000002'
  or (select away_user from endzone_private.endzone_season_fixtures where match_id=fin)<>'10000000-0000-4000-8000-000000000003' then raise exception 'final pairing';end if;
 -- Upset: Comets win the final on the road.
 perform pg_temp.play(fin,10,13);
end$$;
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',true);
do $$declare j jsonb;l jsonb;begin
 j:=public.endzone_advance_league(current_setting('endzone.league')::uuid);
 l:=coalesce(j->'active',j->'recent'->0);
 if l->>'playoffStatus'<>'complete' or l->>'champion'<>(select recruitment_id::text from public.endzone_franchises where name='Comets C') then raise exception 'champion %',l;end if;
 j:=public.endzone_advance_league(current_setting('endzone.league')::uuid);
 if coalesce(j->'active',j->'recent'->0)->>'champion'<>l->>'champion' then raise exception 'repeat advance changed champion';end if;
end$$;
reset role;
do $$declare s uuid:=(select season_id from endzone_private.endzone_leagues where league_id=current_setting('endzone.league')::uuid);begin
 -- Every fixture, playoffs included, is a real settled match, so the calendar can close.
 if not endzone_private.endzone_complete_league_calendar(s) then raise exception 'calendar did not complete';end if;
 if endzone_private.endzone_playoff_size(1)<>0 or endzone_private.endzone_playoff_size(3)<>2 or endzone_private.endzone_playoff_size(7)<>4 or endzone_private.endzone_playoff_size(16)<>8 then raise exception 'field sizes';end if;
 if has_function_privilege('anon','public.endzone_advance_league(uuid)','execute') or has_function_privilege('authenticated','endzone_private.endzone_playoff_winner(uuid)','execute')
  or has_function_privilege('authenticated','endzone_private.endzone_league_regular_ranking(uuid)','execute') or has_table_privilege('authenticated','endzone_private.endzone_league_playoff_games','select') then raise exception 'unsafe grant';end if;
end$$;
rollback;
