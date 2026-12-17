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
select public.endzone_accept_sponsor(1,'a4000000-0000-4000-8000-000000000001','ironfield',50000,'ironfield-gloves');
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',true);
select public.endzone_accept_sponsor(0,'a4000000-0000-4000-8000-000000000002','ironfield',2500000,null);
reset role;
do $$
declare src uuid:='10000000-0000-4000-8000-000000000002';dst uuid:='10000000-0000-4000-8000-000000000003';ath uuid:='10000000-0000-4000-8000-000000000001';
 m uuid;j jsonb;results jsonb;final jsonb:='{"phase":"finished","quarter":4,"seconds":0,"playNumber":5,"score":{"home":21,"away":14}}';e jsonb; i int;ab bigint;fb bigint;remaining bigint;
begin
 select wallet_cents into ab from public.endzone_athletes where user_id=ath and slot=1;
 select balance_cents into fb from public.endzone_franchises where user_id=src;
 select remaining_cents into remaining from endzone_private.endzone_sponsor_programs where brand='ironfield';
 if remaining<>996169500 then raise exception 'bonus reservation incorrect: %',remaining;end if;
 -- Aborted fixtures cannot progress an objective.
 m:=gen_random_uuid();perform endzone_private.endzone_capture_match_rosters(m,src,dst);perform endzone_private.endzone_close_match_rosters(m,true);
 if exists(select 1 from endzone_private.endzone_sponsor_objective_matches where match_id=m) then raise exception 'abort counted';end if;
 for i in 1..4 loop
  m:=gen_random_uuid();j:=endzone_private.endzone_capture_match_rosters(m,src,dst);
  -- First fixture is a valid match but athlete commits a personal foul.
  e:=jsonb_build_object('plays',5,'flags',case when i=1 then 1 else 0 end,'personalFlags',case when i=1 then 1 else 0 end,'deliberateFlags',0,'disqualified',false);
  select jsonb_agg(jsonb_build_object('id',x->>'id','plays',case when (x->>'slot')::int<=11 then 5 else 0 end,
  'health',case when (x->>'slot')::int<=11 then jsonb_set(x->'health',array['lastExposure'],to_jsonb((x->'health'->>'lastExposure')::bigint+5)) else x->'health' end)
  ||case when x->>'athleteUser'=ath::text then jsonb_build_object('behaviorEvidence',e,'behaviorProgress',endzone_private.endzone_next_behavior(x->'behaviorProgress',e,5)) else '{}'::jsonb end order by x->>'id') into results from jsonb_array_elements((j->'home')||(j->'away')) x;
  if i=4 then update public.endzone_athletes set wallet_cents=9007199254740991 where user_id=ath and slot=1;end if;
  if not endzone_private.endzone_settle_registered_match(m,final,results) or endzone_private.endzone_settle_registered_match(m,final,results) then raise exception 'settlement replay';end if;
  if (select objective_progress from endzone_private.endzone_sponsor_contracts where user_id=ath and subject_slot=1)<>i-1 then raise exception 'athlete objective mismatch';end if;
  if (select objective_progress from endzone_private.endzone_sponsor_contracts where user_id=src and subject_slot=0)<>least(i,2) then raise exception 'team objective mismatch';end if;
  if (select wallet_cents from public.endzone_athletes where user_id=ath and slot=1)<>(case when i=4 then 9007199254740991 else ab end) then raise exception 'athlete payout mismatch';end if;
  if (select balance_cents from public.endzone_franchises where user_id=src)<>fb+(case when i>=2 then 1250000 else 0 end) then raise exception 'team payout mismatch';end if;
 end loop;
 if (select count(*) from endzone_private.endzone_sponsor_bonus_payments)<>1 or (select count(*) from endzone_private.endzone_sponsor_objective_matches)<>5 then raise exception 'duplicate or missing receipts';end if;
 if (select remaining_cents from endzone_private.endzone_sponsor_programs where brand='ironfield')<>remaining then raise exception 'reserved bonus charged again';end if;
 if has_function_privilege('authenticated','endzone_private.endzone_sponsor_match_objectives()','execute') or has_table_privilege('authenticated','endzone_private.endzone_sponsor_bonus_payments','select') then raise exception 'unsafe grants';end if;
 update public.endzone_athletes set wallet_cents=ab where user_id=ath and slot=1;
 update endzone_private.endzone_sponsor_contracts set starts_at=now()-interval '31 days',ends_at=now()-interval '1 day' where user_id=ath and subject_slot=1;
end$$;
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
select public.endzone_refresh_sponsors(1);
select public.endzone_refresh_sponsors(1);
do $$begin
 if (public.endzone_wallet_snapshot(1)->>'balanceCents')::bigint<>20075000 then raise exception 'earned retry paid incorrectly';end if;
 if not((public.endzone_sponsor_snapshot(1)->'contracts'->0->>'objectivePaid')::boolean) then raise exception 'missing objective UI';end if;
 if (select count(*) from jsonb_array_elements(public.endzone_wallet_snapshot(1)->'history') x where x->>'kind'='sponsorship_income')<>2 then raise exception 'missing wallet receipts';end if;
end$$;
rollback;
