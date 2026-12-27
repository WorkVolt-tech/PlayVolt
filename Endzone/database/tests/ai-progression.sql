-- Step 105: the Step 104 fixture re-run after ai-progression-staging.sql, plus computer-player growth.
begin;
insert into auth.users values ('10000000-0000-4000-8000-000000000003');
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',true);
select public.endzone_create_career('coach','Coach B','Team B','#123456','QB',1);
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000003',true);
select public.endzone_create_career('coach','Coach C','Team C','#123456','QB',1);
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
select public.endzone_create_career('athlete','Player A','','#123456','QB',1);
select public.endzone_list_free_agent(1,100000000,true);
select public.endzone_apply_team(1,(select (x->>'teamId')::uuid from jsonb_array_elements(public.endzone_recruitment_teams(null)) x where x->>'name'='Team B'),'c1000000-0000-4000-8000-000000000001');
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',true);
select public.endzone_propose_contract('c1000000-0000-4000-8000-000000000001','c2000000-0000-4000-8000-000000000001',0,120000000,3,20000000,'starter');
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
select public.endzone_respond_contract('c1000000-0000-4000-8000-000000000001','c2000000-0000-4000-8000-000000000001','agree');
select public.endzone_sign_contract('c1000000-0000-4000-8000-000000000001','c2000000-0000-4000-8000-000000000001');
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',true);
do $$declare c uuid:='c2000000-0000-4000-8000-000000000001';t uuid:='c3000000-0000-4000-8000-000000000001';dst uuid;begin
 dst:=(public.endzone_trade_teams(null)->0->>'teamId')::uuid;
 if jsonb_array_length(public.endzone_trade_teams(null))<>1 then raise exception 'directory';end if;
 if public.endzone_propose_trade(c,dst,50000000,t)<>t or public.endzone_propose_trade(c,dst,50000000,t)<>t then raise exception 'retry';end if;
 begin perform public.endzone_propose_trade(c,dst,60000000,t);raise exception 'expected conflict';exception when others then if sqlerrm<>'REQUEST_CONFLICT' then raise;end if;end;
 begin perform public.endzone_respond_trade(t,'accept');raise exception 'expected consent';exception when others then if sqlerrm<>'RESPONSE_NOT_ALLOWED' then raise;end if;end;
end$$;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000003',true);
select public.endzone_respond_trade('c3000000-0000-4000-8000-000000000001','accept');
do $$begin
 if public.endzone_trade_inbox(null)->0->>'status'<>'pending' or (public.endzone_trade_inbox(null)->0->>'athleteAccepted')::boolean then raise exception 'athlete consent skipped';end if;
end$$;
reset role;
update public.endzone_franchises set balance_cents=0 where user_id='10000000-0000-4000-8000-000000000003';
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
do $$begin
 begin perform public.endzone_respond_trade('c3000000-0000-4000-8000-000000000001','accept');raise exception 'expected funds';exception when others then if sqlerrm<>'INSUFFICIENT_CASH' then raise;end if;end;
 if public.endzone_trade_inbox(1)->0->>'status'<>'pending' then raise exception 'partial consent';end if;
end$$;
reset role;
update public.endzone_franchises set balance_cents=10000000000 where user_id='10000000-0000-4000-8000-000000000003';
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
select public.endzone_respond_trade('c3000000-0000-4000-8000-000000000001','accept');
select public.endzone_respond_trade('c3000000-0000-4000-8000-000000000001','accept');
do $$begin
 if public.endzone_trade_inbox(1)->0->>'status'<>'ready' or public.endzone_contracts_snapshot(1)->0->>'team'<>'Team B' or (public.endzone_wallet_snapshot(1)->>'balanceCents')::bigint<>20000000 then raise exception 'consent mutated contract';end if;
end$$;
do $$begin begin perform endzone_private.endzone_settle_registered_match(gen_random_uuid(),'{}','[]');raise exception 'expected denied';exception when insufficient_privilege then null;end;end$$;
reset role;
do $$
declare m uuid:='d2000000-0000-4000-8000-000000000001';src uuid:='10000000-0000-4000-8000-000000000002';dst uuid:='10000000-0000-4000-8000-000000000003';ath uuid:='10000000-0000-4000-8000-000000000001';j jsonb;results jsonb;bad jsonb;final jsonb:='{"phase":"finished","quarter":4,"seconds":0,"playNumber":1,"score":{"home":21,"away":14}}';
 inj jsonb:='{"fatigue":50,"injury":{"type":"strain","severity":"moderate","remainingMatches":2,"cleared":false},"injuryHistory":1,"lastExposure":1,"lastRecoveryMatch":0}';
begin
 perform endzone_private.commit_health(dst,'ai',32,0,gen_random_uuid(),'exposure',inj);
 j:=endzone_private.endzone_capture_match_rosters(m,src,dst);
 select jsonb_agg(jsonb_build_object('id',x->>'id','plays',case when (x->>'slot')::int<=11 then 1 else 0 end,
 'health',case when x->>'athleteUser'=ath::text then inj when (x->>'slot')::int<=11 then jsonb_set(x->'health',array['lastExposure'],to_jsonb((x->'health'->>'lastExposure')::bigint+1)) else x->'health' end) order by x->>'id') into results from jsonb_array_elements((j->'home')||(j->'away')) x;
 bad:=jsonb_set(results,array['0','plays'],'0'::jsonb);
 begin perform endzone_private.endzone_settle_registered_match(m,final,bad);raise exception 'expected invalid result';exception when others then if sqlerrm not in ('INVALID_MATCH_HEALTH','INCOMPLETE_PARTICIPATION') then raise;end if;end;
 if exists(select 1 from endzone_private.endzone_career_settlements where match_id=m) or exists(select 1 from endzone_private.endzone_match_player_receipts where match_id=m) then raise exception 'partial settlement';end if;
 if not endzone_private.endzone_settle_registered_match(m,final,results) or endzone_private.endzone_settle_registered_match(m,final,results) then raise exception 'settlement replay';end if;
 if (select xp from public.endzone_athletes where user_id=ath and slot=1)<>200 or (select level from public.endzone_athletes where user_id=ath and slot=1)<>2 then raise exception 'athlete XP';end if;
 if (select attribute_points from public.endzone_athletes where user_id=ath and slot=1)<>25 or (select skill_points from public.endzone_athletes where user_id=ath and slot=1)<>2 then raise exception 'progression rewards';end if;
 if (select health->'injury'->>'remainingMatches' from public.endzone_athletes where user_id=ath and slot=1)<>'2' or (select health->>'fatigue' from public.endzone_athletes where user_id=ath and slot=1)<>'5' then raise exception 'new injury recovery';end if;
 if (select health->'injury'->>'remainingMatches' from public.endzone_roster_players where user_id=dst and slot=32)<>'1' then raise exception 'existing injury recovery';end if;
 if (select count(*) from endzone_private.endzone_match_player_receipts where match_id=m)<>64 or exists(select 1 from endzone_private.endzone_match_roster_locks where match_id=m) then raise exception 'incomplete settlement';end if;
 begin perform endzone_private.endzone_settle_registered_match(m,final,bad);raise exception 'expected conflict';exception when others then if sqlerrm<>'MATCH_CONFLICT' then raise;end if;end;
 if has_function_privilege('authenticated','endzone_private.endzone_settle_registered_match(uuid,jsonb,jsonb)','execute') or has_table_privilege('authenticated','endzone_private.endzone_match_player_receipts','select') then raise exception 'unexpected grant';end if;
end$$;
-- Synthetic last-play medical termination: 22 eligible starters across both teams
-- before the play, two new injuries afterwards. No franchise result or winner bonus.
do $$
declare m uuid:='d2000000-0000-4000-8000-000000000002';src uuid:='10000000-0000-4000-8000-000000000002';dst uuid:='10000000-0000-4000-8000-000000000003';ath uuid:='10000000-0000-4000-8000-000000000001';
 j jsonb;results jsonb;bad jsonb;franchise_before jsonb;coach_before jsonb;xp_before bigint;
 final jsonb:='{"phase":"finished","quarter":4,"seconds":0,"playNumber":1,"score":{"home":7,"away":3},"medicalNoContest":true}';
 injury jsonb:='{"type":"strain","severity":"moderate","remainingMatches":2,"cleared":false}';
begin
 -- Clear the first fixture's athlete injury for this independent synthetic play.
 update public.endzone_athletes set health=jsonb_set(health,array['injury'],'null'::jsonb) where user_id=ath and slot=1;
 update public.endzone_roster_players set health=jsonb_set(health,array['injury'],injury) where user_id in(src,dst) and slot>11;
 j:=endzone_private.endzone_capture_match_rosters(m,src,dst);
 select jsonb_agg(to_jsonb(f) order by user_id) into franchise_before from public.endzone_franchises f where user_id in(src,dst);
 select jsonb_agg(to_jsonb(c) order by user_id) into coach_before from public.endzone_coaches c where user_id in(src,dst);
 select xp into xp_before from public.endzone_athletes where user_id=ath and slot=1;
 select jsonb_agg(jsonb_build_object('id',x->>'id','plays',case when (x->>'slot')::int<=11 then 1 else 0 end,
 'health',case when (x->>'slot')::int=11 then jsonb_set(jsonb_set(jsonb_set(x->'health',array['lastExposure'],to_jsonb((x->'health'->>'lastExposure')::bigint+1)),array['injuryHistory'],to_jsonb((x->'health'->>'injuryHistory')::bigint+1)),array['injury'],injury)
 when (x->>'slot')::int<=11 then jsonb_set(x->'health',array['lastExposure'],to_jsonb((x->'health'->>'lastExposure')::bigint+1)) else x->'health' end) order by x->>'id') into results from jsonb_array_elements((j->'home')||(j->'away')) x;
 -- Same real participation but no new injuries: reject a fabricated no-contest.
 select jsonb_agg(case when (x->>'id') like '%:11' then jsonb_set(jsonb_set(x,array['health','injury'],'null'::jsonb),array['health','injuryHistory'],to_jsonb((x->'health'->>'injuryHistory')::bigint-1)) else x end order by x->>'id') into bad from jsonb_array_elements(results) x;
 begin perform endzone_private.endzone_settle_registered_match(m,final,bad);raise exception 'expected shortage guard';exception when others then if sqlerrm<>'INVALID_MEDICAL_TERMINATION' then raise;end if;end;
 if exists(select 1 from endzone_private.endzone_career_settlements where match_id=m) then raise exception 'partial medical settlement';end if;
 if not endzone_private.endzone_settle_registered_match(m,final,results) or endzone_private.endzone_settle_registered_match(m,final,results) then raise exception 'medical settlement retry';end if;
 -- Step 104: no winner in a medical no-contest, so shared 50 plus the full playing-time bonus 100.
 if (select xp from public.endzone_athletes where user_id=ath and slot=1)<>xp_before+150 then raise exception 'medical athlete XP';end if;
 if franchise_before<>(select jsonb_agg(to_jsonb(f) order by user_id) from public.endzone_franchises f where user_id in(src,dst)) or coach_before<>(select jsonb_agg(to_jsonb(c) order by user_id) from public.endzone_coaches c where user_id in(src,dst)) then raise exception 'medical franchise rewards';end if;
 if (select count(*) from endzone_private.endzone_match_player_receipts where match_id=m and plays=1)<>22 or exists(select 1 from endzone_private.endzone_match_roster_locks where match_id=m) then raise exception 'medical participation or lock';end if;
 if (select count(*) from endzone_private.endzone_match_player_receipts where match_id=m and player_id like '%:11' and health_after->'injury'->>'remainingMatches'='2')<>2 then raise exception 'medical injury retention';end if;
end$$;

-- Step 104: a reserve who did not get on the field still earns the shared team XP (50, plus 50 for a win).
do $$
declare m uuid:='d2000000-0000-4000-8000-000000000003';src uuid:='10000000-0000-4000-8000-000000000002';dst uuid:='10000000-0000-4000-8000-000000000003';ath uuid:='10000000-0000-4000-8000-000000000001';
 j jsonb;results jsonb;me jsonb;sub text;xp_before bigint;won boolean;expected int;
 final jsonb:='{"phase":"finished","quarter":4,"seconds":0,"playNumber":1,"score":{"home":10,"away":3}}';
begin
 update public.endzone_roster_players set health=jsonb_set(health,array['injury'],'null'::jsonb) where user_id in(src,dst);
 update public.endzone_athletes set health=jsonb_set(health,array['injury'],'null'::jsonb) where user_id=ath and slot=1;
 j:=endzone_private.endzone_capture_match_rosters(m,src,dst);
 select x into me from jsonb_array_elements((j->'home')||(j->'away')) x where x->>'athleteUser'=ath::text;
 won:=(j->'home') @> jsonb_build_array(me);
 -- His snap goes to a reserve of the same team who would not have played.
 select x->>'id' into sub from jsonb_array_elements(case when won then j->'home' else j->'away' end) x where (x->>'slot')::int>11 and x->>'athleteUser' is null order by (x->>'slot')::int limit 1;
 select xp into xp_before from public.endzone_athletes where user_id=ath and slot=1;
 select jsonb_agg(jsonb_build_object('id',x->>'id','plays',case when x->>'id'=me->>'id' then 0 when x->>'id'=sub or (x->>'slot')::int<=11 and (me->>'slot')::int<=11 or (x->>'slot')::int<=11 then 1 else 0 end,'health',x->'health') order by x->>'id') into results from jsonb_array_elements((j->'home')||(j->'away')) x;
 -- Starters (and the reserve who took his snap) were exposed once; he was not.
 select jsonb_agg(case when (x->>'plays')::int=1 then jsonb_set(x,array['health','lastExposure'],to_jsonb((x->'health'->>'lastExposure')::bigint+1)) else x end order by x->>'id') into results from jsonb_array_elements(results) x;
 if (me->>'slot')::int>11 then
  -- He was a reserve already: nobody's snap moves.
  select jsonb_agg(case when x->>'id'=sub then jsonb_set(jsonb_set(x,array['plays'],'0'::jsonb),array['health','lastExposure'],to_jsonb((x->'health'->>'lastExposure')::bigint-1)) else x end order by x->>'id') into results from jsonb_array_elements(results) x;
 end if;
 expected:=case when won then 100 else 50 end;
 if not endzone_private.endzone_settle_registered_match(m,final,results) then raise exception 'reserve settlement';end if;
 if (select xp from public.endzone_athletes where user_id=ath and slot=1)<>xp_before+expected then raise exception 'reserve shared XP: %',(select xp from public.endzone_athletes where user_id=ath and slot=1)-xp_before;end if;
 if (select xp_awarded from endzone_private.endzone_match_player_receipts where match_id=m and player_id=me->>'id')<>expected then raise exception 'reserve receipt';end if;
end$$;
-- The formula itself.
do $$begin
 if endzone_private.endzone_match_xp(130,130,true,true)<>200 or endzone_private.endzone_match_xp(130,130,false,true)<>150
  or endzone_private.endzone_match_xp(0,130,true,true)<>100 or endzone_private.endzone_match_xp(0,130,false,true)<>50
  or endzone_private.endzone_match_xp(0,130,true,false)<>0 or endzone_private.endzone_match_xp(33,130,false,true)<>76
  or endzone_private.endzone_match_xp(140,130,true,true) is not null then raise exception 'match XP formula';end if;
 if has_function_privilege('authenticated','endzone_private.endzone_match_xp(int,int,boolean,boolean)','execute') then raise exception 'unexpected grant';end if;
end$$;

-- Step 105: computer players bank match XP and turn it into rating after the rosters unlock.
do $$
declare m uuid:='d2000000-0000-4000-8000-000000000004';src uuid:='10000000-0000-4000-8000-000000000002';dst uuid:='10000000-0000-4000-8000-000000000003';
 j jsonb;results jsonb;home_ai jsonb;away_res jsonb;r0 int;r1 int;r2 int;
 final jsonb:='{"phase":"finished","quarter":4,"seconds":0,"playNumber":1,"score":{"home":17,"away":3}}';
begin
 if endzone_private.endzone_ai_point_cost(50)<>800 or endzone_private.endzone_ai_point_cost(60)<>800 or endzone_private.endzone_ai_point_cost(79)<>1560
  or endzone_private.endzone_ai_point_cost(80)<>1600 or endzone_private.endzone_ai_point_cost(98)<>3760 or endzone_private.endzone_ai_point_cost(99) is not null then raise exception 'AI point cost';end if;
 update public.endzone_roster_players set health=jsonb_set(health,array['injury'],'null'::jsonb) where user_id in(src,dst);
 j:=endzone_private.endzone_capture_match_rosters(m,src,dst);
 -- Two home computer starters close to their next point, one starter at 98 close to 99, one home reserve.
 select x into home_ai from jsonb_array_elements(j->'home') x where x->>'contractId' is null and (x->>'slot')::int<=11 order by (x->>'slot')::int limit 1;
 if home_ai is null then raise exception 'fixture: no home computer starter';end if;
 select rating into r0 from public.endzone_roster_players where user_id=(home_ai->>'rosterUser')::uuid and slot=(home_ai->>'slot')::int;
 -- Banked XP is not part of the locked snapshot; set it directly (the lock guards only identity, depth, rating and salary).
 update public.endzone_roster_players set growth_xp=endzone_private.endzone_ai_point_cost(r0)-50 where user_id=(home_ai->>'rosterUser')::uuid and slot=(home_ai->>'slot')::int;
 select jsonb_agg(jsonb_build_object('id',x->>'id','plays',case when (x->>'slot')::int<=11 then 1 else 0 end,
  'health',case when (x->>'slot')::int<=11 then jsonb_set(x->'health',array['lastExposure'],to_jsonb((x->'health'->>'lastExposure')::bigint+1)) else x->'health' end) order by x->>'id') into results from jsonb_array_elements((j->'home')||(j->'away')) x;
 if not endzone_private.endzone_settle_registered_match(m,final,results) then raise exception 'AI growth settlement';end if;
 -- Won the full game: 200 XP; 50 of it fills the point, 150 banked.
 select rating into r1 from public.endzone_roster_players where user_id=(home_ai->>'rosterUser')::uuid and slot=(home_ai->>'slot')::int;
 if r1<>r0+1 or (select growth_xp from public.endzone_roster_players where user_id=(home_ai->>'rosterUser')::uuid and slot=(home_ai->>'slot')::int)<>150
  or (select xp from public.endzone_roster_players where user_id=(home_ai->>'rosterUser')::uuid and slot=(home_ai->>'slot')::int)<200 then raise exception 'AI rating growth';end if;
 if (select xp_awarded from endzone_private.endzone_match_player_receipts where match_id=m and player_id=home_ai->>'id')<>200 then raise exception 'AI receipt XP';end if;
 -- Reserves of the losing team: 50 shared XP, no rating change, banked.
 if exists(select 1 from endzone_private.endzone_match_player_receipts x where match_id=m and team='away' and player_kind='ai' and plays=0 and xp_awarded<>50) then raise exception 'AI reserve XP';end if;
 -- Settlement replay does not grow anyone twice.
 if endzone_private.endzone_settle_registered_match(m,final,results) then raise exception 'replay';end if;
 if (select rating from public.endzone_roster_players where user_id=(home_ai->>'rosterUser')::uuid and slot=(home_ai->>'slot')::int)<>r1 then raise exception 'double growth';end if;
 -- A new player in the slot starts with no banked XP.
 update public.endzone_roster_players set name='New Rookie' where user_id=(home_ai->>'rosterUser')::uuid and slot=(home_ai->>'slot')::int;
 if (select xp+growth_xp from public.endzone_roster_players where user_id=(home_ai->>'rosterUser')::uuid and slot=(home_ai->>'slot')::int)<>0 then raise exception 'progress reset';end if;
 -- Ceiling: 99, like a real athlete.
 update public.endzone_roster_players set rating=98,growth_xp=1800 where user_id=(home_ai->>'rosterUser')::uuid and slot=(home_ai->>'slot')::int;
 if exists(select 1 from endzone_private.endzone_match_roster_locks where franchise_user in(src,dst)) then raise exception 'rosters still locked';end if;
end$$;
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',true);
do $$declare s jsonb:=public.endzone_roster_snapshot();p jsonb;begin
 select x into p from jsonb_array_elements(s->'players') x where not (x->>'human')::boolean limit 1;
 if not (p ? 'xp' and p ? 'growthXp' and p ? 'pointCostXp') then raise exception 'snapshot progress fields: %',p;end if;
 if exists(select 1 from jsonb_array_elements(s->'players') x where (x->>'human')::boolean and x->'xp'<>'null'::jsonb) then raise exception 'human progress leaked';end if;
end$$;
reset role;

rollback;
