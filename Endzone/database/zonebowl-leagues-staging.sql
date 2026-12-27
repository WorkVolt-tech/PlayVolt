-- Step 111 (owner 2026-12-27: "There should be 6 league types… 1 tier 1, 2 tier 1 & 2, 3 tier 3 & 4, 4 tier 5 & 6,
-- 5 tier 7 & 8, 6 tier 8 only. Teams should adjust per tier" / "Add more tier 8 teams to cover for a tournament").
-- * Six ZoneBowl leagues: 1 Development (tier 1), 2 Bronze (1–2), 3 Silver (3–4), 4 Gold (5–6), 5 Platinum (7–8),
--   6 Elite (8 only). The 7 computer opponents are drawn at random from the league's tiers.
-- * A coach may play his own level and above, never a league whose top tier is more than two below his team's tier
--   (LEAGUE_TOO_LOW), so strong teams can't farm low leagues. A fresh starting roster is tier 3 and can enter every
--   league; a tier 10 team plays Platinum or Elite.
-- * Rewards scale by league: ×0.5, ×0.75, ×1, ×1.5, ×2, ×3 (prize, coach/franchise XP, athletes' XP; rings and trophy
--   as before).
-- * 16 more computer teams so every league fields 7 opponents with variety: tier 1 and tier 8 to 8 teams each
--   (+5 each), tiers 2–7 one more each (4 per tier, 8 per two-tier league). 40 teams.
-- * endzone_zb_start now takes the league (old one-argument version dropped).
begin;
alter table endzone_private.endzone_zb_seasons add column league int not null default 3 check(league between 1 and 6);
alter table endzone_private.endzone_zb_seasons alter column league drop default;

create function endzone_private.endzone_zb_league_tiers(p_league int) returns int[] language sql immutable set search_path='' as $$
 select case p_league when 1 then array[1,1] when 2 then array[1,2] when 3 then array[3,4] when 4 then array[5,6] when 5 then array[7,8] when 6 then array[8,8] end
$$;
create function endzone_private.endzone_zb_league_name(p_league int) returns text language sql immutable set search_path='' as $$
 select (array['Development','Bronze','Silver','Gold','Platinum','Elite'])[p_league]
$$;
create function endzone_private.endzone_zb_league_multiplier(p_league int) returns numeric language sql immutable set search_path='' as $$
 select (array[0.5,0.75,1,1.5,2,3]::numeric[])[p_league]
$$;

select endzone_private.endzone_seed_cpu_team(x.name,x.coach,x.color,x.tier) from (values
 ('Cedar Falls Beavers','Coach Holly Barnes','#8a5a2b',1),('Pine Hollow Owls','Coach Gordon Pratt','#5c6b3a',1),
 ('Sandy Shores Crabs','Coach Tessa Moreau','#d0703a',1),('Maple Ridge Moose','Coach Bruno Tremblay','#7a2f2f',1),
 ('Old Mill Grinders','Coach Patty Shaw','#6b6b6b',1),
 ('Copper Hills Rams','Coach Dwayne Ellis','#b06a3b',2),('Lighthouse Point Gulls','Coach Mira Sandoval','#3d8fb0',3),
 ('Thunder Ridge Bisons','Coach Kofi Mensah','#5b4636',4),('Riverbend Raptors','Coach Ana Petrova','#2f6b4f',5),
 ('Crescent City Kings','Coach Isaac Duval','#5a3d8a',6),('Highland Warlords','Coach Fergus McLeod','#38455a',7),
 ('Empire State Titans','Coach Alexander Wright','#a31f34',8),('Pacific Tsunami','Coach Leilani Kahale','#14607a',8),
 ('Iron Citadel Knights','Coach Viktor Lindgren','#3a3f47',8),('Solar Flare Phoenix','Coach Zara Okafor','#d4531c',8),
 ('Midnight Reapers','Coach Damon Cross','#1c1c2b',8)) x(name,coach,color,tier);

create function endzone_private.endzone_zb_start(p_request uuid,p_league int) returns jsonb
language plpgsql security definer set search_path='' as $$
declare u uuid:=endzone_private.recruitment_account();s endzone_private.endzone_zb_seasons%rowtype;ct int;teams uuid[];ids uuid[];n int:=8;r int;i int;h int;a int;
begin
 if p_request is null or p_league is null or p_league not between 1 and 6 then raise exception 'INVALID_REQUEST';end if;
 perform 1 from public.endzone_franchises where user_id=u for update;
 if not found then raise exception 'FRANCHISE_REQUIRED';end if;
 select * into s from endzone_private.endzone_zb_seasons where request_id=p_request;
 if found then
  if s.coach_user<>u or s.league<>p_league then raise exception 'REQUEST_CONFLICT';end if;
  return jsonb_build_object('seasonId',s.season_id);
 end if;
 if exists(select 1 from endzone_private.endzone_zb_seasons where coach_user=u and status in('regular','playoffs')) then raise exception 'SEASON_OPEN';end if;
 ct:=endzone_private.endzone_team_tier(endzone_private.endzone_coach_team_strength(u));
 -- A team may play its own level and above, never a league whose top tier is more than two below it (a fresh
 -- starting roster is tier 3, so a new coach can enter every league; Elite is always open: it is the top league).
 if p_league<6 and ct>(endzone_private.endzone_zb_league_tiers(p_league))[2]+2 then raise exception 'LEAGUE_TOO_LOW';end if;
 -- Seven computer teams from the league's tiers, at random.
 select array_agg(x.team_id) into teams from (select c.team_id from endzone_private.endzone_cpu_teams c where c.tier between (endzone_private.endzone_zb_league_tiers(p_league))[1] and (endzone_private.endzone_zb_league_tiers(p_league))[2] order by random() limit 7) x;
 if cardinality(teams) is distinct from 7 then raise exception 'LEAGUE_UNAVAILABLE';end if;
 insert into endzone_private.endzone_zb_seasons(coach_user,request_id,coach_tier,teams,league) values(u,p_request,ct,teams,p_league) returning * into s;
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
drop function public.endzone_zb_start(uuid);
drop function endzone_private.endzone_zb_start(uuid);
create function public.endzone_zb_start(p_request uuid,p_league int) returns jsonb language sql security invoker set search_path='' as $$select endzone_private.endzone_zb_start(p_request,p_league)$$;

create or replace function endzone_private.endzone_zb_award() returns trigger
language plpgsql security definer set search_path='' as $$
declare u uuid:=new.coach_user;place text;prize bigint;cx int;fx int;rep int;c public.endzone_coaches%rowtype;f public.endzone_franchises%rowtype;
 cxp bigint;fxp bigint;cl int;fl int;fin endzone_private.endzone_zb_fixtures%rowtype;team text;opp text;a record;new_xp bigint;new_level int;rings int:=0;athletes int:=0;mult numeric;
begin
 if new.status<>'complete' or old.status='complete' or new.awards is not null then return new;end if;
 -- A BEFORE trigger: the champion is on the new row, not yet in the table.
 place:=case when new.champion=u then 'champion' else endzone_private.endzone_zb_place(new.season_id,u) end;
 select * into fin from endzone_private.endzone_zb_fixtures where season_id=new.season_id and playoff_round=2;
 select name into team from public.endzone_franchises where user_id=u;
 if place is null then new.awards:=jsonb_build_object('place',null);return new;end if;
 -- Step 111: scaled by the league (Development ×0.5 … Elite ×3).
 mult:=endzone_private.endzone_zb_league_multiplier(new.league);
 prize:=round(mult*case place when 'champion' then 200000000 when 'runner-up' then 75000000 else 30000000 end)::bigint;
 cx:=round(mult*case place when 'champion' then 3000 when 'runner-up' then 1000 else 500 end)::int;
 fx:=round(mult*case place when 'champion' then 2000 when 'runner-up' then 700 else 350 end)::int;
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
    new_xp:=least(a.xp+round(300*mult)::int,252450);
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
 new.awards:=jsonb_build_object('place',place,'prizeCents',prize,'coachXp',cx,'franchiseXp',fx,'reputation',rep,'rings',rings,'athleteXp',case when place='champion' then round(300*mult)::int else 0 end,'league',new.league,'athletes',athletes);
 return new;
end$$;

create or replace function endzone_private.endzone_zb_overview() returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare u uuid:=endzone_private.recruitment_account();s endzone_private.endzone_zb_seasons%rowtype;tc jsonb;lg jsonb;ct int;
begin
 if not exists(select 1 from public.endzone_franchises where user_id=u) then raise exception 'FRANCHISE_REQUIRED';end if;
 tc:=jsonb_build_object('trophies',coalesce((select jsonb_agg(jsonb_build_object('seasonId',t.season_id,'opponent',t.opponent,'score',t.score,'wonAt',t.won_at) order by t.won_at desc) from endzone_private.endzone_trophies t where t.user_id=u),'[]'::jsonb),
  'rings',(select count(*) from endzone_private.endzone_rings where franchise_user=u and holder='coach'));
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
end$$;

revoke all on function endzone_private.endzone_zb_league_tiers(int),endzone_private.endzone_zb_league_name(int),endzone_private.endzone_zb_league_multiplier(int),
 endzone_private.endzone_zb_start(uuid,int),public.endzone_zb_start(uuid,int),endzone_private.endzone_zb_award() from public,anon,authenticated;
grant execute on function endzone_private.endzone_zb_start(uuid,int),public.endzone_zb_start(uuid,int) to authenticated;
commit;
