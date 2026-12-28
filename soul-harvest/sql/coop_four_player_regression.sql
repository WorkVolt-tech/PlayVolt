-- Rollback-only synthetic account fixture. Run as database administrator on the shared Game DB; never apply as a migration.
begin;
do $test$
declare
 ids uuid[]:=array[gen_random_uuid(),gen_random_uuid(),gen_random_uuid(),gen_random_uuid(),gen_random_uuid()];
 k integer; a jsonb; z jsonb; p uuid; code text; hit uuid:=gen_random_uuid(); final_hit uuid:=gen_random_uuid(); e jsonb; next_host uuid;
begin
 for k in 1..5 loop
  insert into auth.users(id, email, raw_user_meta_data, raw_app_meta_data, created_at, updated_at)
   values(ids[k], 'coop-regression-'||ids[k]||'@example.invalid',jsonb_build_object('nickname','Coop-'||left(ids[k]::text,8)),'{}',now(),now());
 end loop;
 for k in 1..4 loop
  perform set_config('request.jwt.claim.sub',ids[k]::text,true);
  perform set_config('request.jwt.claims',jsonb_build_object('sub',ids[k],'role','authenticated','is_anonymous',false)::text,true);
  if k=1 then
   a:=public.soul_harvest_party('create_open');p:=(a->>'id')::uuid;code:=a->>'code';
  elsif k=2 then a:=public.soul_harvest_party('join_open',p::text);
  else a:=public.soul_harvest_party('join',code);
  end if;
  if (a->>'id')::uuid is distinct from p or jsonb_array_length(a->'members')<>k then raise exception 'seat % join',k; end if;
  perform public.soul_harvest_sync_pose(jsonb_build_object('map','road1','x',300+k,'y',300));
 end loop;
 perform set_config('request.jwt.claim.sub',ids[5]::text,true);
 perform set_config('request.jwt.claims',jsonb_build_object('sub',ids[5],'role','authenticated','is_anonymous',false)::text,true);
 begin
  perform public.soul_harvest_party('join',code);
  raise exception 'overflow accepted';
 exception when raise_exception then if sqlerrm<>'Party is full' then raise; end if; end;
 if exists(select 1 from jsonb_array_elements(public.soul_harvest_party('browse')) x where x->>'id'=p::text) then raise exception 'full room listed'; end if;
 perform set_config('request.jwt.claim.sub',ids[1]::text,true);
 perform set_config('request.jwt.claims',jsonb_build_object('sub',ids[1],'role','authenticated','is_anonymous',false)::text,true);
 z:=public.soul_harvest_sync_pose(jsonb_build_object('map','road1','x',301,'y',300));
 if jsonb_array_length(z->'peers')<>3 then raise exception 'host peer count'; end if;
 z:=public.soul_harvest_combat_sync('road1',jsonb_build_array(jsonb_build_object('key','s0','hp',100,'xp',100,'x',300,'y',300,'generation',0)), '[]');
 e:=z->'enemies'->0;
 if (z->>'size')::int<>4 or z->>'leader'<>'true' or (e->>'hp')::int<>325 then raise exception 'four-player spawn balance: %',z; end if;
 for k in 2..4 loop
  perform set_config('request.jwt.claim.sub',ids[k]::text,true);
  perform set_config('request.jwt.claims',jsonb_build_object('sub',ids[k],'role','authenticated','is_anonymous',false)::text,true);
  z:=public.soul_harvest_combat_sync('road1','[]','[]');
  if z->>'leader'<>'false' or (z->'enemies'->0->>'hp')::int<>325 then raise exception 'follower snapshot %',k;end if;
 end loop;
 z:=public.soul_harvest_combat_sync('road1','[]',jsonb_build_array(jsonb_build_object('key','s0','id',hit,'generation',0,'damage',100)));
 if (z->'enemies'->0->>'hp')::int<>225 then raise exception 'first hit'; end if;
 z:=public.soul_harvest_combat_sync('road1','[]',jsonb_build_array(jsonb_build_object('key','s0','id',hit,'generation',0,'damage',100)));
 if (z->'enemies'->0->>'hp')::int<>225 then raise exception 'duplicate hit applied'; end if;
 z:=public.soul_harvest_combat_sync('road1','[]',jsonb_build_array(jsonb_build_object('key','s0','id',final_hit,'generation',0,'damage',225)));
 if (z->'enemies'->0->>'hp')::int<>0 or jsonb_array_length(z->'xpClaims')<>1 then raise exception 'shared defeat';end if;
 for k in 1..4 loop
  perform set_config('request.jwt.claim.sub',ids[k]::text,true);
  perform set_config('request.jwt.claims',jsonb_build_object('sub',ids[k],'role','authenticated','is_anonymous',false)::text,true);
  z:=public.soul_harvest_combat_sync('road1','[]',jsonb_build_array(jsonb_build_object('key','s0','id',hit,'generation',0,'damage',325)));
  if jsonb_array_length(z->'xpClaims')<>1 or (z->'xpClaims'->0->>'xp')::int<>175 then raise exception 'reward claim %',k;end if;
 end loop;
 update soul_harvest_private.members set seen_at=now()-interval '40 seconds',pose_at=now()-interval '40 seconds' where user_id=ids[4];
 z:=public.soul_harvest_party('status');
 if jsonb_array_length(z->'members')<>4 then raise exception 'reconnect seat lost';end if;
 z:=public.soul_harvest_sync_pose(jsonb_build_object('map','road1','x',304,'y',300));
 if (z->>'party')::uuid is distinct from p or jsonb_array_length(z->'peers')<>3 then raise exception 'reconnected fourth seat';end if;
 perform set_config('request.jwt.claim.sub',ids[1]::text,true);
 perform set_config('request.jwt.claims',jsonb_build_object('sub',ids[1],'role','authenticated','is_anonymous',false)::text,true);
 select user_id into next_host from soul_harvest_private.members where party_id=p and user_id<>ids[1] order by joined_at,user_id limit 1;
 perform public.soul_harvest_party('leave');
 perform set_config('request.jwt.claim.sub',ids[2]::text,true);
 perform set_config('request.jwt.claims',jsonb_build_object('sub',ids[2],'role','authenticated','is_anonymous',false)::text,true);
 z:=public.soul_harvest_party('status');
 if (z->>'host_id')::uuid is distinct from next_host or jsonb_array_length(z->'members')<>3 then raise exception 'host transfer';end if;
 perform set_config('request.jwt.claim.sub',ids[5]::text,true);
 perform set_config('request.jwt.claims',jsonb_build_object('sub',ids[5],'role','authenticated','is_anonymous',false)::text,true);
 z:=public.soul_harvest_party('join',code);
 if jsonb_array_length(z->'members')<>4 then raise exception 'replacement seat failed';end if;
 for k in 2..5 loop
  perform set_config('request.jwt.claim.sub',ids[k]::text,true);
  perform set_config('request.jwt.claims',jsonb_build_object('sub',ids[k],'role','authenticated','is_anonymous',false)::text,true);
  perform public.soul_harvest_party('leave');
 end loop;
 if exists(select 1 from soul_harvest_private.parties where id=p) then raise exception 'empty cleanup';end if;
end
$test$;
select 'four-player capacity, 5th rejection, shared 325 hp, 175 xp per member, duplicate prevention, reconnect, transfer, replacement and empty cleanup passed' as result;
rollback;
