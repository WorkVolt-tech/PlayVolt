-- P10 opt-in recruitment and applications. No contract signing or payroll mutation.
begin;
alter table public.endzone_franchises add column recruitment_id uuid not null default gen_random_uuid() unique;
create table endzone_private.endzone_free_agents(
 user_id uuid not null, slot int not null,
 listing_id uuid not null unique default gen_random_uuid(),
 salary_cents bigint not null check(salary_cents between 1000000 and 35000000000),
 listed boolean not null default true,
 updated_at timestamptz not null default now(),
 primary key(user_id,slot), foreign key(user_id,slot) references public.endzone_athletes(user_id,slot) on delete cascade
);
create table endzone_private.endzone_applications(
 application_id uuid primary key,
 athlete_user uuid not null, athlete_slot int not null,
 coach_user uuid not null references public.endzone_franchises(user_id) on delete cascade,
 salary_cents bigint not null check(salary_cents between 1000000 and 35000000000),
 status text not null default 'pending' check(status in ('pending','rejected','withdrawn','expired')),
 created_at timestamptz not null default now(), expires_at timestamptz not null default (now()+interval '7 days'),
 resolved_at timestamptz,
 foreign key(athlete_user,athlete_slot) references public.endzone_athletes(user_id,slot) on delete cascade,
 check(athlete_user<>coach_user)
);
create unique index endzone_one_pending_application on endzone_private.endzone_applications(athlete_user,athlete_slot,coach_user) where status='pending';
create index endzone_application_coach_idx on endzone_private.endzone_applications(coach_user,created_at desc);
alter table endzone_private.endzone_free_agents enable row level security;
alter table endzone_private.endzone_applications enable row level security;
revoke all on endzone_private.endzone_free_agents,endzone_private.endzone_applications from public,anon,authenticated;
create function endzone_private.recruitment_account() returns uuid language plpgsql stable security invoker set search_path='' as $$
declare u uuid:=auth.uid();begin if u is null or coalesce(auth.jwt()->>'is_anonymous','false')='true' then raise exception 'ACCOUNT_REQUIRED';end if;return u;end$$;
revoke all on function endzone_private.recruitment_account() from public,anon,authenticated;
create function endzone_private.list_free_agent(p_slot int,p_salary bigint,p_listed boolean) returns void language plpgsql security definer set search_path='' as $$
declare u uuid:=endzone_private.recruitment_account();begin
 if p_slot is null or p_slot not between 1 and 3 or p_listed is null or p_salary is null or p_salary not between 1000000 and 35000000000 then raise exception 'INVALID_LISTING';end if;
 perform 1 from public.endzone_athletes where user_id=u and slot=p_slot for update;
 if not found then raise exception 'ATHLETE_REQUIRED';end if;
 insert into endzone_private.endzone_free_agents(user_id,slot,salary_cents,listed) values(u,p_slot,p_salary,p_listed)
 on conflict(user_id,slot) do update set salary_cents=excluded.salary_cents,listed=excluded.listed,updated_at=now();
end$$;
create function endzone_private.recruitment_market(p_position text,p_after uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=endzone_private.recruitment_account();result jsonb;
begin
 if not exists(select 1 from public.endzone_coaches where user_id=u) then raise exception 'COACH_REQUIRED';end if;
 if p_position is not null and p_position not in ('QB','RB','FB','WR','TE','OL','DL','LB','CB','S','K','P') then raise exception 'INVALID_POSITION';end if;
 select coalesce(jsonb_agg(to_jsonb(t) order by t."listingId"),'[]') into result from (
  select f.listing_id as "listingId",a.name,a.position,a.level,f.salary_cents as "salaryCents"
  from endzone_private.endzone_free_agents f join public.endzone_athletes a on a.user_id=f.user_id and a.slot=f.slot
  where f.listed and (p_position is null or a.position=p_position) and (p_after is null or f.listing_id>p_after)
  order by f.listing_id limit 50
 ) t;
 return result;
end$$;
create function endzone_private.recruitment_teams(p_after uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=endzone_private.recruitment_account();result jsonb;
begin
 if not exists(select 1 from public.endzone_accounts where user_id=u and career='athlete') then raise exception 'ATHLETE_REQUIRED';end if;
 select coalesce(jsonb_agg(to_jsonb(t) order by t."teamId"),'[]') into result from (
 select f.recruitment_id as "teamId",f.name,c.level,greatest(0,f.salary_cap_cents-coalesce((select sum(p.salary_cents) from public.endzone_roster_players p where p.user_id=f.user_id),0)) as "capRoomCents"
 from public.endzone_franchises f join public.endzone_coaches c on c.user_id=f.user_id where p_after is null or f.recruitment_id>p_after order by f.recruitment_id limit 50
 ) t;return result;
end$$;
create function endzone_private.apply_team(p_slot int,p_team uuid,p_request uuid) returns uuid language plpgsql security definer set search_path='' as $$
declare u uuid:=endzone_private.recruitment_account();c uuid;ask bigint;old endzone_private.endzone_applications%rowtype;
begin
 if p_slot is null or p_slot not between 1 and 3 or p_team is null or p_request is null then raise exception 'INVALID_APPLICATION';end if;
 perform 1 from public.endzone_athletes where user_id=u and slot=p_slot for update;
 if not found then raise exception 'ATHLETE_REQUIRED';end if;
 select user_id into c from public.endzone_franchises where recruitment_id=p_team;
 if not found or c=u then raise exception 'TEAM_REQUIRED';end if;
 select * into old from endzone_private.endzone_applications where application_id=p_request;
 if found then if old.athlete_user<>u or old.athlete_slot<>p_slot or old.coach_user<>c then raise exception 'REQUEST_CONFLICT';end if;return p_request;end if;
 select salary_cents into ask from endzone_private.endzone_free_agents where user_id=u and slot=p_slot and listed;
 if not found then raise exception 'LISTING_REQUIRED';end if;
 update endzone_private.endzone_applications set status='expired',resolved_at=now() where athlete_user=u and athlete_slot=p_slot and status='pending' and expires_at<=now();
 if (select count(*) from endzone_private.endzone_applications where athlete_user=u and athlete_slot=p_slot and status='pending')>=10 then raise exception 'APPLICATION_LIMIT';end if;
 if (select count(*) from endzone_private.endzone_applications where athlete_user=u and athlete_slot=p_slot and created_at>now()-interval '24 hours')>=20 then raise exception 'DAILY_APPLICATION_LIMIT';end if;
 insert into endzone_private.endzone_applications(application_id,athlete_user,athlete_slot,coach_user,salary_cents) values(p_request,u,p_slot,c,ask);
 return p_request;
end$$;
create function endzone_private.resolve_application(p_request uuid,p_action text) returns void language plpgsql security definer set search_path='' as $$
declare u uuid:=endzone_private.recruitment_account();r endzone_private.endzone_applications%rowtype;target text;
begin
 if p_action is null or p_action not in ('reject','withdraw') then raise exception 'INVALID_ACTION';end if;
 select * into r from endzone_private.endzone_applications where application_id=p_request for update;
 if not found or (p_action='reject' and r.coach_user<>u) or (p_action='withdraw' and r.athlete_user<>u) then raise exception 'APPLICATION_REQUIRED';end if;
 target:=case when p_action='reject' then 'rejected' else 'withdrawn' end;
 if r.status=target then return;end if;
 if r.status<>'pending' then raise exception 'APPLICATION_CLOSED';end if;
 if r.expires_at<=now() then target:='expired';end if;
 update endzone_private.endzone_applications set status=target,resolved_at=now() where application_id=p_request;
end$$;
create function endzone_private.recruitment_inbox(p_slot int) returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=endzone_private.recruitment_account();result jsonb;listing jsonb;
begin
 if p_slot is not null then
  if not exists(select 1 from public.endzone_athletes where user_id=u and slot=p_slot) then raise exception 'ATHLETE_REQUIRED';end if;
  select jsonb_build_object('listed',listed,'salaryCents',salary_cents) into listing from endzone_private.endzone_free_agents where user_id=u and slot=p_slot;
 elsif not exists(select 1 from public.endzone_coaches where user_id=u) then raise exception 'COACH_REQUIRED';end if;
 select coalesce(jsonb_agg(to_jsonb(t) order by t."createdAt" desc),'[]') into result from (
 select r.application_id as "applicationId",a.name as "athlete",a.position,f.name as "team",r.salary_cents as "salaryCents",
 case when r.status='pending' and r.expires_at<=now() then 'expired' else r.status end as status,r.created_at as "createdAt",r.expires_at as "expiresAt"
 from endzone_private.endzone_applications r join public.endzone_athletes a on a.user_id=r.athlete_user and a.slot=r.athlete_slot
 join public.endzone_franchises f on f.user_id=r.coach_user
 where (p_slot is null and r.coach_user=u) or (p_slot is not null and r.athlete_user=u and r.athlete_slot=p_slot)
 order by (r.status='pending' and r.expires_at>now()) desc,r.created_at desc limit 100
 ) t;
 return jsonb_build_object('listing',listing,'applications',result);
end$$;
-- Authenticated wrappers; every underlying definer checks identity and role.
revoke all on function endzone_private.list_free_agent(int,bigint,boolean) from public,anon,authenticated;
grant execute on function endzone_private.list_free_agent(int,bigint,boolean) to authenticated;
create function public.endzone_list_free_agent(p_slot int,p_salary bigint,p_listed boolean) returns void language sql security invoker set search_path='' as $$select endzone_private.list_free_agent(p_slot,p_salary,p_listed)$$;
revoke all on function public.endzone_list_free_agent(int,bigint,boolean) from public,anon,authenticated;
grant execute on function public.endzone_list_free_agent(int,bigint,boolean) to authenticated;
revoke all on function endzone_private.recruitment_market(text,uuid) from public,anon,authenticated;
grant execute on function endzone_private.recruitment_market(text,uuid) to authenticated;
create function public.endzone_recruitment_market(p_position text,p_after uuid) returns jsonb language sql security invoker set search_path='' as $$select endzone_private.recruitment_market(p_position,p_after)$$;
revoke all on function public.endzone_recruitment_market(text,uuid) from public,anon,authenticated;
grant execute on function public.endzone_recruitment_market(text,uuid) to authenticated;
revoke all on function endzone_private.recruitment_teams(uuid) from public,anon,authenticated;
grant execute on function endzone_private.recruitment_teams(uuid) to authenticated;
create function public.endzone_recruitment_teams(p_after uuid) returns jsonb language sql security invoker set search_path='' as $$select endzone_private.recruitment_teams(p_after)$$;
revoke all on function public.endzone_recruitment_teams(uuid) from public,anon,authenticated;
grant execute on function public.endzone_recruitment_teams(uuid) to authenticated;
revoke all on function endzone_private.apply_team(int,uuid,uuid) from public,anon,authenticated;
grant execute on function endzone_private.apply_team(int,uuid,uuid) to authenticated;
create function public.endzone_apply_team(p_slot int,p_team uuid,p_request uuid) returns uuid language sql security invoker set search_path='' as $$select endzone_private.apply_team(p_slot,p_team,p_request)$$;
revoke all on function public.endzone_apply_team(int,uuid,uuid) from public,anon,authenticated;
grant execute on function public.endzone_apply_team(int,uuid,uuid) to authenticated;
revoke all on function endzone_private.resolve_application(uuid,text) from public,anon,authenticated;
grant execute on function endzone_private.resolve_application(uuid,text) to authenticated;
create function public.endzone_resolve_application(p_request uuid,p_action text) returns void language sql security invoker set search_path='' as $$select endzone_private.resolve_application(p_request,p_action)$$;
revoke all on function public.endzone_resolve_application(uuid,text) from public,anon,authenticated;
grant execute on function public.endzone_resolve_application(uuid,text) to authenticated;
revoke all on function endzone_private.recruitment_inbox(int) from public,anon,authenticated;
grant execute on function endzone_private.recruitment_inbox(int) to authenticated;
create function public.endzone_recruitment_inbox(p_slot int) returns jsonb language sql security invoker set search_path='' as $$select endzone_private.recruitment_inbox(p_slot)$$;
revoke all on function public.endzone_recruitment_inbox(int) from public,anon,authenticated;
grant execute on function public.endzone_recruitment_inbox(int) to authenticated;
commit;
