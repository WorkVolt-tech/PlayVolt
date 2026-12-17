-- AI spending, ownership and sponsorship integration in a disposable database.
begin;
insert into auth.users values ('10000000-0000-4000-8000-000000000003');
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',true);
select public.endzone_create_career('coach','Coach B','Team B','#123456','QB',1);
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000003',true);
select public.endzone_create_career('coach','Coach C','Team C','#123456','QB',1);
reset role;
insert into endzone_private.endzone_ai_sponsor_profiles(coach_user,roster_slot,identity_id,matches)
 values('10000000-0000-4000-8000-000000000002',1,'00000000-0000-4000-8000-000000000001',3);
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',true);
do $$
declare identity uuid:='00000000-0000-4000-8000-000000000001';r uuid:=gen_random_uuid();j jsonb;o jsonb;
begin
 j:=public.endzone_ai_lifestyle_sponsor_snapshot(1);
 select x into o from jsonb_array_elements(j->'offers') x where x->>'brand'='motori';
 if not (o->>'eligible')::boolean or o->>'giftId'<>'motori-city' then raise exception 'AI offer';end if;
 begin perform public.endzone_accept_ai_lifestyle_sponsor(1,gen_random_uuid(),r,'motori',100000,'motori-city',800000);raise exception 'expected stale identity';exception when others then if sqlerrm<>'STALE_AI_IDENTITY' then raise;end if;end;
 j:=public.endzone_accept_ai_lifestyle_sponsor(1,identity,r,'motori',100000,'motori-city',800000);
 j:=public.endzone_accept_ai_lifestyle_sponsor(1,identity,r,'motori',100000,'motori-city',800000);
 if jsonb_array_length(j->'contracts')<>1 or (public.endzone_ai_sponsor_snapshot(1)->>'walletCents')::bigint<>100000 then raise exception 'AI sponsor replay';end if;
 if not exists(select 1 from jsonb_array_elements(public.endzone_ai_sponsor_snapshot(1)->'assets') x where x->>'id'='motori-city' and (x->>'moneyCents')::bigint=0) then raise exception 'AI gift missing';end if;
end$$;
reset role;
do $$
declare identity uuid:='00000000-0000-4000-8000-000000000001';u uuid:='10000000-0000-4000-8000-000000000002';away uuid:='10000000-0000-4000-8000-000000000003';m uuid:=gen_random_uuid();cash bigint;j jsonb;balance bigint;
begin
 select balance_cents into cash from public.endzone_franchises where user_id=u;
 -- Trusted review fixture: one review at match count 3, and idempotent replay.
 perform endzone_private.endzone_review_ai_spending(identity,m);
 select wallet_cents into balance from endzone_private.endzone_ai_sponsor_profiles where identity_id=identity;
 perform endzone_private.endzone_review_ai_spending(identity,m);
 if (select wallet_cents from endzone_private.endzone_ai_sponsor_profiles where identity_id=identity)<>balance or (select count(*) from endzone_private.endzone_ai_spending_reviews where identity_id=identity)<>1 then raise exception 'AI duplicate spending';end if;
 if (select balance_cents from public.endzone_franchises where user_id=u)<>cash then raise exception 'AI spent franchise money';end if;
 j:=endzone_private.endzone_capture_match_rosters(gen_random_uuid(),u,away);
 if not exists(select 1 from jsonb_array_elements(j->'home') x where (x->>'slot')::int=1 and x->'aiLifestyle'->'inputs'->>'vehicleComfort'='2') then raise exception 'gift not frozen in lifestyle';end if;
end$$;
set local role authenticated;
do $$declare j jsonb:=public.endzone_finance_history(1,true);begin
 if (j->>'moneyCents')::bigint<>(public.endzone_ai_sponsor_snapshot(1)->>'walletCents')::bigint or (j->>'credits')::bigint<>(public.endzone_ai_sponsor_snapshot(1)->>'credits')::bigint then raise exception 'AI history balance';end if;
 if (select count(*) from jsonb_array_elements(j->'history') x where x->>'kind'='lifestyle_sponsor')<>1 then raise exception 'AI sponsor history';end if;
 if (select sum((x->>'moneyDeltaCents')::bigint) from jsonb_array_elements(j->'history') x)<>(j->>'moneyCents')::bigint then raise exception 'AI money delta';end if;
 if jsonb_array_length(public.endzone_finance_history(2,true)->'history')<>0 then raise exception 'AI slot leak';end if;
end$$;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000003',true);
do $$begin if jsonb_array_length(public.endzone_finance_history(1,true)->'history')<>0 then raise exception 'other franchise history leak';end if;end$$;
reset role;
rollback;
