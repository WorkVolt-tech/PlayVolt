-- Team chemistry (Step 50). After coach-reputation-staging. Staged only; not applied to the shared DB.
-- Once per team per settled (non-no-contest) match, from the trusted payload: the core is the
-- players with ≥5 plays (keyed like morale: athlete account+slot, AI identity). Target =
-- 30 + 50 × share of the core that also played last match + min(3, natural leaders
-- [leadership ≥85]) − min(4, earned Hotheads/Troublemakers/Selfish players); chemistry moves a quarter of
-- the way there, ±1 for a win/loss. The first recorded match only applies the result.
-- Frozen into the next match snapshot as a −2…+3 team execution bonus. Mirrors shared/chemistry.ts.
begin;
create table endzone_private.endzone_team_chemistry(
 coach_user uuid primary key references public.endzone_franchises(user_id) on delete cascade,
 chemistry int not null default 50 check(chemistry between 0 and 100),
 matches int not null default 0 check(matches>=0),
 last_core text[] not null default '{}',
 last_match uuid,updated_at timestamptz not null default clock_timestamp()
);
alter table endzone_private.endzone_team_chemistry enable row level security;
revoke all on endzone_private.endzone_team_chemistry from public,anon,authenticated;
create function endzone_private.endzone_next_chemistry(p_prev int,p_core int,p_shared int,p_history boolean,p_leaders int,p_disruptors int,p_result text) returns int
language sql immutable set search_path='' as $$
 select greatest(0,least(100,round(
  case when p_history then p_prev*0.75+greatest(0,least(100,30+50*(case when p_core>0 then p_shared::numeric/p_core else 0 end)+least(3,p_leaders)-least(4,p_disruptors)))*0.25 else p_prev end
  +case p_result when 'win' then 1 when 'loss' then -1 else 0 end)))::int
$$;
create function endzone_private.endzone_chemistry_bonus(p_chem int) returns int
language sql immutable set search_path='' as $$select greatest(-2,least(3,floor((p_chem-50)/12.0+0.5)::int))$$;
create function endzone_private.endzone_chemistry_after_receipt() returns trigger
language plpgsql security definer set search_path='' as $$
declare r endzone_private.endzone_match_rosters%rowtype;side text;coach uuid;core text[];leaders int;disruptors int;mine int;theirs int;result text;
 c endzone_private.endzone_team_chemistry%rowtype;shared int;
begin
 if coalesce((new.final_match->>'medicalNoContest')::boolean,false) then return null;end if;
 select * into r from endzone_private.endzone_match_rosters where match_id=new.match_id;
 if not found then return null;end if;
 for side in select unnest(array['home','away']) loop
  coach:=case side when 'home' then r.home_user else r.away_user end;
  select coalesce(array_agg(q.k order by q.k) filter(where q.k is not null),'{}'),
   count(*) filter(where q.k is not null and (q.pp->>'leadership')::int>=85),
   count(*) filter(where q.k is not null and q.tr&&array['Hothead','Troublemaker','Selfish'])
  into core,leaders,disruptors from (
   select case when kk.k_user is null then null else id.kind||':'||kk.k_user||':'||kk.k_slot end k,
    endzone_private.endzone_player_personality(id.kind,id.u,id.s) pp,endzone_private.endzone_player_traits(id.kind,id.u,id.s) tr
   from jsonb_array_elements(r.snapshot->side) x
   join jsonb_array_elements(new.player_results) p on p->>'id'=x->>'id' and coalesce((p->>'plays')~'^[0-9]{1,6}$',false) and (p->>'plays')::int>=5,
   lateral (select case when x->>'contractId' is not null then 'athlete' else 'ai' end kind,
    coalesce((x->>'athleteUser')::uuid,(x->>'rosterUser')::uuid) u,coalesce((x->>'athleteSlot')::int,(x->>'slot')::int) s) id,
   lateral endzone_private.endzone_morale_key(id.kind,id.u,id.s) kk
  ) q;
  mine:=(new.final_match->'score'->>side)::int;theirs:=(new.final_match->'score'->>case side when 'home' then 'away' else 'home' end)::int;
  result:=case when mine>theirs then 'win' when mine<theirs then 'loss' else 'tie' end;
  insert into endzone_private.endzone_team_chemistry(coach_user) values(coach) on conflict do nothing;
  select * into c from endzone_private.endzone_team_chemistry where coach_user=coach for update;
  select count(*) into shared from unnest(core) k where k=any(c.last_core);
  update endzone_private.endzone_team_chemistry set chemistry=endzone_private.endzone_next_chemistry(c.chemistry,cardinality(core),shared,cardinality(c.last_core)>0,leaders,disruptors,result),
   matches=c.matches+1,last_core=core,last_match=new.match_id,updated_at=clock_timestamp() where coach_user=coach;
 end loop;
 return null;
end$$;
create trigger endzone_chemistry_after_receipt after insert on endzone_private.endzone_registered_match_receipts
 for each row execute function endzone_private.endzone_chemistry_after_receipt();
create or replace function endzone_private.endzone_snapshot_chemistry(j jsonb) returns jsonb
language sql stable security definer set search_path='' as $$
 select j||jsonb_build_object('chemistry',jsonb_build_object(
  'home',coalesce((select chemistry from endzone_private.endzone_team_chemistry where coach_user=(j->>'homeUser')::uuid),50),
  'away',coalesce((select chemistry from endzone_private.endzone_team_chemistry where coach_user=(j->>'awayUser')::uuid),50)))
$$;
create function endzone_private.endzone_my_chemistry() returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare u uuid:=auth.uid();c endzone_private.endzone_team_chemistry%rowtype;
begin
 if u is null or coalesce(auth.jwt()->>'is_anonymous','false')='true' or not exists(select 1 from public.endzone_franchises where user_id=u) then raise exception 'COACH_REQUIRED';end if;
 select * into c from endzone_private.endzone_team_chemistry where coach_user=u;
 return jsonb_build_object('chemistry',coalesce(c.chemistry,50),'matches',coalesce(c.matches,0),'coreSize',coalesce(cardinality(c.last_core),0),'bonus',endzone_private.endzone_chemistry_bonus(coalesce(c.chemistry,50)));
end$$;
create function public.endzone_team_chemistry() returns jsonb language sql stable security invoker set search_path='' as $$select endzone_private.endzone_my_chemistry()$$;
revoke all on function endzone_private.endzone_next_chemistry(int,int,int,boolean,int,int,text),endzone_private.endzone_chemistry_bonus(int),endzone_private.endzone_chemistry_after_receipt(),
 endzone_private.endzone_snapshot_chemistry(jsonb),endzone_private.endzone_my_chemistry(),public.endzone_team_chemistry() from public,anon,authenticated;
grant execute on function endzone_private.endzone_my_chemistry(),public.endzone_team_chemistry() to authenticated;
do $$begin if exists(select 1 from pg_roles where rolname='service_role') then
 execute 'revoke all on endzone_private.endzone_team_chemistry from service_role';
end if;end$$;
commit;
