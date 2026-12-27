-- Step 110: ZoneBowl rewards — champion (trophy, rings, prize, XP, reputation, athlete XP, notice), runner-up,
-- semi-finalist, no reward when the coach misses the playoffs; once per season; trophy case; grants.
begin;
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',true);
select public.endzone_create_career('coach','Coach B','Team B','#123456','QB',1);
-- A real athlete signs with Team B (same path as the Step 107 test).
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
select public.endzone_create_career('athlete','Player A','','#123456','QB',1);
select public.endzone_list_free_agent(1,100000000,true);
select public.endzone_apply_team(1,(select (x->>'teamId')::uuid from jsonb_array_elements(public.endzone_recruitment_teams(null)) x where x->>'name'='Team B'),'b7000000-0000-4000-8000-000000000002');
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',true);
select public.endzone_propose_contract('b7000000-0000-4000-8000-000000000002','b7100000-0000-4000-8000-000000000002',0,120000000,3,20000000,'starter');
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
select public.endzone_respond_contract('b7000000-0000-4000-8000-000000000002','b7100000-0000-4000-8000-000000000002','agree');
select public.endzone_sign_contract('b7000000-0000-4000-8000-000000000002','b7100000-0000-4000-8000-000000000002');
reset role;
-- Plays out the current season of the coach: he wins his regular-season games when p_win_regular, the given
-- playoff results for his semi-final / final; computer games are recorded directly.
create function pg_temp.play_season(p_win_regular boolean,p_win_semi boolean,p_win_final boolean) returns uuid language plpgsql as $$
declare coach uuid:='10000000-0000-4000-8000-000000000002';s uuid;f record;m uuid;win boolean;guard int:=0;
begin
 select season_id into s from endzone_private.endzone_zb_seasons where coach_user=coach and status in('regular','playoffs');
 loop
  guard:=guard+1;exit when guard>40;
  select * into f from endzone_private.endzone_zb_fixtures x where x.season_id=s and x.status='scheduled' and x.round_no=(select round_no from endzone_private.endzone_zb_seasons where season_id=s) order by (coach in(x.home_id,x.away_id)) limit 1;
  exit when not found;
  if coach in(f.home_id,f.away_id) then
   win:=case when f.playoff_round is null then p_win_regular when f.playoff_round=1 then p_win_semi else p_win_final end;
   perform set_config('request.jwt.claim.sub',coach::text,true);
   set local role authenticated;
   m:=(public.endzone_zb_play(f.match_id,gen_random_uuid())->>'matchId')::uuid;
   reset role;
   update endzone_private.endzone_cpu_matches set status='settled',final=jsonb_build_object('phase','finished','quarter',4,'seconds',0,'playNumber',100,'score',jsonb_build_object('home',case when win then 28 else 3 end,'away',case when win then 10 else 31 end)),closed_at=clock_timestamp() where match_id=m;
  else
   update endzone_private.endzone_zb_fixtures set status='settled',home_score=20+(abs(hashtext(match_id::text))%10),away_score=10+(abs(hashtext(match_id::text||'a'))%9),settled_at=clock_timestamp() where match_id=f.match_id;
   perform endzone_private.endzone_zb_advance(s);
  end if;
 end loop;
 return s;
end$$;
do $$declare coach uuid:='10000000-0000-4000-8000-000000000002';ath uuid:='10000000-0000-4000-8000-000000000001';s uuid;b0 bigint;cx0 bigint;fx0 bigint;rep0 int;ax0 bigint;aw jsonb;tc jsonb;begin
 select xp into ax0 from public.endzone_athletes where user_id=ath and slot=1;
 select balance_cents,xp,reputation into b0,fx0,rep0 from public.endzone_franchises where user_id=coach;select xp into cx0 from public.endzone_coaches where user_id=coach;
 perform set_config('request.jwt.claim.sub',coach::text,true);
 set local role authenticated;perform public.endzone_zb_start(gen_random_uuid());reset role;
 s:=pg_temp.play_season(true,true,true);
 select awards into aw from endzone_private.endzone_zb_seasons where season_id=s and status='complete' and champion=coach;
 if aw->>'place'<>'champion' or (aw->>'prizeCents')::bigint<>200000000 or (aw->>'rings')::int<33 then raise exception 'champion awards: %',aw;end if;
 if (select balance_cents from public.endzone_franchises where user_id=coach)<>b0+200000000 then raise exception 'prize paid';end if;
 if not exists(select 1 from public.endzone_financial_ledger where user_id=coach and entry_id=s and kind='prize_income' and amount_cents=200000000) then raise exception 'ledger';end if;
 if (select xp from public.endzone_coaches where user_id=coach)<cx0+3000 or (select reputation from public.endzone_franchises where user_id=coach)<>least(100,rep0+3) then raise exception 'coach XP / reputation';end if;
 if (select count(*) from endzone_private.endzone_trophies where user_id=coach and season_id=s and kind='zonebowl' and (score->>'you')::int=28)<>1 then raise exception 'trophy';end if;
 if (select count(*) from endzone_private.endzone_rings where season_id=s and holder='coach')<>1 or (select count(*) from endzone_private.endzone_rings where season_id=s and holder='computer')<>31 then raise exception 'rings: coach + 31 computer players';end if;
 if not exists(select 1 from endzone_private.endzone_rings where season_id=s and holder='athlete' and athlete_user=ath and athlete_slot=1 and player_name='Player A') or (aw->>'athletes')::int<>1 then raise exception 'athlete ring';end if;
 if (select xp from public.endzone_athletes where user_id=ath and slot=1)<ax0+300 then raise exception 'athlete +300 XP';end if;
 if not exists(select 1 from endzone_private.endzone_career_notifications where recipient_user=ath and kind='league_champion' and payload->>'zonebowl'='true') then raise exception 'athlete notice';end if;
 if not exists(select 1 from endzone_private.endzone_career_notifications where recipient_user=coach and kind='league_champion' and payload->>'zonebowl'='true' and payload->>'won'='true') then raise exception 'champion notice';end if;
 -- Once per season: completing again changes nothing.
 update endzone_private.endzone_zb_seasons set status='complete' where season_id=s;
 if (select count(*) from public.endzone_financial_ledger where user_id=coach and kind='prize_income')<>1 then raise exception 'once';end if;
 -- Runner-up.
 select balance_cents into b0 from public.endzone_franchises where user_id=coach;
 set local role authenticated;perform public.endzone_zb_start(gen_random_uuid());reset role;
 s:=pg_temp.play_season(true,true,false);
 select awards into aw from endzone_private.endzone_zb_seasons where season_id=s;
 if aw->>'place'<>'runner-up' or (select balance_cents from public.endzone_franchises where user_id=coach)<>b0+75000000 or exists(select 1 from endzone_private.endzone_rings where season_id=s) or exists(select 1 from endzone_private.endzone_trophies where season_id=s) then raise exception 'runner-up: %',aw;end if;
 if not exists(select 1 from endzone_private.endzone_career_notifications where recipient_user=coach and kind='league_champion' and payload->>'zonebowl'='true' and payload->>'won'='false') then raise exception 'runner-up notice';end if;
 -- Semi-finalist.
 select balance_cents into b0 from public.endzone_franchises where user_id=coach;
 set local role authenticated;perform public.endzone_zb_start(gen_random_uuid());reset role;
 s:=pg_temp.play_season(true,false,false);
 if (select awards->>'place' from endzone_private.endzone_zb_seasons where season_id=s)<>'semi-final' or (select balance_cents from public.endzone_franchises where user_id=coach)<>b0+30000000 then raise exception 'semi-final';end if;
 -- Missed the playoffs: nothing.
 select balance_cents into b0 from public.endzone_franchises where user_id=coach;
 set local role authenticated;perform public.endzone_zb_start(gen_random_uuid());reset role;
 s:=pg_temp.play_season(false,false,false);
 if (select status from endzone_private.endzone_zb_seasons where season_id=s)<>'complete' or (select awards->>'place' from endzone_private.endzone_zb_seasons where season_id=s) is not null
  or (select balance_cents from public.endzone_franchises where user_id=coach)<>b0 then raise exception 'missed playoffs: nothing';end if;
 -- Trophy case and overview.
 set local role authenticated;
 tc:=public.endzone_trophy_case();
 if jsonb_array_length(tc->'trophies')<>1 or (tc->>'coachRings')::int<>1 then raise exception 'trophy case: %',tc;end if;
 perform set_config('request.jwt.claim.sub',ath::text,true);
 if jsonb_array_length(public.endzone_trophy_case()->'athleteRings')<>1 then raise exception 'athlete sees his ring';end if;
 perform set_config('request.jwt.claim.sub',coach::text,true);
 if (public.endzone_zb_overview()->'trophyCase'->>'rings')::int<>1 or jsonb_array_length(public.endzone_zb_overview()->'trophyCase'->'trophies')<>1 then raise exception 'overview trophy case';end if;
 reset role;
end$$;
do $$begin
 if has_function_privilege('anon','public.endzone_trophy_case()','execute') or not has_function_privilege('authenticated','public.endzone_trophy_case()','execute')
  or has_table_privilege('authenticated','endzone_private.endzone_rings','select') or has_function_privilege('authenticated','endzone_private.endzone_zb_award()','execute') then raise exception 'grants';end if;
end$$;
rollback;
