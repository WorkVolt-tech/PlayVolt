-- Requires team_room_foundation.sql. Lobby only, no combat or rewards.
create function soul_harvest_private.soul_harvest_team_lobby_action(p_action text,p_code text,p_team integer,p_nickname text,p_token text)
returns jsonb language plpgsql security invoker set search_path='' as $body$
declare
 u uuid:=auth.uid(); s soul_harvest_private.soul_harvest_team_seats%rowtype; r soul_harvest_private.soul_harvest_team_rooms%rowtype;
 new_token text; token_hash bytea; room_code text; display_name text; chosen_team integer; chosen_slot integer; now_at timestamptz; affected uuid; response jsonb;
begin
 if coalesce(auth.jwt()->>'is_anonymous','false')='true' then u:=null; end if;
 if p_action is null or p_action not in ('create','join','status','team','ready','unready','leave') then raise exception 'Invalid action'; end if;
 if p_team is not null and p_team not in (1,2) then raise exception 'Invalid team'; end if;
 if p_token is not null then
  if u is not null or p_token !~ '^[a-f0-9]{64}$' then raise exception 'Invalid seat credential'; end if;
  token_hash:=pg_catalog.sha256(pg_catalog.convert_to(p_token,'UTF8'));
 end if;
 if u is null and token_hash is null and p_action not in ('create','join','status') then raise exception 'Seat credential required'; end if;
 perform pg_catalog.pg_advisory_xact_lock(812423622);
 now_at:=clock_timestamp();
 -- Lobby-only expiry; preserve disconnected seats for five minutes.
 for affected in select distinct x.room_id from soul_harvest_private.soul_harvest_team_seats x join soul_harvest_private.soul_harvest_team_rooms q on q.id=x.room_id where q.phase='lobby' and x.seen_at<now_at-interval '5 minutes' loop
  delete from soul_harvest_private.soul_harvest_team_seats where room_id=affected and seen_at<now_at-interval '5 minutes';
  update soul_harvest_private.soul_harvest_team_seats set ready=false where room_id=affected;
  if not exists(select 1 from soul_harvest_private.soul_harvest_team_seats where room_id=affected and is_host) then
   update soul_harvest_private.soul_harvest_team_seats set is_host=true where id=(select id from soul_harvest_private.soul_harvest_team_seats where room_id=affected order by joined_at,id limit 1);
  end if;
  delete from soul_harvest_private.soul_harvest_team_rooms where id=affected and not exists(select 1 from soul_harvest_private.soul_harvest_team_seats where room_id=affected);
 end loop;
 select * into s from soul_harvest_private.soul_harvest_team_seats x where (u is not null and x.user_id=u) or (token_hash is not null and x.guest_token_hash=token_hash);
 if p_action in ('create','join') then
  if s.id is not null then raise exception 'Leave current team room first'; end if;
  if p_token is not null then raise exception 'Expired or invalid seat credential'; end if;
  if u is not null then
   select left(trim(coalesce(nullif(nickname,''),'Player')),40) into display_name from public.profiles where id=u;
   display_name:=coalesce(nullif(display_name,''),'Player');
  else
   display_name:=trim(coalesce(p_nickname,''));
   if char_length(display_name) not between 1 and 40 then raise exception 'Enter a nickname (1–40 characters)'; end if;
   new_token:=replace(gen_random_uuid()::text,'-','')||replace(gen_random_uuid()::text,'-','');
   token_hash:=pg_catalog.sha256(pg_catalog.convert_to(new_token,'UTF8'));
  end if;
  if p_action='create' then
   loop room_code:=upper(substr(replace(gen_random_uuid()::text,'-',''),1,8)); exit when not exists(select 1 from soul_harvest_private.soul_harvest_team_rooms where code=room_code); end loop;
   insert into soul_harvest_private.soul_harvest_team_rooms(code) values(room_code) returning * into r;
  else
   select * into r from soul_harvest_private.soul_harvest_team_rooms where code=upper(trim(p_code)) and phase='lobby';
   if r.id is null then raise exception 'Team room unavailable'; end if;
  end if;
  select t.team,k.slot into chosen_team,chosen_slot from generate_series(1,2) t(team) cross join generate_series(1,2) k(slot)
  where (p_team is null or t.team=p_team) and not exists(select 1 from soul_harvest_private.soul_harvest_team_seats x where x.room_id=r.id and x.team=t.team and x.team_slot=k.slot)
  order by (select count(*) from soul_harvest_private.soul_harvest_team_seats x where x.room_id=r.id and x.team=t.team),t.team,k.slot limit 1;
  if chosen_slot is null then raise exception 'Selected team or room is full'; end if;
  insert into soul_harvest_private.soul_harvest_team_seats(room_id,user_id,guest_token_hash,nickname,team,team_slot,is_host,joined_at,seen_at)
  values(r.id,u,token_hash,display_name,chosen_team,chosen_slot,p_action='create',now_at,now_at) returning * into s;
  update soul_harvest_private.soul_harvest_team_seats set ready=false where room_id=r.id;
 elsif s.id is null then
  if p_action in ('status','leave') then return null; end if;
  raise exception 'Seat not found';
 else
  select * into r from soul_harvest_private.soul_harvest_team_rooms where id=s.room_id;
  if p_action<>'status' and r.phase<>'lobby' then raise exception 'Room is locked'; end if;
  if p_action='leave' then
   delete from soul_harvest_private.soul_harvest_team_seats where id=s.id;
   update soul_harvest_private.soul_harvest_team_seats set ready=false where room_id=r.id;
   if s.is_host then update soul_harvest_private.soul_harvest_team_seats set is_host=true where id=(select id from soul_harvest_private.soul_harvest_team_seats where room_id=r.id order by joined_at,id limit 1); end if;
   delete from soul_harvest_private.soul_harvest_team_rooms where id=r.id and not exists(select 1 from soul_harvest_private.soul_harvest_team_seats where room_id=r.id);
   return null;
  elsif p_action='team' then
   if p_team is null then raise exception 'Choose a team'; end if;
   if p_team<>s.team then
    select k.slot into chosen_slot from generate_series(1,2) k(slot) where not exists(select 1 from soul_harvest_private.soul_harvest_team_seats x where x.room_id=r.id and x.team=p_team and x.team_slot=k.slot) order by k.slot limit 1;
    if chosen_slot is null then raise exception 'Selected team is full'; end if;
    update soul_harvest_private.soul_harvest_team_seats set team=p_team,team_slot=chosen_slot where id=s.id;
    update soul_harvest_private.soul_harvest_team_seats set ready=false where room_id=r.id;
   end if;
  elsif p_action in ('ready','unready') then update soul_harvest_private.soul_harvest_team_seats set ready=(p_action='ready') where id=s.id;
  end if;
  update soul_harvest_private.soul_harvest_team_seats set seen_at=now_at where id=s.id;
 end if;
 select jsonb_build_object('id',r.id,'code',r.code,'phase',r.phase,'you',s.id,'all_ready',soul_harvest_private.soul_harvest_team_room_ready(r.id),
 'players',(select coalesce(jsonb_agg(jsonb_build_object('id',x.id,'nickname',x.nickname,'team',x.team,'slot',x.team_slot,'host',x.is_host,'ready',x.ready,'online',x.seen_at>now_at-interval '90 seconds') order by x.team,x.team_slot),'[]'::jsonb) from soul_harvest_private.soul_harvest_team_seats x where x.room_id=r.id)) into response;
 if new_token is not null then response:=response||jsonb_build_object('guest_token',new_token); end if;
 return response;
end $body$;
revoke all on function soul_harvest_private.soul_harvest_team_lobby_action(text,text,integer,text,text) from public,anon,authenticated;
-- Explicit narrow guest gateway; no new private-schema grants.
create function public.soul_harvest_team_lobby(p_action text,p_code text default null,p_team integer default null,p_nickname text default null,p_token text default null)
returns jsonb language sql security definer set search_path='' as $$
 select soul_harvest_private.soul_harvest_team_lobby_action(p_action,p_code,p_team,p_nickname,p_token);
$$;
revoke all on function public.soul_harvest_team_lobby(text,text,integer,text,text) from public,anon,authenticated;
grant execute on function public.soul_harvest_team_lobby(text,text,integer,text,text) to anon,authenticated;
