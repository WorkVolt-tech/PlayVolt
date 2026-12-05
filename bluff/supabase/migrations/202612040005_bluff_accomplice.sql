-- Accomplice mode: same room/phase machinery; private ally selection.
alter table bluff_private.bluff_game_players drop constraint bluff_game_players_role_check,
 add constraint bluff_game_players_role_check check(role in ('imposter','crewmate','confused','detective','accomplice'));
alter table bluff_private.bluff_ranked_results drop constraint bluff_ranked_results_role_check,
 add constraint bluff_ranked_results_role_check check(role in ('imposter','crewmate','confused','detective','accomplice'));
create table bluff_private.bluff_ally_identifications(
 game_id uuid not null, player_id uuid not null,target_id uuid not null,
 primary key(game_id,player_id),check(player_id<>target_id),
 foreign key(game_id,player_id) references bluff_private.bluff_game_players(game_id,player_id) on delete cascade,
 foreign key(game_id,target_id) references bluff_private.bluff_game_players(game_id,player_id) on delete cascade
);
alter table bluff_private.bluff_ally_identifications enable row level security;
revoke all on bluff_private.bluff_ally_identifications from public,anon,authenticated;
-- One anonymous, private signal per helper per match. Not room chat.
create table bluff_private.bluff_secret_signals(
 game_id uuid not null, player_id uuid not null,target_id uuid not null,clue text not null check(char_length(clue) between 1 and 80),
 primary key(game_id,player_id),check(player_id<>target_id),
 foreign key(game_id,player_id) references bluff_private.bluff_game_players(game_id,player_id) on delete cascade,
 foreign key(game_id,target_id) references bluff_private.bluff_game_players(game_id,player_id) on delete cascade
);
alter table bluff_private.bluff_secret_signals enable row level security;
revoke all on bluff_private.bluff_secret_signals from public,anon,authenticated;
-- Strictly fewer votes than EACH innocent earns two points; zero votes earns
-- one further point only when the strict comparison succeeds. No ballots = no bonus.
create function bluff_private.bluff_ally_bonus(g uuid, imp uuid) returns integer
 language sql stable set search_path=pg_catalog,bluff_private as $$
 with counts as (
 select gp.player_id,gp.role,count(v.player_id)::integer as votes
 from bluff_game_players gp left join bluff_votes v on v.game_id=gp.game_id and v.target_id=gp.player_id
 where gp.game_id=g group by gp.player_id,gp.role
 ), target as (select votes from counts where player_id=imp and role='imposter')
 select coalesce((select case when exists(select 1 from counts where role not in ('imposter','accomplice'))
 and not exists(select 1 from counts c where c.role not in ('imposter','accomplice') and c.votes<=target.votes)
 then 2+case when target.votes=0 then 1 else 0 end else 0 end from target),0)
 $$;
revoke all on function bluff_private.bluff_ally_bonus(uuid,uuid) from public,anon,authenticated;
CREATE OR REPLACE FUNCTION bluff_private.bluff_settings(p jsonb)
 RETURNS jsonb
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO 'pg_catalog'
AS $function$
select case when p->'accomplice'='true'::jsonb then jsonb_build_object('accomplice',true,'chaos',false,'roles',false,'variants',false,'objectives',false,'wordAssist',coalesce(p->'wordAssist'<>'false'::jsonb,true)) else jsonb_build_object('chaos',coalesce(p->'chaos'='true'::jsonb,false),'roles',coalesce(p->'roles'='true'::jsonb,false),'variants',coalesce(p->'variants'='true'::jsonb,false),'objectives',coalesce(p->'objectives'='true'::jsonb,false),'wordAssist',coalesce(p->'wordAssist'<>'false'::jsonb,true)) end
$function$;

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
 if pl.id is null and exists(select 1 from bluff_players x where x.room_id=r and x.kicked_at is not null and ((x.token_hash=tok and (x.user_id is null or x.user_id=uid)) or (action='join' and uid is not null and x.user_id=uid))) then raise exception 'Removed by host';end if;
 if action='join' and pl.id is null then
 if rm.join_locked then raise exception 'Room is locked by the host';end if;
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
 if action in ('settings','start','lobby','host_lock','host_mute','host_kick','host_transfer','host_timers') and rm.host_id is distinct from p then raise exception 'Host only'; end if;
 if action='host_lock' then
 if jsonb_typeof(payload->'locked') is distinct from 'boolean' then raise exception 'Invalid lock setting';end if;
 update bluff_rooms set join_locked=(payload->>'locked')::boolean where id=r;
 elsif action='host_timers' then
 if rm.game_id is not null then raise exception 'Return to the lobby to change timers';end if;
 update bluff_rooms set settings=rm.settings||jsonb_build_object('timers',bluff_timer_settings(payload->'timers',true)) where id=r;
 elsif action in ('host_mute','host_kick','host_transfer') then
 target:=(payload->>'target')::uuid;
 if target is null or target=p or not exists(select 1 from bluff_players x where x.id=target and x.room_id=r and not x.departed) then raise exception 'Choose another current room member';end if;
 if action='host_mute' then
 if jsonb_typeof(payload->'muted') is distinct from 'boolean' then raise exception 'Invalid mute setting';end if;
 update bluff_players set chat_muted=(payload->>'muted')::boolean where id=target;
 elsif action='host_transfer' then
 if exists(select 1 from bluff_players x where x.id=target and x.spectator) then raise exception 'Choose an active player as host';end if;
 update bluff_rooms set host_id=target where id=r;
 else
 if gm.phase is not null and gm.phase<>'reveal' and exists(select 1 from bluff_game_players x where x.game_id=gm.id and x.player_id=target) then raise exception 'Active players can only be removed between rounds';end if;
 update bluff_players set departed=true,kicked_at=clock_timestamp() where id=target;
 end if;
 elsif action='settings' then
 if rm.game_id is not null then raise exception 'Settings locked during a match'; end if;
 update bluff_rooms set settings=bluff_settings(payload)||jsonb_build_object('timers',bluff_timer_settings(rm.settings->'timers',false)) where id=r;
 elsif action='lobby' then
 if gm.phase is distinct from 'reveal' then raise exception 'Finish the round first'; end if;
 update bluff_rooms set game_id=null where id=r;
 elsif action='start' then
 if rm.game_id is not null and gm.phase<>'reveal' then raise exception 'Match already running'; end if;
 select count(*) into n from bluff_players where room_id=r and not departed and not spectator;
 if n<4 or n>10 then raise exception 'Need 4–10 active players'; end if;
 if rm.settings->'accomplice'='true'::jsonb then
 if n<5 then raise exception 'Accomplice requires 5–10 active players';end if;
 if payload->'accompliceV1' is distinct from 'true'::jsonb then raise exception 'Update Bluff to play Accomplice';end if;
 end if;
 setting:=rm.settings||jsonb_build_object('chaosV2',coalesce(payload->'chaosV2'='true'::jsonb,false),'timers',bluff_timer_settings(rm.settings->'timers',false));
 select * into w from bluff_words order by random() limit 1;
 imp_count:=case when setting->'roles'='true'::jsonb and n>=7 and random()>.5 then 2 else 1 end;
 if setting->'chaos'='true'::jsonb then
 if setting->'chaosV2'='true'::jsonb then chaos_name:=(array['swap_clues','reveal_first_letter','everyone_lies','quick_debate','mute_player','blind_round'])[1+floor(random()*6)::int];
 elsif random()>.4 then chaos_name:=(array['swap_clues','reveal_first_letter','everyone_lies','double_votes','mute_player','blind_round'])[1+floor(random()*6)::int];end if;
 end if;
 insert into bluff_games(room_id,word,settings,phase,deadline,chaos) values(r,w.word,setting,'role',clock_timestamp()+make_interval(secs=>(setting->'timers'->>'role')::int),chaos_name) returning id into game_id_new;
 for item in select id from bluff_players where room_id=r and not departed and not spectator order by random() loop
 i:=i+1;role_name:='crewmate';assigned:=w.word;objective_name:=null;
 if i<=imp_count then role_name:='imposter';assigned:=null;
 elsif setting->'accomplice'='true'::jsonb and i=2 then role_name:='accomplice';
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
 elsif action='secret_signal' then
 if gp.role<>'accomplice' or gm.phase<>'review2' or gm.deadline<=clock_timestamp() then raise exception 'Secret Signal is available to the Accomplice during the second clue review only';end if;
 target:=(payload->>'target')::uuid;
 if target is null or target=p or not exists(select 1 from bluff_game_players x join bluff_players bp on bp.id=x.player_id where x.game_id=gm.id and x.player_id=target and not bp.departed) then raise exception 'Choose another active player';end if;
 nick:=trim(coalesce(payload->>'text',''));
 objective_name:=bluff_clue_error(gp.assigned_word,gp.role,null,null,nick,null);
 if objective_name is not null then raise exception '%',objective_name;end if;
 insert into bluff_secret_signals(game_id,player_id,target_id,clue) values(gm.id,p,target,nick) on conflict do nothing;
 if not exists(select 1 from bluff_secret_signals x where x.game_id=gm.id and x.player_id=p and x.target_id=target and x.clue=nick) then raise exception 'Secret Signal already sent';end if;
 elsif action='identify_ally' then
 if gp.role<>'accomplice' or gm.phase<>'discussion' or gm.deadline<=clock_timestamp() then raise exception 'Ally identification is available to the Accomplice during discussion only';end if;
 target:=(payload->>'target')::uuid;
 if target is null or target=p or not exists(select 1 from bluff_game_players x where x.game_id=gm.id and x.player_id=target) then raise exception 'Choose another active player';end if;
 insert into bluff_ally_identifications(game_id,player_id,target_id) values(gm.id,p,target) on conflict do nothing;
 if not exists(select 1 from bluff_ally_identifications x where x.game_id=gm.id and x.player_id=p and x.target_id=target) then raise exception 'Ally identification already locked';end if;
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

CREATE OR REPLACE FUNCTION bluff_private.bluff_finish(g uuid)
 RETURNS void
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog', 'bluff_private'
AS $function$
declare correct_count integer; fooled_count integer;
begin
 select count(*) filter(where target.role='imposter'),count(*) filter(where target.role<>'imposter')
 into correct_count,fooled_count
 from bluff_votes v join bluff_game_players voter on voter.game_id=v.game_id and voter.player_id=v.player_id
 join bluff_game_players target on target.game_id=v.game_id and target.player_id=v.target_id
 where v.game_id=g and voter.role not in ('imposter','accomplice');
 insert into bluff_scores(game_id,player_id,base,bonus,mission)
 select gp.game_id,gp.player_id,
 case when gp.role='imposter' then fooled_count when gp.role='accomplice' then case when ally.role='imposter' then 1 else 0 end when target.role='imposter' then 1 else 0 end,
 case when gp.role='imposter' then case when bluff_guess_matches(gm.word,gg.guess) then 1 else 0 end
 when gp.role='accomplice' then case when ally.role='imposter' then bluff_ally_bonus(gp.game_id,ally.player_id) else 0 end
 when target.role='imposter' and correct_count=1 then 2 else 0 end,
 case when gp.role='accomplice' then case when ally.role='imposter' and exists(
 select 1 from bluff_secret_signals ss join bluff_game_players receiver on receiver.game_id=ss.game_id and receiver.player_id=ss.target_id
 join bluff_guesses sg on sg.game_id=ss.game_id and sg.player_id=ss.target_id
 where ss.game_id=gp.game_id and ss.player_id=gp.player_id and receiver.role='imposter' and bluff_guess_matches(gm.word,sg.guess)
 ) then 1 else 0 end else bluff_mission_points(gp.game_id,gp.player_id,gp.objective) end
 from bluff_game_players gp join bluff_games gm on gm.id=gp.game_id
 left join bluff_votes v on v.game_id=gp.game_id and v.player_id=gp.player_id
 left join bluff_game_players target on target.game_id=v.game_id and target.player_id=v.target_id
 left join bluff_guesses gg on gg.game_id=gp.game_id and gg.player_id=gp.player_id
 left join bluff_ally_identifications ai on ai.game_id=gp.game_id and ai.player_id=gp.player_id
 left join bluff_game_players ally on ally.game_id=ai.game_id and ally.player_id=ai.target_id
 where gp.game_id=g on conflict do nothing;
 update bluff_games set phase='reveal',deadline=null where id=g;
end $function$;

CREATE OR REPLACE FUNCTION bluff_private.bluff_snapshot(r uuid, p uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog', 'bluff_private'
AS $function$
declare rm bluff_rooms%rowtype; gm bluff_games%rowtype; me bluff_game_players%rowtype; pk bluff_peeks%rowtype; players jsonb; clues jsonb:='[]'; results jsonb:='[]'; own jsonb; rnd integer; ct integer:=0; required_count integer:=0;
begin
 select * into rm from bluff_rooms where id=r;
 select coalesce(jsonb_agg(jsonb_build_object('id',pl.id,'name',pl.nickname,'emoji',pl.avatar,'spectator',pl.spectator,'departed',pl.departed,'chatMuted',pl.chat_muted,'host',pl.id=rm.host_id,'total',coalesce((select sum(s.base+s.bonus+s.mission) from bluff_scores s join bluff_games g on g.id=s.game_id where g.room_id=r and s.player_id=pl.id),0)) order by pl.joined_at),'[]') into players from bluff_players pl where pl.room_id=r and (not pl.departed or exists(select 1 from bluff_game_players gp where gp.game_id=rm.game_id and gp.player_id=pl.id));
 if rm.game_id is null then return jsonb_build_object('code',rm.code,'locked',rm.join_locked,'syncTopic','bluff:'||rm.id::text,'me',p,'host',rm.host_id=p,'settings',rm.settings,'phase','lobby','players',players,'serverNow',clock_timestamp()); end if;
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
 if me.role='accomplice' then own:=own||jsonb_build_object('allyTarget',(select target_id from bluff_ally_identifications where game_id=gm.id and player_id=p),'signalTarget',(select target_id from bluff_secret_signals where game_id=gm.id and player_id=p));end if;
 if me.player_id is not null and gm.phase in ('review2','discussion','vote','guess') then
 own:=own||jsonb_build_object('incomingSignal',(select clue from bluff_secret_signals where game_id=gm.id and target_id=p limit 1));
 end if;
 if gm.phase='reveal' then
 select coalesce(jsonb_agg(jsonb_build_object('id',gp.player_id,'role',gp.role,'base',s.base,'bonus',s.bonus,'points',s.base+s.bonus+s.mission,'mission',case when gp.role='accomplice' then 0 else s.mission end,'signalBonus',case when gp.role='accomplice' then s.mission else 0 end,'objective',gp.objective,'votedFor',v.target_id,'allyTarget',case when gp.role='accomplice' then (select target_id from bluff_ally_identifications where game_id=gp.game_id and player_id=gp.player_id) else null end,'votes',(select count(*)*(case when gm.chaos='double_votes' then 2 else 1 end) from bluff_votes vv where vv.game_id=gm.id and vv.target_id=gp.player_id))),'[]') into results from bluff_game_players gp join bluff_scores s on s.game_id=gp.game_id and s.player_id=gp.player_id left join bluff_votes v on v.game_id=gp.game_id and v.player_id=gp.player_id where gp.game_id=gm.id;
 end if;
 return jsonb_build_object('code',rm.code,'locked',rm.join_locked,'syncTopic','bluff:'||rm.id::text,'me',p,'host',rm.host_id=p,'settings',gm.settings,'phase',gm.phase,'gameId',gm.id,'players',players,'own',own,'deadline',gm.deadline,'serverNow',clock_timestamp(),'chaos',gm.chaos,'letter',case when gm.chaos='reveal_first_letter' then left(gm.word,1) else null end,'letterFr',case when gm.chaos='reveal_first_letter' then left(coalesce((select french from bluff_word_translations where word=gm.word),gm.word),1) else null end,'count',ct,'required',required_count,'clues',clues,'results',results,'word',case when gm.phase='reveal' then gm.word else null end);
end $function$;

CREATE OR REPLACE FUNCTION bluff_private.bluff_record_ranked_result()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog', 'bluff_private'
AS $function$
begin
 insert into bluff_ranked_results(game_id,user_id,role,points,correct_accusation,sole_accuser,fooled,correct_guess)
 select new.game_id,p.user_id,gp.role,new.base+new.bonus+new.mission,
 gp.role not in ('imposter','accomplice') and new.base=1,gp.role not in ('imposter','accomplice') and new.bonus=2,
 case when gp.role='imposter' then new.base else 0 end,gp.role='imposter' and new.bonus=1
 from bluff_players p join auth.users u on u.id=p.user_id
 join bluff_game_players gp on gp.player_id=p.id and gp.game_id=new.game_id
 where p.id=new.player_id and not coalesce(u.is_anonymous,false) and not p.spectator
 and (exists(select 1 from bluff_clues c where c.game_id=new.game_id and c.player_id=p.id)
 or exists(select 1 from bluff_votes v where v.game_id=new.game_id and v.player_id=p.id)
 or exists(select 1 from bluff_guesses g where g.game_id=new.game_id and g.player_id=p.id and trim(g.guess)<>''))
 on conflict(game_id,user_id) do nothing;
 return new;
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
 if rm.game_id is null then return jsonb_build_object('code',rm.code,'syncTopic','bluff:'||rm.id::text,'phase','lobby','settings',rm.settings,'players',roster,'serverNow',clock_timestamp());end if;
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
 select coalesce(jsonb_agg(jsonb_build_object('id',x->'id','role',x->'role','points',x->'points','base',x->'base','bonus',x->'bonus','mission',x->'mission','signalBonus',x->'signalBonus','objective',x->'objective','allyTarget',x->'allyTarget','votes',x->'votes')),'[]') into results from jsonb_array_elements(data->'results') x;
 select coalesce(jsonb_agg(jsonb_build_object('round',x->'round','author',x->'author','text',x->'text')),'[]') into clues from jsonb_array_elements(data->'clues') x;
 end if;
 return jsonb_build_object('code',rm.code,'syncTopic','bluff:'||rm.id::text,'gameId',gm.id,'settings',gm.settings,'chaos',gm.chaos,'phase',gm.phase,'deadline',gm.deadline,'serverNow',clock_timestamp(),'players',roster,'count',n,'required',needed,'results',results,'clues',clues,'word',case when gm.phase='reveal' then gm.word else null end);
end $function$;
notify pgrst,'reload schema';
