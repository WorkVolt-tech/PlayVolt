-- P13 staging (Step 39: first run in CI; after league-runner-staging). Prepay the entire
-- fixed term so staff cannot consume athlete reserves later.
begin;
create table endzone_private.endzone_staff (
 staff_id uuid primary key,
 user_id uuid not null references public.endzone_franchises(user_id) on delete restrict,
 role text not null check(role in ('medical','physical-trainer')),
 xp int not null default 0 check(xp between 0 and 18050),
 potential int not null default 70 check(potential between 1 and 100),
 salary_cents bigint not null check(salary_cents>0),
 hire_cost_cents bigint not null check(hire_cost_cents>=0),
 contract_weeks int not null check(contract_weeks between 1 and 52),
 hired_at timestamptz not null default clock_timestamp(),
 expires_at timestamptz not null,
 dismissed_at timestamptz,
 last_activity bigint not null default 0 check(last_activity>=0),
 check(expires_at>hired_at)
);
create index endzone_staff_owner on endzone_private.endzone_staff(user_id,role,expires_at);
alter table endzone_private.endzone_staff enable row level security;
revoke all on endzone_private.endzone_staff from public,anon,authenticated,service_role;
-- Runs after sponsorship-staging (last earlier ledger change): keep every existing kind.
alter table public.endzone_financial_ledger drop constraint endzone_financial_ledger_signed_amount,
 add constraint endzone_financial_ledger_signed_amount check((kind in ('opening_balance','trade_income','sponsorship_income') and amount_cents>=0) or (kind in ('signing_bonus','salary','severance','trade_expense','staff_contract') and amount_cents<=0));
create function endzone_private.endzone_staff_snapshot() returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare u uuid:=auth.uid(); result jsonb;
begin
 if u is null or coalesce(auth.jwt()->>'is_anonymous','false')='true' or not exists(select 1 from public.endzone_coaches where user_id=u) then raise exception 'COACH_REQUIRED';end if;
 select coalesce(jsonb_agg(jsonb_build_object('id',staff_id,'role',role,'level',least(20,1+floor(sqrt(xp/50.0))::int),'xp',xp,'potential',potential,'salaryCents',salary_cents,'contractWeeks',contract_weeks,'expiresAt',expires_at,'active',expires_at>now()) order by role,expires_at desc),'[]'::jsonb) into result
 from (select distinct on(role) * from endzone_private.endzone_staff where user_id=u and dismissed_at is null order by role,(expires_at>now()) desc,expires_at desc) current_staff;
 return result;
end$$;
create function endzone_private.endzone_hire_staff(p_request uuid,p_role text,p_weeks int) returns uuid
language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid();f public.endzone_franchises%rowtype;old endzone_private.endzone_staff%rowtype;
 salary bigint;fee bigint;cost bigint;reserves bigint;ai_payroll bigint;restore_cash bigint;t timestamptz;
begin
 if u is null or coalesce(auth.jwt()->>'is_anonymous','false')='true' then raise exception 'COACH_REQUIRED';end if;
 if p_request is null or p_role is null or p_role not in ('medical','physical-trainer') or p_weeks is null or p_weeks not between 1 and 52 then raise exception 'INVALID_STAFF_OFFER';end if;
 select * into f from public.endzone_franchises where user_id=u for update;
 if not found then raise exception 'COACH_REQUIRED';end if;
 select * into old from endzone_private.endzone_staff where staff_id=p_request;
 if found then
  if old.user_id<>u or old.role<>p_role or old.contract_weeks<>p_weeks then raise exception 'REQUEST_CONFLICT';end if;
  return p_request;
 end if;
 if exists(select 1 from endzone_private.endzone_staff where user_id=u and role=p_role and dismissed_at is null and expires_at>clock_timestamp()) then raise exception 'STAFF_SLOT_OCCUPIED';end if;
 if exists(select 1 from endzone_private.endzone_match_roster_locks where franchise_user=u) then raise exception 'ROSTER_LOCKED';end if;
 salary:=case p_role when 'medical' then 12000000 else 9000000 end;
 fee:=case p_role when 'medical' then 25000000 else 18000000 end;
 cost:=fee+salary*p_weeks;
 select coalesce(sum(reserved_cents),0),coalesce(sum(original_ai_salary_cents),0) into reserves,restore_cash from endzone_private.endzone_contracts where coach_user=u and closed_at is null;
 select coalesce(sum(p.salary_cents),0) into ai_payroll from public.endzone_roster_players p where p.user_id=u and not exists(select 1 from endzone_private.endzone_contracts c where c.coach_user=u and c.roster_slot=p.slot and c.closed_at is null);
 if f.balance_cents<cost+reserves+restore_cash+ai_payroll then raise exception 'INSUFFICIENT_OPERATING_BUDGET';end if;
 t:=clock_timestamp();
 insert into endzone_private.endzone_staff(staff_id,user_id,role,salary_cents,hire_cost_cents,contract_weeks,hired_at,expires_at) values(p_request,u,p_role,salary,fee,p_weeks,t,t+make_interval(days=>p_weeks*7));
 update public.endzone_franchises set balance_cents=balance_cents-cost where user_id=u;
 insert into public.endzone_financial_ledger(user_id,entry_id,kind,amount_cents,balance_after_cents) values(u,p_request,'staff_contract',-cost,f.balance_cents-cost);
 return p_request;
end$$;
create function public.endzone_staff_snapshot() returns jsonb language sql security invoker set search_path='' as $$select endzone_private.endzone_staff_snapshot()$$;
create function public.endzone_hire_staff(p_request uuid,p_role text,p_weeks int) returns uuid language sql security invoker set search_path='' as $$select endzone_private.endzone_hire_staff(p_request,p_role,p_weeks)$$;
revoke all on function endzone_private.endzone_staff_snapshot(),endzone_private.endzone_hire_staff(uuid,text,int),public.endzone_staff_snapshot(),public.endzone_hire_staff(uuid,text,int) from public,anon,authenticated,service_role;
grant execute on function endzone_private.endzone_staff_snapshot(),endzone_private.endzone_hire_staff(uuid,text,int),public.endzone_staff_snapshot(),public.endzone_hire_staff(uuid,text,int) to authenticated;

-- Immutable receipts preserve original hire parameters and prevent repeat charges.
create table endzone_private.endzone_staff_actions(
 request_id uuid primary key,
 staff_id uuid not null references endzone_private.endzone_staff(staff_id) on delete restrict,
 user_id uuid not null references public.endzone_franchises(user_id) on delete restrict,
 action text not null check(action in ('renew','dismiss')),
 weeks int not null,
 cost_cents bigint not null check(cost_cents>=0),
 expires_after timestamptz not null,
 created_at timestamptz not null default clock_timestamp(),
 check((action='renew' and weeks between 1 and 52) or (action='dismiss' and weeks=0 and cost_cents=0))
);
alter table endzone_private.endzone_staff_actions enable row level security;
revoke all on endzone_private.endzone_staff_actions from public,anon,authenticated,service_role;
create function endzone_private.endzone_manage_staff(p_request uuid,p_staff uuid,p_action text,p_weeks int) returns uuid
language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); f public.endzone_franchises%rowtype; s endzone_private.endzone_staff%rowtype; prior endzone_private.endzone_staff_actions%rowtype;
 cost bigint:=0;reserves bigint;restore_cash bigint;ai_payroll bigint;t timestamptz;until_at timestamptz;
begin
 if u is null or coalesce(auth.jwt()->>'is_anonymous','false')='true' then raise exception 'COACH_REQUIRED';end if;
 if p_request is null or p_staff is null or p_action is null or p_weeks is null or not ((p_action='renew' and p_weeks between 1 and 52) or (p_action='dismiss' and p_weeks=0)) then raise exception 'INVALID_STAFF_ACTION';end if;
 select * into f from public.endzone_franchises where user_id=u for update;
 if not found then raise exception 'COACH_REQUIRED';end if;
 select * into prior from endzone_private.endzone_staff_actions where request_id=p_request;
 if found then
  if prior.user_id<>u or prior.staff_id<>p_staff or prior.action<>p_action or prior.weeks<>p_weeks then raise exception 'REQUEST_CONFLICT';end if;
  return p_request;
 end if;
 if exists(select 1 from endzone_private.endzone_staff where staff_id=p_request) then raise exception 'REQUEST_CONFLICT';end if;
 select * into s from endzone_private.endzone_staff where staff_id=p_staff and user_id=u for update;
 if not found then raise exception 'STAFF_REQUIRED';end if;
 if s.dismissed_at is not null then raise exception 'STAFF_DISMISSED';end if;
 if exists(select 1 from endzone_private.endzone_match_roster_locks where franchise_user=u) then raise exception 'ROSTER_LOCKED';end if;
 t:=clock_timestamp();until_at:=s.expires_at;
 if p_action='renew' then
  if exists(select 1 from endzone_private.endzone_staff where user_id=u and role=s.role and staff_id<>p_staff and dismissed_at is null and expires_at>t) then raise exception 'STAFF_SLOT_OCCUPIED';end if;
  until_at:=greatest(t,s.expires_at)+make_interval(days=>p_weeks*7);
  if until_at>t+make_interval(days=>364) then raise exception 'STAFF_TERM_LIMIT';end if;
  cost:=s.salary_cents*p_weeks;
  select coalesce(sum(reserved_cents),0),coalesce(sum(original_ai_salary_cents),0) into reserves,restore_cash from endzone_private.endzone_contracts where coach_user=u and closed_at is null;
  select coalesce(sum(p.salary_cents),0) into ai_payroll from public.endzone_roster_players p where p.user_id=u and not exists(select 1 from endzone_private.endzone_contracts c where c.coach_user=u and c.roster_slot=p.slot and c.closed_at is null);
  if f.balance_cents<cost+reserves+restore_cash+ai_payroll then raise exception 'INSUFFICIENT_OPERATING_BUDGET';end if;
  update endzone_private.endzone_staff set expires_at=until_at where staff_id=p_staff;
  update public.endzone_franchises set balance_cents=balance_cents-cost where user_id=u;
  insert into public.endzone_financial_ledger(user_id,entry_id,kind,amount_cents,balance_after_cents) values(u,p_request,'staff_contract',-cost,f.balance_cents-cost);
 else
  -- Guaranteed prepaid compensation: dismissal never refunds wages or grants cash.
  update endzone_private.endzone_staff set dismissed_at=t where staff_id=p_staff;
 end if;
 insert into endzone_private.endzone_staff_actions(request_id,staff_id,user_id,action,weeks,cost_cents,expires_after) values(p_request,p_staff,u,p_action,p_weeks,cost,until_at);
 return p_request;
end$$;
create function public.endzone_manage_staff(p_request uuid,p_staff uuid,p_action text,p_weeks int) returns uuid language sql security invoker set search_path='' as $$select endzone_private.endzone_manage_staff(p_request,p_staff,p_action,p_weeks)$$;
revoke all on function endzone_private.endzone_manage_staff(uuid,uuid,text,int),public.endzone_manage_staff(uuid,uuid,text,int) from public,anon,authenticated,service_role;
grant execute on function endzone_private.endzone_manage_staff(uuid,uuid,text,int),public.endzone_manage_staff(uuid,uuid,text,int) to authenticated;
commit;
