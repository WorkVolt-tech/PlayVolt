begin;
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',true);
select public.endzone_create_career('coach','Coach B','Team B','#123456','QB',1);
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
select public.endzone_create_career('athlete','Player A','','#123456','QB',1);
select public.endzone_list_free_agent(1,100000000,true);
select public.endzone_apply_team(1,(public.endzone_recruitment_teams(null)->0->>'teamId')::uuid,'b1000000-0000-4000-8000-000000000001');
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',true);
select public.endzone_propose_contract('b1000000-0000-4000-8000-000000000001','b2000000-0000-4000-8000-000000000001',0,120000000,3,20000000,'starter');
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
select public.endzone_respond_contract('b1000000-0000-4000-8000-000000000001','b2000000-0000-4000-8000-000000000001','agree');
select public.endzone_sign_contract('b1000000-0000-4000-8000-000000000001','b2000000-0000-4000-8000-000000000001');
do $$declare c uuid:='b2000000-0000-4000-8000-000000000001';e uuid:='b3000000-0000-4000-8000-000000000001';begin
 if public.endzone_propose_extension(c,e,2,3,0)<>e or public.endzone_propose_extension(c,e,2,3,0)<>e then raise exception 'retry';end if;
 begin perform public.endzone_respond_extension(c,e,'accept');raise exception 'expected other party';exception when others then if sqlerrm<>'RESPONSE_NOT_ALLOWED' then raise;end if;end;
 begin perform public.endzone_propose_extension(c,gen_random_uuid(),3,3,0);raise exception 'expected cap term';exception when others then if sqlerrm<>'INVALID_EXTENSION' then raise;end if;end;
 begin perform public.endzone_propose_extension(c,gen_random_uuid(),1,3,0);raise exception 'expected pending';exception when others then if sqlerrm<>'EXTENSION_PENDING' then raise;end if;end;
end$$;
reset role;
update public.endzone_franchises set balance_cents=0 where user_id='10000000-0000-4000-8000-000000000002';
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',true);
do $$begin
 begin perform public.endzone_respond_extension('b2000000-0000-4000-8000-000000000001','b3000000-0000-4000-8000-000000000001','accept');raise exception 'expected funds';exception when others then if sqlerrm<>'INSUFFICIENT_CASH' then raise;end if;end;
 if public.endzone_extension_history('b2000000-0000-4000-8000-000000000001')->0->>'status'<>'pending' then raise exception 'partial acceptance';end if;
end$$;
reset role;
update public.endzone_franchises set balance_cents=9980000000 where user_id='10000000-0000-4000-8000-000000000002';
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',true);
select public.endzone_respond_extension('b2000000-0000-4000-8000-000000000001','b3000000-0000-4000-8000-000000000001','accept');
select public.endzone_respond_extension('b2000000-0000-4000-8000-000000000001','b3000000-0000-4000-8000-000000000001','accept');
do $$begin
 if (public.endzone_contracts_snapshot(null)->0->>'seasons')::int<>5 or (public.endzone_contracts_snapshot(null)->0->>'reservedCents')::bigint<>600000000 or (select balance_cents from public.endzone_franchises)<>9980000000 then raise exception 'extension accounting';end if;
 if public.endzone_extension_history('b2000000-0000-4000-8000-000000000001')->0->>'status'<>'accepted' then raise exception 'history';end if;
end$$;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000099',true);
do $$begin begin perform public.endzone_extension_history('b2000000-0000-4000-8000-000000000001');raise exception 'expected privacy';exception when others then if sqlerrm<>'CONTRACT_REQUIRED' then raise;end if;end;end$$;
reset role;
do $$declare c uuid:='b2000000-0000-4000-8000-000000000001';begin
 if (select count(*) from endzone_private.endzone_contract_payments where contract_id=c)<>1 then raise exception 'duplicate bonus';end if;
 if (select seasons from endzone_private.endzone_contract_offers where offer_id=c)<>3 then raise exception 'original terms altered';end if;
 if endzone_private.endzone_release_contract(c)<>600000000 then raise exception 'extension severance guarantee';end if;
 if has_table_privilege('authenticated','endzone_private.endzone_extension_offers','select') or has_function_privilege('anon','public.endzone_extension_history(uuid)','execute') then raise exception 'unexpected grant';end if;
end$$;
rollback;
