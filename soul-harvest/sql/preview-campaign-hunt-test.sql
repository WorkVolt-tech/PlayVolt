-- Run ONLY after the approved campaign hunt migration is installed.
-- Rollback-only fixture using real lobby/combat/claim RPCs, no retained accounts.
begin;
do $test$
declare
 ids uuid[]:=array[gen_random_uuid(),gen_random_uuid(),gen_random_uuid(),gen_random_uuid()];
 p uuid; code text; a jsonb; z jsonb; own uuid; others uuid[]; k integer;
begin
 for k in 1..4 loop
  insert into auth.users(id,email,raw_user_meta_data,raw_app_meta_data,created_at,updated_at)
   values(ids[k],'campaign-hunt-fixture-'||ids[k]||'@example.invalid',jsonb_build_object('nickname','Campaign fixture'),'{}',now(),now());
  insert into public.soul_harvest_character_saves(user_id,character,revision)
   values(ids[k],jsonb_build_object('v',1,'journey',case when k=4 then 1 else 0 end,'visited',jsonb_build_array('keep1'),'quests',case when k=1 then '{"ober":"active"}'::jsonb when k=3 then '{"ober":"done"}'::jsonb else '{}'::jsonb end),1);
  perform set_config('request.jwt.claim.sub',ids[k]::text,true);
  perform set_config('request.jwt.claims',jsonb_build_object('sub',ids[k],'role','authenticated','is_anonymous',false)::text,true);
  if k=1 then a:=public.soul_harvest_party('create');p:=(a->>'id')::uuid;code:=a->>'code';
  else a:=public.soul_harvest_party('join',code);end if;
  perform public.soul_harvest_sync_pose(jsonb_build_object('map','keep1','x',300+k,'y',300));
 end loop;
 perform set_config('request.jwt.claim.sub',ids[1]::text,true);
 perform set_config('request.jwt.claims',jsonb_build_object('sub',ids[1],'role','authenticated','is_anonymous',false)::text,true);
 z:=public.soul_harvest_combat_sync('keep1',jsonb_build_array(jsonb_build_object('key','s2','hp',100,'xp',10,'x',300,'y',300,'generation',0,'loot',jsonb_build_object('campaignHunt',jsonb_build_object('journey',0,'quests',jsonb_build_array('hagga'))))),'[]');
 perform set_config('request.jwt.claim.sub',ids[4]::text,true);
 perform set_config('request.jwt.claims',jsonb_build_object('sub',ids[4],'role','authenticated','is_anonymous',false)::text,true);
 z:=public.soul_harvest_combat_sync('keep1','[]',jsonb_build_array(jsonb_build_object('key','s2','id',gen_random_uuid(),'generation',0,'damage',10000)));
 if (select count(*) from soul_harvest_private.combat_xp where party_id=p and enemy_key='s2')<>4 then raise exception 'four defeat receipts required';end if;
 for k in 1..4 loop
  perform set_config('request.jwt.claim.sub',ids[k]::text,true);
  perform set_config('request.jwt.claims',jsonb_build_object('sub',ids[k],'role','authenticated','is_anonymous',false)::text,true);
  select id into own from soul_harvest_private.combat_xp where party_id=p and user_id=ids[k] and enemy_key='s2';
  select array_agg(id) into others from soul_harvest_private.combat_xp where party_id=p and enemy_key='s2';
  a:=public.soul_harvest_campaign_hunt_claims(others);
  if k<=2 then
   if a<>jsonb_build_array(jsonb_build_object('id',own,'context',jsonb_build_object('journey',0,'quests',jsonb_build_array('ober')))) then raise exception 'owned host enrollment seat %: %',k,a;end if;
  elsif a<>'[]'::jsonb then raise exception 'completed or different journey credited: %',k;end if;
 end loop;
 -- Host transfer must not rewrite the previously minted receipt.
 perform set_config('request.jwt.claim.sub',ids[1]::text,true);
 perform set_config('request.jwt.claims',jsonb_build_object('sub',ids[1],'role','authenticated','is_anonymous',false)::text,true);
 perform public.soul_harvest_party('leave');
 perform set_config('request.jwt.claim.sub',ids[2]::text,true);
 perform set_config('request.jwt.claims',jsonb_build_object('sub',ids[2],'role','authenticated','is_anonymous',false)::text,true);
 select id into own from soul_harvest_private.combat_xp where party_id=p and user_id=ids[2] and enemy_key='s2';
 a:=public.soul_harvest_campaign_hunt_claims(array[own]);
 if jsonb_array_length(a)<>1 then raise exception 'receipt lost during host transfer';end if;
 perform public.soul_harvest_ack_combat_xp(array[own]);
 if public.soul_harvest_campaign_hunt_claims(array[own])<>'[]'::jsonb then raise exception 'acknowledged receipt returned';end if;
end $test$;
rollback;
