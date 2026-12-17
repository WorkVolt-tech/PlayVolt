-- Stage after league-rollover-staging. A shared world year, not local league
-- membership, advances biological age. No automatic schedule or retirement grant.
begin;
create table endzone_private.endzone_world_years(
 year_no int primary key check(year_no>0),
 starts_at timestamptz not null,ends_at timestamptz not null,
 closed_at timestamptz,check(ends_at>starts_at),check(closed_at is null or closed_at>=ends_at)
);
alter table endzone_private.endzone_world_years enable row level security;
revoke all on endzone_private.endzone_world_years from public,anon,authenticated;
alter table endzone_private.endzone_league_seasons add column world_year int references endzone_private.endzone_world_years(year_no);
create function endzone_private.endzone_current_world_year() returns int
language sql stable security definer set search_path='' as $$
 select coalesce(max(year_no) filter(where closed_at is null),max(year_no)+1,1) from endzone_private.endzone_world_years
$$;
-- The first real date and duration are deliberately configurable. Only trusted
-- orchestration may open/close a year; no client, season or match can advance it.
create function endzone_private.endzone_open_world_year(p_year int,p_start timestamptz,p_end timestamptz) returns int
language plpgsql security definer set search_path='' as $$
declare prior endzone_private.endzone_world_years%rowtype;
begin
 if p_year is null or p_year<1 or p_start is null or p_end is null or p_end<=p_start then raise exception 'INVALID_WORLD_YEAR';end if;
 perform pg_catalog.pg_advisory_xact_lock(199027191,1);
 select * into prior from endzone_private.endzone_world_years where year_no=p_year;
 if found then
  if prior.starts_at is distinct from p_start or prior.ends_at is distinct from p_end then raise exception 'WORLD_YEAR_CONFLICT';end if;
  return p_year;
 end if;
 if exists(select 1 from endzone_private.endzone_world_years where closed_at is null) or p_year<>endzone_private.endzone_current_world_year() then raise exception 'WORLD_YEAR_SEQUENCE';end if;
 if exists(select 1 from endzone_private.endzone_world_years where ends_at>p_start) then raise exception 'WORLD_YEAR_OVERLAP';end if;
 insert into endzone_private.endzone_world_years(year_no,starts_at,ends_at) values(p_year,p_start,p_end);
 return p_year;
end$$;
create function endzone_private.endzone_bind_world_year_to_season() returns trigger
language plpgsql security definer set search_path='' as $$
declare y endzone_private.endzone_world_years%rowtype;
begin
 perform pg_catalog.pg_advisory_xact_lock(199027191,1);
 select * into y from endzone_private.endzone_world_years where closed_at is null;
 if not found or clock_timestamp()<y.starts_at or clock_timestamp()>=y.ends_at then raise exception 'WORLD_YEAR_NOT_OPEN';end if;
 if new.world_year is not null and new.world_year<>y.year_no then raise exception 'WORLD_YEAR_CONFLICT';end if;
 new.world_year:=y.year_no;
 return new;
end$$;
create trigger endzone_bind_world_year_to_season before insert on endzone_private.endzone_league_seasons for each row execute function endzone_private.endzone_bind_world_year_to_season();
create function endzone_private.endzone_guard_world_year_fixture() returns trigger
language plpgsql security definer set search_path='' as $$
declare y endzone_private.endzone_world_years%rowtype;
begin
 select w.* into y from endzone_private.endzone_world_years w join endzone_private.endzone_league_seasons s on s.world_year=w.year_no where s.season_id=new.season_id;
 if not found or y.closed_at is not null or new.not_before<y.starts_at or new.not_before>=y.ends_at then raise exception 'FIXTURE_OUTSIDE_WORLD_YEAR';end if;
 -- A franchise cannot accumulate multiple official annual seasons inside one world year.
 if exists(select 1 from endzone_private.endzone_season_fixtures f join endzone_private.endzone_league_seasons s using(season_id) where f.season_id<>new.season_id and s.world_year=y.year_no
 and (f.home_user in(new.home_user,new.away_user) or f.away_user in(new.home_user,new.away_user))) then raise exception 'TEAM_WORLD_YEAR_ALREADY_USED';end if;
 return new;
end$$;
create trigger endzone_guard_world_year_fixture before insert on endzone_private.endzone_season_fixtures for each row execute function endzone_private.endzone_guard_world_year_fixture();
create function endzone_private.endzone_close_world_year(p_year int) returns int
language plpgsql security definer set search_path='' as $$
declare y endzone_private.endzone_world_years%rowtype;
begin
 perform pg_catalog.pg_advisory_xact_lock(199027191,1);
 select * into y from endzone_private.endzone_world_years where year_no=p_year for update;
 if not found then raise exception 'WORLD_YEAR_REQUIRED';end if;
 if y.closed_at is not null then return endzone_private.endzone_current_world_year();end if;
 if clock_timestamp()<y.ends_at then raise exception 'WORLD_YEAR_IN_PROGRESS';end if;
 if not exists(select 1 from endzone_private.endzone_league_seasons where world_year=p_year) or exists(
 select 1 from endzone_private.endzone_league_seasons s where s.world_year=p_year and not exists(select 1 from endzone_private.endzone_league_rollovers r where r.season_id=s.season_id)
 ) then raise exception 'WORLD_YEAR_ROLLOVERS_REQUIRED';end if;
 update endzone_private.endzone_world_years set closed_at=clock_timestamp() where year_no=p_year;
 return endzone_private.endzone_current_world_year();
end$$;
-- Persist immutable debut age/year on human career and separately on AI identity.
-- Existing human careers retain the prior 22-year-old baseline. New AI rookies
-- vary 19–23 independently of name/complexion. Years played remain distinct from age.
alter table public.endzone_athletes add column debut_age int not null default 22 check(debut_age between 19 and 23),
 add column debut_world_year int not null default endzone_private.endzone_current_world_year() check(debut_world_year>0);
alter table endzone_private.endzone_ai_sponsor_profiles add column debut_age int not null default 22 check(debut_age between 19 and 23),
 add column debut_world_year int not null default endzone_private.endzone_current_world_year() check(debut_world_year>0);
create function endzone_private.endzone_initialize_ai_age() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 new.debut_age:=19+mod(abs(hashtext(new.identity_id::text)::bigint),5)::int;
 new.debut_world_year:=endzone_private.endzone_current_world_year();
 return new;
end$$;
create trigger endzone_initialize_ai_age before insert on endzone_private.endzone_ai_sponsor_profiles for each row execute function endzone_private.endzone_initialize_ai_age();
update endzone_private.endzone_ai_sponsor_profiles set debut_age=19+mod(abs(hashtext(identity_id::text)::bigint),5)::int;
create function endzone_private.endzone_ensure_ai_rookie_identity(p_user uuid,p_slot int) returns void
language sql security definer set search_path='' as $$
 insert into endzone_private.endzone_ai_sponsor_profiles(coach_user,roster_slot)
 select p.user_id,p.slot from public.endzone_roster_players p where p.user_id=p_user and p.slot=p_slot
 and not exists(select 1 from endzone_private.endzone_contracts c where c.coach_user=p.user_id and c.roster_slot=p.slot and c.closed_at is null)
 on conflict(coach_user,roster_slot) do nothing
$$;
-- Eager identity creation avoids age being reset on first match/paycheck.
create function endzone_private.endzone_seed_ai_rookie_age() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 perform endzone_private.endzone_ensure_ai_rookie_identity(new.user_id,new.slot);
 return new;
end$$;
create trigger endzone_seed_ai_rookie_age after insert or update of name,position,user_id,slot on public.endzone_roster_players for each row execute function endzone_private.endzone_seed_ai_rookie_age();
create function endzone_private.endzone_seed_restored_ai_rookie_age() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if tg_op='UPDATE' or tg_op='DELETE' then perform endzone_private.endzone_ensure_ai_rookie_identity(old.coach_user,old.roster_slot);end if;
 if tg_op='DELETE' then return old;end if;
 if new.closed_at is not null then perform endzone_private.endzone_ensure_ai_rookie_identity(new.coach_user,new.roster_slot);end if;
 return new;
end$$;
create trigger endzone_seed_restored_ai_rookie_age after update of closed_at,coach_user,roster_slot or delete on endzone_private.endzone_contracts for each row execute function endzone_private.endzone_seed_restored_ai_rookie_age();
insert into endzone_private.endzone_ai_sponsor_profiles(coach_user,roster_slot)
 select p.user_id,p.slot from public.endzone_roster_players p where not exists(select 1 from endzone_private.endzone_contracts c where c.coach_user=p.user_id and c.roster_slot=p.slot and c.closed_at is null)
 on conflict(coach_user,roster_slot) do nothing;
-- Owner read-only projection: biological years are world time, not paid seasons.
create function endzone_private.endzone_career_age_snapshot(p_slot int,p_ai boolean default false) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare u uuid:=endzone_private.recruitment_account(); yr int:=endzone_private.endzone_current_world_year();start_age int;start_year int;pos text; identity uuid;
begin
 if p_slot is null or p_ai is null or p_slot<1 or p_slot>(case when p_ai then 53 else 3 end) then raise exception 'INVALID_SLOT';end if;
 if p_ai then
  select a.debut_age,a.debut_world_year,p.position,a.identity_id into start_age,start_year,pos,identity
  from endzone_private.endzone_ai_sponsor_profiles a join public.endzone_roster_players p on p.user_id=a.coach_user and p.slot=a.roster_slot
  where a.coach_user=u and a.roster_slot=p_slot and not exists(select 1 from endzone_private.endzone_contracts c where c.coach_user=u and c.roster_slot=p_slot and c.closed_at is null);
  if not found then raise exception 'AI_REQUIRED';end if;
 else
  select a.debut_age,a.debut_world_year,a.position into start_age,start_year,pos from public.endzone_athletes a where a.user_id=u and a.slot=p_slot;
  if not found then raise exception 'ATHLETE_REQUIRED';end if;
 end if;
 return jsonb_build_object('age',start_age+yr-start_year,'debutAge',start_age,'debutYear',start_year,'worldYear',yr,'position',pos,'identityId',identity);
end$$;
revoke all on function endzone_private.endzone_current_world_year(),endzone_private.endzone_open_world_year(int,timestamptz,timestamptz),endzone_private.endzone_bind_world_year_to_season(),endzone_private.endzone_guard_world_year_fixture(),endzone_private.endzone_close_world_year(int),endzone_private.endzone_initialize_ai_age(),endzone_private.endzone_ensure_ai_rookie_identity(uuid,int),endzone_private.endzone_seed_ai_rookie_age(),endzone_private.endzone_seed_restored_ai_rookie_age(),endzone_private.endzone_career_age_snapshot(int,boolean) from public,anon,authenticated;
grant execute on function endzone_private.endzone_career_age_snapshot(int,boolean) to authenticated;
create function public.endzone_career_age_snapshot(p_slot int,p_ai boolean default false) returns jsonb
language sql stable security invoker set search_path='' as $$select endzone_private.endzone_career_age_snapshot(p_slot,p_ai)$$;
revoke all on function public.endzone_career_age_snapshot(int,boolean) from public,anon,authenticated;
grant execute on function public.endzone_career_age_snapshot(int,boolean) to authenticated;
do $$begin if exists(select 1 from pg_roles where rolname='service_role') then
 execute 'revoke all on endzone_private.endzone_world_years from service_role';
 execute 'revoke all on function endzone_private.endzone_current_world_year(),endzone_private.endzone_open_world_year(int,timestamptz,timestamptz),endzone_private.endzone_close_world_year(int),endzone_private.endzone_ensure_ai_rookie_identity(uuid,int) from service_role';
end if;end$$;
commit;
