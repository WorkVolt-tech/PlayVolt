-- P11 virtual currency only. Apply after contracts-staging, in disposable CI first.
begin;
alter table public.endzone_athletes add column wallet_cents bigint not null default 0 check(wallet_cents between 0 and 9007199254740991);
alter table endzone_private.endzone_contracts
 add column paid_seasons int not null default 0,
 add column bonus_paid boolean not null default false,
 drop constraint endzone_contracts_reserved_cents_check,
 add constraint endzone_contract_remaining_reserve check(paid_seasons between 0 and seasons and reserved_cents=salary_cents*(seasons-paid_seasons)+case when bonus_paid then 0 else bonus_cents end);
alter table public.endzone_financial_ledger
 drop constraint endzone_financial_ledger_user_id_kind_key,
 drop constraint endzone_financial_ledger_kind_check,
 drop constraint endzone_financial_ledger_amount_cents_check,
 add constraint endzone_financial_ledger_signed_amount check((kind='opening_balance' and amount_cents>=0) or (kind in ('signing_bonus','salary') and amount_cents<=0));
create unique index endzone_one_opening_balance on public.endzone_financial_ledger(user_id) where kind='opening_balance';
create table endzone_private.endzone_contract_payments(
 contract_id uuid not null references endzone_private.endzone_contracts(contract_id) on delete restrict,
 installment int not null check(installment between 0 and 5),
 payment_id uuid not null unique default gen_random_uuid(),
 amount_cents bigint not null check(amount_cents>=0),
 wallet_after_cents bigint not null check(wallet_after_cents>=0),
 franchise_after_cents bigint not null check(franchise_after_cents>=0),
 paid_at timestamptz not null default now(),
 primary key(contract_id,installment)
);
alter table endzone_private.endzone_contract_payments enable row level security;
revoke all on endzone_private.endzone_contract_payments from public,anon,authenticated;
-- Installment 0 is the agreed signing bonus; positive ordinals are completed contract seasons.
-- No publicly callable payroll grant. Future trusted season authority must prove each due
-- installment from the actual season calendar. Do not infer eligibility from client clocks.
create function endzone_private.endzone_pay_contract(p_contract uuid,p_installment int) returns bigint
language plpgsql security definer set search_path='' as $$
declare c endzone_private.endzone_contracts%rowtype; athlete public.endzone_athletes%rowtype; f public.endzone_franchises%rowtype; prior endzone_private.endzone_contract_payments%rowtype;
 amount bigint;other_reserves bigint;ai_payroll bigint;next_wallet bigint;next_balance bigint;pay_id uuid:=gen_random_uuid();
begin
 if p_contract is null or p_installment is null or p_installment not between 0 and 5 then raise exception 'INVALID_PAYMENT';end if;
 select * into c from endzone_private.endzone_contracts where contract_id=p_contract;
 if not found then raise exception 'CONTRACT_REQUIRED';end if;
 -- Same athlete -> franchise lock ordering as signing.
 select * into athlete from public.endzone_athletes where user_id=c.athlete_user and slot=c.athlete_slot for update;
 if not found then raise exception 'ATHLETE_REQUIRED';end if;
 select * into f from public.endzone_franchises where user_id=c.coach_user for update;
 if not found then raise exception 'TEAM_REQUIRED';end if;
 select * into c from endzone_private.endzone_contracts where contract_id=p_contract for update;
 if not found then raise exception 'CONTRACT_REQUIRED';end if;
 select * into prior from endzone_private.endzone_contract_payments where contract_id=p_contract and installment=p_installment;
 if found then return prior.amount_cents;end if;
 if p_installment=0 then
  if c.bonus_paid then raise exception 'PAYMENT_HISTORY_MISMATCH';end if;
  amount:=c.bonus_cents;
 else
  if not c.bonus_paid or p_installment<>c.paid_seasons+1 or p_installment>c.seasons then raise exception 'INSTALLMENT_NOT_DUE';end if;
  amount:=c.salary_cents;
 end if;
 select coalesce(sum(reserved_cents),0) into other_reserves from endzone_private.endzone_contracts where coach_user=c.coach_user;
 select coalesce(sum(p.salary_cents),0) into ai_payroll from public.endzone_roster_players p where p.user_id=c.coach_user and not exists(select 1 from endzone_private.endzone_contracts x where x.coach_user=p.user_id and x.roster_slot=p.slot);
 if c.reserved_cents<amount or f.balance_cents<other_reserves+ai_payroll or f.balance_cents<amount then raise exception 'INSUFFICIENT_RESERVED_CASH';end if;
 next_wallet:=athlete.wallet_cents+amount;next_balance:=f.balance_cents-amount;
 if next_wallet>9007199254740991 then raise exception 'WALLET_LIMIT';end if;
 update public.endzone_athletes set wallet_cents=next_wallet where user_id=c.athlete_user and slot=c.athlete_slot;
 update public.endzone_franchises set balance_cents=next_balance where user_id=c.coach_user;
 update endzone_private.endzone_contracts set reserved_cents=reserved_cents-amount,bonus_paid=(bonus_paid or p_installment=0),paid_seasons=case when p_installment=0 then paid_seasons else p_installment end where contract_id=p_contract;
 insert into endzone_private.endzone_contract_payments(contract_id,installment,payment_id,amount_cents,wallet_after_cents,franchise_after_cents) values(p_contract,p_installment,pay_id,amount,next_wallet,next_balance);
 insert into public.endzone_financial_ledger(user_id,entry_id,kind,amount_cents,balance_after_cents) values(c.coach_user,pay_id,case when p_installment=0 then 'signing_bonus' else 'salary' end,-amount,next_balance);
 return amount;
end$$;
revoke all on function endzone_private.endzone_pay_contract(uuid,int) from public,anon,authenticated;
do $$begin if exists(select 1 from pg_roles where rolname='service_role') then
 execute 'revoke all on function endzone_private.endzone_pay_contract(uuid,int) from service_role';
 execute 'revoke all on endzone_private.endzone_contract_payments from service_role';
end if;end$$;
create or replace function endzone_private.endzone_sign_contract(p_application uuid,p_offer uuid) returns uuid
language plpgsql security definer set search_path='' as $$
declare u uuid:=endzone_private.recruitment_account();app endzone_private.endzone_applications%rowtype;o endzone_private.endzone_contract_offers%rowtype;
 athlete public.endzone_athletes%rowtype;f public.endzone_franchises%rowtype;candidate public.endzone_roster_players%rowtype;
 prior endzone_private.endzone_contracts%rowtype;payroll bigint;ai_payroll bigint;reserved bigint;obligation bigint;starters int;
begin
 if p_application is null or p_offer is null then raise exception 'INVALID_CONTRACT';end if;
 select * into app from endzone_private.endzone_applications where application_id=p_application;
 if not found or u not in(app.athlete_user,app.coach_user) then raise exception 'APPLICATION_REQUIRED';end if;
 select * into athlete from public.endzone_athletes where user_id=app.athlete_user and slot=app.athlete_slot for update;
 if not found then raise exception 'ATHLETE_REQUIRED';end if;
 select * into app from endzone_private.endzone_applications where application_id=p_application for update;
 if not found or u not in(app.athlete_user,app.coach_user) then raise exception 'APPLICATION_REQUIRED';end if;
 select * into prior from endzone_private.endzone_contracts where athlete_user=app.athlete_user and athlete_slot=app.athlete_slot;
 if found then
  if prior.application_id=p_application and prior.offer_id=p_offer then perform endzone_private.endzone_pay_contract(prior.contract_id,0);return prior.contract_id;end if;
  raise exception 'ALREADY_SIGNED';
 end if;
 if app.status<>'pending' or app.expires_at<=now() then raise exception 'APPLICATION_CLOSED';end if;
 select * into o from endzone_private.endzone_contract_offers where application_id=p_application and offer_id=p_offer;
 if not found or o.status<>'agreed' then raise exception 'AGREEMENT_REQUIRED';end if;
 select * into f from public.endzone_franchises where user_id=app.coach_user for update;
 if not found then raise exception 'TEAM_REQUIRED';end if;
 starters:=case athlete.position when 'QB' then 1 when 'RB' then 1 when 'FB' then 0 when 'WR' then 3 when 'TE' then 1 when 'OL' then 5 when 'DL' then 4 when 'LB' then 3 when 'CB' then 2 when 'S' then 2 when 'K' then 1 when 'P' then 1 end;
 select p.* into candidate from public.endzone_roster_players p where p.user_id=app.coach_user and p.position=athlete.position
  and not exists(select 1 from endzone_private.endzone_contracts c where c.coach_user=p.user_id and c.roster_slot=p.slot)
  and (o.roster_role='rotation' or (o.roster_role='starter' and p.depth<=starters) or (o.roster_role='backup' and p.depth>starters))
 order by case when o.roster_role='starter' then p.depth else -p.depth end,p.slot limit 1 for update;
 if not found then raise exception 'NO_ROSTER_SLOT';end if;
 select coalesce(sum(p.salary_cents),0),coalesce(sum(p.salary_cents) filter(where not exists(select 1 from endzone_private.endzone_contracts c where c.coach_user=p.user_id and c.roster_slot=p.slot)),0) into payroll,ai_payroll from public.endzone_roster_players p where p.user_id=app.coach_user;
 select coalesce(sum(reserved_cents),0) into reserved from endzone_private.endzone_contracts where coach_user=app.coach_user;
 obligation:=o.salary_cents*o.seasons+o.bonus_cents;
 if payroll-candidate.salary_cents+o.salary_cents>f.salary_cap_cents then raise exception 'SALARY_CAP';end if;
 if ai_payroll-candidate.salary_cents+reserved+obligation>f.balance_cents then raise exception 'INSUFFICIENT_CASH';end if;
 insert into endzone_private.endzone_contracts(contract_id,application_id,offer_id,athlete_user,athlete_slot,coach_user,roster_slot,salary_cents,seasons,bonus_cents,role,original_ai_salary_cents,reserved_cents)
 values(p_offer,p_application,p_offer,app.athlete_user,app.athlete_slot,app.coach_user,candidate.slot,o.salary_cents,o.seasons,o.bonus_cents,o.roster_role,candidate.salary_cents,obligation);
 update public.endzone_roster_players set salary_cents=o.salary_cents where user_id=app.coach_user and slot=candidate.slot;
 update public.endzone_franchises set roster_revision=roster_revision+1 where user_id=app.coach_user;
 update endzone_private.endzone_free_agents set listed=false,updated_at=now() where user_id=app.athlete_user and slot=app.athlete_slot;
 update endzone_private.endzone_applications set status='signed',resolved_at=now() where application_id=p_application;
 perform endzone_private.endzone_pay_contract(p_offer,0);
 return p_offer;
end$$;
create or replace function endzone_private.endzone_contracts_snapshot(p_slot int) returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=endzone_private.recruitment_account(); result jsonb;
begin
 if p_slot is null then
  if not exists(select 1 from public.endzone_coaches where user_id=u) then raise exception 'COACH_REQUIRED';end if;
 elsif not exists(select 1 from public.endzone_athletes where user_id=u and slot=p_slot) then raise exception 'ATHLETE_REQUIRED';end if;
 select coalesce(jsonb_agg(jsonb_build_object('contractId',c.contract_id,'athlete',a.name,'position',a.position,'team',f.name,'salaryCents',c.salary_cents,'seasons',c.seasons,'bonusCents',c.bonus_cents,'role',c.role,'reservedCents',c.reserved_cents,'paidSeasons',c.paid_seasons,'bonusPaid',c.bonus_paid) order by c.signed_at),'[]') into result
 from endzone_private.endzone_contracts c join public.endzone_athletes a on a.user_id=c.athlete_user and a.slot=c.athlete_slot join public.endzone_franchises f on f.user_id=c.coach_user
 where (p_slot is null and c.coach_user=u) or (p_slot is not null and c.athlete_user=u and c.athlete_slot=p_slot);
 return result;
end$$;
create function endzone_private.endzone_wallet_snapshot(p_slot int) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare u uuid:=endzone_private.recruitment_account(); result jsonb;
begin
 select jsonb_build_object('balanceCents',a.wallet_cents,'history',coalesce((select jsonb_agg(to_jsonb(t) order by t."paidAt" desc,t."paymentId") from (
 select p.payment_id as "paymentId",case when p.installment=0 then 'signing_bonus' else 'salary' end as kind,p.installment,p.amount_cents as "amountCents",p.wallet_after_cents as "balanceAfterCents",p.paid_at as "paidAt"
 from endzone_private.endzone_contract_payments p join endzone_private.endzone_contracts c on c.contract_id=p.contract_id
 where c.athlete_user=u and c.athlete_slot=p_slot order by p.paid_at desc,p.payment_id limit 100
 ) t),'[]'::jsonb)) into result from public.endzone_athletes a where a.user_id=u and a.slot=p_slot;
 if not found then raise exception 'ATHLETE_REQUIRED';end if;
 return result;
end$$;
revoke all on function endzone_private.endzone_wallet_snapshot(int) from public,anon,authenticated;
grant execute on function endzone_private.endzone_wallet_snapshot(int) to authenticated;
create function public.endzone_wallet_snapshot(p_slot int) returns jsonb language sql stable security invoker set search_path='' as $$select endzone_private.endzone_wallet_snapshot(p_slot)$$;
revoke all on function public.endzone_wallet_snapshot(int) from public,anon,authenticated;
grant execute on function public.endzone_wallet_snapshot(int) to authenticated;
-- Signed contracts that predate this migration retain unpaid bonus reservation until
-- a party retries the exact sign request, or a reviewed trusted backfill is authorized.
commit;
