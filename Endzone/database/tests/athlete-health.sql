begin;
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
select public.endzone_create_career('athlete','Player A','','#123456','QB',1);
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',true);
select public.endzone_create_career('coach','Coach B','Team B','#123456','QB',1);
do $$begin
 if public.endzone_athlete_health(1) is not null then raise exception 'cross account read';end if;
 if (public.endzone_roster_snapshot()->'players'->0->'health'->>'fatigue')::numeric<>0 then raise exception 'AI default';end if;
 begin perform endzone_private.commit_health(auth.uid(),'ai',1,0,gen_random_uuid(),'rest','{}');raise exception 'expected denial';exception when insufficient_privilege then null;end;
 begin update public.endzone_roster_players set health_revision=10;raise exception 'expected denied';exception when insufficient_privilege then null;end;
end$$;
reset role;
do $$
declare u uuid:='10000000-0000-4000-8000-000000000001';c uuid:='10000000-0000-4000-8000-000000000002';h jsonb;inj jsonb;recovered jsonb;cleared jsonb;e uuid:='70000000-0000-4000-8000-000000000001';
begin
 select health into h from public.endzone_athletes where user_id=u and slot=1;
 inj:='{"fatigue":50,"injury":{"type":"concussion","severity":"serious","remainingMatches":4,"cleared":false},"injuryHistory":1,"lastExposure":1,"lastRecoveryMatch":0}'::jsonb;
 if endzone_private.commit_health(u,'athlete',1,0,e,'exposure',inj)<>1 then raise exception 'exposure';end if;
 if endzone_private.commit_health(u,'athlete',1,0,e,'exposure',inj)<>1 then raise exception 'retry';end if;
 begin perform endzone_private.commit_health(u,'athlete',1,0,e,'exposure',h);raise exception 'expected conflict';exception when others then if sqlerrm<>'HEALTH_EVENT_CONFLICT' then raise;end if;end;
 begin perform endzone_private.commit_health(u,'athlete',1,0,gen_random_uuid(),'rest',inj);raise exception 'expected stale';exception when others then if sqlerrm<>'STALE_HEALTH' then raise;end if;end;
 begin perform endzone_private.commit_health(u,'athlete',1,1,gen_random_uuid(),'clearance',inj);raise exception 'expected pending';exception when others then if sqlerrm<>'RECOVERY_PENDING' then raise;end if;end;
 begin perform endzone_private.commit_health(u,'athlete',1,1,gen_random_uuid(),'exposure',jsonb_set(inj,array['lastExposure'],'2'));raise exception 'expected ineligible';exception when others then if sqlerrm<>'NOT_AVAILABLE' then raise;end if;end;
 recovered:=inj;
 for n in 1..4 loop
 recovered:=jsonb_set(jsonb_set(jsonb_set(recovered,array['injury','remainingMatches'],to_jsonb(4-n)),array['lastRecoveryMatch'],to_jsonb(n)),array['fatigue'],to_jsonb(greatest(0,50-45*n)));
 perform endzone_private.commit_health(u,'athlete',1,n,gen_random_uuid(),'recovery',recovered);
 end loop;
 cleared:=jsonb_set(recovered,array['injury','cleared'],'true');
 if endzone_private.commit_health(u,'athlete',1,5,gen_random_uuid(),'clearance',cleared)<>6 then raise exception 'clearance';end if;
 if (select count(*) from endzone_private.endzone_health_events where user_id=u)<>6 then raise exception 'duplicate history';end if;
 perform endzone_private.commit_health(c,'ai',1,0,gen_random_uuid(),'exposure',inj);
 if (select health_revision from public.endzone_roster_players where user_id=c and slot=1)<>1 then raise exception 'AI update';end if;
 if (select salary_cents from public.endzone_roster_players where user_id=c and slot=1)<>95000000 or (select xp from public.endzone_athletes where user_id=u and slot=1)<>0 then raise exception 'injury changed economics';end if;
 if endzone_private.valid_health(jsonb_set(inj,array['injury','cleared'],'true')) or endzone_private.valid_health(jsonb_set(h,array['fatigue'],'101')) then raise exception 'invalid health accepted';end if;
end$$;
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
do $$begin
 if (public.endzone_athlete_health(1)->>'revision')::int<>6 or (public.endzone_athlete_health(1)->'health'->'injury'->>'cleared')::boolean is distinct from true then raise exception 'owner health';end if;
 if public.endzone_roster_snapshot() is not null then raise exception 'cross role read';end if;
end$$;
select set_config('request.jwt.claims','{"is_anonymous":true}',true);
do $$begin if public.endzone_athlete_health(1) is not null then raise exception 'anonymous read';end if;end$$;
reset role;
do $$begin
 if has_function_privilege('authenticated','endzone_private.commit_health(uuid,text,int,bigint,uuid,text,jsonb)','execute') or has_function_privilege('anon','public.endzone_athlete_health(int)','execute') then raise exception 'unexpected grant';end if;
end$$;
rollback;
