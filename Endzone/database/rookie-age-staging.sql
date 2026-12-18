-- Stage after physical-training. Create exactly once, with a player-selected
-- debut age. Existing accounts and clients keep their historical/default age.
begin;
-- A small version/availability probe, including before a career is created.
create function public.endzone_rookie_age_options() returns jsonb
language sql stable security invoker set search_path='' as $$
 select case when auth.uid() is not null and coalesce(auth.jwt()->>'is_anonymous','false')='false'
 then jsonb_build_object('minAge',19,'maxAge',23,'defaultAge',22) else null end
$$;
revoke all on function public.endzone_rookie_age_options() from public,anon,authenticated;
grant execute on function public.endzone_rookie_age_options() to authenticated;
create function endzone_private.create_rookie_athlete(p_name text,p_position text,p_slot int,p_age int,p_height int,p_weight int,p_jersey int,p_body text,p_hair text,p_skin text,p_style text) returns void
language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid();
begin
 if u is null or coalesce(auth.jwt()->>'is_anonymous','false')='true' then raise exception 'ACCOUNT_REQUIRED';end if;
 if p_age is null or p_age not between 19 and 23 then raise exception 'INVALID_ROOKIE_AGE';end if;
 -- Reuse existing full customization validation and transactional INSERT.
 -- Duplicate slot or role mismatch aborts before the age assignment. This is
 -- deliberately not a separate age-update RPC; the birth year stays server-set.
 perform endzone_private.create_custom_athlete(p_name,p_position,p_slot,p_height,p_weight,p_jersey,p_body,p_hair,p_skin,p_style);
 update public.endzone_athletes set debut_age=p_age where user_id=u and slot=p_slot;
end$$;
create function public.endzone_create_rookie_athlete(p_name text,p_position text,p_slot int,p_age int,p_height int,p_weight int,p_jersey int,p_body text,p_hair text,p_skin text,p_style text) returns void
language sql security invoker set search_path='' as $$
 select endzone_private.create_rookie_athlete(p_name,p_position,p_slot,p_age,p_height,p_weight,p_jersey,p_body,p_hair,p_skin,p_style)
$$;
revoke all on function endzone_private.create_rookie_athlete(text,text,int,int,int,int,int,text,text,text,text),public.endzone_create_rookie_athlete(text,text,int,int,int,int,int,text,text,text,text) from public,anon,authenticated;
grant execute on function endzone_private.create_rookie_athlete(text,text,int,int,int,int,int,text,text,text,text),public.endzone_create_rookie_athlete(text,text,int,int,int,int,int,text,text,text,text) to authenticated;
commit;
