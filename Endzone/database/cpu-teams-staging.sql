-- Step 108 (owner 2026-12-27: "we'll need a list of computer controlled coaches to play since there's no other players
-- at the moment, with a mixture of players" / "Go for it"). Computer-run teams a coach can play at any time.
-- * 8 computer teams (endzone_cpu_teams), each with a coach name, colour, tier 1–8 and a 32-player roster
--   (endzone_cpu_players) mixing rarities: starters around 52 + 3 x tier (55 to 76), backups below, a few standouts;
--   every player has his own stat profile and growth class (Step 106). They earn match XP and grow like computer
--   players on a coach's roster, and their health/fatigue/injuries carry over between matches.
-- * A computer match (endzone_cpu_matches) is created by the coach (public.endzone_challenge_cpu) and then runs through
--   the existing registered-match runtime: endzone_runtime_prepare/ack/settle/abort_unplayed now also accept a computer
--   match ID. The snapshot has the same shape as a coach-vs-coach snapshot, the computer team as the away side
--   (awayUser = its team ID, "cpu":"away"); the room's AI calls its plays.
-- * Settlement (endzone_settle_cpu_match): the coach's players get health, injuries, match XP (Step 104 formula) and
--   computer-player growth (Step 105/106) exactly as against a coach; the computer team's players too. The coach and
--   franchise earn 60% of the usual coach/franchise XP, reputation +1 on a win (no loss), and the result is kept on
--   the computer match and the computer team's record, not in the franchise's league record. Morale, traits,
--   chemistry, reputation, staff XP, tickets, sponsors and replays are not updated by computer matches (their triggers
--   are tied to coach-vs-coach receipts).
-- * The coach's roster is not locked during a computer match; a player whose health revision changed meanwhile (a
--   signing, a release, another match) is skipped at settlement instead of failing it. One open computer match per
--   coach, and not while his roster is locked in a coach-vs-coach match.
begin;
create table endzone_private.endzone_cpu_teams(
 team_id uuid primary key default gen_random_uuid(),
 name text not null unique check(char_length(name) between 3 and 40),
 coach_name text not null check(char_length(coach_name) between 3 and 40),
 color text not null check(color ~ '^#[0-9a-f]{6}$'),
 tier int not null check(tier between 1 and 8),
 wins int not null default 0 check(wins>=0),losses int not null default 0 check(losses>=0),ties int not null default 0 check(ties>=0),
 created_at timestamptz not null default clock_timestamp()
);
create table endzone_private.endzone_cpu_players(
 team_id uuid not null references endzone_private.endzone_cpu_teams(team_id) on delete cascade,
 slot int not null check(slot between 1 and 53),
 position text not null check(position in('QB','RB','FB','WR','TE','OL','DL','LB','CB','S','K','P')),
 name text not null check(char_length(name) between 2 and 40),
 skin_tone text not null,
 age int not null check(age between 19 and 40),
 rating int not null check(rating between 1 and 99),
 depth int not null check(depth between 1 and 53),
 health jsonb not null default '{"injury":null,"fatigue":0,"lastExposure":0,"injuryHistory":0,"lastRecoveryMatch":0}' check(endzone_private.valid_health(health)),
 health_revision bigint not null default 0 check(health_revision>=0),
 xp bigint not null default 0 check(xp between 0 and 1000000000),
 growth_xp int not null default 0 check(growth_xp between 0 and 100000),
 rarity text not null check(rarity in('common','rare','epic','legendary')),
 growth text not null check(growth in('C','B','A','S')),
 stat_offsets jsonb not null check(endzone_private.endzone_valid_ai_stats(stat_offsets)),
 primary key(team_id,slot),
 unique(team_id,position,depth)
);
create table endzone_private.endzone_cpu_matches(
 match_id uuid primary key default gen_random_uuid(),
 coach_user uuid not null references public.endzone_franchises(user_id) on delete cascade,
 team_id uuid not null references endzone_private.endzone_cpu_teams(team_id) on delete restrict,
 request_id uuid not null unique,
 status text not null default 'created' check(status in('created','locked','settled','aborted')),
 snapshot jsonb check(snapshot is null or jsonb_typeof(snapshot)='object'),
 final jsonb,
 results jsonb,
 created_at timestamptz not null default clock_timestamp(),
 initialized_at timestamptz,
 closed_at timestamptz,
 check((status in('settled','aborted'))=(closed_at is not null))
);
create unique index endzone_one_open_cpu_match on endzone_private.endzone_cpu_matches(coach_user) where status in('created','locked');
alter table endzone_private.endzone_cpu_teams enable row level security;
alter table endzone_private.endzone_cpu_players enable row level security;
alter table endzone_private.endzone_cpu_matches enable row level security;
revoke all on endzone_private.endzone_cpu_teams,endzone_private.endzone_cpu_players,endzone_private.endzone_cpu_matches from public,anon,authenticated;

-- Computer-player growth from banked XP (Step 105/106 costs): returns the new rating and the XP left in the bank.
create function endzone_private.endzone_ai_grow_values(p_rating int,p_growth text,p_banked bigint,out rating int,out banked int)
language plpgsql immutable set search_path='' as $$
declare c int;g bigint:=greatest(0,p_banked);
begin
 rating:=p_rating;
 loop
  c:=endzone_private.endzone_ai_point_cost_for(rating,p_growth);
  exit when c is null or g<c;
  g:=g-c;rating:=rating+1;
 end loop;
 if rating>=99 then g:=0;end if;
 banked:=least(g,100000)::int;
end$$;

-- The 8 computer teams and their rosters (32 players: QB2 RB2 FB1 WR4 TE2 OL7 DL4 LB3 CB3 S2 K1 P1).
create function endzone_private.endzone_seed_cpu_team(p_name text,p_coach text,p_color text,p_tier int) returns uuid
language plpgsql security definer set search_path='' as $$
declare t uuid;pos text;n int;d int;slot_no int:=0;rt int;base int:=52+3*p_tier;rar text;shape int[];idn jsonb;
 counts jsonb:='{"QB":2,"RB":2,"FB":1,"WR":4,"TE":2,"OL":7,"DL":4,"LB":3,"CB":3,"S":2,"K":1,"P":1}';starters jsonb:='{"QB":1,"RB":1,"FB":1,"WR":3,"TE":1,"OL":5,"DL":4,"LB":3,"CB":2,"S":2,"K":1,"P":1}';
begin
 insert into endzone_private.endzone_cpu_teams(name,coach_name,color,tier) values(p_name,p_coach,p_color,p_tier) returning team_id into t;
 foreach pos in array array['QB','RB','FB','WR','TE','OL','DL','LB','CB','S','K','P'] loop
  n:=(counts->>pos)::int;
  for d in 1..n loop
   slot_no:=slot_no+1;
   rt:=base+floor(random()*7)::int-3-case when d>(starters->>pos)::int then 4+3*(d-(starters->>pos)::int) else 0 end;
   -- About 1 in 8 starters is a standout.
   if d<=(starters->>pos)::int and random()<.125 then rt:=rt+6;end if;
   rt:=greatest(40,least(90,rt));
   rar:=case when rt>=76 then 'legendary' when rt>=68 then 'epic' when rt>=60 then 'rare' else 'common' end;
   shape:=endzone_private.endzone_prospect_shape(pos);
   idn:=endzone_private.endzone_ai_identity(gen_random_uuid(),slot_no);
   insert into endzone_private.endzone_cpu_players(team_id,slot,position,name,skin_tone,age,rating,depth,rarity,growth,stat_offsets)
   values(t,slot_no,pos,idn->>'name',idn->>'skinTone',22+floor(random()*10)::int,rt,d,rar,
    case rar when 'legendary' then 'S' when 'epic' then 'A' when 'rare' then 'B' else 'C' end,
    jsonb_build_object('speed',greatest(-15,least(15,shape[1]+floor(random()*9)::int-4)),'acceleration',greatest(-15,least(15,shape[2]+floor(random()*9)::int-4)),
     'strength',greatest(-15,least(15,shape[3]+floor(random()*9)::int-4)),'skill',greatest(-15,least(15,shape[4]+floor(random()*9)::int-4))));
  end loop;
 end loop;
 return t;
end$$;
select endzone_private.endzone_seed_cpu_team(x.name,x.coach,x.color,x.tier) from (values
 ('Harbor City Ironclads','Coach Ray Delgado','#4a6b8a',1),('Prairie Thunder','Coach Dana Whitfield','#c98a2b',2),
 ('Northgate Wolves','Coach Sam Okafor','#5d6d7e',3),('Redwood Rangers','Coach Lena Brandt','#2e7d4f',4),
 ('Bayou Storm','Coach Marcus Fontenot','#6a3d9a',5),('Summit Falcons','Coach Erin Castillo','#1f78b4',6),
 ('Granite Bay Titans','Coach Victor Halvorsen','#8c2d2d',7),('Desert Vipers','Coach Nadia Rahimi','#b8860b',8)) x(name,coach,color,tier);

-- Roster snapshot of a computer team, in the match-roster shape (computer players only).
create function endzone_private.endzone_capture_cpu_team(p_match uuid,p_team uuid,p_side text) returns jsonb
language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(jsonb_build_object(
  'id',p_match::text||':'||p_side||':'||p.slot,'rosterUser',p.team_id,'slot',p.slot,'position',p.position,'depth',p.depth,'rating',p.rating,'age',p.age,
  'contractId',null,'athleteUser',null,'athleteSlot',null,'equipment',null,'aiSponsorGear',null,'aiName',p.name,'aiSkinTone',p.skin_tone,'aiStats',p.stat_offsets,
  'aiOwnedGear',null,'aiLifestyle',null,'lifestyle',null,'attributes',null,'skills',null,'level',null,'specialization',null,'specializationRank',null,'trait',null,'progressionRevision',null,
  'health',p.health,'healthRevision',p.health_revision,
  'behaviorProgress','{"disciplineBonus":0,"composureBonus":0,"professionalism":50,"matches":0}'::jsonb,'relationship','{"trust":60,"respect":60,"matches":0}'::jsonb) order by p.slot),'[]'::jsonb)
 from endzone_private.endzone_cpu_players p where p.team_id=p_team
$$;

create function endzone_private.endzone_prepare_cpu_match(p_match uuid,p_coach uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare m endzone_private.endzone_cpu_matches%rowtype;t endzone_private.endzone_cpu_teams%rowtype;j jsonb;
begin
 perform 1 from public.endzone_franchises where user_id=p_coach for update;
 select * into m from endzone_private.endzone_cpu_matches where match_id=p_match and coach_user=p_coach for update;
 if not found then raise exception 'MATCH_REQUIRED';end if;
 if m.status in('settled','aborted') then raise exception 'MATCH_CLOSED';end if;
 if m.snapshot is not null then return m.snapshot||jsonb_build_object('status','locked');end if;
 if exists(select 1 from endzone_private.endzone_match_roster_locks where franchise_user=p_coach) then raise exception 'ROSTER_LOCKED';end if;
 select * into t from endzone_private.endzone_cpu_teams where team_id=m.team_id;
 -- Coach's side exactly as in a coach-vs-coach capture (incl. morale/personality/chemistry); computer side appended.
 j:=jsonb_build_object('matchId',p_match,'homeUser',p_coach,'awayUser',t.team_id,
  'sponsors',jsonb_build_object('home',(select brand from endzone_private.endzone_sponsor_contracts where user_id=p_coach and subject_slot=0 and starts_at<=now() and ends_at>now() order by starts_at desc,contract_id limit 1),'away',null),
  'support',jsonb_build_object('home',endzone_private.endzone_match_support(p_coach),'away',jsonb_build_object('medicalLevel',1,'trainerLevel',1)),
  'leadership',jsonb_build_object('home',(select jsonb_build_object('attributes',c.attributes,'skills',c.skills) from public.endzone_coaches c where c.user_id=p_coach)),
  'home',endzone_private.endzone_capture_roster_team(p_match,p_coach,'home'));
 if jsonb_array_length(j->'home') not between 22 and 53 then raise exception 'INVALID_ROSTER';end if;
 j:=endzone_private.endzone_snapshot_morale(j);
 j:=j||jsonb_build_object('away',endzone_private.endzone_capture_cpu_team(p_match,t.team_id,'away'),'cpu','away',
  'cpuTeam',jsonb_build_object('teamId',t.team_id,'name',t.name,'coach',t.coach_name,'color',t.color,'tier',t.tier));
 update endzone_private.endzone_cpu_matches set snapshot=j,status='locked' where match_id=p_match;
 return j||jsonb_build_object('status','locked');
end$$;

-- Health after a match, as in endzone_settle_registered_match: validated against the snapshot, fatigue −45, one match
-- of recovery for an existing injury. Returns null when the result is not consistent with the snapshot.
create function endzone_private.endzone_cpu_after_health(before_h jsonb,sim_h jsonb,plays int) returns jsonb
language plpgsql immutable set search_path='' as $$
declare old_i jsonb:=before_h->'injury';next_i jsonb:=sim_h->'injury';hist bigint;old_hist bigint;after_h jsonb;
begin
 if not coalesce(endzone_private.valid_health(sim_h),false) then return null;end if;
 old_hist:=(before_h->>'injuryHistory')::bigint;hist:=(sim_h->>'injuryHistory')::bigint;
 if (sim_h->>'lastExposure')::bigint<>(before_h->>'lastExposure')::bigint+plays or (sim_h->>'lastRecoveryMatch')::bigint<>(before_h->>'lastRecoveryMatch')::bigint or hist not between old_hist and old_hist+plays then return null;end if;
 if hist=old_hist and next_i<>old_i then return null;end if;
 if hist>old_hist and (next_i='null'::jsonb or (next_i->>'cleared')::boolean or (next_i->>'remainingMatches')::int<1) then return null;end if;
 if old_i<>'null'::jsonb and not (old_i->>'cleared')::boolean then
  if old_i->>'severity'<>'minor' and plays>0 then return null;end if;
  if next_i='null'::jsonb or (next_i->>'cleared')::boolean or (next_i->>'remainingMatches')::int<(old_i->>'remainingMatches')::int then return null;end if;
 end if;
 if plays=0 and (sim_h->>'fatigue')::numeric>(before_h->>'fatigue')::numeric then return null;end if;
 after_h:=jsonb_set(jsonb_set(sim_h,array['fatigue'],to_jsonb(greatest(0,(sim_h->>'fatigue')::numeric-45))),array['lastRecoveryMatch'],to_jsonb((sim_h->>'lastRecoveryMatch')::bigint+1));
 if hist=old_hist and next_i<>'null'::jsonb and not (next_i->>'cleared')::boolean then
  after_h:=jsonb_set(after_h,array['injury','remainingMatches'],to_jsonb(greatest(0,(next_i->>'remainingMatches')::int-1)));
 end if;
 if not endzone_private.valid_health(after_h) then return null;end if;
 return after_h;
end$$;

create function endzone_private.endzone_settle_cpu_match(p_match uuid,p_final jsonb,p_players jsonb) returns boolean
language plpgsql security definer set search_path='' as $$
declare m endzone_private.endzone_cpu_matches%rowtype;c public.endzone_coaches%rowtype;f public.endzone_franchises%rowtype;
 b jsonb;p jsonb;side text;n int;hs int;avs int;won text;plays int;total_home bigint:=0;total_away bigint:=0;old_i jsonb;after_h jsonb;
 avail boolean;gain int;res jsonb:='[]';skipped int:=0;g record;old_xp bigint;old_level int;new_xp bigint;new_level int;rev bigint;actual_h jsonb;
 cx int;fx int;cxp bigint;fxp bigint;cl int;fl int;
begin
 if p_match is null or jsonb_typeof(p_final) is distinct from 'object' or jsonb_typeof(p_players) is distinct from 'array' then raise exception 'INVALID_MATCH_SETTLEMENT';end if;
 select * into m from endzone_private.endzone_cpu_matches where match_id=p_match;
 if not found then raise exception 'MATCH_REQUIRED';end if;
 perform 1 from public.endzone_coaches where user_id=m.coach_user for update;
 perform 1 from public.endzone_franchises where user_id=m.coach_user for update;
 select * into m from endzone_private.endzone_cpu_matches where match_id=p_match for update;
 if m.status='settled' then
  if m.final<>p_final then raise exception 'MATCH_CONFLICT';end if;
  return false;
 end if;
 if m.status<>'locked' or m.initialized_at is null or m.snapshot is null then raise exception 'MATCH_NOT_INITIALIZED';end if;
 if p_final->>'phase' is distinct from 'finished' or p_final->>'quarter' is distinct from '4' or p_final->>'seconds' is distinct from '0' or not coalesce((p_final->>'playNumber')~'^[1-9][0-9]{0,5}$',false)
  or not coalesce((p_final->'score'->>'home')~'^[0-9]{1,3}$',false) or not coalesce((p_final->'score'->>'away')~'^[0-9]{1,3}$',false) then raise exception 'INVALID_FINAL_MATCH';end if;
 n:=(p_final->>'playNumber')::int;hs:=(p_final->'score'->>'home')::int;avs:=(p_final->'score'->>'away')::int;
 if hs>255 or avs>255 or (hs=avs and p_final->'medicalNoContest' is distinct from 'true'::jsonb) then raise exception 'INVALID_FINAL_MATCH';end if;
 won:=case when p_final->'medicalNoContest'='true'::jsonb then null when hs>avs then 'home' else 'away' end;
 if jsonb_array_length(p_players)<>jsonb_array_length(m.snapshot->'home')+jsonb_array_length(m.snapshot->'away') then raise exception 'INCOMPLETE_PARTICIPATION';end if;
 for side in select unnest(array['home','away']) loop
 for b in select x from jsonb_array_elements(m.snapshot->side) x loop
  select x into p from jsonb_array_elements(p_players) x where x->>'id'=b->>'id';
  if not found or jsonb_typeof(p->'plays') is distinct from 'number' or not coalesce((p->>'plays')~'^[0-9]{1,6}$',false) then raise exception 'INVALID_PLAYER_RESULT';end if;
  plays:=(p->>'plays')::int;
  if plays>n then raise exception 'INVALID_PARTICIPATION';end if;
  if side='home' then total_home:=total_home+plays;else total_away:=total_away+plays;end if;
  after_h:=endzone_private.endzone_cpu_after_health(b->'health',p->'health',plays);
  if after_h is null then raise exception 'INVALID_MATCH_HEALTH';end if;
  old_i:=b->'health'->'injury';
  avail:=old_i='null'::jsonb or coalesce((old_i->>'cleared')::boolean,false) or old_i->>'severity'='minor';
  gain:=endzone_private.endzone_match_xp(plays,n,side=won,avail);
  if side='away' then
   select * into g from endzone_private.endzone_ai_grow_values((select rating from endzone_private.endzone_cpu_players where team_id=m.team_id and slot=(b->>'slot')::int),
    (select growth from endzone_private.endzone_cpu_players where team_id=m.team_id and slot=(b->>'slot')::int),
    (select growth_xp from endzone_private.endzone_cpu_players where team_id=m.team_id and slot=(b->>'slot')::int)+gain::bigint);
   update endzone_private.endzone_cpu_players set health=after_h,health_revision=health_revision+1,xp=least(xp+gain,1000000000),growth_xp=g.banked,rating=g.rating
    where team_id=m.team_id and slot=(b->>'slot')::int and health_revision=(b->>'healthRevision')::bigint;
   if not found then skipped:=skipped+1;gain:=0;end if;
  elsif b->>'contractId' is not null then
   select health,health_revision,xp,level into actual_h,rev,old_xp,old_level from public.endzone_athletes a
    where a.user_id=(b->>'athleteUser')::uuid and a.slot=(b->>'athleteSlot')::int and exists(select 1 from endzone_private.endzone_contracts k where k.contract_id=(b->>'contractId')::uuid and k.closed_at is null and k.coach_user=m.coach_user) for update;
   if not found or rev<>(b->>'healthRevision')::bigint or actual_h<>b->'health' then skipped:=skipped+1;gain:=0;
   else
    new_xp:=least(old_xp+gain,252450);
    select max(k+1) into new_level from generate_series(0,99) k where 100*k+25*k*(k-1)<=new_xp;
    gain:=(new_xp-old_xp)::int;
    update public.endzone_athletes set health=after_h,health_revision=rev+1,xp=new_xp,level=greatest(old_level,new_level),attribute_points=attribute_points+5*greatest(0,new_level-old_level),skill_points=skill_points+2*greatest(0,new_level-old_level),progression_revision=progression_revision+case when gain>0 then 1 else 0 end
     where user_id=(b->>'athleteUser')::uuid and slot=(b->>'athleteSlot')::int;
   end if;
  else
   select health,health_revision into actual_h,rev from public.endzone_roster_players r where r.user_id=m.coach_user and r.slot=(b->>'slot')::int
    and not exists(select 1 from endzone_private.endzone_contracts k where k.coach_user=r.user_id and k.roster_slot=r.slot and k.closed_at is null) for update;
   if not found or rev<>(b->>'healthRevision')::bigint or actual_h<>b->'health' then skipped:=skipped+1;gain:=0;
   else
    select * into g from endzone_private.endzone_ai_grow_values((select rating from public.endzone_roster_players where user_id=m.coach_user and slot=(b->>'slot')::int),
     (select growth from public.endzone_roster_players where user_id=m.coach_user and slot=(b->>'slot')::int),
     (select growth_xp from public.endzone_roster_players where user_id=m.coach_user and slot=(b->>'slot')::int)+gain::bigint);
    -- Rating changes are blocked while the roster is locked in a coach-vs-coach match: bank the XP then.
    if exists(select 1 from endzone_private.endzone_match_roster_locks where franchise_user=m.coach_user) then
     update public.endzone_roster_players set health=after_h,health_revision=rev+1,xp=least(xp+gain,1000000000),growth_xp=least(growth_xp::bigint+gain,100000)::int where user_id=m.coach_user and slot=(b->>'slot')::int;
    else
     update public.endzone_roster_players set health=after_h,health_revision=rev+1,xp=least(xp+gain,1000000000),growth_xp=g.banked,rating=g.rating where user_id=m.coach_user and slot=(b->>'slot')::int;
    end if;
   end if;
  end if;
  res:=res||jsonb_build_array(jsonb_build_object('id',b->>'id','team',side,'plays',plays,'xp',gain));
 end loop;
 end loop;
 if total_home<>11::bigint*n or total_away<>11::bigint*n then raise exception 'INCOMPLETE_PARTICIPATION';end if;
 -- Coach and franchise: 60% of a coach-vs-coach result's XP, reputation +1 on a win; no league W/L.
 if p_final->'medicalNoContest' is distinct from 'true'::jsonb then
  select * into c from public.endzone_coaches where user_id=m.coach_user;
  select * into f from public.endzone_franchises where user_id=m.coach_user;
  cx:=(150+case when hs>avs then 250 else 0 end)*6/10;fx:=(150+case when hs>avs then 200 else 0 end)*6/10;
  cxp:=least(c.xp+cx,250*99+60*99*98);fxp:=least(f.xp+fx,500*99+100*99*98);
  select max(k+1) into cl from generate_series(0,99) k where 250*k+60*k*(k-1)<=cxp;
  select max(k+1) into fl from generate_series(0,99) k where 500*k+100*k*(k-1)<=fxp;
  update public.endzone_coaches set xp=cxp,level=greatest(c.level,cl),attribute_points=c.attribute_points+5*greatest(0,cl-c.level),skill_points=c.skill_points+2*greatest(0,cl-c.level) where user_id=m.coach_user;
  update public.endzone_franchises set xp=fxp,level=greatest(f.level,fl),reputation=least(100,f.reputation+case when hs>avs then 1 else 0 end) where user_id=m.coach_user;
  update endzone_private.endzone_cpu_teams set wins=wins+case when avs>hs then 1 else 0 end,losses=losses+case when avs<hs then 1 else 0 end where team_id=m.team_id;
 end if;
 update endzone_private.endzone_cpu_matches set status='settled',final=p_final,results=jsonb_build_object('players',res,'skipped',skipped,'coachXp',coalesce(cx,0),'franchiseXp',coalesce(fx,0)),closed_at=clock_timestamp() where match_id=p_match;
 return true;
end$$;

-- Runtime entry points (DB bridge, service role only) now also accept a computer match ID.
create or replace function public.endzone_runtime_prepare(p_match uuid,p_coach uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
begin
 if p_coach is not null and exists(select 1 from endzone_private.endzone_cpu_matches where match_id=p_match and coach_user=p_coach) then return endzone_private.endzone_prepare_cpu_match(p_match,p_coach);end if;
 if p_coach is null or not exists(select 1 from endzone_private.endzone_match_invitations i where i.invitation_id=p_match and p_coach in(i.home_user,i.away_user)) then raise exception 'MATCH_REQUIRED';end if;
 return endzone_private.endzone_prepare_accepted_match(p_match);
end$$;
create or replace function public.endzone_runtime_ack(p_match uuid,p_coach uuid) returns boolean
language plpgsql security definer set search_path='' as $$
declare i endzone_private.endzone_match_invitations%rowtype;m endzone_private.endzone_match_rosters%rowtype;cm endzone_private.endzone_cpu_matches%rowtype;
begin
 select * into cm from endzone_private.endzone_cpu_matches where match_id=p_match for update;
 if found then
  if p_coach is null or cm.coach_user<>p_coach then raise exception 'MATCH_REQUIRED';end if;
  if cm.status<>'locked' or cm.snapshot is null then raise exception 'MATCH_NOT_PREPARED';end if;
  if cm.initialized_at is not null then return false;end if;
  update endzone_private.endzone_cpu_matches set initialized_at=clock_timestamp() where match_id=p_match;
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
 if not exists(select 1 from endzone_private.endzone_match_invitations where invitation_id=p_match and initialized_at is not null and status='accepted') then raise exception 'MATCH_NOT_INITIALIZED';end if;
 return endzone_private.endzone_settle_registered_match(p_match,p_final,p_players);
end$$;
create or replace function public.endzone_runtime_abort_unplayed(p_match uuid) returns boolean
language plpgsql security definer set search_path='' as $$
declare i endzone_private.endzone_match_invitations%rowtype;cm endzone_private.endzone_cpu_matches%rowtype;
begin
 select * into cm from endzone_private.endzone_cpu_matches where match_id=p_match for update;
 if found then
  if cm.status='aborted' then return false;end if;
  if cm.status<>'locked' or cm.initialized_at is null then raise exception 'MATCH_NOT_INITIALIZED';end if;
  update endzone_private.endzone_cpu_matches set status='aborted',closed_at=clock_timestamp() where match_id=p_match;
  return true;
 end if;
 select * into i from endzone_private.endzone_match_invitations where invitation_id=p_match;
 if not found or i.initialized_at is null or i.status<>'accepted' then raise exception 'MATCH_NOT_INITIALIZED';end if;
 return endzone_private.endzone_close_match_rosters(p_match,true);
end$$;

-- Coach calls.
create function endzone_private.endzone_cpu_teams_list() returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare u uuid:=endzone_private.recruitment_account();
begin
 if not exists(select 1 from public.endzone_franchises where user_id=u) then raise exception 'FRANCHISE_REQUIRED';end if;
 return jsonb_build_object('teams',coalesce((select jsonb_agg(jsonb_build_object('teamId',t.team_id,'name',t.name,'coach',t.coach_name,'color',t.color,'tier',t.tier,
   'strength',(select round(avg(p.rating)) from endzone_private.endzone_cpu_players p where p.team_id=t.team_id and p.depth<=case p.position when 'WR' then 3 when 'OL' then 5 when 'DL' then 4 when 'LB' then 3 when 'CB' then 2 when 'S' then 2 else 1 end),
   'record',jsonb_build_object('wins',t.wins,'losses',t.losses),
   'vsYou',jsonb_build_object(
    'wins',(select count(*) from endzone_private.endzone_cpu_matches m where m.coach_user=u and m.team_id=t.team_id and m.status='settled' and (m.final->'score'->>'home')::int>(m.final->'score'->>'away')::int),
    'losses',(select count(*) from endzone_private.endzone_cpu_matches m where m.coach_user=u and m.team_id=t.team_id and m.status='settled' and (m.final->'score'->>'home')::int<(m.final->'score'->>'away')::int))) order by t.tier) from endzone_private.endzone_cpu_teams t),'[]'::jsonb),
  'open',(select jsonb_build_object('matchId',m.match_id,'teamId',m.team_id,'team',t.name,'status',m.status) from endzone_private.endzone_cpu_matches m join endzone_private.endzone_cpu_teams t on t.team_id=m.team_id where m.coach_user=u and m.status in('created','locked')),
  'franchise',(select name from public.endzone_franchises where user_id=u));
end$$;
create function endzone_private.endzone_challenge_cpu(p_team uuid,p_request uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare u uuid:=endzone_private.recruitment_account();m endzone_private.endzone_cpu_matches%rowtype;t endzone_private.endzone_cpu_teams%rowtype;
begin
 if p_team is null or p_request is null then raise exception 'INVALID_CHALLENGE';end if;
 perform 1 from public.endzone_franchises where user_id=u for update;
 if not found then raise exception 'FRANCHISE_REQUIRED';end if;
 select * into m from endzone_private.endzone_cpu_matches where request_id=p_request;
 if found then
  if m.coach_user<>u or m.team_id<>p_team then raise exception 'REQUEST_CONFLICT';end if;
 else
  select * into t from endzone_private.endzone_cpu_teams where team_id=p_team;
  if not found then raise exception 'TEAM_REQUIRED';end if;
  if exists(select 1 from endzone_private.endzone_match_roster_locks where franchise_user=u) then raise exception 'ROSTER_LOCKED';end if;
  -- A challenge never started within 6 hours lapses, so a closed tab cannot block the next one.
  update endzone_private.endzone_cpu_matches set status='aborted',closed_at=clock_timestamp() where coach_user=u and status='created' and created_at<clock_timestamp()-interval '6 hours';
  if exists(select 1 from endzone_private.endzone_cpu_matches where coach_user=u and status in('created','locked')) then raise exception 'CPU_MATCH_OPEN';end if;
  insert into endzone_private.endzone_cpu_matches(coach_user,team_id,request_id) values(u,p_team,p_request) returning * into m;
 end if;
 select * into t from endzone_private.endzone_cpu_teams where team_id=m.team_id;
 return jsonb_build_object('matchId',m.match_id,'homeTeam',(select name from public.endzone_franchises where user_id=u),'awayTeam',t.name,'status',m.status);
end$$;
create function endzone_private.endzone_cpu_match_history() returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare u uuid:=endzone_private.recruitment_account();
begin
 return coalesce((select jsonb_agg(x order by x->>'closedAt' desc) from (select jsonb_build_object('matchId',m.match_id,'team',t.name,'score',m.final->'score','status',m.status,'closedAt',m.closed_at,'coachXp',m.results->'coachXp') x
  from endzone_private.endzone_cpu_matches m join endzone_private.endzone_cpu_teams t on t.team_id=m.team_id where m.coach_user=u and m.status='settled' order by m.closed_at desc limit 10) q),'[]'::jsonb);
end$$;
create function public.endzone_cpu_teams() returns jsonb language sql stable security invoker set search_path='' as $$select endzone_private.endzone_cpu_teams_list()$$;
create function public.endzone_challenge_cpu(p_team uuid,p_request uuid) returns jsonb language sql security invoker set search_path='' as $$select endzone_private.endzone_challenge_cpu(p_team,p_request)$$;
create function public.endzone_cpu_match_history() returns jsonb language sql stable security invoker set search_path='' as $$select endzone_private.endzone_cpu_match_history()$$;

revoke all on function endzone_private.endzone_ai_grow_values(int,text,bigint),endzone_private.endzone_seed_cpu_team(text,text,text,int),endzone_private.endzone_capture_cpu_team(uuid,uuid,text),
 endzone_private.endzone_prepare_cpu_match(uuid,uuid),endzone_private.endzone_cpu_after_health(jsonb,jsonb,int),endzone_private.endzone_settle_cpu_match(uuid,jsonb,jsonb),
 endzone_private.endzone_cpu_teams_list(),endzone_private.endzone_challenge_cpu(uuid,uuid),endzone_private.endzone_cpu_match_history(),
 public.endzone_cpu_teams(),public.endzone_challenge_cpu(uuid,uuid),public.endzone_cpu_match_history(),
 public.endzone_runtime_prepare(uuid,uuid),public.endzone_runtime_ack(uuid,uuid),public.endzone_runtime_settle(uuid,jsonb,jsonb),public.endzone_runtime_abort_unplayed(uuid) from public,anon,authenticated;
grant execute on function endzone_private.endzone_cpu_teams_list(),endzone_private.endzone_challenge_cpu(uuid,uuid),endzone_private.endzone_cpu_match_history(),
 public.endzone_cpu_teams(),public.endzone_challenge_cpu(uuid,uuid),public.endzone_cpu_match_history() to authenticated;
do $$begin if exists(select 1 from pg_roles where rolname='service_role') then
 execute 'grant execute on function public.endzone_runtime_prepare(uuid,uuid),public.endzone_runtime_ack(uuid,uuid),public.endzone_runtime_settle(uuid,jsonb,jsonb),public.endzone_runtime_abort_unplayed(uuid) to service_role';
 execute 'revoke all on endzone_private.endzone_cpu_teams,endzone_private.endzone_cpu_players,endzone_private.endzone_cpu_matches from service_role';
 end if;end$$;
commit;
