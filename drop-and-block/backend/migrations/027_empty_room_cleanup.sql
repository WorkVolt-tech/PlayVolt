-- Active rooms are temporary. A final explicit departure deletes the room,
-- its roster, all moves/replays, power state and TV pairing. Keep only
-- completed history in a private schema, separate from live room recovery.
create schema drop_block_history;
revoke all on schema drop_block_history from public,anon,authenticated;
create table drop_block_history.rooms (
 id uuid primary key, code text not null unique, mode text not null,
 player_count integer not null
);
create table drop_block_history.results (like public.drop_block_results including all);
-- Preserve the existing room-creation rate limit after deleting live rows.
create table drop_block_history.creation_log (
 room_id uuid primary key,host_id uuid not null,created_at timestamptz not null
);
create index on drop_block_history.creation_log(host_id,created_at);
revoke all on all tables in schema drop_block_history from public,anon,authenticated;

create view drop_block_history.all_rooms with (security_invoker=true) as
 select r.id,r.code,r.mode,(select count(*)::integer from public.drop_block_players p where p.room_id=r.id) as player_count from public.drop_block_rooms r
 union all select id,code,mode,player_count from drop_block_history.rooms;
create view drop_block_history.all_results with (security_invoker=true) as
 select * from public.drop_block_results union all select * from drop_block_history.results;
revoke all on all tables in schema drop_block_history from public,anon,authenticated;

create function drop_block_history.archive_room() returns trigger
language plpgsql security invoker set search_path='' as $$
begin
 if exists(select 1 from public.drop_block_results where room_id=old.id) then
  insert into drop_block_history.rooms(id,code,mode,player_count)
   values(old.id,old.code,old.mode,(select count(*)::integer from public.drop_block_players where room_id=old.id));
  insert into drop_block_history.results select * from public.drop_block_results where room_id=old.id;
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

 -- Preserve the existing room creation rate limit and unique history codes.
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

 -- Reward readers include completed results, never move or board data.
 foreach f in array array['public.drop_block_award_user(uuid)','public.drop_block_progress(text,text,integer)'] loop
  d:=pg_get_functiondef(f::regprocedure);
  d:=replace(d,'public.drop_block_results','drop_block_history.all_results');
  d:=replace(d,'public.drop_block_rooms','drop_block_history.all_rooms');
  d:=replace(d,'select count(*) from public.drop_block_players pp where pp.room_id=s.room_id','select r.player_count from drop_block_history.all_rooms r where r.id=s.room_id');
  execute d;
 end loop;
end $migration$;

-- Match history is a results list, not a permanent replay API.
-- In-room TV replay continues to read live tables until the last departure.
create or replace function public.drop_block_match_history(
 p_action text default 'list',p_code text default '',p_match integer default 1,p_offset integer default 0
) returns jsonb language plpgsql security definer set search_path='' as $$
declare v_uid uuid:=auth.uid(); v_offset integer:=least(greatest(coalesce(p_offset,0),0),500);
 v_total integer; v_list jsonb;
begin
 if v_uid is null then raise exception 'Sign in to view your Drop & Block match history'; end if;
 if p_action<>'list' then raise exception 'Replays are only available in the room before everyone leaves';end if;
 select count(*)::integer into v_total from drop_block_history.all_results where user_id=v_uid;
 select coalesce(jsonb_agg(jsonb_build_object(
   'roomId',m.room_id,'code',m.code,'mode',m.mode,'matchNumber',m.match_number,
   'finishedAt',m.finished_at,'outcome',m.outcome,'score',m.score,'playerCount',m.player_count
 ) order by m.finished_at desc,m.room_id desc,m.match_number desc),'[]'::jsonb) into v_list
 from (
  select s.room_id,r.code,r.mode,s.match_number,s.created_at as finished_at,s.score,
   case when s.won then 'win' when exists(select 1 from drop_block_history.all_results w
    where w.room_id=s.room_id and w.match_number=s.match_number and w.won) then 'loss' else 'draw' end as outcome,
   (select count(*) from drop_block_history.all_results p where p.room_id=s.room_id and p.match_number=s.match_number) as player_count
  from drop_block_history.all_results s join drop_block_history.all_rooms r on r.id=s.room_id
  where s.user_id=v_uid order by s.created_at desc,s.room_id desc,s.match_number desc limit 20 offset v_offset
 ) m;
 return jsonb_build_object('matches',v_list,'total',v_total,'offset',v_offset,'pageSize',20,
 'hasMore',v_offset+jsonb_array_length(v_list)<v_total);
end $$;

-- Existing empty room records are removed, without touching rooms with
-- any remaining member (including players who are temporarily offline).
delete from public.drop_block_rooms r
 where not exists(select 1 from public.drop_block_players p where p.room_id=r.id and p.left_at is null);
