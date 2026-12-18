-- Medical no-contest replays (Step 35). After league-playoffs-staging. A settled league
-- fixture that ended in a medical no-contest gets a replay: the same home/away teams,
-- appended after every existing fixture of the season (a makeup game) and opening no
-- earlier than either team's last scheduled game (so it never shortens an earlier game's
-- deadline). Up to two replays per fixture; after
-- that, or when no replay can be played inside the open world year (or the season is
-- already complete/rolled over), the fixture is voided: no result, and it no longer
-- blocks rollover. Replays are ordinary fixtures, so ready/deadline, capture order,
-- settlement, standings and rollover payroll apply unchanged.
begin;
create function endzone_private.endzone_schedule_fixture_replay(p_match uuid) returns uuid
language plpgsql security definer set search_path='' as $$
declare f endzone_private.endzone_season_fixtures%rowtype;s endzone_private.endzone_league_seasons%rowtype;
 opens timestamptz;year_end timestamptz;next_round int;mid uuid;
begin
 select * into f from endzone_private.endzone_season_fixtures where match_id=p_match for update;
 if not found or f.no_contest_resolution is not null then return null;end if;
 -- Needs both the settled roster and the verified receipt; whichever arrives second schedules.
 if not exists(select 1 from endzone_private.endzone_match_rosters r join endzone_private.endzone_registered_match_receipts p using(match_id)
  where r.match_id=p_match and r.status='settled' and coalesce((p.final_match->>'medicalNoContest')::boolean,false)) then return null;end if;
 select * into s from endzone_private.endzone_league_seasons where season_id=f.season_id;
 select max(round_no)+1 into next_round from endzone_private.endzone_season_fixtures where season_id=f.season_id;
 select greatest(clock_timestamp(),max(x.not_before)) into opens from endzone_private.endzone_season_fixtures x
  where x.season_id=f.season_id and (x.home_user in(f.home_user,f.away_user) or x.away_user in(f.home_user,f.away_user));
 select y.ends_at into year_end from endzone_private.endzone_world_years y where y.year_no=s.world_year and y.closed_at is null;
 if f.replay_no>=2 or s.completed_at is not null or next_round>64 or year_end is null or opens>=year_end
  or exists(select 1 from endzone_private.endzone_league_rollovers r where r.season_id=f.season_id) then
  update endzone_private.endzone_season_fixtures set no_contest_resolution='void' where match_id=p_match;
  return null;
 end if;
 mid:=gen_random_uuid();
 begin
  insert into endzone_private.endzone_season_fixtures(match_id,season_id,round_no,not_before,home_user,away_user,playoff_round,replay_of,replay_no)
  values(mid,f.season_id,next_round,opens,f.home_user,f.away_user,f.playoff_round,p_match,f.replay_no+1);
 exception when others then
  -- Never fail the settlement of a real match over scheduling; the game is voided instead.
  update endzone_private.endzone_season_fixtures set no_contest_resolution='void' where match_id=p_match;
  return null;
 end;
 update endzone_private.endzone_season_fixtures set no_contest_resolution='replay' where match_id=p_match;
 return mid;
end$$;

create function endzone_private.endzone_replay_after_settle() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if new.status='settled' and old.status is distinct from 'settled' then perform endzone_private.endzone_schedule_fixture_replay(new.match_id);end if;
 return null;
end$$;
create trigger endzone_replay_after_settle after update of status on endzone_private.endzone_match_rosters for each row execute function endzone_private.endzone_replay_after_settle();
create function endzone_private.endzone_replay_after_receipt() returns trigger
language plpgsql security definer set search_path='' as $$
begin perform endzone_private.endzone_schedule_fixture_replay(new.match_id);return null;end$$;
create trigger endzone_replay_after_receipt after insert on endzone_private.endzone_registered_match_receipts for each row execute function endzone_private.endzone_replay_after_receipt();

-- Playoff winner follows the replay chain; only a voided no-contest falls back to seeding.
create or replace function endzone_private.endzone_playoff_winner(p_match uuid) returns uuid
language sql stable security definer set search_path='' as $$
 with recursive chain as (
  select match_id,0 depth from endzone_private.endzone_season_fixtures where match_id=p_match
  union all select f.match_id,c.depth+1 from endzone_private.endzone_season_fixtures f join chain c on f.replay_of=c.match_id
 ), last as (select match_id from chain order by depth desc limit 1)
 select case when coalesce((p.final_match->>'medicalNoContest')::boolean,false) then
   case when f.no_contest_resolution='void' then case when g.home_seed<g.away_seed then f.home_user else f.away_user end end
  when (p.final_match->'score'->>'home')::int>(p.final_match->'score'->>'away')::int then f.home_user
  when (p.final_match->'score'->>'away')::int>(p.final_match->'score'->>'home')::int then f.away_user end
 from last join endzone_private.endzone_season_fixtures f using(match_id)
 join endzone_private.endzone_league_playoff_games g on g.match_id=p_match
 join endzone_private.endzone_match_rosters r on r.match_id=f.match_id join endzone_private.endzone_registered_match_receipts p on p.match_id=f.match_id
 where r.status='settled'
$$;

-- Rollover waits only for no-contests that are neither replayed nor voided.
create or replace function endzone_private.endzone_season_no_contest_unresolved(p_season uuid) returns boolean
language sql stable security definer set search_path='' as $$
 select exists(select 1 from endzone_private.endzone_season_fixtures f join endzone_private.endzone_registered_match_receipts m using(match_id)
 where f.season_id=p_season and m.final_match->'medicalNoContest'='true'::jsonb and f.no_contest_resolution is null)
$$;
revoke all on function endzone_private.endzone_schedule_fixture_replay(uuid),endzone_private.endzone_replay_after_settle(),endzone_private.endzone_replay_after_receipt(),
endzone_private.endzone_playoff_winner(uuid),endzone_private.endzone_season_no_contest_unresolved(uuid) from public,anon,authenticated;
do $$begin if exists(select 1 from pg_roles where rolname='service_role') then
 execute 'revoke all on function endzone_private.endzone_schedule_fixture_replay(uuid),endzone_private.endzone_replay_after_settle(),endzone_private.endzone_replay_after_receipt() from service_role';
end if;end$$;
commit;
