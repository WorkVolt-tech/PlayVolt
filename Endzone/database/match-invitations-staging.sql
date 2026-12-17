-- P07 direct coach challenges. Consent is not gameplay or a reward.
begin;
create table endzone_private.endzone_match_invitations(
 invitation_id uuid primary key,
 home_user uuid not null references public.endzone_franchises(user_id) on delete restrict,
 away_user uuid not null references public.endzone_franchises(user_id) on delete restrict,
 status text not null default 'pending' check(status in ('pending','accepted','rejected','withdrawn','expired')),
 created_at timestamptz not null default clock_timestamp(),
 expires_at timestamptz not null default(clock_timestamp()+interval '24 hours'),
 accepted_at timestamptz,resolved_at timestamptz,
 check(home_user<>away_user),
 check((status='accepted')=(accepted_at is not null))
);
create unique index endzone_one_pending_challenge_pair on endzone_private.endzone_match_invitations(least(home_user,away_user),greatest(home_user,away_user)) where status='pending';
create index endzone_challenge_home on endzone_private.endzone_match_invitations(home_user,created_at desc);
create index endzone_challenge_away on endzone_private.endzone_match_invitations(away_user,created_at desc);
alter table endzone_private.endzone_match_invitations enable row level security;
revoke all on endzone_private.endzone_match_invitations from public,anon,authenticated;
-- Private helper called under both franchise row locks. An accepted but unstarted
-- invitation reserves a challenge for fifteen minutes; existing roster locks take precedence.
create function endzone_private.endzone_check_challenge_available(p_home uuid,p_away uuid,p_except uuid) returns void
language plpgsql security invoker set search_path='' as $$
begin
 if exists(select 1 from endzone_private.endzone_match_roster_locks where franchise_user in(p_home,p_away)) then raise exception 'ROSTER_LOCKED';end if;
 if exists(select 1 from endzone_private.endzone_match_invitations i where i.invitation_id<>p_except and i.status='accepted' and i.expires_at>clock_timestamp() and (i.home_user in(p_home,p_away) or i.away_user in(p_home,p_away)) and not exists(select 1 from endzone_private.endzone_match_rosters m where m.match_id=i.invitation_id and m.status<>'locked')) then raise exception 'MATCH_ALREADY_ACCEPTED';end if;
end$$;
revoke all on function endzone_private.endzone_check_challenge_available(uuid,uuid,uuid) from public,anon,authenticated;
create function endzone_private.endzone_invite_coach(p_team uuid,p_request uuid) returns uuid
language plpgsql security definer set search_path='' as $$
declare u uuid:=endzone_private.recruitment_account();target uuid;i endzone_private.endzone_match_invitations%rowtype;n int;
begin
 if p_team is null or p_request is null or not exists(select 1 from public.endzone_coaches where user_id=u) then raise exception 'COACH_REQUIRED';end if;
 select user_id into target from public.endzone_franchises where recruitment_id=p_team;
 if not found or target=u then raise exception 'OPPONENT_REQUIRED';end if;
 perform user_id from public.endzone_franchises where user_id in(u,target) order by user_id for update;
 get diagnostics n=row_count;
 if n<>2 then raise exception 'FRANCHISE_REQUIRED';end if;
 select * into i from endzone_private.endzone_match_invitations where invitation_id=p_request;
 if found then
  if i.home_user<>u or i.away_user<>target then raise exception 'REQUEST_CONFLICT';end if;
  return p_request;
 end if;
 perform endzone_private.endzone_check_challenge_available(u,target,p_request);
 update endzone_private.endzone_match_invitations set status='expired',resolved_at=clock_timestamp()
 where status='pending' and expires_at<=clock_timestamp() and ((home_user=u and away_user=target) or (home_user=target and away_user=u));
 if exists(select 1 from endzone_private.endzone_match_invitations where status='pending' and ((home_user=u and away_user=target) or (home_user=target and away_user=u))) then raise exception 'INVITATION_PENDING';end if;
 if (select count(*) from endzone_private.endzone_match_invitations where home_user=u and status='pending' and expires_at>clock_timestamp())>=5 or (select count(*) from endzone_private.endzone_match_invitations where home_user=u and created_at>clock_timestamp()-interval '24 hours')>=20 then raise exception 'INVITATION_LIMIT';end if;
 insert into endzone_private.endzone_match_invitations(invitation_id,home_user,away_user) values(p_request,u,target);
 return p_request;
end$$;
create function endzone_private.endzone_respond_match_invitation(p_invitation uuid,p_action text) returns void
language plpgsql security definer set search_path='' as $$
declare u uuid:=endzone_private.recruitment_account();i endzone_private.endzone_match_invitations%rowtype;target text;
begin
 if p_action is null or p_action not in ('accept','reject','withdraw') then raise exception 'INVALID_ACTION';end if;
 select * into i from endzone_private.endzone_match_invitations where invitation_id=p_invitation;
 if not found or u not in(i.home_user,i.away_user) then raise exception 'INVITATION_REQUIRED';end if;
 perform user_id from public.endzone_franchises where user_id in(i.home_user,i.away_user) order by user_id for update;
 select * into i from endzone_private.endzone_match_invitations where invitation_id=p_invitation for update;
 if (p_action='withdraw')<>(u=i.home_user) then raise exception 'RESPONSE_NOT_ALLOWED';end if;
 target:=case p_action when 'accept' then 'accepted' when 'reject' then 'rejected' else 'withdrawn' end;
 if i.status=target then return;end if;
 if i.status<>'pending' or i.expires_at<=clock_timestamp() then raise exception 'INVITATION_CLOSED';end if;
 if p_action='accept' then
  perform endzone_private.endzone_check_challenge_available(i.home_user,i.away_user,p_invitation);
  update endzone_private.endzone_match_invitations set status='accepted',accepted_at=clock_timestamp(),expires_at=clock_timestamp()+interval '15 minutes',resolved_at=clock_timestamp() where invitation_id=p_invitation;
 else
  update endzone_private.endzone_match_invitations set status=target,resolved_at=clock_timestamp() where invitation_id=p_invitation;
 end if;
end$$;
-- Trusted service only: obtain the exact server-side roster snapshot. No client
-- receives user IDs or raw athlete attributes. Preparation and locks are atomic;
-- retry same match ID after a lost initialization response, never allocate a new ID.
create function endzone_private.endzone_prepare_accepted_match(p_invitation uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare i endzone_private.endzone_match_invitations%rowtype;m endzone_private.endzone_match_rosters%rowtype;
begin
 select * into i from endzone_private.endzone_match_invitations where invitation_id=p_invitation;
 if not found then raise exception 'INVITATION_REQUIRED';end if;
 perform user_id from public.endzone_franchises where user_id in(i.home_user,i.away_user) order by user_id for update;
 select * into i from endzone_private.endzone_match_invitations where invitation_id=p_invitation for update;
 if i.status<>'accepted' then raise exception 'MATCH_NOT_ACCEPTED';end if;
 select * into m from endzone_private.endzone_match_rosters where match_id=p_invitation;
 if found then
  if m.home_user<>i.home_user or m.away_user<>i.away_user or m.status<>'locked' then raise exception 'MATCH_CLOSED';end if;
  return m.snapshot||jsonb_build_object('status',m.status);
 end if;
 if i.expires_at<=clock_timestamp() then raise exception 'INVITATION_CLOSED';end if;
 perform endzone_private.endzone_check_challenge_available(i.home_user,i.away_user,p_invitation);
 return endzone_private.endzone_capture_match_rosters(p_invitation,i.home_user,i.away_user);
end$$;
revoke all on function endzone_private.endzone_prepare_accepted_match(uuid) from public,anon,authenticated;
create function endzone_private.endzone_match_invitation_inbox() returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare u uuid:=endzone_private.recruitment_account();j jsonb;
begin
 if not exists(select 1 from public.endzone_coaches where user_id=u) then raise exception 'COACH_REQUIRED';end if;
 select coalesce(jsonb_agg(to_jsonb(t) order by t."createdAt" desc,t."invitationId"),'[]') into j from (
 select i.invitation_id as "invitationId",h.name as "homeTeam",a.name as "awayTeam",case when u=i.home_user then 'home' else 'away' end as side,
 case when m.status='locked' then 'initializing' when m.status is not null then m.status when i.status in ('pending','accepted') and i.expires_at<=now() then 'expired' else i.status end as status,
 i.created_at as "createdAt",i.expires_at as "expiresAt"
 from endzone_private.endzone_match_invitations i join public.endzone_franchises h on h.user_id=i.home_user join public.endzone_franchises a on a.user_id=i.away_user left join endzone_private.endzone_match_rosters m on m.match_id=i.invitation_id
 where u in(i.home_user,i.away_user)
 order by (m.status='locked' or (m.match_id is null and i.status in ('pending','accepted') and i.expires_at>now())) desc nulls last,i.created_at desc,i.invitation_id limit 100
 ) t;
 return j;
end$$;
revoke all on function endzone_private.endzone_invite_coach(uuid,uuid) from public,anon,authenticated;
grant execute on function endzone_private.endzone_invite_coach(uuid,uuid) to authenticated;
create function public.endzone_invite_coach(p_team uuid,p_request uuid) returns uuid language sql security invoker set search_path='' as $$select endzone_private.endzone_invite_coach(p_team,p_request)$$;
revoke all on function public.endzone_invite_coach(uuid,uuid) from public,anon,authenticated;
grant execute on function public.endzone_invite_coach(uuid,uuid) to authenticated;
revoke all on function endzone_private.endzone_respond_match_invitation(uuid,text) from public,anon,authenticated;
grant execute on function endzone_private.endzone_respond_match_invitation(uuid,text) to authenticated;
create function public.endzone_respond_match_invitation(p_invitation uuid,p_action text) returns void language sql security invoker set search_path='' as $$select endzone_private.endzone_respond_match_invitation(p_invitation,p_action)$$;
revoke all on function public.endzone_respond_match_invitation(uuid,text) from public,anon,authenticated;
grant execute on function public.endzone_respond_match_invitation(uuid,text) to authenticated;
revoke all on function endzone_private.endzone_match_invitation_inbox() from public,anon,authenticated;
grant execute on function endzone_private.endzone_match_invitation_inbox() to authenticated;
create function public.endzone_match_invitation_inbox() returns jsonb language sql security invoker set search_path='' as $$select endzone_private.endzone_match_invitation_inbox()$$;
revoke all on function public.endzone_match_invitation_inbox() from public,anon,authenticated;
grant execute on function public.endzone_match_invitation_inbox() to authenticated;
do $$begin if exists(select 1 from pg_roles where rolname='service_role') then
 execute 'revoke all on function endzone_private.endzone_prepare_accepted_match(uuid) from service_role';
 execute 'revoke all on endzone_private.endzone_match_invitations from service_role';
 end if;end$$;
commit;
