-- Step 113 (owner 2026-12-27 "Next", after the Step 112 report proposed it; part of "start working on your suggestions"):
-- coach-vs-coach league champions get a trophy and rings like the ZoneBowl, and a Trophy room lists every title.
-- * When a league crowns its champion (endzone_leagues.champion_user set by the playoffs), the champion's franchise gets
--   a league trophy (league name, final opponent and score) and a ring for the coach, every real athlete under contract
--   and every computer player on the roster. Once per league (trophy keyed by the league ID).
-- * No prize money or XP for league titles: two friends can make a 2-team league and trade titles, so only
--   cosmetic rewards here (ZoneBowl, against computer teams, keeps its prizes).
-- * The trophy case gives each trophy its title (league name, or the ZoneBowl league's name) and ring count; the
--   ZoneBowl panel keeps showing ZoneBowl titles only.
begin;
alter table endzone_private.endzone_trophies
 drop constraint endzone_trophies_kind_check,
 add constraint endzone_trophies_kind_check check(kind in('zonebowl','league')),
 add column title text check(title is null or char_length(title) between 1 and 60);
alter table endzone_private.endzone_rings
 drop constraint endzone_rings_kind_check,
 add constraint endzone_rings_kind_check check(kind in('zonebowl','league'));
-- ZoneBowl trophies won so far get their league's name.
update endzone_private.endzone_trophies t set title=endzone_private.endzone_zb_league_name(s.league) from endzone_private.endzone_zb_seasons s where t.kind='zonebowl' and s.season_id=t.season_id and t.title is null;

-- ZoneBowl trophies won from now on get their league's name too.
create function endzone_private.endzone_trophy_title() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if new.kind='zonebowl' and new.title is null then
  new.title:=(select endzone_private.endzone_zb_league_name(s.league) from endzone_private.endzone_zb_seasons s where s.season_id=new.season_id);
 end if;
 return new;
end$$;
create trigger endzone_trophy_title before insert on endzone_private.endzone_trophies for each row execute function endzone_private.endzone_trophy_title();

create function endzone_private.endzone_league_award() returns trigger
language plpgsql security definer set search_path='' as $$
declare u uuid:=new.champion_user;team text;coach_name text;fin record;opp uuid;score jsonb;
begin
 if u is null or old.champion_user is not null then return null;end if;
 if exists(select 1 from endzone_private.endzone_trophies where season_id=new.league_id) then return null;end if;
 select name into team from public.endzone_franchises where user_id=u;
 select name into coach_name from public.endzone_coaches where user_id=u;
 -- The final: the last playoff game, its last replay for the score.
 select g.match_id,f.home_user,f.away_user into fin from endzone_private.endzone_league_playoff_games g join endzone_private.endzone_season_fixtures f using(match_id)
  where g.league_id=new.league_id order by g.playoff_round desc limit 1;
 opp:=case when fin.home_user=u then fin.away_user else fin.home_user end;
 with recursive chain as(
  select match_id,0 depth from endzone_private.endzone_season_fixtures where match_id=fin.match_id
  union all select f.match_id,c.depth+1 from endzone_private.endzone_season_fixtures f join chain c on f.replay_of=c.match_id)
 select case when (p.final_match->'score') is null then null else jsonb_build_object(
   'you',(p.final_match->'score'->>case when lf.home_user=u then 'home' else 'away' end)::int,
   'them',(p.final_match->'score'->>case when lf.home_user=u then 'away' else 'home' end)::int) end into score
 from (select match_id from chain order by depth desc limit 1) l join endzone_private.endzone_season_fixtures lf using(match_id)
 left join endzone_private.endzone_registered_match_receipts p on p.match_id=l.match_id;
 insert into endzone_private.endzone_trophies(user_id,kind,season_id,team_name,opponent,score,title)
 values(u,'league',new.league_id,team,coalesce((select name from public.endzone_franchises where user_id=opp),'?'),coalesce(score,'{}'::jsonb),new.name);
 insert into endzone_private.endzone_rings(season_id,ring_key,kind,franchise_user,holder,player_name,team_name)
 values(new.league_id,'coach','league',u,'coach',coalesce(coach_name,team),team);
 insert into endzone_private.endzone_rings(season_id,ring_key,kind,franchise_user,holder,athlete_user,athlete_slot,player_name,position,team_name)
 select new.league_id,'a:'||ct.athlete_user||':'||ct.athlete_slot,'league',u,'athlete',ct.athlete_user,ct.athlete_slot,at.name,at.position,team
 from endzone_private.endzone_contracts ct join public.endzone_athletes at on at.user_id=ct.athlete_user and at.slot=ct.athlete_slot where ct.coach_user=u and ct.closed_at is null;
 insert into endzone_private.endzone_rings(season_id,ring_key,kind,franchise_user,holder,player_name,position,team_name)
 select new.league_id,'c:'||r.slot,'league',u,'computer',coalesce(r.name,r.position||' #'||r.slot),r.position,team from public.endzone_roster_players r
 where r.user_id=u and not exists(select 1 from endzone_private.endzone_contracts k where k.coach_user=u and k.roster_slot=r.slot and k.closed_at is null);
 return null;
end$$;
create trigger endzone_league_award after update of champion_user on endzone_private.endzone_leagues for each row execute function endzone_private.endzone_league_award();

create or replace function endzone_private.endzone_trophy_case() returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare u uuid:=endzone_private.recruitment_account();
begin
 return jsonb_build_object(
  'trophies',coalesce((select jsonb_agg(jsonb_build_object('kind',t.kind,'seasonId',t.season_id,'title',t.title,'team',t.team_name,'opponent',t.opponent,'score',t.score,'wonAt',t.won_at,
    'rings',(select count(*) from endzone_private.endzone_rings r where r.season_id=t.season_id)) order by t.won_at desc) from endzone_private.endzone_trophies t where t.user_id=u),'[]'::jsonb),
  'coachRings',(select count(*) from endzone_private.endzone_rings where franchise_user=u and holder='coach'),
  'athleteRings',coalesce((select jsonb_agg(jsonb_build_object('slot',r.athlete_slot,'player',r.player_name,'position',r.position,'team',r.team_name,'kind',r.kind,
    'title',(select t.title from endzone_private.endzone_trophies t where t.season_id=r.season_id),'wonAt',r.won_at) order by r.won_at desc) from endzone_private.endzone_rings r where r.athlete_user=u),'[]'::jsonb));
end$$;

create or replace function endzone_private.endzone_zb_overview()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare u uuid:=endzone_private.recruitment_account();s endzone_private.endzone_zb_seasons%rowtype;tc jsonb;lg jsonb;ct int;
begin
 if not exists(select 1 from public.endzone_franchises where user_id=u) then raise exception 'FRANCHISE_REQUIRED';end if;
 tc:=jsonb_build_object('trophies',coalesce((select jsonb_agg(jsonb_build_object('seasonId',t.season_id,'opponent',t.opponent,'score',t.score,'wonAt',t.won_at) order by t.won_at desc) from endzone_private.endzone_trophies t where t.user_id=u and t.kind='zonebowl'),'[]'::jsonb),
  'rings',(select count(*) from endzone_private.endzone_rings where franchise_user=u and holder='coach' and kind='zonebowl'));
 ct:=endzone_private.endzone_team_tier(endzone_private.endzone_coach_team_strength(u));
 lg:=(select jsonb_agg(jsonb_build_object('league',l,'name',endzone_private.endzone_zb_league_name(l),'tiers',to_jsonb(endzone_private.endzone_zb_league_tiers(l)),
   'multiplier',endzone_private.endzone_zb_league_multiplier(l),'open',l=6 or ct<=(endzone_private.endzone_zb_league_tiers(l))[2]+2) order by l) from generate_series(1,6) l);
 select * into s from endzone_private.endzone_zb_seasons where coach_user=u order by (status in('regular','playoffs')) desc,created_at desc limit 1;
 if not found then return jsonb_build_object('season',null,'titles',0,'tier',endzone_private.endzone_team_tier(endzone_private.endzone_coach_team_strength(u)),'trophyCase',tc,'leagues',lg);end if;
 return jsonb_build_object(
  'titles',(select count(*) from endzone_private.endzone_zb_seasons where coach_user=u and status='complete' and champion=u),
  'tier',endzone_private.endzone_team_tier(endzone_private.endzone_coach_team_strength(u)),
  'trophyCase',tc,'leagues',lg,
  'season',jsonb_build_object('seasonId',s.season_id,'status',s.status,'round',s.round_no,'coachTier',s.coach_tier,'awards',s.awards,'league',s.league,'leagueName',endzone_private.endzone_zb_league_name(s.league),
   'champion',case when s.champion is null then null else endzone_private.endzone_zb_team_json(s.champion,u) end,
   'standings',(select jsonb_agg(jsonb_build_object('team',endzone_private.endzone_zb_team_json(t.team,u),'seed',t.seed,'played',t.played,'wins',t.wins,'losses',t.losses,'pf',t.pf,'pa',t.pa) order by t.seed) from endzone_private.endzone_zb_standings(s.season_id) t),
   'fixtures',(select jsonb_agg(jsonb_build_object('matchId',f.match_id,'round',f.round_no,'playoffRound',f.playoff_round,'home',endzone_private.endzone_zb_team_json(f.home_id,u),'away',endzone_private.endzone_zb_team_json(f.away_id,u),
     'homeSeed',f.home_seed,'awaySeed',f.away_seed,'status',f.status,'score',case when f.status='settled' then jsonb_build_object('home',f.home_score,'away',f.away_score) end,
     'yours',u in(f.home_id,f.away_id),'cpuMatchId',f.cpu_match_id) order by f.round_no,(u in(f.home_id,f.away_id)) desc,f.match_id) from endzone_private.endzone_zb_fixtures f where f.season_id=s.season_id)));
end$function$;

revoke all on function endzone_private.endzone_league_award(),endzone_private.endzone_trophy_title() from public,anon,authenticated;
do $$begin if exists(select 1 from pg_roles where rolname='service_role') then
 execute 'revoke all on function endzone_private.endzone_league_award(),endzone_private.endzone_trophy_title() from service_role';
end if;end$$;
commit;
