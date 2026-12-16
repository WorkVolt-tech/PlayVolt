begin;
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
select public.endzone_create_career('coach','Coach A','Team A','#123456','QB',1);
do $$declare o jsonb;begin
 o:=public.endzone_franchise_overview();
 if (o->>'balanceCents')::bigint<>10000000000 or (o->>'payrollCents')::bigint<>1950000000 or jsonb_array_length(o->'ledger')<>1 or (o->>'reputation')::int<>50 then raise exception 'overview baseline';end if;
 begin perform endzone_private.settle_franchise_match('10000000-0000-4000-8000-000000000001','40000000-0000-4000-8000-000000000001',21,14);raise exception 'expected denied';exception when insufficient_privilege then null;end;
 begin insert into public.endzone_financial_ledger(user_id,kind,amount_cents,balance_after_cents) values(auth.uid(),'opening_balance',1,1);raise exception 'expected denied';exception when insufficient_privilege then null;end;
end$$;
reset role;
do $$declare u uuid:='10000000-0000-4000-8000-000000000001';m uuid:='40000000-0000-4000-8000-000000000001';begin
 if not endzone_private.settle_franchise_match(u,m,21,14) then raise exception 'settlement failure';end if;
 if endzone_private.settle_franchise_match(u,m,21,14) then raise exception 'duplicate reward';end if;
 begin perform endzone_private.settle_franchise_match(u,m,22,14);raise exception 'expected conflict';exception when others then if sqlerrm<>'MATCH_CONFLICT' then raise;end if;end;
 if not exists(select 1 from public.endzone_coaches where user_id=u and level=2 and xp=400 and attribute_points=25 and skill_points=2) then raise exception 'coach progression';end if;
 if not exists(select 1 from public.endzone_franchises where user_id=u and level=1 and xp=350 and wins=1 and reputation=52 and balance_cents=10000000000) then raise exception 'franchise progression';end if;
 perform endzone_private.settle_franchise_match(u,'40000000-0000-4000-8000-000000000002',7,7);
 if not exists(select 1 from public.endzone_franchises where user_id=u and level=2 and xp=550 and ties=1) then raise exception 'independent franchise level';end if;
 update public.endzone_coaches set level=10,xp=6570,skill_points=18 where user_id=u;
 if (select salary_cap_cents from public.endzone_franchises where user_id=u)<>4000000000 then raise exception 'milestone cap';end if;
end$$;
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
select public.endzone_allocate_coach('50000000-0000-4000-8000-000000000001','skill','Budget Planner',1);
select public.endzone_allocate_coach('50000000-0000-4000-8000-000000000002','skill','Salary Architect',1);
do $$declare o jsonb;begin
 o:=public.endzone_franchise_overview();
 if (o->>'capCents')::bigint<>4080000000 or jsonb_array_length(o->'recentResults')<>2 or (o->>'wins')::int<>1 then raise exception 'cap or results';end if;
end$$;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',true);
select public.endzone_create_career('coach','Coach B','Team B','#123456','QB',1);
do $$begin if (select count(*) from public.endzone_franchise_results)<>0 or (select count(*) from public.endzone_financial_ledger)<>1 then raise exception 'owner isolation';end if;end$$;
select set_config('request.jwt.claims','{"is_anonymous":true}',true);
do $$begin if public.endzone_franchise_overview() is not null then raise exception 'anonymous overview';end if;end$$;
reset role;
do $$begin if has_function_privilege('anon','public.endzone_franchise_overview()','execute') or has_function_privilege('authenticated','endzone_private.settle_franchise_match(uuid,uuid,int,int)','execute') then raise exception 'unexpected grant';end if;end$$;
rollback;
