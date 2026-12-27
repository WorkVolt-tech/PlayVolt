-- Step 106 (owner approval 2026-12-27: "Go" — weekly scouting list; better coaches find better players).
-- Every week each coach's scouts bring him a private list of newly generated computer players. Each prospect has:
--   * a rarity (common / rare / epic / legendary) that sets his starting rating (overall);
--   * his own stat profile — speed, acceleration, strength and skill offsets around that rating, shaped by position
--     (a receiver is fast, a lineman strong) plus a random part — instead of one number for everything;
--   * a growth class (C / B / A / S) that makes his rating points cheaper to earn (Step 105 cost x 1 / 0.85 / 0.7 / 0.55).
--     Even S stays slower than a real athlete in the middle of the range; real athletes keep skills, traits, personality.
-- What decides the list (all already in the game, most unused until now):
--   coach Scouting attribute, Talent Spotter rank, Scouting Department level -> rarity odds;
--   coach level 20+ -> legendary prospects can appear at all;
--   Scouting Department level (every 5 levels) and International Scout rank -> more prospects per week (3 to 9);
--   Youth Academy level -> younger prospects; Hidden Gem rank -> some common prospects get growth A ("hidden gem");
--   Potential Reader rank (or Scouting Department 10+) -> the growth class is shown; otherwise it stays hidden.
-- Signing a prospect replaces a computer player at the same position, like an AI free-agent signing (same roster,
-- season, salary-cap and reserved-cash rules); the replaced player goes to the departure archive / free-agent market.
begin;
create function endzone_private.endzone_valid_ai_stats(p jsonb) returns boolean
language sql immutable set search_path='' as $$
 select jsonb_typeof(p)='object' and (select count(*) from jsonb_object_keys(p))=4 and p ?& array['speed','acceleration','strength','skill']
  and coalesce((select bool_and(jsonb_typeof(v)='number' and (v#>>'{}')::numeric between -15 and 15 and (v#>>'{}')::numeric=trunc((v#>>'{}')::numeric)) from jsonb_each(p) x(k,v)),false)
$$;
alter table public.endzone_roster_players
 add column rarity text check(rarity in('common','rare','epic','legendary')),
 add column growth text check(growth in('C','B','A','S')),
 add column stat_offsets jsonb check(stat_offsets is null or endzone_private.endzone_valid_ai_stats(stat_offsets));
alter table endzone_private.endzone_ai_departure_archive drop constraint endzone_ai_departure_archive_reason_check;
alter table endzone_private.endzone_ai_departure_archive add constraint endzone_ai_departure_archive_reason_check
 check(reason in('human_signing','human_trade','roster_reset','roster_removed','profile_removed','free_agent_signing','prospect_signing'));

-- A new identity in the slot also loses the previous player's rarity, growth and stat profile.
create or replace function endzone_private.endzone_reset_ai_progress() returns trigger
language plpgsql set search_path='' as $$
begin
 if new.name is distinct from old.name or new.position is distinct from old.position then
  new.xp:=0;new.growth_xp:=0;new.rarity:=null;new.growth:=null;new.stat_offsets:=null;
 end if;
 return new;
end$$;

-- XP a computer player needs for his next point, with his growth class (null growth = standard, as before Step 106).
create function endzone_private.endzone_ai_point_cost_for(p_rating int,p_growth text) returns int
language sql immutable set search_path='' as $$
 select ceil(endzone_private.endzone_ai_point_cost(p_rating)*case p_growth when 'S' then .55 when 'A' then .7 when 'B' then .85 else 1 end)::int
$$;
create or replace function endzone_private.endzone_grow_ai_players(p_match uuid) returns void
language plpgsql security definer set search_path='' as $$
declare r record;g bigint;rt int;c int;gr text;
begin
 for r in select x.user_id,x.slot,x.xp_awarded from endzone_private.endzone_match_player_receipts x
  where x.match_id=p_match and x.player_kind='ai' and x.xp_awarded>0 order by x.user_id,x.slot loop
  select growth_xp::bigint+r.xp_awarded,rating,growth into g,rt,gr from public.endzone_roster_players where user_id=r.user_id and slot=r.slot for update;
  if not found then continue;end if;
  -- Still in another locked match (rating is part of a locked snapshot): bank the XP, grow at the next settlement.
  if exists(select 1 from endzone_private.endzone_match_roster_locks l where l.franchise_user=r.user_id) then
   update public.endzone_roster_players set xp=least(xp+r.xp_awarded,1000000000),growth_xp=least(g,100000)::int where user_id=r.user_id and slot=r.slot;
   continue;
  end if;
  loop
   c:=endzone_private.endzone_ai_point_cost_for(rt,gr);
   exit when c is null or g<c;
   g:=g-c;rt:=rt+1;
  end loop;
  if rt>=99 then g:=0;end if;
  update public.endzone_roster_players set xp=least(xp+r.xp_awarded,1000000000),growth_xp=least(g,100000)::int,rating=rt
   where user_id=r.user_id and slot=r.slot;
 end loop;
end$$;

create table endzone_private.endzone_scouting_prospects(
 prospect_id uuid primary key default gen_random_uuid(),
 coach_user uuid not null references public.endzone_franchises(user_id) on delete cascade,
 week date not null,
 ordinal int not null check(ordinal between 1 and 9),
 position text not null check(position in('QB','RB','FB','WR','TE','OL','DL','LB','CB','S','K','P')),
 name text not null check(char_length(name) between 2 and 40),
 skin_tone text not null,
 age int not null check(age between 19 and 35),
 rating int not null check(rating between 40 and 90),
 stat_offsets jsonb not null check(endzone_private.endzone_valid_ai_stats(stat_offsets)),
 rarity text not null check(rarity in('common','rare','epic','legendary')),
 growth text not null check(growth in('C','B','A','S')),
 asking_cents bigint not null check(asking_cents between 1000000 and 35000000000),
 created_at timestamptz not null default clock_timestamp(),
 signed_slot int check(signed_slot between 1 and 53),
 signed_at timestamptz,
 sign_request uuid unique,
 sign_result jsonb,
 unique(coach_user,week,ordinal),
 check((signed_at is null)=(signed_slot is null) and (signed_at is null)=(sign_request is null))
);
alter table endzone_private.endzone_scouting_prospects enable row level security;
revoke all on endzone_private.endzone_scouting_prospects from public,anon,authenticated;

-- Everything about the coach and his franchise that shapes the list.
create function endzone_private.endzone_scouting_profile(p_user uuid) returns jsonb
language sql stable security definer set search_path='' as $$
 select jsonb_build_object('scouting',x.scouting,'level',x.level,'talentSpotter',x.ts,'potentialReader',x.pr,'hiddenGem',x.hg,'internationalScout',x.isc,
  'department',x.dept,'academy',x.acad,
  'count',least(9,3+(x.dept-1)/5+x.isc),
  'seesGrowth',x.pr>0 or x.dept>=10,
  'legendaryUnlocked',x.level>=20,
  'odds',jsonb_build_object(
   'rare',round(15+.4*x.s,1),'epic',round(2+.2*x.s,1),
   'legendary',case when x.level>=20 then round(.1+.05*x.s,2) else 0 end),
  'ageRange',jsonb_build_array(19+case when x.acad>=10 then 0 else 1 end,29-(x.acad-1)/3))
 from (select c.level,least(100,greatest(1,coalesce((c.attributes->>'scouting')::int,50))) scouting,
   least(3,coalesce((c.skills->>'Talent Spotter')::int,0)) ts,least(3,coalesce((c.skills->>'Potential Reader')::int,0)) pr,
   least(3,coalesce((c.skills->>'Hidden Gem')::int,0)) hg,least(3,coalesce((c.skills->>'International Scout')::int,0)) isc,
   endzone_private.endzone_facility_level(p_user,'scouting-department') dept,endzone_private.endzone_facility_level(p_user,'youth-academy') acad,
   greatest(0,least(100,coalesce((c.attributes->>'scouting')::int,50))-50)+8*least(3,coalesce((c.skills->>'Talent Spotter')::int,0))+2*(endzone_private.endzone_facility_level(p_user,'scouting-department')-1) s
  from public.endzone_coaches c where c.user_id=p_user) x
$$;

-- Position shape of the stat profile (offsets around the overall rating).
create function endzone_private.endzone_prospect_shape(p_position text) returns int[]
language sql immutable set search_path='' as $$
 select case p_position
  when 'QB' then array[-4,-2,-3,6] when 'RB' then array[4,5,0,-2] when 'FB' then array[-3,-1,5,-1]
  when 'WR' then array[6,4,-6,1] when 'TE' then array[0,-1,3,0] when 'OL' then array[-8,-5,8,2]
  when 'DL' then array[-5,0,7,0] when 'LB' then array[0,1,3,0] when 'CB' then array[6,5,-6,2]
  when 'S' then array[3,2,-2,1] else array[-8,-8,4,6] end
$$;

-- Generates this week's list once; later calls in the same week return it unchanged.
create function endzone_private.endzone_ensure_prospects(p_user uuid) returns date
language plpgsql security definer set search_path='' as $$
declare wk date:=date_trunc('week',now() at time zone 'utc')::date;pf jsonb;n int;i int;roll numeric;rar text;gr text;rt int;pos text;
 shape int[];off jsonb;idn jsonb;seed uuid;age int;lo int;hi int;positions text[]:=array['QB','RB','FB','WR','WR','TE','OL','OL','OL','DL','DL','LB','LB','CB','CB','S','K','P'];
begin
 perform 1 from public.endzone_franchises where user_id=p_user for update;
 if not found then raise exception 'FRANCHISE_REQUIRED';end if;
 if exists(select 1 from endzone_private.endzone_scouting_prospects where coach_user=p_user and week=wk) then return wk;end if;
 pf:=endzone_private.endzone_scouting_profile(p_user);
 if pf is null then raise exception 'COACH_REQUIRED';end if;
 n:=(pf->>'count')::int;
 for i in 1..n loop
  roll:=random()*100;
  rar:=case when roll<(pf->'odds'->>'legendary')::numeric then 'legendary'
   when roll<(pf->'odds'->>'legendary')::numeric+(pf->'odds'->>'epic')::numeric then 'epic'
   when roll<(pf->'odds'->>'legendary')::numeric+(pf->'odds'->>'epic')::numeric+(pf->'odds'->>'rare')::numeric then 'rare' else 'common' end;
  select case rar when 'legendary' then 76 when 'epic' then 68 when 'rare' then 60 else 50 end,case rar when 'legendary' then 86 when 'epic' then 78 when 'rare' then 70 else 62 end into lo,hi;
  rt:=lo+floor(random()*(hi-lo+1))::int;
  gr:=case rar when 'legendary' then 'S' when 'epic' then 'A' when 'rare' then 'B' else 'C' end;
  if rar='common' and random()<.04*(pf->>'hiddenGem')::int then gr:='A';end if;
  pos:=positions[1+floor(random()*array_length(positions,1))::int];
  shape:=endzone_private.endzone_prospect_shape(pos);
  off:=jsonb_build_object('speed',greatest(-15,least(15,shape[1]+floor(random()*9)::int-4)),'acceleration',greatest(-15,least(15,shape[2]+floor(random()*9)::int-4)),
   'strength',greatest(-15,least(15,shape[3]+floor(random()*9)::int-4)),'skill',greatest(-15,least(15,shape[4]+floor(random()*9)::int-4)));
  seed:=gen_random_uuid();idn:=endzone_private.endzone_ai_identity(seed,i);
  age:=(pf->'ageRange'->>0)::int+floor(random()*((pf->'ageRange'->>1)::int-(pf->'ageRange'->>0)::int+1))::int;
  insert into endzone_private.endzone_scouting_prospects(coach_user,week,ordinal,position,name,skin_tone,age,rating,stat_offsets,rarity,growth,asking_cents)
  values(p_user,wk,i,pos,idn->>'name',idn->>'skinTone',age,rt,off,rar,gr,
   least(35000000000,endzone_private.endzone_ai_market_salary(pos,rt,0)*case rar when 'legendary' then 160 when 'epic' then 130 when 'rare' then 112 else 100 end/100));
 end loop;
 return wk;
end$$;

create function endzone_private.endzone_scouting_report() returns jsonb
language plpgsql security definer set search_path='' as $$
declare u uuid:=endzone_private.recruitment_account();wk date;pf jsonb;sees boolean;
begin
 wk:=endzone_private.endzone_ensure_prospects(u);
 pf:=endzone_private.endzone_scouting_profile(u);sees:=(pf->>'seesGrowth')::boolean;
 return jsonb_build_object('week',wk,'nextWeek',wk+7,'profile',pf,'prospects',coalesce((select jsonb_agg(jsonb_build_object(
  'id',p.prospect_id,'position',p.position,'name',p.name,'skinTone',p.skin_tone,'age',p.age,'rating',p.rating,'rarity',p.rarity,
  'stats',jsonb_build_object('speed',p.rating+(p.stat_offsets->>'speed')::int,'acceleration',p.rating+(p.stat_offsets->>'acceleration')::int,
   'strength',p.rating+(p.stat_offsets->>'strength')::int,'skill',p.rating+(p.stat_offsets->>'skill')::int),
  'growth',case when sees then p.growth else null end,'askingCents',p.asking_cents,'signed',p.signed_at is not null,'signedSlot',p.signed_slot) order by p.ordinal)
  from endzone_private.endzone_scouting_prospects p where p.coach_user=u and p.week=wk),'[]'::jsonb));
end$$;

create function endzone_private.endzone_sign_prospect(p_prospect uuid,p_slot int,p_revision bigint,p_request uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare u uuid:=endzone_private.recruitment_account();f public.endzone_franchises%rowtype;dst public.endzone_roster_players%rowtype;pr endzone_private.endzone_scouting_prospects%rowtype;
 payroll bigint;ai_total bigint;reserves bigint;restore_cap bigint;restore_cash bigint;yr int;result jsonb;
 reset_health jsonb:='{"fatigue":0,"injury":null,"injuryHistory":0,"lastExposure":0,"lastRecoveryMatch":0}';
begin
 if p_prospect is null or p_slot is null or p_slot not between 1 and 53 or p_revision is null or p_revision<0 or p_request is null then raise exception 'INVALID_SIGNING';end if;
 select * into f from public.endzone_franchises where user_id=u for update;
 if not found then raise exception 'FRANCHISE_REQUIRED';end if;
 select * into pr from endzone_private.endzone_scouting_prospects where prospect_id=p_prospect and coach_user=u for update;
 if not found then raise exception 'PROSPECT_UNAVAILABLE';end if;
 if pr.sign_request is not null then
  if pr.sign_request<>p_request or pr.signed_slot<>p_slot then raise exception 'PROSPECT_UNAVAILABLE';end if;
  return pr.sign_result;
 end if;
 if exists(select 1 from endzone_private.endzone_scouting_prospects where sign_request=p_request) then raise exception 'REQUEST_CONFLICT';end if;
 if pr.week<>date_trunc('week',now() at time zone 'utc')::date then raise exception 'PROSPECT_EXPIRED';end if;
 if f.roster_revision<>p_revision then raise exception 'STALE_ROSTER';end if;
 if exists(select 1 from endzone_private.endzone_match_roster_locks where franchise_user=u) then raise exception 'ROSTER_LOCKED';end if;
 if exists(select 1 from endzone_private.endzone_season_fixtures x where u in(x.home_user,x.away_user) and not exists(select 1 from endzone_private.endzone_league_rollovers y where y.season_id=x.season_id)) then raise exception 'SEASON_IN_PROGRESS';end if;
 select * into dst from public.endzone_roster_players where user_id=u and slot=p_slot for update;
 if not found or dst.position<>pr.position or exists(select 1 from endzone_private.endzone_contracts c where c.coach_user=u and c.roster_slot=p_slot and c.closed_at is null) then raise exception 'AI_SLOT_REQUIRED';end if;
 if not exists(select 1 from endzone_private.endzone_ai_sponsor_profiles where coach_user=u and roster_slot=p_slot) then raise exception 'AI_SLOT_REQUIRED';end if;
 if endzone_private.endzone_ai_renewal_active(u,p_slot) then raise exception 'AI_RENEWAL_ACTIVE';end if;
 select coalesce(sum(p.salary_cents),0),coalesce(sum(p.salary_cents) filter(where not exists(select 1 from endzone_private.endzone_contracts c where c.coach_user=u and c.roster_slot=p.slot and c.closed_at is null)),0) into payroll,ai_total from public.endzone_roster_players p where p.user_id=u;
 select coalesce(sum(c.reserved_cents),0),coalesce(sum(greatest(0,c.original_ai_salary_cents-c.salary_cents)),0),coalesce(sum(c.original_ai_salary_cents),0) into reserves,restore_cap,restore_cash from endzone_private.endzone_contracts c where c.coach_user=u and c.closed_at is null;
 if payroll-dst.salary_cents+pr.asking_cents+restore_cap>f.salary_cap_cents then raise exception 'SALARY_CAP';end if;
 if 2*(ai_total-dst.salary_cents+pr.asking_cents)+reserves+restore_cash>f.balance_cents then raise exception 'INSUFFICIENT_RESERVED_CASH';end if;
 -- Same order as an AI free-agent signing: archive the replaced player, then write the new identity.
 perform endzone_private.endzone_archive_ai_slot(dst,'prospect_signing');
 delete from endzone_private.endzone_ai_sponsor_profiles where coach_user=u and roster_slot=p_slot;
 update public.endzone_roster_players set name=pr.name,rating=pr.rating,skin_tone=pr.skin_tone,salary_cents=pr.asking_cents,health=reset_health,health_revision=dst.health_revision+1 where user_id=u and slot=p_slot;
 -- After the identity trigger reset them: the prospect's own rarity, growth and stat profile.
 update public.endzone_roster_players set rarity=pr.rarity,growth=pr.growth,stat_offsets=pr.stat_offsets where user_id=u and slot=p_slot;
 -- Age: the identity stores a debut age of 19-23 and a debut year; an older prospect debuts at 23 in an earlier year.
 yr:=endzone_private.endzone_current_world_year();
 update endzone_private.endzone_ai_sponsor_profiles set debut_age=least(23,pr.age),debut_world_year=yr-greatest(0,pr.age-23) where coach_user=u and roster_slot=p_slot;
 if not found then raise exception 'AI_IDENTITY_MISSING';end if;
 insert into endzone_private.endzone_health_events(user_id,player_kind,slot,event_id,event_kind,previous_revision,revision,health) values(u,'ai',p_slot,p_request,'identity_reset',dst.health_revision,dst.health_revision+1,reset_health);
 update public.endzone_franchises set roster_revision=f.roster_revision+1 where user_id=u;
 result:=jsonb_build_object('requestId',p_request,'prospectId',p_prospect,'slot',p_slot,'name',pr.name,'position',pr.position,'rating',pr.rating,'rarity',pr.rarity,'age',pr.age,'salaryCents',pr.asking_cents,'replaced',dst.name,'revision',f.roster_revision+1);
 update endzone_private.endzone_scouting_prospects set signed_slot=p_slot,signed_at=clock_timestamp(),sign_request=p_request,sign_result=result where prospect_id=p_prospect;
 return result;
end$$;

create function public.endzone_scouting_report() returns jsonb language sql security invoker set search_path='' as $$select endzone_private.endzone_scouting_report()$$;
create function public.endzone_sign_prospect(p_prospect uuid,p_slot int,p_revision bigint,p_request uuid) returns jsonb language sql security invoker set search_path='' as $$select endzone_private.endzone_sign_prospect(p_prospect,p_slot,p_revision,p_request)$$;

-- Roster snapshot: rarity, growth (when the coach can see it), stat profile and the growth-adjusted point cost.
create or replace function endzone_private.endzone_bound_roster_snapshot() returns jsonb
language sql stable security definer set search_path='' as $$
 select jsonb_build_object('revision',f.roster_revision,'capCents',f.salary_cap_cents,'reservedCents',coalesce((select sum(c.reserved_cents) from endzone_private.endzone_contracts c where c.coach_user=f.user_id),0),
 'players',coalesce((select jsonb_agg(jsonb_build_object('slot',p.slot,'position',p.position,'name',coalesce(a.name,p.name),'rating',case when c.contract_id is null then p.rating else null end,'level',a.level,'salaryCents',p.salary_cents,'depth',p.depth,'skinTone',case when c.contract_id is null then p.skin_tone else null end,'matches',case when c.contract_id is null then coalesce(ap.matches,0) else null end,'marketSalaryCents',case when c.contract_id is null then endzone_private.endzone_ai_market_salary(p.position,p.rating,coalesce(ap.matches,0)) else null end,'human',c.contract_id is not null,'health',coalesce(a.health,p.health),'healthRevision',coalesce(a.health_revision,p.health_revision),
  'xp',case when c.contract_id is null then p.xp else null end,'growthXp',case when c.contract_id is null then p.growth_xp else null end,'pointCostXp',case when c.contract_id is null and p.rating<99 then endzone_private.endzone_ai_point_cost_for(p.rating,p.growth) else null end,
  'rarity',case when c.contract_id is null then p.rarity else null end,
  'growth',case when c.contract_id is null and (endzone_private.endzone_scouting_profile(f.user_id)->>'seesGrowth')::boolean then p.growth else null end,
  'stats',case when c.contract_id is null and p.stat_offsets is not null then jsonb_build_object('speed',least(99,greatest(1,p.rating+(p.stat_offsets->>'speed')::int)),'acceleration',least(99,greatest(1,p.rating+(p.stat_offsets->>'acceleration')::int)),'strength',least(99,greatest(1,p.rating+(p.stat_offsets->>'strength')::int)),'skill',least(99,greatest(1,p.rating+(p.stat_offsets->>'skill')::int))) else null end) order by p.slot)
 from public.endzone_roster_players p left join endzone_private.endzone_contracts c on c.coach_user=p.user_id and c.roster_slot=p.slot and c.closed_at is null left join public.endzone_athletes a on a.user_id=c.athlete_user and a.slot=c.athlete_slot left join endzone_private.endzone_ai_sponsor_profiles ap on ap.coach_user=p.user_id and ap.roster_slot=p.slot and c.contract_id is null where p.user_id=f.user_id),'[]'::jsonb))
 from public.endzone_franchises f where f.user_id=auth.uid() and coalesce(auth.jwt()->>'is_anonymous','false')='false'
$$;

-- Match roster capture: a computer player's stat profile travels with his locked snapshot (Step 106).
CREATE OR REPLACE FUNCTION endzone_private.endzone_capture_roster_team(p_match uuid, p_user uuid, p_side text)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
 select coalesce(jsonb_agg(jsonb_build_object(
 'id',p_match::text||':'||p_side||':'||p.slot,'rosterUser',p.user_id,'slot',p.slot,
 'position',p.position,'depth',p.depth,'rating',case when c.contract_id is null then p.rating else null end,
 'age',case when c.contract_id is null then ap.debut_age+endzone_private.endzone_current_world_year()-ap.debut_world_year else a.debut_age+endzone_private.endzone_current_world_year()-a.debut_world_year end,
 'contractId',c.contract_id,'athleteUser',c.athlete_user,'athleteSlot',c.athlete_slot,
 'equipment',case when a.user_id is null then null else coalesce((select jsonb_object_agg(l.slot,l.gear_id) from endzone_private.endzone_equipment_loadout l where l.user_id=a.user_id and l.athlete_slot=a.slot),'{}'::jsonb) end,
 'aiSponsorGear',case when c.contract_id is null then (select i.gear_id from endzone_private.endzone_ai_gear_issues i join endzone_private.endzone_sponsor_contracts s on s.contract_id=i.sponsor_id join endzone_private.endzone_equipment_catalog g on g.gear_id=i.gear_id where i.coach_user=p.user_id and i.roster_slot=p.slot and s.user_id=p.user_id and s.subject_slot=0 and s.starts_at<=now() and s.ends_at>now() and p.position=any(g.positions) and g.min_level<=case when p.rating<55 then 1 when p.rating<65 then 5 when p.rating<78 then 15 when p.rating<90 then 35 else 60 end order by i.issued_at desc,i.request_id limit 1) else null end,
 'aiName',case when c.contract_id is null then p.name else null end,'aiSkinTone',case when c.contract_id is null then p.skin_tone else null end,
 'aiStats',case when c.contract_id is null then p.stat_offsets else null end,
 'aiOwnedGear',case when c.contract_id is null and ap.identity_id is not null then coalesce(ag.loadout,'{}'::jsonb) else null end,
 'aiLifestyle',case when c.contract_id is null and ap.identity_id is not null then jsonb_build_object(
 'personality',endzone_private.endzone_ai_personality(ap.identity_id),'inputs',jsonb_build_object(
 'vehicleComfort',coalesce(av.comfort,0),'vehiclePrestige',coalesce(av.prestige,0),
 'homeComfort',coalesce(ah.comfort,0),'homePrestige',coalesce(ah.prestige,0),'homeStability',coalesce(ah.stability,0))) else null end,
 'lifestyle',case when a.user_id is null then null else jsonb_build_object(
 'personality',coalesce(ls.personality,'humble'),'inputs',jsonb_build_object(
 'vehicleComfort',coalesce(vc.comfort,0),'vehiclePrestige',coalesce(vc.prestige,0),
 'homeComfort',coalesce(pc.comfort,0),'homePrestige',coalesce(pc.prestige,0),'homeStability',coalesce(pc.stability,0))) end,
 'attributes',a.attributes,'skills',a.skills,'level',a.level,'specialization',a.specialization,'specializationRank',a.specialization_rank,'trait',a.trait,'progressionRevision',a.progression_revision,
 'health',coalesce(a.health,p.health),'healthRevision',coalesce(a.health_revision,p.health_revision),
 'behaviorProgress',coalesce(bp.progress,'{"disciplineBonus":0,"composureBonus":0,"professionalism":50,"matches":0}'::jsonb),
 'relationship',coalesce(cr.relationship,'{"trust":60,"respect":60,"matches":0}'::jsonb)
 ) order by p.slot),'[]'::jsonb)
 from public.endzone_roster_players p
 left join endzone_private.endzone_contracts c on c.coach_user=p.user_id and c.roster_slot=p.slot and c.closed_at is null
 left join public.endzone_athletes a on a.user_id=c.athlete_user and a.slot=c.athlete_slot
 left join endzone_private.endzone_athlete_behavior bp on bp.user_id=a.user_id and bp.slot=a.slot
 left join endzone_private.endzone_coach_relationships cr on cr.athlete_user=a.user_id and cr.athlete_slot=a.slot and cr.coach_user=p.user_id
 left join endzone_private.endzone_athlete_lifestyle ls on ls.user_id=a.user_id and ls.athlete_slot=a.slot
 left join endzone_private.endzone_vehicle_catalog vc on vc.vehicle_id=ls.vehicle_id
 left join endzone_private.endzone_property_catalog pc on pc.property_id=ls.property_id
 left join endzone_private.endzone_ai_sponsor_profiles ap on ap.coach_user=p.user_id and ap.roster_slot=p.slot and c.contract_id is null
 left join lateral(
  select jsonb_object_agg(x.slot,x.gear_id) as loadout from (
   select distinct on (g.slot) g.slot,g.gear_id
   from (
    select o.asset_id as gear_id from endzone_private.endzone_ai_personal_assets o where o.identity_id=ap.identity_id and o.asset_kind='equipment'
    union
    select s.gift_id from endzone_private.endzone_ai_sponsor_contracts s where s.identity_id=ap.identity_id and s.gift_id is not null
   ) owned join endzone_private.endzone_equipment_catalog g on g.gear_id=owned.gear_id
   where p.position=any(g.positions) and g.min_level<=case when p.rating<55 then 1 when p.rating<65 then 5 when p.rating<78 then 15 when p.rating<90 then 35 else 60 end
   order by g.slot,g.min_level desc,g.price_cents desc,g.gear_id
  ) x
 ) ag on ap.identity_id is not null
 left join lateral(
  select v.comfort,v.prestige from endzone_private.endzone_ai_personal_assets o join endzone_private.endzone_vehicle_catalog v on v.vehicle_id=o.asset_id
  where o.identity_id=ap.identity_id and o.asset_kind='vehicle'
  order by case when endzone_private.endzone_ai_personality(ap.identity_id) in ('flashy','materialistic') then v.prestige*3+v.comfort else v.comfort*3+v.prestige end desc,v.price_cents,v.vehicle_id limit 1
 ) av on ap.identity_id is not null
 left join lateral(
  select h.comfort,h.prestige,h.stability from endzone_private.endzone_ai_personal_assets o join endzone_private.endzone_property_catalog h on h.property_id=o.asset_id
  where o.identity_id=ap.identity_id and o.asset_kind='property'
  order by case when endzone_private.endzone_ai_personality(ap.identity_id) in ('flashy','materialistic') then h.prestige*3+h.comfort else h.stability*3+h.comfort end desc,h.price_cents,h.property_id limit 1
 ) ah on ap.identity_id is not null
 where p.user_id=p_user
$function$;

revoke all on function endzone_private.endzone_valid_ai_stats(jsonb),endzone_private.endzone_ai_point_cost_for(int,text),endzone_private.endzone_grow_ai_players(uuid),endzone_private.endzone_scouting_profile(uuid),endzone_private.endzone_prospect_shape(text),
 endzone_private.endzone_ensure_prospects(uuid),endzone_private.endzone_scouting_report(),endzone_private.endzone_sign_prospect(uuid,int,bigint,uuid),
 public.endzone_scouting_report(),public.endzone_sign_prospect(uuid,int,bigint,uuid),endzone_private.endzone_bound_roster_snapshot() from public,anon,authenticated;
grant execute on function endzone_private.endzone_scouting_report(),endzone_private.endzone_sign_prospect(uuid,int,bigint,uuid),
 public.endzone_scouting_report(),public.endzone_sign_prospect(uuid,int,bigint,uuid),endzone_private.endzone_bound_roster_snapshot() to authenticated;
do $$begin if exists(select 1 from pg_roles where rolname='service_role') then
 execute 'revoke all on function endzone_private.endzone_valid_ai_stats(jsonb),endzone_private.endzone_ai_point_cost_for(int,text),endzone_private.endzone_grow_ai_players(uuid),endzone_private.endzone_scouting_profile(uuid),endzone_private.endzone_ensure_prospects(uuid),endzone_private.endzone_scouting_report(),endzone_private.endzone_sign_prospect(uuid,int,bigint,uuid) from service_role';
 execute 'revoke all on endzone_private.endzone_scouting_prospects from service_role';
 end if;end$$;
commit;
