-- Rollback-only integration fixture, run against installed cosmetic migration. No retained users.
begin;
do $test$
declare ids uuid[]:=array[gen_random_uuid(),gen_random_uuid()]; i int; r jsonb; pc text; dc text; cls text; expected text; p jsonb; look jsonb;
begin
 for i in 1..2 loop
  insert into auth.users(id,email,raw_user_meta_data,raw_app_meta_data,created_at,updated_at) values(ids[i],'class-pose-fixture-'||ids[i]||'@example.invalid',jsonb_build_object('nickname','Class fixture'),'{}',now(),now());
  insert into public.soul_harvest_character_saves(user_id,character,revision) values(ids[i],'{"v":1,"journey":0,"visited":["road1"]}',1);
  perform set_config('request.jwt.claim.sub',ids[i]::text,true);
  perform set_config('request.jwt.claims',jsonb_build_object('sub',ids[i],'role','authenticated','is_anonymous',false)::text,true);
  if i=1 then r:=public.soul_harvest_party('create');pc:=r->>'code';r:=public.soul_harvest_duel_lobby('create');dc:=r->>'code';
  else perform public.soul_harvest_party('join',pc);perform public.soul_harvest_duel_lobby('join',dc);end if;
 end loop;
 for cls in select unnest(array['gravewarden','duskrunner','soulweaver','soulreaver','bloodsovereign','voidlord','arbitrary',null]::text[]) loop
  expected:=case when cls in ('gravewarden','duskrunner','soulweaver','soulreaver','bloodsovereign','voidlord') then cls else null end;
  perform set_config('request.jwt.claim.sub',ids[1]::text,true);
  perform set_config('request.jwt.claims',jsonb_build_object('sub',ids[1],'role','authenticated','is_anonymous',false)::text,true);
  p:=jsonb_build_object('map','road1','x',111,'y',100,'evolution','dark','cls',cls,'inventory','forbidden');
  perform public.soul_harvest_sync_pose(p);
  look:=jsonb_build_object('body','female','evolution','dark','cls',cls,'weapon','rusty_sword','inventory','forbidden');
  r:=public.soul_harvest_duel_appearance(look);
  if r->'you'->>'cls' is distinct from expected or r->'you'->>'evolution'<>'dark' or r->'you' ? 'inventory' then raise exception 'duel owner class validation failed: %',cls;end if;
  perform set_config('request.jwt.claim.sub',ids[2]::text,true);
  perform set_config('request.jwt.claims',jsonb_build_object('sub',ids[2],'role','authenticated','is_anonymous',false)::text,true);
  r:=public.soul_harvest_sync_pose('{"map":"road1","x":120,"y":100}');
  if jsonb_array_length(r->'peers')<>1 or r->'peers'->0->'pose'->>'cls' is distinct from expected or r->'peers'->0->'pose'->>'evolution'<>'dark' or r->'peers'->0->'pose' ? 'inventory' then raise exception 'party class validation failed: %',cls;end if;
  r:=public.soul_harvest_duel_appearance(null);
  if r->'other'->>'cls' is distinct from expected or r->'other'->>'weapon'<>'rusty_sword' or r->'other' ? 'inventory' then raise exception 'duel receiver class validation failed: %',cls;end if;
 end loop;
end $test$;
rollback;
