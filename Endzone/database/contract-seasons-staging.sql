-- P10/P11 contract season completion gate. Private, no runtime or client grant.
-- A settled match is necessary evidence, not proof of the entire league season.
-- A future trusted calendar must verify the season and its actual closing match.
begin;
create table endzone_private.endzone_contract_season_receipts(
 contract_id uuid not null references endzone_private.endzone_contracts(contract_id) on delete restrict,
 installment int not null check(installment between 1 and 5),
 season_id uuid not null,
 closing_match_id uuid not null references endzone_private.endzone_career_settlements(match_id) on delete restrict,
 recorded_at timestamptz not null default now(),
 primary key(contract_id,installment),
 unique(contract_id,season_id),
 unique(contract_id,closing_match_id)
);
alter table endzone_private.endzone_contract_season_receipts enable row level security;
revoke all on endzone_private.endzone_contract_season_receipts from public,anon,authenticated;
create or replace function endzone_private.endzone_pay_contract(p_contract uuid,p_installment int) returns bigint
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
 if p_installment>0 and not exists(select 1 from endzone_private.endzone_contract_season_receipts r where r.contract_id=p_contract and r.installment=p_installment) then raise exception 'SEASON_RECEIPT_REQUIRED';end if;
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
create function endzone_private.endzone_complete_contract_season(p_contract uuid,p_installment int,p_season uuid,p_closing_match uuid)
returns bigint language plpgsql security definer set search_path='' as $$
declare c endzone_private.endzone_contracts%rowtype;r endzone_private.endzone_contract_season_receipts%rowtype;m endzone_private.endzone_career_settlements%rowtype;
begin
 if p_contract is null or p_installment is null or p_installment not between 1 and 5 or p_season is null or p_closing_match is null then raise exception 'INVALID_SEASON_RECEIPT';end if;
 select * into c from endzone_private.endzone_contracts where contract_id=p_contract;
 if not found then raise exception 'CONTRACT_REQUIRED';end if;
 perform 1 from public.endzone_athletes where user_id=c.athlete_user and slot=c.athlete_slot for update;
 if not found then raise exception 'ATHLETE_REQUIRED';end if;
 perform 1 from public.endzone_franchises where user_id=c.coach_user for update;
 if not found then raise exception 'TEAM_REQUIRED';end if;
 select * into c from endzone_private.endzone_contracts where contract_id=p_contract for update;
 select * into r from endzone_private.endzone_contract_season_receipts where contract_id=p_contract and installment=p_installment;
 if found then
  if r.season_id<>p_season or r.closing_match_id<>p_closing_match then raise exception 'SEASON_RECEIPT_CONFLICT';end if;
  return endzone_private.endzone_pay_contract(p_contract,p_installment);
 end if;
 if not c.bonus_paid or p_installment<>c.paid_seasons+1 or p_installment>c.seasons then raise exception 'INSTALLMENT_NOT_DUE';end if;
 if exists(select 1 from endzone_private.endzone_contract_season_receipts where contract_id=p_contract and (season_id=p_season or closing_match_id=p_closing_match)) then raise exception 'SEASON_ALREADY_USED';end if;
 select * into m from endzone_private.endzone_career_settlements where match_id=p_closing_match;
 if not found or c.coach_user not in(m.home_user,m.away_user) or m.settled_at<c.signed_at then raise exception 'CLOSING_MATCH_REQUIRED';end if;
 insert into endzone_private.endzone_contract_season_receipts(contract_id,installment,season_id,closing_match_id) values(p_contract,p_installment,p_season,p_closing_match);
 -- Receipt and both wallet/ledger transfers are atomic; failure rolls back the receipt too.
 return endzone_private.endzone_pay_contract(p_contract,p_installment);
end$$;
revoke all on function endzone_private.endzone_complete_contract_season(uuid,int,uuid,uuid) from public,anon,authenticated;
do $$begin if exists(select 1 from pg_roles where rolname='service_role') then
 execute 'revoke all on function endzone_private.endzone_complete_contract_season(uuid,int,uuid,uuid) from service_role';
 execute 'revoke all on function endzone_private.endzone_pay_contract(uuid,int) from service_role';
 execute 'revoke all on endzone_private.endzone_contract_season_receipts from service_role';
end if;end$$;
commit;
