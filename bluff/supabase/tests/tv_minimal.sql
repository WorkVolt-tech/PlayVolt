begin;
do $$
declare c text; s jsonb; g uuid; r uuid; host text:=repeat('a',64); token text:=repeat('b',64); pair text; i int; ph text; imp uuid; ally uuid; crew uuid;
begin
 s:=public.bluff_room_action('create','',host,'{"name":"TV privacy host","settings":{"accomplice":true}}');c:=s->>'code';
 for i in 2..5 loop perform public.bluff_room_action('join',c,repeat(i::text,64),jsonb_build_object('name','Guest '||i));end loop;
 s:=public.bluff_tv('start',token);pair:=s->>'pairCode';
 perform public.bluff_tv('pair','',pair,c,host);
 s:=public.bluff_tv('state',token);
 if s->>'phase'<>'lobby' or jsonb_array_length(s->'players')<>5 or s?'word' or s?'own' then raise exception 'Lobby privacy failure';end if;
 s:=public.bluff_room_action('start',c,host,'{"accompliceV1":true,"chaosV2":true}');g:=(s->>'gameId')::uuid;
 select room_id into r from bluff_private.bluff_games where id=g;
 select player_id into imp from bluff_private.bluff_game_players where game_id=g and role='imposter';
 select player_id into ally from bluff_private.bluff_game_players where game_id=g and role='accomplice';
 select player_id into crew from bluff_private.bluff_game_players where game_id=g and role='crewmate' limit 1;
 insert into bluff_private.bluff_clues(game_id,player_id,round,clue) values(g,crew,1,'PRIVATE CLUE TEST');
 insert into bluff_private.bluff_secret_signals(game_id,player_id,target_id,clue) values(g,ally,imp,'PRIVATE SIGNAL TEST');
 insert into bluff_private.bluff_ally_identifications(game_id,player_id,target_id) values(g,ally,imp);
 foreach ph in array array['role','clue1','review','clue2','review2','discussion','vote','guess'] loop
  update bluff_private.bluff_games set phase=ph,deadline=clock_timestamp()+interval '90 sec' where id=g;
  s:=bluff_private.bluff_tv_snapshot(r);
  if s->>'word' is not null or s->'results'<>'[]'::jsonb or s->'clues'<>'[]'::jsonb or s?'own' or s?'chaos' or s?'adminRoles' or s::text like '%PRIVATE %' or exists(select 1 from jsonb_array_elements(s->'players') p where p?'role' or p?'word' or p?'token_hash') then raise exception 'Live data leak %',ph;end if;
  if ph not in ('clue1','clue2','vote') and ((s->>'count')::int<>0 or (s->>'required')::int<>0) then raise exception 'Unnecessary progress in %',ph;end if;
 end loop;
 perform bluff_private.bluff_finish(g);
 s:=public.bluff_tv('state',token);
 if s->>'phase'<>'reveal' or s->>'word' is null or jsonb_array_length(s->'results')<>5 or s->'clues'<>'[]'::jsonb then raise exception 'Final board missing';end if;
 if exists(select 1 from jsonb_array_elements(s->'results') x where (x-'id'-'role'-'points')<>'{}'::jsonb) or s::text like '%PRIVATE %' then raise exception 'Excess final data';end if;
 if has_function_privilege('anon','bluff_private.bluff_tv_snapshot(uuid)','EXECUTE') then raise exception 'TV snapshot direct access';end if;
end $$;
rollback;