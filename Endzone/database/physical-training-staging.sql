-- Stage after aging-match. One server-authoritative physical session per 24h.
-- Private receipt ledger, no arbitrary client XP, attribute or health writes.
begin;
create table endzone_private.endzone_physical_training(
 user_id uuid not null,slot int not null,request_id uuid not null,
 activity text not null check(activity in ('workout','recovery')),
 attribute text,
 age int not null check(age>=19),
 gain_units int not null check(gain_units between 0 and 135),
 carry_after int not null check(carry_after between 0 and 99),
 points_gained int not null check(points_gained between 0 and 2),
 awarded_xp int not null check(awarded_xp between 0 and 60), -- see endzone_training_reward
 previous_progression_revision bigint not null,previous_health_revision bigint not null,
 result jsonb not null check(jsonb_typeof(result)='object'),
 completed_at timestamptz not null,
 primary key(user_id,slot,request_id),
 foreign key(user_id,slot) references public.endzone_athletes(user_id,slot) on delete cascade,
 check((activity='workout' and attribute is not null) or (activity='recovery' and attribute is null and gain_units=0 and carry_after=0 and points_gained=0 and awarded_xp=0))
);
create index endzone_physical_training_latest on endzone_private.endzone_physical_training(user_id,slot,completed_at desc);
create index endzone_physical_training_carry on endzone_private.endzone_physical_training(user_id,slot,attribute,previous_health_revision desc);
alter table endzone_private.endzone_physical_training enable row level security;
revoke all on endzone_private.endzone_physical_training from public,anon,authenticated;
-- Integer hundredths of a permanent physical-attribute point. Mirror ageProfile.
create function endzone_private.endzone_workout_growth_units(p_age int,p_trait text) returns int
language sql immutable set search_path='' as $$
 select case when p_age<19 then null when p_age<=23 then case when p_trait='Late Bloomer' then 135 else 125 end when p_age<=34 then case when p_trait='Late Bloomer' and p_age<=26 then 112 else 100 end when p_age<=37 then 85 else 70 end
$$;
create function endzone_private.endzone_workout_attribute(p_position text,p_attribute text) returns boolean
language sql immutable set search_path='' as $$
 select coalesce(p_attribute in ('speed','strength','stamina','acceleration','agility','jumping','power','throwPower','kickPower','elusiveness') and endzone_private.athlete_base_attributes(p_position) ? p_attribute,false)
$$;
create function endzone_private.endzone_physical_training_snapshot(p_slot int) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare u uuid:=auth.uid();a public.endzone_athletes%rowtype;age_no int;next_at timestamptz;attrs jsonb;coach uuid;
begin
 if u is null or coalesce(auth.jwt()->>'is_anonymous','false')='true' then raise exception 'ACCOUNT_REQUIRED';end if;
 if p_slot is null or p_slot not between 1 and 3 then raise exception 'INVALID_TRAINING';end if;
 select * into a from public.endzone_athletes where user_id=u and slot=p_slot;
 if not found then raise exception 'ATHLETE_REQUIRED';end if;
 age_no:=a.debut_age+endzone_private.endzone_current_world_year()-a.debut_world_year;
 select max(completed_at)+interval '24 hours' into next_at from endzone_private.endzone_physical_training where user_id=u and slot=p_slot;
 select coach_user into coach from endzone_private.endzone_contracts where athlete_user=u and athlete_slot=p_slot and closed_at is null;
 select coalesce(jsonb_object_agg(k,jsonb_build_object('value',v::int,'cap',case when k in ('speed','strength','stamina') then 95 else 100 end,'carry',coalesce((select t.carry_after from endzone_private.endzone_physical_training t where t.user_id=u and t.slot=p_slot and t.attribute=k order by t.previous_health_revision desc limit 1),0))),'{}'::jsonb)
 into attrs from jsonb_each_text(a.attributes) j(k,v) where endzone_private.endzone_workout_attribute(a.position,k);
 return jsonb_build_object('age',age_no,'growthUnits',endzone_private.endzone_workout_growth_units(age_no,a.trait),'progressionRevision',a.progression_revision,'healthRevision',a.health_revision,
 'fatigue',(a.health->>'fatigue')::numeric,'injured',a.health->'injury'<>'null'::jsonb and not coalesce((a.health->'injury'->>'cleared')::boolean,false),'locked',exists(select 1 from endzone_private.endzone_match_roster_locks where franchise_user=coach),
 'serverTime',now(),'nextAt',next_at,'attributes',attrs);
end$$;
create function public.endzone_physical_training_snapshot(p_slot int) returns jsonb language sql stable security invoker set search_path='' as $$select endzone_private.endzone_physical_training_snapshot(p_slot)$$;
create function endzone_private.endzone_complete_physical_training(p_slot int,p_revision bigint,p_health_revision bigint,p_request uuid,p_activity text,p_attribute text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid();a public.endzone_athletes%rowtype;old endzone_private.endzone_physical_training%rowtype;coach uuid;age_no int;
 t timestamptz;last_at timestamptz;units int:=0;carry int:=0;points int:=0;current_value int;cap int;xp_gain int:=0;n_xp bigint;n_level int;h jsonb;fat numeric;result jsonb;
begin
 if u is null or coalesce(auth.jwt()->>'is_anonymous','false')='true' then raise exception 'ACCOUNT_REQUIRED';end if;
 if p_slot is null or p_slot not between 1 and 3 or p_revision is null or p_health_revision is null or p_request is null or p_activity is null or p_activity not in ('workout','recovery') or (p_activity='workout' and p_attribute is null) or (p_activity='recovery' and p_attribute is not null) then raise exception 'INVALID_TRAINING';end if;
 select * into a from public.endzone_athletes where user_id=u and slot=p_slot for update;
 if not found then raise exception 'ATHLETE_REQUIRED';end if;
 select * into old from endzone_private.endzone_physical_training where user_id=u and slot=p_slot and request_id=p_request;
 if found then
  if old.activity is distinct from p_activity or old.attribute is distinct from p_attribute or old.previous_progression_revision<>p_revision or old.previous_health_revision<>p_health_revision then raise exception 'REQUEST_CONFLICT';end if;
  return old.result;
 end if;
 if a.progression_revision<>p_revision then raise exception 'STALE_PROGRESSION';end if;
 if a.health_revision<>p_health_revision then raise exception 'STALE_HEALTH';end if;
 -- Serialize with roster capture. NOWAIT avoids deadlock with match settlement
 -- holding the franchise while waiting on the athlete; caller can safely retry.
 select coach_user into coach from endzone_private.endzone_contracts where athlete_user=u and athlete_slot=p_slot and closed_at is null;
 if coach is not null then
  begin perform 1 from public.endzone_franchises where user_id=coach for update nowait;
  exception when lock_not_available then raise exception 'ROSTER_BUSY';end;
  if exists(select 1 from endzone_private.endzone_match_roster_locks where franchise_user=coach) then raise exception 'ROSTER_LOCKED';end if;
 end if;
 t:=clock_timestamp();
 select max(completed_at) into last_at from endzone_private.endzone_physical_training where user_id=u and slot=p_slot;
 if last_at is not null and t<last_at+interval '24 hours' then raise exception 'TRAINING_COOLDOWN';end if;
 age_no:=a.debut_age+endzone_private.endzone_current_world_year()-a.debut_world_year;
 h:=a.health;fat:=(h->>'fatigue')::numeric;n_xp:=a.xp;n_level:=a.level;
 if p_activity='workout' then
  if not endzone_private.endzone_workout_attribute(a.position,p_attribute) then raise exception 'INVALID_ATTRIBUTE';end if;
  if h->'injury'<>'null'::jsonb and not coalesce((h->'injury'->>'cleared')::boolean,false) then raise exception 'INJURY_RECOVERY_REQUIRED';end if;
  if fat>60 then raise exception 'FATIGUE_RECOVERY_REQUIRED';end if;
  current_value:=(a.attributes->>p_attribute)::int;cap:=case when p_attribute in ('speed','strength','stamina') then 95 else 100 end;
  if current_value>=cap then raise exception 'ATTRIBUTE_CAP';end if;
  units:=endzone_private.endzone_workout_growth_units(age_no,a.trait);
  select t.carry_after into carry from endzone_private.endzone_physical_training t where t.user_id=u and t.slot=p_slot and t.attribute=p_attribute order by t.previous_health_revision desc limit 1;
  carry:=coalesce(carry,0)+units;points:=least(cap-current_value,carry/100);carry:=case when current_value+points=cap then 0 else carry%100 end;
  h:=jsonb_set(jsonb_set(h,array['fatigue'],to_jsonb(least(100,fat+20))),array['lastExposure'],to_jsonb((h->>'lastExposure')::bigint+1));
  perform endzone_private.commit_health(u,'athlete',p_slot,p_health_revision,p_request,'exposure',h);
  n_xp:=least(a.xp+endzone_private.endzone_training_reward(u,p_slot,50),100*99+25*99*98);
  select max(n+1) into n_level from generate_series(0,99) n where 100*n+25*n*(n-1)<=n_xp;
  if n_level<a.level or n_xp<a.xp then raise exception 'INVALID_PROGRESSION';end if;
  xp_gain:=(n_xp-a.xp)::int;
  update public.endzone_athletes set attributes=jsonb_set(a.attributes,array[p_attribute],to_jsonb(current_value+points),false),xp=n_xp,level=n_level,attribute_points=a.attribute_points+5*(n_level-a.level),skill_points=a.skill_points+2*(n_level-a.level),progression_revision=a.progression_revision+1 where user_id=u and slot=p_slot;
 else
  if fat<=0 then raise exception 'RECOVERY_NOT_REQUIRED';end if;
  h:=jsonb_set(h,array['fatigue'],to_jsonb(greatest(0,fat-30)));
  perform endzone_private.commit_health(u,'athlete',p_slot,p_health_revision,p_request,'rest',h);
 end if;
 result:=jsonb_build_object('activity',p_activity,'attribute',p_attribute,'age',age_no,'gainUnits',units,'pointsGained',points,'carry',carry,'awardedXP',xp_gain,'fatigue',(h->>'fatigue')::numeric,'nextAt',t+interval '24 hours','progressionRevision',p_revision+case when p_activity='workout' then 1 else 0 end,'healthRevision',p_health_revision+1);
 insert into endzone_private.endzone_physical_training(user_id,slot,request_id,activity,attribute,age,gain_units,carry_after,points_gained,awarded_xp,previous_progression_revision,previous_health_revision,result,completed_at)
 values(u,p_slot,p_request,p_activity,p_attribute,age_no,units,carry,points,xp_gain,p_revision,p_health_revision,result,t);
 return result;
end$$;
create function public.endzone_complete_physical_training(p_slot int,p_revision bigint,p_health_revision bigint,p_request uuid,p_activity text,p_attribute text) returns jsonb
language sql security invoker set search_path='' as $$select endzone_private.endzone_complete_physical_training(p_slot,p_revision,p_health_revision,p_request,p_activity,p_attribute)$$;
revoke all on function endzone_private.endzone_workout_growth_units(int,text),endzone_private.endzone_workout_attribute(text,text),endzone_private.endzone_physical_training_snapshot(int),endzone_private.endzone_complete_physical_training(int,bigint,bigint,uuid,text,text),public.endzone_physical_training_snapshot(int),public.endzone_complete_physical_training(int,bigint,bigint,uuid,text,text) from public,anon,authenticated;
grant execute on function endzone_private.endzone_physical_training_snapshot(int),endzone_private.endzone_complete_physical_training(int,bigint,bigint,uuid,text,text),public.endzone_physical_training_snapshot(int),public.endzone_complete_physical_training(int,bigint,bigint,uuid,text,text) to authenticated;
commit;
