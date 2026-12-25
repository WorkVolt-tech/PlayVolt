-- Host-only lobby removal. Target an immutable room-scoped identity, not
-- a seat number that may have been reassigned by lobby compaction.
create table public.drop_block_removed_players (
 room_id uuid not null references public.drop_block_rooms(id) on delete cascade,
 user_id uuid not null,
 primary key(room_id,user_id)
);
alter table public.drop_block_removed_players enable row level security;
revoke all on public.drop_block_removed_players from public,anon,authenticated;

create or replace function public.drop_block_remove_player(p_code text,p_target text,p_guest text default '')
returns jsonb language plpgsql security definer set search_path='' as $$
declare v_uid uuid:=auth.uid(); r public.drop_block_rooms; v_target uuid;
begin
 if v_uid is null and coalesce(p_guest,'') ~ '^[a-f0-9]{64}$' then
  select guest_id into v_uid from public.drop_block_guest_sessions
  where token_hash=sha256(decode(p_guest,'hex')) and expires_at>clock_timestamp();
 end if;
 if v_uid is null then raise exception 'Your play session has expired';end if;
 select * into r from public.drop_block_rooms where code=upper(btrim(p_code)) for update;
 if not found or r.created_at<now()-interval '24 hours' then raise exception 'This room does not exist or has expired';end if;
 if r.host_id<>v_uid or r.status<>'lobby' or not exists(
   select 1 from public.drop_block_players where room_id=r.id and user_id=v_uid and left_at is null
 ) then raise exception 'Only the lobby host can remove players';end if;
 select user_id into v_target from public.drop_block_players
 where room_id=r.id and left_at is null
 and encode(sha256(convert_to(room_id::text||':'||user_id::text,'UTF8')),'hex')=p_target;
 if v_target is null then raise exception 'Player is no longer in the room';end if;
 if v_target=v_uid then raise exception 'Use Leave room to leave as host';end if;
 insert into public.drop_block_removed_players(room_id,user_id) values(r.id,v_target) on conflict do nothing;
 delete from public.drop_block_players where room_id=r.id and user_id=v_target;
 perform public.drop_block_compact_lobby(r.id);
 update public.drop_block_rooms set updated_at=clock_timestamp() where id=r.id;
 return jsonb_build_object('removed',true);
end $$;
revoke all on function public.drop_block_remove_player(text,text,text) from public,anon,authenticated;
grant execute on function public.drop_block_remove_player(text,text,text) to anon,authenticated;

do $migration$
declare d text; old text;
begin
 d:=pg_get_functiondef('public.drop_block_action(text,text,jsonb)'::regprocedure);
 old:='select seat into v_seat from public.drop_block_players where room_id=v_room.id and user_id=v_uid;';
 if strpos(d,old)=0 then raise exception 'Unexpected player lookup';end if;
 d:=replace(d,old,'if exists(select 1 from public.drop_block_removed_players where room_id=v_room.id and user_id=v_uid) then raise exception ''You were removed from this room by the host'';end if;'||chr(10)||' '||old);
 old:='select jsonb_agg(jsonb_build_object(''seat'',seat,''name'',name,''ready'',ready,''score'',score,''eliminated'',eliminated,';
 if strpos(d,old)=0 then raise exception 'Unexpected roster';end if;
 d:=replace(d,old,'select jsonb_agg(jsonb_build_object(''seat'',seat,''name'',name,''ready'',ready,''score'',score,''eliminated'',eliminated,
        ''removeKey'',case when v_room.host_id=v_uid then encode(sha256(convert_to(p.room_id::text||'':''||p.user_id::text,''UTF8'')),''hex'') else null end,');
 execute d;
end $migration$;
