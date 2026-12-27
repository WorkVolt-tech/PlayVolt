-- Step 110 (owner 2026-12-27: "start working on your suggestions" — ZoneBowl trophy, rings, prize money and XP).
-- When a ZoneBowl season ends, the coach is rewarded by how far he went:
--   champion:     ZoneBowl trophy; a ring for the coach, every real athlete under contract and every computer player on
--                 his roster; prize $2,000,000; coach +3,000 XP, franchise +2,000 XP, reputation +3; each real athlete
--                 under contract +300 XP;
--   runner-up:    prize $750,000; coach +1,000 XP, franchise +700 XP, reputation +1;
--   semi-finalist: prize $300,000; coach +500 XP, franchise +350 XP.
-- Champion and runner-up get the league-champion notice (also sent to the real athletes on the team). Prize money is a
-- new ledger kind 'prize_income' (entry ID = season ID, so once per season). Everything is once per season.
begin;
alter table public.endzone_financial_ledger drop constraint endzone_financial_ledger_signed_amount;
alter table public.endzone_financial_ledger add constraint endzone_financial_ledger_signed_amount check((kind in ('opening_balance','trade_income','sponsorship_income','ticket_income','prize_income') and amount_cents>=0) or (kind in ('signing_bonus','salary','severance','trade_expense','staff_contract','facility_upgrade') and amount_cents<=0));

alter table endzone_private.endzone_zb_seasons add column awards jsonb;

create table endzone_private.endzone_trophies(
 trophy_id uuid primary key default gen_random_uuid(),
 user_id uuid not null references public.endzone_franchises(user_id) on delete cascade,
 kind text not null check(kind in('zonebowl')),
 season_id uuid not null unique,
 team_name text not null,
 opponent text not null,
 score jsonb not null,
 won_at timestamptz not null default clock_timestamp()
);
create index endzone_trophies_user on endzone_private.endzone_trophies(user_id,won_at desc);
-- One ring per player per title. holder: the coach, a real athlete (user + slot) or a computer player (roster slot,
-- name and position kept as they were on the day).
create table endzone_private.endzone_rings(
 ring_id uuid primary key default gen_random_uuid(),
 season_id uuid not null,
 ring_key text not null,
 kind text not null check(kind in('zonebowl')),
 franchise_user uuid not null references public.endzone_franchises(user_id) on delete cascade,
 holder text not null check(holder in('coach','athlete','computer')),
 athlete_user uuid,athlete_slot int,
 player_name text not null,
 position text,
 team_name text not null,
 won_at timestamptz not null default clock_timestamp(),
 unique(season_id,ring_key),
 check((holder='athlete')=(athlete_user is not null and athlete_slot is not null))
);
create index endzone_rings_athlete on endzone_private.endzone_rings(athlete_user,athlete_slot) where athlete_user is not null;
alter table endzone_private.endzone_trophies enable row level security;
alter table endzone_private.endzone_rings enable row level security;
revoke all on endzone_private.endzone_trophies,endzone_private.endzone_rings from public,anon,authenticated;

create function endzone_private.endzone_zb_place(p_season uuid,p_coach uuid) returns text
language sql stable security definer set search_path='' as $$
 select case
  when (select champion from endzone_private.endzone_zb_seasons where season_id=p_season)=p_coach then 'champion'
  when exists(select 1 from endzone_private.endzone_zb_fixtures where season_id=p_season and playoff_round=2 and p_coach in(home_id,away_id)) then 'runner-up'
  when exists(select 1 from endzone_private.endzone_zb_fixtures where season_id=p_season and playoff_round=1 and p_coach in(home_id,away_id)) then 'semi-final'
  else null end
$$;

create function endzone_private.endzone_zb_award() returns trigger
language plpgsql security definer set search_path='' as $$
declare u uuid:=new.coach_user;place text;prize bigint;cx int;fx int;rep int;c public.endzone_coaches%rowtype;f public.endzone_franchises%rowtype;
 cxp bigint;fxp bigint;cl int;fl int;fin endzone_private.endzone_zb_fixtures%rowtype;team text;opp text;a record;new_xp bigint;new_level int;rings int:=0;athletes int:=0;
begin
 if new.status<>'complete' or old.status='complete' or new.awards is not null then return new;end if;
 -- A BEFORE trigger: the champion is on the new row, not yet in the table.
 place:=case when new.champion=u then 'champion' else endzone_private.endzone_zb_place(new.season_id,u) end;
 select * into fin from endzone_private.endzone_zb_fixtures where season_id=new.season_id and playoff_round=2;
 select name into team from public.endzone_franchises where user_id=u;
 if place is null then new.awards:=jsonb_build_object('place',null);return new;end if;
 prize:=case place when 'champion' then 200000000 when 'runner-up' then 75000000 else 30000000 end;
 cx:=case place when 'champion' then 3000 when 'runner-up' then 1000 else 500 end;
 fx:=case place when 'champion' then 2000 when 'runner-up' then 700 else 350 end;
 rep:=case place when 'champion' then 3 when 'runner-up' then 1 else 0 end;
 perform 1 from public.endzone_coaches where user_id=u for update;
 select * into f from public.endzone_franchises where user_id=u for update;
 insert into public.endzone_financial_ledger(user_id,entry_id,kind,amount_cents,balance_after_cents) values(u,new.season_id,'prize_income',prize,f.balance_cents+prize) on conflict do nothing;
 if found then
  select * into c from public.endzone_coaches where user_id=u;
  cxp:=least(c.xp+cx,250*99+60*99*98);fxp:=least(f.xp+fx,500*99+100*99*98);
  select max(k+1) into cl from generate_series(0,99) k where 250*k+60*k*(k-1)<=cxp;
  select max(k+1) into fl from generate_series(0,99) k where 500*k+100*k*(k-1)<=fxp;
  update public.endzone_coaches set xp=cxp,level=greatest(c.level,cl),attribute_points=c.attribute_points+5*greatest(0,cl-c.level),skill_points=c.skill_points+2*greatest(0,cl-c.level) where user_id=u;
  update public.endzone_franchises set balance_cents=balance_cents+prize,xp=fxp,level=greatest(f.level,fl),reputation=least(100,f.reputation+rep) where user_id=u;
  if place='champion' then
   opp:=(select name from endzone_private.endzone_cpu_teams where team_id=case when fin.home_id=u then fin.away_id else fin.home_id end);
   insert into endzone_private.endzone_trophies(user_id,kind,season_id,team_name,opponent,score)
   values(u,'zonebowl',new.season_id,team,coalesce(opp,'?'),jsonb_build_object('you',case when fin.home_id=u then fin.home_score else fin.away_score end,'them',case when fin.home_id=u then fin.away_score else fin.home_score end));
   insert into endzone_private.endzone_rings(season_id,ring_key,kind,franchise_user,holder,player_name,team_name)
   select new.season_id,'coach','zonebowl',u,'coach',c.name,team;
   -- Real athletes under contract: a ring and +300 XP each.
   for a in select ct.athlete_user,ct.athlete_slot,at.name,at.position,at.xp,at.level from endzone_private.endzone_contracts ct join public.endzone_athletes at on at.user_id=ct.athlete_user and at.slot=ct.athlete_slot
    where ct.coach_user=u and ct.closed_at is null order by ct.athlete_user,ct.athlete_slot for update of at loop
    insert into endzone_private.endzone_rings(season_id,ring_key,kind,franchise_user,holder,athlete_user,athlete_slot,player_name,position,team_name)
    values(new.season_id,'a:'||a.athlete_user||':'||a.athlete_slot,'zonebowl',u,'athlete',a.athlete_user,a.athlete_slot,a.name,a.position,team);
    new_xp:=least(a.xp+300,252450);
    select max(k+1) into new_level from generate_series(0,99) k where 100*k+25*k*(k-1)<=new_xp;
    update public.endzone_athletes set xp=new_xp,level=greatest(a.level,new_level),attribute_points=attribute_points+5*greatest(0,new_level-a.level),skill_points=skill_points+2*greatest(0,new_level-a.level),
     progression_revision=progression_revision+case when new_xp>a.xp then 1 else 0 end where user_id=a.athlete_user and slot=a.athlete_slot;
    athletes:=athletes+1;
   end loop;
   -- Computer players on the roster (spots not held by a real athlete).
   insert into endzone_private.endzone_rings(season_id,ring_key,kind,franchise_user,holder,player_name,position,team_name)
   select new.season_id,'c:'||r.slot,'zonebowl',u,'computer',coalesce(r.name,r.position||' #'||r.slot),r.position,team from public.endzone_roster_players r
   where r.user_id=u and not exists(select 1 from endzone_private.endzone_contracts k where k.coach_user=u and k.roster_slot=r.slot and k.closed_at is null);
   select count(*) into rings from endzone_private.endzone_rings where season_id=new.season_id;
  end if;
  if place in('champion','runner-up') then
   perform endzone_private.endzone_notify_league_team(u,'zonebowl:'||new.season_id,'league_champion',
    jsonb_build_object('league','ZoneBowl','zonebowl',true,'champion',case when place='champion' then team else (select name from endzone_private.endzone_cpu_teams where team_id=new.champion) end,'won',place='champion'));
  end if;
 end if;
 new.awards:=jsonb_build_object('place',place,'prizeCents',prize,'coachXp',cx,'franchiseXp',fx,'reputation',rep,'rings',rings,'athleteXp',case when place='champion' then 300 else 0 end,'athletes',athletes);
 return new;
end$$;
create trigger endzone_zb_award before update of status on endzone_private.endzone_zb_seasons for each row execute function endzone_private.endzone_zb_award();

-- The coach's trophy case and rings, and an athlete's rings.
create function endzone_private.endzone_trophy_case() returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare u uuid:=endzone_private.recruitment_account();
begin
 return jsonb_build_object(
  'trophies',coalesce((select jsonb_agg(jsonb_build_object('kind',t.kind,'seasonId',t.season_id,'team',t.team_name,'opponent',t.opponent,'score',t.score,'wonAt',t.won_at) order by t.won_at desc) from endzone_private.endzone_trophies t where t.user_id=u),'[]'::jsonb),
  'coachRings',(select count(*) from endzone_private.endzone_rings where franchise_user=u and holder='coach'),
  'athleteRings',coalesce((select jsonb_agg(jsonb_build_object('slot',r.athlete_slot,'player',r.player_name,'position',r.position,'team',r.team_name,'kind',r.kind,'wonAt',r.won_at) order by r.won_at desc) from endzone_private.endzone_rings r where r.athlete_user=u),'[]'::jsonb));
end$$;
create function public.endzone_trophy_case() returns jsonb language sql stable security invoker set search_path='' as $$select endzone_private.endzone_trophy_case()$$;

-- ZoneBowl overview: + this season's awards and the trophy case.
create or replace function endzone_private.endzone_zb_overview() returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare u uuid:=endzone_private.recruitment_account();s endzone_private.endzone_zb_seasons%rowtype;tc jsonb;
begin
 if not exists(select 1 from public.endzone_franchises where user_id=u) then raise exception 'FRANCHISE_REQUIRED';end if;
 tc:=jsonb_build_object('trophies',coalesce((select jsonb_agg(jsonb_build_object('seasonId',t.season_id,'opponent',t.opponent,'score',t.score,'wonAt',t.won_at) order by t.won_at desc) from endzone_private.endzone_trophies t where t.user_id=u),'[]'::jsonb),
  'rings',(select count(*) from endzone_private.endzone_rings where franchise_user=u and holder='coach'));
 select * into s from endzone_private.endzone_zb_seasons where coach_user=u order by (status in('regular','playoffs')) desc,created_at desc limit 1;
 if not found then return jsonb_build_object('season',null,'titles',0,'tier',endzone_private.endzone_team_tier(endzone_private.endzone_coach_team_strength(u)),'trophyCase',tc);end if;
 return jsonb_build_object(
  'titles',(select count(*) from endzone_private.endzone_zb_seasons where coach_user=u and status='complete' and champion=u),
  'tier',endzone_private.endzone_team_tier(endzone_private.endzone_coach_team_strength(u)),
  'trophyCase',tc,
  'season',jsonb_build_object('seasonId',s.season_id,'status',s.status,'round',s.round_no,'coachTier',s.coach_tier,'awards',s.awards,
   'champion',case when s.champion is null then null else endzone_private.endzone_zb_team_json(s.champion,u) end,
   'standings',(select jsonb_agg(jsonb_build_object('team',endzone_private.endzone_zb_team_json(t.team,u),'seed',t.seed,'played',t.played,'wins',t.wins,'losses',t.losses,'pf',t.pf,'pa',t.pa) order by t.seed) from endzone_private.endzone_zb_standings(s.season_id) t),
   'fixtures',(select jsonb_agg(jsonb_build_object('matchId',f.match_id,'round',f.round_no,'playoffRound',f.playoff_round,'home',endzone_private.endzone_zb_team_json(f.home_id,u),'away',endzone_private.endzone_zb_team_json(f.away_id,u),
     'homeSeed',f.home_seed,'awaySeed',f.away_seed,'status',f.status,'score',case when f.status='settled' then jsonb_build_object('home',f.home_score,'away',f.away_score) end,
     'yours',u in(f.home_id,f.away_id),'cpuMatchId',f.cpu_match_id) order by f.round_no,(u in(f.home_id,f.away_id)) desc,f.match_id) from endzone_private.endzone_zb_fixtures f where f.season_id=s.season_id)));
end$$;

revoke all on function endzone_private.endzone_zb_place(uuid,uuid),endzone_private.endzone_zb_award(),endzone_private.endzone_trophy_case(),public.endzone_trophy_case() from public,anon,authenticated;
grant execute on function endzone_private.endzone_trophy_case(),public.endzone_trophy_case() to authenticated;
commit;
