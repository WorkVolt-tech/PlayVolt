-- Step 118 (owner 2026-12-27 "next" — the "Features not started yet" list, team building: season draft).
-- When a ZoneBowl season ends, its 8 teams (the coach and his 7 computer opponents) hold a draft of young players.
-- * Draft class: 24 new players, aged 19-22, with rarity, stat profile and growth like the weekly scouting list
--   (Step 106). Better leagues bring better classes: rare 20 + 5(L-1) %, epic 4 + 3(L-1) %, legendary 0.5 + 0.7(L-1) %
--   for league L = 1 (Development) .. 6 (Elite) — Elite: rare 45 %, epic 19 %, legendary 4 %.
-- * Order: worst team first, the champion last — teams that missed the playoffs by seed (8th seed first), then the
--   two semi-final losers (worse seed first), the runner-up, the champion. Two rounds, same order: 16 picks.
-- * Computer teams pick at once (best rating left); the draft waits for the coach on his picks. He may pass a pick.
--   If he starts another season's draft before finishing, his remaining picks are made for him (best rating left).
-- * A drafted player is the coach's until he signs or releases him (no time limit). Signing replaces a computer
--   player at the same position, with the same rules as signing a scouted player (revision, roster lock, between
--   league seasons, salary cap, reserved cash, renewal), at a rookie salary: 60 % of the market salary.
-- * Growth is shown with Potential Reader, Scouting Department 10+ or the Draft Master skill (any rank).
-- * Computer teams' picks leave the class (their rosters don't change yet: "computer rosters change" is a later step).
-- * Inbox: "draft_open" when the draft reaches the coach's first pick.
begin;
create table endzone_private.endzone_drafts(
 draft_id uuid primary key default gen_random_uuid(),
 season_id uuid not null unique references endzone_private.endzone_zb_seasons(season_id) on delete cascade,
 coach_user uuid not null references public.endzone_franchises(user_id) on delete cascade,
 league int not null check(league between 1 and 6),
 pick_order uuid[] not null check(cardinality(pick_order)=8),
 rounds int not null default 2 check(rounds=2),
 current_pick int not null default 1 check(current_pick between 1 and 17),
 status text not null default 'open' check(status in('open','complete')),
 created_at timestamptz not null default clock_timestamp(),completed_at timestamptz,
 check((status='complete')=(completed_at is not null)),
 check((status='complete')=(current_pick=17))
);
create unique index endzone_one_open_draft on endzone_private.endzone_drafts(coach_user) where status='open';
create table endzone_private.endzone_draft_prospects(
 prospect_id uuid primary key default gen_random_uuid(),
 draft_id uuid not null references endzone_private.endzone_drafts(draft_id) on delete cascade,
 ordinal int not null check(ordinal between 1 and 24),
 position text not null check(position in('QB','RB','FB','WR','TE','OL','DL','LB','CB','S','K','P')),
 name text not null check(char_length(name) between 2 and 40),
 skin_tone text not null,
 age int not null check(age between 19 and 22),
 rating int not null check(rating between 40 and 90),
 stat_offsets jsonb not null check(endzone_private.endzone_valid_ai_stats(stat_offsets)),
 rarity text not null check(rarity in('common','rare','epic','legendary')),
 growth text not null check(growth in('C','B','A','S')),
 rookie_cents bigint not null check(rookie_cents between 1000000 and 35000000000),
 signed_slot int check(signed_slot between 1 and 53),signed_at timestamptz,sign_request uuid unique,sign_result jsonb,
 released_at timestamptz,
 unique(draft_id,ordinal),
 check((signed_at is null)=(signed_slot is null) and (signed_at is null)=(sign_request is null)),
 check(signed_at is null or released_at is null)
);
-- One row per pick made. prospect_id null = the coach passed.
create table endzone_private.endzone_draft_picks(
 draft_id uuid not null references endzone_private.endzone_drafts(draft_id) on delete cascade,
 pick_no int not null check(pick_no between 1 and 16),
 team_id uuid not null,
 prospect_id uuid unique references endzone_private.endzone_draft_prospects(prospect_id) on delete cascade,
 auto boolean not null,
 request_id uuid unique,
 made_at timestamptz not null default clock_timestamp(),
 primary key(draft_id,pick_no)
);
alter table endzone_private.endzone_drafts enable row level security;
alter table endzone_private.endzone_draft_prospects enable row level security;
alter table endzone_private.endzone_draft_picks enable row level security;
revoke all on endzone_private.endzone_drafts,endzone_private.endzone_draft_prospects,endzone_private.endzone_draft_picks from public,anon,authenticated;

alter table endzone_private.endzone_ai_departure_archive drop constraint endzone_ai_departure_archive_reason_check;
alter table endzone_private.endzone_ai_departure_archive add constraint endzone_ai_departure_archive_reason_check
 check(reason in('human_signing','human_trade','roster_reset','roster_removed','profile_removed','free_agent_signing','prospect_signing','draft_signing'));
alter table endzone_private.endzone_career_notifications
 drop constraint endzone_career_notifications_kind_check,
 add constraint endzone_career_notifications_kind_check check(kind in('application','application_status','contract_offer','offer_status','contract_signed','contract_closed','salary_paid','release_paid','match_invitation','invitation_status','match_result','athlete_match','renewal_offer','renewal_status','trade_completed','ai_payroll','ai_renewal','ai_offer','ai_signed','athlete_retired','ai_retired','gear_offer','gear_offer_status','sponsor_signed','sponsor_bonus','sponsor_expired','lifestyle_signed','season_scheduled','league_replay','league_void','playoff_berth','playoff_missed','playoff_eliminated','league_champion','playing_time_complaint','coach_talk','practice_scheduled','part_ways_request','part_ways_status','draft_open'));

create function endzone_private.endzone_draft_odds(p_league int) returns jsonb language sql immutable set search_path='' as $$
 select jsonb_build_object('rare',20+5*(p_league-1),'epic',4+3*(p_league-1),'legendary',round(.5+.7*(p_league-1),1))
$$;
create function endzone_private.endzone_draft_sees_growth(p_user uuid) returns boolean language sql stable security definer set search_path='' as $$
 select coalesce((endzone_private.endzone_scouting_profile(p_user)->>'seesGrowth')::boolean,false)
  or coalesce((select least(3,coalesce((c.skills->>'Draft Master')::int,0))>0 from public.endzone_coaches c where c.user_id=p_user),false)
$$;
create function endzone_private.endzone_draft_team(d endzone_private.endzone_drafts,p_pick int) returns uuid language sql immutable set search_path='' as $$
 select d.pick_order[1+(p_pick-1)%8]
$$;

-- Worst first, champion last.
create function endzone_private.endzone_draft_order(p_season uuid) returns uuid[]
language sql stable security definer set search_path='' as $$
 with s as (select champion from endzone_private.endzone_zb_seasons where season_id=p_season),
 fin as (select unnest(array[home_id,away_id]) team from endzone_private.endzone_zb_fixtures where season_id=p_season and playoff_round=2),
 semi as (select unnest(array[home_id,away_id]) team from endzone_private.endzone_zb_fixtures where season_id=p_season and playoff_round=1)
 select array_agg(t.team order by case when t.team=(select champion from s) then 1 when t.team in(select team from fin) then 2 when t.team in(select team from semi) then 3 else 4 end desc,t.seed desc)
 from endzone_private.endzone_zb_standings(p_season) t
$$;

create function endzone_private.endzone_draft_class(p_draft uuid,p_league int) returns void
language plpgsql security definer set search_path='' as $$
declare odds jsonb:=endzone_private.endzone_draft_odds(p_league);i int;roll numeric;rar text;lo int;hi int;rt int;pos text;shape int[];off jsonb;idn jsonb;
 positions text[]:=array['QB','RB','FB','WR','WR','TE','OL','OL','OL','DL','DL','LB','LB','CB','CB','S','K','P'];
begin
 for i in 1..24 loop
  roll:=random()*100;
  rar:=case when roll<(odds->>'legendary')::numeric then 'legendary' when roll<(odds->>'legendary')::numeric+(odds->>'epic')::numeric then 'epic'
   when roll<(odds->>'legendary')::numeric+(odds->>'epic')::numeric+(odds->>'rare')::numeric then 'rare' else 'common' end;
  select case rar when 'legendary' then 76 when 'epic' then 68 when 'rare' then 60 else 50 end,case rar when 'legendary' then 86 when 'epic' then 78 when 'rare' then 70 else 62 end into lo,hi;
  rt:=lo+floor(random()*(hi-lo+1))::int;
  pos:=positions[1+floor(random()*array_length(positions,1))::int];
  shape:=endzone_private.endzone_prospect_shape(pos);
  off:=jsonb_build_object('speed',greatest(-15,least(15,shape[1]+floor(random()*9)::int-4)),'acceleration',greatest(-15,least(15,shape[2]+floor(random()*9)::int-4)),
   'strength',greatest(-15,least(15,shape[3]+floor(random()*9)::int-4)),'skill',greatest(-15,least(15,shape[4]+floor(random()*9)::int-4)));
  idn:=endzone_private.endzone_ai_identity(gen_random_uuid(),i);
  insert into endzone_private.endzone_draft_prospects(draft_id,ordinal,position,name,skin_tone,age,rating,stat_offsets,rarity,growth,rookie_cents)
  values(p_draft,i,pos,idn->>'name',idn->>'skinTone',19+floor(random()*4)::int,rt,off,rar,
   case rar when 'legendary' then 'S' when 'epic' then 'A' when 'rare' then 'B' else 'C' end,
   greatest(1000000,least(35000000000,endzone_private.endzone_ai_market_salary(pos,rt,0)*60/100)));
 end loop;
end$$;

-- Makes every pick that doesn't need the coach: computer teams, and the coach's too when p_for_coach.
create function endzone_private.endzone_draft_run(p_draft uuid,p_for_coach boolean) returns void
language plpgsql security definer set search_path='' as $$
declare d endzone_private.endzone_drafts%rowtype;team uuid;best uuid;
begin
 select * into d from endzone_private.endzone_drafts where draft_id=p_draft for update;
 if not found or d.status<>'open' then return;end if;
 while d.current_pick<=8*d.rounds loop
  team:=endzone_private.endzone_draft_team(d,d.current_pick);
  exit when team=d.coach_user and not p_for_coach;
  select p.prospect_id into best from endzone_private.endzone_draft_prospects p where p.draft_id=p_draft
   and not exists(select 1 from endzone_private.endzone_draft_picks k where k.prospect_id=p.prospect_id) order by p.rating desc,p.ordinal limit 1;
  insert into endzone_private.endzone_draft_picks(draft_id,pick_no,team_id,prospect_id,auto) values(p_draft,d.current_pick,team,best,true);
  d.current_pick:=d.current_pick+1;
 end loop;
 update endzone_private.endzone_drafts set current_pick=d.current_pick,status=case when d.current_pick>8*d.rounds then 'complete' else 'open' end,
  completed_at=case when d.current_pick>8*d.rounds then clock_timestamp() end where draft_id=p_draft;
 if d.current_pick<=8*d.rounds then
  perform endzone_private.endzone_emit_career_notification(d.coach_user,'draft_open:'||p_draft,'draft_open',
   jsonb_build_object('league',endzone_private.endzone_zb_league_name(d.league),'pick',d.current_pick));
 end if;
end$$;

create function endzone_private.endzone_draft_open() returns trigger
language plpgsql security definer set search_path='' as $$
declare old_draft uuid;d uuid;
begin
 if new.status<>'complete' or old.status='complete' then return null;end if;
 if exists(select 1 from endzone_private.endzone_drafts where season_id=new.season_id) then return null;end if;
 for old_draft in select draft_id from endzone_private.endzone_drafts where coach_user=new.coach_user and status='open' loop
  perform endzone_private.endzone_draft_run(old_draft,true);
 end loop;
 insert into endzone_private.endzone_drafts(season_id,coach_user,league,pick_order)
 values(new.season_id,new.coach_user,new.league,endzone_private.endzone_draft_order(new.season_id)) returning draft_id into d;
 perform endzone_private.endzone_draft_class(d,new.league);
 perform endzone_private.endzone_draft_run(d,false);
 return null;
end$$;
create trigger endzone_zb_draft_open after update of status on endzone_private.endzone_zb_seasons for each row execute function endzone_private.endzone_draft_open();

create function endzone_private.endzone_draft_prospect_json(p endzone_private.endzone_draft_prospects,p_sees boolean) returns jsonb language sql stable set search_path='' as $$
 select jsonb_build_object('id',p.prospect_id,'position',p.position,'name',p.name,'skinTone',p.skin_tone,'age',p.age,'rating',p.rating,'rarity',p.rarity,
  'stats',jsonb_build_object('speed',least(99,greatest(1,p.rating+(p.stat_offsets->>'speed')::int)),'acceleration',least(99,greatest(1,p.rating+(p.stat_offsets->>'acceleration')::int)),
   'strength',least(99,greatest(1,p.rating+(p.stat_offsets->>'strength')::int)),'skill',least(99,greatest(1,p.rating+(p.stat_offsets->>'skill')::int))),
  'growth',case when p_sees then p.growth end,'rookieCents',p.rookie_cents)
$$;

-- The coach's draft room: his latest draft (order, picks, players left) and his drafted players not yet signed.
create function endzone_private.endzone_draft_room() returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare u uuid:=endzone_private.recruitment_account();d endzone_private.endzone_drafts%rowtype;sees boolean;
begin
 if not exists(select 1 from public.endzone_franchises where user_id=u) then raise exception 'FRANCHISE_REQUIRED';end if;
 sees:=endzone_private.endzone_draft_sees_growth(u);
 select * into d from endzone_private.endzone_drafts where coach_user=u order by created_at desc limit 1;
 return jsonb_build_object('seesGrowth',sees,
  'draft',case when d.draft_id is null then null else jsonb_build_object('id',d.draft_id,'league',d.league,'leagueName',endzone_private.endzone_zb_league_name(d.league),
   'status',d.status,'currentPick',d.current_pick,'totalPicks',8*d.rounds,'onClock',d.status='open' and endzone_private.endzone_draft_team(d,d.current_pick)=u,
   'odds',endzone_private.endzone_draft_odds(d.league),
   'picks',(select jsonb_agg(jsonb_build_object('pick',n,'round',1+(n-1)/8,'team',coalesce((select name from endzone_private.endzone_cpu_teams where team_id=endzone_private.endzone_draft_team(d,n)),(select name from public.endzone_franchises where user_id=endzone_private.endzone_draft_team(d,n))),
     'mine',endzone_private.endzone_draft_team(d,n)=u,'made',k.pick_no is not null,'passed',k.pick_no is not null and k.prospect_id is null,'auto',k.auto,
     'player',case when p.prospect_id is null then null else jsonb_build_object('name',p.name,'position',p.position,'rating',p.rating,'rarity',p.rarity) end) order by n)
    from generate_series(1,8*d.rounds) n left join endzone_private.endzone_draft_picks k on k.draft_id=d.draft_id and k.pick_no=n
    left join endzone_private.endzone_draft_prospects p on p.prospect_id=k.prospect_id),
   'available',coalesce((select jsonb_agg(endzone_private.endzone_draft_prospect_json(p,sees) order by p.rating desc,p.ordinal) from endzone_private.endzone_draft_prospects p
    where p.draft_id=d.draft_id and not exists(select 1 from endzone_private.endzone_draft_picks k where k.prospect_id=p.prospect_id)),'[]'::jsonb)) end,
  'rights',coalesce((select jsonb_agg(endzone_private.endzone_draft_prospect_json(p,sees)||jsonb_build_object('pick',k.pick_no,'leagueName',endzone_private.endzone_zb_league_name(x.league)) order by x.created_at desc,k.pick_no)
   from endzone_private.endzone_draft_picks k join endzone_private.endzone_drafts x using(draft_id) join endzone_private.endzone_draft_prospects p on p.prospect_id=k.prospect_id
   where x.coach_user=u and k.team_id=u and p.signed_at is null and p.released_at is null),'[]'::jsonb));
end$$;

-- The coach's pick (p_prospect null = pass). Idempotent per request.
create function endzone_private.endzone_draft_pick(p_draft uuid,p_prospect uuid,p_request uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare u uuid:=endzone_private.recruitment_account();d endzone_private.endzone_drafts%rowtype;k endzone_private.endzone_draft_picks%rowtype;
begin
 if p_draft is null or p_request is null then raise exception 'INVALID_PICK';end if;
 select * into d from endzone_private.endzone_drafts where draft_id=p_draft and coach_user=u for update;
 if not found then raise exception 'DRAFT_UNAVAILABLE';end if;
 select * into k from endzone_private.endzone_draft_picks where request_id=p_request;
 if found then
  if k.draft_id<>p_draft or k.prospect_id is distinct from p_prospect then raise exception 'REQUEST_CONFLICT';end if;
  return jsonb_build_object('pick',k.pick_no,'prospectId',k.prospect_id);
 end if;
 if d.status<>'open' or endzone_private.endzone_draft_team(d,d.current_pick)<>u then raise exception 'NOT_YOUR_PICK';end if;
 if p_prospect is not null and (not exists(select 1 from endzone_private.endzone_draft_prospects where prospect_id=p_prospect and draft_id=p_draft)
  or exists(select 1 from endzone_private.endzone_draft_picks where prospect_id=p_prospect)) then raise exception 'PROSPECT_UNAVAILABLE';end if;
 insert into endzone_private.endzone_draft_picks(draft_id,pick_no,team_id,prospect_id,auto,request_id) values(p_draft,d.current_pick,u,p_prospect,false,p_request);
 update endzone_private.endzone_drafts set current_pick=d.current_pick+1,status=case when d.current_pick+1>8*d.rounds then 'complete' else 'open' end,
  completed_at=case when d.current_pick+1>8*d.rounds then clock_timestamp() end where draft_id=p_draft;
 perform endzone_private.endzone_draft_run(p_draft,false);
 return jsonb_build_object('pick',d.current_pick,'prospectId',p_prospect);
end$$;

create function endzone_private.endzone_release_draftee(p_prospect uuid) returns void
language plpgsql security definer set search_path='' as $$
declare u uuid:=endzone_private.recruitment_account();
begin
 update endzone_private.endzone_draft_prospects p set released_at=clock_timestamp() from endzone_private.endzone_draft_picks k
 where p.prospect_id=p_prospect and k.prospect_id=p.prospect_id and k.team_id=u and p.signed_at is null and p.released_at is null;
 if not found then raise exception 'PROSPECT_UNAVAILABLE';end if;
end$$;

-- Same rules and order as endzone_sign_prospect (Step 106), at the rookie salary.
create function endzone_private.endzone_sign_draftee(p_prospect uuid,p_slot int,p_revision bigint,p_request uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare u uuid:=endzone_private.recruitment_account();f public.endzone_franchises%rowtype;dst public.endzone_roster_players%rowtype;pr endzone_private.endzone_draft_prospects%rowtype;
 payroll bigint;ai_total bigint;reserves bigint;restore_cap bigint;restore_cash bigint;yr int;result jsonb;
 reset_health jsonb:='{"fatigue":0,"injury":null,"injuryHistory":0,"lastExposure":0,"lastRecoveryMatch":0}';
begin
 if p_prospect is null or p_slot is null or p_slot not between 1 and 53 or p_revision is null or p_revision<0 or p_request is null then raise exception 'INVALID_SIGNING';end if;
 select * into f from public.endzone_franchises where user_id=u for update;
 if not found then raise exception 'FRANCHISE_REQUIRED';end if;
 select p.* into pr from endzone_private.endzone_draft_prospects p join endzone_private.endzone_draft_picks k on k.prospect_id=p.prospect_id
  where p.prospect_id=p_prospect and k.team_id=u for update of p;
 if not found then raise exception 'PROSPECT_UNAVAILABLE';end if;
 if pr.sign_request is not null then
  if pr.sign_request<>p_request or pr.signed_slot<>p_slot then raise exception 'PROSPECT_UNAVAILABLE';end if;
  return pr.sign_result;
 end if;
 if pr.released_at is not null then raise exception 'PROSPECT_UNAVAILABLE';end if;
 if exists(select 1 from endzone_private.endzone_draft_prospects where sign_request=p_request) or exists(select 1 from endzone_private.endzone_scouting_prospects where sign_request=p_request) then raise exception 'REQUEST_CONFLICT';end if;
 if f.roster_revision<>p_revision then raise exception 'STALE_ROSTER';end if;
 if exists(select 1 from endzone_private.endzone_match_roster_locks where franchise_user=u) then raise exception 'ROSTER_LOCKED';end if;
 if exists(select 1 from endzone_private.endzone_season_fixtures x where u in(x.home_user,x.away_user) and not exists(select 1 from endzone_private.endzone_league_rollovers y where y.season_id=x.season_id)) then raise exception 'SEASON_IN_PROGRESS';end if;
 select * into dst from public.endzone_roster_players where user_id=u and slot=p_slot for update;
 if not found or dst.position<>pr.position or exists(select 1 from endzone_private.endzone_contracts c where c.coach_user=u and c.roster_slot=p_slot and c.closed_at is null) then raise exception 'AI_SLOT_REQUIRED';end if;
 if not exists(select 1 from endzone_private.endzone_ai_sponsor_profiles where coach_user=u and roster_slot=p_slot) then raise exception 'AI_SLOT_REQUIRED';end if;
 if endzone_private.endzone_ai_renewal_active(u,p_slot) then raise exception 'AI_RENEWAL_ACTIVE';end if;
 select coalesce(sum(p.salary_cents),0),coalesce(sum(p.salary_cents) filter(where not exists(select 1 from endzone_private.endzone_contracts c where c.coach_user=u and c.roster_slot=p.slot and c.closed_at is null)),0) into payroll,ai_total from public.endzone_roster_players p where p.user_id=u;
 select coalesce(sum(c.reserved_cents),0),coalesce(sum(greatest(0,c.original_ai_salary_cents-c.salary_cents)),0),coalesce(sum(c.original_ai_salary_cents),0) into reserves,restore_cap,restore_cash from endzone_private.endzone_contracts c where c.coach_user=u and c.closed_at is null;
 if payroll-dst.salary_cents+pr.rookie_cents+restore_cap>f.salary_cap_cents then raise exception 'SALARY_CAP';end if;
 if 2*(ai_total-dst.salary_cents+pr.rookie_cents)+reserves+restore_cash>f.balance_cents then raise exception 'INSUFFICIENT_RESERVED_CASH';end if;
 perform endzone_private.endzone_archive_ai_slot(dst,'draft_signing');
 delete from endzone_private.endzone_ai_sponsor_profiles where coach_user=u and roster_slot=p_slot;
 update public.endzone_roster_players set name=pr.name,rating=pr.rating,skin_tone=pr.skin_tone,salary_cents=pr.rookie_cents,health=reset_health,health_revision=dst.health_revision+1 where user_id=u and slot=p_slot;
 update public.endzone_roster_players set rarity=pr.rarity,growth=pr.growth,stat_offsets=pr.stat_offsets where user_id=u and slot=p_slot;
 yr:=endzone_private.endzone_current_world_year();
 update endzone_private.endzone_ai_sponsor_profiles set debut_age=pr.age,debut_world_year=yr where coach_user=u and roster_slot=p_slot;
 if not found then raise exception 'AI_IDENTITY_MISSING';end if;
 insert into endzone_private.endzone_health_events(user_id,player_kind,slot,event_id,event_kind,previous_revision,revision,health) values(u,'ai',p_slot,p_request,'identity_reset',dst.health_revision,dst.health_revision+1,reset_health);
 update public.endzone_franchises set roster_revision=f.roster_revision+1 where user_id=u;
 result:=jsonb_build_object('requestId',p_request,'prospectId',p_prospect,'slot',p_slot,'name',pr.name,'position',pr.position,'rating',pr.rating,'rarity',pr.rarity,'age',pr.age,'salaryCents',pr.rookie_cents,'replaced',dst.name,'revision',f.roster_revision+1);
 update endzone_private.endzone_draft_prospects set signed_slot=p_slot,signed_at=clock_timestamp(),sign_request=p_request,sign_result=result where prospect_id=p_prospect;
 return result;
end$$;

create function public.endzone_draft_room() returns jsonb language sql stable security invoker set search_path='' as $$select endzone_private.endzone_draft_room()$$;
create function public.endzone_draft_pick(p_draft uuid,p_prospect uuid,p_request uuid) returns jsonb language sql security invoker set search_path='' as $$select endzone_private.endzone_draft_pick(p_draft,p_prospect,p_request)$$;
create function public.endzone_release_draftee(p_prospect uuid) returns void language sql security invoker set search_path='' as $$select endzone_private.endzone_release_draftee(p_prospect)$$;
create function public.endzone_sign_draftee(p_prospect uuid,p_slot int,p_revision bigint,p_request uuid) returns jsonb language sql security invoker set search_path='' as $$select endzone_private.endzone_sign_draftee(p_prospect,p_slot,p_revision,p_request)$$;

revoke all on function endzone_private.endzone_draft_odds(int),endzone_private.endzone_draft_sees_growth(uuid),endzone_private.endzone_draft_team(endzone_private.endzone_drafts,int),
 endzone_private.endzone_draft_order(uuid),endzone_private.endzone_draft_class(uuid,int),endzone_private.endzone_draft_run(uuid,boolean),endzone_private.endzone_draft_open(),
 endzone_private.endzone_draft_prospect_json(endzone_private.endzone_draft_prospects,boolean),endzone_private.endzone_draft_room(),endzone_private.endzone_draft_pick(uuid,uuid,uuid),
 endzone_private.endzone_release_draftee(uuid),endzone_private.endzone_sign_draftee(uuid,int,bigint,uuid),
 public.endzone_draft_room(),public.endzone_draft_pick(uuid,uuid,uuid),public.endzone_release_draftee(uuid),public.endzone_sign_draftee(uuid,int,bigint,uuid) from public,anon,authenticated;
grant execute on function endzone_private.endzone_draft_room(),endzone_private.endzone_draft_pick(uuid,uuid,uuid),endzone_private.endzone_release_draftee(uuid),endzone_private.endzone_sign_draftee(uuid,int,bigint,uuid),
 public.endzone_draft_room(),public.endzone_draft_pick(uuid,uuid,uuid),public.endzone_release_draftee(uuid),public.endzone_sign_draftee(uuid,int,bigint,uuid) to authenticated;
do $$begin if exists(select 1 from pg_roles where rolname='service_role') then
 execute 'revoke all on endzone_private.endzone_drafts,endzone_private.endzone_draft_prospects,endzone_private.endzone_draft_picks from service_role';
 execute 'revoke all on function endzone_private.endzone_draft_class(uuid,int),endzone_private.endzone_draft_run(uuid,boolean),endzone_private.endzone_draft_open(),endzone_private.endzone_draft_room(),endzone_private.endzone_draft_pick(uuid,uuid,uuid),endzone_private.endzone_release_draftee(uuid),endzone_private.endzone_sign_draftee(uuid,int,bigint,uuid) from service_role';
end if;end$$;
commit;
