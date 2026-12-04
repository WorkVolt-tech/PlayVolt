begin;
do $$
declare s jsonb; c text; c2 text; t text:=repeat('a',64); ids uuid[]:='{}'; i int; rid uuid; rid2 uuid; gid uuid; den boolean; last_seen timestamptz; u uuid;
begin
 s:=public.bluff_room_action('create','',t,'{"name":"Sync test"}');c:=s->>'code';ids:=array_append(ids,(s->>'me')::uuid);
 select id into rid from bluff_private.bluff_rooms where code=c;
 if s->>'syncTopic' is distinct from 'bluff:'||rid::text then raise exception 'Missing opaque topic';end if;
 for i in 2..4 loop s:=public.bluff_room_action('join',c,repeat(i::text,64),jsonb_build_object('name','Guest '||i));ids:=array_append(ids,(s->>'me')::uuid);end loop;
 update bluff_private.bluff_rooms set updated_at=clock_timestamp()-interval '70 seconds' where id=rid;
 s:=public.bluff_room_action('state',c,t);
 if s->>'host'<>'true' or (select updated_at from bluff_private.bluff_rooms where id=rid)<clock_timestamp()-interval '5 seconds' then raise exception 'Host or heartbeat failed';end if;
 s:=public.bluff_room_action('start',c,t,'{"chaosV2":true}');gid:=(s->>'gameId')::uuid;
 update bluff_private.bluff_games set phase='clue1',deadline=clock_timestamp()+interval '60 seconds' where id=gid;
 update bluff_private.bluff_game_players set muted=false where game_id=gid;
 perform public.bluff_room_action('leave',c,repeat('4',64));
 insert into bluff_private.bluff_clues(game_id,player_id,round,clue) select gid,x,1,'music' from unnest(ids[1:3]) x;
 perform bluff_private.bluff_tick(gid);
 if (select phase from bluff_private.bluff_games where id=gid)<>'review' then raise exception 'Departed seat blocked phase';end if;
 if (select host_id from bluff_private.bluff_rooms where id=rid)<>ids[1] then raise exception 'Host moved unexpectedly';end if;
 if bluff_private.bluff_tv_snapshot(rid)->>'syncTopic' is distinct from 'bluff:'||rid::text then raise exception 'TV topic absent';end if;
 s:=public.bluff_room_action('create','',repeat('b',64),'{"name":"Stale test"}');c2:=s->>'code';select id into rid2 from bluff_private.bluff_rooms where code=c2;
 perform public.playvolt_chat('bluff',c2,repeat('b',64),'send',jsonb_build_object('body','hello','phase','lobby','matchId',null,'nonce',gen_random_uuid()));
 update bluff_private.bluff_rooms set updated_at=clock_timestamp()-interval '3 hours' where id=rid2;
 perform bluff_private.bluff_cleanup_rooms();
 if exists(select 1 from bluff_private.bluff_rooms where id=rid2) or exists(select 1 from playvolt_private.playvolt_messages where game_key='bluff' and room_id=rid2) then raise exception 'Stale guest room retained';end if;
 if not exists(select 1 from bluff_private.bluff_rooms where id=rid) then raise exception 'Active room deleted';end if;
 select id into u from auth.users where not coalesce(is_anonymous,false) limit 1;
 if u is not null then
 insert into bluff_private.bluff_ranked_results(game_id,user_id,role,points,correct_accusation,sole_accuser,fooled,correct_guess) values(gid,u,'crewmate',1,true,false,0,false);
 update bluff_private.bluff_rooms set updated_at=clock_timestamp()-interval '3 hours' where id=rid;
 perform bluff_private.bluff_cleanup_rooms();
 if not exists(select 1 from bluff_private.bluff_ranked_results where game_id=gid and user_id=u) or not exists(select 1 from bluff_private.bluff_rooms where id=rid and archived_at is not null and host_id is null) then raise exception 'Ranked archive failure';end if;
 den:=false;begin perform public.bluff_room_action('join',c,repeat('f',64),'{"name":"Not allowed"}');exception when others then den:=true;end;if not den then raise exception 'Archived room reopened';end if;
 end if;
end $$;
rollback;