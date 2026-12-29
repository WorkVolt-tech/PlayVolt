-- Step 135 (owner 2026-12-29). Stage after team-identity-staging. Applied live 2026-12-29 (migration endzone_player_training).
-- 1. "I can't see who came for the team practice": the names, from the moment practice starts. A computer player's choice
--    was always fixed by his professionalism and the practice; it is now shown. Every computer player who comes also earns
--    40 XP (plus the coach's growth bonus) toward his next rating point.
-- 2. "I need to be able to see the AI player stats, recommend what I want them to train": player cards and a training focus.
--    A rating point is worth +1 in speed, acceleration, strength and skill. With a focus all four go into that one stat,
--    up to 9 above his rating; then his points are spread again. Rating and salary do not depend on the focus.
-- 3. "Why doesn't it show that I have a ZoneBowl season going on?": endzone_activity() lists everything open or waiting.
begin;
alter table public.endzone_roster_players add column training_focus text check(training_focus in('speed','acceleration','strength','skill'));
create function endzone_private.endzone_practice_xp() returns int language sql immutable set search_path='' as $$select 40$$;
create or replace function endzone_private.endzone_reset_ai_progress() returns trigger language plpgsql set search_path='' as $$
begin
 if new.name is distinct from old.name or new.position is distinct from old.position then
  new.xp:=0;new.growth_xp:=0;new.rarity:=null;new.growth:=null;new.stat_offsets:=null;new.training_focus:=null;
 end if;
 return new;
end$$;
-- Every way of growing (matches, coach matches, practice) ends in a higher rating of the same man: one place for the focus.
create function endzone_private.endzone_train_ai_focus() returns trigger language plpgsql set search_path='' as $$
declare o jsonb;n int;k text;
begin
 if new.training_focus is null or new.rating<=old.rating or new.name is distinct from old.name or new.position is distinct from old.position then return new;end if;
 o:=coalesce(new.stat_offsets,'{"speed":0,"acceleration":0,"strength":0,"skill":0}');
 for n in old.rating+1..new.rating loop
  exit when (o->>new.training_focus)::int+3>9 or n+(o->>new.training_focus)::int+3>99
   or exists(select 1 from jsonb_each_text(o) x where x.key<>new.training_focus and x.value::int-1<-15);
  for k in select jsonb_object_keys(o) loop
   o:=jsonb_set(o,array[k],to_jsonb((o->>k)::int+case when k=new.training_focus then 3 else -1 end));
  end loop;
 end loop;
 new.stat_offsets:=o;return new;
end$$;
create trigger endzone_train_ai_focus before update of rating on public.endzone_roster_players for each row execute function endzone_private.endzone_train_ai_focus();
-- The computer players of a practice's team and who comes (same rule as Step 52).
create function endzone_private.endzone_practice_ai(p_practice uuid) returns table(slot int,identity_id uuid,name text,pos text,came boolean) language sql stable security definer set search_path='' as $$
 select rp.slot::int,ap.identity_id,rp.name::text,rp.position::text,
  (endzone_private.endzone_player_personality('ai',p.coach_user,rp.slot::int)->>'professionalism')::int+(get_byte(decode(md5(ap.identity_id::text||':'||p.practice_id::text),'hex'),0)%31)-15>=60
 from endzone_private.endzone_practices p join public.endzone_roster_players rp on rp.user_id=p.coach_user join endzone_private.endzone_ai_sponsor_profiles ap on ap.coach_user=rp.user_id and ap.roster_slot=rp.slot
 where p.practice_id=p_practice and not exists(select 1 from endzone_private.endzone_contracts c where c.coach_user=rp.user_id and c.roster_slot=rp.slot and c.closed_at is null) order by rp.slot$$;
create or replace function endzone_private.endzone_finalize_practices_at(p_coach uuid,p_now timestamptz) returns int
language plpgsql security definer set search_path='' as $$
declare p endzone_private.endzone_practices%rowtype;a record;n int:=0;v_outcome text;trust_delta int;morale_delta int;ku uuid;ks int;
 humans_expected int;humans_attended int;ai_total int;ai_attended int;chem_delta int;counts jsonb;rec endzone_private.endzone_trait_records%rowtype;r record;came jsonb;g public.endzone_roster_players%rowtype;grown record;
begin
 if exists(select 1 from endzone_private.endzone_match_roster_locks where franchise_user=p_coach) then return 0;end if;
 for p in select * from endzone_private.endzone_practices where coach_user=p_coach and status='scheduled' and ends_at+endzone_private.endzone_practice_grace(practice_id)<=p_now order by starts_at for update loop
  -- Humans: only those still under contract with this coach.
  for a in select x.* from endzone_private.endzone_practice_attendance x join endzone_private.endzone_contracts c on c.athlete_user=x.athlete_user and c.athlete_slot=x.athlete_slot and c.coach_user=p_coach and c.closed_at is null
   where x.practice_id=p.practice_id loop
   v_outcome:=case when a.checked_in_at is not null then case when a.checked_in_at<=p.starts_at+interval '30 minutes' then 'punctual' else 'late' end
    when a.response='attending' then 'no-show' when a.response='excused' then 'excused' else 'absent' end;
   update endzone_private.endzone_practice_attendance set outcome=v_outcome where practice_id=p.practice_id and athlete_user=a.athlete_user and athlete_slot=a.athlete_slot;
   morale_delta:=case when v_outcome in('punctual','late') then 1 else 0 end;trust_delta:=case v_outcome when 'punctual' then 1 when 'no-show' then -2 else 0 end;
   if morale_delta<>0 then
    insert into endzone_private.endzone_morale(player_kind,user_id,slot) values('athlete',a.athlete_user,a.athlete_slot) on conflict do nothing;
    update endzone_private.endzone_morale set morale=least(100,morale+morale_delta),updated_at=clock_timestamp() where player_kind='athlete' and user_id=a.athlete_user and slot=a.athlete_slot;
   end if;
   if trust_delta<>0 then
    insert into endzone_private.endzone_coach_relationships(athlete_user,athlete_slot,coach_user,relationship) values(a.athlete_user,a.athlete_slot,p_coach,'{"trust":60,"respect":60,"matches":0}') on conflict do nothing;
    update endzone_private.endzone_coach_relationships set relationship=jsonb_set(relationship,'{trust}',to_jsonb(greatest(0,least(100,(relationship->>'trust')::int+trust_delta))))
     where athlete_user=a.athlete_user and athlete_slot=a.athlete_slot and coach_user=p_coach;
   end if;
   if v_outcome in('punctual','late') and p.focus='discipline' then
    insert into endzone_private.endzone_trait_records(player_kind,user_id,slot) values('athlete',a.athlete_user,a.athlete_slot) on conflict do nothing;
    update endzone_private.endzone_trait_records set heat=greatest(0,heat-1),traits=case when 'Hothead'=any(traits) and greatest(0,heat-1)<5 then array_remove(traits,'Hothead') else traits end
     where player_kind='athlete' and user_id=a.athlete_user and slot=a.athlete_slot;
   end if;
  end loop;
  select count(*) filter(where outcome in('punctual','late','no-show')),count(*) filter(where outcome in('punctual','late')),
   jsonb_build_object('punctual',count(*) filter(where outcome='punctual'),'late',count(*) filter(where outcome='late'),'noShow',count(*) filter(where outcome='no-show'),'excused',count(*) filter(where outcome='excused'))
  into humans_expected,humans_attended,counts from endzone_private.endzone_practice_attendance where practice_id=p.practice_id and outcome is not null;
  -- AI on the roster (not contracted slots) with an identity.
  ai_total:=0;ai_attended:=0;
  came:='[]';
  for r in select * from endzone_private.endzone_practice_ai(p.practice_id) loop
   ai_total:=ai_total+1;came:=came||jsonb_build_array(jsonb_build_object('slot',r.slot,'name',r.name,'position',r.pos,'came',r.came));
   if r.came then
    ai_attended:=ai_attended+1;
    insert into endzone_private.endzone_morale(player_kind,user_id,slot) values('ai',r.identity_id,0) on conflict do nothing;
    update endzone_private.endzone_morale set morale=least(100,morale+1),updated_at=clock_timestamp() where player_kind='ai' and user_id=r.identity_id and slot=0;
    if p.focus='discipline' then
     update endzone_private.endzone_trait_records set heat=greatest(0,heat-1),traits=case when 'Hothead'=any(traits) and greatest(0,heat-1)<5 then array_remove(traits,'Hothead') else traits end
      where player_kind='ai' and user_id=r.identity_id and slot=0;
    end if;
    -- Step 135: training moves him on. No roster lock can be open here (checked above), so the rating may change.
    select * into g from public.endzone_roster_players where user_id=p_coach and slot=r.slot for update;
    select * into grown from endzone_private.endzone_ai_grow_values(g.rating,g.growth,g.growth_xp+endzone_private.endzone_boosted_growth(p_coach,r.slot,endzone_private.endzone_practice_xp()));
    update public.endzone_roster_players set xp=least(xp+endzone_private.endzone_practice_xp(),1000000000),growth_xp=grown.banked,rating=grown.rating where user_id=p_coach and slot=r.slot;
   end if;
  end loop;
  chem_delta:=case when humans_expected+ai_total>0 and (humans_attended+ai_attended)*4>=(humans_expected+ai_total)*3 then 1 else 0 end;
  if chem_delta>0 then
   insert into endzone_private.endzone_team_chemistry(coach_user) values(p_coach) on conflict do nothing;
   update endzone_private.endzone_team_chemistry set chemistry=least(100,chemistry+1),updated_at=clock_timestamp() where coach_user=p_coach;
  end if;
  update endzone_private.endzone_practices set status='final',summary=counts||jsonb_build_object('aiAttended',ai_attended,'aiTotal',ai_total,'chemistry',chem_delta,'players',came,'xp',endzone_private.endzone_practice_xp()) where practice_id=p.practice_id;
  n:=n+1;
 end loop;
 return n;
end$$;
create or replace function endzone_private.endzone_practice_overview_at(p_user uuid,p_now timestamptz) returns jsonb
language plpgsql security definer set search_path='' as $$
declare coaches uuid[];
begin
 if p_user is null then raise exception 'ACCOUNT_REQUIRED';end if;
 select array_agg(distinct x) into coaches from (select p_user x where exists(select 1 from public.endzone_franchises where user_id=p_user)
  union select c.coach_user from endzone_private.endzone_contracts c where c.athlete_user=p_user and c.closed_at is null) q;
 perform endzone_private.endzone_finalize_practices_at(c,p_now) from unnest(coalesce(coaches,'{}')) c;
 return jsonb_build_object('now',p_now,
  'humans',(select count(*) from endzone_private.endzone_contracts c where c.coach_user=p_user and c.closed_at is null),
  'computers',(select count(*) from public.endzone_roster_players r where r.user_id=p_user and not exists(select 1 from endzone_private.endzone_contracts c where c.coach_user=p_user and c.roster_slot=r.slot and c.closed_at is null)),
  'coach',case when exists(select 1 from public.endzone_franchises where user_id=p_user) then coalesce((select jsonb_agg(jsonb_build_object('practiceId',p.practice_id,'startsAt',p.starts_at,'focus',p.focus,'status',p.status,'summary',p.summary-'players','players',case when p.starts_at<=p_now then coalesce(p.summary->'players',(select jsonb_agg(jsonb_build_object('slot',a.slot,'name',a.name,'position',a.pos,'came',a.came) order by a.slot) from endzone_private.endzone_practice_ai(p.practice_id) a)) end,'athletes',(select coalesce(jsonb_agg(jsonb_build_object('name',h.name,'position',h.position,'response',x.response,'checkedIn',x.checked_in_at is not null,'outcome',x.outcome) order by h.name),'[]'::jsonb) from endzone_private.endzone_practice_attendance x join public.endzone_athletes h on h.user_id=x.athlete_user and h.slot=x.athlete_slot where x.practice_id=p.practice_id),'resultAt',p.ends_at+endzone_private.endzone_practice_grace(p.practice_id),
    'replies',(select jsonb_build_object('attending',count(*) filter(where response='attending'),'excused',count(*) filter(where response='excused'),'checkedIn',count(*) filter(where checked_in_at is not null)) from endzone_private.endzone_practice_attendance x where x.practice_id=p.practice_id)) order by p.starts_at)
   from endzone_private.endzone_practices p where p.coach_user=p_user and p.ends_at>p_now-interval '14 days'),'[]'::jsonb) end,
  'athlete',coalesce((select jsonb_agg(jsonb_build_object('practiceId',p.practice_id,'slot',c.athlete_slot,'name',a.name,'team',f.name,'startsAt',p.starts_at,'focus',p.focus,'status',p.status,
    'response',x.response,'checkedInAt',x.checked_in_at,'outcome',x.outcome) order by p.starts_at,c.athlete_slot)
   from endzone_private.endzone_contracts c join endzone_private.endzone_practices p on p.coach_user=c.coach_user and p.ends_at>p_now-interval '14 days'
   join public.endzone_athletes a on a.user_id=c.athlete_user and a.slot=c.athlete_slot join public.endzone_franchises f on f.user_id=c.coach_user
   left join endzone_private.endzone_practice_attendance x on x.practice_id=p.practice_id and x.athlete_user=c.athlete_user and x.athlete_slot=c.athlete_slot
   where c.athlete_user=p_user and c.closed_at is null),'[]'::jsonb));
end$$;
create function endzone_private.endzone_set_training(p_focus jsonb) returns int language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid();n int;
begin
 if u is null or coalesce(auth.jwt()->>'is_anonymous','false')='true' or not exists(select 1 from public.endzone_franchises where user_id=u) then raise exception 'COACH_REQUIRED';end if;
 if jsonb_typeof(p_focus) is distinct from 'array' or jsonb_array_length(p_focus) not between 1 and 53 then raise exception 'INVALID_TRAINING';end if;
 if exists(select 1 from jsonb_array_elements(p_focus) x where jsonb_typeof(x)<>'object' or not coalesce(x->>'slot','')~'^[0-9]{1,2}$' or not x ? 'focus'
  or (x->>'focus' is not null and x->>'focus' not in('speed','acceleration','strength','skill'))) or (select count(distinct x->>'slot') from jsonb_array_elements(p_focus) x)<>jsonb_array_length(p_focus) then raise exception 'INVALID_TRAINING';end if;
 update public.endzone_roster_players r set training_focus=x->>'focus' from jsonb_array_elements(p_focus) x
  where r.user_id=u and r.slot=(x->>'slot')::int and not exists(select 1 from endzone_private.endzone_contracts c where c.coach_user=u and c.roster_slot=r.slot and c.closed_at is null);
 get diagnostics n=row_count;
 if n<>jsonb_array_length(p_focus) then raise exception 'PLAYER_REQUIRED';end if;
 return n;
end$$;
-- Step 134's list plus football totals. The match service sends them with the final result from Step 135 on.
create or replace function endzone_private.endzone_player_games() returns jsonb language sql stable security definer set search_path='' as $$
 with me as (select auth.uid() u where auth.uid() is not null and coalesce(auth.jwt()->>'is_anonymous','false')='false'),
 played as (
  select (s->>'slot')::int slot,s->>'aiName' player,(p->>'plays')::int plays,(p->>'xp')::int xp,m.final->'playerStats'->(s->>'id') stats
  from me join endzone_private.endzone_cpu_matches m on m.coach_user=me.u and m.status='settled'
  cross join lateral jsonb_array_elements(m.snapshot->'home') s join lateral jsonb_array_elements(m.results->'players') p on p->>'id'=s->>'id' and p->>'team'='home'
  where s->>'contractId' is null
  union all
  select x.slot,s->>'aiName',x.plays,x.xp_awarded,(select rr.final_match->'playerStats'->x.player_id from endzone_private.endzone_registered_match_receipts rr where rr.match_id=x.match_id)
  from me join endzone_private.endzone_match_player_receipts x on x.user_id=me.u and x.player_kind='ai' join endzone_private.endzone_match_rosters r on r.match_id=x.match_id
  cross join lateral jsonb_array_elements(r.snapshot->x.team) s where s->>'id'=x.player_id),
 mine as (select r.slot,p.plays,p.xp,p.stats from me join public.endzone_roster_players r on r.user_id=me.u join played p on p.slot=r.slot and p.player=r.name),
 -- A new man in the same roster spot starts from zero: only matches under his own name count.
 totals as (select slot,jsonb_object_agg(key,n) stats from (select m.slot,e.key,sum(e.value::int) n from mine m cross join lateral jsonb_each_text(case when jsonb_typeof(m.stats)='object' then m.stats else '{}' end) e where e.value~'^-?[0-9]{1,6}$' group by m.slot,e.key) q group by slot)
 select coalesce(jsonb_agg(jsonb_build_object('slot',g.slot,'games',g.games,'snaps',g.snaps,'xp',g.xp,'stats',coalesce(t.stats,'{}'::jsonb)) order by g.slot),'[]'::jsonb) from (
  select slot,count(*) filter(where plays>0) games,sum(plays) snaps,sum(xp) xp from mine group by slot) g left join totals t on t.slot=g.slot$$;
create function endzone_private.endzone_player_cards() returns jsonb language plpgsql stable security definer set search_path='' as $$
declare u uuid:=auth.uid();
begin
 if u is null or coalesce(auth.jwt()->>'is_anonymous','false')='true' or not exists(select 1 from public.endzone_franchises where user_id=u) then raise exception 'COACH_REQUIRED';end if;
 return coalesce((select jsonb_agg(jsonb_build_object('slot',p.slot,'focus',p.training_focus,'age',endzone_private.endzone_ai_age(u,p.slot::int),
   'stats',(select jsonb_object_agg(k,least(99,greatest(1,p.rating+coalesce((p.stat_offsets->>k)::int,0)))) from unnest(array['speed','acceleration','strength','skill']) k),
   'offset',case when p.training_focus is null then null else coalesce((p.stat_offsets->>p.training_focus)::int,0) end,
   'morale',endzone_private.endzone_player_morale('ai',u,p.slot::int),'personality',endzone_private.endzone_player_personality('ai',u,p.slot::int),
   'traits',to_jsonb(endzone_private.endzone_player_traits('ai',u,p.slot::int))) order by p.slot)
  from public.endzone_roster_players p where p.user_id=u and not exists(select 1 from endzone_private.endzone_contracts c where c.coach_user=u and c.roster_slot=p.slot and c.closed_at is null)),'[]'::jsonb);
end$$;
-- What is open ('live') or waiting for this person ('action'). Read-only.
create function endzone_private.endzone_activity_at(p_user uuid,p_now timestamptz) returns jsonb language sql stable security definer set search_path='' as $$
 with coach as (select user_id u from public.endzone_franchises where user_id=p_user),
 inv as (select i.*,(select r.status from endzone_private.endzone_match_rosters r where r.match_id=i.invitation_id) roster from endzone_private.endzone_match_invitations i where p_user in(i.home_user,i.away_user)),
 fx as (select f.*,(select r.status from endzone_private.endzone_match_rosters r where r.match_id=f.match_id) roster from coach join endzone_private.endzone_season_fixtures f on coach.u in(f.home_user,f.away_user) join endzone_private.endzone_league_seasons s on s.season_id=f.season_id and s.completed_at is null),
 item(ord,section,state,code,n,slot,at) as (
  select 1,'zonebowl',case when f.match_id is null then 'live' else 'action' end,case when f.match_id is null then 'zb-round' when m.status='locked' then 'zb-resume' else 'zb-game' end,s.round_no::bigint,null::int,null::timestamptz
   from coach join endzone_private.endzone_zb_seasons s on s.coach_user=coach.u and s.status in('regular','playoffs')
   left join endzone_private.endzone_zb_fixtures f on f.season_id=s.season_id and f.round_no=s.round_no and coach.u in(f.home_id,f.away_id) and f.status in('scheduled','locked')
   left join endzone_private.endzone_cpu_matches m on m.match_id=f.cpu_match_id
  union all select 2,'computer','action','cpu-match',count(*),null,null from coach join endzone_private.endzone_cpu_matches m on m.coach_user=coach.u
   and (m.status='locked' or m.status='created' and m.created_at>p_now-interval '6 hours') where not exists(select 1 from endzone_private.endzone_zb_fixtures f where f.cpu_match_id=m.match_id) having count(*)>0
  union all select 3,'challenges','action','challenge-open',count(*),null,null from coach,inv where inv.status='accepted' and inv.roster='locked' having count(*)>0
  union all select 4,'challenges','action','challenge-reply',count(*),null,null from coach,inv where inv.status='pending' and inv.away_user=coach.u and inv.expires_at>p_now having count(*)>0
  union all select 5,'challenges','live','challenge-sent',count(*),null,null from coach,inv where inv.status='pending' and inv.home_user=coach.u and inv.expires_at>p_now having count(*)>0
  union all select 6,'league',case when bool_or(roster='locked' or roster is null and not_before<=p_now) then 'action' else 'live' end,case when bool_or(roster='locked' or roster is null and not_before<=p_now) then 'league-game' else 'league-season' end,count(*),null,min(not_before) from fx where roster is null or roster='locked' having count(*)>0
  union all select 7,'league','live','league-waiting',count(*),null,null from coach join endzone_private.endzone_league_members m on m.user_id=coach.u join endzone_private.endzone_leagues l on l.league_id=m.league_id and l.status='open' having count(*)>0
  union all select 8,'roster',case when endzone_private.endzone_draft_team(d,d.current_pick)=coach.u then 'action' else 'live' end,'draft',d.current_pick::bigint,null,null from coach join endzone_private.endzone_drafts d on d.coach_user=coach.u and d.status='open'
  union all (select 9,'practice','live',case when p.starts_at<=p_now and p.ends_at>p_now then 'practice-now' else 'practice-next' end,1,null,case when p.starts_at<=p_now then p.ends_at else p.starts_at end from coach join endzone_private.endzone_practices p on p.coach_user=coach.u and p.status='scheduled' and p.ends_at>p_now order by p.starts_at limit 1)
  union all select 10,'coaching','action','coach-points',c.attribute_points+c.skill_points,null,null from public.endzone_coaches c where c.user_id=p_user and c.attribute_points+c.skill_points>0
  union all select 11,'recruitment',case when o.proposed_by='coach' then 'live' else 'action' end,case when o.proposed_by='coach' then 'offer-sent' else 'applicant' end,count(*),null,null from coach join endzone_private.endzone_applications a on a.coach_user=coach.u and a.status='pending' and a.expires_at>p_now
   left join lateral(select x.proposed_by from endzone_private.endzone_contract_offers x where x.application_id=a.application_id and x.status in('pending','agreed') order by x.revision desc limit 1) o on true group by 3,4
  union all select 12,'recruitment','action','trade',count(*),null,null from coach join endzone_private.endzone_trade_proposals t on t.target_user=coach.u and t.status='pending' and not t.target_accepted and t.expires_at>p_now having count(*)>0
  union all select 13,'staff','action','staff-ending',count(*),null,min(s.expires_at) from coach join endzone_private.endzone_staff s on s.user_id=coach.u and s.dismissed_at is null and s.expires_at>p_now and s.expires_at<p_now+interval '3 days' having count(*)>0
  union all select 14,'inbox','action','unread',count(*),null,null from endzone_private.endzone_career_notifications n where n.recipient_user=p_user and n.read_at is null having count(*)>0
  -- Athletes.
  union all select 20,'development','action','athlete-points',a.attribute_points+a.skill_points,a.slot::int,null from public.endzone_athletes a where a.user_id=p_user and a.attribute_points+a.skill_points>0
  union all select 21,'recruitment',case when o.proposed_by='coach' then 'action' else 'live' end,case when o.proposed_by='coach' then 'offer' else 'application-sent' end,count(*),a.athlete_slot::int,null from endzone_private.endzone_applications a
   left join lateral(select x.proposed_by from endzone_private.endzone_contract_offers x where x.application_id=a.application_id and x.status in('pending','agreed') order by x.revision desc limit 1) o on true where a.athlete_user=p_user and a.status='pending' and a.expires_at>p_now group by 3,4,a.athlete_slot
  union all select 22,'recruitment','action','trade',count(*),c.athlete_slot::int,null from endzone_private.endzone_trade_proposals t join endzone_private.endzone_contracts c on c.contract_id=t.contract_id and c.closed_at is null and c.athlete_user=p_user where t.status='pending' and not t.athlete_accepted and t.expires_at>p_now group by c.athlete_slot
  union all select 23,'gear','action','gear-offer',count(*),g.athlete_slot::int,null from endzone_private.endzone_team_gear_offers g where g.athlete_user=p_user and g.status='pending' group by g.athlete_slot
  union all select 24,'practice',case when p.starts_at<=p_now then case when x.checked_in_at is null then 'action' else 'live' end when x.response is null then 'action' else 'live' end,
   case when p.starts_at<=p_now then case when x.checked_in_at is null then 'practice-check-in' else 'practice-now' end when x.response is null then 'practice-reply' else 'practice-next' end,1,c.athlete_slot::int,case when p.starts_at<=p_now then p.ends_at else p.starts_at end
   from endzone_private.endzone_contracts c join endzone_private.endzone_practices p on p.coach_user=c.coach_user and p.status='scheduled' and p.ends_at>p_now
   left join endzone_private.endzone_practice_attendance x on x.practice_id=p.practice_id and x.athlete_user=c.athlete_user and x.athlete_slot=c.athlete_slot where c.athlete_user=p_user and c.closed_at is null)
 select coalesce(jsonb_agg(jsonb_build_object('section',section,'state',state,'code',code,'n',n,'slot',slot,'at',at) order by (state='action') desc,ord,slot,at),'[]'::jsonb) from item$$;
create function endzone_private.endzone_activity() returns jsonb language plpgsql stable security definer set search_path='' as $$
declare u uuid:=auth.uid();
begin
 if u is null or coalesce(auth.jwt()->>'is_anonymous','false')='true' then raise exception 'ACCOUNT_REQUIRED';end if;
 return endzone_private.endzone_activity_at(u,clock_timestamp());
end$$;
create function public.endzone_set_training(p_focus jsonb) returns int language sql security invoker set search_path='' as $$select endzone_private.endzone_set_training(p_focus)$$;
create function public.endzone_player_cards() returns jsonb language sql stable security invoker set search_path='' as $$select endzone_private.endzone_player_cards()$$;
create function public.endzone_activity() returns jsonb language sql stable security invoker set search_path='' as $$select endzone_private.endzone_activity()$$;
revoke all on function endzone_private.endzone_practice_xp(),endzone_private.endzone_train_ai_focus(),endzone_private.endzone_practice_ai(uuid),endzone_private.endzone_activity_at(uuid,timestamptz),endzone_private.endzone_set_training(jsonb),endzone_private.endzone_player_cards(),endzone_private.endzone_activity(),
 public.endzone_set_training(jsonb),public.endzone_player_cards(),public.endzone_activity() from public,anon,authenticated;
grant execute on function endzone_private.endzone_set_training(jsonb),endzone_private.endzone_player_cards(),endzone_private.endzone_activity(),public.endzone_set_training(jsonb),public.endzone_player_cards(),public.endzone_activity() to authenticated;
do $$begin if exists(select 1 from pg_roles where rolname='service_role') then
 execute 'revoke all on function endzone_private.endzone_practice_xp(),endzone_private.endzone_train_ai_focus(),endzone_private.endzone_practice_ai(uuid),endzone_private.endzone_activity_at(uuid,timestamptz),endzone_private.endzone_set_training(jsonb),endzone_private.endzone_player_cards(),endzone_private.endzone_activity() from service_role';
end if;end$$;
commit;
