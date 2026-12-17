begin;
insert into auth.users values ('10000000-0000-4000-8000-000000000003');
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',true);
select public.endzone_create_career('coach','Coach B','Team B','#123456','QB',1);
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000003',true);
select public.endzone_create_career('coach','Coach C','Team C','#123456','QB',1);
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
select public.endzone_create_career('athlete','Player A','','#123456','QB',1);
select public.endzone_list_free_agent(1,100000000,true);
select public.endzone_apply_team(1,(select (x->>'teamId')::uuid from jsonb_array_elements(public.endzone_recruitment_teams(null)) x where x->>'name'='Team B'),'c1000000-0000-4000-8000-000000000001');
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',true);
select public.endzone_propose_contract('c1000000-0000-4000-8000-000000000001','c2000000-0000-4000-8000-000000000001',0,120000000,3,20000000,'starter');
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
select public.endzone_respond_contract('c1000000-0000-4000-8000-000000000001','c2000000-0000-4000-8000-000000000001','agree');
select public.endzone_sign_contract('c1000000-0000-4000-8000-000000000001','c2000000-0000-4000-8000-000000000001');
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',true);
do $$declare c uuid:='c2000000-0000-4000-8000-000000000001';t uuid:='c3000000-0000-4000-8000-000000000001';dst uuid;begin
 dst:=(public.endzone_trade_teams(null)->0->>'teamId')::uuid;
 if jsonb_array_length(public.endzone_trade_teams(null))<>1 then raise exception 'directory';end if;
 if public.endzone_propose_trade(c,dst,50000000,t)<>t or public.endzone_propose_trade(c,dst,50000000,t)<>t then raise exception 'retry';end if;
 begin perform public.endzone_propose_trade(c,dst,60000000,t);raise exception 'expected conflict';exception when others then if sqlerrm<>'REQUEST_CONFLICT' then raise;end if;end;
 begin perform public.endzone_respond_trade(t,'accept');raise exception 'expected consent';exception when others then if sqlerrm<>'RESPONSE_NOT_ALLOWED' then raise;end if;end;
end$$;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000003',true);
select public.endzone_respond_trade('c3000000-0000-4000-8000-000000000001','accept');
do $$begin
 if public.endzone_trade_inbox(null)->0->>'status'<>'pending' or (public.endzone_trade_inbox(null)->0->>'athleteAccepted')::boolean then raise exception 'athlete consent skipped';end if;
end$$;
reset role;
update public.endzone_franchises set balance_cents=0 where user_id='10000000-0000-4000-8000-000000000003';
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
do $$begin
 begin perform public.endzone_respond_trade('c3000000-0000-4000-8000-000000000001','accept');raise exception 'expected funds';exception when others then if sqlerrm<>'INSUFFICIENT_CASH' then raise;end if;end;
 if public.endzone_trade_inbox(1)->0->>'status'<>'pending' then raise exception 'partial consent';end if;
end$$;
reset role;
update public.endzone_franchises set balance_cents=10000000000 where user_id='10000000-0000-4000-8000-000000000003';
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
select public.endzone_respond_trade('c3000000-0000-4000-8000-000000000001','accept');
select public.endzone_respond_trade('c3000000-0000-4000-8000-000000000001','accept');
do $$begin
 if public.endzone_trade_inbox(1)->0->>'status'<>'ready' or public.endzone_contracts_snapshot(1)->0->>'team'<>'Team B' or (public.endzone_wallet_snapshot(1)->>'balanceCents')::bigint<>20000000 then raise exception 'consent mutated contract';end if;
end$$;
do $$begin begin perform endzone_private.endzone_capture_match_rosters(gen_random_uuid(),gen_random_uuid(),gen_random_uuid());raise exception 'expected denied';exception when insufficient_privilege then null;end;end$$;
reset role;
do $$
declare m uuid:='d1000000-0000-4000-8000-000000000001';m2 uuid:='d1000000-0000-4000-8000-000000000002';src uuid:='10000000-0000-4000-8000-000000000002';dst uuid:='10000000-0000-4000-8000-000000000003';ath uuid:='10000000-0000-4000-8000-000000000001';t uuid:='c3000000-0000-4000-8000-000000000001';j jsonb;player jsonb;
begin
 j:=endzone_private.endzone_capture_match_rosters(m,src,dst);
 if j<>endzone_private.endzone_capture_match_rosters(m,src,dst) or jsonb_array_length(j->'home')<>32 then raise exception 'capture retry';end if;
 player:=j->'home'->0;
 if player->>'athleteUser'<>ath::text or player->>'contractId'<>'c2000000-0000-4000-8000-000000000001' or player->>'id'<>m::text||':home:1' or player->'attributes'->>'throwAccuracy'<>'50' then raise exception 'registered binding';end if;
 if j->'away'->0->>'contractId' is not null or j->'away'->0->>'rating'<>'65' then raise exception 'AI binding';end if;
 begin perform endzone_private.endzone_capture_match_rosters(m2,src,dst);raise exception 'expected lock';exception when others then if sqlerrm<>'ROSTER_LOCKED' then raise;end if;end;
 begin perform endzone_private.endzone_execute_trade(t);raise exception 'expected locked trade';exception when others then if sqlerrm<>'ROSTER_LOCKED' then raise;end if;end;
 if exists(select 1 from endzone_private.endzone_trade_executions where trade_id=t) then raise exception 'partial transfer';end if;
 begin perform endzone_private.endzone_release_contract('c2000000-0000-4000-8000-000000000001');raise exception 'expected locked release';exception when others then if sqlerrm<>'ROSTER_LOCKED' then raise;end if;end;
 begin perform endzone_private.endzone_close_match_rosters(m,false);raise exception 'expected settlement';exception when others then if sqlerrm<>'SETTLEMENT_REQUIRED' then raise;end if;end;
end$$;
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
do $$begin
 if jsonb_array_length(public.endzone_athlete_discipline_matches(1))<>1 or public.endzone_athlete_discipline_matches(1)->0->>'matchId'<>'d1000000-0000-4000-8000-000000000001' then raise exception 'athlete discovery';end if;
 if public.endzone_athlete_discipline_matches(2)<>'[]'::jsonb then raise exception 'wrong athlete slot';end if;
 if public.endzone_athlete_behavior_snapshot(1)->'progress'->>'professionalism' is distinct from '50' then raise exception 'missing default behavior';end if;
 if public.endzone_athlete_behavior_snapshot(2) is not null then raise exception 'wrong behavior slot';end if;
 if public.endzone_coach_behavior_snapshot()<>'[]'::jsonb then raise exception 'athlete accessed coach roster';end if;
 if public.endzone_athlete_discipline_matches(1)->0 ? 'snapshot' then raise exception 'private snapshot exposed';end if;
end$$;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',true);
do $$begin
 if public.endzone_athlete_discipline_matches(1)<>'[]'::jsonb then raise exception 'coach saw athlete inbox';end if;
 if public.endzone_athlete_behavior_snapshot(1) is not null then raise exception 'coach accessed athlete profile';end if;
 if jsonb_array_length(public.endzone_coach_behavior_snapshot())<>1 then raise exception 'coach behavior roster';end if;
 if public.endzone_coach_behavior_snapshot()->0->'relationship'->>'trust' is distinct from '60' then raise exception 'relationship default';end if;
end$$;
do $$begin
 begin perform public.endzone_move_roster_depth(1,2,(public.endzone_roster_snapshot()->>'revision')::bigint);raise exception 'expected roster lock';exception when others then if sqlerrm<>'ROSTER_LOCKED' then raise;end if;end;
end$$;
reset role;
do $$declare m uuid:='d1000000-0000-4000-8000-000000000001';t uuid:='c3000000-0000-4000-8000-000000000001';begin
 if not endzone_private.endzone_close_match_rosters(m,true) or endzone_private.endzone_close_match_rosters(m,true) then raise exception 'abort retry';end if;
 if not endzone_private.endzone_execute_trade(t) then raise exception 'unlock';end if;
 if (select snapshot->'home'->0->>'athleteUser' from endzone_private.endzone_match_rosters where match_id=m)<>'10000000-0000-4000-8000-000000000001' then raise exception 'snapshot rewritten';end if;
 if has_table_privilege('authenticated','endzone_private.endzone_match_rosters','select') or has_function_privilege('authenticated','endzone_private.endzone_capture_match_rosters(uuid,uuid,uuid)','execute') then raise exception 'unexpected grant';end if;
end$$;
rollback;
