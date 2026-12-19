-- Post-match private talks and AI playing-time complaints (Step 51). After team-chemistry-staging.
-- Staged only; not applied to the shared DB. Mirrors shared/postMatchTalk.ts.
-- Talks: one per player per match, only about the coach's most recent settled match, only on
-- topics backed by that player's verified evidence (praise clean play, discuss conduct after
-- personal/deliberate fouls or an ejection, playing time after <5 plays, after a defeat). The
-- player's morale record must have been last updated by that match, so a replaced AI cannot
-- receive a talk meant for someone else. Reaction from personality, morale, an earned Hothead
-- and the coach's Authority/Mediator/Motivator ranks; bounded morale and hothead-heat effects;
-- the talk counts toward coach reputation. Human athletes get an inbox notice.
-- AI behaviour event: an ambitious AI (ambition ≥80) held under 5 plays for two settled matches
-- in a row loses 2 morale and complains in the coach's inbox (once per streak).
begin;
alter table endzone_private.endzone_career_notifications
 drop constraint endzone_career_notifications_kind_check,
 add constraint endzone_career_notifications_kind_check check(kind in('application','application_status','contract_offer','offer_status','contract_signed','contract_closed','salary_paid','release_paid','match_invitation','invitation_status','match_result','athlete_match','renewal_offer','renewal_status','trade_completed','ai_payroll','ai_renewal','ai_offer','ai_signed','athlete_retired','ai_retired',
  'gear_offer','gear_offer_status','sponsor_signed','sponsor_bonus','sponsor_expired','lifestyle_signed','season_scheduled',
  'league_replay','league_void','playoff_berth','playoff_missed','playoff_eliminated','league_champion',
  'playing_time_complaint','coach_talk'));
create table endzone_private.endzone_ai_bench_streaks(
 identity_id uuid primary key,streak int not null default 0 check(streak>=0),last_match uuid not null
);
alter table endzone_private.endzone_ai_bench_streaks enable row level security;
revoke all on endzone_private.endzone_ai_bench_streaks from public,anon,authenticated;
create function endzone_private.endzone_bench_streak_after_receipt() returns trigger
language plpgsql security definer set search_path='' as $$
declare ident uuid;fm jsonb;s int;nm text;pos text;
begin
 if new.player_kind<>'ai' then return null;end if;
 select identity_id into ident from endzone_private.endzone_ai_sponsor_profiles where coach_user=new.user_id and roster_slot=new.slot;
 if ident is null then return null;end if;
 select final_match into fm from endzone_private.endzone_registered_match_receipts where match_id=new.match_id;
 if coalesce((fm->>'medicalNoContest')::boolean,false) then return null;end if;
 insert into endzone_private.endzone_ai_bench_streaks(identity_id,streak,last_match) values(ident,0,new.match_id)
 on conflict(identity_id) do nothing;
 update endzone_private.endzone_ai_bench_streaks set streak=case when new.plays<5 then streak+1 else 0 end,last_match=new.match_id
  where identity_id=ident returning streak into s;
 if s=2 and (endzone_private.endzone_player_personality('ai',new.user_id,new.slot)->>'ambition')::int>=80 then
  update endzone_private.endzone_morale set morale=greatest(0,morale-2) where player_kind='ai' and user_id=ident and slot=0;
  select name,position into nm,pos from public.endzone_roster_players where user_id=new.user_id and slot=new.slot;
  perform endzone_private.endzone_emit_career_notification(new.user_id,'playing-time:'||ident||':'||new.match_id,'playing_time_complaint',
   jsonb_build_object('name',nm,'position',pos,'slot',new.slot,'matches',2));
 end if;
 return null;
end$$;
create trigger endzone_playing_time_after_receipt after insert on endzone_private.endzone_match_player_receipts
 for each row execute function endzone_private.endzone_bench_streak_after_receipt();

create table endzone_private.endzone_post_match_talks(
 request_id uuid primary key,match_id uuid not null,coach_user uuid not null references public.endzone_franchises(user_id) on delete cascade,
 roster_slot int not null check(roster_slot between 1 and 53),
 player_kind text not null check(player_kind in('athlete','ai')),k_user uuid not null,k_slot int not null,
 topic text not null check(topic in('praise','conduct','playing-time','defeat')),
 reaction text not null check(reaction in('receptive','neutral','resistant')),
 morale_delta int not null,heat_delta int not null,result jsonb not null,created_at timestamptz not null default clock_timestamp(),
 unique(match_id,player_kind,k_user,k_slot)
);
alter table endzone_private.endzone_post_match_talks enable row level security;
revoke all on endzone_private.endzone_post_match_talks from public,anon,authenticated;
create function endzone_private.endzone_talk_score(p_topic text,p_respect int,p_prof int,p_temp int,p_morale int,p_hothead boolean,p_authority int,p_mediator int,p_motivator int) returns int
language sql immutable set search_path='' as $$
 select 400+4*(p_respect-70)+3*(p_prof-70)+3*(p_temp-70)+2*(p_morale-70)-(case when p_hothead then 80 else 0 end)
  +30*greatest(0,least(6,case p_topic when 'conduct' then p_authority+p_mediator when 'playing-time' then p_mediator else p_motivator end))
$$;
create function endzone_private.endzone_talk_topics(p_plays int,p_personal int,p_deliberate int,p_dq boolean,p_result text) returns text[]
language sql immutable set search_path='' as $$
 select array_remove(array[
  case when p_plays>=5 and not (p_personal>0 or p_deliberate>0 or p_dq) then 'praise' end,
  case when p_personal>0 or p_deliberate>0 or p_dq then 'conduct' end,
  case when p_plays<5 then 'playing-time' end,
  case when p_result='loss' and p_plays>=5 then 'defeat' end],null)
$$;
-- Everyone on the coach's side of their most recent settled match who can still be talked to.
create function endzone_private.endzone_talk_context(p_coach uuid)
returns table(match_id uuid,roster_slot int,name text,player_position text,player_kind text,raw_user uuid,raw_slot int,k_user uuid,k_slot int,topics text[],morale int)
language sql stable security definer set search_path='' as $$
 with last as (
  select r.match_id,r.snapshot,case when r.home_user=p_coach then 'home' else 'away' end side,rr.final_match fm,rr.player_results pr
  from endzone_private.endzone_registered_match_receipts rr join endzone_private.endzone_match_rosters r using(match_id)
  where p_coach in(r.home_user,r.away_user) order by rr.settled_at desc,rr.match_id desc limit 1)
 select l.match_id,(x->>'slot')::int,coalesce(a.name,x->>'aiName',rp.name),x->>'position',id.kind,id.u,id.s,kk.k_user,kk.k_slot,
  endzone_private.endzone_talk_topics(coalesce((p->>'plays')::int,0),coalesce((p->'behaviorEvidence'->>'personalFlags')::int,0),
   coalesce((p->'behaviorEvidence'->>'deliberateFlags')::int,0),coalesce((p->'behaviorEvidence'->>'disqualified')::boolean,false),
   case when (l.fm->'score'->>l.side)::int>(l.fm->'score'->>case l.side when 'home' then 'away' else 'home' end)::int then 'win'
    when (l.fm->'score'->>l.side)::int<(l.fm->'score'->>case l.side when 'home' then 'away' else 'home' end)::int then 'loss' else 'tie' end),
  mo.morale
 from last l cross join jsonb_array_elements(l.snapshot->l.side) x
 join jsonb_array_elements(l.pr) p on p->>'id'=x->>'id'
 cross join lateral (select case when x->>'contractId' is not null then 'athlete' else 'ai' end kind,
  coalesce((x->>'athleteUser')::uuid,(x->>'rosterUser')::uuid) u,coalesce((x->>'athleteSlot')::int,(x->>'slot')::int) s) id
 cross join lateral endzone_private.endzone_morale_key(id.kind,id.u,id.s) kk
 join endzone_private.endzone_morale mo on mo.player_kind=id.kind and mo.user_id=kk.k_user and mo.slot=kk.k_slot and mo.last_match=l.match_id
 left join public.endzone_athletes a on a.user_id=(x->>'athleteUser')::uuid and a.slot=(x->>'athleteSlot')::int
 left join public.endzone_roster_players rp on rp.user_id=p_coach and rp.slot=(x->>'slot')::int
 where not coalesce((l.fm->>'medicalNoContest')::boolean,false)
$$;
create function endzone_private.endzone_post_match_options() returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare u uuid:=auth.uid();m uuid;
begin
 if u is null or coalesce(auth.jwt()->>'is_anonymous','false')='true' or not exists(select 1 from public.endzone_franchises where user_id=u) then raise exception 'COACH_REQUIRED';end if;
 select c.match_id into m from endzone_private.endzone_talk_context(u) c limit 1;
 if m is null then return jsonb_build_object('matchId',null,'players','[]'::jsonb);end if;
 return jsonb_build_object('matchId',m,'players',coalesce((select jsonb_agg(jsonb_build_object('slot',c.roster_slot,'name',c.name,'position',c.player_position,'human',c.player_kind='athlete',
   'topics',to_jsonb(c.topics),'morale',c.morale,'talk',(select jsonb_build_object('topic',t.topic,'reaction',t.reaction) from endzone_private.endzone_post_match_talks t
    where t.match_id=c.match_id and t.player_kind=c.player_kind and t.k_user=c.k_user and t.k_slot=c.k_slot)) order by c.roster_slot)
  from endzone_private.endzone_talk_context(u) c where cardinality(c.topics)>0),'[]'::jsonb));
end$$;
create function endzone_private.endzone_post_match_talk(p_slot int,p_topic text,p_request uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid();c record;old endzone_private.endzone_post_match_talks%rowtype;pp jsonb;tr text[];sk jsonb;score int;reaction text;
 dm int;dh int;sup int;str int;fri int;new_morale int;rec endzone_private.endzone_trait_records%rowtype;result jsonb;
begin
 if u is null or coalesce(auth.jwt()->>'is_anonymous','false')='true' or not exists(select 1 from public.endzone_franchises where user_id=u) then raise exception 'COACH_REQUIRED';end if;
 if p_request is null or p_slot is null or p_topic is null then raise exception 'INVALID_TALK';end if;
 perform 1 from public.endzone_franchises where user_id=u for update;
 select * into old from endzone_private.endzone_post_match_talks where request_id=p_request;
 if found then
  if old.coach_user<>u or old.roster_slot<>p_slot or old.topic<>p_topic then raise exception 'REQUEST_CONFLICT';end if;
  return old.result;
 end if;
 select * into c from endzone_private.endzone_talk_context(u) x where x.roster_slot=p_slot;
 if not found then raise exception 'TALK_UNAVAILABLE';end if;
 if not p_topic=any(c.topics) then raise exception 'TOPIC_NOT_ELIGIBLE';end if;
 if exists(select 1 from endzone_private.endzone_post_match_talks t where t.match_id=c.match_id and t.player_kind=c.player_kind and t.k_user=c.k_user and t.k_slot=c.k_slot) then raise exception 'ALREADY_TALKED';end if;
 pp:=endzone_private.endzone_player_personality(c.player_kind,c.raw_user,c.raw_slot);
 tr:=endzone_private.endzone_player_traits(c.player_kind,c.raw_user,c.raw_slot);
 select skills into sk from public.endzone_coaches where user_id=u;
 score:=endzone_private.endzone_talk_score(p_topic,(pp->>'respect')::int,(pp->>'professionalism')::int,(pp->>'temperament')::int,c.morale,'Hothead'=any(tr),
  greatest(0,least(3,coalesce((sk->>'Authority')::int,0))),greatest(0,least(3,coalesce((sk->>'Mediator')::int,0))),greatest(0,least(3,coalesce((sk->>'Motivator')::int,0))));
 reaction:=case when score>=450 then 'receptive' when score>=300 then 'neutral' else 'resistant' end;
 dm:=case p_topic||':'||reaction when 'praise:receptive' then 3 when 'praise:neutral' then 1 when 'praise:resistant' then 0
  when 'conduct:receptive' then -1 when 'conduct:neutral' then -2 when 'conduct:resistant' then -4
  when 'playing-time:receptive' then 3 when 'playing-time:neutral' then 1 when 'playing-time:resistant' then -2
  when 'defeat:receptive' then 4 when 'defeat:neutral' then 2 else 0 end;
 dh:=case when p_topic<>'conduct' then 0 when reaction='receptive' then -3 when reaction='neutral' then -1 else 2 end;
 sup:=case when p_topic='conduct' then 0 else 1 end;str:=1-sup;fri:=(reaction='resistant')::int;
 update endzone_private.endzone_morale set morale=greatest(0,least(100,morale+dm)),updated_at=clock_timestamp()
  where player_kind=c.player_kind and user_id=c.k_user and slot=c.k_slot returning morale into new_morale;
 if dh<>0 then
  insert into endzone_private.endzone_trait_records(player_kind,user_id,slot) values(c.player_kind,c.k_user,c.k_slot) on conflict do nothing;
  select * into rec from endzone_private.endzone_trait_records where player_kind=c.player_kind and user_id=c.k_user and slot=c.k_slot for update;
  rec.heat:=greatest(0,rec.heat+dh);
  -- Same Hothead hysteresis as the match rule: keep at ≥5, earn at ≥10 (which also ends Professional).
  if 'Hothead'=any(rec.traits) and rec.heat<5 then rec.traits:=array_remove(rec.traits,'Hothead');
  elsif not 'Hothead'=any(rec.traits) and rec.heat>=10 then rec.traits:=array_remove(array_remove(rec.traits,'Professional'),'Hothead')||array['Hothead'];end if;
  update endzone_private.endzone_trait_records set heat=rec.heat,traits=rec.traits,updated_at=clock_timestamp() where player_kind=c.player_kind and user_id=c.k_user and slot=c.k_slot;
 end if;
 insert into endzone_private.endzone_coach_reputation(coach_user) values(u) on conflict do nothing;
 update endzone_private.endzone_coach_reputation set support=support+sup,strictness=strictness+str,friction=friction+fri,updated_at=clock_timestamp() where coach_user=u;
 result:=jsonb_build_object('requestId',p_request,'matchId',c.match_id,'slot',p_slot,'name',c.name,'topic',p_topic,'reaction',reaction,'moraleDelta',dm,'heatDelta',dh,'morale',new_morale);
 insert into endzone_private.endzone_post_match_talks(request_id,match_id,coach_user,roster_slot,player_kind,k_user,k_slot,topic,reaction,morale_delta,heat_delta,result)
 values(p_request,c.match_id,u,p_slot,c.player_kind,c.k_user,c.k_slot,p_topic,reaction,dm,dh,result);
 if c.player_kind='athlete' then
  perform endzone_private.endzone_emit_career_notification(c.raw_user,'coach-talk:'||c.match_id||':'||c.raw_slot,'coach_talk',
   jsonb_build_object('name',c.name,'topic',p_topic,'reaction',reaction,'team',(select name from public.endzone_franchises where user_id=u)));
 end if;
 return result;
end$$;
create function public.endzone_post_match_options() returns jsonb language sql stable security invoker set search_path='' as $$select endzone_private.endzone_post_match_options()$$;
create function public.endzone_post_match_talk(p_slot int,p_topic text,p_request uuid) returns jsonb language sql security invoker set search_path='' as $$select endzone_private.endzone_post_match_talk(p_slot,p_topic,p_request)$$;
revoke all on function endzone_private.endzone_bench_streak_after_receipt(),endzone_private.endzone_talk_score(text,int,int,int,int,boolean,int,int,int),endzone_private.endzone_talk_topics(int,int,int,boolean,text),
 endzone_private.endzone_talk_context(uuid),endzone_private.endzone_post_match_options(),endzone_private.endzone_post_match_talk(int,text,uuid),
 public.endzone_post_match_options(),public.endzone_post_match_talk(int,text,uuid) from public,anon,authenticated;
grant execute on function endzone_private.endzone_post_match_options(),endzone_private.endzone_post_match_talk(int,text,uuid),public.endzone_post_match_options(),public.endzone_post_match_talk(int,text,uuid) to authenticated;
do $$begin if exists(select 1 from pg_roles where rolname='service_role') then
 execute 'revoke all on endzone_private.endzone_post_match_talks,endzone_private.endzone_ai_bench_streaks from service_role';
end if;end$$;
commit;
