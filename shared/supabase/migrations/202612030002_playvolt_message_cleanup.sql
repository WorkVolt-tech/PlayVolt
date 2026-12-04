-- Ephemeral shared chat. Delete actual message rows, not just hide the UI.
create or replace function bluff_private.bluff_chat_context(room_code text,seat_token text,writing boolean)
returns jsonb language plpgsql set search_path=pg_catalog,bluff_private as $$
declare rm bluff_rooms%rowtype; p bluff_players%rowtype; gm bluff_games%rowtype; stage text; allowed boolean; uid uuid:=auth.uid();
begin
 if seat_token is null or seat_token !~ '^[0-9a-f]{64}$' then raise exception 'Invalid seat credential';end if;
 if writing then select * into rm from bluff_rooms where code=upper(trim(room_code)) for update;
 else select * into rm from bluff_rooms where code=upper(trim(room_code));end if;
 if rm.id is null then raise exception 'Room not found';end if;
 select * into p from bluff_players where room_id=rm.id and token_hash=sha256(convert_to(seat_token,'UTF8')) and not departed;
 if p.id is null or (p.user_id is not null and p.user_id is distinct from uid) then raise exception 'Seat not authorized';end if;
 if rm.game_id is not null then
 select * into gm from bluff_games where id=rm.game_id;
 stage:=gm.phase;
 else stage:='lobby';end if;
 allowed:=coalesce(stage in ('lobby','discussion') and (gm.deadline is null or gm.deadline>clock_timestamp()),false);
 return jsonb_build_object('roomId',rm.id,'matchId',rm.game_id,'seatId',p.id,'name',p.nickname,'avatar',p.avatar,'phase',stage,'enabled',allowed,'canSend',allowed and not (p.spectator and stage='discussion'));
end $$;

create function playvolt_private.playvolt_clear_room_messages(game text,rid uuid) returns void
language sql set search_path=pg_catalog,playvolt_private as $$
 delete from playvolt_messages where game_key=game and room_id=rid
$$;
revoke all on function playvolt_private.playvolt_clear_room_messages(text,uuid) from public,anon,authenticated;

-- Match finalization always runs on the server (including TV-driven ticking).
-- Chat sends and match transitions use the same room lock.
create function bluff_private.bluff_clear_chat_on_finish() returns trigger
language plpgsql security definer set search_path=pg_catalog,bluff_private as $$
begin
 perform playvolt_private.playvolt_clear_room_messages('bluff',new.room_id);
 return new;
end $$;
revoke all on function bluff_private.bluff_clear_chat_on_finish() from public,anon,authenticated;
create trigger bluff_clear_chat_on_finish after update of phase on bluff_private.bluff_games
for each row when (new.phase='reveal' and old.phase is distinct from new.phase)
execute function bluff_private.bluff_clear_chat_on_finish();

create function bluff_private.bluff_clear_chat_on_room_delete() returns trigger
language plpgsql security definer set search_path=pg_catalog,bluff_private as $$
begin
 perform playvolt_private.playvolt_clear_room_messages('bluff',old.id);
 return old;
end $$;
revoke all on function bluff_private.bluff_clear_chat_on_room_delete() from public,anon,authenticated;
create trigger bluff_clear_chat_on_room_delete before delete on bluff_private.bluff_rooms
for each row execute function bluff_private.bluff_clear_chat_on_room_delete();

create function bluff_private.bluff_clear_chat_on_empty() returns trigger
language plpgsql security definer set search_path=pg_catalog,bluff_private as $$
begin
 if not exists(select 1 from bluff_players p where p.room_id=new.room_id and not p.departed) then
 perform playvolt_private.playvolt_clear_room_messages('bluff',new.room_id);
 end if;
 return new;
end $$;
revoke all on function bluff_private.bluff_clear_chat_on_empty() from public,anon,authenticated;
create trigger bluff_clear_chat_on_empty after update of departed on bluff_private.bluff_players
for each row when (new.departed and old.departed is distinct from new.departed)
execute function bluff_private.bluff_clear_chat_on_empty();

create index playvolt_messages_created_idx on playvolt_private.playvolt_messages(created_at);
-- Scheduled fallback even when nobody is polling. Do not delete rooms, scores,
-- accounts, or any other game's active messages. All games have a 24h maximum
-- message lifetime; future adapters must add their own immediate end cleanup.
create function playvolt_private.playvolt_purge_messages() returns void
language plpgsql security definer set search_path=pg_catalog,playvolt_private as $$
declare rid uuid;
begin
 delete from playvolt_messages where created_at<clock_timestamp()-interval '24 hours';
 delete from playvolt_messages m where m.game_key='bluff' and not exists(select 1 from bluff_private.bluff_rooms r where r.id=m.room_id);
 for rid in
 select r.id from bluff_private.bluff_rooms r
 left join bluff_private.bluff_games g on g.id=r.game_id
 where exists(select 1 from playvolt_messages m where m.game_key='bluff' and m.room_id=r.id)
 and (g.phase='reveal'
 or (g.deadline is not null and g.deadline<clock_timestamp()-interval '6 minutes')
 or (r.game_id is null and r.updated_at<clock_timestamp()-interval '2 hours' and not exists(select 1 from playvolt_messages m where m.game_key='bluff' and m.room_id=r.id and m.created_at>=clock_timestamp()-interval '2 hours'))
 or not exists(select 1 from bluff_private.bluff_players p where p.room_id=r.id and not p.departed))
 for update of r skip locked
 loop
 perform playvolt_clear_room_messages('bluff',rid);
 end loop;
end $$;
revoke all on function playvolt_private.playvolt_purge_messages() from public,anon,authenticated;
select cron.schedule('playvolt-chat-cleanup','*/5 * * * *','select playvolt_private.playvolt_purge_messages()');
select playvolt_private.playvolt_purge_messages();
notify pgrst,'reload schema';
