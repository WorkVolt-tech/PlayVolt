-- P08 preview migration: apply only to an isolated database after tests.
begin;
alter table public.endzone_coaches
 add column attribute_points int not null default 20 check(attribute_points between 0 and 515),
 add column skill_points int not null default 0 check(skill_points between 0 and 198),
 add column attributes jsonb not null default '{"offensiveIntelligence":50,"defensiveIntelligence":50,"negotiation":50,"leadership":50,"finance":50,"development":50,"scouting":50,"adaptability":50}'::jsonb check(jsonb_typeof(attributes)='object'),
 add column skills jsonb not null default '{}'::jsonb check(jsonb_typeof(skills)='object'),
 add column specialization text check(specialization in ('tactician','mentor','executive')),
 add column specialization_rank int not null default 0 check(specialization_rank between 0 and 3),
 add constraint endzone_coach_specialization_pair check((specialization is null and specialization_rank=0) or (specialization is not null and specialization_rank>0));
-- Before this migration no allocation feature existed. Credit already-earned level budgets.
update public.endzone_coaches set attribute_points=20+(level-1)*5,skill_points=(level-1)*2 where level>1;
alter table public.endzone_franchises
 add column level int not null default 1 check(level between 1 and 100),
 add column xp bigint not null default 0 check(xp>=0);
create table endzone_private.endzone_coach_allocations(
 user_id uuid not null references public.endzone_coaches(user_id) on delete cascade,
 request_id uuid not null,
 action text not null,
 target text not null,
 amount int not null,
 created_at timestamptz not null default now(),
 primary key(user_id,request_id)
);
alter table endzone_private.endzone_coach_allocations enable row level security;
revoke all on endzone_private.endzone_coach_allocations from public,anon,authenticated;
-- No client XP, level, money or arbitrary state write endpoint.
-- Flattened skill catalog: trees of six skills in unlock order (tier = position within its six).
-- people-management-staging.sql (Step 48) replaces it with a seventh tree appended.
create function endzone_private.endzone_coach_skill_catalog() returns text[] language sql immutable set search_path='' as $$select array[
   'Play Architect','Audible Master','Route Genius','Clock Commander','Offensive Vision','Unpredictable',
   'Blitz Master','Defensive Reader','Coverage Architect','Iron Defense','Counter Strategist','Goal Line Guardian',
   'Budget Planner','Salary Architect','Business Mind','Investment Expert','Contract Specialist','Financial Empire',
   'Talent Spotter','Potential Reader','Negotiator','Hidden Gem','International Scout','Draft Master',
   'Training Specialist','Rookie Developer','Recovery Expert','Position Mentor','Skill Instructor','Superstar Maker',
   'Motivator','Team Builder','Discipline Master','Pressure Manager','Locker Room Leader','Championship Mentality']$$;
revoke all on function endzone_private.endzone_coach_skill_catalog() from public,anon,authenticated;
create function endzone_private.allocate_coach(p_request_id uuid,p_action text,p_target text,p_amount int)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 u uuid:=auth.uid(); c public.endzone_coaches%rowtype;
 old endzone_private.endzone_coach_allocations%rowtype;
 names text[]; idx int; tier int; prior text; rank_now int; max_rank int; value_now int;
 tiers int[]:=array[1,5,10,15,25,35];
 stages int[]:=array[15,35,60];
begin
 if u is null or coalesce(auth.jwt()->>'is_anonymous','false')='true' then raise exception 'ACCOUNT_REQUIRED'; end if;
 if p_request_id is null or p_action is null or p_target is null or char_length(p_target)>64 or p_amount is null or p_amount<1 or p_amount>50 then raise exception 'INVALID_ALLOCATION'; end if;
 select * into c from public.endzone_coaches where user_id=u for update;
 if not found then raise exception 'COACH_REQUIRED'; end if;
 select * into old from endzone_private.endzone_coach_allocations where user_id=u and request_id=p_request_id;
 if found then
  if old.action is distinct from p_action or old.target is distinct from p_target or old.amount is distinct from p_amount then raise exception 'REQUEST_CONFLICT'; end if;
 else
  if p_action='attribute' then
   if p_target not in ('offensiveIntelligence','defensiveIntelligence','negotiation','leadership','finance','development','scouting','adaptability') then raise exception 'INVALID_ATTRIBUTE'; end if;
   value_now:=(c.attributes->>p_target)::int;
   if value_now is null or value_now+p_amount>100 then raise exception 'ATTRIBUTE_CAP'; end if;
   if c.attribute_points<p_amount then raise exception 'INSUFFICIENT_POINTS'; end if;
   c.attributes:=jsonb_set(c.attributes,array[p_target],to_jsonb(value_now+p_amount),false);
   c.attribute_points:=c.attribute_points-p_amount;
  elsif p_action='skill' then
   if p_amount<>1 then raise exception 'INVALID_ALLOCATION'; end if;
   names:=endzone_private.endzone_coach_skill_catalog();
   idx:=array_position(names,p_target);
   if idx is null then raise exception 'INVALID_SKILL'; end if;
   tier:=((idx-1)%6)+1;
   if tier>1 then prior:=names[idx-1]; end if;
   if c.level<tiers[tier] or (tier>1 and coalesce((c.skills->>prior)::int,0)<1) then raise exception 'SKILL_LOCKED'; end if;
   rank_now:=coalesce((c.skills->>p_target)::int,0);
   max_rank:=case when p_target='Salary Architect' then 10 else 3 end;
   if rank_now>=max_rank then raise exception 'SKILL_CAP'; end if;
   if c.skill_points<1 then raise exception 'INSUFFICIENT_POINTS'; end if;
   c.skills:=jsonb_set(c.skills,array[p_target],to_jsonb(rank_now+1),true);
   c.skill_points:=c.skill_points-1;
  elsif p_action='specialization' then
   if p_amount<>1 or p_target not in ('tactician','mentor','executive') or (c.specialization is not null and c.specialization<>p_target) then raise exception 'INVALID_PATH'; end if;
   if c.specialization_rank>=3 or c.level<stages[c.specialization_rank+1] then raise exception 'SPECIALIZATION_LOCKED'; end if;
   c.specialization:=p_target;c.specialization_rank:=c.specialization_rank+1;
  else raise exception 'INVALID_ACTION';
  end if;
  update public.endzone_coaches set attribute_points=c.attribute_points,skill_points=c.skill_points,attributes=c.attributes,skills=c.skills,specialization=c.specialization,specialization_rank=c.specialization_rank where user_id=u;
  insert into endzone_private.endzone_coach_allocations(user_id,request_id,action,target,amount) values(u,p_request_id,p_action,p_target,p_amount);
 end if;
 return jsonb_build_object('level',c.level,'xp',c.xp,'attributePoints',c.attribute_points,'skillPoints',c.skill_points,'attributes',c.attributes,'skills',c.skills,'specialization',c.specialization,'specializationRank',c.specialization_rank);
end $$;
revoke all on function endzone_private.allocate_coach(uuid,text,text,int) from public,anon,authenticated;
grant execute on function endzone_private.allocate_coach(uuid,text,text,int) to authenticated;
create function public.endzone_allocate_coach(p_request_id uuid,p_action text,p_target text,p_amount int)
returns jsonb language sql security invoker set search_path='' as $$select endzone_private.allocate_coach(p_request_id,p_action,p_target,p_amount)$$;
revoke all on function public.endzone_allocate_coach(uuid,text,text,int) from public,anon,authenticated;
grant execute on function public.endzone_allocate_coach(uuid,text,text,int) to authenticated;
revoke insert,update,delete,truncate,references,trigger on public.endzone_coaches,public.endzone_franchises from public,anon,authenticated;
commit;
