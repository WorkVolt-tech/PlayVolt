-- League playoffs (Step 34). After league-fixtures-staging (which needs league-schedule and
-- league-scheduler). When every regular-season fixture has an official result the top
-- seeds enter a fixed single-elimination bracket; each playoff round is appended to the
-- same season as ordinary fixtures (later round numbers, playoff_round set), so the
-- ready/deadline handshake, roster capture guard, settlement, season completion and
-- rollover payroll all apply unchanged. Advancement is idempotent and runs on demand.
begin;
create table endzone_private.endzone_league_playoff_games(
 match_id uuid primary key references endzone_private.endzone_season_fixtures(match_id) on delete cascade,
 league_id uuid not null references endzone_private.endzone_leagues(league_id) on delete cascade,
 playoff_round int not null check(playoff_round between 1 and 4),
 slot int not null check(slot>=0),
 home_seed int not null check(home_seed>=1),
 away_seed int not null check(away_seed>=1),
 unique(league_id,playoff_round,slot)
);
alter table endzone_private.endzone_league_playoff_games enable row level security;
revoke all on endzone_private.endzone_league_playoff_games from public,anon,authenticated;

-- Regular-season ranking with the overview's order: win % (tie = half), point
-- differential, points for, team name, recruitment ID. Official results only.
create function endzone_private.endzone_league_regular_ranking(p_season uuid) returns table(team uuid,seed int)
language sql stable security definer set search_path='' as $$
 with members as (
  select distinct t team from endzone_private.endzone_season_fixtures f cross join lateral unnest(array[f.home_user,f.away_user]) t where f.season_id=p_season and f.playoff_round is null
 ), results as (
  select f.home_user team,(p.final_match->'score'->>'home')::int pf,(p.final_match->'score'->>'away')::int pa
  from endzone_private.endzone_season_fixtures f join endzone_private.endzone_match_rosters r using(match_id) join endzone_private.endzone_registered_match_receipts p using(match_id)
  where f.season_id=p_season and f.playoff_round is null and r.status='settled' and not coalesce((p.final_match->>'medicalNoContest')::boolean,false)
  union all
  select f.away_user,(p.final_match->'score'->>'away')::int,(p.final_match->'score'->>'home')::int
  from endzone_private.endzone_season_fixtures f join endzone_private.endzone_match_rosters r using(match_id) join endzone_private.endzone_registered_match_receipts p using(match_id)
  where f.season_id=p_season and f.playoff_round is null and r.status='settled' and not coalesce((p.final_match->>'medicalNoContest')::boolean,false)
 ), t as (
  select m.team,fr.name,fr.recruitment_id,count(r.team) played,count(*) filter(where r.pf>r.pa) w,count(*) filter(where r.pf=r.pa) ties,coalesce(sum(r.pf),0) pf,coalesce(sum(r.pa),0) pa
  from members m join public.endzone_franchises fr on fr.user_id=m.team left join results r on r.team=m.team group by m.team,fr.name,fr.recruitment_id
 )
 select team,(row_number() over(order by case when played=0 then 0 else (w*2+ties)::numeric/(2*played) end desc,pf-pa desc,pf desc,name,recruitment_id))::int from t
$$;

-- Official result of one fixture: winner, or null when not yet decided. A medical
-- no-contest in the playoffs sends the better seed through (provisional).
create function endzone_private.endzone_playoff_winner(p_match uuid) returns uuid
language sql stable security definer set search_path='' as $$
 select case when coalesce((p.final_match->>'medicalNoContest')::boolean,false) then case when g.home_seed<g.away_seed then f.home_user else f.away_user end
  when (p.final_match->'score'->>'home')::int>(p.final_match->'score'->>'away')::int then f.home_user
  when (p.final_match->'score'->>'away')::int>(p.final_match->'score'->>'home')::int then f.away_user end
 from endzone_private.endzone_season_fixtures f join endzone_private.endzone_league_playoff_games g using(match_id)
 join endzone_private.endzone_match_rosters r using(match_id) join endzone_private.endzone_registered_match_receipts p using(match_id)
 where f.match_id=p_match and r.status='settled'
$$;

-- Trusted core (no caller identity): the member-facing RPC below and the background
-- league runner (league-runner-staging.sql) share it, so both advance identically.
create function endzone_private.endzone_advance_league_core(p_league uuid) returns void
language plpgsql security definer set search_path='' as $$
declare l endzone_private.endzone_leagues%rowtype;s endzone_private.endzone_league_seasons%rowtype;
 field int;teams int;cur int;base int;next_round int;last_round int;n int;i int;w1 uuid;w2 uuid;s1 int;s2 int;mid uuid;
 seeds uuid[];order8 int[]:=array[1,8,4,5,3,6,2,7];order4 int[]:=array[1,4,2,3];pairs int[];
begin
 select * into l from endzone_private.endzone_leagues where league_id=p_league for update;
 if not found then raise exception 'LEAGUE_REQUIRED';end if;
 if l.status<>'started' or l.playoff_status in('complete','skipped') then return;end if;
 select * into s from endzone_private.endzone_league_seasons where season_id=l.season_id;
 select max(round_no) into base from endzone_private.endzone_season_fixtures where season_id=s.season_id and playoff_round is null;
 if l.playoff_status is null then
  -- Every regular-season fixture needs an official (settled, verified) result first.
  if exists(select 1 from endzone_private.endzone_season_fixtures f where f.season_id=s.season_id and f.playoff_round is null and not exists(
   select 1 from endzone_private.endzone_match_rosters r join endzone_private.endzone_registered_match_receipts p using(match_id) where r.match_id=f.match_id and r.status='settled'))
  then return;end if;
  select count(*) into teams from endzone_private.endzone_league_members where league_id=p_league;
  field:=endzone_private.endzone_playoff_size(teams);
  if field<2 or clock_timestamp()>=(select ends_at from endzone_private.endzone_world_years where year_no=s.world_year) then
   update endzone_private.endzone_leagues set playoff_status='skipped' where league_id=p_league;
   return;
  end if;
  select array_agg(team order by seed) into seeds from endzone_private.endzone_league_regular_ranking(s.season_id) where seed<=field;
  pairs:=case field when 8 then order8 when 4 then order4 else array[1,2] end;
  for i in 0..field/2-1 loop
   s1:=pairs[2*i+1];s2:=pairs[2*i+2];mid:=gen_random_uuid();
   insert into endzone_private.endzone_season_fixtures(match_id,season_id,round_no,not_before,home_user,away_user,playoff_round)
   values(mid,s.season_id,base+1,clock_timestamp(),seeds[s1],seeds[s2],1);
   insert into endzone_private.endzone_league_playoff_games(match_id,league_id,playoff_round,slot,home_seed,away_seed) values(mid,p_league,1,i,s1,s2);
  end loop;
  update endzone_private.endzone_leagues set playoff_status='active' where league_id=p_league;
  return;
 end if;
 -- Active: move on once every game of the latest playoff round has a winner.
 select max(playoff_round) into cur from endzone_private.endzone_league_playoff_games where league_id=p_league;
 if exists(select 1 from endzone_private.endzone_league_playoff_games g where g.league_id=p_league and g.playoff_round=cur and endzone_private.endzone_playoff_winner(g.match_id) is null)
 then return;end if;
 select count(*) into n from endzone_private.endzone_league_playoff_games where league_id=p_league and playoff_round=cur;
 if n=1 then
  update endzone_private.endzone_leagues set playoff_status='complete',champion_user=(select endzone_private.endzone_playoff_winner(match_id) from endzone_private.endzone_league_playoff_games where league_id=p_league and playoff_round=cur)
  where league_id=p_league;
  return;
 end if;
 next_round:=cur+1;
 -- After every existing fixture (including any replays), so each team's closing fixture stays unique.
 select max(round_no) into last_round from endzone_private.endzone_season_fixtures where season_id=s.season_id;
 for i in 0..n/2-1 loop
  -- Fixed bracket: winners of adjacent slots meet; the better seed is at home.
  select endzone_private.endzone_playoff_winner(g.match_id),case when endzone_private.endzone_playoff_winner(g.match_id)=f.home_user then g.home_seed else g.away_seed end into w1,s1
  from endzone_private.endzone_league_playoff_games g join endzone_private.endzone_season_fixtures f using(match_id) where g.league_id=p_league and g.playoff_round=cur and g.slot=2*i;
  select endzone_private.endzone_playoff_winner(g.match_id),case when endzone_private.endzone_playoff_winner(g.match_id)=f.home_user then g.home_seed else g.away_seed end into w2,s2
  from endzone_private.endzone_league_playoff_games g join endzone_private.endzone_season_fixtures f using(match_id) where g.league_id=p_league and g.playoff_round=cur and g.slot=2*i+1;
  mid:=gen_random_uuid();
  insert into endzone_private.endzone_season_fixtures(match_id,season_id,round_no,not_before,home_user,away_user,playoff_round)
  values(mid,s.season_id,last_round+1,clock_timestamp(),case when s1<s2 then w1 else w2 end,case when s1<s2 then w2 else w1 end,next_round);
  insert into endzone_private.endzone_league_playoff_games(match_id,league_id,playoff_round,slot,home_seed,away_seed) values(mid,p_league,next_round,i,least(s1,s2),greatest(s1,s2));
 end loop;
 return;
end$$;
create function endzone_private.endzone_advance_league(p_league uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare u uuid:=endzone_private.recruitment_account();
begin
 if not exists(select 1 from endzone_private.endzone_league_members where league_id=p_league and user_id=u) then raise exception 'LEAGUE_REQUIRED';end if;
 perform endzone_private.endzone_advance_league_core(p_league);
 return endzone_private.endzone_league_snapshot();
end$$;
create function public.endzone_advance_league(p_league uuid) returns jsonb language sql security invoker set search_path='' as $$select endzone_private.endzone_advance_league(p_league)$$;
revoke all on function endzone_private.endzone_league_regular_ranking(uuid),endzone_private.endzone_playoff_winner(uuid),endzone_private.endzone_advance_league_core(uuid),endzone_private.endzone_advance_league(uuid),public.endzone_advance_league(uuid) from public,anon,authenticated;
grant execute on function endzone_private.endzone_advance_league(uuid),public.endzone_advance_league(uuid) to authenticated;
do $$begin if exists(select 1 from pg_roles where rolname='service_role') then
 execute 'revoke all on endzone_private.endzone_league_playoff_games from service_role';
 execute 'revoke all on function endzone_private.endzone_advance_league_core(uuid) from service_role';
end if;end$$;
commit;
