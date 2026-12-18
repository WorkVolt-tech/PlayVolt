-- Background league runner (Step 37). After league-notices-staging (needs league-fixtures,
-- league-playoffs and career-runtime). Service-role only, called by the trusted scheduled
-- Worker through the isolated career DB bridge; never by browsers.
--  * endzone_runtime_league_due: fixtures past their deadline that nobody started (both
--    coaches absent) get the normal 15-minute start window opened with the same gate and
--    accept helpers as coach Ready; returns the matches to start and the home coach to pass
--    to the existing prepare/ack runtime (both sides then use the 45s AI fallback; either
--    coach can still join and take over).
--  * endzone_runtime_league_advance: runs the shared playoff advancement for every active
--    league, so the bracket moves on without anyone opening the League panel.
begin;
create function public.endzone_runtime_league_due(p_limit int default 10) returns jsonb
language plpgsql security definer set search_path='' as $$
declare c record;gate text;out jsonb:='[]';
begin
 if p_limit is null or p_limit not between 1 and 50 then raise exception 'INVALID_LIMIT';end if;
 -- One runner at a time; a concurrent tick simply returns nothing.
 if not pg_try_advisory_xact_lock(173902,37) then return out;end if;
 for c in
  select f.match_id,f.home_user,f.away_user from endzone_private.endzone_season_fixtures f
  join endzone_private.endzone_leagues l on l.season_id=f.season_id and l.status='started'
  left join endzone_private.endzone_match_invitations i on i.invitation_id=f.match_id
  left join endzone_private.endzone_match_rosters m on m.match_id=f.match_id
  where f.not_before<=clock_timestamp()
   and (m.match_id is null or (m.status='locked' and i.initialized_at is null))
   and endzone_private.endzone_league_fixture_deadline(f.match_id)<=clock_timestamp()
  order by endzone_private.endzone_league_fixture_deadline(f.match_id),f.match_id
 loop
  exit when jsonb_array_length(out)>=p_limit;
  begin
   perform user_id from public.endzone_franchises where user_id in(c.home_user,c.away_user) order by user_id for update;
   gate:=endzone_private.endzone_league_fixture_gate(c.match_id);
   if gate='open' then perform endzone_private.endzone_accept_league_fixture(c.match_id);gate:='accepted';end if;
   -- 'accepted': start window open (a late coach may have pressed Ready but not kicked off);
   -- 'locked': roster captured but never acknowledged. prepare/ack resume both safely.
   if gate in('accepted','locked') then
    out:=out||jsonb_build_array(jsonb_build_object('matchId',c.match_id,'coach',c.home_user));
   end if;
  exception when others then
   -- One unavailable fixture (e.g. a team busy in another match) must not stall the rest.
   null;
  end;
 end loop;
 return out;
end$$;

create function public.endzone_runtime_league_advance(p_limit int default 20) returns int
language plpgsql security definer set search_path='' as $$
declare l uuid;n int:=0;
begin
 if p_limit is null or p_limit not between 1 and 100 then raise exception 'INVALID_LIMIT';end if;
 if not pg_try_advisory_xact_lock(173902,38) then return 0;end if;
 for l in select league_id from endzone_private.endzone_leagues
  where status='started' and playoff_status is distinct from 'complete' and playoff_status is distinct from 'skipped'
  order by league_id limit p_limit
 loop
  begin perform endzone_private.endzone_advance_league_core(l);n:=n+1;exception when others then null;end;
 end loop;
 return n;
end$$;
revoke all on function public.endzone_runtime_league_due(int),public.endzone_runtime_league_advance(int) from public,anon,authenticated,service_role;
grant execute on function public.endzone_runtime_league_due(int),public.endzone_runtime_league_advance(int) to service_role;
commit;
