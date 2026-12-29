-- Step 136 (owner 2026-12-29: "I want to better their attitude for the team, how do we do that?" / "Build attitude coaching").
-- Stage after player-training-staging. Applied live 2026-12-29 as migration endzone_attitude_coaching (owner: "Apply and push").
-- A computer player's character is fixed by his identity. On top of it he can now gain up to 20 points in professionalism
-- (who comes to practice), discipline and composure (penalties in matches). The gains belong to the man, not the roster spot.
--  * Attitude focus, one trait per man: +2 for a practice he comes to, +1 for a clean match he plays (no personal or
--    deliberate foul, not disqualified), and 1 more each time while a leader at his position is on the team
--    (professionalism and respect 80 or more).
--  * A talk with a man who missed the latest practice, supportive or strict, once per practice, within 7 days.
begin;
create table endzone_private.endzone_attitude(
 identity_id uuid primary key references endzone_private.endzone_ai_sponsor_profiles(identity_id) on delete cascade on update cascade,
 focus text check(focus in('professionalism','discipline','composure')),
 professionalism int not null default 0 check(professionalism between 0 and 20),discipline int not null default 0 check(discipline between 0 and 20),
 composure int not null default 0 check(composure between 0 and 20),updated_at timestamptz not null default clock_timestamp());
create table endzone_private.endzone_practice_talks(
 practice_id uuid not null references endzone_private.endzone_practices(practice_id) on delete cascade,identity_id uuid not null,
 approach text not null check(approach in('supportive','strict')),result jsonb not null,created_at timestamptz not null default clock_timestamp(),primary key(practice_id,identity_id));
alter table endzone_private.endzone_attitude enable row level security;
alter table endzone_private.endzone_practice_talks enable row level security;
revoke all on endzone_private.endzone_attitude,endzone_private.endzone_practice_talks from public,anon,authenticated;
create or replace function endzone_private.endzone_player_personality(p_kind text,p_user uuid,p_slot int) returns jsonb language sql stable security definer set search_path='' as $$
 select (select jsonb_object_agg(t,case when k.ident is null then 70 else least(100,endzone_private.endzone_personality_value(k.ident::text,t)
   +coalesce(case t when 'professionalism' then a.professionalism when 'discipline' then a.discipline when 'composure' then a.composure end,0)) end)
  from unnest(endzone_private.endzone_personality_traits()) t)
 from (select case when p_kind='ai' then (select identity_id from endzone_private.endzone_ai_sponsor_profiles where coach_user=p_user and roster_slot=p_slot) end ident) k
 left join endzone_private.endzone_attitude a on a.identity_id=k.ident$$;
-- The teammate at his position others look up to.
create function endzone_private.endzone_attitude_leader(p_coach uuid,p_slot int) returns text language sql stable security definer set search_path='' as $$
 select l.name::text from public.endzone_roster_players me join public.endzone_roster_players l on l.user_id=me.user_id and l.position=me.position and l.slot<>me.slot
  cross join lateral (select endzone_private.endzone_player_personality('ai',l.user_id,l.slot::int) j) x
 where me.user_id=p_coach and me.slot=p_slot and (x.j->>'professionalism')::int>=80 and (x.j->>'respect')::int>=80
  and not exists(select 1 from endzone_private.endzone_contracts c where c.coach_user=l.user_id and c.roster_slot=l.slot and c.closed_at is null)
 order by (x.j->>'professionalism')::int desc,l.slot limit 1$$;
create function endzone_private.endzone_attitude_gain(p_coach uuid,p_slots int[],p_gain int) returns int language plpgsql security definer set search_path='' as $$
declare r record;n int:=0;g int;
begin
 for r in select a.identity_id,s.roster_slot from endzone_private.endzone_attitude a join endzone_private.endzone_ai_sponsor_profiles s using(identity_id)
  where s.coach_user=p_coach and s.roster_slot=any(p_slots) and a.focus is not null order by s.roster_slot for update of a loop
  g:=p_gain+case when endzone_private.endzone_attitude_leader(p_coach,r.roster_slot) is not null then 1 else 0 end;
  update endzone_private.endzone_attitude set professionalism=least(20,professionalism+case when focus='professionalism' then g else 0 end),
   discipline=least(20,discipline+case when focus='discipline' then g else 0 end),composure=least(20,composure+case when focus='composure' then g else 0 end),updated_at=clock_timestamp() where identity_id=r.identity_id;
  n:=n+1;
 end loop;
 return n;
end$$;
create function endzone_private.endzone_attitude_after_practice() returns trigger language plpgsql security definer set search_path='' as $$
begin
 perform endzone_private.endzone_attitude_gain(new.coach_user,(select coalesce(array_agg((p->>'slot')::int),'{}') from jsonb_array_elements(coalesce(new.summary->'players','[]')) p where (p->>'came')::boolean),2);
 return new;
end$$;
create trigger endzone_attitude_after_practice after update of status on endzone_private.endzone_practices for each row when(old.status='scheduled' and new.status='final') execute function endzone_private.endzone_attitude_after_practice();
create function endzone_private.endzone_attitude_after_match(p_match uuid,p_players jsonb) returns int language plpgsql security definer set search_path='' as $$
declare snap jsonb;r record;n int:=0;
begin
 select snapshot into snap from endzone_private.endzone_cpu_matches where match_id=p_match;
 if snap is null then select snapshot into snap from endzone_private.endzone_match_rosters where match_id=p_match;end if;
 for r in select rp.user_id,array_agg(rp.slot::int) slots from (select x from jsonb_array_elements(coalesce(snap->'home','[]')) x union all select x from jsonb_array_elements(coalesce(snap->'away','[]')) x) s
   join public.endzone_roster_players rp on rp.user_id::text=s.x->>'rosterUser' and rp.slot::text=s.x->>'slot' and rp.name=s.x->>'aiName'
   join jsonb_array_elements(p_players) p on p->>'id'=s.x->>'id'
  where s.x->>'contractId' is null and (p->>'plays')::int>=1 and coalesce(p->'behaviorEvidence'->>'personalFlags','0')='0' and coalesce(p->'behaviorEvidence'->>'deliberateFlags','0')='0'
   and coalesce(p->'behaviorEvidence'->>'disqualified','false')='false' group by rp.user_id order by rp.user_id loop
  n:=n+endzone_private.endzone_attitude_gain(r.user_id,r.slots,1);
 end loop;
 return n;
end$$;
create or replace function public.endzone_runtime_settle(p_match uuid,p_final jsonb,p_players jsonb) returns boolean language plpgsql security definer set search_path='' as $$
declare done boolean;
begin
 if exists(select 1 from endzone_private.endzone_cpu_matches where match_id=p_match) then done:=endzone_private.endzone_settle_cpu_match(p_match,p_final,p_players);
 elsif exists(select 1 from endzone_private.endzone_zb_fixtures where match_id=p_match) then return endzone_private.endzone_settle_zb_game(p_match,p_final,p_players);
 elsif not exists(select 1 from endzone_private.endzone_match_invitations where invitation_id=p_match and initialized_at is not null and status='accepted') then raise exception 'MATCH_NOT_INITIALIZED';
 else done:=endzone_private.endzone_settle_registered_match(p_match,p_final,p_players);end if;
 -- Step 136: false means this result was settled before; its clean matches already counted.
 if done and p_final->'medicalNoContest' is distinct from 'true'::jsonb then perform endzone_private.endzone_attitude_after_match(p_match,p_players);end if;
 return done;
end$$;
create function endzone_private.endzone_set_attitude(p_focus jsonb) returns int language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid();n int;
begin
 if u is null or coalesce(auth.jwt()->>'is_anonymous','false')='true' or not exists(select 1 from public.endzone_franchises where user_id=u) then raise exception 'COACH_REQUIRED';end if;
 if jsonb_typeof(p_focus) is distinct from 'array' or jsonb_array_length(p_focus) not between 1 and 53 then raise exception 'INVALID_ATTITUDE';end if;
 if exists(select 1 from jsonb_array_elements(p_focus) x where jsonb_typeof(x)<>'object' or not coalesce(x->>'slot','')~'^[0-9]{1,2}$' or not x ? 'focus'
  or (x->>'focus' is not null and x->>'focus' not in('professionalism','discipline','composure'))) or (select count(distinct x->>'slot') from jsonb_array_elements(p_focus) x)<>jsonb_array_length(p_focus) then raise exception 'INVALID_ATTITUDE';end if;
 insert into endzone_private.endzone_attitude(identity_id,focus) select s.identity_id,x->>'focus' from jsonb_array_elements(p_focus) x
  join public.endzone_roster_players r on r.user_id=u and r.slot=(x->>'slot')::int join endzone_private.endzone_ai_sponsor_profiles s on s.coach_user=u and s.roster_slot=r.slot
  where not exists(select 1 from endzone_private.endzone_contracts c where c.coach_user=u and c.roster_slot=r.slot and c.closed_at is null)
 on conflict(identity_id) do update set focus=excluded.focus,updated_at=clock_timestamp();
 get diagnostics n=row_count;
 if n<>jsonb_array_length(p_focus) then raise exception 'PLAYER_REQUIRED';end if;
 return n;
end$$;
-- The men who missed the latest finished practice (up to 7 days ago), and what was said.
create function endzone_private.endzone_practice_absent(p_coach uuid,p_now timestamptz) returns table(practice_id uuid,slot int,identity_id uuid,name text,pos text,result jsonb) language sql stable security definer set search_path='' as $$
 with last as (select p.practice_id,p.summary from endzone_private.endzone_practices p where p.coach_user=p_coach and p.status='final' and p.ends_at>p_now-interval '7 days' order by p.ends_at desc limit 1)
 select l.practice_id,r.slot::int,s.identity_id,r.name::text,r.position::text,t.result from last l cross join lateral jsonb_array_elements(coalesce(l.summary->'players','[]')) x
  join public.endzone_roster_players r on r.user_id=p_coach and r.slot=(x->>'slot')::int and r.name=x->>'name' join endzone_private.endzone_ai_sponsor_profiles s on s.coach_user=p_coach and s.roster_slot=r.slot
  left join endzone_private.endzone_practice_talks t on t.practice_id=l.practice_id and t.identity_id=s.identity_id
 where not (x->>'came')::boolean and not exists(select 1 from endzone_private.endzone_contracts c where c.coach_user=p_coach and c.roster_slot=r.slot and c.closed_at is null) order by r.slot$$;
create function endzone_private.endzone_practice_talk_list() returns jsonb language plpgsql stable security definer set search_path='' as $$
declare u uuid:=auth.uid();
begin
 if u is null or coalesce(auth.jwt()->>'is_anonymous','false')='true' or not exists(select 1 from public.endzone_franchises where user_id=u) then raise exception 'COACH_REQUIRED';end if;
 return coalesce((select jsonb_agg(jsonb_build_object('practiceId',a.practice_id,'slot',a.slot,'name',a.name,'position',a.pos,'respect',(x.j->>'respect')::int,'temperament',(x.j->>'temperament')::int,'loyalty',(x.j->>'loyalty')::int,'talk',a.result) order by a.slot)
  from endzone_private.endzone_practice_absent(u,clock_timestamp()) a cross join lateral (select endzone_private.endzone_player_personality('ai',u,a.slot) j) x),'[]'::jsonb);
end$$;
create function endzone_private.endzone_practice_talk_at(p_user uuid,p_practice uuid,p_slot int,p_approach text,p_now timestamptz) returns jsonb language plpgsql security definer set search_path='' as $$
declare a record;pp jsonb;sk jsonb;score int;reaction text;gain int;had int;dm int;v_result jsonb;v_strict boolean:=p_approach='strict';
begin
 if p_practice is null or p_slot is null or p_approach is null or p_approach not in('supportive','strict') then raise exception 'INVALID_TALK';end if;
 perform 1 from public.endzone_franchises where user_id=p_user for update;
 select * into a from endzone_private.endzone_practice_absent(p_user,p_now) x where x.practice_id=p_practice and x.slot=p_slot;
 if not found then raise exception 'TALK_UNAVAILABLE';end if;
 -- One talk per man and practice: a retry gets the first answer again.
 if a.result is not null then return a.result;end if;
 pp:=endzone_private.endzone_player_personality('ai',p_user,p_slot);
 select skills into sk from public.endzone_coaches where user_id=p_user;
 -- Strict needs respect and calm; support needs respect and loyalty. Morale and the coach's people skills help both.
 score:=(case when v_strict then 400+4*((pp->>'respect')::int-70)+3*((pp->>'temperament')::int-70) else 430+3*((pp->>'respect')::int-70)+3*((pp->>'loyalty')::int-70) end)
  +2*(endzone_private.endzone_player_morale('ai',p_user,p_slot)-70)
  +30*greatest(0,least(6,case when v_strict then coalesce((sk->>'Authority')::int,0)+coalesce((sk->>'Mediator')::int,0) else coalesce((sk->>'Motivator')::int,0) end));
 reaction:=case when score>=450 then 'receptive' when score>=300 then 'neutral' else 'resistant' end;
 gain:=case reaction when 'receptive' then case when v_strict then 5 else 3 end when 'neutral' then case when v_strict then 2 else 1 end else 0 end;
 dm:=case reaction when 'receptive' then case when v_strict then 0 else 2 end when 'neutral' then case when v_strict then -1 else 1 end else case when v_strict then -4 else 0 end end;
 insert into endzone_private.endzone_attitude(identity_id) values(a.identity_id) on conflict do nothing;
 select professionalism into had from endzone_private.endzone_attitude where identity_id=a.identity_id for update;
 gain:=least(gain,20-had);
 update endzone_private.endzone_attitude set professionalism=professionalism+gain,updated_at=clock_timestamp() where identity_id=a.identity_id;
 insert into endzone_private.endzone_morale(player_kind,user_id,slot) values('ai',a.identity_id,0) on conflict do nothing;
 update endzone_private.endzone_morale set morale=greatest(0,least(100,morale+dm)),updated_at=clock_timestamp() where player_kind='ai' and user_id=a.identity_id and slot=0;
 insert into endzone_private.endzone_coach_reputation(coach_user) values(p_user) on conflict do nothing;
 update endzone_private.endzone_coach_reputation set support=support+case when v_strict then 0 else 1 end,strictness=strictness+case when v_strict then 1 else 0 end,
  friction=friction+case when reaction='resistant' then 1 else 0 end,updated_at=clock_timestamp() where coach_user=p_user;
 v_result:=jsonb_build_object('approach',p_approach,'reaction',reaction,'gain',gain,'morale',dm);
 insert into endzone_private.endzone_practice_talks(practice_id,identity_id,approach,result) values(p_practice,a.identity_id,p_approach,v_result);
 return v_result;
end$$;
create function endzone_private.endzone_practice_talk(p_practice uuid,p_slot int,p_approach text) returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid();
begin
 if u is null or coalesce(auth.jwt()->>'is_anonymous','false')='true' or not exists(select 1 from public.endzone_franchises where user_id=u) then raise exception 'COACH_REQUIRED';end if;
 return endzone_private.endzone_practice_talk_at(u,p_practice,p_slot,p_approach,clock_timestamp());
end$$;
create or replace function endzone_private.endzone_player_cards() returns jsonb language plpgsql stable security definer set search_path='' as $$
declare u uuid:=auth.uid();
begin
 if u is null or coalesce(auth.jwt()->>'is_anonymous','false')='true' or not exists(select 1 from public.endzone_franchises where user_id=u) then raise exception 'COACH_REQUIRED';end if;
 return coalesce((select jsonb_agg(jsonb_build_object('slot',p.slot,'focus',p.training_focus,'age',endzone_private.endzone_ai_age(u,p.slot::int),
   'stats',(select jsonb_object_agg(k,least(99,greatest(1,p.rating+coalesce((p.stat_offsets->>k)::int,0)))) from unnest(array['speed','acceleration','strength','skill']) k),
   'offset',case when p.training_focus is null then null else coalesce((p.stat_offsets->>p.training_focus)::int,0) end,
   'morale',endzone_private.endzone_player_morale('ai',u,p.slot::int),'personality',x.j,
   'traits',to_jsonb(endzone_private.endzone_player_traits('ai',u,p.slot::int)),
   'attitude',case when s.identity_id is null then null else jsonb_build_object('focus',a.focus,'gained',jsonb_build_object('professionalism',coalesce(a.professionalism,0),'discipline',coalesce(a.discipline,0),'composure',coalesce(a.composure,0)),
    -- Out of the 31 equally likely moods of Step 52's attendance rule.
    'comes',round(greatest(0,least(31,(x.j->>'professionalism')::int-44))*100/31.0)::int,'leader',endzone_private.endzone_attitude_leader(u,p.slot::int)) end) order by p.slot)
  from public.endzone_roster_players p cross join lateral (select endzone_private.endzone_player_personality('ai',u,p.slot::int) j) x
  left join endzone_private.endzone_ai_sponsor_profiles s on s.coach_user=u and s.roster_slot=p.slot left join endzone_private.endzone_attitude a on a.identity_id=s.identity_id
  where p.user_id=u and not exists(select 1 from endzone_private.endzone_contracts c where c.coach_user=u and c.roster_slot=p.slot and c.closed_at is null)),'[]'::jsonb);
end$$;
create or replace function endzone_private.endzone_activity() returns jsonb language plpgsql stable security definer set search_path='' as $$
declare u uuid:=auth.uid();n int;
begin
 if u is null or coalesce(auth.jwt()->>'is_anonymous','false')='true' then raise exception 'ACCOUNT_REQUIRED';end if;
 select count(*) into n from endzone_private.endzone_practice_absent(u,clock_timestamp()) x where x.result is null;
 return endzone_private.endzone_activity_at(u,clock_timestamp())||case when n>0 then jsonb_build_array(jsonb_build_object('section','practice','state','live','code','practice-talk','n',n,'slot',null,'at',null)) else '[]'::jsonb end;
end$$;
create function public.endzone_set_attitude(p_focus jsonb) returns int language sql security invoker set search_path='' as $$select endzone_private.endzone_set_attitude(p_focus)$$;
create function public.endzone_practice_talk_list() returns jsonb language sql stable security invoker set search_path='' as $$select endzone_private.endzone_practice_talk_list()$$;
create function public.endzone_practice_talk(p_practice uuid,p_slot int,p_approach text) returns jsonb language sql security invoker set search_path='' as $$select endzone_private.endzone_practice_talk(p_practice,p_slot,p_approach)$$;
revoke all on function endzone_private.endzone_attitude_leader(uuid,int),endzone_private.endzone_attitude_gain(uuid,int[],int),endzone_private.endzone_attitude_after_practice(),endzone_private.endzone_attitude_after_match(uuid,jsonb),
 endzone_private.endzone_practice_absent(uuid,timestamptz),endzone_private.endzone_practice_talk_at(uuid,uuid,int,text,timestamptz),endzone_private.endzone_set_attitude(jsonb),endzone_private.endzone_practice_talk_list(),endzone_private.endzone_practice_talk(uuid,int,text),
 public.endzone_set_attitude(jsonb),public.endzone_practice_talk_list(),public.endzone_practice_talk(uuid,int,text) from public,anon,authenticated;
grant execute on function endzone_private.endzone_set_attitude(jsonb),endzone_private.endzone_practice_talk_list(),endzone_private.endzone_practice_talk(uuid,int,text),
 public.endzone_set_attitude(jsonb),public.endzone_practice_talk_list(),public.endzone_practice_talk(uuid,int,text) to authenticated;
do $$begin if exists(select 1 from pg_roles where rolname='service_role') then
 execute 'revoke all on endzone_private.endzone_attitude,endzone_private.endzone_practice_talks from service_role';
 execute 'revoke all on function endzone_private.endzone_attitude_leader(uuid,int),endzone_private.endzone_attitude_gain(uuid,int[],int),endzone_private.endzone_attitude_after_practice(),endzone_private.endzone_attitude_after_match(uuid,jsonb),endzone_private.endzone_practice_absent(uuid,timestamptz),endzone_private.endzone_practice_talk_at(uuid,uuid,int,text,timestamptz),endzone_private.endzone_set_attitude(jsonb),endzone_private.endzone_practice_talk_list(),endzone_private.endzone_practice_talk(uuid,int,text) from service_role';
end if;end$$;
commit;
