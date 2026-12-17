-- Full staged economy; disposable DB only, no persistent fixture state.
begin;
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
select public.endzone_create_career('athlete','Economy A','','#123456','QB',1);
select public.endzone_create_career('athlete','Economy B','','#123456','WR',2);
reset role;
update public.endzone_athletes set wallet_cents=10000000,level=5 where user_id='10000000-0000-4000-8000-000000000001' and slot=1;
set local role authenticated;
do $$
declare j jsonb; q jsonb; r uuid:=gen_random_uuid();g uuid:=gen_random_uuid();s uuid:=gen_random_uuid();v uuid:=gen_random_uuid();h uuid:=gen_random_uuid();rev bigint;
begin
 j:=public.endzone_athlete_economy(1);
 if (j->>'credits')::bigint<>0 or (j->>'moneyCents')::bigint<>10000000 then raise exception 'initial wallet';end if;
 j:=public.endzone_buy_credits(1,r,200,1000);
 if (j->>'credits')::bigint<>200 or (j->>'moneyCents')::bigint<>9800000 then raise exception 'exchange';end if;
 j:=public.endzone_buy_credits(1,r,200,1000);
 if (j->>'credits')::bigint<>200 then raise exception 'exchange replay';end if;
 begin perform public.endzone_buy_credits(1,r,201,1000);raise exception 'expected conflict';exception when others then if sqlerrm<>'REQUEST_CONFLICT' then raise;end if;end;
 begin perform public.endzone_buy_credits(1,gen_random_uuid(),1,1);raise exception 'expected stale rate';exception when others then if sqlerrm<>'EXCHANGE_RATE_CHANGED' then raise;end if;end;
 begin perform public.endzone_equipment_command(1,gen_random_uuid(),'buy','ironfield-helmet',0,18000);raise exception 'expected legacy block';exception when others then if sqlerrm<>'CREDIT_CHECKOUT_REQUIRED' then raise;end if;end;
 j:=public.endzone_equipment_credit_command(1,g,'buy','ironfield-helmet',0,18);
 if (j->>'credits')::bigint<>182 or (j->>'balanceCents')::bigint<>9800000 or not(j->'owned'?'ironfield-helmet') then raise exception 'gear checkout';end if;
 j:=public.endzone_equipment_credit_command(1,g,'buy','ironfield-helmet',0,18);
 if (j->>'credits')::bigint<>182 then raise exception 'gear replay';end if;
 j:=public.endzone_equipment_credit_command(1,gen_random_uuid(),'equip','ironfield-helmet',1,null);
 if j->'equipped'->>'helmet'<>'ironfield-helmet' then raise exception 'gear equip';end if;
 q:=public.endzone_skill_credit_quote(1);rev:=(q->>'revision')::bigint;
 if (q->>'capacity')::int<>3 then raise exception 'skill capacity';end if;
 j:=public.endzone_buy_skill_points(1,s,2,50,rev);
 if (j->>'credits')::bigint<>82 or (j->>'skillPoints')::int<>2 then raise exception 'skill checkout';end if;
 j:=public.endzone_buy_skill_points(1,s,2,50,rev);
 if (j->>'skillPoints')::int<>2 then raise exception 'skill replay';end if;
 begin perform public.endzone_buy_skill_points(1,gen_random_uuid(),2,50,(j->>'revision')::bigint);raise exception 'expected capacity';exception when others then if sqlerrm<>'SKILL_PURCHASE_CAP' then raise;end if;end;
 j:=public.endzone_buy_vehicle(1,v,'motori-city',800000);
 if (j->>'moneyCents')::bigint<>9000000 then raise exception 'vehicle checkout';end if;
 j:=public.endzone_buy_vehicle(1,v,'motori-city',800000);
 if (j->>'moneyCents')::bigint<>9000000 then raise exception 'vehicle replay';end if;
 j:=public.endzone_buy_property(1,h,'cedar-studio',4500000);
 if (j->>'moneyCents')::bigint<>4500000 then raise exception 'property checkout';end if;
 j:=public.endzone_select_lifestyle(1,'motori-city','cedar-studio',0);
 if j->>'primaryVehicle'<>'motori-city' or j->>'primaryResidence'<>'cedar-studio' then raise exception 'primary choices';end if;
 j:=public.endzone_choose_personality(1,'flashy',(j->>'revision')::bigint);
 if j->>'personality'<>'flashy' then raise exception 'personality';end if;
 j:=public.endzone_athlete_economy(1);
 if (j->>'credits')::bigint<>82 or (j->>'moneyCents')::bigint<>4500000 then raise exception 'final balance';end if;
 if jsonb_array_length(public.endzone_personal_assets(2)->'vehicles')<>0 then raise exception 'asset isolation';end if;
 begin perform public.endzone_select_lifestyle(2,'motori-city',null,0);raise exception 'expected ownership denial';exception when others then if sqlerrm<>'VEHICLE_NOT_OWNED' then raise;end if;end;
 begin update endzone_private.endzone_athlete_credit_wallets set credits=999999;raise exception 'expected denied';exception when insufficient_privilege then null;end;
end$$;
reset role;
-- Verified match count fixture (never expose a grant to clients).
insert into endzone_private.endzone_athlete_behavior(user_id,slot,progress)
 values('10000000-0000-4000-8000-000000000001',1,'{"disciplineBonus":0,"composureBonus":0,"professionalism":50,"matches":3}')
 on conflict(user_id,slot) do update set progress=excluded.progress;
set local role authenticated;
do $$
declare j jsonb;o jsonb;r uuid:=gen_random_uuid();
begin
 select x into o from jsonb_array_elements(public.endzone_lifestyle_sponsor_snapshot(1)->'offers') x where x->>'brand'='motori';
 if not (o->>'eligible')::boolean or o->>'giftId' is not null then raise exception 'duplicate gift policy';end if;
 j:=public.endzone_accept_lifestyle_sponsor(1,r,'motori',100000,null,0);
 j:=public.endzone_accept_lifestyle_sponsor(1,r,'motori',100000,null,0);
 if jsonb_array_length(j->'contracts')<>1 or (public.endzone_athlete_economy(1)->>'moneyCents')::bigint<>4600000 then raise exception 'sponsor replay';end if;
end$$;
do $$declare j jsonb:=public.endzone_finance_history(1,false);begin
 if (j->>'moneyCents')::bigint<>4600000 or (j->>'credits')::bigint<>82 or jsonb_array_length(j->'history')<>6 then raise exception 'unified history mismatch';end if;
 if (select sum((x->>'moneyDeltaCents')::bigint) from jsonb_array_elements(j->'history') x)<>-5400000 or (select sum((x->>'creditsDelta')::bigint) from jsonb_array_elements(j->'history') x)<>82 then raise exception 'receipt delta mismatch';end if;
 if jsonb_array_length(public.endzone_finance_history(2,false)->'history')<>0 then raise exception 'history slot isolation';end if;
end$$;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',true);
do $$begin begin perform public.endzone_finance_history(1,false);raise exception 'expected owner denial';exception when others then if sqlerrm<>'ATHLETE_REQUIRED' then raise;end if;end;end$$;
do $$begin
 begin perform public.endzone_athlete_economy(1);raise exception 'expected owner denial';exception when others then if sqlerrm<>'ATHLETE_REQUIRED' then raise;end if;end;
end$$;
reset role;
do $$begin
 if has_function_privilege('anon','public.endzone_buy_credits(int,uuid,int,int)','execute') or has_table_privilege('authenticated','endzone_private.endzone_economy_receipts','insert') or has_function_privilege('authenticated','endzone_private.endzone_review_ai_spending(uuid,uuid)','execute') then raise exception 'unsafe grants';end if;
end$$;
rollback;
