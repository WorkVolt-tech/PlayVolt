begin;
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
select public.endzone_create_career('athlete','Sponsor A','','#123456','QB',1);
select public.endzone_create_career('athlete','Sponsor B','','#123456','WR',2);
do $$declare j jsonb; r uuid:='a3000000-0000-4000-8000-000000000001';begin
 j:=public.endzone_sponsor_snapshot(1);
 if jsonb_array_length(j->'offers')<>8 then raise exception 'missing programs';end if;
 begin perform public.endzone_accept_sponsor(1,gen_random_uuid(),'apex-crown',1000000,null);raise exception 'expected eligibility';exception when others then if sqlerrm<>'SPONSOR_INELIGIBLE' then raise;end if;end;
 begin perform public.endzone_accept_sponsor(1,gen_random_uuid(),'ironfield',999999,'ironfield-gloves');raise exception 'expected quote';exception when others then if sqlerrm<>'SPONSOR_OFFER_CHANGED' then raise;end if;end;
 j:=public.endzone_accept_sponsor(1,r,'ironfield',50000,'ironfield-gloves');
 if jsonb_array_length(j->'contracts')<>1 or not((j->'contracts'->0->>'active')::boolean) then raise exception 'contract missing';end if;
 perform public.endzone_accept_sponsor(1,r,'ironfield',50000,'ironfield-gloves');
 if (public.endzone_wallet_snapshot(1)->>'balanceCents')::bigint<>50000 then raise exception 'duplicate signing payment';end if;
 if public.endzone_wallet_snapshot(1)->'history'->0->>'kind' is distinct from 'sponsorship_income' then raise exception 'missing wallet receipt';end if;
 if not(public.endzone_equipment_snapshot(1)->'owned' ? 'ironfield-gloves') then raise exception 'missing gift';end if;
 if (public.endzone_equipment_snapshot(1)->'purchases'->0->>'paidCents')::bigint<>0 then raise exception 'gift charged';end if;
 begin perform public.endzone_accept_sponsor(1,r,'ironfield',50001,'ironfield-gloves');raise exception 'expected request conflict';exception when others then if sqlerrm<>'REQUEST_CONFLICT' then raise;end if;end;
 begin perform public.endzone_accept_sponsor(1,gen_random_uuid(),'ironfield',50000,null);raise exception 'expected active restriction';exception when others then if sqlerrm<>'SPONSOR_INELIGIBLE' then raise;end if;end;
 if jsonb_array_length(public.endzone_sponsor_snapshot(2)->'contracts')<>0 then raise exception 'slot leak';end if;
 begin perform public.endzone_sponsor_snapshot(0);raise exception 'expected coach restriction';exception when others then if sqlerrm<>'TEAM_REQUIRED' then raise;end if;end;
end$$;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',true);
select public.endzone_create_career('coach','Sponsor Coach','Sponsor Team','#123456','QB',1);
do $$declare r uuid:='a3000000-0000-4000-8000-000000000002';begin
 perform public.endzone_accept_sponsor(0,r,'ironfield',2500000,null);
 perform public.endzone_accept_sponsor(0,r,'ironfield',2500000,null);
 if (select balance_cents from public.endzone_franchises)<>10002500000 then raise exception 'team payment';end if;
 if (select count(*) from public.endzone_financial_ledger where kind='sponsorship_income')<>1 then raise exception 'team ledger';end if;
 begin perform public.endzone_sponsor_snapshot(1);raise exception 'expected owner restriction';exception when others then if sqlerrm<>'ATHLETE_REQUIRED' then raise;end if;end;
end$$;
reset role;
do $$begin
 if (select remaining_cents from endzone_private.endzone_sponsor_programs where brand='ironfield')<>997444500 then raise exception 'sponsor budget mismatch';end if;
 if has_table_privilege('authenticated','endzone_private.endzone_sponsor_contracts','select') or has_function_privilege('anon','public.endzone_accept_sponsor(int,uuid,text,bigint,text)','execute') then raise exception 'unsafe grants';end if;
 update endzone_private.endzone_sponsor_contracts set starts_at=now()-interval '31 days',ends_at=now()-interval '1 day' where subject_slot=1;
end$$;
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
do $$begin
 if (public.endzone_sponsor_snapshot(1)->'contracts'->0->>'active')::boolean then raise exception 'expired contract';end if;
 if not(public.endzone_equipment_snapshot(1)->'owned' ? 'ironfield-gloves') then raise exception 'gift confiscated';end if;
 begin perform public.endzone_accept_sponsor(1,gen_random_uuid(),'ironfield',50000,null);raise exception 'expected lifetime program restriction';exception when others then if sqlerrm<>'SPONSOR_INELIGIBLE' then raise;end if;end;
end$$;
select set_config('request.jwt.claims','{"is_anonymous":true}',true);
do $$begin begin perform public.endzone_sponsor_snapshot(1);raise exception 'expected anonymous denial';exception when others then if sqlerrm<>'ACCOUNT_REQUIRED' then raise;end if;end;end$$;
rollback;
