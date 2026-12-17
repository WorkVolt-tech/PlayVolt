-- Staging only. Service-only RPC bridge; no coach/guest execution grants.
-- Deploy the separate bridge Worker with no public routes and a server-only secret.
begin;
alter table endzone_private.endzone_match_invitations add column initialized_at timestamptz;
create function public.endzone_runtime_prepare(p_match uuid,p_coach uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
begin
 if p_coach is null or not exists(select 1 from endzone_private.endzone_match_invitations i where i.invitation_id=p_match and p_coach in(i.home_user,i.away_user)) then raise exception 'MATCH_REQUIRED';end if;
 return endzone_private.endzone_prepare_accepted_match(p_match);
end$$;
create function public.endzone_runtime_ack(p_match uuid,p_coach uuid) returns boolean
language plpgsql security definer set search_path='' as $$
declare i endzone_private.endzone_match_invitations%rowtype;m endzone_private.endzone_match_rosters%rowtype;
begin
 select * into i from endzone_private.endzone_match_invitations where invitation_id=p_match;
 if not found or p_coach is null or p_coach not in(i.home_user,i.away_user) then raise exception 'MATCH_REQUIRED';end if;
 perform user_id from public.endzone_franchises where user_id in(i.home_user,i.away_user) order by user_id for update;
 select * into i from endzone_private.endzone_match_invitations where invitation_id=p_match for update;
 select * into m from endzone_private.endzone_match_rosters where match_id=p_match;
 if not found or m.status<>'locked' or i.status<>'accepted' or m.home_user<>i.home_user or m.away_user<>i.away_user then raise exception 'MATCH_NOT_PREPARED';end if;
 if i.initialized_at is not null then return false;end if;
 update endzone_private.endzone_match_invitations set initialized_at=clock_timestamp() where invitation_id=p_match;
 return true;
end$$;
create function public.endzone_runtime_settle(p_match uuid,p_final jsonb,p_players jsonb) returns boolean
language plpgsql security definer set search_path='' as $$
begin
 if not exists(select 1 from endzone_private.endzone_match_invitations where invitation_id=p_match and initialized_at is not null and status='accepted') then raise exception 'MATCH_NOT_INITIALIZED';end if;
 return endzone_private.endzone_settle_registered_match(p_match,p_final,p_players);
end$$;
revoke all on function public.endzone_runtime_prepare(uuid,uuid) from public,anon,authenticated,service_role;
grant execute on function public.endzone_runtime_prepare(uuid,uuid) to service_role;
revoke all on function public.endzone_runtime_ack(uuid,uuid) from public,anon,authenticated,service_role;
grant execute on function public.endzone_runtime_ack(uuid,uuid) to service_role;
revoke all on function public.endzone_runtime_settle(uuid,jsonb,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.endzone_runtime_settle(uuid,jsonb,jsonb) to service_role;
-- Only the trusted durable authority may call after freezing a zero-play match.
create function public.endzone_runtime_abort_unplayed(p_match uuid) returns boolean
language plpgsql security definer set search_path='' as $$
declare i endzone_private.endzone_match_invitations%rowtype;
begin
 select * into i from endzone_private.endzone_match_invitations where invitation_id=p_match;
 if not found or i.initialized_at is null or i.status<>'accepted' then raise exception 'MATCH_NOT_INITIALIZED';end if;
 return endzone_private.endzone_close_match_rosters(p_match,true);
end$$;
revoke all on function public.endzone_runtime_abort_unplayed(uuid) from public,anon,authenticated,service_role;
grant execute on function public.endzone_runtime_abort_unplayed(uuid) to service_role;
-- Recover only expired, never-acknowledged preparation. Serialize with prepare/ack
-- on the same franchise rows; an acknowledged match must never be unlocked here.
create function public.endzone_runtime_recover_preparation(p_match uuid) returns boolean
language plpgsql security definer set search_path='' as $$
declare i endzone_private.endzone_match_invitations%rowtype;m endzone_private.endzone_match_rosters%rowtype;
begin
 select * into i from endzone_private.endzone_match_invitations where invitation_id=p_match;
 if not found then raise exception 'MATCH_REQUIRED';end if;
 perform user_id from public.endzone_franchises where user_id in(i.home_user,i.away_user) order by user_id for update;
 select * into i from endzone_private.endzone_match_invitations where invitation_id=p_match for update;
 select * into m from endzone_private.endzone_match_rosters where match_id=p_match for update;
 if not found then return false;end if;
 if i.initialized_at is not null or i.status<>'accepted' or m.home_user<>i.home_user or m.away_user<>i.away_user then return false;end if;
 if i.expires_at>clock_timestamp() or m.captured_at>clock_timestamp()-interval '15 minutes' or m.status<>'locked' then return false;end if;
 return endzone_private.endzone_close_match_rosters(p_match,true);
end$$;
revoke all on function public.endzone_runtime_recover_preparation(uuid) from public,anon,authenticated,service_role;
grant execute on function public.endzone_runtime_recover_preparation(uuid) to service_role;

commit;
