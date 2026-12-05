-- Active rooms are temporary. A final explicit departure deletes the room,
-- its roster, unfinished moves, power state and TV pairing. Keep only
-- completed history in a private schema, separate from live room recovery.
create schema drop_block_history;
revoke all on schema drop_block_history from public,anon,authenticated;
create table drop_block_history.rooms (
 id uuid primary key, code text not null unique, mode text not null,
 width integer not null,height integer not null
);
create table drop_block_history.players (
 room_id uuid not null,user_id uuid not null,seat integer not null,name text not null,
 primary key(room_id,user_id)
);
create table drop_block_history.results (like public.drop_block_results including all);
create table drop_block_history.moves (like public.drop_block_moves including all);
-- Preserve the existing room-creation rate limit after deleting live rows.
create table drop_block_history.creation_log (
 room_id uuid primary key,host_id uuid not null,created_at timestamptz not null
);
create index on drop_block_history.creation_log(host_id,created_at);
revoke all on all tables in schema drop_block_history from public,anon,authenticated;

create view drop_block_history.all_rooms with (security_invoker=true) as
 select id,code,mode,width,height from public.drop_block_rooms
 union all select id,code,mode,width,height from drop_block_history.rooms;
create view drop_block_history.all_players with (security_invoker=true) as
 select room_id,user_id,seat,name from public.drop_block_players
 union all select h.room_id,h.user_id,h.seat,h.name from drop_block_history.players h
 where not exists(select 1 from public.drop_block_players p where p.room_id=h.room_id and p.user_id=h.user_id);
create view drop_block_history.all_results with (security_invoker=true) as
 select * from public.drop_block_results union all select * from drop_block_history.results;
create view drop_block_history.all_moves with (security_invoker=true) as
 select * from public.drop_block_moves union all select * from drop_block_history.moves;
revoke all on all tables in schema drop_block_history from public,anon,authenticated;

-- Save completed match participants before lobby compaction or departure
-- can remove their live seats. No archive is created for unplayed rooms.
create function drop_block_history.save_player() returns trigger
language plpgsql security invoker set search_path='' as $$
begin
 if exists(select 1 from public.drop_block_results where room_id=old.room_id and user_id=old.user_id) then
  insert into drop_block_history.players(room_id,user_id,seat,name)
   values(old.room_id,old.user_id,old.seat,old.name)
   on conflict(room_id,user_id) do update set seat=excluded.seat,name=excluded.name;
 end if;
 return old;
end $$;
revoke all on function drop_block_history.save_player() from public,anon,authenticated;
create trigger drop_block_save_history_player before delete on public.drop_block_players
 for each row execute function drop_block_history.save_player();

create function drop_block_history.archive_room() returns trigger
language plpgsql security invoker set search_path='' as $$
begin
 if exists(select 1 from public.drop_block_results where room_id=old.id) then
  insert into drop_block_history.rooms(id,code,mode,width,height)
   values(old.id,old.code,old.mode,old.width,old.height);
  insert into drop_block_history.players(room_id,user_id,seat,name)
   select room_id,user_id,seat,name from public.drop_block_players where room_id=old.id
   on conflict(room_id,user_id) do update set seat=excluded.seat,name=excluded.name;
  insert into drop_block_history.results select * from public.drop_block_results where room_id=old.id;
  insert into drop_block_history.moves select m.* from public.drop_block_moves m
   where m.room_id=old.id and exists(select 1 from public.drop_block_results s
    where s.room_id=m.room_id and s.match_number=m.match_number);
 end if;
 if old.created_at>now()-interval '1 day' then
  insert into drop_block_history.creation_log(room_id,host_id,created_at)
   values(old.id,old.host_id,old.created_at) on conflict(room_id) do nothing;
 end if;
 -- Emit while the display token still exists; TV clears on the next GET.
 perform public.drop_block_realtime_emit(old.id);
 return old;
end $$;
revoke all on function drop_block_history.archive_room() from public,anon,authenticated;
create trigger drop_block_archive_before_delete before delete on public.drop_block_rooms
 for each row execute function drop_block_history.archive_room();

do $migration$
declare d text; f text; old text;
begin
 d:=pg_get_functiondef('public.drop_block_membership(text,text,text)'::regprocedure);
 old:='if not found or p.left_at is not null then return jsonb_build_object(''left'',true); end if;';
 if strpos(d,old)=0 then raise exception 'Unexpected departure membership guard';end if;
 d:=replace(d,old,old||'
 -- Room row is already locked; a concurrent join cannot race this decision.
 if not exists(select 1 from public.drop_block_players where room_id=r.id and left_at is null and user_id<>v_uid) then
  delete from public.drop_block_rooms where id=r.id;
  return jsonb_build_object(''left'',true,''deleted'',true);
 end if;');
 execute d;

 -- Existing code-based replay selection must not confuse a new room with
 -- an archived completed game. Retain existing room creation rate limit.
 d:=pg_get_functiondef('public.drop_block_action(text,text,jsonb)'::regprocedure);
 old:='(select count(*) from public.drop_block_rooms where host_id=v_uid and created_at>now()-interval ''1 day'')>=20';
 if strpos(d,old)=0 then raise exception 'Unexpected room creation limit';end if;
 d:=replace(d,old,'((select count(*) from public.drop_block_rooms where host_id=v_uid and created_at>now()-interval ''1 day'')+
 (select count(*) from drop_block_history.creation_log where host_id=v_uid and created_at>now()-interval ''1 day''))>=20');
 old:='v_code := upper(substr(replace(gen_random_uuid()::text,''-'',''''),1,6));';
 if strpos(d,old)=0 then raise exception 'Unexpected code generator';end if;
 d:=replace(d,old,old||'
     if exists(select 1 from drop_block_history.rooms where code=v_code) then
      if v_count=8 then raise exception ''Unable to create a room code. Please retry'';end if;
      continue;
     end if;');
 -- Prune only expired rate-limit entries, not completed history.
 old:='if p_action=''create'' then';
 -- There is one standalone create branch in this function.
 d:=replace(d,old,old||'
   delete from drop_block_history.creation_log where created_at<now()-interval ''1 day'';');
 execute d;

 -- Only the historical readers see archived matches. All room gameplay,
 -- TV pairing, recovery and mutation RPCs continue using live tables.
 foreach f in array array['public.drop_block_award_user(uuid)','public.drop_block_progress(text,text,integer)','public.drop_block_match_history(text,text,integer,integer)'] loop
  d:=pg_get_functiondef(f::regprocedure);
  d:=replace(d,'public.drop_block_results','drop_block_history.all_results');
  d:=replace(d,'public.drop_block_moves','drop_block_history.all_moves');
  d:=replace(d,'public.drop_block_players','drop_block_history.all_players');
  d:=replace(d,'v_room public.drop_block_rooms;','v_room record;');
  d:=replace(d,'public.drop_block_rooms','drop_block_history.all_rooms');
  execute d;
 end loop;
end $migration$;

-- Existing empty room records are removed, without touching rooms with
-- any remaining member (including players who are temporarily offline).
delete from public.drop_block_rooms r
 where not exists(select 1 from public.drop_block_players p where p.room_id=r.id and p.left_at is null);
