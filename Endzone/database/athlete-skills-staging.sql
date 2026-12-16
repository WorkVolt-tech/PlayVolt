-- P09 skill allocation and specialization, after athlete-profile-staging.
begin;
alter table public.endzone_athletes
 add column skills jsonb not null default '{}'::jsonb check(jsonb_typeof(skills)='object'),
 add column specialization int check(specialization between 0 and 2),
 add column specialization_rank int not null default 0 check(specialization_rank between 0 and 3),
 add constraint endzone_athlete_specialization_pair check((specialization is null and specialization_rank=0) or (specialization is not null and specialization_rank>0));
create function endzone_private.athlete_skill_definition(p_position text,p_name text)
returns table(min_level int,max_rank int) language sql immutable set search_path='' as $$
 select v.min_level,v.max_rank from (values ('Breakaway',array['RB','WR','CB','S'],5,3),
 ('Iron Grip',array['RB','FB','WR','TE'],5,3),
 ('Eagle Eye',array['QB'],5,3),
 ('Bulldozer',array['RB','FB','OL','DL'],10,3),
 ('Sticky Hands',array['WR','TE','RB','FB'],10,3),
 ('Pocket Escape',array['QB'],10,3),
 ('Lockdown',array['CB','S','LB'],10,3),
 ('Second Wind',array[]::text[],15,3),
 ('Clutch Factor',array[]::text[],25,3),
 ('Field Commander',array['QB','LB','S'],25,3),
 ('Pass Protector',array['OL','TE','FB'],5,3),
 ('Gap Crusher',array['DL','LB'],5,3),
 ('Sure Tackle',array['DL','LB','CB','S'],15,3),
 ('Route Technician',array['WR','TE','RB'],15,3),
 ('Pinpoint Kick',array['K','P'],5,3),
 ('Leg Drive',array['K','P'],10,3),
 ('Quick Release',array['QB'],15,3),
 ('Recovery Step',array['OL','DL','LB','CB','S'],15,3)) v(name,positions,min_level,max_rank)
 where v.name=p_name and (cardinality(v.positions)=0 or p_position=any(v.positions))
$$;
revoke all on function endzone_private.athlete_skill_definition(text,text) from public,anon,authenticated;
create or replace function public.endzone_athlete_progress(p_slot int) returns jsonb
language sql stable security invoker set search_path='' as $$
 select jsonb_build_object('position',position,'level',level,'xp',xp,'attributePoints',attribute_points,'skillPoints',skill_points,'attributes',attributes,'revision',progression_revision,'skills',skills,'specialization',specialization,'specializationRank',specialization_rank)
 from public.endzone_athletes where user_id=auth.uid() and slot=p_slot and coalesce(auth.jwt()->>'is_anonymous','false')='false'
$$;
revoke all on function public.endzone_athlete_progress(int) from public,anon,authenticated;
grant execute on function public.endzone_athlete_progress(int) to authenticated;
create function endzone_private.allocate_athlete_skill(p_slot int,p_revision bigint,p_skill text,p_path int) returns bigint
language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); a public.endzone_athletes%rowtype; d record; r int; levels int[]:=array[15,35,60];
begin
 if u is null or coalesce(auth.jwt()->>'is_anonymous','false')='true' then raise exception 'ACCOUNT_REQUIRED';end if;
 if p_slot is null or p_slot not between 1 and 3 or p_revision is null or p_revision<0 or (p_skill is null)=(p_path is null) then raise exception 'INVALID_ALLOCATION';end if;
 select * into a from public.endzone_athletes where user_id=u and slot=p_slot for update;
 if not found then raise exception 'ATHLETE_REQUIRED';end if;
 if a.progression_revision<>p_revision then raise exception 'STALE_PROGRESSION';end if;
 if p_skill is not null then
  select * into d from endzone_private.athlete_skill_definition(a.position,p_skill);
  if not found or a.level<d.min_level then raise exception 'SKILL_LOCKED';end if;
  r:=coalesce((a.skills->>p_skill)::int,0);
  if r>=d.max_rank then raise exception 'SKILL_CAP';end if;
  if a.skill_points<1 then raise exception 'INSUFFICIENT_POINTS';end if;
  a.skills:=jsonb_set(a.skills,array[p_skill],to_jsonb(r+1),true);a.skill_points:=a.skill_points-1;
 else
  if p_path not between 0 and 2 or (a.specialization is not null and a.specialization<>p_path) then raise exception 'INVALID_PATH';end if;
  if a.specialization_rank>=3 or a.level<levels[a.specialization_rank+1] then raise exception 'SPECIALIZATION_LOCKED';end if;
  a.specialization:=p_path;a.specialization_rank:=a.specialization_rank+1;
 end if;
 update public.endzone_athletes set skills=a.skills,skill_points=a.skill_points,specialization=a.specialization,specialization_rank=a.specialization_rank,progression_revision=a.progression_revision+1 where user_id=u and slot=p_slot;
 return a.progression_revision+1;
end$$;
revoke all on function endzone_private.allocate_athlete_skill(int,bigint,text,int) from public,anon,authenticated;
grant execute on function endzone_private.allocate_athlete_skill(int,bigint,text,int) to authenticated;
create function public.endzone_allocate_athlete_skill(p_slot int,p_revision bigint,p_skill text,p_path int) returns bigint
language sql security invoker set search_path='' as $$select endzone_private.allocate_athlete_skill(p_slot,p_revision,p_skill,p_path)$$;
revoke all on function public.endzone_allocate_athlete_skill(int,bigint,text,int) from public,anon,authenticated;
grant execute on function public.endzone_allocate_athlete_skill(int,bigint,text,int) to authenticated;
commit;
