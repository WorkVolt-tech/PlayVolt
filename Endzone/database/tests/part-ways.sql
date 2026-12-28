-- Step 112: "Ask to part ways" — offer, accept / decline / counter, coach accepts the counter or withdraws, one open
-- request, expiry, amount limits, release at the agreed amount, notices, grants.
begin;
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',true);
select public.endzone_create_career('coach','Coach B','Team B','#123456','QB',1);
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
select public.endzone_create_career('athlete','Player A','','#123456','QB',1);
select public.endzone_list_free_agent(1,100000000,true);
select public.endzone_apply_team(1,(select (x->>'teamId')::uuid from jsonb_array_elements(public.endzone_recruitment_teams(null)) x where x->>'name'='Team B'),'b7000000-0000-4000-8000-000000000003');
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',true);
select public.endzone_propose_contract('b7000000-0000-4000-8000-000000000003','b7100000-0000-4000-8000-000000000003',0,120000000,3,20000000,'starter');
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
select public.endzone_respond_contract('b7000000-0000-4000-8000-000000000003','b7100000-0000-4000-8000-000000000003','agree');
select public.endzone_sign_contract('b7000000-0000-4000-8000-000000000003','b7100000-0000-4000-8000-000000000003');
do $$declare c uuid:='b7100000-0000-4000-8000-000000000003';coach text:='10000000-0000-4000-8000-000000000002';ath text:='10000000-0000-4000-8000-000000000001';
 r jsonb;w0 bigint;b0 bigint;begin
 -- The athlete cannot send one; the coach's amount must be 0..full remaining (3 × 1,200,000).
 begin perform public.endzone_part_ways_offer(c,0,null,gen_random_uuid());raise exception 'expected coach only';exception when others then if sqlerrm<>'CONTRACT_REQUIRED' then raise;end if;end;
 perform set_config('request.jwt.claim.sub',coach,true);
 begin perform public.endzone_part_ways_offer(c,360000001,null,gen_random_uuid());raise exception 'expected too much';exception when others then if sqlerrm<>'INVALID_AMOUNT' then raise;end if;end;
 begin perform public.endzone_part_ways_offer(c,-1,null,gen_random_uuid());raise exception 'expected negative';exception when others then if sqlerrm<>'INVALID_AMOUNT' then raise;end if;end;
 -- 1) Offer, athlete declines.
 r:=public.endzone_part_ways_offer(c,100000000,'Fresh start for both of us','e1000000-0000-4000-8000-000000000001');
 if r->>'status'<>'open' or (r->>'fullCents')::bigint<>360000000 or r->>'athlete'<>'Player A' then raise exception 'offer: %',r;end if;
 if public.endzone_part_ways_offer(c,100000000,'Fresh start for both of us','e1000000-0000-4000-8000-000000000001')<>r then raise exception 'idempotent offer';end if;
 begin perform public.endzone_part_ways_offer(c,0,null,gen_random_uuid());raise exception 'expected one open';exception when others then if sqlerrm<>'REQUEST_OPEN' then raise;end if;end;
 perform set_config('request.jwt.claim.sub',ath,true);
 reset role;
 if not exists(select 1 from endzone_private.endzone_career_notifications where recipient_user=ath::uuid and kind='part_ways_request' and (payload->>'amountCents')::bigint=100000000) then raise exception 'request notice';end if;
 set local role authenticated;
 if (public.endzone_part_ways_list()->0->>'side')<>'athlete' then raise exception 'athlete sees it';end if;
 r:=public.endzone_part_ways_respond('e1000000-0000-4000-8000-000000000001','decline',null);
 if r->>'status'<>'declined' or public.endzone_part_ways_respond('e1000000-0000-4000-8000-000000000001','decline',null)<>r then raise exception 'decline + retry';end if;
 reset role;
 if not exists(select 1 from endzone_private.endzone_career_notifications where recipient_user=coach::uuid and kind='part_ways_status' and payload->>'status'='declined') then raise exception 'coach told';end if;
 set local role authenticated;
 reset role;
 if exists(select 1 from endzone_private.endzone_contracts where contract_id=c and closed_at is not null) then raise exception 'still under contract';end if;
 set local role authenticated;
 -- 2) Offer, coach withdraws.
 perform set_config('request.jwt.claim.sub',coach,true);
 perform public.endzone_part_ways_offer(c,50000000,null,'e1000000-0000-4000-8000-000000000002');
 if public.endzone_part_ways_respond('e1000000-0000-4000-8000-000000000002','withdraw',null)->>'status'<>'withdrawn' then raise exception 'withdraw';end if;
 -- 3) Offer expires.
 perform public.endzone_part_ways_offer(c,50000000,null,'e1000000-0000-4000-8000-000000000003');
 reset role;
 update endzone_private.endzone_part_ways set expires_at=clock_timestamp()-interval '1 minute' where request_id='e1000000-0000-4000-8000-000000000003';
 set local role authenticated;
 perform set_config('request.jwt.claim.sub',ath,true);
 begin perform public.endzone_part_ways_respond('e1000000-0000-4000-8000-000000000003','accept',null);raise exception 'expected expired';exception when others then if sqlerrm<>'REQUEST_CLOSED' then raise;end if;end;
 perform public.endzone_part_ways_list(); -- the refused answer rolled back with its error; the next look lapses it
 reset role;
 if (select status from endzone_private.endzone_part_ways where request_id='e1000000-0000-4000-8000-000000000003')<>'expired' then raise exception 'expired';end if;
 set local role authenticated;
 -- 4) Offer, athlete counters, coach accepts the counter: released at the counter amount.
 perform set_config('request.jwt.claim.sub',coach,true);
 perform public.endzone_part_ways_offer(c,100000000,null,'e1000000-0000-4000-8000-000000000004');
 perform set_config('request.jwt.claim.sub',ath,true);
 begin perform public.endzone_part_ways_respond('e1000000-0000-4000-8000-000000000004','counter',100000000);raise exception 'expected more than the offer';exception when others then if sqlerrm<>'INVALID_AMOUNT' then raise;end if;end;
 begin perform public.endzone_part_ways_respond('e1000000-0000-4000-8000-000000000004','counter',360000001);raise exception 'expected at most full';exception when others then if sqlerrm<>'INVALID_AMOUNT' then raise;end if;end;
 r:=public.endzone_part_ways_respond('e1000000-0000-4000-8000-000000000004','counter',200000000);
 if r->>'status'<>'countered' or (r->>'counterCents')::bigint<>200000000 then raise exception 'counter: %',r;end if;
 begin perform public.endzone_part_ways_respond('e1000000-0000-4000-8000-000000000004','accept',null);raise exception 'expected waiting';exception when others then if sqlerrm<>'WAITING_FOR_COACH' then raise;end if;end;
 select wallet_cents into w0 from public.endzone_athletes where user_id=ath::uuid and slot=1;
 perform set_config('request.jwt.claim.sub',coach,true);
 select balance_cents into b0 from public.endzone_franchises where user_id=coach::uuid;
 r:=public.endzone_part_ways_respond('e1000000-0000-4000-8000-000000000004','accept',null);
 if r->>'status'<>'accepted' or (r->>'agreedCents')::bigint<>200000000 then raise exception 'accepted: %',r;end if;
 if public.endzone_part_ways_respond('e1000000-0000-4000-8000-000000000004','accept',null)<>r then raise exception 'accept retry';end if;
 if (select wallet_cents from public.endzone_athletes where user_id=ath::uuid and slot=1)<>w0+200000000 then raise exception 'athlete paid the counter';end if;
 if (select balance_cents from public.endzone_franchises where user_id=coach::uuid)<>b0-200000000 then raise exception 'coach paid the counter';end if;
 reset role;
 if (select severance_cents from endzone_private.endzone_contracts where contract_id=c and closed_at is not null)<>200000000 then raise exception 'contract closed at the agreed amount';end if;
 set local role authenticated;
 if exists(select 1 from jsonb_array_elements(public.endzone_roster_snapshot()->'players') x where (x->>'human')::boolean) then raise exception 'spot back to a computer player';end if;
 reset role;
 if not exists(select 1 from endzone_private.endzone_career_notifications where recipient_user=ath::uuid and kind='part_ways_status' and payload->>'status'='accepted') then raise exception 'athlete told';end if;
 set local role authenticated;
 reset role;
 if not exists(select 1 from endzone_private.endzone_career_notifications where recipient_user=ath::uuid and kind='contract_closed') then raise exception 'contract closed notice';end if;
 set local role authenticated;
 begin perform public.endzone_part_ways_offer(c,0,null,gen_random_uuid());raise exception 'expected closed';exception when others then if sqlerrm<>'CONTRACT_CLOSED' then raise;end if;end;
end$$;
reset role;
do $$begin
 if has_function_privilege('anon','public.endzone_part_ways_offer(uuid,bigint,text,uuid)','execute') or not has_function_privilege('authenticated','public.endzone_part_ways_list()','execute')
  or has_function_privilege('authenticated','endzone_private.endzone_part_ways_release(uuid,bigint)','execute') or has_table_privilege('authenticated','endzone_private.endzone_part_ways','select') then raise exception 'grants';end if;
end$$;
rollback;
