-- Step 113: the league-notices fixture (five coaches, a contracted athlete on Bears B, Bears B crowned after a voided
-- final) re-run after league-trophies-staging.sql: league trophy, rings, no prize or XP, trophy case, ZoneBowl panel unchanged.
-- League inbox notices: replay scheduled, no-contest voided, playoff berth (seed and
-- opponent), missed the cut, eliminated (by whom, which round), champion to every member.
-- Five teams so one misses a four-team bracket. Dedup on repeat advancement; no account IDs.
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
-- Athlete account 1 signs with Bears B (Step 38: contracted athletes follow their team).
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
select public.endzone_create_career('athlete','Signed Athlete','','#123456','QB',1);
select public.endzone_list_free_agent(1,100000000,true);
select public.endzone_apply_team(1,(select (x->>'teamId')::uuid from jsonb_array_elements(public.endzone_recruitment_teams(null)) x where x->>'name'='Bears B'),'c1000000-0000-4000-8000-000000000003');
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',true);
select public.endzone_propose_contract('c1000000-0000-4000-8000-000000000003','c2000000-0000-4000-8000-000000000003',0,120000000,2,0,'starter');
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
select public.endzone_respond_contract('c1000000-0000-4000-8000-000000000003','c2000000-0000-4000-8000-000000000003','agree');
select public.endzone_sign_contract('c1000000-0000-4000-8000-000000000003','c2000000-0000-4000-8000-000000000003');
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',true);
select set_config('endzone.code',public.endzone_create_league('a3000000-0000-4000-8000-000000000003','Notice League',6,'single')->'active'->>'inviteCode',true);
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000003',true);
select public.endzone_join_league(current_setting('endzone.code'));
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000004',true);
select public.endzone_join_league(current_setting('endzone.code'));
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000005',true);
select public.endzone_join_league(current_setting('endzone.code'));
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000006',true);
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
create function pg_temp.n(u text,k text) returns setof jsonb language sql as $$select payload from endzone_private.endzone_career_notifications where recipient_user=('10000000-0000-4000-8000-00000000000'||u)::uuid and kind=k$$;
create function pg_temp.advance() returns void language plpgsql as $$begin
 perform set_config('role','authenticated',true);perform set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000004',true);
 perform public.endzone_advance_league(current_setting('endzone.league')::uuid);perform public.endzone_advance_league(current_setting('endzone.league')::uuid);
 perform set_config('role','postgres',true);
end$$;
do $$declare first uuid;r uuid;p jsonb;begin
 if (select count(*) from endzone_private.endzone_league_members where league_id=current_setting('endzone.league')::uuid)<>5 then raise exception 'five members';end if;
 -- A round-1 game ends in a medical no-contest: both coaches hear about the replay.
 select match_id into first from endzone_private.endzone_season_fixtures where season_id=pg_temp.season() and round_no=1 order by match_id limit 1;
 perform pg_temp.play(first,0,0,true);
 select match_id into r from endzone_private.endzone_season_fixtures where replay_of=first;
 select payload into p from endzone_private.endzone_career_notifications where kind='league_replay' and recipient_user=(select home_user from endzone_private.endzone_season_fixtures where match_id=first);
 if not (p->>'home')::boolean or p is null or p->>'league'<>'Notice League' or (p->>'replayNo')::int<>1 or p->>'opponent' is null or p->'playoffRound'<>'null'::jsonb then raise exception 'home replay notice %',p;end if;
 if (select count(*) from endzone_private.endzone_career_notifications where kind='league_replay')<>2 then raise exception 'replay notice to both coaches';end if;
 -- Rest of the season by strength (Bears > Comets > Dragons > Eagles > Falcons).
 for r in select f.match_id from endzone_private.endzone_season_fixtures f where f.season_id=pg_temp.season() and f.match_id<>first order by f.round_no,f.match_id loop perform pg_temp.play_by_strength(r);end loop;
end$$;
select pg_temp.advance();
do $$declare p jsonb;begin
 if (select playoff_status from endzone_private.endzone_leagues where league_id=current_setting('endzone.league')::uuid)<>'active' then raise exception 'playoffs';end if;
 select x into p from pg_temp.n('2','playoff_berth') x;
 if (p->>'seed')::int<>1 or p->>'opponent'<>'Eagles E' or (p->>'opponentSeed')::int<>4 or not (p->>'home')::boolean then raise exception 'bears berth %',p;end if;
 select x into p from pg_temp.n('4','playoff_berth') x;
 if (p->>'seed')::int<>3 or p->>'opponent'<>'Comets C' or (p->>'home')::boolean then raise exception 'dragons berth %',p;end if;
 select x into p from pg_temp.n('6','playoff_missed') x;
 if p is null or (p->>'field')::int<>4 or exists(select 1 from pg_temp.n('6','playoff_berth')) then raise exception 'falcons missed %',p;end if;
 if (select count(*) from endzone_private.endzone_career_notifications where kind='playoff_berth')<>5 or (select count(*) from endzone_private.endzone_career_notifications where kind='playoff_missed')<>1 then raise exception 'berth counts (repeat advance must not duplicate)';end if;
 -- Semis: home teams win.
 perform pg_temp.play(f.match_id,21,7) from endzone_private.endzone_season_fixtures f where f.season_id=pg_temp.season() and f.playoff_round=1; -- independent games, any order
end$$;
select pg_temp.advance();
do $$declare p jsonb;fin uuid;begin
 select x into p from pg_temp.n('5','playoff_eliminated') x;
 if p->>'by'<>'Bears B' or (p->>'playoffRound')::int<>1 or (p->>'rounds')::int<>2 then raise exception 'eagles out %',p;end if;
 select x into p from pg_temp.n('4','playoff_eliminated') x;
 if p->>'by'<>'Comets C' then raise exception 'dragons out %',p;end if;
 if exists(select 1 from pg_temp.n('2','playoff_eliminated')) or exists(select 1 from pg_temp.n('3','playoff_eliminated')) then raise exception 'finalists told they are out';end if;
 -- The world year closes as the final is played: the no-contest is voided (notice) and seed 1 is champion.
 select match_id into fin from endzone_private.endzone_season_fixtures where season_id=pg_temp.season() and playoff_round=2;
 update endzone_private.endzone_world_years set ends_at=clock_timestamp() where year_no=(select world_year from endzone_private.endzone_league_seasons where season_id=pg_temp.season());
 perform pg_temp.play(fin,0,0,true);
 select x into p from pg_temp.n('3','league_void') x;
 if p is null or p->>'opponent'<>'Bears B' or (p->>'playoffRound')::int<>2 or (p->>'rounds')::int<>2 then raise exception 'void notice %',p;end if;
end$$;
select pg_temp.advance();
do $$declare p jsonb;begin
 if (select count(*) from endzone_private.endzone_career_notifications where kind='league_champion')<>6 then raise exception 'champion notice to all five members and the contracted athlete';end if;
 select x into p from pg_temp.n('2','league_champion') x;
 if p->>'champion'<>'Bears B' or not (p->>'won')::boolean then raise exception 'bears champion %',p;end if;
 select x into p from pg_temp.n('6','league_champion') x;
 if (p->>'won')::boolean then raise exception 'falcons did not win';end if;
 select x into p from pg_temp.n('3','playoff_eliminated') x;
 if p->>'by'<>'Bears B' or (p->>'playoffRound')::int<>2 or (p->>'rounds')::int<>2 then raise exception 'runner-up out %',p;end if;
 if exists(select 1 from endzone_private.endzone_career_notifications where kind in('league_replay','league_void','playoff_berth','playoff_missed','playoff_eliminated','league_champion') and payload::text ~ '10000000-0000-4000-8000') then raise exception 'account id in payload';end if;
 -- Step 38: the contracted athlete hears about their own team, with athlete and team names.
 select payload into p from endzone_private.endzone_career_notifications where recipient_user='10000000-0000-4000-8000-000000000001' and kind='playoff_berth';
 if p is null or not (p->>'athlete')::boolean or p->>'name'<>'Signed Athlete' or p->>'team'<>'Bears B' or (p->>'seed')::int<>1 then raise exception 'athlete berth %',p;end if;
 if (select event_key from endzone_private.endzone_career_notifications where recipient_user='10000000-0000-4000-8000-000000000001' and kind='playoff_berth') not like '%:athlete:1' then raise exception 'athlete key';end if;
 select payload into p from endzone_private.endzone_career_notifications where recipient_user='10000000-0000-4000-8000-000000000001' and kind='league_champion';
 if not (p->>'won')::boolean or p->>'name'<>'Signed Athlete' then raise exception 'athlete champion %',p;end if;
 if not exists(select 1 from endzone_private.endzone_career_notifications where recipient_user='10000000-0000-4000-8000-000000000001' and kind='league_void') then raise exception 'athlete void notice';end if;
 -- Only their own team's events: nothing about other teams' eliminations or missing the cut.
 if exists(select 1 from endzone_private.endzone_career_notifications where recipient_user='10000000-0000-4000-8000-000000000001' and kind in('playoff_missed','playoff_eliminated')) then raise exception 'athlete got another team''s notice';end if;
 -- Coaches' notices are unchanged by the athlete fan-out.
 if exists(select 1 from endzone_private.endzone_career_notifications where recipient_user<>'10000000-0000-4000-8000-000000000001' and payload ? 'athlete') then raise exception 'coach payload changed';end if;
 -- Readable through the normal inbox RPC.
 perform set_config('role','authenticated',true);perform set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',true);
 if not exists(select 1 from jsonb_array_elements(public.endzone_career_inbox(null,false)->'items') x where x->>'kind'='league_champion') then raise exception 'inbox rpc';end if;
 perform set_config('role','postgres',true);
 if has_function_privilege('authenticated','endzone_private.endzone_league_playoff_notice_trigger()','execute') then raise exception 'unsafe grant';end if;
end$$;
do $$declare tc jsonb;t jsonb;l uuid;n int;begin
 select league_id into l from endzone_private.endzone_leagues where name='Notice League';
 select * into t from (select to_jsonb(x) from endzone_private.endzone_trophies x where x.season_id=l) q;
 if t is null or t->>'kind'<>'league' or t->>'title'<>'Notice League' or t->>'team_name'<>'Bears B' or t->>'user_id'<>'10000000-0000-4000-8000-000000000002' then raise exception 'league trophy %',t;end if;
 if t->>'opponent' not in('Comets C','Dragons D','Eagles E','Falcons F') then raise exception 'final opponent %',t->>'opponent';end if;
 if (select count(*) from endzone_private.endzone_trophies)<>1 then raise exception 'one trophy only';end if;
 -- Rings: coach, the contracted athlete, every computer player on the roster (32 slots, one held by the athlete).
 if (select count(*) from endzone_private.endzone_rings where season_id=l and holder='coach')<>1 then raise exception 'coach ring';end if;
 if (select count(*) from endzone_private.endzone_rings where season_id=l and holder='athlete' and athlete_user='10000000-0000-4000-8000-000000000001' and player_name='Signed Athlete')<>1 then raise exception 'athlete ring';end if;
 select count(*) into n from endzone_private.endzone_rings where season_id=l and holder='computer';
 if n<>(select count(*)-1 from public.endzone_roster_players where user_id='10000000-0000-4000-8000-000000000002') then raise exception 'computer rings %',n;end if;
 if exists(select 1 from endzone_private.endzone_rings where season_id=l and franchise_user<>'10000000-0000-4000-8000-000000000002') then raise exception 'only the champion';end if;
 -- Cosmetic only: no prize income.
 if exists(select 1 from public.endzone_financial_ledger where kind='prize_income') then raise exception 'no league prize';end if;
 -- Once: setting the champion again does nothing.
 update endzone_private.endzone_leagues set champion_user=null where league_id=l;
 update endzone_private.endzone_leagues set champion_user='10000000-0000-4000-8000-000000000002' where league_id=l;
 if (select count(*) from endzone_private.endzone_trophies)<>1 or (select count(*) from endzone_private.endzone_rings where season_id=l and holder='coach')<>1 then raise exception 'once per league';end if;
 -- Trophy case for the coach and the athlete; the ZoneBowl overview lists ZoneBowl titles only.
 perform set_config('role','authenticated',true);perform set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',true);
 tc:=public.endzone_trophy_case();
 if jsonb_array_length(tc->'trophies')<>1 or tc->'trophies'->0->>'kind'<>'league' or tc->'trophies'->0->>'title'<>'Notice League' or (tc->'trophies'->0->>'rings')::int<>n+2 or (tc->>'coachRings')::int<>1 then raise exception 'coach case %',tc;end if;
 if jsonb_array_length(public.endzone_zb_overview()->'trophyCase'->'trophies')<>0 or (public.endzone_zb_overview()->'trophyCase'->>'rings')::int<>0 then raise exception 'zonebowl panel shows league titles';end if;
 perform set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
 tc:=public.endzone_trophy_case();
 if jsonb_array_length(tc->'athleteRings')<>1 or tc->'athleteRings'->0->>'kind'<>'league' or tc->'athleteRings'->0->>'title'<>'Notice League' then raise exception 'athlete case %',tc;end if;
 perform set_config('role','postgres',true);
 if has_function_privilege('authenticated','endzone_private.endzone_league_award()','execute') then raise exception 'grant';end if;
end$$;
rollback;
