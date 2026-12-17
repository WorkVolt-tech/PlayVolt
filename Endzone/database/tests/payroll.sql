begin;
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',true);
select public.endzone_create_career('coach','Coach B','Team B','#123456','QB',1);
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
select public.endzone_create_career('athlete','Player A','','#123456','QB',1);
select public.endzone_create_career('athlete','Player B','','#123456','WR',2);
select public.endzone_list_free_agent(1,100000000,true);
select public.endzone_apply_team(1,(public.endzone_recruitment_teams(null)->0->>'teamId')::uuid,'95000000-0000-4000-8000-000000000001');
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',true);
select public.endzone_propose_contract('95000000-0000-4000-8000-000000000001','96000000-0000-4000-8000-000000000001',0,120000000,3,20000000,'starter');
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
select public.endzone_respond_contract('95000000-0000-4000-8000-000000000001','96000000-0000-4000-8000-000000000001','agree');
do $$declare app uuid:='95000000-0000-4000-8000-000000000001';c uuid:='96000000-0000-4000-8000-000000000001';j jsonb;begin
 if public.endzone_sign_contract(app,c)<>c or public.endzone_sign_contract(app,c)<>c then raise exception 'sign retry';end if;
 j:=public.endzone_wallet_snapshot(1);
 if (j->>'balanceCents')::bigint<>20000000 or jsonb_array_length(j->'history')<>1 then raise exception 'bonus paid twice or missing';end if;
 if (public.endzone_wallet_snapshot(2)->>'balanceCents')::bigint<>0 then raise exception 'slot isolation';end if;
 if (public.endzone_contracts_snapshot(1)->0->>'reservedCents')::bigint<>360000000 then raise exception 'reservation release';end if;
 begin perform endzone_private.endzone_pay_contract(c,1);raise exception 'expected denied';exception when insufficient_privilege then null;end;
 begin update public.endzone_athletes set wallet_cents=1000000000;raise exception 'expected denied';exception when insufficient_privilege then null;end;
end$$;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',true);
do $$begin
 if (select balance_cents from public.endzone_franchises)<>9980000000 then raise exception 'bonus debit';end if;
 if (select count(*) from public.endzone_financial_ledger where kind='signing_bonus' and amount_cents=-20000000)<>1 then raise exception 'bonus ledger';end if;
 begin perform public.endzone_wallet_snapshot(1);raise exception 'expected denied';exception when others then if sqlerrm<>'ATHLETE_REQUIRED' then raise;end if;end;
end$$;
reset role;
do $$declare c uuid:='96000000-0000-4000-8000-000000000001';coach uuid:='10000000-0000-4000-8000-000000000002';athlete uuid:='10000000-0000-4000-8000-000000000001';begin
 begin perform endzone_private.endzone_pay_contract(c,2);raise exception 'expected gap';exception when others then if sqlerrm<>'INSTALLMENT_NOT_DUE' then raise;end if;end;
 if endzone_private.endzone_pay_contract(c,1)<>120000000 or endzone_private.endzone_pay_contract(c,1)<>120000000 then raise exception 'salary retry';end if;
 if (select wallet_cents from public.endzone_athletes where user_id=athlete and slot=1)<>140000000 or (select balance_cents from public.endzone_franchises where user_id=coach)<>9860000000 then raise exception 'balanced salary transfer';end if;
 if (select reserved_cents from endzone_private.endzone_contracts where contract_id=c)<>240000000 or (select count(*) from endzone_private.endzone_contract_payments where contract_id=c)<>2 then raise exception 'salary reserve/history';end if;
 -- Simulate insufficient cash, verify no partial debit or payout, then restore fixture.
 update public.endzone_franchises set balance_cents=0 where user_id=coach;
 begin perform endzone_private.endzone_pay_contract(c,2);raise exception 'expected funds';exception when others then if sqlerrm<>'INSUFFICIENT_RESERVED_CASH' then raise;end if;end;
 if (select paid_seasons from endzone_private.endzone_contracts where contract_id=c)<>1 or (select wallet_cents from public.endzone_athletes where user_id=athlete and slot=1)<>140000000 then raise exception 'partial payment';end if;
 update public.endzone_franchises set balance_cents=9860000000 where user_id=coach;
 perform endzone_private.endzone_pay_contract(c,2);
 perform endzone_private.endzone_pay_contract(c,3);
 begin perform endzone_private.endzone_pay_contract(c,4);raise exception 'expected exhausted';exception when others then if sqlerrm<>'INSTALLMENT_NOT_DUE' then raise;end if;end;
 if (select reserved_cents from endzone_private.endzone_contracts where contract_id=c)<>0 then raise exception 'final reservation';end if;
 if (select sum(amount_cents) from public.endzone_financial_ledger where user_id=coach)<>(select balance_cents from public.endzone_franchises where user_id=coach) then raise exception 'ledger reconciliation';end if;
end$$;
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
do $$begin
 if (public.endzone_wallet_snapshot(1)->>'balanceCents')::bigint<>380000000 or jsonb_array_length(public.endzone_wallet_snapshot(1)->'history')<>4 then raise exception 'wallet history';end if;
end$$;
select set_config('request.jwt.claims','{"is_anonymous":true}',true);
do $$begin begin perform public.endzone_wallet_snapshot(1);raise exception 'expected denied';exception when others then if sqlerrm<>'ACCOUNT_REQUIRED' then raise;end if;end;end$$;
reset role;
do $$begin if has_function_privilege('authenticated','endzone_private.endzone_pay_contract(uuid,int)','execute') or has_function_privilege('anon','public.endzone_wallet_snapshot(int)','execute') or has_table_privilege('authenticated','endzone_private.endzone_contract_payments','select') then raise exception 'unexpected grant';end if;end$$;
rollback;
