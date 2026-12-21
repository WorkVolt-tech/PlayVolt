alter table public.pin_and_spin_players
  add column voice_muted boolean not null default false;

create function public.pin_and_spin_voice_seat(
  p_code text, p_player uuid, p_puzzle integer, p_roster text,
  p_target uuid default null, p_muted boolean default null
)
returns table (room_id uuid, puzzle integer, player_name text, voice_muted boolean)
language plpgsql
set search_path = ''
as $$
declare
  room public.pin_and_spin_rooms%rowtype;
  player public.pin_and_spin_players%rowtype;
  roster text;
begin
  select * into room from public.pin_and_spin_rooms r
    where r.code = p_code and r.status <> 'closed' and r.expires_at > now()
    for update;
  if not found or room.puzzle <> p_puzzle then return; end if;

  select string_agg(p.id::text, ',' order by p.id) into roster
    from public.pin_and_spin_players p where p.room_id = room.id and p.active and not p.kicked;
  if roster is distinct from p_roster then return; end if;

  select * into player from public.pin_and_spin_players p
    where p.room_id = room.id and p.id = p_player and p.active and not p.kicked;
  if not found then return; end if;

  if p_target is not null then
    if room.host_id is distinct from p_player or p_player = p_target or p_muted is null then return; end if;
    update public.pin_and_spin_players p set voice_muted = p_muted
      where p.room_id = room.id and p.id = p_target and p.active and not p.kicked
      returning p.* into player;
    if not found then return; end if;
  end if;

  return query select room.id, room.puzzle, player.name, player.voice_muted;
end;
$$;

revoke all on function public.pin_and_spin_voice_seat(text, uuid, integer, text, uuid, boolean) from public, anon, authenticated;
grant execute on function public.pin_and_spin_voice_seat(text, uuid, integer, text, uuid, boolean) to service_role;
