-- P13 franchise facilities (Step 39). After staff-staging. Every franchise starts with four
-- level-1 facilities (medical centre, gym, training grounds, scouting department), levels
-- 1–20. A coach upgrades one level at a time from the franchise operating budget; the cost
-- mirrors shared/facilities.ts (base × 1.25^(level−1), whole dollars). Same budget rule as
-- staff: cash must also cover athlete contract reserves and AI payroll. Exact-request
-- replay, stale-level rejection, no upgrades while a match roster is locked, immutable
-- receipts and a signed ledger entry. Effects are computed in shared/facilities.ts and are
-- not yet applied to matches, training or scouting (a later step).
begin;
create table endzone_private.endzone_facilities(
 user_id uuid not null references public.endzone_franchises(user_id) on delete cascade,
 facility text not null check(facility in('medical-center','gym','training-grounds','scouting-department')),
 level int not null default 1 check(level between 1 and 20),
 updated_at timestamptz not null default clock_timestamp(),
 primary key(user_id,facility)
);
create table endzone_private.endzone_facility_upgrades(
 request_id uuid primary key,
 user_id uuid not null references public.endzone_franchises(user_id) on delete cascade,
 facility text not null,
 from_level int not null check(from_level between 1 and 19),
 cost_cents bigint not null check(cost_cents>0),
 created_at timestamptz not null default clock_timestamp(),
 unique(user_id,facility,from_level)
);
alter table endzone_private.endzone_facilities enable row level security;
alter table endzone_private.endzone_facility_upgrades enable row level security;
revoke all on endzone_private.endzone_facilities,endzone_private.endzone_facility_upgrades from public,anon,authenticated;
-- Keeps every existing kind (latest prior change: staff-staging).
alter table public.endzone_financial_ledger drop constraint endzone_financial_ledger_signed_amount,
 add constraint endzone_financial_ledger_signed_amount check((kind in ('opening_balance','trade_income','sponsorship_income') and amount_cents>=0) or (kind in ('signing_bonus','salary','severance','trade_expense','staff_contract','facility_upgrade') and amount_cents<=0));

create function endzone_private.endzone_facility_upgrade_cost(p_facility text,p_from int) returns bigint
language sql immutable set search_path='' as $$
 select (round(case p_facility when 'medical-center' then 60000000 when 'gym' then 50000000 when 'training-grounds' then 45000000 when 'scouting-department' then 40000000 end
  *power(1.25::numeric,p_from-1)/100)*100)::bigint
 where p_from between 1 and 19
$$;
-- Missing rows mean level 1 (existing franchises need no backfill).
create function endzone_private.endzone_facility_level(p_user uuid,p_facility text) returns int
language sql stable security definer set search_path='' as $$
 select coalesce((select level from endzone_private.endzone_facilities where user_id=p_user and facility=p_facility),1)
$$;
create function endzone_private.endzone_facilities_snapshot() returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare u uuid:=auth.uid();
begin
 if u is null or coalesce(auth.jwt()->>'is_anonymous','false')='true' or not exists(select 1 from public.endzone_coaches where user_id=u) then raise exception 'COACH_REQUIRED';end if;
 return (select jsonb_agg(jsonb_build_object('facility',f,'level',l,'nextCostCents',endzone_private.endzone_facility_upgrade_cost(f,l)) order by o)
  from (select f,o,endzone_private.endzone_facility_level(u,f) l from unnest(array['medical-center','gym','training-grounds','scouting-department']) with ordinality x(f,o)) t);
end$$;
create function endzone_private.endzone_upgrade_facility(p_request uuid,p_facility text,p_from int) returns int
language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid();f public.endzone_franchises%rowtype;prior endzone_private.endzone_facility_upgrades%rowtype;cur int;cost bigint;reserves bigint;restore_cash bigint;ai_payroll bigint;
begin
 if u is null or coalesce(auth.jwt()->>'is_anonymous','false')='true' then raise exception 'COACH_REQUIRED';end if;
 if p_request is null or p_facility is null or p_facility not in('medical-center','gym','training-grounds','scouting-department') or p_from is null or p_from not between 1 and 20 then raise exception 'INVALID_FACILITY';end if;
 select * into f from public.endzone_franchises where user_id=u for update;
 if not found then raise exception 'COACH_REQUIRED';end if;
 select * into prior from endzone_private.endzone_facility_upgrades where request_id=p_request;
 if found then
  if prior.user_id<>u or prior.facility<>p_facility or prior.from_level<>p_from then raise exception 'REQUEST_CONFLICT';end if;
  return prior.from_level+1;
 end if;
 cur:=endzone_private.endzone_facility_level(u,p_facility);
 if cur>=20 then raise exception 'FACILITY_MAX_LEVEL';end if;
 -- The client states the level it saw; a second tab cannot pay for two upgrades by mistake.
 if cur<>p_from then raise exception 'STALE_FACILITY_LEVEL';end if;
 if exists(select 1 from endzone_private.endzone_match_roster_locks where franchise_user=u) then raise exception 'ROSTER_LOCKED';end if;
 cost:=endzone_private.endzone_facility_upgrade_cost(p_facility,cur);
 select coalesce(sum(reserved_cents),0),coalesce(sum(original_ai_salary_cents),0) into reserves,restore_cash from endzone_private.endzone_contracts where coach_user=u and closed_at is null;
 select coalesce(sum(p.salary_cents),0) into ai_payroll from public.endzone_roster_players p where p.user_id=u and not exists(select 1 from endzone_private.endzone_contracts c where c.coach_user=u and c.roster_slot=p.slot and c.closed_at is null);
 if f.balance_cents<cost+reserves+restore_cash+ai_payroll then raise exception 'INSUFFICIENT_OPERATING_BUDGET';end if;
 insert into endzone_private.endzone_facilities(user_id,facility,level) values(u,p_facility,cur+1)
 on conflict(user_id,facility) do update set level=excluded.level,updated_at=clock_timestamp();
 insert into endzone_private.endzone_facility_upgrades(request_id,user_id,facility,from_level,cost_cents) values(p_request,u,p_facility,cur,cost);
 update public.endzone_franchises set balance_cents=balance_cents-cost where user_id=u;
 insert into public.endzone_financial_ledger(user_id,entry_id,kind,amount_cents,balance_after_cents) values(u,p_request,'facility_upgrade',-cost,f.balance_cents-cost);
 return cur+1;
end$$;
create function public.endzone_facilities_snapshot() returns jsonb language sql security invoker set search_path='' as $$select endzone_private.endzone_facilities_snapshot()$$;
create function public.endzone_upgrade_facility(p_request uuid,p_facility text,p_from int) returns int language sql security invoker set search_path='' as $$select endzone_private.endzone_upgrade_facility(p_request,p_facility,p_from)$$;
revoke all on function endzone_private.endzone_facility_upgrade_cost(text,int),endzone_private.endzone_facility_level(uuid,text),endzone_private.endzone_facilities_snapshot(),endzone_private.endzone_upgrade_facility(uuid,text,int),
 public.endzone_facilities_snapshot(),public.endzone_upgrade_facility(uuid,text,int) from public,anon,authenticated;
grant execute on function endzone_private.endzone_facilities_snapshot(),endzone_private.endzone_upgrade_facility(uuid,text,int),public.endzone_facilities_snapshot(),public.endzone_upgrade_facility(uuid,text,int) to authenticated;
do $$begin if exists(select 1 from pg_roles where rolname='service_role') then
 execute 'revoke all on endzone_private.endzone_facilities,endzone_private.endzone_facility_upgrades from service_role';
 execute 'revoke all on function endzone_private.endzone_facility_level(uuid,text),endzone_private.endzone_upgrade_facility(uuid,text,int),public.endzone_upgrade_facility(uuid,text,int) from service_role';
end if;end$$;
commit;
