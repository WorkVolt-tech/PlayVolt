-- Disposable integration fixture, never run against the shared Game DB.
begin;
insert into auth.users values ('10000000-0000-4000-8000-000000000003');
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
select public.endzone_create_career('athlete','Workout A','','#123456','QB',1);
select public.endzone_create_career('athlete','Workout B','','#123456','WR',2);
do $$
declare r jsonb;s jsonb;rid uuid:='62000000-0000-4000-8000-000000000001';
begin
 s:=public.endzone_physical_training_snapshot(1);
 if (s->>'age')::int<>22 or (s->>'growthUnits')::int<>125 or not (s->'attributes' ? 'speed') or (s->'attributes' ? 'intelligence') then raise exception 'invalid workout projection';end if;
 begin perform public.endzone_complete_physical_training(1,0,0,gen_random_uuid(),'workout','intelligence');raise exception 'expected invalid physical attribute';exception when others then if sqlerrm<>'INVALID_ATTRIBUTE' then raise;end if;end;
 r:=public.endzone_complete_physical_training(1,0,0,rid,'workout','speed');
 if (r->>'pointsGained')::int<>1 or (r->>'carry')::int<>25 or (r->>'awardedXP')::int<>50 or (r->>'fatigue')::int<>20 then raise exception 'rookie gain';end if;
 if r is distinct from public.endzone_complete_physical_training(1,0,0,rid,'workout','speed') then raise exception 'retry';end if;
 begin perform public.endzone_complete_physical_training(1,0,0,rid,'recovery',null);raise exception 'expected conflict';exception when others then if sqlerrm<>'REQUEST_CONFLICT' then raise;end if;end;
 begin perform public.endzone_complete_physical_training(1,0,1,gen_random_uuid(),'workout','speed');raise exception 'expected stale progression';exception when others then if sqlerrm<>'STALE_PROGRESSION' then raise;end if;end;
 begin perform public.endzone_complete_physical_training(1,1,0,gen_random_uuid(),'workout','speed');raise exception 'expected stale health';exception when others then if sqlerrm<>'STALE_HEALTH' then raise;end if;end;
 begin perform public.endzone_complete_physical_training(1,1,1,gen_random_uuid(),'recovery',null);raise exception 'expected shared cooldown';exception when others then if sqlerrm<>'TRAINING_COOLDOWN' then raise;end if;end;
 if (select (attributes->>'speed')::int from public.endzone_athletes where slot=1)<>51 or (select xp from public.endzone_athletes where slot=1)<>50 or (select xp from public.endzone_athletes where slot=2)<>0 then raise exception 'earned attribute or slot isolation';end if;
 if public.endzone_complete_film_study(1,1,gen_random_uuid())<>50 then raise exception 'film study wrongly age limited';end if;
end$$;
reset role;
-- Disposable calendar transition + elapsed cooldown; production only uses private world year authority.
insert into endzone_private.endzone_world_years(year_no,starts_at,ends_at) values(14,now()-interval '1 hour',now()+interval '1 day');
update endzone_private.endzone_physical_training set completed_at=now()-interval '25 hours';
set local role authenticated;
do $$declare r jsonb;begin
 if (public.endzone_physical_training_snapshot(1)->>'age')::int<>35 then raise exception 'world age';end if;
 r:=public.endzone_complete_physical_training(1,2,1,'62000000-0000-4000-8000-000000000002','workout','speed');
 if (r->>'gainUnits')::int<>85 or (r->>'pointsGained')::int<>1 or (r->>'carry')::int<>10 or (r->>'fatigue')::int<>40 then raise exception 'veteran fractional gain';end if;
 if (public.endzone_athlete_progress(1)->'attributes'->>'speed')::int<>52 then raise exception 'earned gain';end if;
end$$;
reset role;
update endzone_private.endzone_physical_training set completed_at=now()-interval '25 hours' where request_id='62000000-0000-4000-8000-000000000002';
update public.endzone_athletes set health=jsonb_set(jsonb_set(health,array['fatigue'],'80'),array['injury'],'{"severity":"moderate","type":"strain","remainingMatches":2,"cleared":false}') where user_id='10000000-0000-4000-8000-000000000001' and slot=1;
set local role authenticated;
do $$declare r jsonb;h jsonb;begin
 begin perform public.endzone_complete_physical_training(1,3,2,gen_random_uuid(),'workout','strength');raise exception 'expected medical block';exception when others then if sqlerrm<>'INJURY_RECOVERY_REQUIRED' then raise;end if;end;
 r:=public.endzone_complete_physical_training(1,3,2,'62000000-0000-4000-8000-000000000003','recovery',null);
 h:=public.endzone_athlete_health(1)->'health';
 if (r->>'fatigue')::int<>50 or (r->>'awardedXP')::int<>0 or h->'injury'->>'remainingMatches'<>'2' or h->'injury'->>'cleared'<>'false' then raise exception 'recovery bypassed injury';end if;
 if (public.endzone_physical_training_snapshot(1)->'attributes'->'speed'->>'carry')::int<>10 then raise exception 'recovery lost carry';end if;
end$$;
reset role;
update public.endzone_athletes set health=jsonb_set(health,array['fatigue'],'80') where user_id='10000000-0000-4000-8000-000000000001' and slot=2;
set local role authenticated;
do $$begin
 begin perform public.endzone_complete_physical_training(2,0,0,gen_random_uuid(),'workout','speed');raise exception 'expected fatigue block';exception when others then if sqlerrm<>'FATIGUE_RECOVERY_REQUIRED' then raise;end if;end;
end$$;
reset role;
update public.endzone_athletes set health=jsonb_set(health,array['fatigue'],'0'),attributes=jsonb_set(attributes,array['speed'],'95') where user_id='10000000-0000-4000-8000-000000000001' and slot=2;
set local role authenticated;
do $$begin
 begin perform public.endzone_complete_physical_training(2,0,0,gen_random_uuid(),'workout','speed');raise exception 'expected cap';exception when others then if sqlerrm<>'ATTRIBUTE_CAP' then raise;end if;end;
 begin perform public.endzone_complete_physical_training(2,0,0,gen_random_uuid(),'recovery',null);raise exception 'expected no fatigue';exception when others then if sqlerrm<>'RECOVERY_NOT_REQUIRED' then raise;end if;end;
end$$;
-- Sign athlete B and verify captured match prevents both workout and recovery.
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',true);
select public.endzone_create_career('coach','Coach B','Team B','#123456','QB',1);
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000003',true);
select public.endzone_create_career('coach','Coach C','Team C','#123456','QB',1);
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
select public.endzone_list_free_agent(2,100000000,true);
select public.endzone_apply_team(2,(select (x->>'teamId')::uuid from jsonb_array_elements(public.endzone_recruitment_teams(null)) x where x->>'name'='Team B'),'c1000000-0000-4000-8000-000000000001');
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',true);
select public.endzone_propose_contract('c1000000-0000-4000-8000-000000000001','c2000000-0000-4000-8000-000000000001',0,120000000,3,20000000,'starter');
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
select public.endzone_respond_contract('c1000000-0000-4000-8000-000000000001','c2000000-0000-4000-8000-000000000001','agree');
select public.endzone_sign_contract('c1000000-0000-4000-8000-000000000001','c2000000-0000-4000-8000-000000000001');
reset role;
select endzone_private.endzone_capture_match_rosters('d1000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000002','10000000-0000-4000-8000-000000000003');
set local role authenticated;
do $$begin
 if not (public.endzone_physical_training_snapshot(2)->>'locked')::boolean then raise exception 'match lock projection';end if;
 begin perform public.endzone_complete_physical_training(2,0,0,gen_random_uuid(),'workout','strength');raise exception 'expected captured match lock';exception when others then if sqlerrm<>'ROSTER_LOCKED' then raise;end if;end;
 begin perform public.endzone_complete_physical_training(2,0,0,gen_random_uuid(),'recovery',null);raise exception 'expected captured match lock';exception when others then if sqlerrm<>'ROSTER_LOCKED' then raise;end if;end;
end$$;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',true);
do $$begin
 begin perform public.endzone_physical_training_snapshot(1);raise exception 'expected owner denial';exception when others then if sqlerrm<>'ATHLETE_REQUIRED' then raise;end if;end;
end$$;
reset role;
do $$begin
 if has_function_privilege('anon','public.endzone_complete_physical_training(int,bigint,bigint,uuid,text,text)','execute') or has_table_privilege('authenticated','endzone_private.endzone_physical_training','select') then raise exception 'unsafe grants';end if;
 if (select count(*) from endzone_private.endzone_physical_training)<>3 or (select count(*) from endzone_private.endzone_health_events where event_id in ('62000000-0000-4000-8000-000000000001','62000000-0000-4000-8000-000000000002','62000000-0000-4000-8000-000000000003'))<>3 then raise exception 'receipt conservation';end if;
end$$;
rollback;
