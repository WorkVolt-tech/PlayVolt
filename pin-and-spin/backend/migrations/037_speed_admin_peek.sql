-- Pin & Spin migration 037: the admin view (🔑, admins list only) works in Speed Points.
-- Speed Points keeps each round's code in pin_and_spin_speed_rounds (the room's secret is empty),
-- so pin_and_spin_admin_peek now returns the current round's code while that round is being
-- played (and only for the round the admin's phone asks about). This is migration 030's
-- function plus the Speed Points branch; nothing else changes. Safe to run more than once.
CREATE OR REPLACE FUNCTION public.pin_and_spin_admin_peek(p_account uuid, p_data jsonb DEFAULT '{}'::jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare r public.pin_and_spin_rooms; g public.pin_and_spin_solo_games; relay_code integer[]; relay_stage integer;
begin
  if p_account is null or not exists (select 1 from public.admins a where a.user_id = p_account) then
    raise exception 'Not available';
  end if;
  -- A multiplayer room (by code), while it is being played.
  if coalesce(p_data->>'code', '') <> '' then
    select * into r from public.pin_and_spin_rooms where code = upper(btrim(p_data->>'code'));
    if not found or r.status <> 'playing' then return jsonb_build_object('secret', null); end if;
    if r.mode='relay' then
      if (p_data->>'puzzle')::integer is distinct from r.puzzle then return jsonb_build_object('secret',null); end if;
      select case when m.team=1 then coalesce(c.relay_secret,c.secret) else c.secret end, run.stage
        into relay_code,relay_stage
      from public.pin_and_spin_relay_members m
      join public.pin_and_spin_players p on p.id=m.player_id and p.active and not p.kicked
      join public.pin_and_spin_rally_runs run on run.room_id=m.room_id and run.puzzle=m.puzzle and run.player_id=m.anchor
      join public.pin_and_spin_rally_codes c on c.room_id=run.room_id and c.puzzle=run.puzzle and c.stage=run.stage
      where m.room_id=r.id and m.puzzle=r.puzzle and p.user_id=p_account and run.state='racing'
        and run.deadline>clock_timestamp() and run.stage=(p_data->>'stage')::integer;
      if not found then return jsonb_build_object('secret',null); end if;
      return jsonb_build_object('secret',relay_code,'puzzle',r.puzzle,'stage',relay_stage);
    end if;
    if r.mode='speed' then
      if (p_data->>'puzzle')::integer is distinct from r.puzzle or (p_data->>'round')::integer is distinct from r.round then
        return jsonb_build_object('secret',null);
      end if;
      select x.secret into relay_code from public.pin_and_spin_speed_rounds x
        where x.room_id=r.id and x.puzzle=r.puzzle and x.round=r.round and x.ended_at is null and x.deadline>clock_timestamp();
      if not found then return jsonb_build_object('secret',null); end if;
      return jsonb_build_object('secret',to_jsonb(relay_code),'puzzle',r.puzzle,'round',r.round);
    end if;
    if r.secret is null then return jsonb_build_object('secret', null); end if;
    return jsonb_build_object('secret', to_jsonb(r.secret), 'puzzle', r.puzzle);
  end if;
  -- One of the admin's own solo / daily / story games (by id).
  select * into g from public.pin_and_spin_solo_games where id = nullif(p_data->>'id', '')::uuid and user_id = p_account;
  if not found or g.status <> 'playing' then return jsonb_build_object('secret', null); end if;
  return jsonb_build_object('secret', to_jsonb(g.secret));
end;
$function$
;

revoke all on function public.pin_and_spin_admin_peek(uuid, jsonb) from public, anon, authenticated;
grant execute on function public.pin_and_spin_admin_peek(uuid, jsonb) to service_role;
