-- Team practice (Step 52). After post-match-talks-staging. Staged only; not applied to the shared DB.
-- Behaviour from explicit commitments only (punctuality, attendance, voluntary training, keeping
-- a promise). The coach schedules a 2-hour practice 1 h–7 days ahead (≤3 in any 7 days, no
-- overlap). Contracted athletes may reply attending/excused before it starts and check in while
-- it is open (on time within 30 min). After it ends there is a 12-hour grace period in which an
-- athlete who said "attending" but missed it can send an excuse (no penalty). Not replying and
-- not attending is never misconduct. Finalized after the grace period, and only while the
-- coach's roster is not locked for a match (so trusted match settlement never sees a changed
-- relationship): punctual +1 trust +1 morale, late +1 morale, no-show −2 trust; AI attend when
-- professionalism + fixed jitter (−15…+15) ≥ 60 and gain +1 morale; turnout ≥75% of those
-- expected adds +1 team chemistry; a discipline practice also cools attendees' hothead heat by 1.
-- Mirrors shared/practice.ts. All rules take an explicit time so tests are deterministic.
begin;
alter table endzone_private.endzone_career_notifications
 drop constraint endzone_career_notifications_kind_check,
 add constraint endzone_career_notifications_kind_check check(kind in('application','application_status','contract_offer','offer_status','contract_signed','contract_closed','salary_paid','release_paid','match_invitation','invitation_status','match_result','athlete_match','renewal_offer','renewal_status','trade_completed','ai_payroll','ai_renewal','ai_offer','ai_signed','athlete_retired','ai_retired',
  'gear_offer','gear_offer_status','sponsor_signed','sponsor_bonus','sponsor_expired','lifestyle_signed','season_scheduled',
  'league_replay','league_void','playoff_berth','playoff_missed','playoff_eliminated','league_champion',
  'playing_time_complaint','coach_talk',
  'practice_scheduled'));
create table endzone_private.endzone_practices(
 practice_id uuid primary key,coach_user uuid not null references public.endzone_franchises(user_id) on delete cascade,
 focus text not null check(focus in('team','discipline')),starts_at timestamptz not null,ends_at timestamptz not null check(ends_at=starts_at+interval '2 hours'),
 status text not null default 'scheduled' check(status in('scheduled','final')),summary jsonb,created_at timestamptz not null default clock_timestamp()
);
create index endzone_practices_coach on endzone_private.endzone_practices(coach_user,starts_at);
create table endzone_private.endzone_practice_attendance(
 practice_id uuid not null references endzone_private.endzone_practices(practice_id) on delete cascade,
 athlete_user uuid not null,athlete_slot int not null,response text check(response in('attending','excused')),
 checked_in_at timestamptz,excuse_note text check(excuse_note is null or length(excuse_note)<=200),outcome text check(outcome in('punctual','late','no-show','excused','absent')),
 primary key(practice_id,athlete_user,athlete_slot)
);
alter table endzone_private.endzone_practices enable row level security;
alter table endzone_private.endzone_practice_attendance enable row level security;
revoke all on endzone_private.endzone_practices,endzone_private.endzone_practice_attendance from public,anon,authenticated;
create function endzone_private.endzone_coach_user_check(p_user uuid) returns void language plpgsql stable security definer set search_path='' as $$
begin
 if p_user is null or not exists(select 1 from public.endzone_franchises where user_id=p_user) then raise exception 'COACH_REQUIRED';end if;
end$$;
create function endzone_private.endzone_schedule_practice_at(p_user uuid,p_request uuid,p_starts timestamptz,p_focus text,p_now timestamptz) returns jsonb
language plpgsql security definer set search_path='' as $$
declare p endzone_private.endzone_practices%rowtype;c record;team text;
begin
 perform endzone_private.endzone_coach_user_check(p_user);
 if p_request is null or p_starts is null or p_focus not in('team','discipline') then raise exception 'INVALID_PRACTICE';end if;
 perform 1 from public.endzone_franchises where user_id=p_user for update;
 select * into p from endzone_private.endzone_practices where practice_id=p_request;
 if found then
  if p.coach_user<>p_user or p.starts_at<>p_starts or p.focus<>p_focus then raise exception 'REQUEST_CONFLICT';end if;
  return jsonb_build_object('practiceId',p.practice_id,'startsAt',p.starts_at,'focus',p.focus);
 end if;
 if p_starts<p_now+interval '60 minutes' or p_starts>p_now+interval '7 days' then raise exception 'PRACTICE_WINDOW';end if;
 if exists(select 1 from endzone_private.endzone_practices x where x.coach_user=p_user and tstzrange(x.starts_at,x.ends_at,'[]')&&tstzrange(p_starts,p_starts+interval '2 hours','[]')) then raise exception 'PRACTICE_OVERLAP';end if;
 if (select count(*) from endzone_private.endzone_practices x where x.coach_user=p_user and x.starts_at>p_starts-interval '7 days' and x.starts_at<p_starts+interval '7 days')>=3 then raise exception 'PRACTICE_LIMIT';end if;
 insert into endzone_private.endzone_practices(practice_id,coach_user,focus,starts_at,ends_at) values(p_request,p_user,p_focus,p_starts,p_starts+interval '2 hours');
 select name into team from public.endzone_franchises where user_id=p_user;
 for c in select ct.athlete_user,ct.athlete_slot,a.name from endzone_private.endzone_contracts ct join public.endzone_athletes a on a.user_id=ct.athlete_user and a.slot=ct.athlete_slot
  where ct.coach_user=p_user and ct.closed_at is null loop
  perform endzone_private.endzone_emit_career_notification(c.athlete_user,'practice:'||p_request||':'||c.athlete_slot,'practice_scheduled',
   jsonb_build_object('name',c.name,'team',team,'startsAt',p_starts,'focus',p_focus));
 end loop;
 return jsonb_build_object('practiceId',p_request,'startsAt',p_starts,'focus',p_focus);
end$$;
-- The athlete must currently be under contract with the practice's coach.
create function endzone_private.endzone_practice_for_athlete(p_user uuid,p_slot int,p_practice uuid) returns endzone_private.endzone_practices
language plpgsql stable security definer set search_path='' as $$
declare p endzone_private.endzone_practices%rowtype;
begin
 select * into p from endzone_private.endzone_practices where practice_id=p_practice;
 if not found or not exists(select 1 from endzone_private.endzone_contracts c where c.athlete_user=p_user and c.athlete_slot=p_slot and c.coach_user=p.coach_user and c.closed_at is null) then raise exception 'PRACTICE_NOT_FOUND';end if;
 return p;
end$$;
create function endzone_private.endzone_practice_respond_at(p_user uuid,p_slot int,p_practice uuid,p_action text,p_note text,p_now timestamptz) returns jsonb
language plpgsql security definer set search_path='' as $$
declare p endzone_private.endzone_practices%rowtype;a endzone_private.endzone_practice_attendance%rowtype;
begin
 if p_user is null then raise exception 'ACCOUNT_REQUIRED';end if;
 p:=endzone_private.endzone_practice_for_athlete(p_user,p_slot,p_practice);
 if p.status<>'scheduled' then raise exception 'PRACTICE_CLOSED';end if;
 insert into endzone_private.endzone_practice_attendance(practice_id,athlete_user,athlete_slot) values(p_practice,p_user,p_slot) on conflict do nothing;
 select * into a from endzone_private.endzone_practice_attendance where practice_id=p_practice and athlete_user=p_user and athlete_slot=p_slot for update;
 if p_action in('attending','excused') then
  if p_now>=p.starts_at then
   -- After the start, only an athlete who promised to attend and did not check in can still excuse themselves, until the grace period ends.
   if p_action<>'excused' or a.response is distinct from 'attending' or a.checked_in_at is not null or p_now<p.ends_at or p_now>=p.ends_at+interval '12 hours' then raise exception 'RESPONSE_CLOSED';end if;
   if p_note is not null and length(p_note)>200 then raise exception 'INVALID_NOTE';end if;
   update endzone_private.endzone_practice_attendance set response='excused',excuse_note=p_note where practice_id=p_practice and athlete_user=p_user and athlete_slot=p_slot;
  else
   update endzone_private.endzone_practice_attendance set response=p_action where practice_id=p_practice and athlete_user=p_user and athlete_slot=p_slot;
  end if;
 elsif p_action='check-in' then
  if p_now<p.starts_at or p_now>p.ends_at then raise exception 'CHECK_IN_CLOSED';end if;
  update endzone_private.endzone_practice_attendance set checked_in_at=coalesce(checked_in_at,p_now) where practice_id=p_practice and athlete_user=p_user and athlete_slot=p_slot;
 else raise exception 'INVALID_ACTION';
 end if;
 select * into a from endzone_private.endzone_practice_attendance where practice_id=p_practice and athlete_user=p_user and athlete_slot=p_slot;
 return jsonb_build_object('practiceId',p_practice,'response',a.response,'checkedInAt',a.checked_in_at);
end$$;
create function endzone_private.endzone_finalize_practices_at(p_coach uuid,p_now timestamptz) returns int
language plpgsql security definer set search_path='' as $$
declare p endzone_private.endzone_practices%rowtype;a record;n int:=0;v_outcome text;trust_delta int;morale_delta int;ku uuid;ks int;
 humans_expected int;humans_attended int;ai_total int;ai_attended int;chem_delta int;counts jsonb;rec endzone_private.endzone_trait_records%rowtype;r record;
begin
 if exists(select 1 from endzone_private.endzone_match_roster_locks where franchise_user=p_coach) then return 0;end if;
 for p in select * from endzone_private.endzone_practices where coach_user=p_coach and status='scheduled' and ends_at+interval '12 hours'<=p_now order by starts_at for update loop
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
  for r in select rp.slot,ap.identity_id from public.endzone_roster_players rp join endzone_private.endzone_ai_sponsor_profiles ap on ap.coach_user=p_coach and ap.roster_slot=rp.slot
   where rp.user_id=p_coach and not exists(select 1 from endzone_private.endzone_contracts c where c.coach_user=p_coach and c.roster_slot=rp.slot and c.closed_at is null) loop
   ai_total:=ai_total+1;
   if (endzone_private.endzone_player_personality('ai',p_coach,r.slot)->>'professionalism')::int+(get_byte(decode(md5(r.identity_id::text||':'||p.practice_id::text),'hex'),0)%31)-15>=60 then
    ai_attended:=ai_attended+1;
    insert into endzone_private.endzone_morale(player_kind,user_id,slot) values('ai',r.identity_id,0) on conflict do nothing;
    update endzone_private.endzone_morale set morale=least(100,morale+1),updated_at=clock_timestamp() where player_kind='ai' and user_id=r.identity_id and slot=0;
    if p.focus='discipline' then
     update endzone_private.endzone_trait_records set heat=greatest(0,heat-1),traits=case when 'Hothead'=any(traits) and greatest(0,heat-1)<5 then array_remove(traits,'Hothead') else traits end
      where player_kind='ai' and user_id=r.identity_id and slot=0;
    end if;
   end if;
  end loop;
  chem_delta:=case when humans_expected+ai_total>0 and (humans_attended+ai_attended)*4>=(humans_expected+ai_total)*3 then 1 else 0 end;
  if chem_delta>0 then
   insert into endzone_private.endzone_team_chemistry(coach_user) values(p_coach) on conflict do nothing;
   update endzone_private.endzone_team_chemistry set chemistry=least(100,chemistry+1),updated_at=clock_timestamp() where coach_user=p_coach;
  end if;
  update endzone_private.endzone_practices set status='final',summary=counts||jsonb_build_object('aiAttended',ai_attended,'aiTotal',ai_total,'chemistry',chem_delta) where practice_id=p.practice_id;
  n:=n+1;
 end loop;
 return n;
end$$;
-- Reads finalize due practices first (volatile), then list the last 14 days and everything upcoming.
create function endzone_private.endzone_practice_overview_at(p_user uuid,p_now timestamptz) returns jsonb
language plpgsql security definer set search_path='' as $$
declare coaches uuid[];
begin
 if p_user is null then raise exception 'ACCOUNT_REQUIRED';end if;
 select array_agg(distinct x) into coaches from (select p_user x where exists(select 1 from public.endzone_franchises where user_id=p_user)
  union select c.coach_user from endzone_private.endzone_contracts c where c.athlete_user=p_user and c.closed_at is null) q;
 perform endzone_private.endzone_finalize_practices_at(c,p_now) from unnest(coalesce(coaches,'{}')) c;
 return jsonb_build_object('now',p_now,
  'coach',case when exists(select 1 from public.endzone_franchises where user_id=p_user) then coalesce((select jsonb_agg(jsonb_build_object('practiceId',p.practice_id,'startsAt',p.starts_at,'focus',p.focus,'status',p.status,'summary',p.summary,
    'replies',(select jsonb_build_object('attending',count(*) filter(where response='attending'),'excused',count(*) filter(where response='excused'),'checkedIn',count(*) filter(where checked_in_at is not null)) from endzone_private.endzone_practice_attendance x where x.practice_id=p.practice_id)) order by p.starts_at)
   from endzone_private.endzone_practices p where p.coach_user=p_user and p.ends_at>p_now-interval '14 days'),'[]'::jsonb) end,
  'athlete',coalesce((select jsonb_agg(jsonb_build_object('practiceId',p.practice_id,'slot',c.athlete_slot,'name',a.name,'team',f.name,'startsAt',p.starts_at,'focus',p.focus,'status',p.status,
    'response',x.response,'checkedInAt',x.checked_in_at,'outcome',x.outcome) order by p.starts_at,c.athlete_slot)
   from endzone_private.endzone_contracts c join endzone_private.endzone_practices p on p.coach_user=c.coach_user and p.ends_at>p_now-interval '14 days'
   join public.endzone_athletes a on a.user_id=c.athlete_user and a.slot=c.athlete_slot join public.endzone_franchises f on f.user_id=c.coach_user
   left join endzone_private.endzone_practice_attendance x on x.practice_id=p.practice_id and x.athlete_user=c.athlete_user and x.athlete_slot=c.athlete_slot
   where c.athlete_user=p_user and c.closed_at is null),'[]'::jsonb));
end$$;
create function endzone_private.endzone_signed_in() returns uuid language plpgsql stable security definer set search_path='' as $$
begin
 if auth.uid() is null or coalesce(auth.jwt()->>'is_anonymous','false')='true' then raise exception 'ACCOUNT_REQUIRED';end if;
 return auth.uid();
end$$;
create function public.endzone_schedule_practice(p_request uuid,p_starts timestamptz,p_focus text) returns jsonb language sql security definer set search_path='' as
 $$select endzone_private.endzone_schedule_practice_at(endzone_private.endzone_signed_in(),p_request,p_starts,p_focus,clock_timestamp())$$;
create function public.endzone_practice_respond(p_slot int,p_practice uuid,p_action text,p_note text default null) returns jsonb language sql security definer set search_path='' as
 $$select endzone_private.endzone_practice_respond_at(endzone_private.endzone_signed_in(),p_slot,p_practice,p_action,p_note,clock_timestamp())$$;
create function public.endzone_practice_overview() returns jsonb language sql security definer set search_path='' as
 $$select endzone_private.endzone_practice_overview_at(endzone_private.endzone_signed_in(),clock_timestamp())$$;
revoke all on function endzone_private.endzone_coach_user_check(uuid),endzone_private.endzone_schedule_practice_at(uuid,uuid,timestamptz,text,timestamptz),
 endzone_private.endzone_practice_for_athlete(uuid,int,uuid),endzone_private.endzone_practice_respond_at(uuid,int,uuid,text,text,timestamptz),
 endzone_private.endzone_finalize_practices_at(uuid,timestamptz),endzone_private.endzone_practice_overview_at(uuid,timestamptz),endzone_private.endzone_signed_in(),
 public.endzone_schedule_practice(uuid,timestamptz,text),public.endzone_practice_respond(int,uuid,text,text),public.endzone_practice_overview() from public,anon,authenticated;
-- Public wrappers run with owner rights and always pass the caller's own ID and the server clock;
-- the time-parameterized internals are never callable by clients.
grant execute on function public.endzone_schedule_practice(uuid,timestamptz,text),public.endzone_practice_respond(int,uuid,text,text),public.endzone_practice_overview() to authenticated;
do $$begin if exists(select 1 from pg_roles where rolname='service_role') then
 execute 'revoke all on endzone_private.endzone_practices,endzone_private.endzone_practice_attendance from service_role';
end if;end$$;
commit;
