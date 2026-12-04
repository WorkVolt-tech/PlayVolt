begin;
do $$
declare s jsonb;c text;gid uuid;ids uuid[]:='{}';t text:=repeat('a',64);i int;v jsonb;
begin
 s:=public.bluff_room_action('create','',t,'{"name":"Chaos test","settings":{"chaos":true,"roles":true,"variants":true,"objectives":true}}');c:=s->>'code';ids:=array_append(ids,(s->>'me')::uuid);
 for i in 2..5 loop s:=public.bluff_room_action('join',c,repeat(i::text,64),jsonb_build_object('name','Guest '||i));ids:=array_append(ids,(s->>'me')::uuid);end loop;
 s:=public.bluff_room_action('start',c,t,'{"chaosV2":true}');gid:=(s->>'gameId')::uuid;
 if s->>'chaos' is null or s->>'chaos'='double_votes' then raise exception 'Missing new chaos event';end if;
 if (select count(*) from bluff_private.bluff_game_players where game_id=gid and role='imposter')<>1 then raise exception 'Imposter absent';end if;
 if (select count(*) from bluff_private.bluff_game_players where game_id=gid and objective is not null)<>5 then raise exception 'Missions absent';end if;
 if (select count(*) from bluff_private.bluff_game_players where game_id=gid and muted and objective='Submit both clues and cast your vote')<>0 then raise exception 'Impossible mission assigned';end if;
 if s->'results'<>'[]'::jsonb or s->'own'->>'objective' is null then raise exception 'Mission privacy failed';end if;
 update bluff_private.bluff_games set chaos='quick_debate',phase='review2',deadline=clock_timestamp()-interval '1 second' where id=gid;
 perform bluff_private.bluff_tick(gid);
 if (select phase from bluff_private.bluff_games where id=gid)<>'discussion' or (select deadline-clock_timestamp() from bluff_private.bluff_games where id=gid)>interval '45 seconds' then raise exception 'Debate timer incorrect';end if;
 update bluff_private.bluff_game_players set role=case when player_id=ids[5] then 'imposter' else 'crewmate' end,assigned_word=case when player_id=ids[5] then null else 'Piano' end,objective=case when player_id=ids[1] then 'Cast your vote and receive no votes' when player_id=ids[2] then 'Cast your vote and receive at least one vote' when player_id=ids[3] then 'Submit both clues and cast your vote' else 'Cast your vote and receive no votes' end,muted=false where game_id=gid;
 insert into bluff_private.bluff_votes(game_id,player_id,target_id) values(gid,ids[1],ids[2]),(gid,ids[2],ids[5]),(gid,ids[3],ids[5]),(gid,ids[5],ids[2]);
 insert into bluff_private.bluff_clues(game_id,player_id,round,clue) values(gid,ids[3],1,'keys'),(gid,ids[3],2,'music');
 perform bluff_private.bluff_finish(gid);perform bluff_private.bluff_finish(gid);
 if (select sum(mission) from bluff_private.bluff_scores where game_id=gid)<>3 then raise exception 'Incorrect mission bonuses';end if;
 s:=public.bluff_room_action('state',c,t);if not exists(select 1 from jsonb_array_elements(s->'results') x where x->>'id'=ids[3]::text and x->>'mission'='1' and (x->>'points')::int=(x->>'base')::int+(x->>'bonus')::int+1) then raise exception 'Score projection wrong';end if;
 v:=bluff_private.bluff_tv_snapshot((select id from bluff_private.bluff_rooms where code=c));if not exists(select 1 from jsonb_array_elements(v->'results') x where x->>'mission'='1') then raise exception 'TV mission absent';end if;
 perform public.bluff_room_action('lobby',c,t);
 s:=public.bluff_room_action('start',c,t);
 if s->'settings'->>'chaosV2'<>'false' then raise exception 'Old client changed';end if;
end $$;
rollback;