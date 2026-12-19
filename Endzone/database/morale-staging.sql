-- Persistent athlete morale (Step 44). After facilities-staging. One 0–100 value per human
-- athlete (by account + athlete slot) and per AI roster slot (by coach + roster slot),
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
 slot int not null check(slot between 1 and 53),
 morale int not null default 70 check(morale between 0 and 100),
 matches int not null default 0 check(matches>=0),
 last_match uuid,
 updated_at timestamptz not null default clock_timestamp(),
 primary key(player_kind,user_id,slot)
);
alter table endzone_private.endzone_morale enable row level security;
revoke all on endzone_private.endzone_morale from public,anon,authenticated;

create function endzone_private.endzone_next_morale(p_prior int,p_result text,p_plays int) returns int
language sql immutable set search_path='' as $$
 select greatest(0,least(100,m+case when m>70 then -1 when m<70 then 1 else 0 end)) from
 (select p_prior+case p_result when 'win' then 4 when 'loss' then -3 else 0 end
  +case when p_result='none' then 0 when p_plays>=5 then 1 when p_plays=0 then -1 else 0 end m) x
$$;
create function endzone_private.endzone_player_morale(p_kind text,p_user uuid,p_slot int) returns int
language sql stable security definer set search_path='' as $$
 select coalesce((select morale from endzone_private.endzone_morale where player_kind=p_kind and user_id=p_user and slot=p_slot),70)
$$;
create or replace function endzone_private.endzone_snapshot_morale(j jsonb) returns jsonb
language sql stable security definer set search_path='' as $$
 select j||jsonb_build_object('morale',coalesce((select jsonb_object_agg(x->>'id',
  case when x->>'contractId' is not null then endzone_private.endzone_player_morale('athlete',(x->>'athleteUser')::uuid,(x->>'athleteSlot')::int)
   else endzone_private.endzone_player_morale('ai',(x->>'rosterUser')::uuid,(x->>'slot')::int) end)
  from jsonb_array_elements(coalesce(j->'home','[]')||coalesce(j->'away','[]')) x),'{}'::jsonb))
$$;
create function endzone_private.endzone_morale_after_receipt() returns trigger
language plpgsql security definer set search_path='' as $$
declare fm jsonb;mine int;theirs int;result text;prior int;
begin
 select final_match into fm from endzone_private.endzone_registered_match_receipts where match_id=new.match_id;
 if coalesce((fm->>'medicalNoContest')::boolean,false) then result:='none';
 else
  mine:=(fm->'score'->>new.team)::int;theirs:=(fm->'score'->>case new.team when 'home' then 'away' else 'home' end)::int;
  result:=case when mine>theirs then 'win' when mine<theirs then 'loss' else 'tie' end;
 end if;
 insert into endzone_private.endzone_morale(player_kind,user_id,slot) values(new.player_kind,new.user_id,new.slot) on conflict do nothing;
 select morale into prior from endzone_private.endzone_morale where player_kind=new.player_kind and user_id=new.user_id and slot=new.slot for update;
 update endzone_private.endzone_morale set morale=endzone_private.endzone_next_morale(prior,result,new.plays),matches=matches+1,last_match=new.match_id,updated_at=clock_timestamp()
  where player_kind=new.player_kind and user_id=new.user_id and slot=new.slot;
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
revoke all on function endzone_private.endzone_next_morale(int,text,int),endzone_private.endzone_player_morale(text,uuid,int),endzone_private.endzone_snapshot_morale(jsonb),
 endzone_private.endzone_morale_after_receipt(),endzone_private.endzone_athlete_morale(int),public.endzone_athlete_morale(int) from public,anon,authenticated;
grant execute on function endzone_private.endzone_athlete_morale(int),public.endzone_athlete_morale(int) to authenticated;
do $$begin if exists(select 1 from pg_roles where rolname='service_role') then
 execute 'revoke all on endzone_private.endzone_morale from service_role';
end if;end$$;
commit;
