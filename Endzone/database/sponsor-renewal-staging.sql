-- After sponsor-objectives-staging. Renew only after expiry; no automatic extension.
begin;
alter table endzone_private.endzone_sponsor_contracts
 drop constraint endzone_sponsor_contracts_user_id_subject_slot_brand_key,
 add column reserve_released_at timestamptz;
create index endzone_sponsor_subject_terms on endzone_private.endzone_sponsor_contracts(user_id,subject_slot,ends_at);
-- Subject-scoped maintenance, with the same owner-first order as settlement/signing.
-- The eight sponsor program rows are locked in a fixed order before any releases.
create function endzone_private.endzone_maintain_sponsor_subject(p_slot int) returns int
language plpgsql security definer set search_path='' as $$
declare u uuid:=endzone_private.recruitment_account(); c endzone_private.endzone_sponsor_contracts%rowtype; balance bigint; payment uuid; earned_match uuid; changes int:=0;
begin
 if p_slot is null or p_slot not between 0 and 3 then raise exception 'INVALID_SPONSOR_SUBJECT';end if;
 if p_slot=0 then perform user_id from public.endzone_franchises where user_id=u for update;
 else perform user_id from public.endzone_athletes where user_id=u and slot=p_slot for update;end if;
 if not found then raise exception 'SPONSOR_SUBJECT_REQUIRED';end if;
 perform brand from endzone_private.endzone_sponsor_programs order by brand for update;
 for c in select s.* from endzone_private.endzone_sponsor_contracts s where s.user_id=u and s.subject_slot=p_slot
 and s.objective_target>0 and s.reserve_released_at is null
 and not exists(select 1 from endzone_private.endzone_sponsor_bonus_payments p where p.contract_id=s.contract_id)
 and (s.ends_at<=now() or s.objective_progress=s.objective_target)
 order by s.contract_id for update of s loop
  if c.objective_progress<c.objective_target then
   -- Expired incomplete contract: return reserved objective amount once.
   update endzone_private.endzone_sponsor_programs set remaining_cents=remaining_cents+c.objective_bonus_cents where brand=c.brand;
   update endzone_private.endzone_sponsor_contracts set reserve_released_at=clock_timestamp() where contract_id=c.contract_id;
   changes:=changes+1;
  else
   -- An earned but unpaid objective remains reserved even after expiry.
   select m.match_id into earned_match from endzone_private.endzone_sponsor_objective_matches m
   join endzone_private.endzone_registered_match_receipts r on r.match_id=m.match_id
   where m.contract_id=c.contract_id order by r.settled_at desc,m.match_id desc limit 1;
   if earned_match is null then continue;end if;
   if p_slot=0 then select balance_cents into balance from public.endzone_franchises where user_id=u;
   else select wallet_cents into balance from public.endzone_athletes where user_id=u and slot=p_slot;end if;
   if balance is null or balance>9007199254740991-c.objective_bonus_cents then continue;end if;
   balance:=balance+c.objective_bonus_cents;payment:=gen_random_uuid();
   insert into endzone_private.endzone_sponsor_bonus_payments(contract_id,payment_id,match_id,amount_cents,balance_after_cents)
   values(c.contract_id,payment,earned_match,c.objective_bonus_cents,balance);
   if p_slot=0 then
    update public.endzone_franchises set balance_cents=balance where user_id=u;
    insert into public.endzone_financial_ledger(user_id,entry_id,kind,amount_cents,balance_after_cents) values(u,payment,'sponsorship_income',c.objective_bonus_cents,balance);
   else update public.endzone_athletes set wallet_cents=balance where user_id=u and slot=p_slot;end if;
   changes:=changes+1;
  end if;
 end loop;
 return changes;
end$$;
revoke all on function endzone_private.endzone_maintain_sponsor_subject(int) from public,anon,authenticated;
create or replace function endzone_private.endzone_sponsor_snapshot(p_slot int) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare u uuid:=endzone_private.recruitment_account(); a public.endzone_athletes%rowtype; f public.endzone_franchises%rowtype; matches int:=0; offers jsonb; contracts jsonb; active boolean;
begin
 if p_slot is null or p_slot not between 0 and 3 then raise exception 'INVALID_SPONSOR_SUBJECT';end if;
 if p_slot=0 then
  select * into f from public.endzone_franchises where user_id=u;
  if not found then raise exception 'TEAM_REQUIRED';end if;
 else
  select * into a from public.endzone_athletes where user_id=u and slot=p_slot;
  if not found then raise exception 'ATHLETE_REQUIRED';end if;
  select coalesce((select (progress->>'matches')::int from endzone_private.endzone_athlete_behavior where user_id=u and slot=p_slot),0) into matches;
 end if;
 select exists(select 1 from endzone_private.endzone_sponsor_contracts where user_id=u and subject_slot=p_slot and ends_at>now()) into active;
 select coalesce(jsonb_agg(jsonb_build_object('brand',s.brand,'days',s.days,'cashCents',case when p_slot=0 then s.team_cents else s.athlete_cents end,
 'objectiveTarget',case when p_slot=0 then case s.days when 30 then 2 when 60 then 4 else 6 end else case s.days when 30 then 3 when 60 then 5 else 8 end end,'objectiveBonusCents',(case when p_slot=0 then s.team_cents else s.athlete_cents end)/2,
 'minLevel',s.athlete_level,'minMatches',s.athlete_matches,'minReputation',s.team_reputation,'minWins',s.team_wins,
 'giftId',g.gear_id,'giftValueCents',coalesce(g.price_cents,0),
 'renewal',exists(select 1 from endzone_private.endzone_sponsor_contracts c where c.user_id=u and c.subject_slot=p_slot and c.brand=s.brand),
 'eligible',not active
 and (case when p_slot=0 then f.reputation>=s.team_reputation and f.wins>=s.team_wins else a.level>=s.athlete_level and matches>=s.athlete_matches end)
 and s.remaining_cents>=case when p_slot=0 then s.team_cents+s.team_cents/2 else s.athlete_cents+s.athlete_cents/2+coalesce(g.price_cents,0) end) order by s.athlete_level,s.brand),'[]'::jsonb) into offers
 from endzone_private.endzone_sponsor_programs s
 left join lateral (select e.gear_id,e.price_cents from endzone_private.endzone_equipment_catalog e where p_slot<>0 and e.gear_id=any(s.gift_ids) and e.min_level<=a.level and a.position=any(e.positions)
 and not exists(select 1 from endzone_private.endzone_equipment_inventory i where i.user_id=u and i.athlete_slot=p_slot and i.gear_id=e.gear_id)
 order by e.price_cents desc,e.gear_id limit 1) g on true;
 select coalesce(jsonb_agg(jsonb_build_object('contractId',c.contract_id,'brand',c.brand,'cashCents',c.signing_cents,'giftId',c.gift_id,'startsAt',c.starts_at,'endsAt',c.ends_at,'active',c.ends_at>now(),'objectiveTarget',c.objective_target,'objectiveProgress',c.objective_progress,'objectiveBonusCents',c.objective_bonus_cents,'reserveReleased',c.reserve_released_at is not null,'objectivePaid',exists(select 1 from endzone_private.endzone_sponsor_bonus_payments p where p.contract_id=c.contract_id)) order by c.starts_at desc),'[]'::jsonb) into contracts
 from endzone_private.endzone_sponsor_contracts c where c.user_id=u and c.subject_slot=p_slot;
 return jsonb_build_object('offers',offers,'contracts',contracts,'level',a.level,'matches',matches,'reputation',f.reputation,'wins',f.wins);
end$$;
create or replace function endzone_private.endzone_accept_sponsor(p_slot int,p_request uuid,p_brand text,p_cash bigint,p_gift text default null) returns jsonb
language plpgsql security definer set search_path='' as $$
declare u uuid:=endzone_private.recruitment_account(); a public.endzone_athletes%rowtype; f public.endzone_franchises%rowtype; s endzone_private.endzone_sponsor_programs%rowtype; prior endzone_private.endzone_sponsor_contracts%rowtype; offer jsonb; cash bigint; gift text; value bigint; balance bigint; receipt uuid:=gen_random_uuid(); started timestamptz:=clock_timestamp();
begin
 if p_request is null or p_brand is null or p_cash is null or p_slot is null or p_slot not between 0 and 3 then raise exception 'INVALID_SPONSOR_SUBJECT';end if;
 -- Serialize acceptance against wallet/roster mutations. No client authority over amounts or gifts.
 if p_slot=0 then select * into f from public.endzone_franchises where user_id=u for update;
 else select * into a from public.endzone_athletes where user_id=u and slot=p_slot for update;end if;
 if not found then raise exception 'SPONSOR_SUBJECT_REQUIRED';end if;
 select * into prior from endzone_private.endzone_sponsor_contracts where user_id=u and subject_slot=p_slot and request_id=p_request;
 if found then
  if prior.brand<>p_brand or prior.signing_cents<>p_cash or prior.gift_id is distinct from p_gift then raise exception 'REQUEST_CONFLICT';end if;
  return endzone_private.endzone_sponsor_snapshot(p_slot);
 end if;
 perform endzone_private.endzone_maintain_sponsor_subject(p_slot);
 -- Maintenance may pay an earned bonus; refresh the locked balance before signing.
 if p_slot=0 then select * into f from public.endzone_franchises where user_id=u;else select * into a from public.endzone_athletes where user_id=u and slot=p_slot;end if;
 select * into s from endzone_private.endzone_sponsor_programs where brand=p_brand for update;
 if not found then raise exception 'UNKNOWN_SPONSOR';end if;
 select x into offer from jsonb_array_elements(endzone_private.endzone_sponsor_snapshot(p_slot)->'offers') x where x->>'brand'=p_brand;
 if not coalesce((offer->>'eligible')::boolean,false) then raise exception 'SPONSOR_INELIGIBLE';end if;
 cash:=(offer->>'cashCents')::bigint;gift:=offer->>'giftId';value:=(offer->>'giftValueCents')::bigint;
 if cash<>p_cash or gift is distinct from p_gift then raise exception 'SPONSOR_OFFER_CHANGED';end if;
 if s.remaining_cents<cash+value+cash/2 then raise exception 'SPONSOR_BUDGET';end if;
 if p_slot=0 then
  balance:=f.balance_cents+cash;
  if balance>9007199254740991 then raise exception 'WALLET_LIMIT';end if;
  update public.endzone_franchises set balance_cents=balance where user_id=u;
  insert into public.endzone_financial_ledger(user_id,entry_id,kind,amount_cents,balance_after_cents) values(u,receipt,'sponsorship_income',cash,balance);
 else
  balance:=a.wallet_cents+cash;
  if balance>9007199254740991 then raise exception 'WALLET_LIMIT';end if;
  if gift is not null then
   insert into endzone_private.endzone_equipment_inventory(user_id,athlete_slot,gear_id,paid_cents) values(u,p_slot,gift,0);
  end if;
  update public.endzone_athletes set wallet_cents=balance,equipment_revision=equipment_revision+case when gift is null then 0 else 1 end where user_id=u and slot=p_slot;
 end if;
 update endzone_private.endzone_sponsor_programs set remaining_cents=remaining_cents-cash-value where brand=p_brand;
 insert into endzone_private.endzone_sponsor_contracts(contract_id,user_id,subject_slot,brand,request_id,signing_cents,gift_id,gift_value_cents,balance_after_cents,starts_at,ends_at)
 values(receipt,u,p_slot,p_brand,p_request,cash,gift,value,balance,started,started+s.days*interval '1 day');
 return endzone_private.endzone_sponsor_snapshot(p_slot);
end$$;

-- Explicit refresh runs maintenance for this authenticated subject only.
create function endzone_private.endzone_refresh_sponsors(p_slot int) returns jsonb language plpgsql security definer set search_path='' as $$
begin
 perform endzone_private.endzone_maintain_sponsor_subject(p_slot);
 return endzone_private.endzone_sponsor_snapshot(p_slot);
end$$;
revoke all on function endzone_private.endzone_refresh_sponsors(int) from public,anon,authenticated;
grant execute on function endzone_private.endzone_refresh_sponsors(int) to authenticated;
create function public.endzone_refresh_sponsors(p_slot int) returns jsonb language sql security invoker set search_path='' as $$select endzone_private.endzone_refresh_sponsors(p_slot)$$;
revoke all on function public.endzone_refresh_sponsors(int) from public,anon,authenticated;
grant execute on function public.endzone_refresh_sponsors(int) to authenticated;
commit;
