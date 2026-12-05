begin;
do $$
declare adm uuid; ordinary uuid; c text; s jsonb; g uuid; r uuid; host text:=repeat('a',64); guest text:=repeat('b',64); adminSeat text:=repeat('c',64); otherSeat text:=repeat('d',64); i int; denied boolean; claims text;
begin
 select a.user_id into adm from public.admins a join auth.users u on u.id=a.user_id where not coalesce(u.is_anonymous,false) limit 1;
 select u.id into ordinary from auth.users u where not coalesce(u.is_anonymous,false) and not exists(select 1 from public.admins a where a.user_id=u.id) limit 1;
 if adm is null or ordinary is null then raise exception 'Need admin and nonadmin test accounts';end if;
 perform set_config('request.jwt.claims',jsonb_build_object('sub',ordinary,'role','authenticated','is_anonymous',false)::text,true);
 s:=public.bluff_room_action('create','',host,'{"name":"Ordinary host","settings":{"accomplice":true}}');c:=s->>'code';
 perform set_config('request.jwt.claims','{"role":"anon"}',true);
 perform public.bluff_room_action('join',c,guest,'{"name":"Guest"}');
 perform public.bluff_room_action('join',c,repeat('e',64),'{"name":"Guest 2"}');
 perform public.bluff_room_action('join',c,repeat('f',64),'{"name":"Guest 3"}');
 perform public.bluff_room_action('join',c,otherSeat,'{"name":"Guest 4"}');
 claims:=jsonb_build_object('sub',adm,'role','authenticated','is_anonymous',false)::text;
 perform set_config('request.jwt.claims',claims,true);
 perform public.bluff_room_action('join',c,adminSeat,'{"name":"Admin spectator","spectator":true}');
 s:=public.bluff_admin_roles(c,adminSeat,null);if jsonb_array_length(s->'roles')<>0 then raise exception 'Lobby leak';end if;
 perform set_config('request.jwt.claims',jsonb_build_object('sub',ordinary,'role','authenticated','is_anonymous',false)::text,true);
 s:=public.bluff_room_action('start',c,host,'{"chaosV2":true,"accompliceV1":true}');g:=(s->>'gameId')::uuid;
 denied:=false;begin perform public.bluff_admin_roles(c,host,g);exception when insufficient_privilege then denied:=true;end;if not denied then raise exception 'Nonadmin host can peek';end if;
 if s?'roles' or s?'adminRoles' then raise exception 'Normal snapshot leak';end if;
 perform set_config('request.jwt.claims','{"role":"anon"}',true);
 denied:=false;begin perform public.bluff_admin_roles(c,guest,g);exception when insufficient_privilege then denied:=true;end;if not denied then raise exception 'Guest can peek';end if;
 perform set_config('request.jwt.claims',claims,true);
 denied:=false;begin perform public.bluff_admin_roles(c,guest,g);exception when insufficient_privilege then denied:=true;end;if not denied then raise exception 'Unowned seat can peek';end if;
 s:=public.bluff_admin_roles(c,adminSeat,g);
 if jsonb_array_length(s->'roles')<>5 or not exists(select 1 from jsonb_array_elements(s->'roles') x where x->>'role'='imposter') or not exists(select 1 from jsonb_array_elements(s->'roles') x where x->>'role'='accomplice') then raise exception 'Missing admin roles';end if;
 if exists(select 1 from jsonb_array_elements(s->'roles') x where x?'word' or x?'token' or x?'user_id') then raise exception 'Extra private data';end if;
 s:=public.bluff_admin_roles(c,adminSeat,extensions.gen_random_uuid());if jsonb_array_length(s->'roles')<>0 then raise exception 'Stale round exposed';end if;
 select room_id into r from bluff_private.bluff_games where id=g;
 s:=bluff_private.bluff_tv_snapshot(r);if s?'roles' or s?'adminRoles' or s->'results'<>'[]'::jsonb then raise exception 'TV leak';end if;
 -- Permission removal takes effect immediately, even with the old JWT.
 delete from public.admins where user_id=adm;
 denied:=false;begin perform public.bluff_admin_roles(c,adminSeat,g);exception when insufficient_privilege then denied:=true;end;if not denied then raise exception 'Revoked admin can peek';end if;
 if has_function_privilege('anon','public.bluff_admin_roles(text,text,uuid)','EXECUTE') or has_function_privilege('anon','bluff_private.bluff_admin_roles(text,text,uuid)','EXECUTE') or has_table_privilege('authenticated','bluff_private.bluff_game_players','SELECT') then raise exception 'Unsafe grants';end if;
end $$;
rollback;