-- Stage after AI personal economy, contract season and registered match settlement.
-- Private helper for future verified season calendar ONLY. A settled match alone is not season completion.
begin;
create table endzone_private.endzone_ai_payroll_seasons(
 coach_user uuid not null references public.endzone_franchises(user_id) on delete cascade,
 season_id uuid not null,closing_match_id uuid not null references endzone_private.endzone_registered_match_receipts(match_id),
 total_cents bigint not null check(total_cents>=0),paid_at timestamptz not null default clock_timestamp(),
 primary key(coach_user,season_id),unique(coach_user,closing_match_id)
);
create table endzone_private.endzone_ai_salary_payments(
 payment_id uuid primary key default gen_random_uuid(),
 coach_user uuid not null,season_id uuid not null,identity_id uuid not null,roster_slot int not null check(roster_slot between 1 and 53),
 amount_cents bigint not null check(amount_cents>=0),wallet_after_cents bigint not null check(wallet_after_cents between 0 and 9007199254740991),
 franchise_after_cents bigint not null check(franchise_after_cents>=0),paid_at timestamptz not null default clock_timestamp(),
 foreign key(coach_user,season_id) references endzone_private.endzone_ai_payroll_seasons(coach_user,season_id) on delete cascade,
 unique(coach_user,season_id,identity_id),unique(coach_user,season_id,roster_slot)
);
alter table endzone_private.endzone_ai_payroll_seasons enable row level security;
alter table endzone_private.endzone_ai_salary_payments enable row level security;
revoke all on endzone_private.endzone_ai_payroll_seasons,endzone_private.endzone_ai_salary_payments from public,anon,authenticated;
create function endzone_private.endzone_complete_ai_payroll(p_coach uuid,p_season uuid,p_closing_match uuid) returns bigint
language plpgsql security definer set search_path='' as $$
declare f public.endzone_franchises%rowtype;prior endzone_private.endzone_ai_payroll_seasons%rowtype;
 m endzone_private.endzone_match_rosters%rowtype;r public.endzone_roster_players%rowtype;a endzone_private.endzone_ai_sponsor_profiles%rowtype;
 total bigint;reserves bigint;restore_cash bigint;remaining bigint;next_wallet bigint;pay_id uuid;
begin
 if p_coach is null or p_season is null or p_closing_match is null then raise exception 'INVALID_SEASON_RECEIPT';end if;
 select * into f from public.endzone_franchises where user_id=p_coach for update;
 if not found then raise exception 'TEAM_REQUIRED';end if;
 select * into prior from endzone_private.endzone_ai_payroll_seasons where coach_user=p_coach and season_id=p_season;
 if found then
  if prior.closing_match_id<>p_closing_match then raise exception 'SEASON_RECEIPT_CONFLICT';end if;
  return prior.total_cents;
 end if;
 if exists(select 1 from endzone_private.endzone_ai_payroll_seasons where coach_user=p_coach and closing_match_id=p_closing_match) then raise exception 'SEASON_ALREADY_USED';end if;
 if exists(select 1 from endzone_private.endzone_match_roster_locks where franchise_user=p_coach) then raise exception 'ROSTER_LOCKED';end if;
 select * into m from endzone_private.endzone_match_rosters where match_id=p_closing_match and status='settled' and p_coach in(home_user,away_user);
 if not found or not exists(select 1 from endzone_private.endzone_registered_match_receipts where match_id=p_closing_match) or not exists(select 1 from endzone_private.endzone_career_settlements where match_id=p_closing_match and p_coach in(home_user,away_user)) then raise exception 'CLOSING_MATCH_REQUIRED';end if;
 -- Calendar authority must call at rollover before roster changes. No client grant.
 select coalesce(sum(p.salary_cents),0) into total from public.endzone_roster_players p
 where p.user_id=p_coach and not exists(select 1 from endzone_private.endzone_contracts c where c.coach_user=p.user_id and c.roster_slot=p.slot and c.closed_at is null);
 select coalesce(sum(reserved_cents),0),coalesce(sum(original_ai_salary_cents),0) into reserves,restore_cash from endzone_private.endzone_contracts where coach_user=p_coach and closed_at is null;
 -- Keep existing next-season AI payroll reserve and human obligations intact.
 if f.balance_cents<total+reserves+restore_cash+total then raise exception 'INSUFFICIENT_RESERVED_CASH';end if;
 insert into endzone_private.endzone_ai_payroll_seasons(coach_user,season_id,closing_match_id,total_cents) values(p_coach,p_season,p_closing_match,total);
 remaining:=f.balance_cents;
 for r in select p.* from public.endzone_roster_players p where p.user_id=p_coach and not exists(select 1 from endzone_private.endzone_contracts c where c.coach_user=p.user_id and c.roster_slot=p.slot and c.closed_at is null) order by p.slot for update loop
  insert into endzone_private.endzone_ai_sponsor_profiles(coach_user,roster_slot) values(p_coach,r.slot) on conflict do nothing;
  select * into a from endzone_private.endzone_ai_sponsor_profiles where coach_user=p_coach and roster_slot=r.slot for update;
  if a.wallet_cents>9007199254740991-r.salary_cents then raise exception 'WALLET_LIMIT';end if;
  next_wallet:=a.wallet_cents+r.salary_cents;remaining:=remaining-r.salary_cents;pay_id:=gen_random_uuid();
  update endzone_private.endzone_ai_sponsor_profiles set wallet_cents=next_wallet where identity_id=a.identity_id;
  insert into endzone_private.endzone_ai_salary_payments(payment_id,coach_user,season_id,identity_id,roster_slot,amount_cents,wallet_after_cents,franchise_after_cents)
  values(pay_id,p_coach,p_season,a.identity_id,r.slot,r.salary_cents,next_wallet,remaining);
  insert into public.endzone_financial_ledger(user_id,entry_id,kind,amount_cents,balance_after_cents) values(p_coach,pay_id,'salary',-r.salary_cents,remaining);
 end loop;
 if remaining<>f.balance_cents-total then raise exception 'PAYROLL_TOTAL_MISMATCH';end if;
 update public.endzone_franchises set balance_cents=remaining where user_id=p_coach;
 return total;
end$$;
revoke all on function endzone_private.endzone_complete_ai_payroll(uuid,uuid,uuid) from public,anon,authenticated;
do $$begin if exists(select 1 from pg_roles where rolname='service_role') then
 execute 'revoke all on function endzone_private.endzone_complete_ai_payroll(uuid,uuid,uuid) from service_role';
 execute 'revoke all on endzone_private.endzone_ai_payroll_seasons,endzone_private.endzone_ai_salary_payments from service_role';
end if;end$$;
commit;
