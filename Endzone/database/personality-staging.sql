-- Slow-changing personality (Step 46). After morale-staging. Staged only; not applied to the shared DB.
-- Ten 0–100 traits, higher is better (temperament = emotional control). AI people get a fixed
-- profile derived from their identity ID (40–100, triangular, mean 70): the same AI keeps the
-- same personality across teams, and a replacement in a slot gets its own. Human athletes start
-- neutral at 70 on every trait (equal start; learned behaviour bonuses still apply on top).
-- No table: profiles are a pure function of identity, so nothing can be edited or farmed.
begin;
create function endzone_private.endzone_personality_value(p_seed text,p_trait text) returns int
language sql immutable set search_path='' as $$
 select 40+get_byte(h,0)%31+get_byte(h,1)%31 from (select decode(md5(p_seed||':'||p_trait),'hex') h) x
$$;
create function endzone_private.endzone_personality_traits() returns text[]
language sql immutable set search_path='' as $$
 select array['discipline','composure','temperament','professionalism','focus','respect','ambition','loyalty','leadership','adaptability']
$$;
create function endzone_private.endzone_player_personality(p_kind text,p_user uuid,p_slot int) returns jsonb
language sql stable security definer set search_path='' as $$
 select (select jsonb_object_agg(t,case when ident is null then 70 else endzone_private.endzone_personality_value(ident::text,t) end)
  from unnest(endzone_private.endzone_personality_traits()) t)
 from (select case when p_kind='ai' then (select identity_id from endzone_private.endzone_ai_sponsor_profiles where coach_user=p_user and roster_slot=p_slot) end ident) k
$$;
-- Match snapshot: only the three traits the match engine reads.
create or replace function endzone_private.endzone_snapshot_personality(j jsonb) returns jsonb
language sql stable security definer set search_path='' as $$
 select j||jsonb_build_object('personality',coalesce((select jsonb_object_agg(x->>'id',jsonb_build_object('discipline',(pp->>'discipline')::int,'composure',(pp->>'composure')::int,'temperament',(pp->>'temperament')::int,'ambition',(pp->>'ambition')::int,'respect',(pp->>'respect')::int))
  from jsonb_array_elements(coalesce(j->'home','[]')||coalesce(j->'away','[]')) x,
   lateral (select case when x->>'contractId' is not null then endzone_private.endzone_player_personality('athlete',(x->>'athleteUser')::uuid,(x->>'athleteSlot')::int)
    else endzone_private.endzone_player_personality('ai',(x->>'rosterUser')::uuid,(x->>'slot')::int) end pp) q),'{}'::jsonb))
$$;
-- Coach read: every roster slot with its current player's full profile. No account IDs.
create function endzone_private.endzone_squad_personality() returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare u uuid:=auth.uid();
begin
 if u is null or coalesce(auth.jwt()->>'is_anonymous','false')='true' or not exists(select 1 from public.endzone_franchises where user_id=u) then raise exception 'COACH_REQUIRED';end if;
 return coalesce((select jsonb_agg(jsonb_build_object('slot',p.slot,'name',coalesce(a.name,p.name),'position',p.position,'human',c.contract_id is not null,
   'personality',case when c.contract_id is not null then endzone_private.endzone_player_personality('athlete',c.athlete_user,c.athlete_slot) else endzone_private.endzone_player_personality('ai',u,p.slot) end) order by p.slot)
  from public.endzone_roster_players p
  left join endzone_private.endzone_contracts c on c.coach_user=u and c.roster_slot=p.slot and c.closed_at is null
  left join public.endzone_athletes a on a.user_id=c.athlete_user and a.slot=c.athlete_slot
  where p.user_id=u),'[]'::jsonb);
end$$;
create function public.endzone_squad_personality() returns jsonb language sql stable security invoker set search_path='' as $$select endzone_private.endzone_squad_personality()$$;
revoke all on function endzone_private.endzone_personality_value(text,text),endzone_private.endzone_personality_traits(),endzone_private.endzone_player_personality(text,uuid,int),
 endzone_private.endzone_snapshot_personality(jsonb),endzone_private.endzone_squad_personality(),public.endzone_squad_personality() from public,anon,authenticated;
grant execute on function endzone_private.endzone_squad_personality(),public.endzone_squad_personality() to authenticated;
commit;
