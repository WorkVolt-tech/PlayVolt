-- League schedule and standings (Step 30): read-only owner view of trusted calendar data.
-- After league-rollover-staging and contract-expiry-staging. No writes, no new tables.
-- Teams are identified by the existing opaque recruitment_id, never by account ID.
-- Standings count only official regular-season results: settled roster lock with a verified receipt,
-- excluding medical no-contests. Order (provisional): win % (tie = half win),
-- point differential, points for, team name, team ID.
begin;
-- Playoff games live in the same season as later rounds; null = regular season.
alter table endzone_private.endzone_season_fixtures add column playoff_round int check(playoff_round between 1 and 4);
-- Medical no-contest replays (Step 35, league-replays-staging.sql): a replay points at the
-- fixture it replaces; the replaced fixture records whether it was replayed or voided.
alter table endzone_private.endzone_season_fixtures
 add column replay_of uuid unique references endzone_private.endzone_season_fixtures(match_id) on delete restrict,
 add column replay_no int not null default 0 check(replay_no between 0 and 2),
 add column no_contest_resolution text check(no_contest_resolution in('replay','void')),
 add constraint endzone_season_fixtures_replay_chk check((replay_of is null)=(replay_no=0));
-- Extension point: extra fields for the caller's own fixtures (league-fixtures-staging replaces it).
create function endzone_private.endzone_league_fixture_extra(p_match uuid,p_viewer uuid) returns jsonb
language sql stable security definer set search_path='' as $$select '{}'::jsonb$$;
revoke all on function endzone_private.endzone_league_fixture_extra(uuid,uuid) from public,anon,authenticated;
create function endzone_private.endzone_league_overview(p_season uuid default null) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare u uuid:=endzone_private.recruitment_account();mine uuid[];sid uuid;s endzone_private.endzone_league_seasons%rowtype;seasons jsonb;teams jsonb;fixtures jsonb;standings jsonb;
begin
 if not exists(select 1 from public.endzone_accounts where user_id=u) then raise exception 'CAREER_REQUIRED';end if;
 -- A coach follows their franchise; an athlete follows every team holding an active contract.
 select coalesce(array_agg(distinct t),'{}') into mine from (
  select user_id t from public.endzone_franchises where user_id=u
  union select coach_user from endzone_private.endzone_contracts where athlete_user=u and closed_at is null
 ) x;
 select coalesce(jsonb_agg(jsonb_build_object('id',v.season_id,'name',v.name,'completed',v.completed_at is not null) order by v.created_at desc,v.season_id),'[]'::jsonb) into seasons
 from (select l.* from endzone_private.endzone_league_seasons l
  where exists(select 1 from endzone_private.endzone_season_fixtures f where f.season_id=l.season_id and (f.home_user=any(mine) or f.away_user=any(mine)))
  order by l.created_at desc,l.season_id limit 12) v;
 if p_season is null then
  -- Default: the newest unfinished season, else the newest finished one.
  select (x->>'id')::uuid into sid from jsonb_array_elements(seasons) with ordinality e(x,i) order by (x->>'completed')::boolean,i limit 1;
 else
  -- Only seasons involving the caller's teams are visible.
  if not exists(select 1 from endzone_private.endzone_season_fixtures f where f.season_id=p_season and (f.home_user=any(mine) or f.away_user=any(mine))) then raise exception 'SEASON_REQUIRED';end if;
  sid:=p_season;
 end if;
 if sid is null then return jsonb_build_object('seasons','[]'::jsonb,'season',null,'teams','[]'::jsonb,'fixtures','[]'::jsonb,'standings','[]'::jsonb);end if;
 select * into s from endzone_private.endzone_league_seasons where season_id=sid;
 with members as (
  select distinct t team from endzone_private.endzone_season_fixtures f cross join lateral unnest(array[f.home_user,f.away_user]) t where f.season_id=sid
 ), games as (
  select f.match_id,f.round_no,f.not_before,f.home_user,f.away_user,f.playoff_round,f.replay_of,f.no_contest_resolution,r.status roster_status,p.final_match,
   case when r.match_id is null then 'scheduled' when r.status='locked' then 'live' when r.status='aborted' then 'postponed'
    when p.match_id is null then 'live' when coalesce((p.final_match->>'medicalNoContest')::boolean,false) then 'noContest' else 'final' end status
  from endzone_private.endzone_season_fixtures f
  left join endzone_private.endzone_match_rosters r on r.match_id=f.match_id
  left join endzone_private.endzone_registered_match_receipts p on p.match_id=f.match_id and r.status='settled'
  where f.season_id=sid
 ), results as (
  select home_user team,(final_match->'score'->>'home')::int pf,(final_match->'score'->>'away')::int pa from games where status='final' and playoff_round is null
  union all select away_user,(final_match->'score'->>'away')::int,(final_match->'score'->>'home')::int from games where status='final' and playoff_round is null
 ), table_rows as (
  select m.team,fr.recruitment_id id,fr.name,fr.color,count(r.team) played,count(*) filter(where r.pf>r.pa) wins,count(*) filter(where r.pf<r.pa) losses,count(*) filter(where r.pf=r.pa) ties,
   coalesce(sum(r.pf),0) pf,coalesce(sum(r.pa),0) pa
  from members m join public.endzone_franchises fr on fr.user_id=m.team left join results r on r.team=m.team
  group by m.team,fr.recruitment_id,fr.name,fr.color
 ), ranked as (
  select t.*,case when played=0 then 0 else ((wins*2+ties)*500/played) end pct_milli,
   row_number() over(order by case when played=0 then 0 else (wins*2+ties)::numeric/(2*played) end desc,pf-pa desc,pf desc,name,id) rank
  from table_rows t
 )
 select
  (select jsonb_agg(jsonb_build_object('id',id,'name',name,'color',color,'mine',team=any(mine)) order by name,id) from ranked),
  (select jsonb_agg(jsonb_build_object('rank',rank,'id',id,'played',played,'wins',wins,'losses',losses,'ties',ties,'pointsFor',pf,'pointsAgainst',pa,'pctMilli',pct_milli) order by rank) from ranked),
  (select coalesce(jsonb_agg(case when g.home_user=u or g.away_user=u then endzone_private.endzone_league_fixture_extra(g.match_id,u) else '{}'::jsonb end||jsonb_build_object('round',g.round_no,'notBefore',g.not_before,
    'home',(select recruitment_id from public.endzone_franchises where user_id=g.home_user),'away',(select recruitment_id from public.endzone_franchises where user_id=g.away_user),
    'status',g.status,'mine',g.home_user=any(mine) or g.away_user=any(mine),
    'homeScore',case when g.status='final' then (g.final_match->'score'->>'home')::int end,
    'awayScore',case when g.status='final' then (g.final_match->'score'->>'away')::int end,
    'forfeit',g.status='final' and g.final_match ? 'forfeit','playoffRound',g.playoff_round,'replay',g.replay_of is not null,'resolution',case when g.status='noContest' then g.no_contest_resolution end) order by g.round_no,g.not_before,g.match_id),'[]'::jsonb) from games g)
 into teams,standings,fixtures;
 return jsonb_build_object('seasons',seasons,'season',jsonb_build_object('id',s.season_id,'name',s.name,'completed',s.completed_at is not null),
  'teams',coalesce(teams,'[]'::jsonb),'fixtures',fixtures,'standings',coalesce(standings,'[]'::jsonb));
end$$;
create function public.endzone_league_overview(p_season uuid default null) returns jsonb language sql stable security invoker set search_path='' as $$select endzone_private.endzone_league_overview(p_season)$$;
revoke all on function endzone_private.endzone_league_overview(uuid),public.endzone_league_overview(uuid) from public,anon,authenticated;
grant execute on function endzone_private.endzone_league_overview(uuid),public.endzone_league_overview(uuid) to authenticated;
commit;
