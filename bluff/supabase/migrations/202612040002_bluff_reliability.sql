-- Realtime invalidation only: no private row contents ever broadcast.
alter table bluff_private.bluff_rooms add column archived_at timestamptz;
create index bluff_rooms_activity_idx on bluff_private.bluff_rooms(updated_at) where archived_at is null;
create function bluff_private.bluff_signal(r uuid,event_name text default 'state') returns void
language plpgsql security definer set search_path=pg_catalog as $$
begin
 -- Public opaque topics support token-based guests, without exposing game data.
 -- If Realtime is unavailable, never fail the actual game transaction.
 if r is not null and event_name in ('state','chat') then
 begin perform realtime.send('{}'::jsonb,event_name,'bluff:'||r::text,false);
 exception when others then null; end;
 end if;
end $$;
revoke all on function bluff_private.bluff_signal(uuid,text) from public,anon,authenticated;
create function bluff_private.bluff_signal_room_change() returns trigger
language plpgsql security definer set search_path=pg_catalog,bluff_private as $$
begin
 if tg_table_name='bluff_rooms' then perform bluff_signal(case when tg_op='DELETE' then old.id else new.id end);
 elsif tg_table_name='playvolt_messages' then
 if tg_op='INSERT' and new.game_key='bluff' then perform bluff_signal(new.room_id,'chat');end if;
 elsif tg_table_name in ('bluff_players','bluff_games') then perform bluff_signal(new.room_id);
 else perform bluff_signal((select room_id from bluff_games where id=new.game_id));
 end if;
 return null;
end $$;
revoke all on function bluff_private.bluff_signal_room_change() from public,anon,authenticated;
create trigger bluff_sync_room after update of host_id,settings,game_id,archived_at on bluff_private.bluff_rooms for each row when (old.host_id is distinct from new.host_id or old.settings is distinct from new.settings or old.game_id is distinct from new.game_id or old.archived_at is distinct from new.archived_at) execute function bluff_private.bluff_signal_room_change();
create trigger bluff_sync_room_deleted after delete on bluff_private.bluff_rooms for each row execute function bluff_private.bluff_signal_room_change();
create trigger bluff_sync_join after insert on bluff_private.bluff_players for each row execute function bluff_private.bluff_signal_room_change();
create trigger bluff_sync_departure after update of departed on bluff_private.bluff_players for each row when (old.departed is distinct from new.departed) execute function bluff_private.bluff_signal_room_change();
create trigger bluff_sync_phase after update of phase on bluff_private.bluff_games for each row when (old.phase is distinct from new.phase) execute function bluff_private.bluff_signal_room_change();
create trigger bluff_sync_clue after insert on bluff_private.bluff_clues for each row execute function bluff_private.bluff_signal_room_change();
create trigger bluff_sync_vote after insert on bluff_private.bluff_votes for each row execute function bluff_private.bluff_signal_room_change();
create trigger bluff_sync_chat after insert on playvolt_private.playvolt_messages for each row when (new.game_key='bluff') execute function bluff_private.bluff_signal_room_change();

CREATE OR REPLACE FUNCTION bluff_private.bluff_room_action(action text, room_code text, seat_token text, payload jsonb DEFAULT '{}'::jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'bluff_private'
AS $function$
declare rm bluff_rooms%rowtype; pl bluff_players%rowtype; gm bluff_games%rowtype; gp bluff_game_players%rowtype; w bluff_words%rowtype; tok bytea; nick text; av text; spec boolean; uid uuid:=auth.uid(); r uuid; p uuid; target uuid; clue_id uuid; rnd integer; n integer; imp_count integer; i integer:=0; item record; assigned text; role_name text; chaos_name text; objective_name text; code_new text; game_id_new uuid; setting jsonb;
begin
 if seat_token is null or seat_token !~ '^[0-9a-f]{64}$' then raise exception 'Invalid seat credential'; end if;
 tok:=sha256(convert_to(seat_token,'UTF8'));
 if action='create' then
 nick:=left(trim(coalesce(payload->>'name','')),20); av:=coalesce(payload->>'emoji','🎭'); spec:=coalesce(payload->'spectator'='true'::jsonb,false);
 if nick='' or char_length(av)>12 then raise exception 'Invalid nickname or avatar'; end if;
 loop
 code_new:=upper(substr(encode(extensions.gen_random_bytes(5),'hex'),1,8));
 insert into bluff_rooms(code,settings) values(code_new,bluff_settings(payload->'settings')) on conflict(code) do nothing returning id into r;
 exit when r is not null;
 end loop;
 insert into bluff_players(room_id,token_hash,nickname,avatar,spectator,user_id) values(r,tok,nick,av,spec,uid) returning id into p;
 update bluff_rooms set host_id=p where id=r;
 return bluff_snapshot(r,p);
 end if;
 select * into rm from bluff_rooms where code=upper(trim(room_code)) for update;
 if not found or rm.archived_at is not null then raise exception 'Room not found or expired'; end if;
 r:=rm.id;
 select * into pl from bluff_players where room_id=r and token_hash=tok and not departed;
 if action='join' and pl.id is null then
 if rm.game_id is not null then raise exception 'Match already started; join when the host returns to the lobby'; end if;
 if (select count(*) from bluff_players where room_id=r and not departed)>=10 then raise exception 'Room full'; end if;
 nick:=left(trim(coalesce(payload->>'name','')),20); av:=coalesce(payload->>'emoji','🎭'); spec:=coalesce(payload->'spectator'='true'::jsonb,false);
 if nick='' or char_length(av)>12 then raise exception 'Invalid nickname or avatar'; end if;
 insert into bluff_players(room_id,token_hash,nickname,avatar,spectator,user_id) values(r,tok,nick,av,spec,uid) returning * into pl;
 end if;
 if pl.id is null or (pl.user_id is not null and pl.user_id is distinct from uid) then raise exception 'Seat not authorized'; end if;
 p:=pl.id;
 if rm.game_id is not null then
 perform bluff_tick(rm.game_id);
 select * into gm from bluff_games where id=rm.game_id;
 select * into gp from bluff_game_players where game_id=gm.id and player_id=p;
 end if;
 if action in ('state','join') then
 if action='join' or rm.updated_at<clock_timestamp()-interval '60 seconds' then update bluff_rooms set updated_at=clock_timestamp() where id=r;end if;
 return bluff_snapshot(r,p);end if;
 if action='leave' then
 update bluff_players set departed=true where id=p;
 update bluff_rooms set updated_at=clock_timestamp() where id=r;
 if rm.host_id=p then update bluff_rooms set host_id=(select id from bluff_players where room_id=r and not departed order by joined_at limit 1) where id=r; end if;
 return jsonb_build_object('left',true);
 end if;
 if action in ('settings','start','lobby') and rm.host_id is distinct from p then raise exception 'Host only'; end if;
 if action='settings' then
 if rm.game_id is not null then raise exception 'Settings locked during a match'; end if;
 update bluff_rooms set settings=bluff_settings(payload) where id=r;
 elsif action='lobby' then
 if gm.phase is distinct from 'reveal' then raise exception 'Finish the round first'; end if;
 update bluff_rooms set game_id=null where id=r;
 elsif action='start' then
 if rm.game_id is not null and gm.phase<>'reveal' then raise exception 'Match already running'; end if;
 select count(*) into n from bluff_players where room_id=r and not departed and not spectator;
 if n<4 or n>10 then raise exception 'Need 4–10 active players'; end if;
 setting:=rm.settings||jsonb_build_object('chaosV2',coalesce(payload->'chaosV2'='true'::jsonb,false));
 select * into w from bluff_words order by random() limit 1;
 imp_count:=case when setting->'roles'='true'::jsonb and n>=7 and random()>.5 then 2 else 1 end;
 if setting->'chaos'='true'::jsonb then
 if setting->'chaosV2'='true'::jsonb then chaos_name:=(array['swap_clues','reveal_first_letter','everyone_lies','quick_debate','mute_player','blind_round'])[1+floor(random()*6)::int];
 elsif random()>.4 then chaos_name:=(array['swap_clues','reveal_first_letter','everyone_lies','double_votes','mute_player','blind_round'])[1+floor(random()*6)::int];end if;
 end if;
 insert into bluff_games(room_id,word,settings,phase,deadline,chaos) values(r,w.word,setting,'role',clock_timestamp()+interval '10 seconds',chaos_name) returning id into game_id_new;
 for item in select id from bluff_players where room_id=r and not departed and not spectator order by random() loop
 i:=i+1;role_name:='crewmate';assigned:=w.word;objective_name:=null;
 if i<=imp_count then role_name:='imposter';assigned:=null;
 elsif i=imp_count+1 and setting->'roles'='true'::jsonb and setting->'variants'='true'::jsonb and random()>.6 then role_name:='confused';assigned:=w.variants[1+floor(random()*array_length(w.variants,1))::int];
 elsif i=imp_count+2 and setting->'roles'='true'::jsonb and random()>.7 then role_name:='detective'; end if;
 if setting->'objectives'='true'::jsonb and setting->'chaosV2'<>'true'::jsonb and random()>.5 then objective_name:=(array['Act suspicious without getting voted out','Convince others to vote out the host','Give a misleading clue','Say as little as possible','Be the first person to accuse someone'])[1+floor(random()*5)::int]; end if;
 insert into bluff_game_players(game_id,player_id,role,assigned_word,objective) values(game_id_new,item.id,role_name,assigned,objective_name);
 end loop;
 if chaos_name='mute_player' then update bluff_game_players set muted=true where game_id=game_id_new and player_id=(select player_id from bluff_game_players where game_id=game_id_new order by random() limit 1); end if;
 if setting->'objectives'='true'::jsonb and setting->'chaosV2'='true'::jsonb then
 update bluff_game_players set objective=(array['Cast your vote and receive no votes','Cast your vote and receive at least one vote','Submit both clues and cast your vote'])[1+floor(random()*(case when muted then 2 else 3 end))::int] where game_id=game_id_new;
 end if;
 update bluff_rooms set game_id=game_id_new where id=r;
 else
 if gp.player_id is null then raise exception 'Active player required'; end if;
 -- Bind every mutation to the exact round and phase seen by the client; stale retries cannot hit the next round.
 if payload->>'gameId' is distinct from gm.id::text or payload->>'phase' is distinct from gm.phase then raise exception 'Phase changed; refresh'; end if;
 if action='clue' then
 if gm.phase not in ('clue1','clue2') or gp.muted then raise exception 'Clue unavailable'; end if;
 nick:=trim(coalesce(payload->>'text',''));if char_length(nick) not between 1 and 80 then raise exception 'Clue must be 1–80 characters';end if;
 rnd:=case when gm.phase='clue1' then 1 else 2 end;
 if not exists(select 1 from bluff_clues where game_id=gm.id and player_id=p and round=rnd) then
 select bluff_clue_error(gp.assigned_word,gp.role,gm.chaos,gp.objective,nick,(select clue from bluff_clues where game_id=gm.id and player_id=p and round=1 and rnd=2)) into objective_name;
 if objective_name is not null then raise exception '%',objective_name;end if;
 end if;
 insert into bluff_clues(game_id,player_id,round,clue) values(gm.id,p,rnd,nick) on conflict(game_id,player_id,round) do nothing;
 elsif action='vote' then
 if gm.phase<>'vote' then raise exception 'Voting closed'; end if;
 target:=(payload->>'target')::uuid;
 if target is null or target=p or not exists(select 1 from bluff_game_players where game_id=gm.id and player_id=target) then raise exception 'Invalid target'; end if;
 insert into bluff_votes(game_id,player_id,target_id) values(gm.id,p,target) on conflict do nothing;
 elsif action='peek' then
 if gp.role<>'imposter' or gm.phase not in ('review','review2') or gm.deadline-clock_timestamp()>interval '12 seconds' or gm.deadline<=clock_timestamp() then raise exception 'Reveal unavailable'; end if;
 clue_id:=(payload->>'clue')::uuid; rnd:=case when gm.phase='review' then 1 else 2 end;
 if not exists(select 1 from bluff_clues c where c.id=clue_id and c.game_id=gm.id and c.round=rnd and c.player_id<>p) then raise exception 'Invalid clue'; end if;
 insert into bluff_peeks(game_id,player_id,clue_id,ready_at) values(gm.id,p,clue_id,clock_timestamp()+interval '4 seconds') on conflict do nothing;
 elsif action='guess' then
 if gm.phase<>'guess' or gp.role<>'imposter' then raise exception 'Guess unavailable'; end if;
 nick:=trim(coalesce(payload->>'text',''));if char_length(nick)>80 then raise exception 'Guess too long';end if;
 insert into bluff_guesses(game_id,player_id,guess) values(gm.id,p,nick) on conflict do nothing;
 else raise exception 'Unknown room action';
 end if;
 perform bluff_tick(gm.id);
 end if;
 update bluff_rooms set updated_at=clock_timestamp() where id=r;
 return bluff_snapshot(r,p);
end $function$;

CREATE OR REPLACE FUNCTION bluff_private.bluff_snapshot(r uuid, p uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog', 'bluff_private'
AS $function$
declare rm bluff_rooms%rowtype; gm bluff_games%rowtype; me bluff_game_players%rowtype; pk bluff_peeks%rowtype; players jsonb; clues jsonb:='[]'; results jsonb:='[]'; own jsonb; rnd integer; ct integer:=0; required_count integer:=0;
begin
 select * into rm from bluff_rooms where id=r;
 select coalesce(jsonb_agg(jsonb_build_object('id',pl.id,'name',pl.nickname,'emoji',pl.avatar,'spectator',pl.spectator,'host',pl.id=rm.host_id,'total',coalesce((select sum(s.base+s.bonus+s.mission) from bluff_scores s join bluff_games g on g.id=s.game_id where g.room_id=r and s.player_id=pl.id),0)) order by pl.joined_at),'[]') into players from bluff_players pl where pl.room_id=r and (not pl.departed or exists(select 1 from bluff_game_players gp where gp.game_id=rm.game_id and gp.player_id=pl.id));
 if rm.game_id is null then return jsonb_build_object('code',rm.code,'syncTopic','bluff:'||rm.id::text,'me',p,'host',rm.host_id=p,'settings',rm.settings,'phase','lobby','players',players,'serverNow',clock_timestamp()); end if;
 select * into gm from bluff_games where id=rm.game_id;
 select * into me from bluff_game_players where game_id=gm.id and player_id=p;
 select * into pk from bluff_peeks where game_id=gm.id and player_id=p;
 rnd:=case when gm.phase in ('clue2','review2') then 2 else 1 end;
 if gm.phase in ('clue1','clue2') then
 select count(*) into ct from bluff_clues c where c.game_id=gm.id and c.round=rnd;
 select count(*) into required_count from bluff_game_players gp where gp.game_id=gm.id and not gp.muted;
 elsif gm.phase='vote' then
 select count(*) into ct from bluff_votes v where v.game_id=gm.id;
 select count(*) into required_count from bluff_game_players gp where gp.game_id=gm.id;
 elsif gm.phase='guess' then
 select count(*) into ct from bluff_guesses gg where gg.game_id=gm.id;
 select count(*) into required_count from bluff_game_players gp where gp.game_id=gm.id and gp.role='imposter';
 end if;
 -- The pair swap is applied server-side, with the same stable ordering for all viewers.
 with ranked as (select c.*,row_number() over(partition by c.round order by c.created_at,c.id) as rn from bluff_clues c where c.game_id=gm.id),
 display as (select c.*,case when gm.chaos='swap_clues' and c.rn in (1,2) then coalesce((select x.clue from ranked x where x.round=c.round and x.rn=3-c.rn),c.clue) else c.clue end as shown from ranked c)
 select coalesce(jsonb_agg(jsonb_build_object('id',c.id,'round',c.round,'author',case when gm.chaos='blind_round' then null else c.player_id end,'own',c.player_id=p,'text',case when me.role is distinct from 'imposter' or c.player_id=p or (pk.clue_id=c.id and pk.ready_at<=clock_timestamp()) or gm.phase='reveal' then c.shown else null end,'pending',coalesce(pk.clue_id=c.id and pk.ready_at>clock_timestamp(),false)) order by c.round,c.rn),'[]') into clues
 from display c where (c.round=1 and gm.phase in ('review','clue2','review2','discussion','vote','guess','reveal')) or (c.round=2 and gm.phase in ('review2','discussion','vote','guess','reveal'));
 own:=case when me.player_id is null then null else jsonb_build_object('role',me.role,'word',me.assigned_word,'muted',me.muted,'objective',me.objective,'submitted',exists(select 1 from bluff_clues where game_id=gm.id and player_id=p and round=rnd),'voted',exists(select 1 from bluff_votes where game_id=gm.id and player_id=p),'guessed',exists(select 1 from bluff_guesses where game_id=gm.id and player_id=p),'peekUsed',pk.player_id is not null) end;
 if gm.phase='reveal' then
 select coalesce(jsonb_agg(jsonb_build_object('id',gp.player_id,'role',gp.role,'base',s.base,'bonus',s.bonus,'points',s.base+s.bonus+s.mission,'mission',s.mission,'objective',gp.objective,'votedFor',v.target_id,'votes',(select count(*)*(case when gm.chaos='double_votes' then 2 else 1 end) from bluff_votes vv where vv.game_id=gm.id and vv.target_id=gp.player_id))),'[]') into results from bluff_game_players gp join bluff_scores s on s.game_id=gp.game_id and s.player_id=gp.player_id left join bluff_votes v on v.game_id=gp.game_id and v.player_id=gp.player_id where gp.game_id=gm.id;
 end if;
 return jsonb_build_object('code',rm.code,'syncTopic','bluff:'||rm.id::text,'me',p,'host',rm.host_id=p,'settings',gm.settings,'phase',gm.phase,'gameId',gm.id,'players',players,'own',own,'deadline',gm.deadline,'serverNow',clock_timestamp(),'chaos',gm.chaos,'letter',case when gm.chaos='reveal_first_letter' then left(gm.word,1) else null end,'count',ct,'required',required_count,'clues',clues,'results',results,'word',case when gm.phase='reveal' then gm.word else null end);
end $function$;

CREATE OR REPLACE FUNCTION bluff_private.bluff_tv_snapshot(r uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog', 'bluff_private'
AS $function$
declare rm bluff_rooms%rowtype; gm bluff_games%rowtype; roster jsonb; results jsonb:='[]'; clues jsonb:='[]'; n integer:=0; needed integer:=0; rnd integer; data jsonb;
begin
 select * into rm from bluff_rooms where id=r;
 select coalesce(jsonb_agg(jsonb_build_object('id',pl.id,'name',pl.nickname,'emoji',pl.avatar,'spectator',pl.spectator,'host',pl.id=rm.host_id,'total',coalesce((select sum(s.base+s.bonus+s.mission) from bluff_scores s join bluff_games g on g.id=s.game_id where g.room_id=r and s.player_id=pl.id),0)) order by pl.joined_at),'[]') into roster
 from bluff_players pl where pl.room_id=r and (not pl.departed or exists(select 1 from bluff_game_players gp where gp.game_id=rm.game_id and gp.player_id=pl.id));
 if rm.game_id is null then return jsonb_build_object('code',rm.code,'syncTopic','bluff:'||rm.id::text,'phase','lobby','players',roster,'serverNow',clock_timestamp());end if;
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
 select coalesce(jsonb_agg(jsonb_build_object('id',x->'id','role',x->'role','points',x->'points','base',x->'base','bonus',x->'bonus','mission',x->'mission','objective',x->'objective','votes',x->'votes')),'[]') into results from jsonb_array_elements(data->'results') x;
 select coalesce(jsonb_agg(jsonb_build_object('round',x->'round','author',x->'author','text',x->'text')),'[]') into clues from jsonb_array_elements(data->'clues') x;
 end if;
 return jsonb_build_object('code',rm.code,'syncTopic','bluff:'||rm.id::text,'gameId',gm.id,'chaos',gm.chaos,'phase',gm.phase,'deadline',gm.deadline,'serverNow',clock_timestamp(),'players',roster,'count',n,'required',needed,'results',results,'clues',clues,'word',case when gm.phase='reveal' then gm.word else null end);
end $function$;

CREATE OR REPLACE FUNCTION bluff_private.bluff_tick(g uuid)
 RETURNS void
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog', 'bluff_private'
AS $function$
declare gm bluff_games%rowtype; next_phase text; duration integer; complete boolean; n timestamptz; anchor timestamptz; rnd integer;
begin
 loop
 select * into gm from bluff_games where id=g;
 exit when not found or gm.phase='reveal';
 n:=clock_timestamp(); complete:=false;
 if gm.phase in ('clue1','clue2') then
 rnd:=case when gm.phase='clue1' then 1 else 2 end;
 select not exists(select 1 from bluff_game_players gp where gp.game_id=g and not gp.muted and exists(select 1 from bluff_players p where p.id=gp.player_id and not p.departed) and not exists(select 1 from bluff_clues c where c.game_id=g and c.player_id=gp.player_id and c.round=rnd)) into complete;
 elsif gm.phase='vote' then
 select not exists(select 1 from bluff_game_players gp where gp.game_id=g and exists(select 1 from bluff_players p where p.id=gp.player_id and not p.departed) and not exists(select 1 from bluff_votes v where v.game_id=g and v.player_id=gp.player_id)) into complete;
 elsif gm.phase='guess' then
 select not exists(select 1 from bluff_game_players gp where gp.game_id=g and gp.role='imposter' and exists(select 1 from bluff_players p where p.id=gp.player_id and not p.departed) and not exists(select 1 from bluff_guesses gg where gg.game_id=g and gg.player_id=gp.player_id)) into complete;
 end if;
 exit when not complete and n<gm.deadline;
 if gm.phase='guess' then perform bluff_finish(g); exit; end if;
 anchor:=case when complete and n<gm.deadline then n else gm.deadline end;
 next_phase:=case gm.phase when 'role' then 'clue1' when 'clue1' then 'review' when 'review' then 'clue2' when 'clue2' then 'review2' when 'review2' then 'discussion' when 'discussion' then 'vote' when 'vote' then 'guess' end;
 duration:=case next_phase when 'clue1' then 60 when 'review' then 20 when 'clue2' then 60 when 'review2' then 20 when 'discussion' then case when gm.chaos='quick_debate' then 45 else 90 end when 'vote' then 30 when 'guess' then 30 end;
 update bluff_games set phase=next_phase,deadline=anchor+make_interval(secs=>duration) where id=g;
 end loop;
end $function$;

CREATE OR REPLACE FUNCTION bluff_private.bluff_chat_context(room_code text, seat_token text, writing boolean)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog', 'bluff_private'
AS $function$
declare rm bluff_rooms%rowtype; p bluff_players%rowtype; gm bluff_games%rowtype; stage text; allowed boolean; uid uuid:=auth.uid();
begin
 if seat_token is null or seat_token !~ '^[0-9a-f]{64}$' then raise exception 'Invalid seat credential';end if;
 if writing then select * into rm from bluff_rooms where code=upper(trim(room_code)) for update;
 else select * into rm from bluff_rooms where code=upper(trim(room_code));end if;
 if rm.id is null or rm.archived_at is not null then raise exception 'Room not found or expired';end if;
 select * into p from bluff_players where room_id=rm.id and token_hash=sha256(convert_to(seat_token,'UTF8')) and not departed;
 if p.id is null or (p.user_id is not null and p.user_id is distinct from uid) then raise exception 'Seat not authorized';end if;
 if rm.game_id is not null then
 select * into gm from bluff_games where id=rm.game_id;
 stage:=gm.phase;
 else stage:='lobby';end if;
 allowed:=coalesce(stage in ('lobby','discussion') and (gm.deadline is null or gm.deadline>clock_timestamp()),false);
 return jsonb_build_object('roomId',rm.id,'matchId',rm.game_id,'seatId',p.id,'name',p.nickname,'avatar',p.avatar,'phase',stage,'enabled',allowed,'canSend',allowed and not (p.spectator and stage='discussion'));
end $function$;
-- Abandonment is a room-level inactivity decision, never a transient disconnect.
-- Keep ranked history and all its foreign keys. Close those rooms permanently;
-- discard only rooms with no ranked results. No account or ranking deletions.
create function bluff_private.bluff_cleanup_rooms() returns void
language plpgsql security definer set search_path=pg_catalog,bluff_private as $$
declare rid uuid;
begin
 for rid in select r.id from bluff_rooms r where r.archived_at is null and (r.updated_at<clock_timestamp()-interval '2 hours' or (r.host_id is null and not exists(select 1 from bluff_players p where p.room_id=r.id and not p.departed))) order by r.updated_at limit 100 for update skip locked
 loop
 perform playvolt_private.playvolt_clear_room_messages('bluff',rid);
 if exists(select 1 from bluff_ranked_results rr join bluff_games g on g.id=rr.game_id where g.room_id=rid) then
 update bluff_players set departed=true where room_id=rid and not departed;
 update bluff_rooms set archived_at=clock_timestamp(),host_id=null,game_id=null where id=rid;
 delete from bluff_tv_pairings where room_id=rid;
 delete from bluff_tv_attempts where room_id=rid;
 else
 delete from bluff_rooms where id=rid;
 end if;
 end loop;
end $$;
revoke all on function bluff_private.bluff_cleanup_rooms() from public,anon,authenticated;
select cron.schedule('bluff-room-cleanup','*/10 * * * *','select bluff_private.bluff_cleanup_rooms()');
notify pgrst,'reload schema';
