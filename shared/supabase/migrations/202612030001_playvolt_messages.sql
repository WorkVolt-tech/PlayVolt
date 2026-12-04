-- Shared PlayVolt room chat. All games use the same message table; each game
-- supplies a trusted membership/phase adapter, never a client-supplied identity.
create schema if not exists playvolt_private;
revoke all on schema playvolt_private from public,anon,authenticated;
create table playvolt_private.playvolt_messages(
 id bigint generated always as identity primary key,
 game_key text not null check(game_key ~ '^[a-z][a-z0-9-]{0,39}$'),
 room_id uuid not null,
 match_id uuid,
 sender_seat_id uuid not null,
 sender_name text not null check(char_length(sender_name) between 1 and 80),
 sender_avatar text not null check(char_length(sender_avatar)<=40),
 body text not null check(char_length(trim(body)) between 1 and 400),
 client_nonce uuid not null,
 created_at timestamptz not null default clock_timestamp(),
 unique(game_key,room_id,sender_seat_id,client_nonce)
);
create index playvolt_messages_room_idx on playvolt_private.playvolt_messages(game_key,room_id,id desc);
create index playvolt_messages_rate_idx on playvolt_private.playvolt_messages(game_key,room_id,sender_seat_id,created_at desc);
alter table playvolt_private.playvolt_messages enable row level security;
revoke all on playvolt_private.playvolt_messages from public,anon,authenticated;
revoke all on sequence playvolt_private.playvolt_messages_id_seq from public,anon,authenticated;
-- Game adapters are private, invoked only by the shared RPC. Bluff's code is
-- deliberately confined to this adapter, not the shared message storage.
create function bluff_private.bluff_chat_context(room_code text,seat_token text,writing boolean)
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
 allowed:=coalesce(stage in ('lobby','discussion','reveal') and (gm.deadline is null or gm.deadline>clock_timestamp()),false);
 return jsonb_build_object('roomId',rm.id,'matchId',rm.game_id,'seatId',p.id,'name',p.nickname,'avatar',p.avatar,'phase',stage,'enabled',allowed,'canSend',allowed and not (p.spectator and stage='discussion'));
end $$;
revoke all on function bluff_private.bluff_chat_context(text,text,boolean) from public,anon,authenticated;
create function playvolt_private.playvolt_chat(game_key text,room_code text,seat_token text,action text default 'list',payload jsonb default '{}')
returns jsonb language plpgsql security definer set search_path=pg_catalog,playvolt_private as $$
declare ctx jsonb; game text:=game_key; rid uuid; mid uuid; sid uuid; msg text; nonce uuid; sent bigint; rows jsonb;
begin
 if action not in ('list','send') then raise exception 'Unknown chat action';end if;
 -- Explicit dispatch, no dynamic SQL, no access until a game's adapter is installed.
 case game when 'bluff' then ctx:=bluff_private.bluff_chat_context(room_code,seat_token,action='send');
 else raise exception 'Chat is not enabled for this game';end case;
 rid:=(ctx->>'roomId')::uuid;mid:=(ctx->>'matchId')::uuid;sid:=(ctx->>'seatId')::uuid;
 if action='send' then
 if not (ctx->>'canSend')::boolean then raise exception 'Chat is closed for this phase or seat';end if;
 if payload->>'phase' is distinct from ctx->>'phase' or payload->>'matchId' is distinct from ctx->>'matchId' then raise exception 'Phase changed; send again when chat opens';end if;
 msg:=trim(coalesce(payload->>'body',''));
 if char_length(msg) not between 1 and 400 then raise exception 'Message must contain 1–400 characters';end if;
 nonce:=(payload->>'nonce')::uuid;if nonce is null then raise exception 'Message identifier required';end if;
 select m.id into sent from playvolt_messages m where m.game_key=game and m.room_id=rid and m.sender_seat_id=sid and m.client_nonce=nonce;
 if sent is null then
 if (select count(*) from playvolt_messages m where m.game_key=game and m.room_id=rid and m.sender_seat_id=sid and m.created_at>clock_timestamp()-interval '10 seconds')>=5 then raise exception 'Too many messages. Try again in a few seconds';end if;
 insert into playvolt_messages(game_key,room_id,match_id,sender_seat_id,sender_name,sender_avatar,body,client_nonce)
 values(game,rid,mid,sid,ctx->>'name',ctx->>'avatar',msg,nonce) returning id into sent;
 end if;
 end if;
 if not (ctx->>'enabled')::boolean then return jsonb_build_object('enabled',false,'canSend',false,'messages','[]'::jsonb);end if;
 select coalesce(jsonb_agg(jsonb_build_object('id',m.id::text,'sender',m.sender_name,'avatar',m.sender_avatar,'own',m.sender_seat_id=sid,'body',m.body,'createdAt',m.created_at) order by m.id),'[]'::jsonb) into rows
 from (select * from playvolt_messages m where m.game_key=game and m.room_id=rid order by m.id desc limit 100) m;
 return jsonb_build_object('enabled',true,'canSend',(ctx->>'canSend')::boolean,'messages',rows,'sentId',sent::text);
end $$;
revoke all on function playvolt_private.playvolt_chat(text,text,text,text,jsonb) from public,anon,authenticated;
grant usage on schema playvolt_private to anon,authenticated;
grant execute on function playvolt_private.playvolt_chat(text,text,text,text,jsonb) to anon,authenticated;
create function public.playvolt_chat(game_key text,room_code text,seat_token text,action text default 'list',payload jsonb default '{}') returns jsonb
language sql security invoker set search_path=pg_catalog as $$ select playvolt_private.playvolt_chat(game_key,room_code,seat_token,action,payload) $$;
revoke all on function public.playvolt_chat(text,text,text,text,jsonb) from public,anon,authenticated;
grant execute on function public.playvolt_chat(text,text,text,text,jsonb) to anon,authenticated;
notify pgrst,'reload schema';
