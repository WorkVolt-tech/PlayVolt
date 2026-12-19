-- P09 talent and non-contact film study, after athlete-skills-staging.
begin;
alter table public.endzone_athletes
 add column trait text check(trait in ('Late Bloomer','Natural Leader','Injury Prone','Quick Learner','Workhorse','Clutch Performer','Raw Talent')),
 add column potential int not null default 75 check(potential between 1 and 100),
 add column last_film_study_at timestamptz;
create table public.endzone_athlete_training(
 user_id uuid not null,slot int not null,
 request_id uuid not null,
 activity text not null check(activity='film_study'),
 awarded_xp int not null check(awarded_xp between 0 and 60), -- 50 base, up to +20% from a team's training grounds (Step 41)
 completed_at timestamptz not null,
 primary key(user_id,slot,request_id),
 foreign key(user_id,slot) references public.endzone_athletes(user_id,slot) on delete cascade
);
alter table public.endzone_athlete_training enable row level security;
revoke all on public.endzone_athlete_training from public,anon,authenticated;
grant select on public.endzone_athlete_training to authenticated;
create policy endzone_training_owner_read on public.endzone_athlete_training for select to authenticated using(user_id=(select auth.uid()) and coalesce((select auth.jwt())->>'is_anonymous','false')='false');
create or replace function public.endzone_athlete_progress(p_slot int) returns jsonb
language sql stable security invoker set search_path='' as $$
 select jsonb_build_object('position',position,'level',level,'xp',xp,'attributePoints',attribute_points,'skillPoints',skill_points,'attributes',attributes,'revision',progression_revision,'skills',skills,'specialization',specialization,'specializationRank',specialization_rank,'trait',trait,'potential',potential,'nextFilmStudyAt',last_film_study_at+interval '24 hours','serverTime',now())
 from public.endzone_athletes where user_id=auth.uid() and slot=p_slot and coalesce(auth.jwt()->>'is_anonymous','false')='false'
$$;
revoke all on function public.endzone_athlete_progress(int) from public,anon,authenticated;
grant execute on function public.endzone_athlete_progress(int) to authenticated;
-- Trait selection is a one-time owner choice; traits are descriptive until balanced effects exist.
create function endzone_private.choose_athlete_trait(p_slot int,p_revision bigint,p_trait text) returns bigint
language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid();a public.endzone_athletes%rowtype;
begin
 if u is null or coalesce(auth.jwt()->>'is_anonymous','false')='true' then raise exception 'ACCOUNT_REQUIRED';end if;
 if p_slot is null or p_slot not between 1 and 3 or p_revision is null or p_trait is null or p_trait not in ('Late Bloomer','Natural Leader','Injury Prone','Quick Learner','Workhorse','Clutch Performer','Raw Talent') then raise exception 'INVALID_TRAIT';end if;
 select * into a from public.endzone_athletes where user_id=u and slot=p_slot for update;
 if not found then raise exception 'ATHLETE_REQUIRED';end if;
 if a.progression_revision<>p_revision then raise exception 'STALE_PROGRESSION';end if;
 if a.trait is not null then raise exception 'TRAIT_LOCKED';end if;
 update public.endzone_athletes set trait=p_trait,progression_revision=a.progression_revision+1 where user_id=u and slot=p_slot;
 return a.progression_revision+1;
end$$;
revoke all on function endzone_private.choose_athlete_trait(int,bigint,text) from public,anon,authenticated;
grant execute on function endzone_private.choose_athlete_trait(int,bigint,text) to authenticated;
create function public.endzone_choose_athlete_trait(p_slot int,p_revision bigint,p_trait text) returns bigint language sql security invoker set search_path='' as $$select endzone_private.choose_athlete_trait(p_slot,p_revision,p_trait)$$;
revoke all on function public.endzone_choose_athlete_trait(int,bigint,text) from public,anon,authenticated;
grant execute on function public.endzone_choose_athlete_trait(int,bigint,text) to authenticated;
-- Only this non-contact activity grants bounded XP. No client-supplied time, outcome or XP.
-- Training XP hook (Step 41): base XP here; facilities-staging.sql replaces it with the
-- team training-grounds bonus and physical-trainer progression. Callers hold the athlete lock.
create function endzone_private.endzone_training_reward(p_user uuid,p_slot int,p_base int) returns int
language plpgsql security definer set search_path='' as $$begin return p_base;end$$;
revoke all on function endzone_private.endzone_training_reward(uuid,int,int) from public,anon,authenticated;
create function endzone_private.complete_film_study(p_slot int,p_revision bigint,p_request_id uuid) returns int
language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid();a public.endzone_athletes%rowtype;old_xp int;n_xp bigint;n_level int;t timestamptz:=clock_timestamp();gain int;
begin
 if u is null or coalesce(auth.jwt()->>'is_anonymous','false')='true' then raise exception 'ACCOUNT_REQUIRED';end if;
 if p_slot is null or p_slot not between 1 and 3 or p_revision is null or p_request_id is null then raise exception 'INVALID_TRAINING';end if;
 select * into a from public.endzone_athletes where user_id=u and slot=p_slot for update;
 if not found then raise exception 'ATHLETE_REQUIRED';end if;
 select awarded_xp into old_xp from public.endzone_athlete_training where user_id=u and slot=p_slot and request_id=p_request_id;
 if found then return old_xp;end if;
 if a.progression_revision<>p_revision then raise exception 'STALE_PROGRESSION';end if;
 if a.last_film_study_at is not null and t<a.last_film_study_at+interval '24 hours' then raise exception 'TRAINING_COOLDOWN';end if;
 n_xp:=least(a.xp+endzone_private.endzone_training_reward(u,p_slot,50),100*99+25*99*98);
 select max(n+1) into n_level from generate_series(0,99) n where 100*n+25*n*(n-1)<=n_xp;
 if n_level<a.level or n_xp<a.xp then raise exception 'INVALID_PROGRESSION';end if;
 gain:=(n_xp-a.xp)::int;
 update public.endzone_athletes set xp=n_xp,level=n_level,attribute_points=a.attribute_points+5*(n_level-a.level),skill_points=a.skill_points+2*(n_level-a.level),last_film_study_at=t,progression_revision=a.progression_revision+1 where user_id=u and slot=p_slot;
 insert into public.endzone_athlete_training(user_id,slot,request_id,activity,awarded_xp,completed_at) values(u,p_slot,p_request_id,'film_study',gain,t);
 return gain;
end$$;
revoke all on function endzone_private.complete_film_study(int,bigint,uuid) from public,anon,authenticated;
grant execute on function endzone_private.complete_film_study(int,bigint,uuid) to authenticated;
create function public.endzone_complete_film_study(p_slot int,p_revision bigint,p_request_id uuid) returns int language sql security invoker set search_path='' as $$select endzone_private.complete_film_study(p_slot,p_revision,p_request_id)$$;
revoke all on function public.endzone_complete_film_study(int,bigint,uuid) from public,anon,authenticated;
grant execute on function public.endzone_complete_film_study(int,bigint,uuid) to authenticated;
commit;
