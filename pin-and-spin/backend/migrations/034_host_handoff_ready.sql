-- A lobby host is ready by default. Apply the same rule when a guest inherits the room.
create or replace function public.pin_and_spin_ready_new_host()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  update public.pin_and_spin_players
     set ready = true
   where room_id = new.id and id = new.host_id and active and not ready;
  return new;
end;
$$;

revoke all on function public.pin_and_spin_ready_new_host() from public, anon, authenticated;
grant execute on function public.pin_and_spin_ready_new_host() to service_role;

drop trigger if exists pin_and_spin_ready_new_host on public.pin_and_spin_rooms;
create trigger pin_and_spin_ready_new_host
after update of host_id on public.pin_and_spin_rooms
for each row
when (old.host_id is distinct from new.host_id and new.status = 'lobby')
execute function public.pin_and_spin_ready_new_host();

-- Repair open lobbies that transferred ownership before this migration.
update public.pin_and_spin_players p
   set ready = true
  from public.pin_and_spin_rooms r
 where r.id = p.room_id and r.host_id = p.id and r.status = 'lobby'
   and r.expires_at > now() and p.active and not p.ready;
