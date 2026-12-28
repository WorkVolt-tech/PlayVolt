-- Rollback-only integration test; no retained users.
begin;
do $test$
declare ids uuid[]:=array[gen_random_uuid(),gen_random_uuid(),gen_random_uuid(),gen_random_uuid()]; p uuid; code text; r jsonb; k integer; proof jsonb; expected jsonb:='[{"journey":0,"relic":"road1#0","map":"road1","region":"road"}]'::jsonb;
begin
 for k in 1..4 loop
  insert into auth.users(id,email,raw_user_meta_data,raw_app_meta_data,created_at,updated_at)
  values(ids[k],'campaign-relic-fixture-'||ids[k]||'@example.invalid',jsonb_build_object('nickname','Relic fixture'),'{}',now(),now());
  insert into public.soul_harvest_character_saves(user_id,character,revision)
  values(ids[k],jsonb_build_object('v',1,'journey',case when k=4 then 1 else 0 end,'visited',jsonb_build_array('road1','road2'),'relics',case when k=2 then '["road2#0"]'::jsonb when k=3 then '["road1#0"]'::jsonb else '[]'::jsonb end,'kills',jsonb_build_object('road',k),'gold',20,'level',k),1);
  perform set_config('request.jwt.claim.sub',ids[k]::text,true);
  perform set_config('request.jwt.claims',jsonb_build_object('sub',ids[k],'role','authenticated','is_anonymous',false)::text,true);
  if k=1 then r:=public.soul_harvest_party('create');p:=(r->>'id')::uuid;code:=r->>'code';else r:=public.soul_harvest_party('join',code);end if;
  r:=public.soul_harvest_campaign_relic_pose(jsonb_build_object('map','road1','x',1275+k,'y',174));
  if r->'campaignRelics'<>'[]'::jsonb or jsonb_typeof(r->'campaignItems')<>'array' then raise exception 'early receipt or item regression';end if;
 end loop;
 perform set_config('request.jwt.claim.sub',ids[1]::text,true);
 perform set_config('request.jwt.claims',jsonb_build_object('sub',ids[1],'role','authenticated','is_anonymous',false)::text,true);
 proof:=jsonb_build_object('map','road1','relic','road1#0','journey',0,'room',p);
 r:=public.soul_harvest_campaign_relic_pose('{"map":"road1","x":1275,"y":174}',null,proof);
 if r->>'relicAccepted'<>'false' then raise exception 'uncollected relic accepted';end if;
 update public.soul_harvest_character_saves set character=character||'{"relics":["road1#0"]}'::jsonb where user_id=ids[1];
 r:=public.soul_harvest_campaign_relic_pose('{"map":"road1","x":1275,"y":174}',null,proof||jsonb_build_object('room',gen_random_uuid()));
 if r->>'relicAccepted'<>'false' then raise exception 'wrong-room proof accepted';end if;
 r:=public.soul_harvest_campaign_relic_pose('{"map":"road1","x":1275,"y":174}',null,proof||'{"relic":"road1#99"}'::jsonb);
 if r->>'relicAccepted'<>'false' then raise exception 'unknown relic accepted';end if;
 r:=public.soul_harvest_campaign_relic_pose('{"map":"road1","x":300,"y":174}',null,proof);
 if r->>'relicAccepted'<>'false' then raise exception 'distant proof accepted';end if;
 r:=public.soul_harvest_campaign_relic_pose('{"map":"road1","x":1275,"y":174,"dead":true}',null,proof);
 if r->>'relicAccepted'<>'false' then raise exception 'dead proof accepted';end if;
 r:=public.soul_harvest_campaign_relic_pose('{"map":"road1","x":1275,"y":174}');
 if r->>'relicAccepted'<>'false' then raise exception 'unsolicited relic accepted';end if;
 r:=public.soul_harvest_campaign_relic_pose('{"map":"road1","x":1275,"y":174}',null,proof);
 if r->>'relicAccepted'<>'true' then raise exception 'completion not accepted';end if;
 perform public.soul_harvest_campaign_relic_pose('{"map":"road1","x":1275,"y":174}',null,proof);
 if (select count(*) from soul_harvest_private.campaign_relic_receipts where user_id=any(ids))<>1 then raise exception 'wrong receipt eligibility or replay';end if;
 for k in 2..4 loop
  perform set_config('request.jwt.claim.sub',ids[k]::text,true);
  perform set_config('request.jwt.claims',jsonb_build_object('sub',ids[k],'role','authenticated','is_anonymous',false)::text,true);
  r:=public.soul_harvest_campaign_relic_pose('{"map":"road2","x":935,"y":344}');
  if k=2 and r->'campaignRelics'<>expected then raise exception 'receipt missing after map change';end if;
  if k>2 and r->'campaignRelics'<>'[]'::jsonb then raise exception 'ineligible receipt';end if;
 end loop;
 perform set_config('request.jwt.claim.sub',ids[2]::text,true);
 perform set_config('request.jwt.claims',jsonb_build_object('sub',ids[2],'role','authenticated','is_anonymous',false)::text,true);
 update public.soul_harvest_character_saves set character=character||'{"relics":["road1#0","road2#0"]}'::jsonb where user_id=ids[2];
 r:=public.soul_harvest_campaign_relic_pose('{"map":"road2","x":935,"y":344,"dead":true}');
 if r->'campaignRelics'<>'[]'::jsonb then raise exception 'persisted receipt not cleared';end if;
 update public.soul_harvest_character_saves set character=character||'{"relics":["road1#0"]}'::jsonb where user_id=ids[2];
 perform set_config('request.jwt.claim.sub',ids[1]::text,true);
 perform set_config('request.jwt.claims',jsonb_build_object('sub',ids[1],'role','authenticated','is_anonymous',false)::text,true);
 update public.soul_harvest_character_saves set character=character||'{"relics":["road1#0","road2#0"]}'::jsonb where user_id=ids[1];
 proof:=jsonb_build_object('map','road2','relic','road2#0','journey',0,'room',p);
 r:=public.soul_harvest_campaign_relic_pose('{"map":"road2","x":935,"y":344}',null,proof);
 if r->>'relicAccepted'<>'true' or not exists(select 1 from soul_harvest_private.campaign_relic_receipts where user_id=ids[3] and relic_id='road2#0') then raise exception 'second relic missing';end if;
 if exists(select 1 from soul_harvest_private.campaign_relic_receipts where user_id=ids[2] and relic_id='road2#0') then raise exception 'dead recipient credited';end if;
 if exists(select 1 from public.soul_harvest_character_saves where user_id=any(ids) and (character->>'gold'<>'20' or character->>'level'<>character->'kills'->>'road')) then raise exception 'personal advancement was changed';end if;
 if has_function_privilege('anon','public.soul_harvest_campaign_relic_pose(jsonb,jsonb,jsonb)','EXECUTE') or has_table_privilege('authenticated','soul_harvest_private.campaign_relic_receipts','SELECT') then raise exception 'unsafe grants';end if;
end $test$;
rollback;
