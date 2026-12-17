-- Trusted calendar foundation. No public/service-role scheduling or payout grant.
-- Apply after finance history and all contract/AI payroll migrations.
begin;
create table endzone_private.endzone_league_seasons(
 season_id uuid primary key, name text not null check(char_length(name) between 1 and 80),
 created_at timestamptz not null default clock_timestamp(), completed_at timestamptz
);
create table endzone_private.endzone_season_fixtures(
 match_id uuid primary key,season_id uuid not null references endzone_private.endzone_league_seasons(season_id) on delete restrict,
 round_no int not null check(round_no between 1 and 64),not_before timestamptz not null,
 home_user uuid not null references public.endzone_franchises(user_id) on delete restrict,
 away_user uuid not null references public.endzone_franchises(user_id) on delete restrict,
 home_revision bigint,away_revision bigint,
 check(home_user<>away_user),check((home_revision is null)=(away_revision is null))
);
create index endzone_season_fixtures_season_idx on endzone_private.endzone_season_fixtures(season_id,round_no);
alter table endzone_private.endzone_league_seasons enable row level security;
alter table endzone_private.endzone_season_fixtures enable row level security;
revoke all on endzone_private.endzone_league_seasons,endzone_private.endzone_season_fixtures from public,anon,authenticated;

-- Trusted scheduler supplies the full immutable list up front. IDs are reserved
-- before roster capture; a historical exhibition cannot be retroactively counted.
create function endzone_private.endzone_create_league_season(p_season uuid,p_name text,p_fixtures jsonb) returns uuid
language plpgsql security definer set search_path='' as $$
declare n int;expected int;created timestamptz;
begin
 if p_season is null or p_name is null or char_length(trim(p_name)) not between 1 and 80 or jsonb_typeof(p_fixtures) is distinct from 'array' then raise exception 'INVALID_SEASON';end if;
 if jsonb_array_length(p_fixtures) not between 1 and 256 then raise exception 'INVALID_FIXTURES';end if;
 -- Serialize creation with other calendars and the regular roster capture paths.
 perform pg_catalog.pg_advisory_xact_lock(199027191,1);
 select count(distinct t.team) into expected from (
 select (x->>'homeUser')::uuid team from jsonb_array_elements(p_fixtures) x
 union select (x->>'awayUser')::uuid from jsonb_array_elements(p_fixtures) x
 ) t;
 perform f.user_id from public.endzone_franchises f where f.user_id in(
 select (x->>'homeUser')::uuid from jsonb_array_elements(p_fixtures) x union select (x->>'awayUser')::uuid from jsonb_array_elements(p_fixtures) x
 ) order by f.user_id for update;
 get diagnostics n=row_count;
 if n<>expected or n<2 then raise exception 'FRANCHISE_REQUIRED';end if;
 if exists(select 1 from endzone_private.endzone_league_seasons where season_id=p_season) then raise exception 'SEASON_EXISTS';end if;
 if exists(select 1 from endzone_private.endzone_season_fixtures f join endzone_private.endzone_league_seasons s using(season_id)
 where s.completed_at is null and (f.home_user in(select (x->>'homeUser')::uuid from jsonb_array_elements(p_fixtures) x union select (x->>'awayUser')::uuid from jsonb_array_elements(p_fixtures) x)
 or f.away_user in(select (x->>'homeUser')::uuid from jsonb_array_elements(p_fixtures) x union select (x->>'awayUser')::uuid from jsonb_array_elements(p_fixtures) x))) then raise exception 'TEAM_SEASON_ACTIVE';end if;
 if exists(select 1 from jsonb_array_elements(p_fixtures) x where exists(select 1 from endzone_private.endzone_match_rosters r where r.match_id=(x->>'matchId')::uuid) or exists(select 1 from endzone_private.endzone_career_settlements r where r.match_id=(x->>'matchId')::uuid)) then raise exception 'MATCH_ALREADY_USED';end if;
 insert into endzone_private.endzone_league_seasons(season_id,name) values(p_season,trim(p_name)) returning created_at into created;
 insert into endzone_private.endzone_season_fixtures(match_id,season_id,round_no,not_before,home_user,away_user)
 select (x->>'matchId')::uuid,p_season,(x->>'round')::int,(x->>'notBefore')::timestamptz,(x->>'homeUser')::uuid,(x->>'awayUser')::uuid from jsonb_array_elements(p_fixtures) x;
 if exists(select 1 from (
 select round_no,home_user team,not_before from endzone_private.endzone_season_fixtures where season_id=p_season
 union all select round_no,away_user,not_before from endzone_private.endzone_season_fixtures where season_id=p_season
 ) q group by round_no,team having count(*)>1) then raise exception 'TEAM_ROUND_CONFLICT';end if;
 if exists(select 1 from endzone_private.endzone_season_fixtures a join endzone_private.endzone_season_fixtures b on a.season_id=b.season_id and a.round_no<b.round_no
 where a.season_id=p_season and a.not_before>b.not_before and (a.home_user in(b.home_user,b.away_user) or a.away_user in(b.home_user,b.away_user))) then raise exception 'ROUND_DATE_CONFLICT';end if;
 return p_season;
end$$;

-- Calendar-bound roster capture cannot substitute another opponent, start ahead
-- of the calendar, or skip an unplayed earlier fixture for either participant.
create function endzone_private.endzone_guard_scheduled_capture() returns trigger
language plpgsql security definer set search_path='' as $$
declare q endzone_private.endzone_season_fixtures%rowtype;s endzone_private.endzone_league_seasons%rowtype;
begin
 select * into q from endzone_private.endzone_season_fixtures where match_id=new.match_id for update;
 if not found then return new;end if; -- ordinary friendlies remain playable
 select * into s from endzone_private.endzone_league_seasons where season_id=q.season_id;
 if s.completed_at is not null or new.home_user<>q.home_user or new.away_user<>q.away_user then raise exception 'FIXTURE_MISMATCH';end if;
 if new.captured_at<greatest(s.created_at,q.not_before) then raise exception 'FIXTURE_NOT_OPEN';end if;
 if exists(select 1 from endzone_private.endzone_season_fixtures f where f.season_id=q.season_id and f.round_no<q.round_no
 and (f.home_user in(q.home_user,q.away_user) or f.away_user in(q.home_user,q.away_user))
 and not exists(select 1 from endzone_private.endzone_match_rosters r join endzone_private.endzone_registered_match_receipts p using(match_id) where r.match_id=f.match_id and r.status='settled')) then raise exception 'EARLIER_FIXTURE_REQUIRED';end if;
 update endzone_private.endzone_season_fixtures set home_revision=(select roster_revision from public.endzone_franchises where user_id=q.home_user),away_revision=(select roster_revision from public.endzone_franchises where user_id=q.away_user) where match_id=q.match_id;
 return new;
end$$;
create trigger endzone_guard_scheduled_capture before insert on endzone_private.endzone_match_rosters for each row execute function endzone_private.endzone_guard_scheduled_capture();

-- All scheduled fixtures must have authoritative registered settlement, frozen
-- matching teams, and matching franchise results. No score is accepted from caller.
create function endzone_private.endzone_complete_league_calendar(p_season uuid) returns boolean
language plpgsql security definer set search_path='' as $$
declare s endzone_private.endzone_league_seasons%rowtype;
begin
 select * into s from endzone_private.endzone_league_seasons where season_id=p_season for update;
 if not found then raise exception 'SEASON_REQUIRED';end if;
 if s.completed_at is not null then return false;end if;
 if not exists(select 1 from endzone_private.endzone_season_fixtures where season_id=p_season) or exists(
 select 1 from endzone_private.endzone_season_fixtures f
 left join endzone_private.endzone_match_rosters r using(match_id)
 left join endzone_private.endzone_registered_match_receipts p using(match_id)
 left join endzone_private.endzone_career_settlements c using(match_id)
 where f.season_id=p_season and (r.match_id is null or r.status<>'settled' or r.home_user<>f.home_user or r.away_user<>f.away_user or r.captured_at<greatest(s.created_at,f.not_before) or f.home_revision is null
 or p.match_id is null or c.match_id is null or c.home_user<>f.home_user or c.away_user<>f.away_user or p.final_match is distinct from c.final_match)
 ) then raise exception 'SEASON_FIXTURES_INCOMPLETE';end if;
 update endzone_private.endzone_league_seasons set completed_at=clock_timestamp() where season_id=p_season;
 return true;
end$$;

-- Per-franchise last scheduled match is authoritative (not whichever friendly is
-- most recent). Calendar proof is enforced even if a private legacy payroll helper
-- is accidentally invoked directly. Roster edits after the closing fixture block
-- new payouts; the next rollover slice will coordinate payroll before roster changes.
create function endzone_private.endzone_calendar_payroll_gate(p_coach uuid,p_season uuid,p_match uuid) returns void
language plpgsql security definer set search_path='' as $$
declare q endzone_private.endzone_season_fixtures%rowtype;rev bigint;
begin
 if not exists(select 1 from endzone_private.endzone_league_seasons where season_id=p_season and completed_at is not null) then raise exception 'CALENDAR_COMPLETION_REQUIRED';end if;
 select * into q from endzone_private.endzone_season_fixtures where season_id=p_season and p_coach in(home_user,away_user) order by round_no desc limit 1;
 if not found or q.match_id<>p_match then raise exception 'CALENDAR_CLOSING_MATCH_REQUIRED';end if;
 select roster_revision into rev from public.endzone_franchises where user_id=p_coach for update;
 if rev is distinct from (case when q.home_user=p_coach then q.home_revision else q.away_revision end) or exists(select 1 from endzone_private.endzone_match_roster_locks where franchise_user=p_coach) then raise exception 'CALENDAR_ROSTER_CHANGED';end if;
end$$;
create function endzone_private.endzone_guard_ai_calendar_payment() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 perform endzone_private.endzone_calendar_payroll_gate(new.coach_user,new.season_id,new.closing_match_id);
 return new;
end$$;
create trigger endzone_guard_ai_calendar_payment before insert on endzone_private.endzone_ai_payroll_seasons for each row execute function endzone_private.endzone_guard_ai_calendar_payment();
create function endzone_private.endzone_guard_contract_calendar_payment() returns trigger
language plpgsql security definer set search_path='' as $$
declare coach uuid;
begin
 select coach_user into coach from endzone_private.endzone_contracts where contract_id=new.contract_id;
 perform endzone_private.endzone_calendar_payroll_gate(coach,new.season_id,new.closing_match_id);
 if not exists(select 1 from endzone_private.endzone_match_rosters r cross join lateral jsonb_array_elements((r.snapshot->'home')||(r.snapshot->'away')) p where r.match_id=new.closing_match_id and p->>'contractId'=new.contract_id::text and p->>'rosterUser'=coach::text) then raise exception 'CONTRACT_NOT_IN_CLOSING_ROSTER';end if;
 return new;
end$$;
create trigger endzone_guard_contract_calendar_payment before insert on endzone_private.endzone_contract_season_receipts for each row execute function endzone_private.endzone_guard_contract_calendar_payment();
revoke all on function endzone_private.endzone_create_league_season(uuid,text,jsonb),endzone_private.endzone_guard_scheduled_capture(),endzone_private.endzone_complete_league_calendar(uuid),endzone_private.endzone_calendar_payroll_gate(uuid,uuid,uuid),endzone_private.endzone_guard_ai_calendar_payment(),endzone_private.endzone_guard_contract_calendar_payment() from public,anon,authenticated;
do $$begin if exists(select 1 from pg_roles where rolname='service_role') then
 execute 'revoke all on endzone_private.endzone_league_seasons,endzone_private.endzone_season_fixtures from service_role';
 execute 'revoke all on function endzone_private.endzone_create_league_season(uuid,text,jsonb),endzone_private.endzone_guard_scheduled_capture(),endzone_private.endzone_complete_league_calendar(uuid),endzone_private.endzone_calendar_payroll_gate(uuid,uuid,uuid),endzone_private.endzone_guard_ai_calendar_payment(),endzone_private.endzone_guard_contract_calendar_payment() from service_role';
end if;end$$;
commit;
