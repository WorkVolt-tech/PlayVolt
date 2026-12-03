-- Dedicated read-only TV capability. TV tokens cannot act as player seats.
create table bluff_private.bluff_tv_pairings(
 code text primary key check(code ~ '^[ACDEFHJKMNPRTUVWXY34679]{6}$'),
 token_hash bytea not null unique,
 room_id uuid references bluff_private.bluff_rooms(id) on delete cascade,
 created_at timestamptz not null default clock_timestamp(),
 expires_at timestamptz not null default clock_timestamp()+interval '10 minutes'
);
create index bluff_tv_room_idx on bluff_private.bluff_tv_pairings(room_id);
create index bluff_tv_expiry_idx on bluff_private.bluff_tv_pairings(expires_at);
create table bluff_private.bluff_tv_attempts(
 room_id uuid primary key references bluff_private.bluff_rooms(id) on delete cascade,
 window_start timestamptz not null, attempts integer not null check(attempts>=0)
);
alter table bluff_private.bluff_tv_pairings enable row level security;
alter table bluff_private.bluff_tv_attempts enable row level security;
revoke all on bluff_private.bluff_tv_pairings,bluff_private.bluff_tv_attempts from public,anon,authenticated;
-- Independent allowlisted projection. Do not reuse an ordinary spectator snapshot:
-- imposters can see the TV, so other players' clue text must remain hidden there.
create function bluff_private.bluff_tv_snapshot(r uuid) returns jsonb language plpgsql set search_path=pg_catalog,bluff_private as $$
declare rm bluff_rooms%rowtype; gm bluff_games%rowtype; roster jsonb; results jsonb:='[]'; clues jsonb:='[]'; n integer:=0; needed integer:=0; rnd integer; data jsonb;
begin
 select * into rm from bluff_rooms where id=r;
 select coalesce(jsonb_agg(jsonb_build_object('id',pl.id,'name',pl.nickname,'emoji',pl.avatar,'spectator',pl.spectator,'host',pl.id=rm.host_id,'total',coalesce((select sum(s.base+s.bonus) from bluff_scores s join bluff_games g on g.id=s.game_id where g.room_id=r and s.player_id=pl.id),0)) order by pl.joined_at),'[]') into roster
 from bluff_players pl where pl.room_id=r and (not pl.departed or exists(select 1 from bluff_game_players gp where gp.game_id=rm.game_id and gp.player_id=pl.id));
 if rm.game_id is null then return jsonb_build_object('code',rm.code,'phase','lobby','players',roster,'serverNow',clock_timestamp());end if;
 select * into gm from bluff_games where id=rm.game_id;
 if gm.phase in ('clue1','clue2','review','review2') then
 rnd:=case when gm.phase in ('clue1','review') then 1 else 2 end;
 select count(*) into n from bluff_clues c where c.game_id=gm.id and c.round=rnd;
 select count(*) into needed from bluff_game_players gp where gp.game_id=gm.id and not gp.muted;
 elsif gm.phase='vote' then
 select count(*) into n from bluff_votes v where v.game_id=gm.id;
 select count(*) into needed from bluff_game_players gp where gp.game_id=gm.id;
 end if;
 if gm.phase='reveal' then
 -- Round complete: only now is public reveal data copied from the existing snapshot.
 data:=bluff_snapshot(r,null);
 select coalesce(jsonb_agg(jsonb_build_object('id',x->'id','role',x->'role','points',x->'points','base',x->'base','bonus',x->'bonus','votes',x->'votes')),'[]') into results from jsonb_array_elements(data->'results') x;
 select coalesce(jsonb_agg(jsonb_build_object('round',x->'round','author',x->'author','text',x->'text')),'[]') into clues from jsonb_array_elements(data->'clues') x;
 end if;
 return jsonb_build_object('code',rm.code,'gameId',gm.id,'phase',gm.phase,'deadline',gm.deadline,'serverNow',clock_timestamp(),'players',roster,'count',n,'required',needed,'results',results,'clues',clues,'word',case when gm.phase='reveal' then gm.word else null end);
end $$;
revoke all on function bluff_private.bluff_tv_snapshot(uuid) from public,anon,authenticated;
create function bluff_private.bluff_tv(action text, tv_token text default '', pair_code text default '', room_code text default '', seat_token text default '') returns jsonb
language plpgsql security definer set search_path=pg_catalog,bluff_private as $$
declare h bytea; pair bluff_tv_pairings%rowtype; rm bluff_rooms%rowtype; p bluff_players%rowtype; c text; alphabet constant text:='ACDEFHJKMNPRTUVWXY34679'; i int; attempt int; bytes bytea; attempt_count int;
begin
 if action in ('pair','revoke') then
 -- Only the current host, with the correct seat token and account where applicable, can connect or revoke displays.
 if seat_token is null or seat_token !~ '^[a-f0-9]{64}$' then raise exception 'Invalid seat credential'; end if;
 select * into rm from bluff_rooms where code=upper(trim(room_code)) for update;
 if not found or rm.host_id is null then raise exception 'Room unavailable';end if;
 select * into p from bluff_players where id=rm.host_id and room_id=rm.id and not departed and token_hash=sha256(convert_to(seat_token,'UTF8'));
 if not found or (p.user_id is not null and p.user_id is distinct from auth.uid()) then raise exception 'Host only';end if;
 if action='revoke' then delete from bluff_tv_pairings where room_id=rm.id;return jsonb_build_object('revoked',true);end if;
 insert into bluff_tv_attempts(room_id,window_start,attempts) values(rm.id,clock_timestamp(),1)
 on conflict(room_id) do update set attempts=case when bluff_tv_attempts.window_start<clock_timestamp()-interval '5 minutes' then 1 else least(bluff_tv_attempts.attempts+1,100) end,
 window_start=case when bluff_tv_attempts.window_start<clock_timestamp()-interval '5 minutes' then clock_timestamp() else bluff_tv_attempts.window_start end returning attempts into attempt_count;
 if attempt_count>10 then return jsonb_build_object('error','Too many pairing attempts. Try again in five minutes.');end if;
 if (select count(*) from bluff_tv_pairings where room_id=rm.id and expires_at>clock_timestamp())>=5 then return jsonb_build_object('error','Five displays are already linked. Disconnect displays first.');end if;
 update bluff_tv_pairings set room_id=rm.id,expires_at=clock_timestamp()+interval '8 hours' where code=upper(trim(pair_code)) and room_id is null and expires_at>clock_timestamp();
 if not found then return jsonb_build_object('error','TV code invalid, expired or already paired.');end if;
 return jsonb_build_object('paired',true);
 end if;
 if action not in ('start','state','disconnect') then raise exception 'Unknown TV action';end if;
 if tv_token is null or tv_token !~ '^[a-f0-9]{64}$' then raise exception 'Invalid TV credential';end if;
 h:=sha256(convert_to(tv_token,'UTF8'));
 -- Serialize same-token starts; never return a player credential or store the raw TV token.
 perform pg_advisory_xact_lock(hashtextextended('bluff_tv:'||encode(h,'hex'),0));
 if action='disconnect' then delete from bluff_tv_pairings where token_hash=h;return jsonb_build_object('disconnected',true);end if;
 select * into pair from bluff_tv_pairings where token_hash=h;
 if action='start' then
 if pair.code is not null and pair.expires_at>clock_timestamp() then
 return jsonb_build_object('pairCode',pair.code,'paired',pair.room_id is not null,'expiresAt',pair.expires_at,'serverNow',clock_timestamp());end if;
 delete from bluff_tv_pairings where expires_at<clock_timestamp();
 for attempt in 1..25 loop
 bytes:=extensions.gen_random_bytes(6);c:='';
 for i in 0..5 loop c:=c||substr(alphabet,1+(get_byte(bytes,i)%length(alphabet)),1);end loop;
 insert into bluff_tv_pairings(code,token_hash) values(c,h) on conflict do nothing returning * into pair;
 if found then return jsonb_build_object('pairCode',pair.code,'paired',false,'expiresAt',pair.expires_at,'serverNow',clock_timestamp());end if;
 end loop;
 raise exception 'Could not create TV code. Try again.';
 end if;
 if pair.code is null or pair.expires_at<=clock_timestamp() then return jsonb_build_object('expired',true);end if;
 if pair.room_id is null then return jsonb_build_object('paired',false,'pairCode',pair.code,'expiresAt',pair.expires_at,'serverNow',clock_timestamp());end if;
 select * into rm from bluff_rooms where id=pair.room_id for update;
 if not found or rm.host_id is null then return jsonb_build_object('expired',true);end if;
 -- Recheck after taking the room lock, in case the host revoked this display.
 if not exists(select 1 from bluff_tv_pairings where token_hash=h and room_id=rm.id and expires_at>clock_timestamp()) then return jsonb_build_object('expired',true);end if;
 if rm.game_id is not null then perform bluff_tick(rm.game_id);end if;
 return bluff_tv_snapshot(rm.id)||jsonb_build_object('paired',true,'expiresAt',pair.expires_at);
end $$;
revoke all on function bluff_private.bluff_tv(text,text,text,text,text) from public,anon,authenticated;
grant execute on function bluff_private.bluff_tv(text,text,text,text,text) to anon,authenticated;
create function public.bluff_tv(action text,tv_token text default '',pair_code text default '',room_code text default '',seat_token text default '') returns jsonb language sql security invoker set search_path=pg_catalog as $$ select bluff_private.bluff_tv(action,tv_token,pair_code,room_code,seat_token) $$;
revoke all on function public.bluff_tv(text,text,text,text,text) from public,anon,authenticated;
grant execute on function public.bluff_tv(text,text,text,text,text) to anon,authenticated;
notify pgrst,'reload schema';
