-- Rollback-only live contract regression; no retained users.
begin;
do $test$
declare ids uuid[]:=array[gen_random_uuid(),gen_random_uuid(),gen_random_uuid(),gen_random_uuid()]; p uuid; code text; r jsonb; k integer; expected jsonb:='[{"journey":0,"quest":"aldric","map":"wood1"}]'::jsonb;
begin
 for k in 1..4 loop
  insert into auth.users(id,email,raw_user_meta_data,raw_app_meta_data,created_at,updated_at)
  values(ids[k],'campaign-item-fixture-'||ids[k]||'@example.invalid',jsonb_build_object('nickname','Item fixture'),'{}',now(),now());
  insert into public.soul_harvest_character_saves(user_id,character,revision)
  values(ids[k],jsonb_build_object('v',1,'journey',case when k=4 then 1 else 0 end,'visited',jsonb_build_array('road1','clock1'),'qitems','[]'::jsonb,'quests',case when k=1 then '{"aldric":"active","tink":"active"}'::jsonb when k=3 then '{"aldric":"done"}'::jsonb else '{}'::jsonb end),1);
  perform set_config('request.jwt.claim.sub',ids[k]::text,true);
  perform set_config('request.jwt.claims',jsonb_build_object('sub',ids[k],'role','authenticated','is_anonymous',false)::text,true);
  if k=1 then r:=public.soul_harvest_party('create');p:=(r->>'id')::uuid;code:=r->>'code';else r:=public.soul_harvest_party('join',code);end if;
  r:=public.soul_harvest_campaign_item_pose(jsonb_build_object('map','wood1','x',1700+k,'y',404));
  if r->'campaignItems'<>'[]'::jsonb then raise exception 'early receipt';end if;
 end loop;
 perform set_config('request.jwt.claim.sub',ids[1]::text,true);
 perform set_config('request.jwt.claims',jsonb_build_object('sub',ids[1],'role','authenticated','is_anonymous',false)::text,true);
 r:=public.soul_harvest_campaign_item_pose('{"map":"wood1","x":2010,"y":404,"dead":true}');
 if r->'campaignItems'<>'[]'::jsonb then raise exception 'dead pickup';end if;
 r:=public.soul_harvest_campaign_item_pose('{"map":"wood1","x":2010,"y":404}');
 if r->'campaignItems'<>expected then raise exception 'collector receipt missing: %',r;end if;
 perform public.soul_harvest_campaign_item_pose('{"map":"wood1","x":2010,"y":404}');
 if (select count(*) from soul_harvest_private.campaign_item_receipts where user_id=any(ids))<>2 then raise exception 'wrong eligibility/replay';end if;
 for k in 2..4 loop
  perform set_config('request.jwt.claim.sub',ids[k]::text,true);
  perform set_config('request.jwt.claims',jsonb_build_object('sub',ids[k],'role','authenticated','is_anonymous',false)::text,true);
  r:=public.soul_harvest_campaign_item_pose('{"map":"road1","x":100,"y":300}');
  if k=2 and r->'campaignItems'<>expected then raise exception 'owned receipt not retained after map change';end if;
  if k>2 and r->'campaignItems'<>'[]'::jsonb then raise exception 'ineligible receipt';end if;
 end loop;
 perform set_config('request.jwt.claim.sub',ids[2]::text,true);
 perform set_config('request.jwt.claims',jsonb_build_object('sub',ids[2],'role','authenticated','is_anonymous',false)::text,true);
 update public.soul_harvest_character_saves set character=character||'{"quests":{"aldric":"active"},"qitems":["aldric"]}'::jsonb where user_id=ids[2];
 r:=public.soul_harvest_campaign_item_pose('{"map":"road1","x":100,"y":300}');
 if r->'campaignItems'<>'[]'::jsonb then raise exception 'persisted quest receipt not cleared';end if;
 -- Second catalogue item and recipient range/dead gates.
 perform public.soul_harvest_campaign_item_pose('{"map":"clock3","x":1050,"y":454,"dead":true}');
 perform set_config('request.jwt.claim.sub',ids[1]::text,true);
 perform set_config('request.jwt.claims',jsonb_build_object('sub',ids[1],'role','authenticated','is_anonymous',false)::text,true);
 r:=public.soul_harvest_campaign_item_pose('{"map":"clock3","x":1130,"y":454}');
 if not (r->'campaignItems' @> '[{"quest":"tink","map":"clock3","journey":0}]'::jsonb) then raise exception 'second item missing';end if;
 if exists(select 1 from soul_harvest_private.campaign_item_receipts where user_id=ids[2] and quest_id='tink') then raise exception 'dead recipient credited';end if;
 if has_function_privilege('anon','public.soul_harvest_campaign_item_pose(jsonb)','EXECUTE') or has_table_privilege('authenticated','soul_harvest_private.campaign_item_receipts','SELECT') then raise exception 'unsafe grants';end if;
end $test$;
rollback;
