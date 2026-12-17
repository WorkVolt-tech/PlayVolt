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
select public.endzone_accept_sponsor(0,'a6000000-0000-4000-8000-000000000001','ironfield',2500000,null);
do $$declare r uuid:='a6000000-0000-4000-8000-000000000002';c uuid:='c2000000-0000-4000-8000-000000000001';j jsonb;begin
 j:=public.endzone_team_gear_snapshot(0);
 if jsonb_array_length(j->'candidates')<>1 then raise exception 'candidate missing';end if;
 begin perform public.endzone_offer_team_gear(gen_random_uuid(),c,'apex-cleats');raise exception 'expected eligibility';exception when others then if sqlerrm<>'GEAR_REQUIREMENTS' then raise;end if;end;
 perform public.endzone_offer_team_gear(r,c,'ironfield-gloves');
 perform public.endzone_offer_team_gear(r,c,'ironfield-gloves');
 if jsonb_array_length(public.endzone_team_gear_snapshot(0)->'offers')<>1 then raise exception 'duplicate offer';end if;
end$$;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000003',true);
do $$begin
 begin perform public.endzone_offer_team_gear(gen_random_uuid(),'c2000000-0000-4000-8000-000000000001','ironfield-gloves');raise exception 'expected owner denial';exception when others then if sqlerrm<>'ROSTER_CONTRACT_REQUIRED' then raise;end if;end;
 if jsonb_array_length(public.endzone_team_gear_snapshot(0)->'offers')<>0 then raise exception 'offer leak';end if;
end$$;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
do $$declare r uuid:='a6000000-0000-4000-8000-000000000002';j jsonb;begin
 if public.endzone_equipment_snapshot(1)->'owned' ? 'ironfield-gloves' then raise exception 'gift without consent';end if;
 j:=public.endzone_respond_team_gear(1,r,true);
 if j->'offers'->0->>'status' is distinct from 'accepted' then raise exception 'acceptance missing';end if;
 perform public.endzone_respond_team_gear(1,r,true);
 if not(public.endzone_equipment_snapshot(1)->'owned' ? 'ironfield-gloves') or public.endzone_equipment_snapshot(1)->'equipped'<>'{}'::jsonb then raise exception 'ownership or equip consent';end if;
 if (public.endzone_wallet_snapshot(1)->>'balanceCents')::bigint<>20000000 then raise exception 'athlete charged';end if;
 begin perform public.endzone_respond_team_gear(1,r,false);raise exception 'expected conflict';exception when others then if sqlerrm<>'RESPONSE_CONFLICT' then raise;end if;end;
end$$;
reset role;
do $$begin
 if (select remaining_cents from endzone_private.endzone_sponsor_programs where brand='ironfield')<>996244500 then raise exception 'incorrect supply debit';end if;
 update endzone_private.endzone_sponsor_contracts set ends_at=now()-interval '1 day',starts_at=now()-interval '31 days' where subject_slot=0;
 if has_table_privilege('authenticated','endzone_private.endzone_team_gear_offers','select') or has_function_privilege('anon','public.endzone_respond_team_gear(int,uuid,boolean)','execute') then raise exception 'unsafe grant';end if;
end$$;
set local role authenticated;
do $$begin
 if not(public.endzone_equipment_snapshot(1)->'owned' ? 'ironfield-gloves') then raise exception 'gift confiscated';end if;
end$$;
rollback;
