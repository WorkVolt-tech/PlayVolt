-- Coach reputation (Step 49). After people-management-staging. Staged only; not applied to the shared DB.
-- Emerges from what coaches actually do: each settled match's trusted payload carries, per
-- player, the coach's interventions/bench actions and reactions ("coaching"). Once per coach per
-- match, decayed scores (×0.85) for support, strictness, friction and winning are updated; the
-- style (inspirational, supportive, strict, respected, toxic, balanced; "unknown" under 5
-- matches) changes what AI free agents and AI renewals ask, and athletes see it when choosing a
-- team. Mirrors shared/coachReputation.ts. Medical no-contests do not count.
begin;
create table endzone_private.endzone_coach_reputation(
 coach_user uuid primary key references public.endzone_franchises(user_id) on delete cascade,
 matches int not null default 0 check(matches>=0),
 support numeric(10,3) not null default 0 check(support>=0),
 strictness numeric(10,3) not null default 0 check(strictness>=0),
 friction numeric(10,3) not null default 0 check(friction>=0),
 winning numeric(10,3) not null default 0 check(winning>=0),
 last_match uuid,updated_at timestamptz not null default clock_timestamp()
);
alter table endzone_private.endzone_coach_reputation enable row level security;
revoke all on endzone_private.endzone_coach_reputation from public,anon,authenticated;
create function endzone_private.endzone_reputation_style(r endzone_private.endzone_coach_reputation) returns text
language sql immutable set search_path='' as $$
 select case when r.matches is null or r.matches<5 then 'unknown'
  when r.friction>=3 and r.friction*2>=r.support+r.strictness then 'toxic'
  when r.support>=4 and r.support>=r.strictness*2 and r.winning>=4 then 'inspirational'
  when r.support>=3 and r.support>=r.strictness*1.5 then 'supportive'
  when r.strictness>=3 and r.strictness>=r.support*1.5 then 'strict'
  when r.winning>=3.5 and r.friction<1 then 'respected'
  else 'balanced' end
$$;
create function endzone_private.endzone_coach_style(p_coach uuid) returns text
language sql stable security definer set search_path='' as $$
 select endzone_private.endzone_reputation_style(coalesce((select r from endzone_private.endzone_coach_reputation r where r.coach_user=p_coach),null))
$$;
create or replace function endzone_private.endzone_reputation_ask_pct(p_coach uuid) returns int
language sql stable security definer set search_path='' as $$
 select case endzone_private.endzone_coach_style(p_coach) when 'inspirational' then -5 when 'respected' then -3 when 'supportive' then -2 when 'toxic' then 10 else 0 end
$$;
create function endzone_private.endzone_reputation_after_receipt() returns trigger
language plpgsql security definer set search_path='' as $$
declare r endzone_private.endzone_match_rosters%rowtype;side text;coach uuid;t jsonb;result text;mine int;theirs int;rep endzone_private.endzone_coach_reputation;
 keys text[]:=array['calm','encourage','warn','reprimand','bench','reinstate','receptive','resistant'];
begin
 if coalesce((new.final_match->>'medicalNoContest')::boolean,false) then return null;end if;
 select * into r from endzone_private.endzone_match_rosters where match_id=new.match_id;
 if not found then return null;end if;
 for side in select unnest(array['home','away']) loop
  coach:=case side when 'home' then r.home_user else r.away_user end;
  -- Team totals from this side's players only; malformed evidence counts as nothing.
  select jsonb_object_agg(k,coalesce((select sum((p->'coaching'->>k)::int) from jsonb_array_elements(new.player_results) p
    where p->>'id' in (select x->>'id' from jsonb_array_elements(r.snapshot->side) x)
     and jsonb_typeof(p->'coaching')='object' and (select bool_and(coalesce((p->'coaching'->>kk)~'^[0-9]{1,3}$',false)) from unnest(keys) kk)),0)) into t from unnest(keys) k;
  mine:=(new.final_match->'score'->>side)::int;theirs:=(new.final_match->'score'->>case side when 'home' then 'away' else 'home' end)::int;
  result:=case when mine>theirs then 'win' when mine<theirs then 'loss' else 'tie' end;
  insert into endzone_private.endzone_coach_reputation(coach_user) values(coach) on conflict do nothing;
  select * into rep from endzone_private.endzone_coach_reputation where coach_user=coach for update;
  update endzone_private.endzone_coach_reputation set matches=rep.matches+1,
   support=round(rep.support*0.85+(t->>'calm')::int+(t->>'encourage')::int+(t->>'reinstate')::int,3),
   strictness=round(rep.strictness*0.85+(t->>'warn')::int+(t->>'reprimand')::int+(t->>'bench')::int,3),
   friction=round(rep.friction*0.85+(t->>'resistant')::int,3),
   winning=round(rep.winning*0.85+case result when 'win' then 1 when 'tie' then 0.5 else 0 end,3),
   last_match=new.match_id,updated_at=clock_timestamp() where coach_user=coach;
 end loop;
 return null;
end$$;
create trigger endzone_reputation_after_receipt after insert on endzone_private.endzone_registered_match_receipts
 for each row execute function endzone_private.endzone_reputation_after_receipt();
-- Coach's own read.
create function endzone_private.endzone_my_reputation() returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare u uuid:=auth.uid();rep endzone_private.endzone_coach_reputation%rowtype;
begin
 if u is null or coalesce(auth.jwt()->>'is_anonymous','false')='true' or not exists(select 1 from public.endzone_franchises where user_id=u) then raise exception 'COACH_REQUIRED';end if;
 select * into rep from endzone_private.endzone_coach_reputation where coach_user=u;
 return jsonb_build_object('style',endzone_private.endzone_coach_style(u),'matches',coalesce(rep.matches,0),'support',coalesce(rep.support,0),'strict',coalesce(rep.strictness,0),
  'friction',coalesce(rep.friction,0),'winning',coalesce(rep.winning,0),'askPct',endzone_private.endzone_reputation_ask_pct(u));
end$$;
create function public.endzone_coach_reputation() returns jsonb language sql stable security invoker set search_path='' as $$select endzone_private.endzone_my_reputation()$$;
-- Athletes choosing a team see each coach's reputation style.
create or replace function endzone_private.recruitment_teams(p_after uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=endzone_private.recruitment_account();result jsonb;
begin
 if not exists(select 1 from public.endzone_accounts where user_id=u and career='athlete') then raise exception 'ATHLETE_REQUIRED';end if;
 select coalesce(jsonb_agg(to_jsonb(t) order by t."teamId"),'[]') into result from (
 select f.recruitment_id as "teamId",f.name,c.level,greatest(0,f.salary_cap_cents-coalesce((select sum(p.salary_cents) from public.endzone_roster_players p where p.user_id=f.user_id),0)) as "capRoomCents",
  endzone_private.endzone_coach_style(f.user_id) as reputation
 from public.endzone_franchises f join public.endzone_coaches c on c.user_id=f.user_id where p_after is null or f.recruitment_id>p_after order by f.recruitment_id limit 50
 ) t;return result;
end$$;
revoke all on function endzone_private.endzone_reputation_style(endzone_private.endzone_coach_reputation),endzone_private.endzone_coach_style(uuid),endzone_private.endzone_reputation_ask_pct(uuid),
 endzone_private.endzone_reputation_after_receipt(),endzone_private.endzone_my_reputation(),public.endzone_coach_reputation() from public,anon,authenticated;
grant execute on function endzone_private.endzone_my_reputation(),public.endzone_coach_reputation() to authenticated;
do $$begin if exists(select 1 from pg_roles where rolname='service_role') then
 execute 'revoke all on endzone_private.endzone_coach_reputation from service_role';
end if;end$$;
commit;
