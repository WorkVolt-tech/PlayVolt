-- After sponsorship-staging. Performance terms reserved at signature, verified registered results only.
begin;
alter table endzone_private.endzone_sponsor_contracts
 add column objective_target int not null default 0 check(objective_target between 0 and 8),
 add column objective_progress int not null default 0 check(objective_progress between 0 and objective_target),
 add column objective_bonus_cents bigint not null default 0 check(objective_bonus_cents>=0);
create table endzone_private.endzone_sponsor_objective_matches(
 contract_id uuid not null references endzone_private.endzone_sponsor_contracts(contract_id) on delete restrict,
 match_id uuid not null references endzone_private.endzone_registered_match_receipts(match_id) on delete restrict,
 primary key(contract_id,match_id)
);
create table endzone_private.endzone_sponsor_bonus_payments(
 contract_id uuid primary key references endzone_private.endzone_sponsor_contracts(contract_id) on delete restrict,
 payment_id uuid not null unique default gen_random_uuid(),
 match_id uuid not null references endzone_private.endzone_registered_match_receipts(match_id),
 amount_cents bigint not null check(amount_cents>0),balance_after_cents bigint not null check(balance_after_cents>=0),
 paid_at timestamptz not null default clock_timestamp()
);
alter table endzone_private.endzone_sponsor_objective_matches enable row level security;
alter table endzone_private.endzone_sponsor_bonus_payments enable row level security;
revoke all on endzone_private.endzone_sponsor_objective_matches,endzone_private.endzone_sponsor_bonus_payments from public,anon,authenticated;
-- Reserve the entire promised bonus in the same transaction as signing.
-- Existing signed contracts retain original terms; no retrospective reward.
create function endzone_private.endzone_reserve_sponsor_objective() returns trigger language plpgsql security definer set search_path='' as $$
declare duration_days int;
begin
 select days into duration_days from endzone_private.endzone_sponsor_programs where brand=new.brand;
 new.objective_target:=case when new.subject_slot=0 then case duration_days when 30 then 2 when 60 then 4 else 6 end else case duration_days when 30 then 3 when 60 then 5 else 8 end end;
 new.objective_bonus_cents:=new.signing_cents/2;
 update endzone_private.endzone_sponsor_programs set remaining_cents=remaining_cents-new.objective_bonus_cents where brand=new.brand and remaining_cents>=new.objective_bonus_cents;
 if not found then raise exception 'SPONSOR_BUDGET';end if;
 return new;
end$$;
revoke all on function endzone_private.endzone_reserve_sponsor_objective() from public,anon,authenticated;
create trigger endzone_reserve_sponsor_objective before insert on endzone_private.endzone_sponsor_contracts for each row execute function endzone_private.endzone_reserve_sponsor_objective();
-- The registered settlement closes the roster only after validating all player
-- receipts. This trigger is part of that transaction, never exposed as an RPC.
create function endzone_private.endzone_sponsor_match_objectives() returns trigger
language plpgsql security definer set search_path='' as $$
declare receipt endzone_private.endzone_registered_match_receipts%rowtype; c endzone_private.endzone_sponsor_contracts%rowtype;
 winning_user uuid; balance bigint; payment uuid; n int;
begin
 if old.status<>'locked' or new.status<>'settled' then return new;end if;
 select * into receipt from endzone_private.endzone_registered_match_receipts where match_id=new.match_id;
 if not found then return new;end if;
 if receipt.final_match->'medicalNoContest'='true'::jsonb or receipt.final_match ? 'forfeit' then return new;end if;
 winning_user:=case when (receipt.final_match->'score'->>'home')::int>(receipt.final_match->'score'->>'away')::int then new.home_user when (receipt.final_match->'score'->>'away')::int>(receipt.final_match->'score'->>'home')::int then new.away_user else null end;
 for c in select s.* from endzone_private.endzone_sponsor_contracts s
 where s.objective_target>0 and s.objective_progress<s.objective_target and new.captured_at>=s.starts_at and new.closed_at<=s.ends_at
 and ((s.subject_slot=0 and s.user_id=winning_user) or (s.subject_slot>0 and exists(
 select 1 from endzone_private.endzone_match_player_receipts p
 join lateral jsonb_array_elements(receipt.player_results) e on e->>'id'=p.player_id
 where p.match_id=new.match_id and p.player_kind='athlete' and p.user_id=s.user_id and p.slot=s.subject_slot and p.plays>=5
 and e->'behaviorEvidence'->>'personalFlags'='0' and e->'behaviorEvidence'->>'deliberateFlags'='0' and e->'behaviorEvidence'->>'disqualified'='false')))
 order by s.user_id,s.subject_slot,s.contract_id for update of s loop
  insert into endzone_private.endzone_sponsor_objective_matches(contract_id,match_id) values(c.contract_id,new.match_id) on conflict do nothing;
  if not found then continue;end if;
  update endzone_private.endzone_sponsor_contracts set objective_progress=objective_progress+1 where contract_id=c.contract_id returning objective_progress into n;
  if n<>c.objective_target then continue;end if;
  -- Existing settlement already locks all participating athlete and franchise rows.
  -- An overflow must not prevent match settlement; retain earned unpaid objective.
  if c.subject_slot=0 then
   select balance_cents into balance from public.endzone_franchises where user_id=c.user_id;
  else select wallet_cents into balance from public.endzone_athletes where user_id=c.user_id and slot=c.subject_slot;end if;
  if balance is null or balance>9007199254740991-c.objective_bonus_cents then continue;end if;
  balance:=balance+c.objective_bonus_cents;payment:=gen_random_uuid();
  insert into endzone_private.endzone_sponsor_bonus_payments(contract_id,payment_id,match_id,amount_cents,balance_after_cents)
  values(c.contract_id,payment,new.match_id,c.objective_bonus_cents,balance);
  if c.subject_slot=0 then
   update public.endzone_franchises set balance_cents=balance where user_id=c.user_id;
   insert into public.endzone_financial_ledger(user_id,entry_id,kind,amount_cents,balance_after_cents) values(c.user_id,payment,'sponsorship_income',c.objective_bonus_cents,balance);
  else update public.endzone_athletes set wallet_cents=balance where user_id=c.user_id and slot=c.subject_slot;end if;
 end loop;
 return new;
end$$;
revoke all on function endzone_private.endzone_sponsor_match_objectives() from public,anon,authenticated;
create trigger endzone_sponsor_match_objectives after update of status on endzone_private.endzone_match_rosters for each row execute function endzone_private.endzone_sponsor_match_objectives();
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
 'eligible',not active and not exists(select 1 from endzone_private.endzone_sponsor_contracts c where c.user_id=u and c.subject_slot=p_slot and c.brand=s.brand)
 and (case when p_slot=0 then f.reputation>=s.team_reputation and f.wins>=s.team_wins else a.level>=s.athlete_level and matches>=s.athlete_matches end)
 and s.remaining_cents>=case when p_slot=0 then s.team_cents+s.team_cents/2 else s.athlete_cents+s.athlete_cents/2+coalesce(g.price_cents,0) end) order by s.athlete_level,s.brand),'[]'::jsonb) into offers
 from endzone_private.endzone_sponsor_programs s
 left join lateral (select e.gear_id,e.price_cents from endzone_private.endzone_equipment_catalog e where p_slot<>0 and e.gear_id=any(s.gift_ids) and e.min_level<=a.level and a.position=any(e.positions)
 and not exists(select 1 from endzone_private.endzone_equipment_inventory i where i.user_id=u and i.athlete_slot=p_slot and i.gear_id=e.gear_id)
 order by e.price_cents desc,e.gear_id limit 1) g on true;
 select coalesce(jsonb_agg(jsonb_build_object('contractId',c.contract_id,'brand',c.brand,'cashCents',c.signing_cents,'giftId',c.gift_id,'startsAt',c.starts_at,'endsAt',c.ends_at,'active',c.ends_at>now(),'objectiveTarget',c.objective_target,'objectiveProgress',c.objective_progress,'objectiveBonusCents',c.objective_bonus_cents,'objectivePaid',exists(select 1 from endzone_private.endzone_sponsor_bonus_payments p where p.contract_id=c.contract_id)) order by c.starts_at desc),'[]'::jsonb) into contracts
 from endzone_private.endzone_sponsor_contracts c where c.user_id=u and c.subject_slot=p_slot;
 return jsonb_build_object('offers',offers,'contracts',contracts,'level',a.level,'matches',matches,'reputation',f.reputation,'wins',f.wins);
end$$;

create or replace function endzone_private.endzone_wallet_snapshot(p_slot int) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare u uuid:=endzone_private.recruitment_account(); result jsonb;
begin
 select jsonb_build_object('balanceCents',a.wallet_cents,'history',coalesce((select jsonb_agg(to_jsonb(t) order by t."paidAt" desc,t."paymentId") from (
 select z.* from (
 select p.payment_id as "paymentId",case when p.installment=0 then 'signing_bonus' else 'salary' end as kind,p.installment,p.amount_cents as "amountCents",p.wallet_after_cents as "balanceAfterCents",p.paid_at as "paidAt"
 from endzone_private.endzone_contract_payments p join endzone_private.endzone_contracts c on c.contract_id=p.contract_id
 where c.athlete_user=u and c.athlete_slot=p_slot
 union all
 select r.payment_id,'severance',null::int,r.amount_cents,r.wallet_after_cents,r.paid_at
 from endzone_private.endzone_release_payments r join endzone_private.endzone_contracts c on c.contract_id=r.contract_id
 where c.athlete_user=u and c.athlete_slot=p_slot
 union all
 select c.contract_id,'sponsorship_income',null::int,c.signing_cents,c.balance_after_cents,c.starts_at
 from endzone_private.endzone_sponsor_contracts c where c.user_id=u and c.subject_slot=p_slot
 union all
 select p.payment_id,'sponsorship_income',null::int,p.amount_cents,p.balance_after_cents,p.paid_at
 from endzone_private.endzone_sponsor_bonus_payments p join endzone_private.endzone_sponsor_contracts c on c.contract_id=p.contract_id
 where c.user_id=u and c.subject_slot=p_slot
 ) z order by z."paidAt" desc,z."paymentId" limit 100
 ) t),'[]'::jsonb)) into result from public.endzone_athletes a where a.user_id=u and a.slot=p_slot;
 if not found then raise exception 'ATHLETE_REQUIRED';end if;
 return result;
end$$;
commit;
