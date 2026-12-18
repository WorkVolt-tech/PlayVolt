-- Disposable integration only; never against the shared game database.
begin;
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
select public.endzone_create_career('athlete','Legacy A','','#123456','QB',1);
select public.endzone_create_career('athlete','Legacy B','','#123456','WR',2);
select public.endzone_create_career('athlete','Legacy C','','#123456','RB',3);
do $$begin
 if public.endzone_retirement_snapshot(1)->>'reason'<>'MINIMUM_AGE' then raise exception 'young eligibility';end if;
 begin perform public.endzone_retire_athlete(1,gen_random_uuid());raise exception 'expected young denial';exception when others then if sqlerrm<>'MINIMUM_AGE' then raise;end if;end;
 perform public.endzone_complete_film_study(1,0,gen_random_uuid());
end$$;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',true);
select public.endzone_create_career('coach','Legacy Coach','Legacy Team','#123456','QB',1);
reset role;
-- Test-only advance, no production calendar shortcut.
insert into endzone_private.endzone_world_years(year_no,starts_at,ends_at) values(17,now()-interval '1 hour',now()+interval '1 day');
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
do $$begin
 if not (public.endzone_retirement_snapshot(1)->>'eligible')::boolean or (public.endzone_retirement_snapshot(1)->>'age')::int<>38 then raise exception 'retirement age';end if;
end$$;
select public.endzone_list_free_agent(1,100000000,true);
select public.endzone_list_free_agent(2,100000000,true);
select public.endzone_apply_team(1,(select (x->>'teamId')::uuid from jsonb_array_elements(public.endzone_recruitment_teams(null)) x where x->>'name'='Legacy Team'),'ca000000-0000-4000-8000-000000000001');
select public.endzone_apply_team(2,(select (x->>'teamId')::uuid from jsonb_array_elements(public.endzone_recruitment_teams(null)) x where x->>'name'='Legacy Team'),'ca000000-0000-4000-8000-000000000002');
do $$begin
 if public.endzone_retirement_snapshot(1)->>'reason'<>'OPEN_APPLICATION' then raise exception 'application projection';end if;
 begin perform public.endzone_retire_athlete(1,gen_random_uuid());raise exception 'expected application denial';exception when others then if sqlerrm<>'OPEN_APPLICATION' then raise;end if;end;
end$$;
select public.endzone_resolve_application('ca000000-0000-4000-8000-000000000001','withdraw');
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',true);
select public.endzone_propose_contract('ca000000-0000-4000-8000-000000000002','cb000000-0000-4000-8000-000000000002',0,120000000,3,20000000,'starter');
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
select public.endzone_respond_contract('ca000000-0000-4000-8000-000000000002','cb000000-0000-4000-8000-000000000002','agree');
select public.endzone_sign_contract('ca000000-0000-4000-8000-000000000002','cb000000-0000-4000-8000-000000000002');
do $$declare offer jsonb;begin
 if public.endzone_retirement_snapshot(2)->>'reason'<>'ACTIVE_CONTRACT' then raise exception 'contract projection';end if;
 begin perform public.endzone_retire_athlete(2,gen_random_uuid());raise exception 'expected contract denial';exception when others then if sqlerrm<>'ACTIVE_CONTRACT' then raise;end if;end;
 select x into offer from jsonb_array_elements(public.endzone_sponsor_snapshot(3)->'offers') x where x->>'brand'='ironfield';
 if not (offer->>'eligible')::boolean then raise exception 'fixture requires sponsor offer';end if;
 perform public.endzone_accept_sponsor(3,gen_random_uuid(),'ironfield',(offer->>'cashCents')::bigint,offer->>'giftId');
 if public.endzone_retirement_snapshot(3)->>'reason'<>'ACTIVE_SPONSOR' then raise exception 'sponsor projection';end if;
 begin perform public.endzone_retire_athlete(3,gen_random_uuid());raise exception 'expected sponsor denial';exception when others then if sqlerrm<>'ACTIVE_SPONSOR' then raise;end if;end;
end$$;
do $$declare r jsonb;s jsonb;rid uuid:='cc000000-0000-4000-8000-000000000001';begin
 r:=public.endzone_retire_athlete(1,rid);s:=public.endzone_retirement_snapshot(1);
 if r->>'name'<>'Legacy A' or (r->>'retirementAge')::int<>38 or (r->>'elapsedYears')::int<>16 or (r->>'xp')::int<>50 or (r->>'gamesPlayed')::int<>0 or r is distinct from s->'legacy' or not (s->>'retired')::boolean then raise exception 'legacy snapshot %',r;end if;
 if r is distinct from public.endzone_retire_athlete(1,rid) then raise exception 'retirement retry';end if;
 begin perform public.endzone_retire_athlete(1,gen_random_uuid());raise exception 'expected duplicate denial';exception when others then if sqlerrm<>'ATHLETE_RETIRED' then raise;end if;end;
 begin perform public.endzone_list_free_agent(1,100000000,true);raise exception 'expected listing denial';exception when others then if sqlerrm<>'ATHLETE_RETIRED' then raise;end if;end;
 if (select count(*) from public.endzone_athletes)<>3 then raise exception 'lost athlete';end if;
end$$;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',true);
do $$begin
 begin perform public.endzone_retirement_snapshot(1);raise exception 'expected owner denial';exception when others then if sqlerrm<>'ATHLETE_REQUIRED' then raise;end if;end;
end$$;
reset role;
do $$begin
 if exists(select 1 from endzone_private.endzone_free_agents where user_id='10000000-0000-4000-8000-000000000001' and slot=1 and listed) then raise exception 'retired still listed';end if;
 begin update public.endzone_athletes set xp=xp+1 where user_id='10000000-0000-4000-8000-000000000001' and slot=1;raise exception 'expected frozen progression';exception when others then if sqlerrm<>'ATHLETE_RETIRED' then raise;end if;end;
 begin insert into endzone_private.endzone_applications(application_id,athlete_user,athlete_slot,coach_user,salary_cents) values(gen_random_uuid(),'10000000-0000-4000-8000-000000000001',1,'10000000-0000-4000-8000-000000000002',100000000);raise exception 'expected recruitment denial';exception when others then if sqlerrm<>'ATHLETE_RETIRED' then raise;end if;end;
 if has_function_privilege('anon','public.endzone_retire_athlete(int,uuid)','execute') or has_table_privilege('authenticated','endzone_private.endzone_athlete_retirements','select') then raise exception 'unsafe retirement grants';end if;
 if (select count(*) from endzone_private.endzone_athlete_retirements)<>1 or (select count(*) from endzone_private.endzone_contracts where closed_at is null)<>1 then raise exception 'lost contract or duplicated legacy';end if;
end$$;
-- Above 40 remains voluntary; retired snapshot remains fixed.
update endzone_private.endzone_world_years set closed_at=ends_at where year_no=17;
insert into endzone_private.endzone_world_years(year_no,starts_at,ends_at) values(20,now()+interval '2 days',now()+interval '3 days');
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
do $$begin
 if (public.endzone_career_age_snapshot(1,false)->>'age')::int<>38 or (public.endzone_retirement_snapshot(1)->>'age')::int<>38 then raise exception 'legacy age changed';end if;
 if (public.endzone_career_age_snapshot(2,false)->>'age')::int<>41 or (public.endzone_retirement_snapshot(2)->>'retired')::boolean then raise exception 'forced retirement';end if;
end$$;
rollback;
