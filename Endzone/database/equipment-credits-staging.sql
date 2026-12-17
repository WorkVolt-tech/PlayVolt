-- Stage after credit-exchange-staging. Activate wallet, exchange and checkout together.
-- Existing historical cash amounts and sponsor-funded inventory are preserved.
begin;
alter table endzone_private.endzone_equipment_catalog
 add column price_credits bigint generated always as ((price_cents+999)/1000) stored;
alter table endzone_private.endzone_equipment_inventory
 add column paid_credits bigint not null default 0 check(paid_credits>=0),
 add constraint endzone_equipment_single_currency check(paid_cents=0 or paid_credits=0);
create or replace function endzone_private.endzone_equipment_snapshot(p_slot int) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare u uuid:=endzone_private.recruitment_account(); result jsonb;
begin
 select jsonb_build_object('balanceCents',a.wallet_cents,'credits',coalesce((select w.credits from endzone_private.endzone_athlete_credit_wallets w where w.user_id=u and w.athlete_slot=p_slot),0),'creditPrices',(select jsonb_object_agg(gear_id,price_credits) from endzone_private.endzone_equipment_catalog),'revision',a.equipment_revision,'level',a.level,'position',a.position,
 'owned',coalesce((select jsonb_agg(i.gear_id order by i.gear_id) from endzone_private.endzone_equipment_inventory i where i.user_id=u and i.athlete_slot=p_slot),'[]'::jsonb),
 'equipped',coalesce((select jsonb_object_agg(l.slot,l.gear_id) from endzone_private.endzone_equipment_loadout l where l.user_id=u and l.athlete_slot=p_slot),'{}'::jsonb),
 'purchases',coalesce((select jsonb_agg(to_jsonb(t) order by t."purchasedAt" desc,t."gearId") from (select i.gear_id as "gearId",i.paid_cents as "paidCents",i.paid_credits as "paidCredits",i.purchased_at as "purchasedAt" from endzone_private.endzone_equipment_inventory i where i.user_id=u and i.athlete_slot=p_slot order by i.purchased_at desc limit 100) t),'[]'::jsonb))
 into result from public.endzone_athletes a where a.user_id=u and a.slot=p_slot;
 if not found then raise exception 'ATHLETE_REQUIRED';end if;
 return result;
end$$;

-- Old clients may replay completed cash purchases or manage owned items, but cannot buy with cash.
create or replace function endzone_private.endzone_equipment_command(p_slot int,p_request uuid,p_action text,p_gear text,p_revision bigint,p_expected_price bigint default null) returns jsonb
language plpgsql security definer set search_path='' as $$
declare u uuid:=endzone_private.recruitment_account(); a public.endzone_athletes%rowtype; g endzone_private.endzone_equipment_catalog%rowtype; prior endzone_private.endzone_equipment_receipts%rowtype; cost bigint:=0;
begin
 if p_request is null or p_action is null or p_action not in ('buy','equip','unequip') or p_gear is null or p_revision is null or p_revision<0 or (p_action='buy' and p_expected_price is null) or (p_action<>'buy' and p_expected_price is not null) then raise exception 'INVALID_EQUIPMENT_COMMAND';end if;
 select * into a from public.endzone_athletes where user_id=u and slot=p_slot for update;
 if not found then raise exception 'ATHLETE_REQUIRED';end if;
 select * into prior from endzone_private.endzone_equipment_receipts where user_id=u and athlete_slot=p_slot and request_id=p_request;
 if found then
  if prior.action<>p_action or prior.gear_id<>p_gear or prior.expected_revision<>p_revision or prior.expected_price is distinct from p_expected_price then raise exception 'REQUEST_CONFLICT';end if;
  return endzone_private.endzone_equipment_snapshot(p_slot);
 end if;
 if p_action='buy' then raise exception 'CREDIT_CHECKOUT_REQUIRED';end if;
 if a.equipment_revision<>p_revision then raise exception 'STALE_EQUIPMENT';end if;
 select * into g from endzone_private.endzone_equipment_catalog where gear_id=p_gear;
 if not found then raise exception 'UNKNOWN_GEAR';end if;
 if p_action<>'unequip' and (a.level<g.min_level or not(a.position=any(g.positions))) then raise exception 'GEAR_REQUIREMENTS';end if;
 if p_action='buy' then
  if p_expected_price<>g.price_cents then raise exception 'PRICE_CHANGED';end if;
  if exists(select 1 from endzone_private.endzone_equipment_inventory where user_id=u and athlete_slot=p_slot and gear_id=p_gear) then raise exception 'ALREADY_OWNED';end if;
  cost:=g.price_cents;
  if a.wallet_cents<cost then raise exception 'INSUFFICIENT_WALLET';end if;
  insert into endzone_private.endzone_equipment_inventory(user_id,athlete_slot,gear_id,paid_cents) values(u,p_slot,p_gear,cost);
 elsif p_action='equip' then
  if not exists(select 1 from endzone_private.endzone_equipment_inventory where user_id=u and athlete_slot=p_slot and gear_id=p_gear) then raise exception 'NOT_OWNED';end if;
  insert into endzone_private.endzone_equipment_loadout(user_id,athlete_slot,slot,gear_id) values(u,p_slot,g.slot,p_gear)
  on conflict(user_id,athlete_slot,slot) do update set gear_id=excluded.gear_id;
 else
  delete from endzone_private.endzone_equipment_loadout where user_id=u and athlete_slot=p_slot and slot=g.slot and gear_id=p_gear;
  if not found then raise exception 'NOT_EQUIPPED';end if;
 end if;
 update public.endzone_athletes set wallet_cents=wallet_cents-cost,equipment_revision=equipment_revision+1 where user_id=u and slot=p_slot;
 insert into endzone_private.endzone_equipment_receipts(user_id,athlete_slot,request_id,action,gear_id,expected_price,expected_revision,amount_cents,balance_after_cents) values(u,p_slot,p_request,p_action,p_gear,p_expected_price,p_revision,cost,a.wallet_cents-cost);
 return endzone_private.endzone_equipment_snapshot(p_slot);
end$$;

create function endzone_private.endzone_equipment_credit_command(p_slot int,p_request uuid,p_action text,p_gear text,p_revision bigint,p_expected_credits bigint default null) returns jsonb
language plpgsql security definer set search_path='' as $$
declare u uuid:=endzone_private.recruitment_account();a public.endzone_athletes%rowtype;g endzone_private.endzone_equipment_catalog%rowtype;prior endzone_private.endzone_economy_receipts%rowtype;balance bigint;cost bigint;
begin
 if p_slot is null or p_slot not between 1 and 3 or p_request is null or p_action is null or p_action not in ('buy','equip','unequip') or p_gear is null or p_revision is null or p_revision<0 or (p_action='buy' and (p_expected_credits is null or p_expected_credits<=0)) or (p_action<>'buy' and p_expected_credits is not null) then raise exception 'INVALID_EQUIPMENT_COMMAND';end if;
 if p_action<>'buy' then return endzone_private.endzone_equipment_command(p_slot,p_request,p_action,p_gear,p_revision,null);end if;
 select * into a from public.endzone_athletes where user_id=u and slot=p_slot for update;
 if not found then raise exception 'ATHLETE_REQUIRED';end if;
 select * into prior from endzone_private.endzone_economy_receipts where request_id=p_request;
 if found then
  if prior.user_id<>u or prior.athlete_slot<>p_slot or prior.ai_identity is not null or prior.kind<>'equipment' or prior.detail->>'gearId' is distinct from p_gear or (prior.detail->>'revision')::bigint is distinct from p_revision or -prior.credits_delta<>p_expected_credits then raise exception 'REQUEST_CONFLICT';end if;
  return endzone_private.endzone_equipment_snapshot(p_slot);
 end if;
 if a.equipment_revision<>p_revision then raise exception 'STALE_EQUIPMENT';end if;
 select * into g from endzone_private.endzone_equipment_catalog where gear_id=p_gear for share;
 if not found then raise exception 'UNKNOWN_GEAR';end if;
 if a.level<g.min_level or not(a.position=any(g.positions)) then raise exception 'GEAR_REQUIREMENTS';end if;
 cost:=g.price_credits;
 if cost<>p_expected_credits then raise exception 'PRICE_CHANGED';end if;
 if exists(select 1 from endzone_private.endzone_equipment_inventory where user_id=u and athlete_slot=p_slot and gear_id=p_gear) then raise exception 'ALREADY_OWNED';end if;
 select credits into balance from endzone_private.endzone_athlete_credit_wallets where user_id=u and athlete_slot=p_slot for update;
 if coalesce(balance,0)<cost then raise exception 'INSUFFICIENT_CREDITS';end if;
 update endzone_private.endzone_athlete_credit_wallets set credits=credits-cost where user_id=u and athlete_slot=p_slot;
 insert into endzone_private.endzone_equipment_inventory(user_id,athlete_slot,gear_id,paid_cents,paid_credits) values(u,p_slot,p_gear,0,cost);
 update public.endzone_athletes set equipment_revision=equipment_revision+1 where user_id=u and slot=p_slot;
 insert into endzone_private.endzone_economy_receipts(request_id,user_id,athlete_slot,kind,money_delta_cents,credits_delta,money_after_cents,credits_after,detail)
 values(p_request,u,p_slot,'equipment',0,-cost,a.wallet_cents,balance-cost,jsonb_build_object('gearId',p_gear,'revision',p_revision));
 return endzone_private.endzone_equipment_snapshot(p_slot);
end$$;
revoke all on function endzone_private.endzone_equipment_credit_command(int,uuid,text,text,bigint,bigint) from public,anon,authenticated;
grant execute on function endzone_private.endzone_equipment_credit_command(int,uuid,text,text,bigint,bigint) to authenticated;
create function public.endzone_equipment_credit_command(p_slot int,p_request uuid,p_action text,p_gear text,p_revision bigint,p_expected_credits bigint default null) returns jsonb
language sql security invoker set search_path='' as $$select endzone_private.endzone_equipment_credit_command(p_slot,p_request,p_action,p_gear,p_revision,p_expected_credits)$$;
revoke all on function public.endzone_equipment_credit_command(int,uuid,text,text,bigint,bigint) from public,anon,authenticated;
grant execute on function public.endzone_equipment_credit_command(int,uuid,text,text,bigint,bigint) to authenticated;
commit;
