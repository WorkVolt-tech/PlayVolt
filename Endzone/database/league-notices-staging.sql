-- League inbox notices (Step 36). After league-replays-staging (and the career
-- notification files). Forward-only, metadata-only payloads (team and league names,
-- seeds, rounds; never account IDs), deduplicated by event key, same private table and
-- read RPCs. Recipients are the franchise coaches involved and, from Step 38, every human
-- athlete contracted to those teams (endzone_notify_league_team).
begin;
alter table endzone_private.endzone_career_notifications
 drop constraint endzone_career_notifications_kind_check,
 add constraint endzone_career_notifications_kind_check check(kind in('application','application_status','contract_offer','offer_status','contract_signed','contract_closed','salary_paid','release_paid','match_invitation','invitation_status','match_result','athlete_match','renewal_offer','renewal_status','trade_completed','ai_payroll','ai_renewal','ai_offer','ai_signed','athlete_retired','ai_retired',
  'gear_offer','gear_offer_status','sponsor_signed','sponsor_bonus','sponsor_expired','lifestyle_signed','season_scheduled',
  'league_replay','league_void','playoff_berth','playoff_missed','playoff_eliminated','league_champion'));

-- Team-level league notices reach the coach and every human athlete contracted to that
-- team (Step 38). Athletes get their own key per athlete slot (one account can have up to
-- three athletes, possibly on the same team) plus their athlete and team names.
create function endzone_private.endzone_notify_league_team(p_team uuid,p_key text,p_kind text,p_payload jsonb) returns void
language plpgsql security definer set search_path='' as $$
declare c record;team text;
begin
 perform endzone_private.endzone_emit_career_notification(p_team,p_key,p_kind,p_payload);
 select name into team from public.endzone_franchises where user_id=p_team;
 for c in select ct.athlete_user,ct.athlete_slot,a.name from endzone_private.endzone_contracts ct
  join public.endzone_athletes a on a.user_id=ct.athlete_user and a.slot=ct.athlete_slot where ct.coach_user=p_team order by ct.athlete_user,ct.athlete_slot loop
  perform endzone_private.endzone_emit_career_notification(c.athlete_user,p_key||':athlete:'||c.athlete_slot,p_kind,
   p_payload||jsonb_build_object('athlete',true,'name',c.name,'team',team));
 end loop;
end$$;

create function endzone_private.endzone_league_name_for_season(p_season uuid) returns text
language sql stable security definer set search_path='' as $$
 select coalesce((select l.name from endzone_private.endzone_leagues l where l.season_id=p_season),(select s.name from endzone_private.endzone_league_seasons s where s.season_id=p_season))
$$;

-- Replay scheduled (new fixture with replay_of) and no-contest voided.
create function endzone_private.endzone_league_fixture_notice_trigger() returns trigger
language plpgsql security definer set search_path='' as $$
declare league text:=endzone_private.endzone_league_name_for_season(new.season_id);t uuid;rounds int;
begin
 if tg_op='INSERT' and new.replay_of is null then return null;end if; -- ordinary fixtures: no notice
 -- Bracket length for naming the playoff round (Quarterfinals/Semifinals/Final).
 if new.playoff_round is not null then
  select round(log(2,nullif(count(*),0)*2))::int into rounds from endzone_private.endzone_league_playoff_games g join endzone_private.endzone_season_fixtures x using(match_id) where x.season_id=new.season_id and g.playoff_round=1;
 end if;
 if tg_op='INSERT' then
  if new.replay_of is null then return null;end if;
  foreach t in array array[new.home_user,new.away_user] loop
   perform endzone_private.endzone_notify_league_team(t,'league-replay:'||new.match_id,'league_replay',jsonb_build_object('league',league,
    'opponent',(select name from public.endzone_franchises where user_id=case when t=new.home_user then new.away_user else new.home_user end),
    'home',t=new.home_user,'replayNo',new.replay_no,'playoffRound',new.playoff_round,'rounds',rounds,'opensAt',new.not_before));
  end loop;
 elsif new.no_contest_resolution='void' and old.no_contest_resolution is distinct from 'void' then
  foreach t in array array[new.home_user,new.away_user] loop
   perform endzone_private.endzone_notify_league_team(t,'league-void:'||new.match_id,'league_void',jsonb_build_object('league',league,
    'opponent',(select name from public.endzone_franchises where user_id=case when t=new.home_user then new.away_user else new.home_user end),'playoffRound',new.playoff_round,'rounds',rounds));
  end loop;
 end if;
 return null;
end$$;
create trigger endzone_notify_league_replay after insert on endzone_private.endzone_season_fixtures for each row execute function endzone_private.endzone_league_fixture_notice_trigger();
create trigger endzone_notify_league_void after update of no_contest_resolution on endzone_private.endzone_season_fixtures for each row execute function endzone_private.endzone_league_fixture_notice_trigger();

-- Bracket games: round 1 announces each berth; later rounds tell the losers of the two
-- feeder games they are out.
create function endzone_private.endzone_playoff_game_notice_trigger() returns trigger
language plpgsql security definer set search_path='' as $$
declare f endzone_private.endzone_season_fixtures%rowtype;league text;rounds int;feeder record;loser uuid;winner uuid;
begin
 select * into f from endzone_private.endzone_season_fixtures where match_id=new.match_id;
 select name into league from endzone_private.endzone_leagues where league_id=new.league_id;
 if new.playoff_round=1 then
  perform endzone_private.endzone_notify_league_team(f.home_user,'playoff-berth:'||new.league_id,'playoff_berth',jsonb_build_object('league',league,'seed',new.home_seed,'opponent',(select name from public.endzone_franchises where user_id=f.away_user),'opponentSeed',new.away_seed,'home',true));
  perform endzone_private.endzone_notify_league_team(f.away_user,'playoff-berth:'||new.league_id,'playoff_berth',jsonb_build_object('league',league,'seed',new.away_seed,'opponent',(select name from public.endzone_franchises where user_id=f.home_user),'opponentSeed',new.home_seed,'home',false));
  return null;
 end if;
 -- Total rounds = rounds so far + log2(games in this round × 2).
 select round(log(2,nullif(count(*),0)*2))::int+new.playoff_round-1 into rounds from endzone_private.endzone_league_playoff_games where league_id=new.league_id and playoff_round=new.playoff_round;
 for feeder in select g.match_id,x.home_user,x.away_user from endzone_private.endzone_league_playoff_games g join endzone_private.endzone_season_fixtures x using(match_id)
  where g.league_id=new.league_id and g.playoff_round=new.playoff_round-1 and g.slot in(2*new.slot,2*new.slot+1) loop
  winner:=endzone_private.endzone_playoff_winner(feeder.match_id);
  loser:=case when winner=feeder.home_user then feeder.away_user when winner=feeder.away_user then feeder.home_user end;
  if loser is not null then
   perform endzone_private.endzone_notify_league_team(loser,'playoff-out:'||new.league_id,'playoff_eliminated',jsonb_build_object('league',league,
    'by',(select name from public.endzone_franchises where user_id=winner),'playoffRound',new.playoff_round-1,'rounds',rounds));
  end if;
 end loop;
 return null;
end$$;
create trigger endzone_notify_playoff_games after insert on endzone_private.endzone_league_playoff_games for each row execute function endzone_private.endzone_playoff_game_notice_trigger();

-- League-level: missed the cut when playoffs start; champion (and the final's loser) at the end.
create function endzone_private.endzone_league_playoff_notice_trigger() returns trigger
language plpgsql security definer set search_path='' as $$
declare m record;champ text;fin record;rounds int;
begin
 if new.playoff_status='active' and old.playoff_status is null then
  for m in select user_id from endzone_private.endzone_league_members where league_id=new.league_id and not exists(
   select 1 from endzone_private.endzone_league_playoff_games g join endzone_private.endzone_season_fixtures f using(match_id) where g.league_id=new.league_id and g.playoff_round=1 and endzone_league_members.user_id in(f.home_user,f.away_user)) loop
   perform endzone_private.endzone_notify_league_team(m.user_id,'playoff-missed:'||new.league_id,'playoff_missed',jsonb_build_object('league',new.name,
    'field',(select count(*)*2 from endzone_private.endzone_league_playoff_games where league_id=new.league_id and playoff_round=1)));
  end loop;
 elsif new.champion_user is not null and old.champion_user is null then
  select name into champ from public.endzone_franchises where user_id=new.champion_user;
  select f.home_user,f.away_user,g.playoff_round into fin from endzone_private.endzone_league_playoff_games g join endzone_private.endzone_season_fixtures f using(match_id)
   where g.league_id=new.league_id order by g.playoff_round desc limit 1;
  rounds:=fin.playoff_round;
  perform endzone_private.endzone_notify_league_team(case when fin.home_user=new.champion_user then fin.away_user else fin.home_user end,'playoff-out:'||new.league_id,'playoff_eliminated',
   jsonb_build_object('league',new.name,'by',champ,'playoffRound',rounds,'rounds',rounds));
  for m in select user_id from endzone_private.endzone_league_members where league_id=new.league_id loop
   perform endzone_private.endzone_notify_league_team(m.user_id,'league-champion:'||new.league_id,'league_champion',jsonb_build_object('league',new.name,'champion',champ,'won',m.user_id=new.champion_user));
  end loop;
 end if;
 return null;
end$$;
create trigger endzone_notify_league_playoffs after update of playoff_status,champion_user on endzone_private.endzone_leagues for each row execute function endzone_private.endzone_league_playoff_notice_trigger();
revoke all on function endzone_private.endzone_notify_league_team(uuid,text,text,jsonb),endzone_private.endzone_league_name_for_season(uuid),endzone_private.endzone_league_fixture_notice_trigger(),endzone_private.endzone_playoff_game_notice_trigger(),endzone_private.endzone_league_playoff_notice_trigger() from public,anon,authenticated;
do $$begin if exists(select 1 from pg_roles where rolname='service_role') then
 execute 'revoke all on function endzone_private.endzone_notify_league_team(uuid,text,text,jsonb),endzone_private.endzone_league_name_for_season(uuid),endzone_private.endzone_league_fixture_notice_trigger(),endzone_private.endzone_playoff_game_notice_trigger(),endzone_private.endzone_league_playoff_notice_trigger() from service_role';
end if;end$$;
commit;
