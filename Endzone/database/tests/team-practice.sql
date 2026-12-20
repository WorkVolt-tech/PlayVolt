-- Team practice (Step 52): explicit commitments only; scheduling limits; check-in window; grace
-- period excuses; finalization effects; deferred while a roster is locked; clients cannot reach
-- the time-parameterized internals.
begin;
insert into auth.users values ('10000000-0000-4000-8000-000000000003') on conflict do nothing;
insert into auth.users values ('10000000-0000-4000-8000-000000000004') on conflict do nothing;
insert into auth.users values ('10000000-0000-4000-8000-000000000002') on conflict do nothing;
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
select public.endzone_create_career('coach','Coach A','Team A','#123456','QB',1);
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',true);
select public.endzone_create_career('coach','Coach B','Team B','#654321','QB',1);
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000003',true);
select public.endzone_create_career('athlete','Punctual Pat','','#123456','QB',1);
select public.endzone_list_free_agent(1,100000000,true);
select public.endzone_apply_team(1,(select (x->>'teamId')::uuid from jsonb_array_elements(public.endzone_recruitment_teams(null)) x where x->>'name'='Team A'),'c1000000-0000-4000-8000-000000000521');
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000004',true);
select public.endzone_create_career('athlete','Promise Pete','','#123456','WR',1);
select public.endzone_list_free_agent(1,100000000,true);
select public.endzone_apply_team(1,(select (x->>'teamId')::uuid from jsonb_array_elements(public.endzone_recruitment_teams(null)) x where x->>'name'='Team A'),'c1000000-0000-4000-8000-000000000522');
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
select public.endzone_propose_contract('c1000000-0000-4000-8000-000000000521','c2000000-0000-4000-8000-000000000521',0,120000000,2,0,'starter');
select public.endzone_propose_contract('c1000000-0000-4000-8000-000000000522','c2000000-0000-4000-8000-000000000522',0,120000000,2,0,'starter');
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000003',true);
select public.endzone_respond_contract('c1000000-0000-4000-8000-000000000521','c2000000-0000-4000-8000-000000000521','agree');
select public.endzone_sign_contract('c1000000-0000-4000-8000-000000000521','c2000000-0000-4000-8000-000000000521');
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000004',true);
select public.endzone_respond_contract('c1000000-0000-4000-8000-000000000522','c2000000-0000-4000-8000-000000000522','agree');
select public.endzone_sign_contract('c1000000-0000-4000-8000-000000000522','c2000000-0000-4000-8000-000000000522');
reset role;
do $$declare a uuid:='10000000-0000-4000-8000-000000000001';b uuid:='10000000-0000-4000-8000-000000000002';pat uuid:='10000000-0000-4000-8000-000000000003';pete uuid:='10000000-0000-4000-8000-000000000004';
 t0 timestamptz:='2027-01-10 12:00+00';p1 uuid:='71000000-0000-4000-8000-000000000001';p2 uuid:='71000000-0000-4000-8000-000000000002';p3 uuid:='71000000-0000-4000-8000-000000000003';pb uuid:='71000000-0000-4000-8000-000000000009';
 r jsonb;s jsonb;ai_expected int:=0;ai_total int:=0;chem_before int;rec record;begin
 -- Scheduling rules.
 r:=endzone_private.endzone_schedule_practice_at(a,p1,t0+interval '2 hours','team',t0);
 if endzone_private.endzone_schedule_practice_at(a,p1,t0+interval '2 hours','team',t0)<>r then raise exception 'not idempotent';end if;
 begin perform endzone_private.endzone_schedule_practice_at(a,p1,t0+interval '3 hours','team',t0);raise exception 'reuse';exception when others then if sqlerrm<>'REQUEST_CONFLICT' then raise;end if;end;
 begin perform endzone_private.endzone_schedule_practice_at(a,gen_random_uuid(),t0+interval '30 minutes','team',t0);raise exception 'lead';exception when others then if sqlerrm<>'PRACTICE_WINDOW' then raise;end if;end;
 begin perform endzone_private.endzone_schedule_practice_at(a,gen_random_uuid(),t0+interval '8 days','team',t0);raise exception 'far';exception when others then if sqlerrm<>'PRACTICE_WINDOW' then raise;end if;end;
 begin perform endzone_private.endzone_schedule_practice_at(a,gen_random_uuid(),t0+interval '3 hours','team',t0);raise exception 'overlap';exception when others then if sqlerrm<>'PRACTICE_OVERLAP' then raise;end if;end;
 perform endzone_private.endzone_schedule_practice_at(a,p2,t0+interval '1 day','discipline',t0);
 perform endzone_private.endzone_schedule_practice_at(a,p3,t0+interval '2 days','team',t0);
 begin perform endzone_private.endzone_schedule_practice_at(a,gen_random_uuid(),t0+interval '3 days','team',t0);raise exception 'limit';exception when others then if sqlerrm<>'PRACTICE_LIMIT' then raise;end if;end;
 begin perform endzone_private.endzone_schedule_practice_at(pat,gen_random_uuid(),t0+interval '2 hours','team',t0);raise exception 'athlete scheduled';exception when others then if sqlerrm<>'COACH_REQUIRED' then raise;end if;end;
 perform endzone_private.endzone_schedule_practice_at(b,pb,t0+interval '2 hours','team',t0);
 if (select count(*) from endzone_private.endzone_career_notifications where kind='practice_scheduled' and recipient_user in(pat,pete))<>6 then raise exception 'notices';end if;
 -- Practice 1: Pat says attending and checks in 10 min after start; Pete says attending and never comes.
 perform endzone_private.endzone_practice_respond_at(pat,1,p1,'attending',null,t0+interval '1 hour');
 perform endzone_private.endzone_practice_respond_at(pete,1,p1,'attending',null,t0+interval '1 hour');
 begin perform endzone_private.endzone_practice_respond_at(pat,1,pb,'attending',null,t0);raise exception 'other team';exception when others then if sqlerrm<>'PRACTICE_NOT_FOUND' then raise;end if;end;
 begin perform endzone_private.endzone_practice_respond_at(pat,1,p1,'check-in',null,t0+interval '1 hour');raise exception 'early check-in';exception when others then if sqlerrm<>'CHECK_IN_CLOSED' then raise;end if;end;
 perform endzone_private.endzone_practice_respond_at(pat,1,p1,'check-in',null,t0+interval '130 minutes');
 begin perform endzone_private.endzone_practice_respond_at(pete,1,p1,'check-in',null,t0+interval '4 hours 1 minute');raise exception 'late check-in';exception when others then if sqlerrm<>'CHECK_IN_CLOSED' then raise;end if;end;
 begin perform endzone_private.endzone_practice_respond_at(pete,1,p1,'attending',null,t0+interval '3 hours');raise exception 'reply after start';exception when others then if sqlerrm<>'RESPONSE_CLOSED' then raise;end if;end;
 -- Grace: no finalization before ends + 12 h; deferred while the roster is locked for a match.
 if endzone_private.endzone_finalize_practices_at(a,t0+interval '15 hours 59 minutes')<>0 then raise exception 'finalized in grace';end if;
 perform endzone_private.endzone_capture_match_rosters('40000000-0000-4000-8000-000000000521',a,b);
 if endzone_private.endzone_finalize_practices_at(a,t0+interval '16 hours')<>0 then raise exception 'finalized while locked';end if;
 perform endzone_private.endzone_close_match_rosters('40000000-0000-4000-8000-000000000521',true);
 select chemistry into chem_before from endzone_private.endzone_team_chemistry where coach_user=a;chem_before:=coalesce(chem_before,50);
 if endzone_private.endzone_finalize_practices_at(a,t0+interval '16 hours')<>1 then raise exception 'not finalized';end if;
 if (select outcome from endzone_private.endzone_practice_attendance where practice_id=p1 and athlete_user=pat)<>'punctual'
  or (select outcome from endzone_private.endzone_practice_attendance where practice_id=p1 and athlete_user=pete)<>'no-show' then raise exception 'outcomes';end if;
 if (select (relationship->>'trust')::int from endzone_private.endzone_coach_relationships where athlete_user=pat and coach_user=a)<>61
  or (select (relationship->>'trust')::int from endzone_private.endzone_coach_relationships where athlete_user=pete and coach_user=a)<>58 then raise exception 'trust';end if;
 if endzone_private.endzone_player_morale('athlete',pat,1)<>71 or endzone_private.endzone_player_morale('athlete',pete,1)<>70 then raise exception 'morale';end if;
 -- AI attendance recomputed independently.
 for rec in select rp.slot,ap.identity_id from public.endzone_roster_players rp join endzone_private.endzone_ai_sponsor_profiles ap on ap.coach_user=a and ap.roster_slot=rp.slot
  where rp.user_id=a and not exists(select 1 from endzone_private.endzone_contracts c where c.coach_user=a and c.roster_slot=rp.slot and c.closed_at is null) loop
  ai_total:=ai_total+1;
  ai_expected:=ai_expected+((endzone_private.endzone_player_personality('ai',a,rec.slot)->>'professionalism')::int+(get_byte(decode(md5(rec.identity_id::text||':'||p1::text),'hex'),0)%31)-15>=60)::int;
 end loop;
 s:=(select summary from endzone_private.endzone_practices where practice_id=p1);
 if (s->>'aiAttended')::int<>ai_expected or (s->>'aiTotal')::int<>ai_total or (s->>'punctual')::int<>1 or (s->>'noShow')::int<>1 then raise exception 'summary %',s;end if;
 if (s->>'chemistry')::int<>(((1+ai_expected)*4>=(2+ai_total)*3)::int) or (select chemistry from endzone_private.endzone_team_chemistry where coach_user=a)<>chem_before+(s->>'chemistry')::int then raise exception 'chemistry';end if;
 -- Practice 2 (discipline): Pat late, Pete promised, missed, and excused himself within the grace period.
 insert into endzone_private.endzone_trait_records(player_kind,user_id,slot,heat,traits) values('athlete',pat,1,5,'{Hothead}');
 perform endzone_private.endzone_practice_respond_at(pete,1,p2,'attending',null,t0+interval '20 hours');
 perform endzone_private.endzone_practice_respond_at(pat,1,p2,'check-in',null,t0+interval '1 day 45 minutes');
 begin perform endzone_private.endzone_practice_respond_at(pete,1,p2,'excused','Car broke down',t0+interval '1 day 1 hour');raise exception 'excuse during practice';exception when others then if sqlerrm<>'RESPONSE_CLOSED' then raise;end if;end;
 perform endzone_private.endzone_practice_respond_at(pete,1,p2,'excused','Car broke down',t0+interval '1 day 3 hours');
 perform endzone_private.endzone_finalize_practices_at(a,t0+interval '1 day 14 hours');
 if (select outcome from endzone_private.endzone_practice_attendance where practice_id=p2 and athlete_user=pat)<>'late' or (select outcome from endzone_private.endzone_practice_attendance where practice_id=p2 and athlete_user=pete)<>'excused' then raise exception 'p2 outcomes';end if;
 if (select (relationship->>'trust')::int from endzone_private.endzone_coach_relationships where athlete_user=pete and coach_user=a)<>58 then raise exception 'excused penalised';end if;
 if (select (heat,traits) from endzone_private.endzone_trait_records where player_kind='athlete' and user_id=pat)<>(4::numeric,'{}'::text[]) then raise exception 'discipline focus';end if;
 -- Practice 3: missed promise, excuse attempted after the grace period is refused.
 perform endzone_private.endzone_practice_respond_at(pete,1,p3,'attending',null,t0+interval '1 day 20 hours');
 begin perform endzone_private.endzone_practice_respond_at(pete,1,p3,'excused',null,t0+interval '2 days 14 hours');raise exception 'excuse after grace';exception when others then if sqlerrm<>'RESPONSE_CLOSED' then raise;end if;end;
 -- Parity with shared/practice.ts boundary: check-in exactly at +30 min is on time.
 perform endzone_private.endzone_practice_respond_at(pat,1,p3,'check-in',null,t0+interval '2 days 30 minutes');
 r:=endzone_private.endzone_practice_overview_at(pat,t0+interval '3 days');
 if (select x->>'outcome' from jsonb_array_elements(r->'athlete') x where x->>'practiceId'=p3::text)<>'punctual' or (select x->>'outcome' from jsonb_array_elements(r->'athlete') x where x->>'practiceId'=p1::text)<>'punctual' then raise exception 'athlete overview %',r;end if;
 if jsonb_typeof(r->'coach')<>'null' then raise exception 'athlete sees coach view';end if;
 if r::text ~ pete::text then raise exception 'other athlete exposed';end if;
end$$;
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
do $$declare r jsonb:=public.endzone_practice_overview();begin
 if jsonb_array_length(r->'coach')<>3 or (select x->>'status' from jsonb_array_elements(r->'coach') x where x->>'practiceId'='71000000-0000-4000-8000-000000000003')<>'final' then raise exception 'coach overview %',r;end if;
 begin perform endzone_private.endzone_practice_respond_at('10000000-0000-4000-8000-000000000003',1,'71000000-0000-4000-8000-000000000001','check-in',null,'2027-01-10 14:10+00');raise exception 'internal reachable';exception when insufficient_privilege then null;end;
 begin perform endzone_private.endzone_finalize_practices_at('10000000-0000-4000-8000-000000000001',now()+interval '30 days');raise exception 'finalize reachable';exception when insufficient_privilege then null;end;
 begin perform 1 from endzone_private.endzone_practices;raise exception 'table readable';exception when insufficient_privilege then null;end;
end$$;
reset role;
do $$begin if has_function_privilege('anon','public.endzone_practice_overview()','execute') then raise exception 'anon grant';end if;end$$;
rollback;
