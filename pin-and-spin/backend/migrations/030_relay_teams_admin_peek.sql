-- Hosts can set Relay teams in the lobby. Admin peek is scoped to the admin's live seat and stage.
alter table public.pin_and_spin_players
  add column if not exists relay_team smallint check (relay_team in (0,1));

drop trigger if exists pin_and_spin_players_signal_relay_team on public.pin_and_spin_players;
create trigger pin_and_spin_players_signal_relay_team after update of relay_team on public.pin_and_spin_players
  for each row when (old.relay_team is distinct from new.relay_team)
  execute function public.pin_and_spin_notify();

create or replace function public.pin_and_spin_relay_lobby_teams(rid uuid)
returns table(id uuid, seat integer, team integer)
language sql stable security invoker set search_path='' as $$
  select p.id,p.seat,coalesce(p.relay_team,((row_number() over(order by p.seat)-1)%2)::integer)
  from public.pin_and_spin_players p where p.room_id=rid and p.active;
$$;
revoke all on function public.pin_and_spin_relay_lobby_teams(uuid) from public,anon,authenticated;
grant execute on function public.pin_and_spin_relay_lobby_teams(uuid) to service_role;

create or replace function public.pin_and_spin_rally_start(rid uuid) returns void
language plpgsql set search_path='' as $$
declare r public.pin_and_spin_rooms; s integer; code integer[]; stamp timestamptz:=clock_timestamp();
begin
 select * into r from public.pin_and_spin_rooms where id=rid;
 for s in 1..4 loop
   if s=1 then
     select array_agg(c) into code from (select c from generate_series(0,5) c order by random() limit 4) x;
   else
     loop
       select array_agg(floor(random()*6)::integer) into code from generate_series(1,case when s=2 then 4 when s=3 then 5 else 6 end);
       exit when s<>2 or (select count(distinct c) from unnest(code) c)<4;
     end loop;
   end if;
   insert into public.pin_and_spin_rally_codes(room_id,puzzle,stage,secret)
     values(rid,r.puzzle,s,code);
 end loop;
 if r.mode='relay' then
   insert into public.pin_and_spin_relay_members(room_id,puzzle,player_id,team,anchor)
   select rid,r.puzzle,p.id,p.team,first_value(p.id) over(partition by p.team order by p.seat)
     from public.pin_and_spin_relay_lobby_teams(rid) p;
 end if;
 insert into public.pin_and_spin_rally_runs(room_id,puzzle,player_id,deadline,started_at)
 select rid,r.puzzle,id,stamp+interval '3 minutes',stamp from public.pin_and_spin_players where room_id=rid and active
 and (r.mode<>'relay' or id in (select anchor from public.pin_and_spin_relay_members where room_id=rid and puzzle=r.puzzle));
 update public.pin_and_spin_rooms set colors=6,slots=4,secret=null,deadline=null,turn_id=null where id=rid;
end; $$;

create or replace function public.pin_and_spin_relay_view(rid uuid,pid uuid,snapshot jsonb)
returns jsonb language plpgsql stable set search_path='' as $$
declare puzzle_no integer := (snapshot->>'puzzle')::integer; teams jsonb; own jsonb; own_team integer;
begin
  if snapshot->>'status'='lobby' then
    return snapshot || jsonb_build_object('teams','[]'::jsonb,'players',coalesce((
      select jsonb_agg(p.value || jsonb_build_object('relayTeam',t.team) order by p.position)
        from jsonb_array_elements(snapshot->'players') with ordinality p(value,position)
        join public.pin_and_spin_relay_lobby_teams(rid) t on t.id=(p.value->>'id')::uuid
    ),'[]'::jsonb));
  end if;
  select team into own_team from public.pin_and_spin_relay_members where room_id=rid and puzzle=puzzle_no and player_id=pid;
  select coalesce(jsonb_agg(jsonb_build_object(
    'id',t.team,'members',t.members,'stage',r.stage,'completed',r.completed,'state',r.state,
    'deadline',r.deadline,'totalGuesses',r.total_guesses,'slots',case r.stage when 3 then 5 when 4 then 6 else 4 end,
    'turnId',case when r.state='racing' then public.pin_and_spin_relay_turn(rid,puzzle_no,r.player_id,r.relay_last_seat) end,
    'guessCount',(select count(*) from public.pin_and_spin_rally_guesses g
      where g.room_id=rid and g.puzzle=puzzle_no and g.player_id=r.player_id and g.stage=r.stage),
    'cluesHidden',not (coalesce(t.team=own_team,false) or snapshot->>'status'='finished'),
    'guesses',case when t.team=own_team or snapshot->>'status'='finished' then coalesce((select jsonb_agg(jsonb_build_object('attempt',g.attempt,'colors',g.colors,'pins',g.pins,'spins',g.spins,'revealed',true) order by g.attempt)
      from public.pin_and_spin_rally_guesses g where g.room_id=rid and g.puzzle=puzzle_no and g.player_id=r.player_id and g.stage=r.stage),'[]'::jsonb) else '[]'::jsonb end
  ) order by t.team),'[]'::jsonb) into teams
  from (select team,anchor,jsonb_agg(player_id) members from public.pin_and_spin_relay_members where room_id=rid and puzzle=puzzle_no group by team,anchor) t
  join public.pin_and_spin_rally_runs r on r.room_id=rid and r.puzzle=puzzle_no and r.player_id=t.anchor;
  own := teams->own_team;
  return snapshot || jsonb_build_object('teams',teams,'team',own_team,'stage',coalesce(own->'stage','1'),
    'slots',coalesce(own->'slots','4'),'colors',6,'deadline',own->'deadline','turnId',own->'turnId',
    'runState',own->'state','answer',null,
    'guesses',coalesce((select jsonb_agg(g || jsonb_build_object('playerId',pid) order by (g->>'attempt')::int)
      from jsonb_array_elements(own->'guesses') g),'[]'::jsonb));
end;
$$;


CREATE OR REPLACE FUNCTION public.pin_and_spin_api(p_action text, p_code text DEFAULT ''::text, p_token text DEFAULT ''::text, p_data jsonb DEFAULT '{}'::jsonb, p_origin_hash text DEFAULT ''::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare
 r public.pin_and_spin_rooms; me public.pin_and_spin_players; target public.pin_and_spin_players; pid uuid; next_player uuid;
 v_token_hash text := encode(sha256(convert_to(p_token,'UTF8')),'hex');
 nickname text := left(btrim(p_data->>'name'),20); choices integer[]; score integer[];
 account_id uuid := nullif(p_data->>'_account_id','')::uuid;
 n integer; lim integer; a integer; is_display boolean := false; result jsonb; v_colors integer; v_slots integer; v_appearance jsonb; v_accent text;
begin
 if p_action not in ('create','join','state','ready','start','guess','leave','replay','display','kick','appearance','relay_team') then raise exception 'Unknown action'; end if;
 if p_action <> 'display' and (p_token is null or p_token !~ '^[a-f0-9]{64}$') then raise exception 'Invalid player session'; end if;
 if account_id is not null and p_action in ('create','join') then
   select left(btrim(p.nickname),20) into nickname from public.profiles p where p.id=account_id;
   if nickname is null or length(nickname)=0 then raise exception 'Your Domino profile is unavailable. Open Dekabess to finish your profile'; end if;
 end if;
 if p_action='create' then
   if nickname is null or length(nickname)<1 then raise exception 'Enter your name'; end if;
   if coalesce(p_data->>'mode','') not in ('classic','reveal','timed-reveal','rush','rally','relay') then raise exception 'Choose a game mode'; end if;
   perform pg_advisory_xact_lock(hashtextextended(p_origin_hash,0));
   if (select count(*) from public.pin_and_spin_rooms where creator_hash=p_origin_hash and created_at>now()-interval '1 hour')>=20 then raise exception 'Too many rooms. Try again later'; end if;
   -- Retrying the same create request returns the existing room, avoiding duplicate rooms.
   select rm.* into r from public.pin_and_spin_rooms rm join public.pin_and_spin_players p on p.room_id=rm.id
     where p.token_hash=v_token_hash and p.active and rm.expires_at>now() and rm.status<>'closed' order by rm.created_at desc limit 1;
   if not found then
     loop
       begin
         insert into public.pin_and_spin_rooms(code,mode,creator_hash)
           values(upper(substr(replace(gen_random_uuid()::text,'-',''),1,6)),p_data->>'mode',p_origin_hash) returning * into r;
         exit;
       exception when unique_violation then null;
       end;
     end loop;
     insert into public.pin_and_spin_players(room_id,token_hash,name,seat,ready)
       values(r.id,v_token_hash,nickname,1,true) returning id into pid;
     update public.pin_and_spin_rooms set host_id=pid where id=r.id;
   end if;
   p_code := r.code;
 end if;
 select * into r from public.pin_and_spin_rooms where code=upper(btrim(p_code)) for update;
 if not found or r.expires_at<now() or r.status='closed' then raise exception 'Room not found or expired'; end if;
 if p_action='display' then
   if p_token is null or p_token<>r.display_token then raise exception 'Invalid display link'; end if;
   is_display := true;
 else
   select * into me from public.pin_and_spin_players where room_id=r.id and pin_and_spin_players.token_hash=v_token_hash;
   if me.kicked then raise exception 'The host removed you from this room'; end if;
   if me.user_id is not null and me.user_id is distinct from account_id then
     raise exception 'ACCOUNT_REQUIRED: Sign in with the Domino account used to join this room';
   end if;
   if account_id is not null and p_action in ('create','join') and exists(
     select 1 from public.pin_and_spin_players p where p.room_id=r.id and p.active and p.user_id=account_id and p.id is distinct from me.id
   ) then raise exception 'This account already has a seat in this room. Return to the original device'; end if;
   if p_action='join' and (me.id is null or not me.active) then
     if r.status<>'lobby' then raise exception 'This game has already started'; end if;
     if nickname is null or length(nickname)<1 then raise exception 'Enter your name'; end if;
     if (select count(*) from public.pin_and_spin_players where room_id=r.id and active)>=10 then raise exception 'This room is full'; end if;
     -- Classic is turn-based, so it is for exactly 2 players (more would make it unfair).
     if r.mode='classic' and (select count(*) from public.pin_and_spin_players where room_id=r.id and active)>=2 then
       raise exception 'Classic is for 2 players and this room is full. Ask for a Reveal or Rush room to play with more friends';
     end if;
     if exists(select 1 from public.pin_and_spin_players where room_id=r.id and active and lower(name)=lower(nickname)) then raise exception 'That name is already taken'; end if;
     if me.id is null then
       insert into public.pin_and_spin_players(room_id,token_hash,name,seat)
       select r.id,v_token_hash,nickname,coalesce(max(seat),0)+1 from public.pin_and_spin_players where room_id=r.id returning * into me;
     else
       update public.pin_and_spin_players set active=true,ready=false,name=nickname where id=me.id returning * into me;
     end if;
   end if;
   if me.id is null or not me.active then raise exception 'Your seat is no longer in this room'; end if;
   if account_id is not null and p_action in ('create','join') then
     update public.pin_and_spin_players set user_id=account_id,name=nickname where id=me.id;
   end if;
   -- A saved account style follows its player into the room. Guests use this device's style.
   if p_action in ('create','join') then
     if account_id is not null then
       select appearance into v_appearance from public.pin_and_spin_cosmetics where user_id=account_id;
     else
       v_appearance := p_data->'appearance';
     end if;
     if account_id is not null then
       v_appearance := public.pin_and_spin_unlocked_cosmetics(v_appearance, account_id);
     else
       v_appearance := public.pin_and_spin_valid_cosmetics(v_appearance, account_id);
     end if;
     v_accent := v_appearance->>'accent';
     if exists(select 1 from public.pin_and_spin_players p where p.room_id=r.id and p.active and p.id<>me.id and p.appearance->>'accent'=v_accent) then
       select color into v_accent from unnest(array['violet','teal','amber','rose','blue','lime','coral','ice','gold','orchid']) color
       where not exists(select 1 from public.pin_and_spin_players p where p.room_id=r.id and p.active and p.id<>me.id and p.appearance->>'accent'=color)
       limit 1;
     end if;
     update public.pin_and_spin_players set appearance=jsonb_set(v_appearance,'{accent}',to_jsonb(v_accent)) where id=me.id;
   end if;
   -- Presence: every request from a player's device counts as a heartbeat.
   update public.pin_and_spin_players set last_seen=clock_timestamp() where id=me.id;
   -- If the host's device has been silent for 60 seconds, hand the room to the next connected player.
   if exists(select 1 from public.pin_and_spin_players where id=r.host_id and (not active or last_seen<clock_timestamp()-interval '60 seconds')) then
     select id into next_player from public.pin_and_spin_players where room_id=r.id and active and last_seen>=clock_timestamp()-interval '60 seconds'
       order by seat limit 1;
     if next_player is not null then update public.pin_and_spin_rooms set host_id=next_player where id=r.id; end if;
   end if;
 end if;
 perform public.pin_and_spin_advance(r.id);
 select * into r from public.pin_and_spin_rooms where id=r.id;
 if p_action='appearance' then
   -- An automatically assigned room accent may be kept, but selecting a new accent
   -- still requires its trophy. All other cosmetic choices are always checked.
   v_accent := coalesce(p_data->'appearance'->>'accent','violet');
   v_appearance := public.pin_and_spin_valid_cosmetics(
     jsonb_set(p_data->'appearance','{accent}','"violet"'::jsonb), account_id);
   if v_accent is distinct from me.appearance->>'accent' then
     perform public.pin_and_spin_valid_cosmetics(jsonb_build_object('accent',v_accent), account_id);
   end if;
   v_appearance := jsonb_set(v_appearance,'{accent}',to_jsonb(v_accent));
   if exists(select 1 from public.pin_and_spin_players p where p.room_id=r.id and p.active and p.id<>me.id and p.appearance->>'accent'=v_appearance->>'accent') then
     raise exception 'That board color is in use in this room. Choose another.';
   end if;
   update public.pin_and_spin_players set appearance=v_appearance where id=me.id;
   if account_id is not null then
     insert into public.pin_and_spin_cosmetics(user_id,appearance) values(account_id,public.pin_and_spin_unlocked_cosmetics(v_appearance, account_id))
       on conflict(user_id) do update set appearance=excluded.appearance;
   end if;
 elsif p_action='relay_team' then
   if r.mode<>'relay' or r.status<>'lobby' or me.id<>r.host_id then
     raise exception 'Only the host can pick teams in the Rally Relay lobby';
   end if;
   if p_data->>'team' is null or p_data->>'team' not in ('0','1','auto') then
     raise exception 'Choose Team Blue, Team Gold, or Auto';
   end if;
   update public.pin_and_spin_players set relay_team=nullif(p_data->>'team','auto')::integer
     where room_id=r.id and id=(p_data->>'playerId')::uuid and active;
   if not found then raise exception 'That player is no longer in the room'; end if;
 elsif p_action='ready' then
   if r.status<>'lobby' then raise exception 'Game has already started'; end if;
   update public.pin_and_spin_players set ready=coalesce((p_data->>'ready')::boolean,false) where id=me.id;
 elsif p_action='replay' then
   if me.id<>r.host_id or r.status<>'finished' then raise exception 'Only the host can start a rematch after the game'; end if;
   update public.pin_and_spin_rooms set status='lobby',secret=null,winners='{}',deadline=null,turn_id=null where id=r.id;
   update public.pin_and_spin_players set ready=(id=r.host_id) where room_id=r.id and active;
 elsif p_action='start' then
   if me.id<>r.host_id or r.status<>'lobby' then raise exception 'Only the host can start from the lobby'; end if;
   select count(*) into n from public.pin_and_spin_players where room_id=r.id and active;
   if n<2 then raise exception 'At least two players are needed'; end if;
   if r.mode='relay' and (select count(distinct t.team) from public.pin_and_spin_relay_lobby_teams(r.id) t)<2 then
     raise exception 'Choose at least one player for each team';
   end if;
   if r.mode='classic' and n>2 then raise exception 'Classic is for 2 players. Remove players, or start a Reveal or Rush room'; end if;
   if exists(select 1 from public.pin_and_spin_players where room_id=r.id and active and not ready) then raise exception 'Wait for everyone to be ready'; end if;
   -- 4 or more players: 8 colors instead of 6, so the code is harder to crack together.
   -- Only when the host's app can show 8 colors ("maxColors": 8): an older app (open from
   -- before this update) keeps 6, so it never gets a code with colors it can't pick.
   v_colors := case when n>3 and coalesce(p_data->>'maxColors','')='8' then 8 else 6 end;
   -- 7-8 players: a 5-ball code; 9 or more: 6 balls. Again only for a host app that can show
   -- them ("maxSlots"); an older app keeps 4.
   v_slots := case when n>=9 and coalesce((p_data->>'maxSlots')::integer,4)>=6 then 6
                   when n>=7 and coalesce((p_data->>'maxSlots')::integer,4)>=5 then 5 else 4 end;
   select array_agg(('x'||substr(replace(gen_random_uuid()::text,'-',''),1,2))::bit(8)::integer % v_colors) into choices from generate_series(1,v_slots);
   select id into next_player from public.pin_and_spin_players where room_id=r.id and active order by seat offset (case when r.mode='classic' then floor(random() * n)::integer else r.starter % n end) limit 1;
   update public.pin_and_spin_rooms set status='playing',secret=choices,colors=v_colors,slots=v_slots,puzzle=puzzle+1,round=case when mode='rush' then 0 else 1 end,starter=starter+1,turn_id=next_player,winners='{}',
     deadline=case when mode='rush' then clock_timestamp()+interval '5 minutes' when mode='timed-reveal' then clock_timestamp()+interval '3 minutes' end where id=r.id;
   if r.mode in ('rally','relay') then perform public.pin_and_spin_rally_start(r.id); end if;
 elsif p_action='guess' and r.mode='relay' then
   perform public.pin_and_spin_relay_guess(r.id,me.id,p_data);
 elsif p_action='guess' and r.mode='rally' then
   perform public.pin_and_spin_rally_guess(r.id,me.id,p_data);
 elsif p_action='guess' then
   -- A late request returns current state without accepting or rolling back deadline advancement.
   if r.status='playing' and (p_data->>'puzzle')::integer=r.puzzle then
     select count(*)+1 into a from public.pin_and_spin_guesses where room_id=r.id and puzzle=r.puzzle and player_id=me.id;
     lim := case when r.mode='rush' then 5 else 4 end;
     if r.mode in ('reveal','timed-reveal') then a:=r.round; end if;
     if (p_data->>'attempt')::integer=a and a<=lim and (r.mode<>'classic' or r.turn_id=me.id)
       and not exists(select 1 from public.pin_and_spin_guesses where room_id=r.id and puzzle=r.puzzle and player_id=me.id and attempt=a) then
       if jsonb_typeof(p_data->'colors')<>'array' or jsonb_array_length(p_data->'colors')<>r.slots then raise exception 'Choose % colors', r.slots; end if;
       select array_agg(value::integer) into choices from jsonb_array_elements_text(p_data->'colors');
       if choices is null or exists(select 1 from unnest(choices) c where c is null or c<0 or c>=r.colors) then raise exception 'Invalid color'; end if;
       score:=public.pin_and_spin_score(r.secret,choices);
       insert into public.pin_and_spin_guesses(room_id,player_id,puzzle,attempt,colors,pins,spins,revealed)
         values(r.id,me.id,r.puzzle,a,choices,score[1],score[2],(r.mode='classic' or (r.mode='rush' and a<=r.round)));
       if r.mode='rush' and score[1]=r.slots then
         -- The room lock makes this the first accepted correct submission.
         update public.pin_and_spin_guesses set revealed=true
           where room_id=r.id and puzzle=r.puzzle and not revealed;
         update public.pin_and_spin_rooms set status='finished',round=5,winners=array[me.id],deadline=null where id=r.id;
       elsif r.mode='classic' and score[1]=r.slots then
         update public.pin_and_spin_rooms set status='finished',winners=array[me.id],deadline=null where id=r.id;
       elsif r.mode='classic' then
         select p.id into next_player from public.pin_and_spin_players p where p.room_id=r.id and p.active and
           (select count(*) from public.pin_and_spin_guesses g where g.room_id=r.id and g.puzzle=r.puzzle and g.player_id=p.id)<4
           order by case when p.seat>me.seat then 0 else 1 end,p.seat limit 1;
         update public.pin_and_spin_rooms set turn_id=next_player,status=case when next_player is null then 'finished' else 'playing' end where id=r.id;
       end if;
     end if;
   end if;
 elsif p_action='kick' then
   if me.id<>r.host_id then raise exception 'Only the host can remove players'; end if;
   select * into target from public.pin_and_spin_players
     where room_id=r.id and active and id=nullif(p_data->>'playerId','')::uuid;
   if target.id is null then raise exception 'That player is no longer in the room'; end if;
   if target.id=me.id then raise exception 'Use Leave Room to leave'; end if;
   update public.pin_and_spin_players set active=false,ready=false,kicked=true where id=target.id;
 elsif p_action='leave' then
   update public.pin_and_spin_players set active=false,ready=false where id=me.id;
   if me.id=r.host_id then
     select id into next_player from public.pin_and_spin_players where room_id=r.id and active order by seat limit 1;
     update public.pin_and_spin_rooms set host_id=next_player,status=case when next_player is null then 'closed' else status end where id=r.id;
   end if;
   perform public.pin_and_spin_advance(r.id);
   return jsonb_build_object('left',true);
 end if;
 perform public.pin_and_spin_advance(r.id);
 select * into r from public.pin_and_spin_rooms where id=r.id;
 select jsonb_build_object(
   'code',r.code,'mode',r.mode,'status',r.status,'hostId',r.host_id,'me',me.id,
   'puzzle',r.puzzle,'round',r.round,'turnId',r.turn_id,'deadline',r.deadline,
   'serverTime',clock_timestamp(),'winners',r.winners,'colors',r.colors,'slots',r.slots,
   'answer',case when r.status='finished' then to_jsonb(r.secret) else null end,
   'displayToken',case when not is_display then r.display_token else null end,
   'players',coalesce((select jsonb_agg(jsonb_build_object('id',p.id,'name',p.name,'seat',p.seat,'ready',p.ready,'active',p.active,'wins',p.wins,'appearance',p.appearance,
     'relayTeamChoice',case when r.mode='relay' and r.status='lobby' then p.relay_team end,
     'submittedCount',(select count(*) from public.pin_and_spin_guesses g where g.room_id=r.id and g.puzzle=r.puzzle and g.player_id=p.id),
     'away',p.active and p.last_seen<clock_timestamp()-interval '45 seconds',
     'submitted',exists(select 1 from public.pin_and_spin_guesses g where g.room_id=r.id and g.puzzle=r.puzzle and g.player_id=p.id and g.attempt=r.round)) order by p.seat)
     from public.pin_and_spin_players p where p.room_id=r.id and (p.active or r.status<>'lobby')),'[]'::jsonb),
   'guesses',coalesce((select jsonb_agg(jsonb_build_object('playerId',g.player_id,'attempt',g.attempt,'colors',g.colors,
     'pins',case when g.revealed or (r.mode='rush' and not is_display and g.player_id=me.id) then g.pins end,'spins',case when g.revealed or (r.mode='rush' and not is_display and g.player_id=me.id) then g.spins end,'revealed',g.revealed) order by g.id)
     from public.pin_and_spin_guesses g where g.room_id=r.id and g.puzzle=r.puzzle and (g.revealed or (not is_display and g.player_id=me.id))),'[]'::jsonb)
 ) into result;
 if r.mode='relay' then return public.pin_and_spin_relay_view(r.id,case when is_display then null else me.id end,result); end if;
 if r.mode='rally' then return public.pin_and_spin_rally_view(r.id,case when is_display then null else me.id end,result); end if;
 return result;
end;
$function$
;
revoke all on function public.pin_and_spin_advance(uuid) from public,anon,authenticated;
revoke all on function public.pin_and_spin_api(text,text,text,jsonb,text) from public,anon,authenticated;
grant execute on function public.pin_and_spin_api(text,text,text,jsonb,text) to service_role;


create or replace function public.pin_and_spin_admin_peek(p_account uuid, p_data jsonb default '{}')
returns jsonb language plpgsql security invoker set search_path = '' as $$
declare r public.pin_and_spin_rooms; g public.pin_and_spin_solo_games; relay_code integer[]; relay_stage integer;
begin
  if p_account is null or not exists (select 1 from public.admins a where a.user_id = p_account) then
    raise exception 'Not available';
  end if;
  -- A multiplayer room (by code), while it is being played.
  if coalesce(p_data->>'code', '') <> '' then
    select * into r from public.pin_and_spin_rooms where code = upper(btrim(p_data->>'code'));
    if not found or r.status <> 'playing' then return jsonb_build_object('secret', null); end if;
    if r.mode='relay' then
      if (p_data->>'puzzle')::integer is distinct from r.puzzle then return jsonb_build_object('secret',null); end if;
      select case when m.team=1 then coalesce(c.relay_secret,c.secret) else c.secret end, run.stage
        into relay_code,relay_stage
      from public.pin_and_spin_relay_members m
      join public.pin_and_spin_players p on p.id=m.player_id and p.active and not p.kicked
      join public.pin_and_spin_rally_runs run on run.room_id=m.room_id and run.puzzle=m.puzzle and run.player_id=m.anchor
      join public.pin_and_spin_rally_codes c on c.room_id=run.room_id and c.puzzle=run.puzzle and c.stage=run.stage
      where m.room_id=r.id and m.puzzle=r.puzzle and p.user_id=p_account and run.state='racing'
        and run.deadline>clock_timestamp() and run.stage=(p_data->>'stage')::integer;
      if not found then return jsonb_build_object('secret',null); end if;
      return jsonb_build_object('secret',relay_code,'puzzle',r.puzzle,'stage',relay_stage);
    end if;
    if r.secret is null then return jsonb_build_object('secret', null); end if;
    return jsonb_build_object('secret', to_jsonb(r.secret), 'puzzle', r.puzzle);
  end if;
  -- One of the admin's own solo / daily / story games (by id).
  select * into g from public.pin_and_spin_solo_games where id = nullif(p_data->>'id', '')::uuid and user_id = p_account;
  if not found or g.status <> 'playing' then return jsonb_build_object('secret', null); end if;
  return jsonb_build_object('secret', to_jsonb(g.secret));
end;
$$;

revoke all on function public.pin_and_spin_admin_peek(uuid, jsonb) from public, anon, authenticated;
grant execute on function public.pin_and_spin_admin_peek(uuid, jsonb) to service_role;
