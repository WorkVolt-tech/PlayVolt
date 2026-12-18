-- Stage after league-calendar-staging. One successful season rollover = one
-- franchise career year. All salaries and all expirations commit together.
begin;
create table endzone_private.endzone_league_rollovers(
 season_id uuid primary key references endzone_private.endzone_league_seasons(season_id) on delete restrict,
 result jsonb not null check(jsonb_typeof(result)='object'),rolled_at timestamptz not null default clock_timestamp()
);
create table endzone_private.endzone_franchise_season_years(
 season_id uuid not null references endzone_private.endzone_league_rollovers(season_id) on delete restrict,
 coach_user uuid not null references public.endzone_franchises(user_id) on delete restrict,
 career_year int not null check(career_year>0),closing_match_id uuid not null references endzone_private.endzone_season_fixtures(match_id),
 primary key(season_id,coach_user),unique(coach_user,career_year)
);
alter table endzone_private.endzone_league_rollovers enable row level security;
alter table endzone_private.endzone_franchise_season_years enable row level security;
revoke all on endzone_private.endzone_league_rollovers,endzone_private.endzone_franchise_season_years from public,anon,authenticated;

-- No new league for a team with unpaid/unfinished previous season. The existing
-- trusted scheduler serializes calendar creation and rollover via the same lock.
create function endzone_private.endzone_guard_previous_rollover() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if exists(select 1 from endzone_private.endzone_season_fixtures f
 where f.season_id<>new.season_id and (f.home_user in(new.home_user,new.away_user) or f.away_user in(new.home_user,new.away_user))
 and not exists(select 1 from endzone_private.endzone_league_rollovers r where r.season_id=f.season_id)) then raise exception 'PREVIOUS_ROLLOVER_REQUIRED';end if;
 return new;
end$$;
create trigger endzone_guard_previous_rollover before insert on endzone_private.endzone_season_fixtures for each row execute function endzone_private.endzone_guard_previous_rollover();

-- End-of-season roster freeze starts as soon as a franchise's final fixture is
-- settled, even if other franchises are still playing. Normal health and wallet
-- updates are unaffected. Existing roster-changing commands bump the revision.
create function endzone_private.endzone_guard_pending_rollover_roster() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if new.roster_revision is distinct from old.roster_revision and exists(
 select 1 from endzone_private.endzone_season_fixtures f
 join endzone_private.endzone_match_rosters m on m.match_id=f.match_id and m.status='settled'
 join endzone_private.endzone_registered_match_receipts p on p.match_id=f.match_id
 where old.user_id in(f.home_user,f.away_user)
 and not exists(select 1 from endzone_private.endzone_season_fixtures later where later.season_id=f.season_id and later.round_no>f.round_no and old.user_id in(later.home_user,later.away_user))
 and not exists(select 1 from endzone_private.endzone_league_rollovers r where r.season_id=f.season_id)
 ) then raise exception 'SEASON_ROLLOVER_PENDING';end if;
 return new;
end$$;
create trigger endzone_guard_pending_rollover_roster before update of roster_revision on public.endzone_franchises for each row execute function endzone_private.endzone_guard_pending_rollover_roster();

-- Until a resolution rule exists every medical no-contest blocks rollover;
-- league-replays-staging.sql replaces this with the replay/void rule.
create function endzone_private.endzone_season_no_contest_unresolved(p_season uuid) returns boolean
language sql stable security definer set search_path='' as $$
 select exists(select 1 from endzone_private.endzone_season_fixtures f join endzone_private.endzone_registered_match_receipts m using(match_id)
 where f.season_id=p_season and m.final_match->'medicalNoContest'='true'::jsonb)
$$;

create function endzone_private.endzone_rollover_league_season(p_season uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare s endzone_private.endzone_league_seasons%rowtype; prior jsonb;teams uuid[];u uuid;closing uuid;c endzone_private.endzone_contracts%rowtype;
 installment_no int;human_total bigint:=0;ai_total bigint:=0;human_count int:=0;expired_count int:=0;year_no int;summary jsonb;
begin
 if p_season is null then raise exception 'SEASON_REQUIRED';end if;
 perform pg_catalog.pg_advisory_xact_lock(199027191,1);
 select * into s from endzone_private.endzone_league_seasons where season_id=p_season for update;
 if not found then raise exception 'SEASON_REQUIRED';end if;
 select r.result into prior from endzone_private.endzone_league_rollovers r where r.season_id=p_season;
 if found then return prior;end if;
 -- A no-contest has no official outcome until it is replayed or voided.
 if endzone_private.endzone_season_no_contest_unresolved(p_season) then raise exception 'SEASON_NO_CONTEST_UNRESOLVED';end if;
 perform endzone_private.endzone_complete_league_calendar(p_season);
 select array_agg(q.team order by q.team) into teams from(
 select home_user team from endzone_private.endzone_season_fixtures where season_id=p_season
 union select away_user from endzone_private.endzone_season_fixtures where season_id=p_season
 ) q;
 if cardinality(teams)<2 then raise exception 'INVALID_SEASON_TEAMS';end if;
 -- Athlete-first then franchise locks, matching signing/release order.
 perform a.user_id from public.endzone_athletes a where exists(select 1 from endzone_private.endzone_contracts x where x.athlete_user=a.user_id and x.athlete_slot=a.slot and x.coach_user=any(teams) and x.closed_at is null) order by a.user_id,a.slot for update;
 perform f.user_id from public.endzone_franchises f where f.user_id=any(teams) order by f.user_id for update;
 -- Validate every closing roster before transferring any funds.
 foreach u in array teams loop
  select f.match_id into strict closing from endzone_private.endzone_season_fixtures f where f.season_id=p_season and u in(f.home_user,f.away_user) order by f.round_no desc limit 1;
  perform endzone_private.endzone_calendar_payroll_gate(u,p_season,closing);
 end loop;
 -- Pay guaranteed human salary before AI cash-reserve checks, but do not expire
 -- anyone until all payroll has succeeded. Existing receipt retries are safe.
 foreach u in array teams loop
  select f.match_id into strict closing from endzone_private.endzone_season_fixtures f where f.season_id=p_season and u in(f.home_user,f.away_user) order by f.round_no desc limit 1;
  for c in select x.* from endzone_private.endzone_contracts x where x.coach_user=u and x.closed_at is null order by x.athlete_user,x.athlete_slot loop
   select r.installment into installment_no from endzone_private.endzone_contract_season_receipts r where r.contract_id=c.contract_id and r.season_id=p_season;
   if not found then installment_no:=c.paid_seasons+1;end if;
   human_total:=human_total+endzone_private.endzone_complete_contract_season(c.contract_id,installment_no,p_season,closing);
   human_count:=human_count+1;
  end loop;
  ai_total:=ai_total+endzone_private.endzone_complete_ai_payroll(u,p_season,closing);
 end loop;
 -- Transaction-local rollover marker releases the roster freeze for expiry only
 -- after all payments succeed. Any later failure rolls this marker back too.
 insert into endzone_private.endzone_league_rollovers(season_id,result) values(p_season,'{}');
 foreach u in array teams loop
  select f.match_id into strict closing from endzone_private.endzone_season_fixtures f where f.season_id=p_season and u in(f.home_user,f.away_user) order by f.round_no desc limit 1;
  select coalesce(max(y.career_year),0)+1 into year_no from endzone_private.endzone_franchise_season_years y where y.coach_user=u;
  insert into endzone_private.endzone_franchise_season_years(season_id,coach_user,career_year,closing_match_id) values(p_season,u,year_no,closing);
 end loop;
 for c in select x.* from endzone_private.endzone_contracts x where x.coach_user=any(teams) and x.closed_at is null and x.paid_seasons=x.seasons order by x.athlete_user,x.athlete_slot loop
  if endzone_private.endzone_expire_contract(c.contract_id) then expired_count:=expired_count+1;end if;
 end loop;
 summary:=jsonb_build_object('seasonId',p_season,'yearsAdvanced',1,'teams',cardinality(teams),'humanContractsPaid',human_count,'humanSalaryCents',human_total,'aiSalaryCents',ai_total,'contractsExpired',expired_count);
 update endzone_private.endzone_league_rollovers r set result=summary where r.season_id=p_season;
 return summary;
end$$;
revoke all on function endzone_private.endzone_guard_previous_rollover(),endzone_private.endzone_guard_pending_rollover_roster(),endzone_private.endzone_rollover_league_season(uuid),endzone_private.endzone_season_no_contest_unresolved(uuid) from public,anon,authenticated;
do $$begin if exists(select 1 from pg_roles where rolname='service_role') then
 execute 'revoke all on endzone_private.endzone_league_rollovers,endzone_private.endzone_franchise_season_years from service_role';
 execute 'revoke all on function endzone_private.endzone_guard_previous_rollover(),endzone_private.endzone_guard_pending_rollover_roster(),endzone_private.endzone_rollover_league_season(uuid),endzone_private.endzone_season_no_contest_unresolved(uuid) from service_role';
end if;end$$;
commit;
