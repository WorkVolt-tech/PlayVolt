-- P10/P11 early release and fully guaranteed severance. Staging only.
-- Release requires trusted authority at an inter-match boundary. No public write RPC.
begin;
alter table endzone_private.endzone_contracts
 add column released_at timestamptz,
 add column severance_cents bigint not null default 0,
 drop constraint endzone_closed_contract_paid,
 drop constraint endzone_contract_remaining_reserve,
 add constraint endzone_contract_remaining_reserve check(
 paid_seasons between 0 and seasons and severance_cents>=0 and
 reserved_cents=salary_cents*(seasons-paid_seasons)+case when bonus_paid then 0 else bonus_cents end-severance_cents and reserved_cents>=0),
 add constraint endzone_closed_contract_paid check(
 (released_at is null and severance_cents=0 and (closed_at is null or (bonus_paid and paid_seasons=seasons and reserved_cents=0)))
 or (released_at is not null and closed_at is not null and released_at=closed_at and bonus_paid and paid_seasons<seasons and severance_cents=salary_cents*(seasons-paid_seasons) and reserved_cents=0));
alter table public.endzone_financial_ledger
 drop constraint endzone_financial_ledger_signed_amount,
 add constraint endzone_financial_ledger_signed_amount check((kind='opening_balance' and amount_cents>=0) or (kind in ('signing_bonus','salary','severance') and amount_cents<=0));
create table endzone_private.endzone_release_payments(
 contract_id uuid primary key references endzone_private.endzone_contracts(contract_id) on delete restrict,
 payment_id uuid not null unique default gen_random_uuid(),
 amount_cents bigint not null check(amount_cents>0),
 wallet_after_cents bigint not null check(wallet_after_cents>=0),
 franchise_after_cents bigint not null check(franchise_after_cents>=0),
 paid_at timestamptz not null default now()
);
alter table endzone_private.endzone_release_payments enable row level security;
revoke all on endzone_private.endzone_release_payments from public,anon,authenticated;
-- No invented completed seasons. Remaining guaranteed salary becomes a distinct severance
-- transfer, fully paid and closed atomically, even if the athlete is currently injured.
create function endzone_private.endzone_release_contract(p_contract uuid) returns bigint
language plpgsql security definer set search_path='' as $$
declare c endzone_private.endzone_contracts%rowtype;ath public.endzone_athletes%rowtype;f public.endzone_franchises%rowtype;r public.endzone_roster_players%rowtype;receipt endzone_private.endzone_release_payments%rowtype;
 payroll bigint;ai_payroll bigint;reserves bigint;restore_cash bigint;restore_cap bigint;amount bigint;next_wallet bigint;next_balance bigint;pay_id uuid:=gen_random_uuid();closed_time timestamptz;
begin
 select * into c from endzone_private.endzone_contracts where contract_id=p_contract;
 if not found then raise exception 'CONTRACT_REQUIRED';end if;
 select * into ath from public.endzone_athletes where user_id=c.athlete_user and slot=c.athlete_slot for update;
 if not found then raise exception 'ATHLETE_REQUIRED';end if;
 select * into receipt from endzone_private.endzone_release_payments where contract_id=p_contract;
 if found then return receipt.amount_cents;end if;
 if c.closed_at is not null then raise exception 'CONTRACT_CLOSED';end if;
 update endzone_private.endzone_applications set status='withdrawn',resolved_at=now() where athlete_user=c.athlete_user and athlete_slot=c.athlete_slot and status='pending';
 select * into f from public.endzone_franchises where user_id=c.coach_user for update;
 if not found then raise exception 'TEAM_REQUIRED';end if;
 select * into c from endzone_private.endzone_contracts where contract_id=p_contract for update;
 if c.closed_at is not null or not c.bonus_paid or c.paid_seasons>=c.seasons then raise exception 'RELEASE_NOT_AVAILABLE';end if;
 select * into r from public.endzone_roster_players where user_id=c.coach_user and slot=c.roster_slot for update;
 if not found or r.salary_cents<>c.salary_cents then raise exception 'ROSTER_CONFLICT';end if;
 amount:=c.salary_cents*(c.seasons-c.paid_seasons);
 if c.reserved_cents<>amount then raise exception 'RESERVE_CONFLICT';end if;
 select coalesce(sum(p.salary_cents),0),coalesce(sum(p.salary_cents) filter(where not exists(select 1 from endzone_private.endzone_contracts x where x.coach_user=p.user_id and x.roster_slot=p.slot and x.closed_at is null)),0) into payroll,ai_payroll from public.endzone_roster_players p where p.user_id=c.coach_user;
 select coalesce(sum(reserved_cents),0),coalesce(sum(original_ai_salary_cents),0),coalesce(sum(greatest(0,original_ai_salary_cents-salary_cents)),0)
 into reserves,restore_cash,restore_cap from endzone_private.endzone_contracts where coach_user=c.coach_user and closed_at is null and contract_id<>p_contract;
 if payroll-c.salary_cents+c.original_ai_salary_cents+restore_cap>f.salary_cap_cents then raise exception 'RESTORE_SALARY_CAP';end if;
 if f.balance_cents<amount+ai_payroll+c.original_ai_salary_cents+reserves+restore_cash then raise exception 'INSUFFICIENT_RESERVED_CASH';end if;
 next_wallet:=ath.wallet_cents+amount;next_balance:=f.balance_cents-amount;closed_time:=clock_timestamp();
 if next_wallet>9007199254740991 then raise exception 'WALLET_LIMIT';end if;
 update public.endzone_athletes set wallet_cents=next_wallet where user_id=c.athlete_user and slot=c.athlete_slot;
 update public.endzone_franchises set balance_cents=next_balance,roster_revision=roster_revision+1 where user_id=c.coach_user;
 update endzone_private.endzone_contracts set closed_at=closed_time,released_at=closed_time,severance_cents=amount,reserved_cents=0 where contract_id=p_contract;
 update public.endzone_roster_players set salary_cents=c.original_ai_salary_cents where user_id=c.coach_user and slot=c.roster_slot;
 update endzone_private.endzone_free_agents set listed=false,updated_at=now() where user_id=c.athlete_user and slot=c.athlete_slot;
 insert into endzone_private.endzone_release_payments(contract_id,payment_id,amount_cents,wallet_after_cents,franchise_after_cents) values(p_contract,pay_id,amount,next_wallet,next_balance);
 insert into public.endzone_financial_ledger(user_id,entry_id,kind,amount_cents,balance_after_cents) values(c.coach_user,pay_id,'severance',-amount,next_balance);
 return amount;
end$$;
revoke all on function endzone_private.endzone_release_contract(uuid) from public,anon,authenticated;
do $$begin if exists(select 1 from pg_roles where rolname='service_role') then
 execute 'revoke all on function endzone_private.endzone_release_contract(uuid) from service_role';
 execute 'revoke all on endzone_private.endzone_release_payments from service_role';
 end if;end$$;
create or replace function endzone_private.endzone_contracts_snapshot(p_slot int) returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=endzone_private.recruitment_account(); result jsonb;
begin
 if p_slot is null then
  if not exists(select 1 from public.endzone_coaches where user_id=u) then raise exception 'COACH_REQUIRED';end if;
 elsif not exists(select 1 from public.endzone_athletes where user_id=u and slot=p_slot) then raise exception 'ATHLETE_REQUIRED';end if;
 select coalesce(jsonb_agg(jsonb_build_object('contractId',c.contract_id,'athlete',a.name,'position',a.position,'team',f.name,'salaryCents',c.salary_cents,'seasons',c.seasons,'bonusCents',c.bonus_cents,'role',c.role,'reservedCents',c.reserved_cents,'paidSeasons',c.paid_seasons,'bonusPaid',c.bonus_paid,'status',case when c.closed_at is null then 'active' when c.released_at is not null then 'released' else 'expired' end,'closedAt',c.closed_at,'severanceCents',c.severance_cents) order by (c.closed_at is null) desc,c.signed_at desc),'[]') into result
 from endzone_private.endzone_contracts c join public.endzone_athletes a on a.user_id=c.athlete_user and a.slot=c.athlete_slot join public.endzone_franchises f on f.user_id=c.coach_user
 where (p_slot is null and c.coach_user=u) or (p_slot is not null and c.athlete_user=u and c.athlete_slot=p_slot);
 return result;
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
 ) z order by z."paidAt" desc,z."paymentId" limit 100
 ) t),'[]'::jsonb)) into result from public.endzone_athletes a where a.user_id=u and a.slot=p_slot;
 if not found then raise exception 'ATHLETE_REQUIRED';end if;
 return result;
end$$;
commit;
