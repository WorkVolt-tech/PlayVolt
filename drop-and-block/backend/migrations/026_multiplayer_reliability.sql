-- Explicit departure must not stall a match or invent a winner.
-- Keep historical seats and pieces until rematch; only eligible seats play.
create or replace function public.drop_block_after_departure(p_room uuid)
returns void language plpgsql security invoker set search_path='' as $$
declare r public.drop_block_rooms; n int; next_seat int; pending int;
begin
 select * into r from public.drop_block_rooms where id=p_room for update;
 if not found or r.status<>'playing' then return; end if;
 select count(*) into n from public.drop_block_players where room_id=r.id and left_at is null and (r.mode<>'elimination' or not eliminated);
 if n<2 or (r.mode='team' and (
  not exists(select 1 from public.drop_block_players where room_id=r.id and left_at is null and mod(seat,2)=1)
  or not exists(select 1 from public.drop_block_players where room_id=r.id and left_at is null and mod(seat,2)=0))) then
  update public.drop_block_rooms set status='cancelled',ended_reason='stalled_no_contest',ended_at=clock_timestamp(),
   winner_seat=null,turn_seat=null,turn_deadline=null,speed_round_opens_at=null,
   elimination_round_opens_at=null,last_event='Not enough remaining players. No Contest.',updated_at=clock_timestamp()
   where id=r.id;
  return;
 end if;
 if r.mode='speed' then
  select count(*) into pending from public.drop_block_players p where p.room_id=r.id and p.left_at is null and not exists(
   select 1 from public.drop_block_speed_plays sp where sp.room_id=r.id and sp.match_number=r.match_number
    and sp.round_number=r.round_number and sp.user_id=p.user_id);
  if pending=0 then
   update public.drop_block_rooms set turn_deadline=clock_timestamp() where id=r.id;
   perform public.drop_block_resolve_speed_timeout(r.id);
  end if;
 elsif exists(select 1 from public.drop_block_players where room_id=r.id and seat=r.turn_seat and left_at is not null) then
  select seat into next_seat from public.drop_block_players where room_id=r.id and left_at is null and (r.mode<>'elimination' or not eliminated)
   order by case when seat>r.turn_seat then 0 else 1 end,seat limit 1;
  update public.drop_block_rooms set turn_seat=next_seat,
    turn_deadline=greatest(clock_timestamp(),coalesce(r.elimination_round_opens_at,clock_timestamp()))+interval '60 seconds',
    last_event='Player left. Turn advanced.',updated_at=clock_timestamp() where id=r.id;
 end if;
 if r.mode='power' then
  update public.drop_block_power_state set state=case
   when coalesce((state->>'doublePending')::int,0)>0 and exists(
    select 1 from public.drop_block_players where room_id=r.id and seat=(state->>'pendingSeat')::int and left_at is not null)
    then jsonb_set(jsonb_set(state,'{doublePending}','0'::jsonb),'{pendingSeat}','0'::jsonb)
   else state end,updated_at=clock_timestamp() where room_id=r.id;
  update public.drop_block_power_state set state=jsonb_set(state,'{frozen}','null'::jsonb),updated_at=clock_timestamp()
   where room_id=r.id and exists(select 1 from public.drop_block_players where room_id=r.id and seat=(state->'frozen'->>'owner')::int and left_at is not null);
 end if;
end $$;
revoke all on function public.drop_block_after_departure(uuid) from public,anon,authenticated;

-- Check the client's match/round and expected turn BEFORE accepting a move.
-- Speed allows parallel submissions within the same round; other modes
-- compare the move count and turn deadline, including timeout-only changes.
create or replace function public.drop_block_assert_move_version(r public.drop_block_rooms, a text, d jsonb)
returns void language plpgsql security invoker set search_path='' as $$
begin
 if a not in ('drop','double') or not (d ? 'expectedMatch') then return; end if;
 if (d->>'expectedMatch')::int is distinct from r.match_number
 or (d->>'expectedRound')::int is distinct from r.round_number
 or (r.mode<>'speed' and ((d->>'expectedMove')::int is distinct from r.move_count
  or (d->>'expectedTurn')::int is distinct from r.turn_seat
  or (d->>'expectedDeadline')::timestamptz is distinct from r.turn_deadline)) then
  raise exception 'Game state changed. Please try again on the updated board.';
 end if;
end $$;
revoke all on function public.drop_block_assert_move_version(public.drop_block_rooms,text,jsonb) from public,anon,authenticated;

-- Match the existing live function definitions exactly; stop rather than
-- silently dropping a guard if a subsequent migration has changed them.
do $migration$
declare d text; old text; new text; f text;
begin
 d:=pg_get_functiondef('public.drop_block_action(text,text,jsonb)'::regprocedure);
 old:='if p_action=''create'' then';
 new:='if p_action in (''create'',''join'') then
   perform pg_advisory_xact_lock(hashtextextended(''drop_block_membership:''||v_uid::text,0));
   if exists(select 1 from public.drop_block_players p join public.drop_block_rooms r on r.id=p.room_id
     where p.user_id=v_uid and p.left_at is null and r.created_at>now()-interval ''24 hours''
       and (r.status in (''lobby'',''playing'',''finished'') or (r.status=''cancelled'' and r.ended_reason=''stalled_no_contest''))
       and (p_action=''create'' or r.code<>upper(btrim(p_code)))) then
     -- Existing member may still recover their chosen room, but never add another.
     if p_action=''create'' or not exists(select 1 from public.drop_block_players p join public.drop_block_rooms r on r.id=p.room_id
       where p.user_id=v_uid and p.left_at is null and r.code=upper(btrim(p_code))) then
       raise exception ''Leave your existing room before creating or joining another room'';
     end if;
   end if;
 end if;
 if p_action=''create'' then';
 if strpos(d,old)=0 then raise exception 'Missing create guard'; end if; d:=replace(d,old,new);
 old:='if exists(select 1 from public.drop_block_players where room_id=v_room.id and not ready) then';
 new:='if exists(select 1 from public.drop_block_players where room_id=v_room.id and last_seen_at<clock_timestamp()-interval ''25 seconds'') then
     raise exception ''A player is away. Wait for them to return or remove inactive lobby players.'';
   end if;
   '||old;
 if strpos(d,old)=0 then raise exception 'Missing start readiness'; end if; d:=replace(d,old,new);
 old:='if (select count(*) from public.drop_block_players where room_id=v_room.id)<2 then
     raise exception ''At least two players are needed'';
   end if;';
 if strpos(d,old)=0 then raise exception 'Missing rematch guard'; end if; d:=replace(d,old,'-- Host may reopen the lobby to invite replacement players.');
 old:='-- A surviving participant''s read (or attempted move) advances at most one';
 if strpos(d,old)=0 then raise exception 'Missing move validation'; end if; d:=replace(d,old,'perform public.drop_block_assert_move_version(v_room,p_action,p_data);'||chr(10)||' '||old);
 d:=replace(d,'where room_id=v_room.id and (v_room.mode<>''elimination'' or not eliminated)','where room_id=v_room.id and left_at is null and (v_room.mode<>''elimination'' or not eliminated)');
 d:=replace(d,'where room_id=v_room.id and not eliminated','where room_id=v_room.id and left_at is null and not eliminated');
 old:='select count(*) into v_left from public.drop_block_speed_plays p
       where p.room_id=v_room.id and p.match_number=v_room.match_number
         and p.round_number=v_room.round_number;
     select count(*) into v_count from public.drop_block_players p
       where p.room_id=v_room.id;';
 new:='select count(*) into v_left from public.drop_block_speed_plays p
       where p.room_id=v_room.id and p.match_number=v_room.match_number and p.round_number=v_room.round_number
         and exists(select 1 from public.drop_block_players s where s.room_id=p.room_id and s.user_id=p.user_id and s.left_at is null);
     select count(*) into v_count from public.drop_block_players p
       where p.room_id=v_room.id and p.left_at is null;';
 if strpos(d,old)=0 then raise exception 'Missing speed count'; end if; d:=replace(d,old,new);
 execute d;
 foreach f in array array['drop_block_power_action','drop_block_gravity_action'] loop
  d:=pg_get_functiondef(('public.'||f||'(text,text,jsonb)')::regprocedure);
  -- Acquire the identity lock before the mode-specific room lock to avoid
  -- lock inversion when the wrapper delegates to the base join action.
  old:='if p_action=''create'' then';
  new:='if p_action in (''create'',''join'') then perform pg_advisory_xact_lock(hashtextextended(''drop_block_membership:''||v_uid::text,0)); end if;'||chr(10)||' '||old;
  if strpos(d,old)=0 then raise exception 'Missing mode create'; end if; d:=replace(d,old,new);
  old:='v_room_id:=v_room.id;';
  if strpos(d,old)=0 then raise exception 'Missing mode room'; end if;
  d:=replace(d,old,old||' perform public.drop_block_assert_move_version(v_room,p_action,p_data);');
  if f='drop_block_power_action' then
   d:=replace(d,'where room_id=v_room_id and seat>v_seat order by seat limit 1','where room_id=v_room_id and left_at is null and seat>v_seat order by seat limit 1');
   d:=replace(d,'where room_id=v_room_id order by seat limit 1','where room_id=v_room_id and left_at is null order by seat limit 1');
  else
   d:=replace(d,'where p.room_id=v_room_id and p.seat>v_seat order by p.seat limit 1','where p.room_id=v_room_id and p.left_at is null and p.seat>v_seat order by p.seat limit 1');
   d:=replace(d,'where p.room_id=v_room_id order by p.seat limit 1','where p.room_id=v_room_id and p.left_at is null order by p.seat limit 1');
  end if;
  execute d;
 end loop;
 d:=pg_get_functiondef('public.drop_block_resolve_timeout(uuid)'::regprocedure);
 d:=replace(d,'where room_id=r.id'||chr(10)||'     and (r.mode','where room_id=r.id and left_at is null'||chr(10)||'     and (r.mode');
 d:=replace(d,'where room_id=r.id and (r.mode','where room_id=r.id and left_at is null and (r.mode');
 execute d;
 d:=pg_get_functiondef('public.drop_block_resolve_speed_timeout(uuid)'::regprocedure);
 d:=replace(d,'where p.room_id=r.id and not exists(','where p.room_id=r.id and p.left_at is null and not exists(');
 execute d;
 d:=pg_get_functiondef('public.drop_block_membership(text,text,text)'::regprocedure);
 old:='order by p2.last_seen_at desc,r2.created_at desc';
 if strpos(d,old)=0 then raise exception 'Missing room recovery order'; end if;
 d:=replace(d,old,'order by case r2.status when ''playing'' then 0 when ''lobby'' then 1 else 2 end,p2.last_seen_at desc,r2.created_at desc');
 old:='if p_action<>''leave'' then raise exception ''Unknown room membership action''; end if;';
 if strpos(d,old)=0 then raise exception 'Missing membership action'; end if;
 d:=replace(d,old,'if p_action not in (''leave'',''prune'') then raise exception ''Unknown room membership action''; end if;
  perform pg_advisory_xact_lock(hashtextextended(''drop_block_membership:''||v_uid::text,0));');
 old:='if not found then return jsonb_build_object(''left'',true); end if;';
 new:=old||'
 if p_action=''prune'' then
  if r.host_id<>v_uid or r.status<>''lobby'' then raise exception ''Only the lobby host can remove inactive players''; end if;
  delete from public.drop_block_players where room_id=r.id and user_id<>v_uid and last_seen_at<clock_timestamp()-interval ''90 seconds'';
  perform public.drop_block_compact_lobby(r.id);
  update public.drop_block_rooms set updated_at=clock_timestamp() where id=r.id;
  return jsonb_build_object(''pruned'',true);
 end if;';
 if strpos(d,old)=0 then raise exception 'Missing room lock'; end if; d:=replace(d,old,new);
 old:='return jsonb_build_object(''left'',true);'||chr(10)||'end $function$';
 -- pg_get_functiondef delimiter may be followed by newline, but match the body ending instead.
 old:='-- Room UPDATE emits a refresh for phones and TV, including DELETE departures.';
 if strpos(d,old)=0 then raise exception 'Missing departure marker'; end if;
 d:=replace(d,old,'perform public.drop_block_after_departure(r.id);'||chr(10)||' '||old);
 execute d;
end $migration$;
