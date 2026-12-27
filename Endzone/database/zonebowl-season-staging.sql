-- Step 109 (owner 2026-12-27: "start working on your suggestions" — computer teams fill a league so a coach can play
-- for the ZoneBowl now). A solo ZoneBowl season: the coach and 7 computer teams near his tier.
-- * Regular season: round robin, 7 rounds of 4 games (each team plays each other once). Standings: win %, point
--   difference, points for. Then the top 4 play semi-finals (1 v 4, 2 v 3) and the ZoneBowl final. A season the coach
--   misses the playoffs in is still played to a champion.
-- * The coach's games are computer matches (endzone_cpu_matches, Step 108): he plays them whenever he wants; a game
--   is linked to its fixture by cpu_match_id and recorded by a trigger when the computer match settles. He is the home
--   team in his games (computer matches have the coach at home).
-- * Computer-vs-computer games are real matches: the background league runner starts each due one in the registered
--   match room (both sides AI-coached, the full engine), and the room settles it through endzone_runtime_settle like
--   any other match. Their players get health, injuries, match XP and growth (capped at 78, Step 108b).
-- * A round opens when every game of the previous round is in. A game that cannot be played (a computer team short of
--   healthy players) is void: no result in the standings; in the playoffs the better seed goes through.
-- * Rewards (trophy, rings, prize money, XP) come in Step 110.
begin;
create table endzone_private.endzone_zb_seasons(
 season_id uuid primary key default gen_random_uuid(),
 coach_user uuid not null references public.endzone_franchises(user_id) on delete cascade,
 request_id uuid not null unique,
 status text not null default 'regular' check(status in('regular','playoffs','complete','abandoned')),
 coach_tier int not null check(coach_tier between 1 and 10),
 teams uuid[] not null check(cardinality(teams)=7),
 round_no int not null default 1 check(round_no between 1 and 9),
 champion uuid,
 created_at timestamptz not null default clock_timestamp(),
 completed_at timestamptz,
 check((status in('complete','abandoned'))=(completed_at is not null))
);
create unique index endzone_one_open_zb_season on endzone_private.endzone_zb_seasons(coach_user) where status in('regular','playoffs');
-- Participants: the coach's franchise user ID or a computer team ID.
create table endzone_private.endzone_zb_fixtures(
 match_id uuid primary key default gen_random_uuid(),
 season_id uuid not null references endzone_private.endzone_zb_seasons(season_id) on delete cascade,
 round_no int not null check(round_no between 1 and 9),
 playoff_round int check(playoff_round in(1,2)),
 home_id uuid not null,
 away_id uuid not null,
 home_seed int,away_seed int,
 status text not null default 'scheduled' check(status in('scheduled','locked','settled','void')),
 home_score int check(home_score between 0 and 255),away_score int check(away_score between 0 and 255),
 cpu_match_id uuid unique references endzone_private.endzone_cpu_matches(match_id) on delete set null,
 snapshot jsonb,
 locked_at timestamptz,initialized_at timestamptz,settled_at timestamptz,
 check(home_id<>away_id),
 check((playoff_round is null)=(round_no<=7))
);
create index endzone_zb_fixtures_season on endzone_private.endzone_zb_fixtures(season_id,round_no);
create index endzone_zb_fixtures_due on endzone_private.endzone_zb_fixtures(status) where status in('scheduled','locked');
alter table endzone_private.endzone_zb_seasons enable row level security;
alter table endzone_private.endzone_zb_fixtures enable row level security;
revoke all on endzone_private.endzone_zb_seasons,endzone_private.endzone_zb_fixtures from public,anon,authenticated;

create function endzone_private.endzone_cpu_leadership(p_tier int) returns jsonb language sql immutable set search_path='' as $$
 select jsonb_build_object('attributes',jsonb_build_object('offensiveIntelligence',40+5*p_tier,'defensiveIntelligence',40+5*p_tier,'negotiation',50,'leadership',40+5*p_tier,'finance',50,'development',50,'scouting',50,'adaptability',40+5*p_tier),'skills','{}'::jsonb)
$$;

-- Regular-season table: wins, losses, points for/against; seed by win %, point difference, points for, ID.
create function endzone_private.endzone_zb_standings(p_season uuid) returns table(team uuid,seed int,played int,wins int,losses int,pf int,pa int)
language sql stable security definer set search_path='' as $$
 with s as (select coach_user,teams from endzone_private.endzone_zb_seasons where season_id=p_season),
 members as (select unnest(array[(select coach_user from s)]||(select teams from s)) team),
 r as (
  select home_id team,home_score pf,away_score pa from endzone_private.endzone_zb_fixtures where season_id=p_season and playoff_round is null and status='settled' and home_score<>away_score
  union all select away_id,away_score,home_score from endzone_private.endzone_zb_fixtures where season_id=p_season and playoff_round is null and status='settled' and home_score<>away_score),
 t as (select m.team,count(r.team)::int played,(count(*) filter(where r.pf>r.pa))::int wins,(count(*) filter(where r.pf<r.pa))::int losses,coalesce(sum(r.pf),0)::int pf,coalesce(sum(r.pa),0)::int pa
  from members m left join r on r.team=m.team group by m.team)
 select team,(row_number() over(order by case when played=0 then 0 else wins::numeric/played end desc,pf-pa desc,pf desc,team))::int,played,wins,losses,pf,pa from t
$$;

create function endzone_private.endzone_zb_winner(f endzone_private.endzone_zb_fixtures) returns uuid language sql immutable set search_path='' as $$
 select case when f.status='settled' and f.home_score>f.away_score then f.home_id when f.status='settled' and f.away_score>f.home_score then f.away_id
  when f.status in('settled','void') then case when coalesce(f.home_seed,99)<=coalesce(f.away_seed,99) then f.home_id else f.away_id end end
$$;

-- Moves the season on: next round, the semi-finals, the final, the champion. Idempotent.
create function endzone_private.endzone_zb_advance(p_season uuid) returns void
language plpgsql security definer set search_path='' as $$
declare s endzone_private.endzone_zb_seasons%rowtype;open_round int;seeds uuid[];a endzone_private.endzone_zb_fixtures%rowtype;b endzone_private.endzone_zb_fixtures%rowtype;
 w1 uuid;w2 uuid;s1 int;s2 int;hm uuid;aw uuid;
begin
 select * into s from endzone_private.endzone_zb_seasons where season_id=p_season for update;
 if not found or s.status not in('regular','playoffs') then return;end if;
 select min(round_no) into open_round from endzone_private.endzone_zb_fixtures where season_id=p_season and status in('scheduled','locked');
 if open_round is not null then
  update endzone_private.endzone_zb_seasons set round_no=open_round where season_id=p_season and round_no<>open_round;return;
 end if;
 if s.status='regular' then
  select array_agg(team order by seed) into seeds from endzone_private.endzone_zb_standings(p_season) where seed<=4;
  for i in 1..2 loop
   hm:=seeds[i];aw:=seeds[5-i];
   -- The coach is the home team in his games (computer matches have the coach at home).
   if aw=s.coach_user then aw:=hm;hm:=s.coach_user;end if;
   insert into endzone_private.endzone_zb_fixtures(season_id,round_no,playoff_round,home_id,away_id,home_seed,away_seed)
   values(p_season,8,1,hm,aw,case when hm=seeds[i] then i else 5-i end,case when hm=seeds[i] then 5-i else i end);
  end loop;
  update endzone_private.endzone_zb_seasons set status='playoffs',round_no=8 where season_id=p_season;
  return;
 end if;
 if not exists(select 1 from endzone_private.endzone_zb_fixtures where season_id=p_season and playoff_round=2) then
  select * into a from endzone_private.endzone_zb_fixtures where season_id=p_season and playoff_round=1 order by least(home_seed,away_seed) limit 1;
  select * into b from endzone_private.endzone_zb_fixtures where season_id=p_season and playoff_round=1 order by least(home_seed,away_seed) desc limit 1;
  w1:=endzone_private.endzone_zb_winner(a);w2:=endzone_private.endzone_zb_winner(b);
  s1:=case when w1=a.home_id then a.home_seed else a.away_seed end;s2:=case when w2=b.home_id then b.home_seed else b.away_seed end;
  hm:=case when s1<=s2 then w1 else w2 end;aw:=case when s1<=s2 then w2 else w1 end;
  if aw=s.coach_user then aw:=hm;hm:=s.coach_user;end if;
  insert into endzone_private.endzone_zb_fixtures(season_id,round_no,playoff_round,home_id,away_id,home_seed,away_seed)
  values(p_season,9,2,hm,aw,case when hm=w1 then s1 else s2 end,case when hm=w1 then s2 else s1 end);
  update endzone_private.endzone_zb_seasons set round_no=9 where season_id=p_season;
  return;
 end if;
 select * into a from endzone_private.endzone_zb_fixtures where season_id=p_season and playoff_round=2;
 update endzone_private.endzone_zb_seasons set status='complete',champion=endzone_private.endzone_zb_winner(a),completed_at=clock_timestamp() where season_id=p_season;
end$$;

-- The coach's game is recorded when its computer match settles; an aborted or lapsed one frees the fixture.
create function endzone_private.endzone_zb_record_cpu_match() returns trigger
language plpgsql security definer set search_path='' as $$
declare f endzone_private.endzone_zb_fixtures%rowtype;
begin
 if new.status=old.status or new.status not in('settled','aborted') then return null;end if;
 select * into f from endzone_private.endzone_zb_fixtures where cpu_match_id=new.match_id for update;
 if not found or f.status not in('scheduled','locked') then return null;end if;
 if new.status='settled' then
  if new.final->'medicalNoContest'='true'::jsonb then
   update endzone_private.endzone_zb_fixtures set status='void',settled_at=clock_timestamp() where match_id=f.match_id;
  else
   update endzone_private.endzone_zb_fixtures set status='settled',home_score=(new.final->'score'->>'home')::int,away_score=(new.final->'score'->>'away')::int,settled_at=clock_timestamp() where match_id=f.match_id;
  end if;
  perform endzone_private.endzone_zb_advance(f.season_id);
 else
  update endzone_private.endzone_zb_fixtures set cpu_match_id=null,status='scheduled' where match_id=f.match_id;
 end if;
 return null;
end$$;
create trigger endzone_zb_record_cpu_match after update of status on endzone_private.endzone_cpu_matches for each row execute function endzone_private.endzone_zb_record_cpu_match();

-- Computer-vs-computer game: snapshot (both sides computer teams), runtime acknowledgement, settlement.
create function endzone_private.endzone_prepare_zb_game(p_match uuid,p_coach uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare f endzone_private.endzone_zb_fixtures%rowtype;h endzone_private.endzone_cpu_teams%rowtype;a endzone_private.endzone_cpu_teams%rowtype;j jsonb;
begin
 select * into f from endzone_private.endzone_zb_fixtures where match_id=p_match for update;
 if not found or not exists(select 1 from endzone_private.endzone_zb_seasons s where s.season_id=f.season_id and s.coach_user=p_coach and s.status in('regular','playoffs') and s.round_no=f.round_no) then raise exception 'MATCH_REQUIRED';end if;
 if f.status in('settled','void') then raise exception 'MATCH_CLOSED';end if;
 if f.snapshot is not null then return f.snapshot||jsonb_build_object('status','locked');end if;
 select * into h from endzone_private.endzone_cpu_teams where team_id=f.home_id;
 select * into a from endzone_private.endzone_cpu_teams where team_id=f.away_id;
 if h.team_id is null or a.team_id is null then raise exception 'MATCH_REQUIRED';end if;
 j:=jsonb_build_object('matchId',p_match,'homeUser',h.team_id,'awayUser',a.team_id,'sponsors',jsonb_build_object('home',null,'away',null),
  'support',jsonb_build_object('home',jsonb_build_object('medicalLevel',1,'trainerLevel',1),'away',jsonb_build_object('medicalLevel',1,'trainerLevel',1)),
  'leadership',jsonb_build_object('home',endzone_private.endzone_cpu_leadership(h.tier),'away',endzone_private.endzone_cpu_leadership(a.tier)),
  'home',endzone_private.endzone_capture_cpu_team(p_match,h.team_id,'home'),'away',endzone_private.endzone_capture_cpu_team(p_match,a.team_id,'away'),'cpu','both',
  'cpuTeams',jsonb_build_object('home',jsonb_build_object('teamId',h.team_id,'name',h.name,'color',h.color,'tier',h.tier),'away',jsonb_build_object('teamId',a.team_id,'name',a.name,'color',a.color,'tier',a.tier)));
 update endzone_private.endzone_zb_fixtures set snapshot=j,status='locked',locked_at=clock_timestamp() where match_id=p_match;
 return j||jsonb_build_object('status','locked');
end$$;

create function endzone_private.endzone_settle_zb_game(p_match uuid,p_final jsonb,p_players jsonb) returns boolean
language plpgsql security definer set search_path='' as $$
declare f endzone_private.endzone_zb_fixtures%rowtype;b jsonb;p jsonb;side text;n int;hs int;avs int;won text;plays int;tot jsonb:='{"home":0,"away":0}';
 after_h jsonb;old_i jsonb;avail boolean;gain int;g record;team uuid;
begin
 if p_match is null or jsonb_typeof(p_final) is distinct from 'object' or jsonb_typeof(p_players) is distinct from 'array' then raise exception 'INVALID_MATCH_SETTLEMENT';end if;
 select * into f from endzone_private.endzone_zb_fixtures where match_id=p_match for update;
 if not found then raise exception 'MATCH_REQUIRED';end if;
 if f.status='settled' then
  if f.home_score is distinct from (p_final->'score'->>'home')::int or f.away_score is distinct from (p_final->'score'->>'away')::int then raise exception 'MATCH_CONFLICT';end if;
  return false;
 end if;
 if f.status<>'locked' or f.initialized_at is null or f.snapshot is null then raise exception 'MATCH_NOT_INITIALIZED';end if;
 if p_final->>'phase' is distinct from 'finished' or p_final->>'quarter' is distinct from '4' or p_final->>'seconds' is distinct from '0' or not coalesce((p_final->>'playNumber')~'^[1-9][0-9]{0,5}$',false)
  or not coalesce((p_final->'score'->>'home')~'^[0-9]{1,3}$',false) or not coalesce((p_final->'score'->>'away')~'^[0-9]{1,3}$',false) then raise exception 'INVALID_FINAL_MATCH';end if;
 n:=(p_final->>'playNumber')::int;hs:=(p_final->'score'->>'home')::int;avs:=(p_final->'score'->>'away')::int;
 if hs>255 or avs>255 or (hs=avs and p_final->'medicalNoContest' is distinct from 'true'::jsonb) then raise exception 'INVALID_FINAL_MATCH';end if;
 won:=case when p_final->'medicalNoContest'='true'::jsonb then null when hs>avs then 'home' else 'away' end;
 if jsonb_array_length(p_players)<>jsonb_array_length(f.snapshot->'home')+jsonb_array_length(f.snapshot->'away') then raise exception 'INCOMPLETE_PARTICIPATION';end if;
 for side in select unnest(array['home','away']) loop
  team:=case side when 'home' then f.home_id else f.away_id end;
  for b in select x from jsonb_array_elements(f.snapshot->side) x loop
   select x into p from jsonb_array_elements(p_players) x where x->>'id'=b->>'id';
   if not found or jsonb_typeof(p->'plays') is distinct from 'number' or not coalesce((p->>'plays')~'^[0-9]{1,6}$',false) then raise exception 'INVALID_PLAYER_RESULT';end if;
   plays:=(p->>'plays')::int;
   if plays>n then raise exception 'INVALID_PARTICIPATION';end if;
   tot:=jsonb_set(tot,array[side],to_jsonb((tot->>side)::int+plays));
   after_h:=endzone_private.endzone_cpu_after_health(b->'health',p->'health',plays);
   if after_h is null then raise exception 'INVALID_MATCH_HEALTH';end if;
   old_i:=b->'health'->'injury';
   avail:=old_i='null'::jsonb or coalesce((old_i->>'cleared')::boolean,false) or old_i->>'severity'='minor';
   gain:=endzone_private.endzone_match_xp(plays,n,side=won,avail);
   select * into g from endzone_private.endzone_ai_grow_values((select rating from endzone_private.endzone_cpu_players where team_id=team and slot=(b->>'slot')::int),
    (select growth from endzone_private.endzone_cpu_players where team_id=team and slot=(b->>'slot')::int),
    (select growth_xp from endzone_private.endzone_cpu_players where team_id=team and slot=(b->>'slot')::int)+gain::bigint);
   -- Same cap as Step 108b: computer teams stay at tier 8 or below. A player changed meanwhile is skipped.
   update endzone_private.endzone_cpu_players set health=after_h,health_revision=health_revision+1,xp=least(xp+gain,1000000000),
    growth_xp=case when g.rating>greatest(78,rating) then 0 else g.banked end,rating=least(g.rating,greatest(78,rating))
    where team_id=team and slot=(b->>'slot')::int and health_revision=(b->>'healthRevision')::bigint;
  end loop;
 end loop;
 if (tot->>'home')::bigint<>11::bigint*n or (tot->>'away')::bigint<>11::bigint*n then raise exception 'INCOMPLETE_PARTICIPATION';end if;
 if won is null then
  update endzone_private.endzone_zb_fixtures set status='void',settled_at=clock_timestamp() where match_id=p_match;
 else
  update endzone_private.endzone_cpu_teams set wins=wins+1 where team_id=case won when 'home' then f.home_id else f.away_id end;
  update endzone_private.endzone_cpu_teams set losses=losses+1 where team_id=case won when 'home' then f.away_id else f.home_id end;
  update endzone_private.endzone_zb_fixtures set status='settled',home_score=hs,away_score=avs,settled_at=clock_timestamp() where match_id=p_match;
 end if;
 perform endzone_private.endzone_zb_advance(f.season_id);
 return true;
end$$;

-- Runtime entry points: computer match (Step 108), ZoneBowl computer-vs-computer game, coach-vs-coach match.
create or replace function public.endzone_runtime_prepare(p_match uuid,p_coach uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
begin
 if p_coach is not null and exists(select 1 from endzone_private.endzone_cpu_matches where match_id=p_match and coach_user=p_coach) then return endzone_private.endzone_prepare_cpu_match(p_match,p_coach);end if;
 if p_coach is not null and exists(select 1 from endzone_private.endzone_zb_fixtures where match_id=p_match) then return endzone_private.endzone_prepare_zb_game(p_match,p_coach);end if;
 if p_coach is null or not exists(select 1 from endzone_private.endzone_match_invitations i where i.invitation_id=p_match and p_coach in(i.home_user,i.away_user)) then raise exception 'MATCH_REQUIRED';end if;
 return endzone_private.endzone_prepare_accepted_match(p_match);
end$$;
create or replace function public.endzone_runtime_ack(p_match uuid,p_coach uuid) returns boolean
language plpgsql security definer set search_path='' as $$
declare i endzone_private.endzone_match_invitations%rowtype;m endzone_private.endzone_match_rosters%rowtype;cm endzone_private.endzone_cpu_matches%rowtype;zf endzone_private.endzone_zb_fixtures%rowtype;
begin
 select * into cm from endzone_private.endzone_cpu_matches where match_id=p_match for update;
 if found then
  if p_coach is null or cm.coach_user<>p_coach then raise exception 'MATCH_REQUIRED';end if;
  if cm.status<>'locked' or cm.snapshot is null then raise exception 'MATCH_NOT_PREPARED';end if;
  if cm.initialized_at is not null then return false;end if;
  update endzone_private.endzone_cpu_matches set initialized_at=clock_timestamp() where match_id=p_match;
  return true;
 end if;
 select * into zf from endzone_private.endzone_zb_fixtures where match_id=p_match for update;
 if found then
  if p_coach is null or not exists(select 1 from endzone_private.endzone_zb_seasons s where s.season_id=zf.season_id and s.coach_user=p_coach) then raise exception 'MATCH_REQUIRED';end if;
  if zf.status<>'locked' or zf.snapshot is null then raise exception 'MATCH_NOT_PREPARED';end if;
  if zf.initialized_at is not null then return false;end if;
  update endzone_private.endzone_zb_fixtures set initialized_at=clock_timestamp() where match_id=p_match;
  return true;
 end if;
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
create or replace function public.endzone_runtime_settle(p_match uuid,p_final jsonb,p_players jsonb) returns boolean
language plpgsql security definer set search_path='' as $$
begin
 if exists(select 1 from endzone_private.endzone_cpu_matches where match_id=p_match) then return endzone_private.endzone_settle_cpu_match(p_match,p_final,p_players);end if;
 if exists(select 1 from endzone_private.endzone_zb_fixtures where match_id=p_match) then return endzone_private.endzone_settle_zb_game(p_match,p_final,p_players);end if;
 if not exists(select 1 from endzone_private.endzone_match_invitations where invitation_id=p_match and initialized_at is not null and status='accepted') then raise exception 'MATCH_NOT_INITIALIZED';end if;
 return endzone_private.endzone_settle_registered_match(p_match,p_final,p_players);
end$$;
create or replace function public.endzone_runtime_abort_unplayed(p_match uuid) returns boolean
language plpgsql security definer set search_path='' as $$
declare i endzone_private.endzone_match_invitations%rowtype;cm endzone_private.endzone_cpu_matches%rowtype;zf endzone_private.endzone_zb_fixtures%rowtype;
begin
 select * into cm from endzone_private.endzone_cpu_matches where match_id=p_match for update;
 if found then
  if cm.status='aborted' then return false;end if;
  if cm.status<>'locked' or cm.initialized_at is null then raise exception 'MATCH_NOT_INITIALIZED';end if;
  update endzone_private.endzone_cpu_matches set status='aborted',closed_at=clock_timestamp() where match_id=p_match;
  return true;
 end if;
 select * into zf from endzone_private.endzone_zb_fixtures where match_id=p_match for update;
 if found then
  if zf.status='void' then return false;end if;
  if zf.status<>'locked' or zf.initialized_at is null then raise exception 'MATCH_NOT_INITIALIZED';end if;
  -- A computer team short of healthy players cannot play: the game is void (better seed goes through in the playoffs).
  update endzone_private.endzone_zb_fixtures set status='void',settled_at=clock_timestamp() where match_id=p_match;
  perform endzone_private.endzone_zb_advance(zf.season_id);
  return true;
 end if;
 select * into i from endzone_private.endzone_match_invitations where invitation_id=p_match;
 if not found or i.initialized_at is null or i.status<>'accepted' then raise exception 'MATCH_NOT_INITIALIZED';end if;
 return endzone_private.endzone_close_match_rosters(p_match,true);
end$$;
-- Background runner: computer-vs-computer games of each season's open round (a locked game nobody initialized
-- within 10 minutes is offered again; starting a game is idempotent in the room).
create function public.endzone_runtime_zb_due(p_limit int) returns jsonb
language sql security definer set search_path='' as $$
 select coalesce(jsonb_agg(jsonb_build_object('matchId',x.match_id,'coach',x.coach_user)),'[]'::jsonb) from (
  select f.match_id,s.coach_user from endzone_private.endzone_zb_fixtures f join endzone_private.endzone_zb_seasons s using(season_id)
  where s.status in('regular','playoffs') and f.round_no=s.round_no and f.home_id<>s.coach_user and f.away_id<>s.coach_user
   and (f.status='scheduled' or f.status='locked' and f.initialized_at is null and f.locked_at<clock_timestamp()-interval '10 minutes')
  order by f.round_no,f.match_id limit greatest(1,least(coalesce(p_limit,10),50))) x
$$;

-- Coach calls.
create function endzone_private.endzone_zb_team_json(p_id uuid,p_coach uuid) returns jsonb language sql stable security definer set search_path='' as $$
 select case when p_id=p_coach then (select jsonb_build_object('id',p_id,'you',true,'name',f.name,'color',f.color,'tier',endzone_private.endzone_team_tier(endzone_private.endzone_coach_team_strength(p_coach))) from public.endzone_franchises f where f.user_id=p_coach)
  else (select jsonb_build_object('id',t.team_id,'you',false,'name',t.name,'color',t.color,'tier',t.tier,'coach',t.coach_name) from endzone_private.endzone_cpu_teams t where t.team_id=p_id) end
$$;
create function endzone_private.endzone_zb_start(p_request uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare u uuid:=endzone_private.recruitment_account();s endzone_private.endzone_zb_seasons%rowtype;ct int;teams uuid[];ids uuid[];n int:=8;r int;i int;h int;a int;
begin
 if p_request is null then raise exception 'INVALID_REQUEST';end if;
 perform 1 from public.endzone_franchises where user_id=u for update;
 if not found then raise exception 'FRANCHISE_REQUIRED';end if;
 select * into s from endzone_private.endzone_zb_seasons where request_id=p_request;
 if found then
  if s.coach_user<>u then raise exception 'REQUEST_CONFLICT';end if;
  return jsonb_build_object('seasonId',s.season_id);
 end if;
 if exists(select 1 from endzone_private.endzone_zb_seasons where coach_user=u and status in('regular','playoffs')) then raise exception 'SEASON_OPEN';end if;
 ct:=endzone_private.endzone_team_tier(endzone_private.endzone_coach_team_strength(u));
 -- Seven computer teams near the coach's tier (computer teams stop at tier 8), random among equals.
 select array_agg(x.team_id) into teams from (select c.team_id from endzone_private.endzone_cpu_teams c order by abs(c.tier-least(8,ct))+random()*1.5 limit 7) x;
 insert into endzone_private.endzone_zb_seasons(coach_user,request_id,coach_tier,teams) values(u,p_request,ct,teams) returning * into s;
 -- Circle method: participant 1 (the coach) fixed, the rest rotate; the coach is at home in his games.
 ids:=array[u]||teams;
 for r in 0..n-2 loop
  for i in 0..n/2-1 loop
   h:=case when i=0 then 0 else 1+((r+i-1)%(n-1)) end;
   a:=1+((r+n-2-i)%(n-1));
   if h=a then continue;end if;
   insert into endzone_private.endzone_zb_fixtures(season_id,round_no,home_id,away_id)
   values(s.season_id,r+1,case when h=0 or a=0 then u when (r+i)%2=0 then ids[h+1] else ids[a+1] end,case when h=0 then ids[a+1] when a=0 then ids[h+1] when (r+i)%2=0 then ids[a+1] else ids[h+1] end);
  end loop;
 end loop;
 return jsonb_build_object('seasonId',s.season_id);
end$$;
create function endzone_private.endzone_zb_play(p_fixture uuid,p_request uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare u uuid:=endzone_private.recruitment_account();f endzone_private.endzone_zb_fixtures%rowtype;s endzone_private.endzone_zb_seasons%rowtype;cm endzone_private.endzone_cpu_matches%rowtype;opp uuid;
begin
 if p_fixture is null or p_request is null then raise exception 'INVALID_REQUEST';end if;
 perform 1 from public.endzone_franchises where user_id=u for update;
 select * into f from endzone_private.endzone_zb_fixtures where match_id=p_fixture for update;
 if not found then raise exception 'FIXTURE_REQUIRED';end if;
 select * into s from endzone_private.endzone_zb_seasons where season_id=f.season_id;
 if s.coach_user<>u or u not in(f.home_id,f.away_id) then raise exception 'FIXTURE_REQUIRED';end if;
 if f.status not in('scheduled','locked') or s.status not in('regular','playoffs') then raise exception 'FIXTURE_CLOSED';end if;
 if f.round_no<>s.round_no then raise exception 'ROUND_NOT_OPEN';end if;
 opp:=case when f.home_id=u then f.away_id else f.home_id end;
 if f.cpu_match_id is not null then select * into cm from endzone_private.endzone_cpu_matches where match_id=f.cpu_match_id;
 else
  if exists(select 1 from endzone_private.endzone_match_roster_locks where franchise_user=u) then raise exception 'ROSTER_LOCKED';end if;
  update endzone_private.endzone_cpu_matches set status='aborted',closed_at=clock_timestamp() where coach_user=u and status='created' and created_at<clock_timestamp()-interval '6 hours';
  if exists(select 1 from endzone_private.endzone_cpu_matches where coach_user=u and status in('created','locked')) then raise exception 'CPU_MATCH_OPEN';end if;
  insert into endzone_private.endzone_cpu_matches(coach_user,team_id,request_id) values(u,opp,p_request) returning * into cm;
  update endzone_private.endzone_zb_fixtures set cpu_match_id=cm.match_id,status='locked',locked_at=clock_timestamp() where match_id=f.match_id;
 end if;
 return jsonb_build_object('matchId',cm.match_id,'homeTeam',(select name from public.endzone_franchises where user_id=u),'awayTeam',(select name from endzone_private.endzone_cpu_teams where team_id=opp));
end$$;
create function endzone_private.endzone_zb_abandon(p_season uuid) returns boolean
language plpgsql security definer set search_path='' as $$
declare u uuid:=endzone_private.recruitment_account();
begin
 update endzone_private.endzone_zb_seasons set status='abandoned',completed_at=clock_timestamp() where season_id=p_season and coach_user=u and status in('regular','playoffs');
 return found;
end$$;
create function endzone_private.endzone_zb_overview() returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare u uuid:=endzone_private.recruitment_account();s endzone_private.endzone_zb_seasons%rowtype;
begin
 if not exists(select 1 from public.endzone_franchises where user_id=u) then raise exception 'FRANCHISE_REQUIRED';end if;
 select * into s from endzone_private.endzone_zb_seasons where coach_user=u order by (status in('regular','playoffs')) desc,created_at desc limit 1;
 if not found then return jsonb_build_object('season',null,'titles',0,'tier',endzone_private.endzone_team_tier(endzone_private.endzone_coach_team_strength(u)));end if;
 return jsonb_build_object(
  'titles',(select count(*) from endzone_private.endzone_zb_seasons where coach_user=u and status='complete' and champion=u),
  'tier',endzone_private.endzone_team_tier(endzone_private.endzone_coach_team_strength(u)),
  'season',jsonb_build_object('seasonId',s.season_id,'status',s.status,'round',s.round_no,'coachTier',s.coach_tier,
   'champion',case when s.champion is null then null else endzone_private.endzone_zb_team_json(s.champion,u) end,
   'standings',(select jsonb_agg(jsonb_build_object('team',endzone_private.endzone_zb_team_json(t.team,u),'seed',t.seed,'played',t.played,'wins',t.wins,'losses',t.losses,'pf',t.pf,'pa',t.pa) order by t.seed) from endzone_private.endzone_zb_standings(s.season_id) t),
   'fixtures',(select jsonb_agg(jsonb_build_object('matchId',f.match_id,'round',f.round_no,'playoffRound',f.playoff_round,'home',endzone_private.endzone_zb_team_json(f.home_id,u),'away',endzone_private.endzone_zb_team_json(f.away_id,u),
     'homeSeed',f.home_seed,'awaySeed',f.away_seed,'status',f.status,'score',case when f.status='settled' then jsonb_build_object('home',f.home_score,'away',f.away_score) end,
     'yours',u in(f.home_id,f.away_id),'cpuMatchId',f.cpu_match_id) order by f.round_no,(u in(f.home_id,f.away_id)) desc,f.match_id) from endzone_private.endzone_zb_fixtures f where f.season_id=s.season_id)));
end$$;
create function public.endzone_zb_overview() returns jsonb language sql stable security invoker set search_path='' as $$select endzone_private.endzone_zb_overview()$$;
create function public.endzone_zb_start(p_request uuid) returns jsonb language sql security invoker set search_path='' as $$select endzone_private.endzone_zb_start(p_request)$$;
create function public.endzone_zb_play(p_fixture uuid,p_request uuid) returns jsonb language sql security invoker set search_path='' as $$select endzone_private.endzone_zb_play(p_fixture,p_request)$$;
create function public.endzone_zb_abandon(p_season uuid) returns boolean language sql security invoker set search_path='' as $$select endzone_private.endzone_zb_abandon(p_season)$$;

revoke all on function endzone_private.endzone_cpu_leadership(int),endzone_private.endzone_zb_standings(uuid),endzone_private.endzone_zb_winner(endzone_private.endzone_zb_fixtures),
 endzone_private.endzone_zb_advance(uuid),endzone_private.endzone_zb_record_cpu_match(),endzone_private.endzone_prepare_zb_game(uuid,uuid),endzone_private.endzone_settle_zb_game(uuid,jsonb,jsonb),
 endzone_private.endzone_zb_team_json(uuid,uuid),endzone_private.endzone_zb_start(uuid),endzone_private.endzone_zb_play(uuid,uuid),endzone_private.endzone_zb_abandon(uuid),endzone_private.endzone_zb_overview(),
 public.endzone_zb_overview(),public.endzone_zb_start(uuid),public.endzone_zb_play(uuid,uuid),public.endzone_zb_abandon(uuid),
 public.endzone_runtime_prepare(uuid,uuid),public.endzone_runtime_ack(uuid,uuid),public.endzone_runtime_settle(uuid,jsonb,jsonb),public.endzone_runtime_abort_unplayed(uuid),public.endzone_runtime_zb_due(int) from public,anon,authenticated;
grant execute on function endzone_private.endzone_zb_start(uuid),endzone_private.endzone_zb_play(uuid,uuid),endzone_private.endzone_zb_abandon(uuid),endzone_private.endzone_zb_overview(),
 public.endzone_zb_overview(),public.endzone_zb_start(uuid),public.endzone_zb_play(uuid,uuid),public.endzone_zb_abandon(uuid) to authenticated;
do $$begin if exists(select 1 from pg_roles where rolname='service_role') then
 execute 'grant execute on function public.endzone_runtime_prepare(uuid,uuid),public.endzone_runtime_ack(uuid,uuid),public.endzone_runtime_settle(uuid,jsonb,jsonb),public.endzone_runtime_abort_unplayed(uuid),public.endzone_runtime_zb_due(int) to service_role';
 execute 'revoke all on endzone_private.endzone_zb_seasons,endzone_private.endzone_zb_fixtures from service_role';
 end if;end$$;
commit;
