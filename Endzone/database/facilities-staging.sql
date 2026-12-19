-- P13 franchise facilities (Step 39). After staff-staging. Every franchise starts with four
-- level-1 facilities (medical centre, gym, training grounds, scouting department), levels
-- 1–20. A coach upgrades one level at a time from the franchise operating budget; the cost
-- mirrors shared/facilities.ts (base × 1.25^(level−1), whole dollars). Same budget rule as
-- staff: cash must also cover athlete contract reserves and AI payroll. Exact-request
-- replay, stale-level rejection, no upgrades while a match roster is locked, immutable
-- receipts and a signed ledger entry. From Step 40 the medical centre and gym (with staff
-- levels) are frozen into new match snapshots and applied by the match engine. From Step 41
-- the training grounds boost contracted athletes' training XP and staff earn XP from their
-- work. From Step 42 the stadium pays ticket income for home league games, the locker room
-- adds match discipline and the youth academy raises AI rookie ratings. From Step 43 the
-- scouting department lowers AI free agents' asking prices for that coach.
begin;
create table endzone_private.endzone_facilities(
 user_id uuid not null references public.endzone_franchises(user_id) on delete cascade,
 facility text not null check(facility in('medical-center','gym','training-grounds','scouting-department','stadium','locker-room','youth-academy')),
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
 add constraint endzone_financial_ledger_signed_amount check((kind in ('opening_balance','trade_income','sponsorship_income','ticket_income') and amount_cents>=0) or (kind in ('signing_bonus','salary','severance','trade_expense','staff_contract','facility_upgrade') and amount_cents<=0));

create function endzone_private.endzone_facility_upgrade_cost(p_facility text,p_from int) returns bigint
language sql immutable set search_path='' as $$
 select (round(case p_facility when 'medical-center' then 60000000 when 'gym' then 50000000 when 'training-grounds' then 45000000 when 'scouting-department' then 40000000 when 'stadium' then 80000000 when 'locker-room' then 35000000 when 'youth-academy' then 50000000 end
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
  from (select f,o,endzone_private.endzone_facility_level(u,f) l from unnest(array['medical-center','gym','training-grounds','scouting-department','stadium','locker-room','youth-academy']) with ordinality x(f,o)) t);
end$$;
create function endzone_private.endzone_upgrade_facility(p_request uuid,p_facility text,p_from int) returns int
language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid();f public.endzone_franchises%rowtype;prior endzone_private.endzone_facility_upgrades%rowtype;cur int;cost bigint;reserves bigint;restore_cash bigint;ai_payroll bigint;
begin
 if u is null or coalesce(auth.jwt()->>'is_anonymous','false')='true' then raise exception 'COACH_REQUIRED';end if;
 if p_request is null or p_facility is null or p_facility not in('medical-center','gym','training-grounds','scouting-department','stadium','locker-room','youth-academy') or p_from is null or p_from not between 1 and 20 then raise exception 'INVALID_FACILITY';end if;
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
-- Step 40: freeze each team's medical/trainer staff level and medical centre/gym level into
-- new match snapshots. Highest active (not expired, not dismissed) staff member per role.
create function endzone_private.endzone_snapshot_morale(j jsonb) returns jsonb
language sql stable security definer set search_path='' as $$select j$$;
revoke all on function endzone_private.endzone_snapshot_morale(jsonb) from public,anon,authenticated;
create function endzone_private.endzone_match_support(p_user uuid) returns jsonb
language sql stable security definer set search_path='' as $$
 select jsonb_build_object(
  'medicalLevel',coalesce((select max(least(20,1+floor(sqrt(xp/50.0))::int)) from endzone_private.endzone_staff where user_id=p_user and role='medical' and dismissed_at is null and expires_at>clock_timestamp()),1),
  'trainerLevel',coalesce((select max(least(20,1+floor(sqrt(xp/50.0))::int)) from endzone_private.endzone_staff where user_id=p_user and role='physical-trainer' and dismissed_at is null and expires_at>clock_timestamp()),1),
  'medicalCenter',endzone_private.endzone_facility_level(p_user,'medical-center'),
  'gym',endzone_private.endzone_facility_level(p_user,'gym'),
  'lockerRoom',endzone_private.endzone_facility_level(p_user,'locker-room'))
$$;
create or replace function endzone_private.endzone_capture_match_rosters(p_match uuid,p_home uuid,p_away uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare old endzone_private.endzone_match_rosters%rowtype;j jsonb;n int;
begin
 if p_match is null or p_home is null or p_away is null or p_home=p_away then raise exception 'INVALID_MATCH';end if;
 -- Trusted caller authenticates both coaches and their match acceptance before invoking.
 perform user_id from public.endzone_franchises where user_id in(p_home,p_away) order by user_id for update;
 get diagnostics n=row_count;
 if n<>2 then raise exception 'FRANCHISE_REQUIRED';end if;
 select * into old from endzone_private.endzone_match_rosters where match_id=p_match;
 if found then
  if old.home_user<>p_home or old.away_user<>p_away then raise exception 'MATCH_CONFLICT';end if;
  return old.snapshot||jsonb_build_object('status',old.status);
 end if;
 if exists(select 1 from endzone_private.endzone_career_settlements where match_id=p_match) then raise exception 'MATCH_CLOSED';end if;
 if exists(select 1 from endzone_private.endzone_match_roster_locks where franchise_user in(p_home,p_away)) then raise exception 'ROSTER_LOCKED';end if;
 -- One statement snapshot for both rosters, including their current health/attributes.
 select jsonb_build_object('matchId',p_match,'homeUser',p_home,'awayUser',p_away,
 'sponsors',jsonb_build_object(
 'home',(select brand from endzone_private.endzone_sponsor_contracts where user_id=p_home and subject_slot=0 and starts_at<=now() and ends_at>now() order by starts_at desc,contract_id limit 1),
 'away',(select brand from endzone_private.endzone_sponsor_contracts where user_id=p_away and subject_slot=0 and starts_at<=now() and ends_at>now() order by starts_at desc,contract_id limit 1)),
 -- Staff and facility levels frozen with the rosters (Step 40): changes affect the next match only.
 'support',jsonb_build_object('home',endzone_private.endzone_match_support(p_home),'away',endzone_private.endzone_match_support(p_away)),
 'leadership',jsonb_build_object('home',(select jsonb_build_object('attributes',c.attributes,'skills',c.skills) from public.endzone_coaches c where c.user_id=p_home),'away',(select jsonb_build_object('attributes',c.attributes,'skills',c.skills) from public.endzone_coaches c where c.user_id=p_away)),
 'home',endzone_private.endzone_capture_roster_team(p_match,p_home,'home'),
 'away',endzone_private.endzone_capture_roster_team(p_match,p_away,'away')) into j;
 if jsonb_array_length(j->'home') not between 22 and 53 or jsonb_array_length(j->'away') not between 22 and 53 then raise exception 'INVALID_ROSTER';end if;
 -- Morale hook (Step 44): identity here, morale-staging.sql adds each player's persistent morale.
 j:=endzone_private.endzone_snapshot_morale(j);
 insert into endzone_private.endzone_match_rosters(match_id,home_user,away_user,snapshot) values(p_match,p_home,p_away,j);
 insert into endzone_private.endzone_match_roster_locks(franchise_user,match_id) values(p_home,p_match),(p_away,p_match);
 return j||jsonb_build_object('status','locked');
end$$;
revoke all on function endzone_private.endzone_match_support(uuid),endzone_private.endzone_capture_match_rosters(uuid,uuid,uuid) from public,anon,authenticated;
-- Step 41: training grounds and staff progression.
-- Contracted athletes earn their team's training-grounds bonus on training XP (mirrors
-- shared/facilities.ts trainingXpWithGrounds) and give the team's active physical trainer one
-- unit of work. Free agents train at base XP.
create or replace function endzone_private.endzone_training_reward(p_user uuid,p_slot int,p_base int) returns int
language plpgsql security definer set search_path='' as $$
declare team uuid;lvl int;
begin
 select coach_user into team from endzone_private.endzone_contracts where athlete_user=p_user and athlete_slot=p_slot and closed_at is null;
 if team is null then return p_base;end if;
 lvl:=endzone_private.endzone_facility_level(team,'training-grounds');
 perform endzone_private.endzone_staff_work(team,'physical-trainer',1);
 return round(p_base*(1+round(0.2*(1-power(0.88::numeric,lvl-1)),4)))::int;
end$$;
-- Staff XP from role work (mirrors shared/staff.ts advanceStaff): units × 25 × (0.75 + potential/200).
create function endzone_private.endzone_staff_work(p_user uuid,p_role text,p_units int) returns void
language sql security definer set search_path='' as $$
 update endzone_private.endzone_staff set xp=least(18050,xp+round(p_units*25*(0.75+potential/200.0))::int),last_activity=last_activity+1
 where user_id=p_user and role=p_role and dismissed_at is null and expires_at>clock_timestamp()
$$;
-- Each settled career match is one unit of work for both teams' medical staff (once per match).
create function endzone_private.endzone_staff_after_settle() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if new.status='settled' and old.status is distinct from 'settled' then
  perform endzone_private.endzone_staff_work(new.home_user,'medical',1);
  perform endzone_private.endzone_staff_work(new.away_user,'medical',1);
 end if;
 return null;
end$$;
create trigger endzone_staff_after_settle after update of status on endzone_private.endzone_match_rosters for each row execute function endzone_private.endzone_staff_after_settle();
-- Step 42. Stadium: each settled home LEAGUE game (not challenges, so it cannot be farmed;
-- not medical no-contests) pays the home team $150k + up to $450k by stadium level, once per
-- match (ledger entry ID = match ID). Mirrors shared/facilities.ts ticketIncomeCents.
create function endzone_private.endzone_ticket_income_cents(p_level int) returns bigint
language sql immutable set search_path='' as $$
 select 15000000+(round(45000000*(1-power(0.88::numeric,p_level-1))/100)*100)::bigint
$$;
create function endzone_private.endzone_ticket_income_after_settle() returns trigger
language plpgsql security definer set search_path='' as $$
declare amount bigint;
begin
 if new.status<>'settled' or old.status is not distinct from 'settled' then return null;end if;
 if not exists(select 1 from endzone_private.endzone_season_fixtures where match_id=new.match_id) then return null;end if;
 if not exists(select 1 from endzone_private.endzone_registered_match_receipts where match_id=new.match_id and coalesce((final_match->>'medicalNoContest')::boolean,false)=false) then return null;end if;
 amount:=endzone_private.endzone_ticket_income_cents(endzone_private.endzone_facility_level(new.home_user,'stadium'));
 perform 1 from public.endzone_franchises where user_id=new.home_user for update;
 insert into public.endzone_financial_ledger(user_id,entry_id,kind,amount_cents,balance_after_cents)
 select new.home_user,new.match_id,'ticket_income',amount,balance_cents+amount from public.endzone_franchises where user_id=new.home_user
 on conflict do nothing;
 if found then update public.endzone_franchises set balance_cents=balance_cents+amount where user_id=new.home_user;end if;
 return null;
end$$;
create trigger endzone_ticket_income_after_settle after update of status on endzone_private.endzone_match_rosters for each row execute function endzone_private.endzone_ticket_income_after_settle();
-- Youth academy: rookies replacing retired AI players gain up to +7 rating (round(8 × share)).
create or replace function endzone_private.endzone_rookie_rating_bonus(p_user uuid) returns int
language sql stable security definer set search_path='' as $$
 select round(8*(1-power(0.88::numeric,endzone_private.endzone_facility_level(p_user,'youth-academy')-1)))::int
$$;
-- Scouting department (Step 43, option C): AI free agents ask the calling coach up to 9% less
-- (round(10 × share)); mirrors shared/facilities.ts signingDiscountPct.
create or replace function endzone_private.endzone_scouting_discount_pct() returns int
language sql stable security definer set search_path='' as $$
 select case when auth.uid() is null or not exists(select 1 from public.endzone_franchises where user_id=auth.uid()) then 0
  else round(10*(1-power(0.88::numeric,endzone_private.endzone_facility_level(auth.uid(),'scouting-department')-1)))::int end
$$;
revoke all on function endzone_private.endzone_scouting_discount_pct() from public,anon,authenticated;
revoke all on function endzone_private.endzone_ticket_income_cents(int),endzone_private.endzone_ticket_income_after_settle(),endzone_private.endzone_rookie_rating_bonus(uuid) from public,anon,authenticated;
revoke all on function endzone_private.endzone_training_reward(uuid,int,int),endzone_private.endzone_staff_work(uuid,text,int),endzone_private.endzone_staff_after_settle() from public,anon,authenticated;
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
