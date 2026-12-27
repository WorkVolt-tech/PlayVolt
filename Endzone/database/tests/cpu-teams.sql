-- Step 108: computer teams — list, challenge, prepare/ack through the runtime, settlement, guards.
begin;
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',true);
select public.endzone_create_career('coach','Coach B','Team B','#123456','QB',1);
do $$declare l jsonb;r jsonb;r2 jsonb;begin
 l:=public.endzone_cpu_teams();
 if jsonb_array_length(l->'teams')<>8 or l->'open'<>'null'::jsonb then raise exception 'list: %',l;end if;
 if (l->'teams'->0->>'strength')::int>=(l->'teams'->7->>'strength')::int then raise exception 'tiers get stronger';end if;
 r:=public.endzone_challenge_cpu((l->'teams'->0->>'teamId')::uuid,'c8000000-0000-4000-8000-000000000001');
 r2:=public.endzone_challenge_cpu((l->'teams'->0->>'teamId')::uuid,'c8000000-0000-4000-8000-000000000001');
 if r->>'matchId'<>r2->>'matchId' or r->>'homeTeam'<>'Team B' or r->>'awayTeam'<>'Harbor City Ironclads' then raise exception 'challenge: %',r;end if;
 begin perform public.endzone_challenge_cpu((l->'teams'->1->>'teamId')::uuid,gen_random_uuid());raise exception 'expected one open';exception when others then if sqlerrm<>'CPU_MATCH_OPEN' then raise;end if;end;
 if public.endzone_cpu_teams()->'open'->>'matchId'<>r->>'matchId' then raise exception 'open match listed';end if;
end$$;
reset role;
do $$declare coach uuid:='10000000-0000-4000-8000-000000000002';m uuid;j jsonb;j2 jsonb;plist jsonb;final jsonb:='{"phase":"finished","quarter":4,"seconds":0,"playNumber":1,"score":{"home":14,"away":7}}';
 cxp bigint;fxp bigint;team uuid;sk text;begin
 select match_id,team_id into m,team from endzone_private.endzone_cpu_matches where coach_user=coach;
 begin perform public.endzone_runtime_prepare(m,'10000000-0000-4000-8000-000000000001');raise exception 'expected coach check';exception when others then if sqlerrm<>'MATCH_REQUIRED' then raise;end if;end;
 begin perform public.endzone_runtime_settle(m,final,'[]');raise exception 'expected not initialized';exception when others then if sqlerrm<>'MATCH_NOT_INITIALIZED' then raise;end if;end;
 j:=public.endzone_runtime_prepare(m,coach);j2:=public.endzone_runtime_prepare(m,coach);
 if j<>j2 or j->>'cpu'<>'away' or j->>'awayUser'<>team::text or j->>'status'<>'locked' or jsonb_array_length(j->'away')<>32 or jsonb_array_length(j->'home')<22 then raise exception 'snapshot';end if;
 if exists(select 1 from jsonb_array_elements(j->'away') x where x->>'contractId' is not null or x->>'rosterUser'<>team::text or x->'aiStats' is null) then raise exception 'computer side';end if;
 if not (j ? 'morale') or exists(select 1 from jsonb_object_keys(j->'morale') k where k not like '%:home:%') then raise exception 'morale for the coach''s side only';end if;
 if not public.endzone_runtime_ack(m,coach) or public.endzone_runtime_ack(m,coach) then raise exception 'ack';end if;
 -- Plays: 11 per side on one play; the coach's slot 1 and the computer's slot 1 near a rating point.
 update public.endzone_roster_players set growth_xp=endzone_private.endzone_ai_point_cost_for(rating,growth)-10 where user_id=coach and slot=1;
 update endzone_private.endzone_cpu_players set growth_xp=endzone_private.endzone_ai_point_cost_for(rating,growth)-10 where team_id=team and slot=1;
 select jsonb_agg(jsonb_build_object('id',x->>'id','plays',case when (x->>'slot')::int<=11 then 1 else 0 end,
  'health',case when (x->>'slot')::int<=11 then jsonb_set(x->'health',array['lastExposure'],to_jsonb((x->'health'->>'lastExposure')::bigint+1)) else x->'health' end) order by x->>'id') into plist
  from jsonb_array_elements((j->'home')||(j->'away')) x;
 -- A roster change during the match: that player is skipped, not the whole settlement.
 update public.endzone_roster_players set health_revision=health_revision+1 where user_id=coach and slot=2;
 select xp into cxp from public.endzone_coaches where user_id=coach;select xp into fxp from public.endzone_franchises where user_id=coach;
 begin perform public.endzone_runtime_settle(m,jsonb_set(final,'{playNumber}','2'),plist);raise exception 'expected participation';exception when others then if sqlerrm<>'INCOMPLETE_PARTICIPATION' then raise;end if;end;
 if not public.endzone_runtime_settle(m,final,plist) or public.endzone_runtime_settle(m,final,plist) then raise exception 'settle/retry';end if;
 if (select status from endzone_private.endzone_cpu_matches where match_id=m)<>'settled' or (select (results->>'skipped')::int from endzone_private.endzone_cpu_matches where match_id=m)<>1 then raise exception 'settled with one skip';end if;
 if (select xp from public.endzone_coaches where user_id=coach)<>cxp+240 or (select xp from public.endzone_franchises where user_id=coach)<>fxp+210 then raise exception 'coach/franchise 60%% XP';end if;
 if (select wins from public.endzone_franchises where user_id=coach)<>0 then raise exception 'no league win from a computer match';end if;
 if (select losses from endzone_private.endzone_cpu_teams where team_id=team)<>1 then raise exception 'computer team record';end if;
 if (select xp from public.endzone_roster_players where user_id=coach and slot=1)<>200 or (select growth_xp from public.endzone_roster_players where user_id=coach and slot=1)<>190 then raise exception 'coach computer player growth';end if;
 if (select xp from endzone_private.endzone_cpu_players where team_id=team and slot=1)<>150 or (select growth_xp from endzone_private.endzone_cpu_players where team_id=team and slot=1)<>140 then raise exception 'computer team growth';end if;
 if (select health_revision from endzone_private.endzone_cpu_players where team_id=team and slot=1)<>1 or (select (health->>'lastRecoveryMatch')::int from endzone_private.endzone_cpu_players where team_id=team and slot=1)<>1 then raise exception 'computer team health';end if;
 if (select xp from public.endzone_roster_players where user_id=coach and slot=2)<>0 then raise exception 'skipped player untouched';end if;
end$$;
-- A new challenge after the settled one; an unplayed match can be aborted.
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',true);
do $$declare l jsonb:=public.endzone_cpu_teams();r jsonb;begin
 if l->'open'<>'null'::jsonb or (l->'teams'->0->'vsYou'->>'wins')::int<>1 then raise exception 'after settle: %',l->'teams'->0;end if;
 r:=public.endzone_challenge_cpu((l->'teams'->7->>'teamId')::uuid,gen_random_uuid());
 if jsonb_array_length(public.endzone_cpu_match_history())<>1 then raise exception 'history';end if;
 perform set_config('test.match',r->>'matchId',true);
end$$;
reset role;
do $$declare m uuid:=current_setting('test.match')::uuid;coach uuid:='10000000-0000-4000-8000-000000000002';begin
 perform public.endzone_runtime_prepare(m,coach);perform public.endzone_runtime_ack(m,coach);
 if not public.endzone_runtime_abort_unplayed(m) or public.endzone_runtime_abort_unplayed(m) then raise exception 'abort';end if;
 if has_function_privilege('authenticated','public.endzone_runtime_settle(uuid,jsonb,jsonb)','execute') or has_function_privilege('anon','public.endzone_cpu_teams()','execute')
  or has_table_privilege('authenticated','endzone_private.endzone_cpu_players','select') then raise exception 'grants';end if;
 -- The coach-vs-coach runtime still rejects unknown matches.
 begin perform public.endzone_runtime_prepare(gen_random_uuid(),coach);raise exception 'expected unknown';exception when others then if sqlerrm<>'MATCH_REQUIRED' then raise;end if;end;
end$$;
rollback;
