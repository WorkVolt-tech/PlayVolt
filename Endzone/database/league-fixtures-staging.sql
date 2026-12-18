-- Playable league fixtures (Step 32). After league-scheduler-staging, match-invitations-staging
-- and career-runtime-staging. A scheduled league game becomes a normal accepted career
-- match whose invitation ID IS the fixture's match ID, so the existing start, runtime,
-- settlement, receipts and the calendar's fixture guard all apply unchanged.
-- Flow: each coach taps Ready once the round is open; when both are ready within 15
-- minutes the server records an accepted invitation with the usual 15-minute start window.
-- Deadline (Step 33): after a fixture's deadline one ready coach is enough; the absent
-- coach's side is called by the runtime's existing AI fallback, so the game is still a real
-- settled match and season completion, payroll and rollover work unchanged.
begin;
create table endzone_private.endzone_league_fixture_ready(
 match_id uuid not null references endzone_private.endzone_season_fixtures(match_id) on delete cascade,
 user_id uuid not null references public.endzone_franchises(user_id) on delete cascade,
 ready_at timestamptz not null default clock_timestamp(),
 primary key(match_id,user_id)
);
alter table endzone_private.endzone_league_fixture_ready enable row level security;
revoke all on endzone_private.endzone_league_fixture_ready from public,anon,authenticated;

-- Provisional: 24 hours after the round opens, but never after either team's next fixture
-- opens or the open world year ends.
create function endzone_private.endzone_league_fixture_deadline(p_match uuid) returns timestamptz
language sql stable security definer set search_path='' as $$
 select least(f.not_before+interval '24 hours',
  coalesce((select min(n.not_before) from endzone_private.endzone_season_fixtures n where n.season_id=f.season_id and n.round_no>f.round_no
   and (n.home_user in(f.home_user,f.away_user) or n.away_user in(f.home_user,f.away_user))),'infinity'::timestamptz),
  coalesce((select y.ends_at from endzone_private.endzone_world_years y where y.closed_at is null and f.not_before>=y.starts_at and f.not_before<y.ends_at),'infinity'::timestamptz))
 from endzone_private.endzone_season_fixtures f where f.match_id=p_match
$$;

-- Per-viewer play state, merged into the caller's own fixtures by endzone_league_overview.
create or replace function endzone_private.endzone_league_fixture_extra(p_match uuid,p_viewer uuid) returns jsonb
language sql stable security definer set search_path='' as $$
 select jsonb_build_object('matchId',f.match_id,'deadline',endzone_private.endzone_league_fixture_deadline(f.match_id),
  'readyMe',exists(select 1 from endzone_private.endzone_league_fixture_ready r where r.match_id=f.match_id and r.user_id=p_viewer and r.ready_at>clock_timestamp()-interval '15 minutes'),
  'readyOpponent',exists(select 1 from endzone_private.endzone_league_fixture_ready r where r.match_id=f.match_id and r.user_id<>p_viewer and r.ready_at>clock_timestamp()-interval '15 minutes'),
  'startable',exists(select 1 from endzone_private.endzone_match_invitations i left join endzone_private.endzone_match_rosters m on m.match_id=i.invitation_id
   where i.invitation_id=f.match_id and i.status='accepted' and ((m.match_id is null and i.expires_at>clock_timestamp()) or m.status='locked')))
 from endzone_private.endzone_season_fixtures f where f.match_id=p_match and p_viewer in(f.home_user,f.away_user)
$$;

-- Shared by coach Ready and the background league runner. Callers hold both franchise
-- locks. Gate result: 'open' (may be accepted), 'accepted' (unexpired start window),
-- 'locked' (roster captured, match starting) or an error code.
create function endzone_private.endzone_league_fixture_gate(p_match uuid) returns text
language plpgsql security definer set search_path='' as $$
declare f endzone_private.endzone_season_fixtures%rowtype;m endzone_private.endzone_match_rosters%rowtype;inv endzone_private.endzone_match_invitations%rowtype;
begin
 select * into f from endzone_private.endzone_season_fixtures where match_id=p_match;
 if not found then return 'FIXTURE_REQUIRED';end if;
 if (select completed_at from endzone_private.endzone_league_seasons where season_id=f.season_id) is not null then return 'SEASON_COMPLETED';end if;
 select * into m from endzone_private.endzone_match_rosters where match_id=p_match;
 if found then return case when m.status='locked' then 'locked' else 'FIXTURE_CLOSED' end;end if;
 if f.not_before>clock_timestamp() then return 'FIXTURE_NOT_OPEN';end if;
 if exists(select 1 from endzone_private.endzone_season_fixtures e where e.season_id=f.season_id and e.round_no<f.round_no
  and (e.home_user in(f.home_user,f.away_user) or e.away_user in(f.home_user,f.away_user))
  and not exists(select 1 from endzone_private.endzone_match_rosters r join endzone_private.endzone_registered_match_receipts p using(match_id) where r.match_id=e.match_id and r.status='settled'))
 then return 'EARLIER_FIXTURE_REQUIRED';end if;
 select * into inv from endzone_private.endzone_match_invitations where invitation_id=p_match for update;
 if found and inv.status='accepted' and inv.expires_at>clock_timestamp() then return 'accepted';end if;
 return 'open';
end$$;
-- Opens the normal 15-minute start window (accepted invitation with the fixture ID).
create function endzone_private.endzone_accept_league_fixture(p_match uuid) returns void
language plpgsql security definer set search_path='' as $$
declare f endzone_private.endzone_season_fixtures%rowtype;
begin
 select * into f from endzone_private.endzone_season_fixtures where match_id=p_match;
 perform endzone_private.endzone_check_challenge_available(f.home_user,f.away_user,p_match);
 if exists(select 1 from endzone_private.endzone_match_invitations where invitation_id=p_match) then
  -- An earlier window lapsed without kickoff; reopen it rather than creating a second row.
  update endzone_private.endzone_match_invitations set status='accepted',accepted_at=clock_timestamp(),expires_at=clock_timestamp()+interval '15 minutes',resolved_at=clock_timestamp(),initialized_at=null where invitation_id=p_match;
 else
  insert into endzone_private.endzone_match_invitations(invitation_id,home_user,away_user,status,accepted_at,expires_at,resolved_at)
  values(p_match,f.home_user,f.away_user,'accepted',clock_timestamp(),clock_timestamp()+interval '15 minutes',clock_timestamp());
 end if;
end$$;
create function endzone_private.endzone_ready_league_fixture(p_match uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare u uuid:=endzone_private.recruitment_account();f endzone_private.endzone_season_fixtures%rowtype;other uuid;gate text;
begin
 select * into f from endzone_private.endzone_season_fixtures where match_id=p_match;
 if not found or u not in(f.home_user,f.away_user) then raise exception 'FIXTURE_REQUIRED';end if;
 other:=case when u=f.home_user then f.away_user else f.home_user end;
 -- Same franchise lock order as the challenge flow.
 perform user_id from public.endzone_franchises where user_id in(f.home_user,f.away_user) order by user_id for update;
 gate:=endzone_private.endzone_league_fixture_gate(p_match);
 if gate in('locked','accepted') then return endzone_private.endzone_league_fixture_extra(p_match,u);end if;
 if gate<>'open' then raise exception '%',gate;end if;
 insert into endzone_private.endzone_league_fixture_ready(match_id,user_id) values(p_match,u)
 on conflict(match_id,user_id) do update set ready_at=clock_timestamp();
 if exists(select 1 from endzone_private.endzone_league_fixture_ready where match_id=p_match and user_id=other and ready_at>clock_timestamp()-interval '15 minutes')
  or clock_timestamp()>=endzone_private.endzone_league_fixture_deadline(p_match) then
  -- Both coaches are here, or the deadline passed and the absent side will be AI-coached:
  -- open the normal 15-minute start window.
  perform endzone_private.endzone_accept_league_fixture(p_match);
  delete from endzone_private.endzone_league_fixture_ready where match_id=p_match;
 end if;
 return endzone_private.endzone_league_fixture_extra(p_match,u);
end$$;
create function public.endzone_ready_league_fixture(p_match uuid) returns jsonb language sql security invoker set search_path='' as $$select endzone_private.endzone_ready_league_fixture(p_match)$$;
revoke all on function endzone_private.endzone_league_fixture_gate(uuid),endzone_private.endzone_accept_league_fixture(uuid),endzone_private.endzone_league_fixture_deadline(uuid),endzone_private.endzone_league_fixture_extra(uuid,uuid),endzone_private.endzone_ready_league_fixture(uuid),public.endzone_ready_league_fixture(uuid) from public,anon,authenticated;
grant execute on function endzone_private.endzone_ready_league_fixture(uuid),public.endzone_ready_league_fixture(uuid) to authenticated;
do $$begin if exists(select 1 from pg_roles where rolname='service_role') then
 execute 'revoke all on endzone_private.endzone_league_fixture_ready from service_role';
end if;end$$;
commit;
