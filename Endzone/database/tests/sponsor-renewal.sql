begin;
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
select public.endzone_create_career('athlete','Renewal A','','#123456','QB',1);
select public.endzone_accept_sponsor(1,'a5000000-0000-4000-8000-000000000001','ironfield',50000,'ironfield-gloves');
do $$begin
 begin perform public.endzone_accept_sponsor(1,gen_random_uuid(),'ironfield',50000,null);raise exception 'expected active restriction';exception when others then if sqlerrm<>'SPONSOR_INELIGIBLE' then raise;end if;end;
end$$;
reset role;
do $$begin
 if (select remaining_cents from endzone_private.endzone_sponsor_programs where brand='ironfield')<>999919500 then raise exception 'initial reserve';end if;
 update endzone_private.endzone_sponsor_contracts set starts_at=now()-interval '31 days',ends_at=now()-interval '1 day';
end$$;
set local role authenticated;
do $$declare j jsonb;begin
 j:=public.endzone_refresh_sponsors(1);
 if not((j->'contracts'->0->>'reserveReleased')::boolean) then raise exception 'release missing';end if;
 if not exists(select 1 from jsonb_array_elements(j->'offers') x where x->>'brand'='ironfield' and (x->>'eligible')::boolean and (x->>'renewal')::boolean and x->>'giftId' is null) then raise exception 'renewal offer missing';end if;
 perform public.endzone_refresh_sponsors(1);
end$$;
reset role;
do $$begin
 if (select remaining_cents from endzone_private.endzone_sponsor_programs where brand='ironfield')<>999944500 then raise exception 'double or missing release';end if;
end$$;
set local role authenticated;
do $$declare r uuid:='a5000000-0000-4000-8000-000000000002';j jsonb;begin
 j:=public.endzone_accept_sponsor(1,r,'ironfield',50000,null);
 if jsonb_array_length(j->'contracts')<>2 then raise exception 'renewal history';end if;
 perform public.endzone_accept_sponsor(1,r,'ironfield',50000,null);
 if (public.endzone_wallet_snapshot(1)->>'balanceCents')::bigint<>100000 then raise exception 'renewal payment';end if;
 if not(public.endzone_equipment_snapshot(1)->'owned' ? 'ironfield-gloves') then raise exception 'gift confiscated';end if;
end$$;
reset role;
do $$begin
 if (select remaining_cents from endzone_private.endzone_sponsor_programs where brand='ironfield')<>999869500 then raise exception 'renewal budget';end if;
 if has_function_privilege('anon','public.endzone_refresh_sponsors(int)','execute') or has_function_privilege('authenticated','endzone_private.endzone_maintain_sponsor_subject(int)','execute') then raise exception 'unsafe grant';end if;
end$$;
rollback;
