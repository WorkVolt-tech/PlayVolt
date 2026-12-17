-- P07/P09 registered career roster capture, private only. No public match start.
begin;
create table endzone_private.endzone_match_rosters(
 match_id uuid primary key,
 home_user uuid not null references public.endzone_franchises(user_id) on delete restrict,
 away_user uuid not null references public.endzone_franchises(user_id) on delete restrict,
 snapshot jsonb not null check(jsonb_typeof(snapshot)='object'),
 status text not null default 'locked' check(status in ('locked','settled','aborted')),
 captured_at timestamptz not null default clock_timestamp(),
 closed_at timestamptz,
 check(home_user<>away_user),
 check((status='locked')=(closed_at is null))
);
create table endzone_private.endzone_match_roster_locks(
 franchise_user uuid primary key references public.endzone_franchises(user_id) on delete restrict,
 match_id uuid not null references endzone_private.endzone_match_rosters(match_id) on delete restrict
);
alter table endzone_private.endzone_match_rosters enable row level security;
alter table endzone_private.endzone_match_roster_locks enable row level security;
revoke all on endzone_private.endzone_match_rosters,endzone_private.endzone_match_roster_locks from public,anon,authenticated;
-- Match-learned behavior is private, distinct from allocated attributes.
create table endzone_private.endzone_athlete_behavior(
 user_id uuid not null,slot int not null,progress jsonb not null,
 primary key(user_id,slot),
 foreign key(user_id,slot) references public.endzone_athletes(user_id,slot) on delete cascade,
 check(jsonb_typeof(progress)='object')
);
alter table endzone_private.endzone_athlete_behavior enable row level security;
revoke all on endzone_private.endzone_athlete_behavior from public,anon,authenticated;
-- Coach-specific relationships survive roster moves and are private.
create table endzone_private.endzone_coach_relationships(
 athlete_user uuid not null,athlete_slot int not null,coach_user uuid not null references public.endzone_coaches(user_id) on delete cascade,
 relationship jsonb not null check(jsonb_typeof(relationship)='object'),
 primary key(athlete_user,athlete_slot,coach_user),
 foreign key(athlete_user,athlete_slot) references public.endzone_athletes(user_id,slot) on delete cascade
);
alter table endzone_private.endzone_coach_relationships enable row level security;
revoke all on endzone_private.endzone_coach_relationships from public,anon,authenticated;
-- Snapshot identifies actual athletes using opaque match-local IDs; private bindings are
-- never sent to spectator/guest clients. Store health and progression revisions for future settlement.
create function endzone_private.endzone_capture_roster_team(p_match uuid,p_user uuid,p_side text) returns jsonb
language sql stable set search_path='' as $$
 select coalesce(jsonb_agg(jsonb_build_object(
 'id',p_match::text||':'||p_side||':'||p.slot,'rosterUser',p.user_id,'slot',p.slot,
 'position',p.position,'depth',p.depth,'rating',case when c.contract_id is null then p.rating else null end,
 'contractId',c.contract_id,'athleteUser',c.athlete_user,'athleteSlot',c.athlete_slot,
 'attributes',a.attributes,'skills',a.skills,'level',a.level,'specialization',a.specialization,'specializationRank',a.specialization_rank,'trait',a.trait,'progressionRevision',a.progression_revision,
 'health',coalesce(a.health,p.health),'healthRevision',coalesce(a.health_revision,p.health_revision),
 'behaviorProgress',coalesce(bp.progress,'{"disciplineBonus":0,"composureBonus":0,"professionalism":50,"matches":0}'::jsonb),
 'relationship',coalesce(cr.relationship,'{"trust":60,"respect":60,"matches":0}'::jsonb)
 ) order by p.slot),'[]'::jsonb)
 from public.endzone_roster_players p
 left join endzone_private.endzone_contracts c on c.coach_user=p.user_id and c.roster_slot=p.slot and c.closed_at is null
 left join public.endzone_athletes a on a.user_id=c.athlete_user and a.slot=c.athlete_slot
 left join endzone_private.endzone_athlete_behavior bp on bp.user_id=a.user_id and bp.slot=a.slot
 left join endzone_private.endzone_coach_relationships cr on cr.athlete_user=a.user_id and cr.athlete_slot=a.slot and cr.coach_user=p.user_id
 where p.user_id=p_user
$$;
revoke all on function endzone_private.endzone_capture_roster_team(uuid,uuid,text) from public,anon,authenticated;
create function endzone_private.endzone_capture_match_rosters(p_match uuid,p_home uuid,p_away uuid) returns jsonb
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
 'leadership',jsonb_build_object('home',(select jsonb_build_object('attributes',c.attributes,'skills',c.skills) from public.endzone_coaches c where c.user_id=p_home),'away',(select jsonb_build_object('attributes',c.attributes,'skills',c.skills) from public.endzone_coaches c where c.user_id=p_away)),
 'home',endzone_private.endzone_capture_roster_team(p_match,p_home,'home'),
 'away',endzone_private.endzone_capture_roster_team(p_match,p_away,'away')) into j;
 if jsonb_array_length(j->'home') not between 22 and 53 or jsonb_array_length(j->'away') not between 22 and 53 then raise exception 'INVALID_ROSTER';end if;
 insert into endzone_private.endzone_match_rosters(match_id,home_user,away_user,snapshot) values(p_match,p_home,p_away,j);
 insert into endzone_private.endzone_match_roster_locks(franchise_user,match_id) values(p_home,p_match),(p_away,p_match);
 return j||jsonb_build_object('status','locked');
end$$;
revoke all on function endzone_private.endzone_capture_match_rosters(uuid,uuid,uuid) from public,anon,authenticated;
-- Existing roster mutations serialize on franchise rows. Guard the revision and roster
-- identity/payroll fields, as well as contract membership, inside the same transaction.
create function endzone_private.endzone_guard_match_roster_revision() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if new.roster_revision is distinct from old.roster_revision and exists(select 1 from endzone_private.endzone_match_roster_locks where franchise_user=old.user_id) then raise exception 'ROSTER_LOCKED';end if;
 return new;
end$$;
revoke all on function endzone_private.endzone_guard_match_roster_revision() from public,anon,authenticated;
create trigger endzone_guard_match_roster_revision before update of roster_revision on public.endzone_franchises for each row execute function endzone_private.endzone_guard_match_roster_revision();
create function endzone_private.endzone_guard_match_roster_row() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if tg_op<>'INSERT' then
  if exists(select 1 from endzone_private.endzone_match_roster_locks where franchise_user=old.user_id) then raise exception 'ROSTER_LOCKED';end if;
 end if;
 if tg_op<>'DELETE' then
  if exists(select 1 from endzone_private.endzone_match_roster_locks where franchise_user=new.user_id) then raise exception 'ROSTER_LOCKED';end if;
  return new;
 end if;
 return old;
end$$;
revoke all on function endzone_private.endzone_guard_match_roster_row() from public,anon,authenticated;
create trigger endzone_guard_match_roster_row before insert or delete or update of user_id,slot,position,depth,name,rating,salary_cents on public.endzone_roster_players for each row execute function endzone_private.endzone_guard_match_roster_row();
create function endzone_private.endzone_guard_match_contract() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if tg_op<>'INSERT' then
  if exists(select 1 from endzone_private.endzone_match_roster_locks where franchise_user=old.coach_user) then raise exception 'ROSTER_LOCKED';end if;
 end if;
 if tg_op<>'DELETE' then
  if exists(select 1 from endzone_private.endzone_match_roster_locks where franchise_user=new.coach_user) then raise exception 'ROSTER_LOCKED';end if;
  return new;
 end if;
 return old;
end$$;
revoke all on function endzone_private.endzone_guard_match_contract() from public,anon,authenticated;
create trigger endzone_guard_match_contract before insert or delete or update of coach_user,roster_slot,closed_at,athlete_user,athlete_slot on endzone_private.endzone_contracts for each row execute function endzone_private.endzone_guard_match_contract();
-- Private lifecycle gate. Caller must verify no durable play occurred before abort,
-- or ALL rewards/health have been persisted before settled unlock. The latter is not
-- implemented yet; do not grant this routine to any runtime until it is integrated.
create function endzone_private.endzone_close_match_rosters(p_match uuid,p_abort boolean) returns boolean
language plpgsql security definer set search_path='' as $$
declare r endzone_private.endzone_match_rosters%rowtype;m endzone_private.endzone_career_settlements%rowtype;n int;
begin
 if p_abort is null then raise exception 'INVALID_MATCH_CLOSE';end if;
 select * into r from endzone_private.endzone_match_rosters where match_id=p_match;
 if not found then raise exception 'MATCH_REQUIRED';end if;
 perform user_id from public.endzone_franchises where user_id in(r.home_user,r.away_user) order by user_id for update;
 select * into r from endzone_private.endzone_match_rosters where match_id=p_match for update;
 if r.status<>'locked' then
  if r.status<>(case when p_abort then 'aborted' else 'settled' end) then raise exception 'MATCH_CLOSE_CONFLICT';end if;
  return false;
 end if;
 select * into m from endzone_private.endzone_career_settlements where match_id=p_match;
 if p_abort and found then raise exception 'MATCH_ALREADY_SETTLED';end if;
 if not p_abort and (not found or m.home_user<>r.home_user or m.away_user<>r.away_user) then raise exception 'SETTLEMENT_REQUIRED';end if;
 delete from endzone_private.endzone_match_roster_locks where match_id=p_match;
 get diagnostics n=row_count;
 if n<>2 then raise exception 'ROSTER_LOCK_CONFLICT';end if;
 update endzone_private.endzone_match_rosters set status=case when p_abort then 'aborted' else 'settled' end,closed_at=clock_timestamp() where match_id=p_match;
 return true;
end$$;
revoke all on function endzone_private.endzone_close_match_rosters(uuid,boolean) from public,anon,authenticated;
do $$begin if exists(select 1 from pg_roles where rolname='service_role') then
 execute 'revoke all on function endzone_private.endzone_capture_match_rosters(uuid,uuid,uuid) from service_role';
 execute 'revoke all on function endzone_private.endzone_capture_roster_team(uuid,uuid,text) from service_role';
 execute 'revoke all on function endzone_private.endzone_close_match_rosters(uuid,boolean) from service_role';
 execute 'revoke all on endzone_private.endzone_match_rosters,endzone_private.endzone_match_roster_locks from service_role';
 end if;end$$;

-- Own contracted athlete match discovery. Return no opponent or roster bindings.
create or replace function public.endzone_athlete_discipline_matches(p_slot int)
returns jsonb language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(jsonb_build_object('matchId',q.match_id,'status',q.status,'capturedAt',q.captured_at) order by q.captured_at desc),'[]'::jsonb)
 from (
  select m.match_id,m.status,m.captured_at
  from endzone_private.endzone_match_rosters m
  where auth.uid() is not null and p_slot between 1 and 3 and m.status in ('locked','settled')
   and exists(select 1 from jsonb_array_elements((m.snapshot->'home')||(m.snapshot->'away')) p
    where p->>'athleteUser'=auth.uid()::text and p->>'athleteSlot'=p_slot::text and p->>'contractId' is not null)
  order by m.captured_at desc,m.match_id limit 20
 ) q
$$;
revoke all on function public.endzone_athlete_discipline_matches(int) from public,anon,authenticated;
grant execute on function public.endzone_athlete_discipline_matches(int) to authenticated;

-- Read-only dashboards. Athlete sees their own character and coaching history;
-- coach sees only currently contracted members of their own franchise.
create function public.endzone_athlete_behavior_snapshot(p_slot int) returns jsonb
language sql stable security definer set search_path='' as $$
 select jsonb_build_object(
 'progress',coalesce(bp.progress,'{"disciplineBonus":0,"composureBonus":0,"professionalism":50,"matches":0}'::jsonb),
 'relationships',coalesce((select jsonb_agg(jsonb_build_object('coach',co.name,'team',f.name,'relationship',cr.relationship,'current',exists(select 1 from endzone_private.endzone_contracts c where c.athlete_user=a.user_id and c.athlete_slot=a.slot and c.coach_user=cr.coach_user and c.closed_at is null)) order by co.name,f.name) from endzone_private.endzone_coach_relationships cr join public.endzone_coaches co on co.user_id=cr.coach_user join public.endzone_franchises f on f.user_id=cr.coach_user where cr.athlete_user=a.user_id and cr.athlete_slot=a.slot),'[]'::jsonb))
 from public.endzone_athletes a left join endzone_private.endzone_athlete_behavior bp on bp.user_id=a.user_id and bp.slot=a.slot
 where a.user_id=auth.uid() and a.slot=p_slot
$$;
create function public.endzone_coach_behavior_snapshot() returns jsonb
language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(jsonb_build_object('slot',p.slot,'name',a.name,'position',p.position,'depth',p.depth,
 'progress',coalesce(bp.progress,'{"disciplineBonus":0,"composureBonus":0,"professionalism":50,"matches":0}'::jsonb),
 'relationship',coalesce(cr.relationship,'{"trust":60,"respect":60,"matches":0}'::jsonb)) order by p.position,p.depth,p.slot),'[]'::jsonb)
 from public.endzone_roster_players p join endzone_private.endzone_contracts c on c.coach_user=p.user_id and c.roster_slot=p.slot and c.closed_at is null
 join public.endzone_athletes a on a.user_id=c.athlete_user and a.slot=c.athlete_slot
 left join endzone_private.endzone_athlete_behavior bp on bp.user_id=a.user_id and bp.slot=a.slot
 left join endzone_private.endzone_coach_relationships cr on cr.athlete_user=a.user_id and cr.athlete_slot=a.slot and cr.coach_user=p.user_id
 where p.user_id=auth.uid()
$$;
revoke all on function public.endzone_athlete_behavior_snapshot(int),public.endzone_coach_behavior_snapshot() from public,anon,authenticated;
grant execute on function public.endzone_athlete_behavior_snapshot(int),public.endzone_coach_behavior_snapshot() to authenticated;
commit;
