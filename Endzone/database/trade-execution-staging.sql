-- P10 atomic single-athlete transfer execution; private until trusted match locks exist.
begin;
alter table endzone_private.endzone_contracts add column team_since timestamptz;
update endzone_private.endzone_contracts set team_since=signed_at;
alter table endzone_private.endzone_contracts alter column team_since set default now(),alter column team_since set not null;
alter table endzone_private.endzone_trade_proposals drop constraint endzone_trade_proposals_status_check,
 add constraint endzone_trade_proposals_status_check check(status in ('pending','ready','rejected','withdrawn','closed','executed')),
 add constraint endzone_executed_trade_consent check(status<>'executed' or (target_accepted and athlete_accepted));
-- Preserve original paying club independently of the mutable current contract club.
alter table endzone_private.endzone_contract_payments add column payer_user uuid references public.endzone_franchises(user_id) on delete restrict;
update endzone_private.endzone_contract_payments p set payer_user=c.coach_user from endzone_private.endzone_contracts c where c.contract_id=p.contract_id;
alter table endzone_private.endzone_contract_payments alter column payer_user set not null;
alter table endzone_private.endzone_release_payments add column payer_user uuid references public.endzone_franchises(user_id) on delete restrict;
update endzone_private.endzone_release_payments p set payer_user=c.coach_user from endzone_private.endzone_contracts c where c.contract_id=p.contract_id;
alter table endzone_private.endzone_release_payments alter column payer_user set not null;
alter table endzone_private.endzone_contract_season_receipts add column team_user uuid references public.endzone_franchises(user_id) on delete restrict;
update endzone_private.endzone_contract_season_receipts p set team_user=c.coach_user from endzone_private.endzone_contracts c where c.contract_id=p.contract_id;
alter table endzone_private.endzone_contract_season_receipts alter column team_user set not null;
alter table public.endzone_financial_ledger drop constraint endzone_financial_ledger_signed_amount,
 add constraint endzone_financial_ledger_signed_amount check((kind in ('opening_balance','trade_income') and amount_cents>=0) or (kind in ('signing_bonus','salary','severance','trade_expense') and amount_cents<=0));
create table endzone_private.endzone_trade_executions(
 trade_id uuid primary key references endzone_private.endzone_trade_proposals(trade_id) on delete restrict,
 contract_id uuid not null references endzone_private.endzone_contracts(contract_id) on delete restrict,
 source_user uuid not null references public.endzone_franchises(user_id) on delete restrict,
 target_user uuid not null references public.endzone_franchises(user_id) on delete restrict,
 source_slot int not null,target_slot int not null,
 source_ai_salary_cents bigint not null,target_ai_salary_cents bigint not null,
 fee_cents bigint not null check(fee_cents>=0),
 reserve_cents bigint not null check(reserve_cents>=0),
 source_balance_after_cents bigint not null,target_balance_after_cents bigint not null,
 previous_team_since timestamptz not null,executed_at timestamptz not null,
 check(source_user<>target_user)
);
alter table endzone_private.endzone_trade_executions enable row level security;
revoke all on endzone_private.endzone_trade_executions from public,anon,authenticated;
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
 select * into c from endzone_private.endzone_contracts where contract_id=p_contract;
 if not found then raise exception 'CONTRACT_REQUIRED';end if;
 select * into f from public.endzone_franchises where user_id=c.coach_user for update;
 if not found then raise exception 'TEAM_REQUIRED';end if;
 select * into c from endzone_private.endzone_contracts where contract_id=p_contract for update;
 if not found then raise exception 'CONTRACT_REQUIRED';end if;
 select * into prior from endzone_private.endzone_contract_payments where contract_id=p_contract and installment=p_installment;
 if found then return prior.amount_cents;end if;
 if c.closed_at is not null then raise exception 'CONTRACT_CLOSED';end if;
 if p_installment>0 and not exists(select 1 from endzone_private.endzone_contract_season_receipts r where r.contract_id=p_contract and r.installment=p_installment) then raise exception 'SEASON_RECEIPT_REQUIRED';end if;
 if p_installment=0 then
  if c.bonus_paid then raise exception 'PAYMENT_HISTORY_MISMATCH';end if;
  amount:=c.bonus_cents;
 else
  if not c.bonus_paid or p_installment<>c.paid_seasons+1 or p_installment>c.seasons then raise exception 'INSTALLMENT_NOT_DUE';end if;
  amount:=c.salary_cents;
 end if;
 select coalesce(sum(reserved_cents),0) into other_reserves from endzone_private.endzone_contracts where coach_user=c.coach_user;
 select coalesce(sum(p.salary_cents),0) into ai_payroll from public.endzone_roster_players p where p.user_id=c.coach_user and not exists(select 1 from endzone_private.endzone_contracts x where x.coach_user=p.user_id and x.roster_slot=p.slot and x.closed_at is null);
 if c.reserved_cents<amount or f.balance_cents<other_reserves+ai_payroll or f.balance_cents<amount then raise exception 'INSUFFICIENT_RESERVED_CASH';end if;
 next_wallet:=athlete.wallet_cents+amount;next_balance:=f.balance_cents-amount;
 if next_wallet>9007199254740991 then raise exception 'WALLET_LIMIT';end if;
 update public.endzone_athletes set wallet_cents=next_wallet where user_id=c.athlete_user and slot=c.athlete_slot;
 update public.endzone_franchises set balance_cents=next_balance where user_id=c.coach_user;
 update endzone_private.endzone_contracts set reserved_cents=reserved_cents-amount,bonus_paid=(bonus_paid or p_installment=0),paid_seasons=case when p_installment=0 then paid_seasons else p_installment end where contract_id=p_contract;
 insert into endzone_private.endzone_contract_payments(contract_id,installment,payment_id,amount_cents,wallet_after_cents,franchise_after_cents,payer_user) values(p_contract,p_installment,pay_id,amount,next_wallet,next_balance,c.coach_user);
 insert into public.endzone_financial_ledger(user_id,entry_id,kind,amount_cents,balance_after_cents) values(c.coach_user,pay_id,case when p_installment=0 then 'signing_bonus' else 'salary' end,-amount,next_balance);
 return amount;
end$$;
create or replace function endzone_private.endzone_complete_contract_season(p_contract uuid,p_installment int,p_season uuid,p_closing_match uuid)
returns bigint language plpgsql security definer set search_path='' as $$
declare c endzone_private.endzone_contracts%rowtype;r endzone_private.endzone_contract_season_receipts%rowtype;m endzone_private.endzone_career_settlements%rowtype;
begin
 if p_contract is null or p_installment is null or p_installment not between 1 and 5 or p_season is null or p_closing_match is null then raise exception 'INVALID_SEASON_RECEIPT';end if;
 select * into c from endzone_private.endzone_contracts where contract_id=p_contract;
 if not found then raise exception 'CONTRACT_REQUIRED';end if;
 perform 1 from public.endzone_athletes where user_id=c.athlete_user and slot=c.athlete_slot for update;
 if not found then raise exception 'ATHLETE_REQUIRED';end if;
 select * into c from endzone_private.endzone_contracts where contract_id=p_contract;
 if not found then raise exception 'CONTRACT_REQUIRED';end if;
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
 if not found or c.coach_user not in(m.home_user,m.away_user) or m.settled_at<c.team_since then raise exception 'CLOSING_MATCH_REQUIRED';end if;
 insert into endzone_private.endzone_contract_season_receipts(contract_id,installment,season_id,closing_match_id,team_user) values(p_contract,p_installment,p_season,p_closing_match,c.coach_user);
 -- Receipt and both wallet/ledger transfers are atomic; failure rolls back the receipt too.
 return endzone_private.endzone_pay_contract(p_contract,p_installment);
end$$;
create or replace function endzone_private.endzone_release_contract(p_contract uuid) returns bigint
language plpgsql security definer set search_path='' as $$
declare c endzone_private.endzone_contracts%rowtype;ath public.endzone_athletes%rowtype;f public.endzone_franchises%rowtype;r public.endzone_roster_players%rowtype;receipt endzone_private.endzone_release_payments%rowtype;
 payroll bigint;ai_payroll bigint;reserves bigint;restore_cash bigint;restore_cap bigint;amount bigint;next_wallet bigint;next_balance bigint;pay_id uuid:=gen_random_uuid();closed_time timestamptz;
begin
 select * into c from endzone_private.endzone_contracts where contract_id=p_contract;
 if not found then raise exception 'CONTRACT_REQUIRED';end if;
 select * into ath from public.endzone_athletes where user_id=c.athlete_user and slot=c.athlete_slot for update;
 if not found then raise exception 'ATHLETE_REQUIRED';end if;
 select * into c from endzone_private.endzone_contracts where contract_id=p_contract;
 if not found then raise exception 'CONTRACT_REQUIRED';end if;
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
 insert into endzone_private.endzone_release_payments(contract_id,payment_id,amount_cents,wallet_after_cents,franchise_after_cents,payer_user) values(p_contract,pay_id,amount,next_wallet,next_balance,c.coach_user);
 insert into public.endzone_financial_ledger(user_id,entry_id,kind,amount_cents,balance_after_cents) values(c.coach_user,pay_id,'severance',-amount,next_balance);
 return amount;
end$$;
-- Caller MUST prove both clubs are outside active match locks. No public or runtime grant.
create function endzone_private.endzone_execute_trade(p_trade uuid) returns boolean
language plpgsql security definer set search_path='' as $$
declare t endzone_private.endzone_trade_proposals%rowtype;c endzone_private.endzone_contracts%rowtype;src public.endzone_roster_players%rowtype;dst public.endzone_roster_players%rowtype;
 pos text;starters int;source_balance bigint;target_balance bigint;at_time timestamptz;
begin
 select * into t from endzone_private.endzone_trade_proposals where trade_id=p_trade;
 if not found then raise exception 'TRADE_REQUIRED';end if;
 select * into c from endzone_private.endzone_contracts where contract_id=t.contract_id;
 perform 1 from public.endzone_athletes where user_id=c.athlete_user and slot=c.athlete_slot for update;
 if not found then raise exception 'ATHLETE_REQUIRED';end if;
 if exists(select 1 from endzone_private.endzone_trade_executions where trade_id=p_trade) then return false;end if;
 select * into t from endzone_private.endzone_trade_proposals where trade_id=p_trade for update;
 select * into c from endzone_private.endzone_contracts where contract_id=t.contract_id;
 if t.status<>'ready' or not t.target_accepted or not t.athlete_accepted or not endzone_private.endzone_trade_current(t,c) then raise exception 'TRADE_NOT_READY';end if;
 -- This shared validator locks both franchises in stable order and checks both budgets.
 perform endzone_private.endzone_check_trade_budget(t.contract_id,t.target_user,t.fee_cents);
 select * into c from endzone_private.endzone_contracts where contract_id=t.contract_id for update;
 select position into pos from public.endzone_athletes where user_id=c.athlete_user and slot=c.athlete_slot;
 starters:=case pos when 'QB' then 1 when 'RB' then 1 when 'FB' then 0 when 'WR' then 3 when 'TE' then 1 when 'OL' then 5 when 'DL' then 4 when 'LB' then 3 when 'CB' then 2 when 'S' then 2 when 'K' then 1 when 'P' then 1 end;
 select * into src from public.endzone_roster_players where user_id=t.source_user and slot=t.source_slot for update;
 if not found or src.position<>pos or src.salary_cents<>c.salary_cents then raise exception 'ROSTER_CONFLICT';end if;
 select p.* into dst from public.endzone_roster_players p where p.user_id=t.target_user and p.position=pos
 and not exists(select 1 from endzone_private.endzone_contracts x where x.coach_user=p.user_id and x.roster_slot=p.slot and x.closed_at is null)
 and (c.role='rotation' or (c.role='starter' and p.depth<=starters) or (c.role='backup' and p.depth>starters))
 order by case when c.role='starter' then p.depth else -p.depth end,p.slot limit 1 for update;
 if not found then raise exception 'NO_ROSTER_SLOT';end if;
 select balance_cents+t.fee_cents into source_balance from public.endzone_franchises where user_id=t.source_user;
 select balance_cents-t.fee_cents into target_balance from public.endzone_franchises where user_id=t.target_user;
 at_time:=clock_timestamp();
 update public.endzone_franchises set balance_cents=source_balance,roster_revision=roster_revision+1 where user_id=t.source_user;
 update public.endzone_franchises set balance_cents=target_balance,roster_revision=roster_revision+1 where user_id=t.target_user;
 insert into endzone_private.endzone_trade_executions(trade_id,contract_id,source_user,target_user,source_slot,target_slot,source_ai_salary_cents,target_ai_salary_cents,fee_cents,reserve_cents,source_balance_after_cents,target_balance_after_cents,previous_team_since,executed_at)
 values(p_trade,c.contract_id,t.source_user,t.target_user,src.slot,dst.slot,c.original_ai_salary_cents,dst.salary_cents,t.fee_cents,c.reserved_cents,source_balance,target_balance,c.team_since,at_time);
 update public.endzone_roster_players set salary_cents=c.original_ai_salary_cents where user_id=t.source_user and slot=src.slot;
 update public.endzone_roster_players set salary_cents=c.salary_cents where user_id=t.target_user and slot=dst.slot;
 update endzone_private.endzone_contracts set coach_user=t.target_user,roster_slot=dst.slot,original_ai_salary_cents=dst.salary_cents,team_since=at_time where contract_id=c.contract_id;
 -- Prior coach's pending extension cannot be accepted by a new coach.
 update endzone_private.endzone_extension_offers set status='closed',resolved_at=at_time where contract_id=c.contract_id and status='pending';
 insert into public.endzone_financial_ledger(user_id,entry_id,kind,amount_cents,balance_after_cents)
 values(t.source_user,p_trade,'trade_income',t.fee_cents,source_balance),(t.target_user,p_trade,'trade_expense',-t.fee_cents,target_balance);
 update endzone_private.endzone_trade_proposals set status='executed',resolved_at=at_time where trade_id=p_trade;
 return true;
end$$;
revoke all on function endzone_private.endzone_execute_trade(uuid) from public,anon,authenticated;
do $$begin if exists(select 1 from pg_roles where rolname='service_role') then
 execute 'revoke all on function endzone_private.endzone_execute_trade(uuid) from service_role';
 execute 'revoke all on endzone_private.endzone_trade_executions from service_role';
 end if;end$$;
commit;
