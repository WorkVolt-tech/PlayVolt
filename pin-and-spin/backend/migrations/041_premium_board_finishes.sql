-- Extend the existing board and color allowlists with three trophy reward pairs.
create or replace function public.pin_and_spin_valid_cosmetics(p_value jsonb, p_user uuid)
returns jsonb language plpgsql security invoker set search_path = '' as $$
declare v jsonb := coalesce(p_value,'{}'::jsonb); k text; value text; requirement text; result jsonb := '{}'::jsonb;
begin
  if jsonb_typeof(v) <> 'object' then raise exception 'Choose a valid style'; end if;
  for k, value in select key, val from jsonb_each_text(jsonb_build_object(
    'avatar',coalesce(v->>'avatar','initial'), 'board',coalesce(v->>'board','nebula'),
    'piece',coalesce(v->>'piece','round'), 'pin',coalesce(v->>'pin','round'),
    'accent',coalesce(v->>'accent','violet'))) as c(key,val)
  loop
    requirement := null;
    if k='avatar' then
      if value not in ('initial','bunny','bear','fox','wolf','cat','robot','champion','royal','carrot','crystal','onyx-knight','nitro-pilot','circuit-falcon','dragon') then raise exception 'Unknown avatar'; end if;
      requirement := case value when 'fox' then 'first_win' when 'wolf' then 'first_try' when 'cat' then 'hard_win' when 'robot' then 'world_2'
        when 'champion' then 'wins_10' when 'royal' then 'wins_50'
        when 'carrot' then 'world_1' when 'crystal' then 'world_4' when 'dragon' then 'world_5' when 'onyx-knight' then 'duel_five' when 'nitro-pilot' then 'rally_five' when 'circuit-falcon' then 'relay_five' end;
    elsif k='board' then
      if value not in ('nebula','arcade','waves','gold','prism','obsidian-arena','overdrive','night-circuit','crystal','magma-core','aurora-alloy','jade-vault') then raise exception 'Unknown board style'; end if;
      requirement := case value when 'arcade' then 'first_win' when 'waves' then 'world_2'
        when 'gold' then 'wins_10' when 'prism' then 'all_modes' when 'crystal' then 'world_4' when 'obsidian-arena' then 'duel_first' when 'overdrive' then 'rally_first' when 'night-circuit' then 'relay_first'
        when 'magma-core' then 'duel_five' when 'aurora-alloy' then 'rally_five' when 'jade-vault' then 'relay_five' end;
    elsif k='piece' then
      if value not in ('round','square','star','gem','hex','shield','turbo-arrow','wing','crown') then raise exception 'Unknown piece shape'; end if;
      requirement := case value when 'square' then 'first_win' when 'star' then 'world_1'
        when 'gem' then 'world_3' when 'hex' then 'hard_win' when 'crown' then 'wins_50' when 'shield' then 'duel_five' when 'turbo-arrow' then 'rally_five' when 'wing' then 'relay_five' end;
    elsif k='pin' then
      if value not in ('round','square','crosshair','bolt','chevron','star') then raise exception 'Unknown result pin shape'; end if;
      requirement := case value when 'square' then 'world_2' when 'star' then 'perfectionist' when 'crosshair' then 'duel_first' when 'bolt' then 'rally_first' when 'chevron' then 'relay_first' end;
    else
      if value not in ('violet','teal','amber','rose','blue','lime','coral','ice','gold','orchid','laser-crimson','chrome-pearl','plasma-mint') then raise exception 'Unknown board color'; end if;
      requirement := case value when 'teal' then 'first_win' when 'amber' then 'world_1'
        when 'rose' then 'daily_first' when 'blue' then 'hard_win' when 'lime' then 'world_2'
        when 'coral' then 'big_room' when 'ice' then 'world_3' when 'gold' then 'wins_10'
        when 'orchid' then 'world_4' when 'laser-crimson' then 'duel_five'
        when 'chrome-pearl' then 'rally_five' when 'plasma-mint' then 'relay_five' end;
    end if;
    if requirement is not null and (p_user is null or not exists(
      select 1 from public.pin_and_spin_achievements where user_id=p_user and code=requirement)) then
      raise exception 'Unlock this style by earning its trophy first';
    end if;
    result := jsonb_set(result,array[k],to_jsonb(value));
  end loop;
  return result;
end;
$$;


revoke all on function public.pin_and_spin_valid_cosmetics(jsonb,uuid) from public,anon,authenticated;
grant execute on function public.pin_and_spin_valid_cosmetics(jsonb,uuid) to service_role;
