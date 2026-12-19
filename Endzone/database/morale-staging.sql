-- Persistent athlete morale (Step 44). After facilities-staging. One 0–100 value per human
-- athlete (by account + athlete slot) and per AI person (by AI identity ID, slot 0; Step 45:
-- follows the AI across teams, and a replacement in the same roster slot starts at 70),
-- baseline 70. Moved once per settled career match by a trigger on the immutable per-player
-- match receipt, using only trusted data (team, plays, final score): win +4, loss −3, tie 0,
-- ≥5 plays +1, no snaps −1, then drift 1 toward 70; medical no-contests only drift. Mirrors
-- shared/morale.ts nextMorale. Frozen into new match snapshots (snapshot.morale by lineup
-- player ID) and used as starting match morale (with the lifestyle effect); in matches morale
-- adjusts composure by −3…+3. Owners read their own athletes' morale; no client writes.
begin;
create table endzone_private.endzone_morale(
 player_kind text not null check(player_kind in('athlete','ai')),
 user_id uuid not null,
 slot int not null check(slot between 0 and 53), -- AI rows: user_id = AI identity, slot 0
 morale int not null default 70 check(morale between 0 and 100),
 matches int not null default 0 check(matches>=0),
 last_match uuid,
 updated_at timestamptz not null default clock_timestamp(),
 primary key(player_kind,user_id,slot)
);
alter table endzone_private.endzone_morale enable row level security;
revoke all on endzone_private.endzone_morale from public,anon,authenticated;

-- p_culture: the coach's Culture Architect rank (Step 48), softens a loss by 1 per rank.
create function endzone_private.endzone_next_morale(p_prior int,p_result text,p_plays int,p_culture int default 0) returns int
language sql immutable set search_path='' as $$
 select greatest(0,least(100,m+case when m>70 then -1 when m<70 then 1 else 0 end)) from
 (select p_prior+case p_result when 'win' then 4 when 'loss' then -3+greatest(0,least(3,p_culture)) else 0 end
  +case when p_result='none' then 0 when p_plays>=5 then 1 when p_plays=0 then -1 else 0 end m) x
$$;
-- A team's coach skill rank as frozen in the match snapshot (Step 48), 0–3.
create function endzone_private.endzone_match_coach_rank(p_match uuid,p_team text,p_skill text) returns int
language sql stable security definer set search_path='' as $$
 select greatest(0,least(3,coalesce((select case when jsonb_typeof(snapshot->'leadership'->p_team->'skills'->p_skill)='number' then (snapshot->'leadership'->p_team->'skills'->>p_skill)::int end
  from endzone_private.endzone_match_rosters where match_id=p_match),0)))
$$;
-- Morale key: athletes by (account, slot); AI by the identity currently in (coach, roster slot).
create function endzone_private.endzone_morale_key(p_kind text,p_user uuid,p_slot int,out k_user uuid,out k_slot int)
language sql stable security definer set search_path='' as $$
 select case when p_kind='athlete' then p_user else (select identity_id from endzone_private.endzone_ai_sponsor_profiles where coach_user=p_user and roster_slot=p_slot) end,
  case when p_kind='athlete' then p_slot else 0 end
$$;
create function endzone_private.endzone_player_morale(p_kind text,p_user uuid,p_slot int) returns int
language sql stable security definer set search_path='' as $$
 select coalesce((select m.morale from endzone_private.endzone_morale m,endzone_private.endzone_morale_key(p_kind,p_user,p_slot) k
  where m.player_kind=p_kind and m.user_id=k.k_user and m.slot=k.k_slot),70)
$$;
-- Personality hook (Step 46): stub here, real profiles in personality-staging.sql.
create function endzone_private.endzone_snapshot_personality(j jsonb) returns jsonb
language sql stable security definer set search_path='' as $$select j$$;
-- Team chemistry hook (Step 50): stub here, real values in team-chemistry-staging.sql.
create function endzone_private.endzone_snapshot_chemistry(j jsonb) returns jsonb
language sql stable security definer set search_path='' as $$select j$$;
create or replace function endzone_private.endzone_snapshot_morale(j jsonb) returns jsonb
language sql stable security definer set search_path='' as $$
 select endzone_private.endzone_snapshot_chemistry(endzone_private.endzone_snapshot_personality(j||jsonb_build_object('morale',coalesce((select jsonb_object_agg(x->>'id',
  case when x->>'contractId' is not null then endzone_private.endzone_player_morale('athlete',(x->>'athleteUser')::uuid,(x->>'athleteSlot')::int)
   else endzone_private.endzone_player_morale('ai',(x->>'rosterUser')::uuid,(x->>'slot')::int) end)
  from jsonb_array_elements(coalesce(j->'home','[]')||coalesce(j->'away','[]')) x),'{}'::jsonb))))
$$;
create function endzone_private.endzone_morale_after_receipt() returns trigger
language plpgsql security definer set search_path='' as $$
declare fm jsonb;mine int;theirs int;result text;prior int;ku uuid;ks int;
begin
 select k_user,k_slot into ku,ks from endzone_private.endzone_morale_key(new.player_kind,new.user_id,new.slot);
 if ku is null then return null;end if; -- AI slot without an identity record: nothing to track
 select final_match into fm from endzone_private.endzone_registered_match_receipts where match_id=new.match_id;
 if coalesce((fm->>'medicalNoContest')::boolean,false) then result:='none';
 else
  mine:=(fm->'score'->>new.team)::int;theirs:=(fm->'score'->>case new.team when 'home' then 'away' else 'home' end)::int;
  result:=case when mine>theirs then 'win' when mine<theirs then 'loss' else 'tie' end;
 end if;
 insert into endzone_private.endzone_morale(player_kind,user_id,slot) values(new.player_kind,ku,ks) on conflict do nothing;
 select morale into prior from endzone_private.endzone_morale where player_kind=new.player_kind and user_id=ku and slot=ks for update;
 update endzone_private.endzone_morale set morale=endzone_private.endzone_next_morale(prior,result,new.plays,endzone_private.endzone_match_coach_rank(new.match_id,new.team,'Culture Architect')),matches=matches+1,last_match=new.match_id,updated_at=clock_timestamp()
  where player_kind=new.player_kind and user_id=ku and slot=ks;
 return null;
end$$;
create trigger endzone_morale_after_receipt after insert on endzone_private.endzone_match_player_receipts for each row execute function endzone_private.endzone_morale_after_receipt();

-- Owner read: one of the caller's own athletes.
create function endzone_private.endzone_athlete_morale(p_slot int) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare u uuid:=auth.uid();m endzone_private.endzone_morale%rowtype;
begin
 if u is null or coalesce(auth.jwt()->>'is_anonymous','false')='true' then raise exception 'ACCOUNT_REQUIRED';end if;
 if p_slot is null or not exists(select 1 from public.endzone_athletes where user_id=u and slot=p_slot) then raise exception 'ATHLETE_REQUIRED';end if;
 select * into m from endzone_private.endzone_morale where player_kind='athlete' and user_id=u and slot=p_slot;
 return jsonb_build_object('morale',coalesce(m.morale,70),'matches',coalesce(m.matches,0));
end$$;
create function public.endzone_athlete_morale(p_slot int) returns jsonb language sql stable security invoker set search_path='' as $$select endzone_private.endzone_athlete_morale(p_slot)$$;
-- Coach read (Step 45): every roster slot with its current player's morale (contracted human
-- athlete or the AI identity in the slot). Names and positions only; no account IDs.
create function endzone_private.endzone_squad_morale() returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare u uuid:=auth.uid();
begin
 if u is null or coalesce(auth.jwt()->>'is_anonymous','false')='true' or not exists(select 1 from public.endzone_franchises where user_id=u) then raise exception 'COACH_REQUIRED';end if;
 return coalesce((select jsonb_agg(jsonb_build_object('slot',p.slot,'name',coalesce(a.name,p.name),'position',p.position,'depth',p.depth,'human',c.contract_id is not null,
   'morale',case when c.contract_id is not null then endzone_private.endzone_player_morale('athlete',c.athlete_user,c.athlete_slot) else endzone_private.endzone_player_morale('ai',u,p.slot) end) order by p.slot)
  from public.endzone_roster_players p
  left join endzone_private.endzone_contracts c on c.coach_user=u and c.roster_slot=p.slot and c.closed_at is null
  left join public.endzone_athletes a on a.user_id=c.athlete_user and a.slot=c.athlete_slot
  where p.user_id=u),'[]'::jsonb);
end$$;
create function public.endzone_squad_morale() returns jsonb language sql stable security invoker set search_path='' as $$select endzone_private.endzone_squad_morale()$$;
revoke all on function endzone_private.endzone_next_morale(int,text,int,int),endzone_private.endzone_match_coach_rank(uuid,text,text),endzone_private.endzone_morale_key(text,uuid,int),endzone_private.endzone_player_morale(text,uuid,int),endzone_private.endzone_squad_morale(),public.endzone_squad_morale(),endzone_private.endzone_snapshot_morale(jsonb),endzone_private.endzone_snapshot_personality(jsonb),endzone_private.endzone_snapshot_chemistry(jsonb),
 endzone_private.endzone_morale_after_receipt(),endzone_private.endzone_athlete_morale(int),public.endzone_athlete_morale(int) from public,anon,authenticated;
grant execute on function endzone_private.endzone_athlete_morale(int),public.endzone_athlete_morale(int),endzone_private.endzone_squad_morale(),public.endzone_squad_morale() to authenticated;
do $$begin if exists(select 1 from pg_roles where rolname='service_role') then
 execute 'revoke all on endzone_private.endzone_morale from service_role';
end if;end$$;
commit;
