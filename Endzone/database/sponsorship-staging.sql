-- Staged only, after equipment-match-staging. Virtual sponsorships; no real payments.
begin;
create table endzone_private.endzone_sponsor_programs(
 brand text primary key, athlete_level int not null, athlete_matches int not null, team_reputation int not null, team_wins int not null,
 days int not null check(days between 1 and 365), athlete_cents bigint not null check(athlete_cents>0), team_cents bigint not null check(team_cents>0),
 gift_ids text[] not null, remaining_cents bigint not null check(remaining_cents>=0)
);
insert into endzone_private.endzone_sponsor_programs values
('ironfield',1,0,50,0,30,50000,2500000,array['ironfield-endurance','ironfield-bastion','ironfield-road','ironfield-gloves'],1000000000),
('gridline',5,0,52,1,30,100000,5000000,array['gridline-unity','gridline-pro','gridline-shell'],1500000000),
('stonewall',5,0,52,1,30,100000,5000000,array['stonewall-colossus','stonewall-siege','stonewall-pads','stonewall-base'],1500000000),
('velocity-forge',15,3,60,4,60,250000,12000000,array['velocity-afterburn','velocity-flash','velocity-sprint','velocity-arm'],2500000000),
('pocketcraft',15,3,60,4,60,250000,12000000,array['pocketcraft-signal','pocketcraft-elite','pocketcraft-qb','pocketcraft-grip','pocketcraft-base'],2500000000),
('aegis-athletics',35,8,70,8,60,500000,25000000,array['aegis-aegis','aegis-titan','aegis-guard','aegis-flex'],4000000000),
('arcstrike',35,8,70,8,60,500000,25000000,array['arcstrike-k','arcstrike-p','arcstrike-cleats','arcstrike-control'],4000000000),
('apex-crown',60,15,85,15,90,1000000,50000000,array['apex-cleats','apex-helmet','apex-visor','apex-plate','apex-command'],8000000000);
create table endzone_private.endzone_sponsor_contracts(
 contract_id uuid primary key default gen_random_uuid(), user_id uuid not null references public.endzone_accounts(user_id) on delete cascade,
 subject_slot int not null check(subject_slot between 0 and 3), brand text not null references endzone_private.endzone_sponsor_programs(brand),
 request_id uuid not null, signing_cents bigint not null check(signing_cents>0), gift_id text references endzone_private.endzone_equipment_catalog(gear_id),
 gift_value_cents bigint not null default 0 check(gift_value_cents>=0), balance_after_cents bigint not null check(balance_after_cents>=0),
 starts_at timestamptz not null, ends_at timestamptz not null check(ends_at>starts_at),
 unique(user_id,subject_slot,brand), unique(user_id,subject_slot,request_id),
 check(subject_slot<>0 or gift_id is null), check((gift_id is null)=(gift_value_cents=0))
);
alter table endzone_private.endzone_sponsor_programs enable row level security;
alter table endzone_private.endzone_sponsor_contracts enable row level security;
revoke all on endzone_private.endzone_sponsor_programs,endzone_private.endzone_sponsor_contracts from public,anon,authenticated;
alter table public.endzone_financial_ledger drop constraint endzone_financial_ledger_signed_amount,
 add constraint endzone_financial_ledger_signed_amount check((kind in ('opening_balance','trade_income','sponsorship_income') and amount_cents>=0) or (kind in ('signing_bonus','salary','severance','trade_expense') and amount_cents<=0));
-- Only owner-scoped data can reach the client; gift selection comes from server catalog.
create function endzone_private.endzone_sponsor_snapshot(p_slot int) returns jsonb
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
 'minLevel',s.athlete_level,'minMatches',s.athlete_matches,'minReputation',s.team_reputation,'minWins',s.team_wins,
 'giftId',g.gear_id,'giftValueCents',coalesce(g.price_cents,0),
 'eligible',not active and not exists(select 1 from endzone_private.endzone_sponsor_contracts c where c.user_id=u and c.subject_slot=p_slot and c.brand=s.brand)
 and (case when p_slot=0 then f.reputation>=s.team_reputation and f.wins>=s.team_wins else a.level>=s.athlete_level and matches>=s.athlete_matches end)
 and s.remaining_cents>=case when p_slot=0 then s.team_cents else s.athlete_cents+coalesce(g.price_cents,0) end) order by s.athlete_level,s.brand),'[]'::jsonb) into offers
 from endzone_private.endzone_sponsor_programs s
 left join lateral (select e.gear_id,e.price_cents from endzone_private.endzone_equipment_catalog e where p_slot<>0 and e.gear_id=any(s.gift_ids) and e.min_level<=a.level and a.position=any(e.positions)
 and not exists(select 1 from endzone_private.endzone_equipment_inventory i where i.user_id=u and i.athlete_slot=p_slot and i.gear_id=e.gear_id)
 order by e.price_cents desc,e.gear_id limit 1) g on true;
 select coalesce(jsonb_agg(jsonb_build_object('contractId',c.contract_id,'brand',c.brand,'cashCents',c.signing_cents,'giftId',c.gift_id,'startsAt',c.starts_at,'endsAt',c.ends_at,'active',c.ends_at>now()) order by c.starts_at desc),'[]'::jsonb) into contracts
 from endzone_private.endzone_sponsor_contracts c where c.user_id=u and c.subject_slot=p_slot;
 return jsonb_build_object('offers',offers,'contracts',contracts,'level',a.level,'matches',matches,'reputation',f.reputation,'wins',f.wins);
end$$;
create function endzone_private.endzone_accept_sponsor(p_slot int,p_request uuid,p_brand text,p_cash bigint,p_gift text default null) returns jsonb
language plpgsql security definer set search_path='' as $$
declare u uuid:=endzone_private.recruitment_account(); a public.endzone_athletes%rowtype; f public.endzone_franchises%rowtype; s endzone_private.endzone_sponsor_programs%rowtype; prior endzone_private.endzone_sponsor_contracts%rowtype; offer jsonb; cash bigint; gift text; value bigint; balance bigint; receipt uuid:=gen_random_uuid(); started timestamptz:=now();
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
 select * into s from endzone_private.endzone_sponsor_programs where brand=p_brand for update;
 if not found then raise exception 'UNKNOWN_SPONSOR';end if;
 select x into offer from jsonb_array_elements(endzone_private.endzone_sponsor_snapshot(p_slot)->'offers') x where x->>'brand'=p_brand;
 if not coalesce((offer->>'eligible')::boolean,false) then raise exception 'SPONSOR_INELIGIBLE';end if;
 cash:=(offer->>'cashCents')::bigint;gift:=offer->>'giftId';value:=(offer->>'giftValueCents')::bigint;
 if cash<>p_cash or gift is distinct from p_gift then raise exception 'SPONSOR_OFFER_CHANGED';end if;
 if s.remaining_cents<cash+value then raise exception 'SPONSOR_BUDGET';end if;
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
revoke all on function endzone_private.endzone_sponsor_snapshot(int),endzone_private.endzone_accept_sponsor(int,uuid,text,bigint,text) from public,anon,authenticated;
grant execute on function endzone_private.endzone_sponsor_snapshot(int),endzone_private.endzone_accept_sponsor(int,uuid,text,bigint,text) to authenticated;
create function public.endzone_sponsor_snapshot(p_slot int) returns jsonb language sql stable security invoker set search_path='' as $$select endzone_private.endzone_sponsor_snapshot(p_slot)$$;
create function public.endzone_accept_sponsor(p_slot int,p_request uuid,p_brand text,p_cash bigint,p_gift text default null) returns jsonb language sql security invoker set search_path='' as $$select endzone_private.endzone_accept_sponsor(p_slot,p_request,p_brand,p_cash,p_gift)$$;
revoke all on function public.endzone_sponsor_snapshot(int),public.endzone_accept_sponsor(int,uuid,text,bigint,text) from public,anon,authenticated;
grant execute on function public.endzone_sponsor_snapshot(int),public.endzone_accept_sponsor(int,uuid,text,bigint,text) to authenticated;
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
 ) z order by z."paidAt" desc,z."paymentId" limit 100
 ) t),'[]'::jsonb)) into result from public.endzone_athletes a where a.user_id=u and a.slot=p_slot;
 if not found then raise exception 'ATHLETE_REQUIRED';end if;
 return result;
end$$;
commit;
