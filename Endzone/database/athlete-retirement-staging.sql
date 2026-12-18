-- Stage after rookie-age. Irreversible, voluntary athlete retirement; no forced age cap.
begin;
create table endzone_private.endzone_athlete_retirements(
 user_id uuid not null,slot int not null,request_id uuid not null,
 retired_at timestamptz not null default clock_timestamp(),legacy jsonb not null,
 primary key(user_id,slot),unique(user_id,request_id),
 foreign key(user_id,slot) references public.endzone_athletes(user_id,slot) on delete cascade
);
alter table endzone_private.endzone_athlete_retirements enable row level security;
revoke all on endzone_private.endzone_athlete_retirements from public,anon,authenticated;
-- The eligibility projection is advisory; the mutation repeats it under locks.
create function endzone_private.endzone_retirement_reason(p_user uuid,p_slot int,p_age int) returns text
language plpgsql stable security definer set search_path='' as $$
begin
 if p_age<38 then return 'MINIMUM_AGE';end if;
 if exists(select 1 from endzone_private.endzone_contracts where athlete_user=p_user and athlete_slot=p_slot and closed_at is null) then return 'ACTIVE_CONTRACT';end if;
 if exists(select 1 from endzone_private.endzone_applications where athlete_user=p_user and athlete_slot=p_slot and status='pending' and expires_at>now()) then return 'OPEN_APPLICATION';end if;
 if exists(select 1 from endzone_private.endzone_sponsor_contracts where user_id=p_user and subject_slot=p_slot and ends_at>now())
 or exists(select 1 from endzone_private.endzone_lifestyle_sponsor_contracts where user_id=p_user and athlete_slot=p_slot and ends_at>now()) then return 'ACTIVE_SPONSOR';end if;
 if exists(select 1 from endzone_private.endzone_sponsor_contracts c where c.user_id=p_user and c.subject_slot=p_slot and c.objective_target>0
 and c.objective_progress=c.objective_target and not exists(select 1 from endzone_private.endzone_sponsor_bonus_payments b where b.contract_id=c.contract_id)) then return 'UNPAID_SPONSOR_BONUS';end if;
 return null;
end$$;
create function endzone_private.endzone_retirement_snapshot(p_slot int) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare u uuid:=endzone_private.recruitment_account();a public.endzone_athletes%rowtype;r endzone_private.endzone_athlete_retirements%rowtype;age_no int;reason text;
begin
 if p_slot is null or p_slot not between 1 and 3 then raise exception 'INVALID_SLOT';end if;
 select * into a from public.endzone_athletes where user_id=u and slot=p_slot;
 if not found then raise exception 'ATHLETE_REQUIRED';end if;
 select * into r from endzone_private.endzone_athlete_retirements where user_id=u and slot=p_slot;
 if found then return jsonb_build_object('retired',true,'eligible',false,'age',r.legacy->'retirementAge','reason','RETIRED','legacy',r.legacy);end if;
 age_no:=a.debut_age+endzone_private.endzone_current_world_year()-a.debut_world_year;
 reason:=endzone_private.endzone_retirement_reason(u,p_slot,age_no);
 return jsonb_build_object('retired',false,'eligible',reason is null,'age',age_no,'reason',reason);
end$$;
create function endzone_private.endzone_retire_athlete(p_slot int,p_request uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare u uuid:=endzone_private.recruitment_account();a public.endzone_athletes%rowtype;r endzone_private.endzone_athlete_retirements%rowtype;yr int;age_no int;reason text;record_no jsonb;
begin
 if p_slot is null or p_slot not between 1 and 3 or p_request is null then raise exception 'INVALID_RETIREMENT';end if;
 -- World year first; annual rollover cannot race the final age. Athlete lock serializes signings.
 perform pg_catalog.pg_advisory_xact_lock(199027191,1);
 select * into a from public.endzone_athletes where user_id=u and slot=p_slot for update;
 if not found then raise exception 'ATHLETE_REQUIRED';end if;
 select * into r from endzone_private.endzone_athlete_retirements where user_id=u and slot=p_slot;
 if found then
  if r.request_id<>p_request then raise exception 'ATHLETE_RETIRED';end if;
  return r.legacy;
 end if;
 if exists(select 1 from endzone_private.endzone_athlete_retirements where user_id=u and request_id=p_request) then raise exception 'REQUEST_CONFLICT';end if;
 yr:=endzone_private.endzone_current_world_year();age_no:=a.debut_age+yr-a.debut_world_year;
 reason:=endzone_private.endzone_retirement_reason(u,p_slot,age_no);
 if reason is not null then raise exception '%',reason;end if;
 -- Release any expired incomplete sponsor reserves before freezing career.
 perform endzone_private.endzone_maintain_sponsor_subject(p_slot);
 select * into a from public.endzone_athletes where user_id=u and slot=p_slot;
 select jsonb_build_object('name',a.name,'position',a.position,'debutAge',a.debut_age,'debutYear',a.debut_world_year,'retirementAge',age_no,'retirementYear',yr,
  'elapsedYears',yr-a.debut_world_year,'level',a.level,'xp',a.xp,'attributes',a.attributes,
  'gamesPlayed',count(distinct m.match_id) filter(where m.plays>0),'totalPlays',coalesce(sum(m.plays),0),'matchXP',coalesce(sum(m.xp_awarded),0))
 into record_no from endzone_private.endzone_match_player_receipts m where m.player_kind='athlete' and m.user_id=u and m.slot=p_slot;
 update endzone_private.endzone_free_agents set listed=false,updated_at=now() where user_id=u and slot=p_slot;
 insert into endzone_private.endzone_athlete_retirements(user_id,slot,request_id,legacy) values(u,p_slot,p_request,record_no);
 return record_no;
end$$;
-- Never delete a retired athlete or recycle their slot: historical foreign keys use the slot.
-- Freeze athlete updates (progression, wallet, training, etc.) but allow ordinary account deletion.
create function endzone_private.endzone_guard_retired_athlete() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if exists(select 1 from endzone_private.endzone_athlete_retirements where user_id=old.user_id and slot=old.slot) then raise exception 'ATHLETE_RETIRED';end if;
 return new;
end$$;
create trigger endzone_guard_retired_athlete before update on public.endzone_athletes for each row execute function endzone_private.endzone_guard_retired_athlete();
-- Serialize recruitment/sponsor writes even if a legacy RPC omits its own athlete lock.
create function endzone_private.endzone_guard_retired_engagement() returns trigger
language plpgsql security definer set search_path='' as $$
declare u uuid;s int;
begin
 if tg_table_name='endzone_free_agents' then
  if not new.listed then return new;end if;u:=new.user_id;s:=new.slot;
 elsif tg_table_name='endzone_applications' then
  if new.status<>'pending' then return new;end if;u:=new.athlete_user;s:=new.athlete_slot;
 elsif tg_table_name='endzone_contracts' then
  if new.closed_at is not null then return new;end if;u:=new.athlete_user;s:=new.athlete_slot;
 elsif tg_table_name='endzone_sponsor_contracts' then
  if new.subject_slot=0 then return new;end if;u:=new.user_id;s:=new.subject_slot;
 elsif tg_table_name='endzone_lifestyle_sponsor_contracts' then
  u:=new.user_id;s:=new.athlete_slot;
 else raise exception 'INVALID_ENGAGEMENT';end if;
 -- NOWAIT avoids reversing established franchise/athlete lock orders.
 begin perform 1 from public.endzone_athletes where user_id=u and slot=s for update nowait;
 exception when lock_not_available then raise exception 'ATHLETE_BUSY';end;
 if not found then raise exception 'ATHLETE_REQUIRED';end if;
 if exists(select 1 from endzone_private.endzone_athlete_retirements where user_id=u and slot=s) then raise exception 'ATHLETE_RETIRED';end if;
 return new;
end$$;
create trigger endzone_guard_retired_listing before insert or update of listed on endzone_private.endzone_free_agents for each row execute function endzone_private.endzone_guard_retired_engagement();
create trigger endzone_guard_retired_application before insert or update of status on endzone_private.endzone_applications for each row execute function endzone_private.endzone_guard_retired_engagement();
create trigger endzone_guard_retired_contract before insert or update of closed_at,athlete_user,athlete_slot on endzone_private.endzone_contracts for each row execute function endzone_private.endzone_guard_retired_engagement();
create trigger endzone_guard_retired_sponsor before insert on endzone_private.endzone_sponsor_contracts for each row execute function endzone_private.endzone_guard_retired_engagement();
create trigger endzone_guard_retired_lifestyle before insert on endzone_private.endzone_lifestyle_sponsor_contracts for each row execute function endzone_private.endzone_guard_retired_engagement();
create function public.endzone_retirement_snapshot(p_slot int) returns jsonb
language sql stable security invoker set search_path='' as $$select endzone_private.endzone_retirement_snapshot(p_slot)$$;
create function public.endzone_retire_athlete(p_slot int,p_request uuid) returns jsonb
language sql security invoker set search_path='' as $$select endzone_private.endzone_retire_athlete(p_slot,p_request)$$;
revoke all on function endzone_private.endzone_retirement_reason(uuid,int,int),endzone_private.endzone_guard_retired_athlete(),endzone_private.endzone_guard_retired_engagement(),endzone_private.endzone_retirement_snapshot(int),endzone_private.endzone_retire_athlete(int,uuid),public.endzone_retirement_snapshot(int),public.endzone_retire_athlete(int,uuid) from public,anon,authenticated;
grant execute on function endzone_private.endzone_retirement_snapshot(int),endzone_private.endzone_retire_athlete(int,uuid),public.endzone_retirement_snapshot(int),public.endzone_retire_athlete(int,uuid) to authenticated;
create or replace function endzone_private.endzone_career_age_snapshot(p_slot int,p_ai boolean default false) returns jsonb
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
  -- Retired careers report their final career age, not subsequent world time.
  select coalesce((select (legacy->>'retirementYear')::int from endzone_private.endzone_athlete_retirements where user_id=u and slot=p_slot),yr) into yr;
 end if;
 return jsonb_build_object('age',start_age+yr-start_year,'debutAge',start_age,'debutYear',start_year,'worldYear',yr,'position',pos,'identityId',identity);
end$$;
commit;
