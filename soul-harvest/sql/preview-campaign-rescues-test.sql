-- Rollback-only integration test; no retained users.
begin;
do $test$
declare ids uuid[]:=array[gen_random_uuid(),gen_random_uuid(),gen_random_uuid(),gen_random_uuid()]; p uuid; code text; r jsonb; k integer; proof jsonb; expected jsonb:='[{"journey":0,"quest":"mortimer","map":"crypt1"}]'::jsonb;
begin
 for k in 1..4 loop
  insert into auth.users(id,email,raw_user_meta_data,raw_app_meta_data,created_at,updated_at)
  values(ids[k],'campaign-rescue-fixture-'||ids[k]||'@example.invalid',jsonb_build_object('nickname','Rescue fixture'),'{}',now(),now());
  insert into public.soul_harvest_character_saves(user_id,character,revision)
  values(ids[k],jsonb_build_object('v',1,'journey',case when k=4 then 1 else 0 end,'visited',jsonb_build_array('crypt1','frost1'),'broken','[]'::jsonb,'quests',case when k=1 then '{"mortimer":"active"}'::jsonb when k=3 then '{"mortimer":"done"}'::jsonb else '{}'::jsonb end),1);
  perform set_config('request.jwt.claim.sub',ids[k]::text,true);
  perform set_config('request.jwt.claims',jsonb_build_object('sub',ids[k],'role','authenticated','is_anonymous',false)::text,true);
  if k=1 then r:=public.soul_harvest_party('create');p:=(r->>'id')::uuid;code:=r->>'code';else r:=public.soul_harvest_party('join',code);end if;
  r:=public.soul_harvest_campaign_rescue_pose(jsonb_build_object('map','crypt1','x',950+k,'y',551));
  if r->'campaignRescues'<>'[]'::jsonb or jsonb_typeof(r->'campaignItems')<>'array' then raise exception 'early receipt or item regression';end if;
 end loop;
 perform set_config('request.jwt.claim.sub',ids[1]::text,true);
 perform set_config('request.jwt.claims',jsonb_build_object('sub',ids[1],'role','authenticated','is_anonymous',false)::text,true);
 proof:=jsonb_build_object('map','crypt1','quest','mortimer','journey',0,'room',p);
 r:=public.soul_harvest_campaign_rescue_pose('{"map":"crypt1","x":950,"y":551}',proof);
 if r->>'rescueAccepted'<>'false' then raise exception 'unbroken cage accepted';end if;
 update public.soul_harvest_character_saves set character=character||'{"broken":["cage_mortimer"]}'::jsonb where user_id=ids[1];
 r:=public.soul_harvest_campaign_rescue_pose('{"map":"crypt1","x":950,"y":551}',proof||jsonb_build_object('room',gen_random_uuid()));
 if r->>'rescueAccepted'<>'false' then raise exception 'wrong-room proof accepted';end if;
 r:=public.soul_harvest_campaign_rescue_pose('{"map":"crypt1","x":300,"y":551}',proof);
 if r->>'rescueAccepted'<>'false' then raise exception 'distant proof accepted';end if;
 r:=public.soul_harvest_campaign_rescue_pose('{"map":"crypt1","x":950,"y":551,"dead":true}',proof);
 if r->>'rescueAccepted'<>'false' then raise exception 'dead proof accepted';end if;
 r:=public.soul_harvest_campaign_rescue_pose('{"map":"crypt1","x":950,"y":551}');
 if r->>'rescueAccepted'<>'false' then raise exception 'unsolicited rescue accepted';end if;
 r:=public.soul_harvest_campaign_rescue_pose('{"map":"crypt1","x":950,"y":551}',proof);
 if r->>'rescueAccepted'<>'true' then raise exception 'completion not accepted';end if;
 perform public.soul_harvest_campaign_rescue_pose('{"map":"crypt1","x":950,"y":551}',proof);
 if (select count(*) from soul_harvest_private.campaign_rescue_receipts where user_id=any(ids))<>1 then raise exception 'wrong receipt eligibility or replay';end if;
 for k in 2..4 loop
  perform set_config('request.jwt.claim.sub',ids[k]::text,true);
  perform set_config('request.jwt.claims',jsonb_build_object('sub',ids[k],'role','authenticated','is_anonymous',false)::text,true);
  r:=public.soul_harvest_campaign_rescue_pose('{"map":"road1","x":100,"y":300}');
  if k=2 and r->'campaignRescues'<>expected then raise exception 'receipt missing after map change';end if;
  if k>2 and r->'campaignRescues'<>'[]'::jsonb then raise exception 'ineligible receipt';end if;
 end loop;
 perform set_config('request.jwt.claim.sub',ids[2]::text,true);
 perform set_config('request.jwt.claims',jsonb_build_object('sub',ids[2],'role','authenticated','is_anonymous',false)::text,true);
 update public.soul_harvest_character_saves set character=character||'{"quests":{"mortimer":"active"},"broken":["cage_mortimer"]}'::jsonb where user_id=ids[2];
 r:=public.soul_harvest_campaign_rescue_pose('{"map":"frost1","x":1150,"y":631,"dead":true}');
 if r->'campaignRescues'<>'[]'::jsonb then raise exception 'persisted receipt not cleared';end if;
 perform set_config('request.jwt.claim.sub',ids[1]::text,true);
 perform set_config('request.jwt.claims',jsonb_build_object('sub',ids[1],'role','authenticated','is_anonymous',false)::text,true);
 update public.soul_harvest_character_saves set character=character||'{"broken":["cage_mortimer","cage_yorren"]}'::jsonb where user_id=ids[1];
 proof:=jsonb_build_object('map','frost1','quest','yorren','journey',0,'room',p);
 r:=public.soul_harvest_campaign_rescue_pose('{"map":"frost1","x":1150,"y":631}',proof);
 if r->>'rescueAccepted'<>'true' or not(r->'campaignRescues' @> '[{"journey":0,"quest":"yorren","map":"frost1"}]'::jsonb) then raise exception 'second rescue before talk missing';end if;
 if exists(select 1 from soul_harvest_private.campaign_rescue_receipts where user_id=ids[2] and quest_id='yorren') then raise exception 'dead recipient credited';end if;
 if has_function_privilege('anon','public.soul_harvest_campaign_rescue_pose(jsonb,jsonb)','EXECUTE') or has_table_privilege('authenticated','soul_harvest_private.campaign_rescue_receipts','SELECT') then raise exception 'unsafe grants';end if;
end $test$;
rollback;
