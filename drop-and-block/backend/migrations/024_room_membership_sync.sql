-- Room membership is authoritative on the server, not local navigation.
-- Intentional departure in a lobby frees the seat immediately. During a match
-- keep the original seat/chips/results until rematch, but mark it departed;
-- existing timeout/No Contest rules continue to govern active matches.
alter table public.drop_block_players add column if not exists left_at timestamptz;

create or replace function public.drop_block_compact_lobby(p_room uuid)
returns void language plpgsql security invoker set search_path='' as $$
declare p record; n integer:=0;
begin
 delete from public.drop_block_players where room_id=p_room and left_at is not null;
 for p in select user_id,seat from public.drop_block_players where room_id=p_room order by seat loop
  n:=n+1;
  if p.seat<>n then
   update public.drop_block_players set seat=n where room_id=p_room and user_id=p.user_id;
  end if;
 end loop;
end $$;
revoke all on function public.drop_block_compact_lobby(uuid) from public,anon,authenticated;

create or replace function public.drop_block_cleanup_rematch_members()
returns trigger language plpgsql security invoker set search_path='' as $$
begin
 if new.status='lobby' and old.status<>'lobby' then
  perform public.drop_block_compact_lobby(new.id);
 end if;
 return new;
end $$;
revoke all on function public.drop_block_cleanup_rematch_members() from public,anon,authenticated;
drop trigger if exists drop_block_cleanup_rematch_members on public.drop_block_rooms;
create trigger drop_block_cleanup_rematch_members after update of status on public.drop_block_rooms
for each row execute function public.drop_block_cleanup_rematch_members();

-- Add departure to existing authoritative phone/TV snapshots and ensure that
-- background GETs cannot revive a deliberately departed seat. Fail closed
-- if the current function definitions no longer match the inspected schema.
do $migration$
declare d text; before_text text; after_text text;
begin
 d:=pg_get_functiondef('public.drop_block_action(text,text,jsonb)'::regprocedure);
 before_text:='if v_seat is null then raise exception ''Join this room before playing''; end if;';
 after_text:=before_text||'
 if exists(select 1 from public.drop_block_players where room_id=v_room.id and user_id=v_uid and left_at is not null) then
   if p_action<>''join'' then raise exception ''You left this room; join again to return''; end if;
   if v_room.status=''cancelled'' and v_room.ended_reason=''closed_lobby'' then raise exception ''This room is closed''; end if;
   update public.drop_block_players set left_at=null,last_seen_at=clock_timestamp() where room_id=v_room.id and user_id=v_uid;
 end if;';
 if strpos(d,before_text)=0 then raise exception 'Unexpected room membership guard'; end if;
 d:=replace(d,before_text,after_text);
 before_text:='''online'',p.last_seen_at>=now()-interval ''25 seconds'',';
 after_text:='''online'',p.left_at is null and p.last_seen_at>=now()-interval ''25 seconds'',''left'',p.left_at is not null,';
 if strpos(d,before_text)=0 then raise exception 'Unexpected player snapshot'; end if;
 d:=replace(d,before_text,after_text);
 execute d;
 d:=pg_get_functiondef('public.drop_block_tv_state(text,text)'::regprocedure);
 if strpos(d,before_text)=0 then raise exception 'Unexpected TV player snapshot'; end if;
 execute replace(d,before_text,after_text);
 -- Power and Gravity have move branches that bypass the base membership
 -- guard. Reject actions from a departed seat until explicitly rejoined.
 for d in select pg_get_functiondef(p.oid) from pg_proc p join pg_namespace n on n.oid=p.pronamespace
   where n.nspname='public' and p.proname in ('drop_block_power_action','drop_block_gravity_action') loop
   before_text:='v_room_id:=v_room.id;';
   after_text:=before_text||'
   if p_action<>''join'' and exists(select 1 from public.drop_block_players where room_id=v_room.id and user_id=v_uid and left_at is not null) then
     raise exception ''You left this room; join again to return'';
   end if;';
   if strpos(d,before_text)=0 then raise exception 'Unexpected mode membership guard'; end if;
   execute replace(d,before_text,after_text);
 end loop;
 d:=pg_get_functiondef('public.drop_block_tv_connect(text,text,text,text,text)'::regprocedure);
 before_text:='where room_id=r.id and user_id=v_uid)';
 after_text:='where room_id=r.id and user_id=v_uid and left_at is null)';
 if strpos(d,before_text)=0 then raise exception 'Unexpected TV membership check'; end if;
 execute replace(d,before_text,after_text);
end $migration$;

create or replace function public.drop_block_membership(p_action text,p_code text default '',p_guest text default '')
returns jsonb language plpgsql security definer set search_path='' as $$
declare v_uid uuid:=auth.uid(); r public.drop_block_rooms; p public.drop_block_players; next_host uuid;
begin
 if v_uid is null and coalesce(p_guest,'') ~ '^[a-f0-9]{64}$' then
  select guest_id into v_uid from public.drop_block_guest_sessions
   where token_hash=sha256(decode(p_guest,'hex')) and expires_at>clock_timestamp();
 end if;
 if v_uid is null then raise exception 'Your play session has expired'; end if;
 if p_action='rooms' then
  return coalesce((select jsonb_agg(jsonb_build_object('code',r2.code,'mode',r2.mode,'status',r2.status,'host',r2.host_id=v_uid) order by p2.last_seen_at desc,r2.created_at desc)
   from public.drop_block_players p2 join public.drop_block_rooms r2 on r2.id=p2.room_id
   where p2.user_id=v_uid and p2.left_at is null and r2.created_at>now()-interval '24 hours'
    and (r2.status in ('lobby','playing','finished') or (r2.status='cancelled' and r2.ended_reason='stalled_no_contest'))),'[]'::jsonb);
 end if;
 if p_action<>'leave' then raise exception 'Unknown room membership action'; end if;
 select * into r from public.drop_block_rooms where code=upper(btrim(p_code)) for update;
 if not found then return jsonb_build_object('left',true); end if;
 select * into p from public.drop_block_players where room_id=r.id and user_id=v_uid;
 if not found or p.left_at is not null then return jsonb_build_object('left',true); end if;
 if r.status='lobby' then
  delete from public.drop_block_players where room_id=r.id and user_id=v_uid;
  perform public.drop_block_compact_lobby(r.id);
 else
  update public.drop_block_players set left_at=clock_timestamp(),last_seen_at=clock_timestamp()-interval '2 minutes',ready=false
   where room_id=r.id and user_id=v_uid;
 end if;
 select user_id into next_host from public.drop_block_players where room_id=r.id and left_at is null order by seat limit 1;
 if next_host is null and r.status='lobby' then
  update public.drop_block_rooms set status='cancelled',ended_reason='closed_lobby',ended_at=clock_timestamp(),
   last_event='Room closed: everyone left.',updated_at=clock_timestamp(),tv_replay_match=null,tv_replay_mode=null,tv_replay_started_at=null
   where id=r.id;
 elsif next_host is not null and r.host_id=v_uid then
  update public.drop_block_rooms set host_id=next_host,updated_at=clock_timestamp() where id=r.id;
  if r.status='lobby' then update public.drop_block_players set ready=true where room_id=r.id and user_id=next_host; end if;
 else
  update public.drop_block_rooms set updated_at=clock_timestamp() where id=r.id;
 end if;
 -- Room UPDATE emits a refresh for phones and TV, including DELETE departures.
 return jsonb_build_object('left',true);
end $$;
revoke all on function public.drop_block_membership(text,text,text) from public,anon,authenticated;
grant execute on function public.drop_block_membership(text,text,text) to anon,authenticated;
