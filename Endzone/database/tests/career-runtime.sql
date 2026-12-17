begin;
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
select public.endzone_create_career('coach','Coach A','Team A','#123456','QB',1);
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',true);
select public.endzone_create_career('coach','Coach B','Team B','#123456','QB',1);
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
select public.endzone_invite_coach((public.endzone_trade_teams(null)->0->>'teamId')::uuid,'e2000000-0000-4000-8000-000000000001');
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',true);
select public.endzone_respond_match_invitation('e2000000-0000-4000-8000-000000000001','accept');
do $$begin
 begin perform public.endzone_runtime_prepare('e2000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000002');raise exception 'expected denied';exception when insufficient_privilege then null;end;
end$$;
reset role;
set local role service_role;
do $$declare m uuid:='e2000000-0000-4000-8000-000000000001';u uuid:='10000000-0000-4000-8000-000000000002';j jsonb;players jsonb;f jsonb:='{"phase":"finished","quarter":4,"seconds":0,"playNumber":1,"score":{"home":21,"away":14}}';
begin
 begin perform public.endzone_runtime_prepare(m,'10000000-0000-4000-8000-000000000099');raise exception 'expected denied';exception when others then if sqlerrm<>'MATCH_REQUIRED' then raise;end if;end;
 j:=public.endzone_runtime_prepare(m,u);
 if j<>public.endzone_runtime_prepare(m,u) then raise exception 'prepare retry';end if;
 begin perform public.endzone_runtime_settle(m,'{}','[]');raise exception 'expected ack';exception when others then if sqlerrm<>'MATCH_NOT_INITIALIZED' then raise;end if;end;
 if not public.endzone_runtime_ack(m,u) or public.endzone_runtime_ack(m,u) then raise exception 'ack retry';end if;
 select jsonb_agg(jsonb_build_object('id',x->>'id','plays',case when (x->>'slot')::int<=11 then 1 else 0 end,'health',case when (x->>'slot')::int<=11 then jsonb_set(x->'health',array['lastExposure'],to_jsonb(1)) else x->'health' end) order by x->>'id') into players from jsonb_array_elements((j->'home')||(j->'away')) x;
 if not public.endzone_runtime_settle(m,f,players) or public.endzone_runtime_settle(m,f,players) then raise exception 'settlement retry';end if;
end$$;
reset role;
do $$begin
 if exists(select 1 from endzone_private.endzone_match_roster_locks) or (select count(*) from endzone_private.endzone_registered_match_receipts)<>1 then raise exception 'settlement';end if;
 if has_function_privilege('authenticated','public.endzone_runtime_settle(uuid,jsonb,jsonb)','execute') or has_function_privilege('anon','public.endzone_runtime_prepare(uuid,uuid)','execute') or has_function_privilege('authenticated','public.endzone_runtime_ack(uuid,uuid)','execute') then raise exception 'unexpected grant';end if;
end$$;
-- A second match is prepared but never acknowledged.
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
select public.endzone_invite_coach((public.endzone_trade_teams(null)->0->>'teamId')::uuid,'e2000000-0000-4000-8000-000000000002');
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',true);
select public.endzone_respond_match_invitation('e2000000-0000-4000-8000-000000000002','accept');
reset role;
set local role service_role;
select public.endzone_runtime_prepare('e2000000-0000-4000-8000-000000000002','10000000-0000-4000-8000-000000000002');
do $$begin
 if public.endzone_runtime_recover_preparation('e2000000-0000-4000-8000-000000000002') then raise exception 'premature recovery';end if;
 if public.endzone_runtime_recover_preparation('e2000000-0000-4000-8000-000000000001') then raise exception 'acknowledged match recovered';end if;
end$$;
reset role;
update endzone_private.endzone_match_invitations set expires_at=clock_timestamp()-interval '1 minute' where invitation_id='e2000000-0000-4000-8000-000000000002';
update endzone_private.endzone_match_rosters set captured_at=clock_timestamp()-interval '16 minutes' where match_id='e2000000-0000-4000-8000-000000000002';
set local role service_role;
do $$begin
 if not public.endzone_runtime_recover_preparation('e2000000-0000-4000-8000-000000000002') then raise exception 'recovery failed';end if;
 if public.endzone_runtime_recover_preparation('e2000000-0000-4000-8000-000000000002') then raise exception 'duplicate recovery';end if;
 begin perform public.endzone_runtime_ack('e2000000-0000-4000-8000-000000000002','10000000-0000-4000-8000-000000000002');raise exception 'late ack accepted';exception when others then if sqlerrm<>'MATCH_NOT_PREPARED' then raise;end if;end;
end$$;
reset role;
do $$begin
 if exists(select 1 from endzone_private.endzone_match_roster_locks) then raise exception 'orphan locks';end if;
 if has_function_privilege('authenticated','public.endzone_runtime_recover_preparation(uuid)','execute') or has_function_privilege('anon','public.endzone_runtime_recover_preparation(uuid)','execute') then raise exception 'unexpected recovery grant';end if;
end$$;

rollback;
