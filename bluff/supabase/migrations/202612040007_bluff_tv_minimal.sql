CREATE OR REPLACE FUNCTION bluff_private.bluff_tv_snapshot(r uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog', 'bluff_private'
AS $function$
declare rm bluff_rooms%rowtype; gm bluff_games%rowtype; roster jsonb; results jsonb:='[]'; n integer:=0; needed integer:=0; rnd integer;
begin
 select * into rm from bluff_rooms where id=r;
 select coalesce(jsonb_agg(jsonb_build_object('id',pl.id,'name',pl.nickname,'emoji',pl.avatar,'spectator',pl.spectator,'departed',pl.departed,'host',pl.id=rm.host_id,'total',coalesce((select sum(s.base+s.bonus+s.mission) from bluff_scores s join bluff_games g on g.id=s.game_id where g.room_id=r and s.player_id=pl.id),0)) order by pl.joined_at),'[]') into roster
 from bluff_players pl where pl.room_id=r and (not pl.departed or exists(select 1 from bluff_game_players gp where gp.game_id=rm.game_id and gp.player_id=pl.id));
 if rm.game_id is null then return jsonb_build_object('code',rm.code,'syncTopic','bluff:'||rm.id::text,'phase','lobby','settings',jsonb_build_object('accomplice',coalesce(rm.settings->'accomplice'='true'::jsonb,false)),'players',roster,'serverNow',clock_timestamp());end if;
 select * into gm from bluff_games where id=rm.game_id;
 if gm.phase in ('clue1','clue2') then
 rnd:=case when gm.phase in ('clue1','review') then 1 else 2 end;
 select count(*) into n from bluff_clues c where c.game_id=gm.id and c.round=rnd;
 select count(*) into needed from bluff_game_players gp where gp.game_id=gm.id and not gp.muted and exists(select 1 from bluff_players p where p.id=gp.player_id and not p.departed);
 elsif gm.phase='vote' then
 select count(*) into n from bluff_votes v where v.game_id=gm.id;
 select count(*) into needed from bluff_game_players gp where gp.game_id=gm.id and exists(select 1 from bluff_players p where p.id=gp.player_id and not p.departed);
 end if;
 if gm.phase='reveal' then
 -- A finished round exposes only the canonical word, role and total points.
 select coalesce(jsonb_agg(jsonb_build_object('id',gp.player_id,'role',gp.role,'points',coalesce(s.base+s.bonus+s.mission,0)) order by gp.player_id),'[]') into results
 from bluff_game_players gp left join bluff_scores s on s.game_id=gp.game_id and s.player_id=gp.player_id where gp.game_id=gm.id;
 end if;
 return jsonb_build_object('code',rm.code,'syncTopic','bluff:'||rm.id::text,'gameId',gm.id,'settings',jsonb_build_object('accomplice',coalesce(gm.settings->'accomplice'='true'::jsonb,false)),'phase',gm.phase,'deadline',gm.deadline,'serverNow',clock_timestamp(),'players',roster,'count',n,'required',needed,'results',results,'clues','[]'::jsonb,'word',case when gm.phase='reveal' then gm.word else null end);
end $function$;
revoke all on function bluff_private.bluff_tv_snapshot(uuid) from public,anon,authenticated;
notify pgrst,'reload schema';
