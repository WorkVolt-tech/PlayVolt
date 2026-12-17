begin;
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',true);
select public.endzone_create_career('coach','Coach B','Team B','#123456','QB',1);
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
select public.endzone_create_career('athlete','Player A','','#123456','QB',1);
select public.endzone_list_free_agent(1,100000000,true);
select public.endzone_apply_team(1,(public.endzone_recruitment_teams(null)->0->>'teamId')::uuid,'91000000-0000-4000-8000-000000000001');
do $$begin
 begin perform public.endzone_propose_contract('91000000-0000-4000-8000-000000000001',gen_random_uuid(),0,100000000,1,0,'starter');raise exception 'expected coach first';exception when others then if sqlerrm<>'COACH_OFFER_REQUIRED' then raise;end if;end;
end$$;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',true);
do $$declare app uuid:='91000000-0000-4000-8000-000000000001';o uuid:='92000000-0000-4000-8000-000000000001';begin
 begin perform public.endzone_propose_contract(app,gen_random_uuid(),0,10000000000,1,0,'starter');raise exception 'expected cap';exception when others then if sqlerrm<>'SALARY_CAP' then raise;end if;end;
 if public.endzone_propose_contract(app,o,0,100000000,2,10000000,'starter')<>o or public.endzone_propose_contract(app,o,0,100000000,2,10000000,'starter')<>o then raise exception 'retry';end if;
 begin perform public.endzone_respond_contract(app,o,'agree');raise exception 'expected consent';exception when others then if sqlerrm<>'RESPONSE_NOT_ALLOWED' then raise;end if;end;
end$$;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
do $$declare app uuid:='91000000-0000-4000-8000-000000000001';o uuid:='92000000-0000-4000-8000-000000000002';begin
 perform public.endzone_propose_contract(app,o,1,120000000,3,20000000,'rotation');
 begin perform public.endzone_respond_contract(app,'92000000-0000-4000-8000-000000000001','agree');raise exception 'expected superseded';exception when others then if sqlerrm<>'OFFER_CLOSED' then raise;end if;end;
end$$;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',true);
do $$declare app uuid:='91000000-0000-4000-8000-000000000001';o uuid:='92000000-0000-4000-8000-000000000002';j jsonb;begin
 perform public.endzone_respond_contract(app,o,'agree');
 perform public.endzone_respond_contract(app,o,'agree');
 j:=public.endzone_contract_history(app);
 if jsonb_array_length(j)<>2 or j->0->>'status'<>'agreed' or j->1->>'status'<>'superseded' or (j->0->>'salaryCents')::bigint<>120000000 then raise exception 'history';end if;
 if (select balance_cents from public.endzone_franchises)<>10000000000 or (select sum(salary_cents) from public.endzone_roster_players)<>1950000000 then raise exception 'premature signing';end if;
end$$;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000099',true);
do $$begin begin perform public.endzone_contract_history('91000000-0000-4000-8000-000000000001');raise exception 'expected isolation';exception when others then if sqlerrm<>'APPLICATION_REQUIRED' then raise;end if;end;end$$;
reset role;
do $$begin if has_table_privilege('authenticated','endzone_private.endzone_contract_offers','select') or has_function_privilege('anon','public.endzone_contract_history(uuid)','execute') then raise exception 'unexpected grant';end if;end$$;
rollback;
