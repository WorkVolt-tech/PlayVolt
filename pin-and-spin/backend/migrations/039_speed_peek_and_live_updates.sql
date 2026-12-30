-- Pin & Spin migration 039: two Speed Points fixes.
-- 1. Admin view: the Edge Function passes only code, id, puzzle and stage to
--    pin_and_spin_admin_peek, so the code number Speed Points sent as `round` never arrived and
--    the admin view stayed empty. The Speed Points branch now also reads it from `stage`.
-- 2. Instant updates: the content-free "changed" signal (migration 004) was not sent for the Speed
--    Points tables, so other phones and the TV only saw a reveal on their slower backup refresh.
--    Signal on new codes, reveals (speed_rounds) and locked-in guesses (speed_guesses).
-- Safe to run more than once.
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
      -- The Edge Function passes code, puzzle and stage only: Speed Points sends its code number as stage.
      if (p_data->>'puzzle')::integer is distinct from r.puzzle
         or coalesce(p_data->>'round', p_data->>'stage')::integer is distinct from r.round then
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

drop trigger if exists pin_and_spin_speed_rounds_signal on public.pin_and_spin_speed_rounds;
create trigger pin_and_spin_speed_rounds_signal after insert or update on public.pin_and_spin_speed_rounds
  for each row execute function public.pin_and_spin_notify();
drop trigger if exists pin_and_spin_speed_guesses_signal on public.pin_and_spin_speed_guesses;
create trigger pin_and_spin_speed_guesses_signal after insert on public.pin_and_spin_speed_guesses
  for each row execute function public.pin_and_spin_notify();

revoke all on function public.pin_and_spin_admin_peek(uuid, jsonb) from public, anon, authenticated;
grant execute on function public.pin_and_spin_admin_peek(uuid, jsonb) to service_role;
