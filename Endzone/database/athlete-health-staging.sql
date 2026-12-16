-- Staging only: persistent health snapshots and private event history.
-- Trusted simulation/medical authority only; no client mutation RPC.
begin;
create function endzone_private.valid_health(h jsonb) returns boolean
language plpgsql immutable set search_path='' as $$
declare i jsonb; k text;
begin
 if jsonb_typeof(h) is distinct from 'object' or not(h ?& array['fatigue','injury','injuryHistory','lastExposure','lastRecoveryMatch']) then return false;end if;
 if (select count(*) from jsonb_object_keys(h))<>5 then return false;end if;
 if jsonb_typeof(h->'fatigue') is distinct from 'number' or (h->>'fatigue')::numeric not between 0 and 100 then return false;end if;
 foreach k in array array['injuryHistory','lastExposure','lastRecoveryMatch'] loop
  if jsonb_typeof(h->k) is distinct from 'number' or (h->>k) !~ '^[0-9]+$' or (h->>k)::numeric>9007199254740991 then return false;end if;
 end loop;
 i:=h->'injury';
 if i='null'::jsonb then return true;end if;
 if jsonb_typeof(i) is distinct from 'object' or not(i ?& array['type','severity','remainingMatches','cleared']) then return false;end if;
 if (select count(*) from jsonb_object_keys(i))<>4 then return false;end if;
 if jsonb_typeof(i->'remainingMatches') is distinct from 'number' or (i->>'remainingMatches') !~ '^[0-9]+$' or (i->>'remainingMatches')::numeric>8 or jsonb_typeof(i->'cleared') is distinct from 'boolean' then return false;end if;
 return coalesce(((i->>'severity'='minor' and i->>'type' in ('bruise','sprain') and (i->>'remainingMatches')::int<=1)
 or (i->>'severity'='moderate' and i->>'type' in ('strain','joint') and (i->>'remainingMatches')::int<=3)
 or (i->>'severity'='serious' and i->>'type' in ('fracture','ligament','concussion'))) and
 (not (i->>'cleared')::boolean or (i->>'remainingMatches')::int=0),false);
exception when others then return false;
end$$;
revoke all on function endzone_private.valid_health(jsonb) from public,anon,authenticated;
alter table public.endzone_athletes
 add column health jsonb not null default '{"fatigue":0,"injury":null,"injuryHistory":0,"lastExposure":0,"lastRecoveryMatch":0}' check(endzone_private.valid_health(health)),
 add column health_revision bigint not null default 0 check(health_revision between 0 and 9007199254740991);
alter table public.endzone_roster_players
 add column health jsonb not null default '{"fatigue":0,"injury":null,"injuryHistory":0,"lastExposure":0,"lastRecoveryMatch":0}' check(endzone_private.valid_health(health)),
 add column health_revision bigint not null default 0 check(health_revision between 0 and 9007199254740991);
create table endzone_private.endzone_health_events(
 user_id uuid not null,
 player_kind text not null check(player_kind in ('athlete','ai')),
 slot int not null check(slot between 1 and 53),
 athlete_slot int generated always as (case when player_kind='athlete' then slot end) stored,
 roster_slot int generated always as (case when player_kind='ai' then slot end) stored,
 event_id uuid not null,
 event_kind text not null check(event_kind in ('exposure','rest','recovery','clearance')),
 previous_revision bigint not null,
 revision bigint not null check(revision=previous_revision+1),
 health jsonb not null check(endzone_private.valid_health(health)),
 created_at timestamptz not null default now(),
 primary key(user_id,player_kind,slot,event_id),
 unique(user_id,player_kind,slot,revision),
 foreign key(user_id,athlete_slot) references public.endzone_athletes(user_id,slot) on delete cascade,
 foreign key(user_id,roster_slot) references public.endzone_roster_players(user_id,slot) on delete cascade
);
alter table endzone_private.endzone_health_events enable row level security;
revoke all on endzone_private.endzone_health_events from public,anon,authenticated;
-- This private routine accepts an already-computed snapshot from trusted game authority.
-- It does NOT establish that a match or medical action occurred; that adapter is still pending.
create function endzone_private.commit_health(p_user uuid,p_kind text,p_slot int,p_expected bigint,p_event uuid,p_event_kind text,p_next jsonb)
returns bigint language plpgsql security definer set search_path='' as $$
declare old_h jsonb;old_i jsonb;next_i jsonb;rev bigint;old_event endzone_private.endzone_health_events%rowtype;
 exp bigint;rec bigint;hist bigint;nexp bigint;nrec bigint;nhist bigint;expected_i jsonb;active boolean;
begin
 if p_user is null or p_kind is null or p_kind not in ('athlete','ai') or p_slot is null or p_slot not between 1 and 53 or p_expected is null or p_expected<0 or p_event is null or p_event_kind is null or p_event_kind not in ('exposure','rest','recovery','clearance') or not coalesce(endzone_private.valid_health(p_next),false) then raise exception 'INVALID_HEALTH';end if;
 if p_kind='athlete' then
  select health,health_revision into old_h,rev from public.endzone_athletes where user_id=p_user and slot=p_slot for update;
 else
  select health,health_revision into old_h,rev from public.endzone_roster_players where user_id=p_user and slot=p_slot for update;
 end if;
 if not found then raise exception 'PLAYER_REQUIRED';end if;
 select * into old_event from endzone_private.endzone_health_events where user_id=p_user and player_kind=p_kind and slot=p_slot and event_id=p_event;
 if found then
  if old_event.previous_revision<>p_expected or old_event.event_kind<>p_event_kind or old_event.health<>p_next then raise exception 'HEALTH_EVENT_CONFLICT';end if;
  return old_event.revision;
 end if;
 if rev<>p_expected then raise exception 'STALE_HEALTH';end if;
 old_i:=old_h->'injury';next_i:=p_next->'injury';
 exp:=(old_h->>'lastExposure')::bigint;rec:=(old_h->>'lastRecoveryMatch')::bigint;hist:=(old_h->>'injuryHistory')::bigint;
 nexp:=(p_next->>'lastExposure')::bigint;nrec:=(p_next->>'lastRecoveryMatch')::bigint;nhist:=(p_next->>'injuryHistory')::bigint;
 active:=old_i<>'null'::jsonb and not coalesce((old_i->>'cleared')::boolean,false);
 if p_event_kind='exposure' then
  if active and old_i->>'severity'<>'minor' then raise exception 'NOT_AVAILABLE';end if;
  if nexp<>exp+1 or nrec<>rec or nhist not between hist and hist+1 or (p_next->>'fatigue')::numeric<(old_h->>'fatigue')::numeric then raise exception 'INVALID_TRANSITION';end if;
  if nhist=hist and next_i<>old_i then raise exception 'INVALID_TRANSITION';end if;
  if nhist=hist+1 and (next_i='null'::jsonb or (next_i->>'cleared')::boolean or (next_i->>'remainingMatches')::int<1) then raise exception 'INVALID_TRANSITION';end if;
  if active and (next_i='null'::jsonb or (next_i->>'cleared')::boolean or (next_i->>'remainingMatches')::int<(old_i->>'remainingMatches')::int) then raise exception 'INVALID_TRANSITION';end if;
 elsif p_event_kind='rest' then
  if (p_next-'fatigue')<>(old_h-'fatigue') or (p_next->>'fatigue')::numeric>(old_h->>'fatigue')::numeric then raise exception 'INVALID_TRANSITION';end if;
 elsif p_event_kind='recovery' then
  expected_i:=case when active then jsonb_set(old_i,array['remainingMatches'],to_jsonb(greatest(0,(old_i->>'remainingMatches')::int-1))) else old_i end;
  if nexp<>exp or nrec<>rec+1 or nhist<>hist or next_i<>expected_i or abs((p_next->>'fatigue')::numeric-greatest(0,(old_h->>'fatigue')::numeric-45))>0.000001 then raise exception 'INVALID_TRANSITION';end if;
 else
  if not active or (old_i->>'remainingMatches')::int<>0 then raise exception 'RECOVERY_PENDING';end if;
  if p_next<>jsonb_set(old_h,array['injury','cleared'],'true'::jsonb) then raise exception 'INVALID_TRANSITION';end if;
 end if;
 if p_kind='athlete' then
  update public.endzone_athletes set health=p_next,health_revision=rev+1 where user_id=p_user and slot=p_slot;
 else
  update public.endzone_roster_players set health=p_next,health_revision=rev+1 where user_id=p_user and slot=p_slot;
 end if;
 insert into endzone_private.endzone_health_events(user_id,player_kind,slot,event_id,event_kind,previous_revision,revision,health)
 values(p_user,p_kind,p_slot,p_event,p_event_kind,rev,rev+1,p_next);
 return rev+1;
end$$;
revoke all on function endzone_private.commit_health(uuid,text,int,bigint,uuid,text,jsonb) from public,anon,authenticated;
-- No public wrapper for commit_health. Revoke any explicit service-role default grant too.
do $$begin if exists(select 1 from pg_roles where rolname='service_role') then
 execute 'revoke all on function endzone_private.commit_health(uuid,text,int,bigint,uuid,text,jsonb) from service_role';
 execute 'revoke all on endzone_private.endzone_health_events from service_role';
 end if;end$$;
create function public.endzone_athlete_health(p_slot int) returns jsonb
language sql stable security invoker set search_path='' as $$
 select jsonb_build_object('revision',health_revision,'health',health)
 from public.endzone_athletes where user_id=auth.uid() and slot=p_slot and coalesce(auth.jwt()->>'is_anonymous','false')='false'
$$;
revoke all on function public.endzone_athlete_health(int) from public,anon,authenticated;
grant execute on function public.endzone_athlete_health(int) to authenticated;
create or replace function public.endzone_roster_snapshot() returns jsonb
language sql stable security invoker set search_path='' as $$
 select jsonb_build_object('revision',f.roster_revision,'capCents',f.salary_cap_cents,
 'players',coalesce((select jsonb_agg(jsonb_build_object('slot',p.slot,'position',p.position,'name',p.name,'rating',p.rating,'salaryCents',p.salary_cents,'depth',p.depth,'health',p.health,'healthRevision',p.health_revision) order by p.slot)
 from public.endzone_roster_players p where p.user_id=f.user_id),'[]'::jsonb))
 from public.endzone_franchises f where f.user_id=auth.uid() and coalesce(auth.jwt()->>'is_anonymous','false')='false'
$$;
revoke all on function public.endzone_roster_snapshot() from public,anon,authenticated;
grant execute on function public.endzone_roster_snapshot() to authenticated;
commit;
