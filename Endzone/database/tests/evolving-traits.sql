-- Evolving traits (Step 47): earned/lost only from verified receipt evidence; parity with
-- shared/evolvingTraits.ts; short appearances, no-contests and missing evidence change nothing;
-- AI traits follow identity; snapshot/squad/athlete reads; no client access.
begin;
insert into auth.users values ('10000000-0000-4000-8000-000000000003') on conflict do nothing;
insert into auth.users values ('10000000-0000-4000-8000-000000000002') on conflict do nothing;
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
select public.endzone_create_career('coach','Coach A','Team A','#123456','QB',1);
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',true);
select public.endzone_create_career('coach','Coach B','Team B','#654321','QB',1);
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000003',true);
select public.endzone_create_career('athlete','Trait Ath','','#123456','QB',1);
select public.endzone_list_free_agent(1,100000000,true);
select public.endzone_apply_team(1,(select (x->>'teamId')::uuid from jsonb_array_elements(public.endzone_recruitment_teams(null)) x where x->>'name'='Team A'),'c1000000-0000-4000-8000-000000000047');
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
select public.endzone_propose_contract('c1000000-0000-4000-8000-000000000047','c2000000-0000-4000-8000-000000000047',0,120000000,2,0,'starter');
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000003',true);
select public.endzone_respond_contract('c1000000-0000-4000-8000-000000000047','c2000000-0000-4000-8000-000000000047','agree');
select public.endzone_sign_contract('c1000000-0000-4000-8000-000000000047','c2000000-0000-4000-8000-000000000047');
do $$begin if public.endzone_athlete_morale(1)->'traits'<>'[]'::jsonb then raise exception 'fresh traits';end if;end$$;
reset role;
-- Play one settled match: evidence per player id; results list carries behaviorEvidence.
create function pg_temp.play(m uuid,fm jsonb,ev jsonb) returns jsonb language plpgsql as $$
declare j jsonb;x jsonb;side text;k text;results jsonb:='[]';ath_id text;ai_id text;
begin
 j:=endzone_private.endzone_capture_match_rosters(m,'10000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000002');
 select e->>'id' into ath_id from jsonb_array_elements(j->'home') e where e->>'contractId' is not null limit 1;
 select e->>'id' into ai_id from jsonb_array_elements(j->'away') e where e->>'position'='QB' order by (e->>'depth')::int limit 1;
 perform endzone_private.settle_career_franchises(m,'10000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000002',fm);
 for k in select jsonb_object_keys(ev) loop
  select v into x from (select v from jsonb_array_elements(j->'home') v union all select v from jsonb_array_elements(j->'away') v) q where v->>'id'=(case k when 'ath' then ath_id else ai_id end) limit 1;
  if ev->k<>'null'::jsonb then results:=results||jsonb_build_array(jsonb_build_object('id',x->>'id','behaviorEvidence',ev->k));end if;
 end loop;
 insert into endzone_private.endzone_registered_match_receipts(match_id,final_match,player_results) values(m,fm,results);
 for k in select jsonb_object_keys(ev) loop
  select v,s into x,side from (select v,'home' s from jsonb_array_elements(j->'home') v union all select v,'away' from jsonb_array_elements(j->'away') v) q where v->>'id'=(case k when 'ath' then ath_id else ai_id end);
  insert into endzone_private.endzone_match_player_receipts(match_id,player_id,team,player_kind,user_id,slot,plays,xp_awarded,previous_revision,revision,health_before,health_after)
  values(m,x->>'id',side,case when x->>'contractId' is null then 'ai' else 'athlete' end,coalesce((x->>'athleteUser')::uuid,(x->>'rosterUser')::uuid),coalesce((x->>'athleteSlot')::int,(x->>'slot')::int),
   coalesce((ev->k->>'plays')::int,30),0,0,1,'{}','{}');
 end loop;
 perform endzone_private.endzone_close_match_rosters(m,false);
 return j;
end$$;
do $$declare fm jsonb:='{"phase":"finished","quarter":4,"seconds":0,"playNumber":80,"score":{"home":21,"away":14}}';
 dirty jsonb:='{"plays":30,"flags":3,"personalFlags":2,"deliberateFlags":1,"disqualified":false}';clean jsonb:='{"plays":30,"flags":1,"personalFlags":0,"deliberateFlags":0,"disqualified":false}';
 j jsonb;ath text;ai text;v uuid:='10000000-0000-4000-8000-000000000002';qb int;r endzone_private.endzone_trait_records;begin
 -- Match 1: both commit personal + deliberate fouls → heat 10 → Hothead.
 perform pg_temp.play('40000000-0000-4000-8000-000000000471',fm,jsonb_build_object('ath',dirty,'ai',dirty||'{"forcedThrows":3}'));
 if endzone_private.endzone_player_traits('athlete','10000000-0000-4000-8000-000000000003',1)<>array['Hothead'] then raise exception 'athlete hothead';end if;
 select (x->>'slot')::int into qb from jsonb_array_elements((select snapshot->'away' from endzone_private.endzone_match_rosters where match_id='40000000-0000-4000-8000-000000000471')) x where x->>'position'='QB' order by (x->>'depth')::int limit 1;
 -- The AI QB also forced 3 throws (Step 53): Selfish from the verified evidence via the trigger.
 if endzone_private.endzone_player_traits('ai',v,qb)<>array['Hothead','Selfish'] then raise exception 'ai hothead/selfish %',endzone_private.endzone_player_traits('ai',v,qb);end if;
 -- Match 2 snapshot carries the earned traits; players without traits are omitted.
 -- Short appearance (4 plays) for the athlete and missing evidence for the AI: no change.
 j:=pg_temp.play('40000000-0000-4000-8000-000000000472',fm,jsonb_build_object('ath','{"plays":4,"flags":0,"personalFlags":0,"deliberateFlags":0,"disqualified":false}'::jsonb,'ai','null'::jsonb));
 select x->>'id' into ath from jsonb_array_elements(j->'home') x where x->>'contractId' is not null;
 if j->'evolving'->ath<>'["Hothead"]'::jsonb or (select count(*) from jsonb_object_keys(j->'evolving'))<>2 then raise exception 'snapshot evolving %',j->'evolving';end if;
 select * into r from endzone_private.endzone_trait_records where player_kind='athlete' and user_id='10000000-0000-4000-8000-000000000003';
 if r.heat<>10 or r.matches<>1 then raise exception 'short appearance counted';end if;
 if (select matches from endzone_private.endzone_trait_records t where t.player_kind='ai' and t.user_id=(select identity_id from endzone_private.endzone_ai_sponsor_profiles where coach_user=v and roster_slot=qb))<>1 then raise exception 'missing evidence counted';end if;
 -- Medical no-contest: no change. Then clean matches cool the athlete down (10 → 8 → 6.4 → 5.12 → 4.1).
 perform pg_temp.play('40000000-0000-4000-8000-000000000473',fm||'{"medicalNoContest":true}',jsonb_build_object('ath',clean));
 if (select heat from endzone_private.endzone_trait_records where player_kind='athlete' and user_id='10000000-0000-4000-8000-000000000003')<>10 then raise exception 'no-contest counted';end if;
 perform pg_temp.play(('40000000-0000-4000-8000-00000000047'||n)::uuid,fm,jsonb_build_object('ath',clean)) from generate_series(4,7) n;
 select * into r from endzone_private.endzone_trait_records where player_kind='athlete' and user_id='10000000-0000-4000-8000-000000000003';
 if r.heat<>4.1 or r.traits<>'{}' or r.clean_streak<>4 then raise exception 'cool down % % %',r.heat,r.traits,r.clean_streak;end if;
 -- AI replacement starts with no traits; old identity keeps its record.
 update endzone_private.endzone_ai_sponsor_profiles set identity_id=gen_random_uuid() where coach_user=v and roster_slot=qb;
 if endzone_private.endzone_player_traits('ai',v,qb)<>'{}' then raise exception 'replacement inherited traits';end if;
 -- Parity with shared/evolvingTraits.ts.
 r:=row('ai',gen_random_uuid(),0,0,0,9,0,'{}',0,null,now(),0)::endzone_private.endzone_trait_records;
 r:=endzone_private.endzone_next_trait_record(r,clean,'win');if r.traits<>array['Professional'] then raise exception 'parity professional';end if;
 r:=endzone_private.endzone_next_trait_record(r,'{"plays":30,"personalFlags":1,"deliberateFlags":0,"disqualified":false}','win');if r.traits<>'{}' then raise exception 'parity lose professional';end if;
 r:=row('ai',gen_random_uuid(),0,0,0,0,0,'{}',0,null,now(),0)::endzone_private.endzone_trait_records;
 r:=endzone_private.endzone_next_trait_record(r,'{"plays":30,"personalFlags":0,"deliberateFlags":0,"disqualified":true}','loss');
 r:=endzone_private.endzone_next_trait_record(r,clean,'win');
 r:=endzone_private.endzone_next_trait_record(r,'{"plays":30,"personalFlags":0,"deliberateFlags":0,"disqualified":true}','loss');
 if r.dq_score<>1.72 or not 'Troublemaker'=any(r.traits) then raise exception 'parity troublemaker %',r.dq_score;end if;
 r:=row('ai',gen_random_uuid(),0,0,0,0,0,'{}',0,null,now(),0)::endzone_private.endzone_trait_records;
 r:=endzone_private.endzone_next_trait_record(r,clean,'loss');r:=endzone_private.endzone_next_trait_record(r,clean,'win');r:=endzone_private.endzone_next_trait_record(r,clean,'loss');r:=endzone_private.endzone_next_trait_record(r,clean,'loss');
 if r.clean_losses<>3 or r.traits<>array['Resilient'] then raise exception 'parity resilient';end if;
 -- Selfish (Step 53), parity with shared/evolvingTraits.ts: 2 → 3.6 earns it and blocks Professional; keep ≥1.5.
 r:=row('ai',gen_random_uuid(),0,0,0,9,0,'{}',0,null,now(),0)::endzone_private.endzone_trait_records;
 r:=endzone_private.endzone_next_trait_record(r,'{"plays":30,"personalFlags":0,"deliberateFlags":0,"disqualified":false,"forcedThrows":2}','win');
 if r.selfish<>2 or r.traits<>array['Professional'] then raise exception 'parity selfish 1 % %',r.selfish,r.traits;end if;
 r:=endzone_private.endzone_next_trait_record(r,'{"plays":30,"personalFlags":0,"deliberateFlags":0,"disqualified":false,"forcedThrows":2}','win');
 if r.selfish<>3.6 or r.traits<>array['Selfish'] then raise exception 'parity selfish 2 % %',r.selfish,r.traits;end if;
 r:=endzone_private.endzone_next_trait_record(r,clean,'win');r:=endzone_private.endzone_next_trait_record(r,clean,'win');r:=endzone_private.endzone_next_trait_record(r,clean,'win');
 if r.selfish<>1.84 or r.traits<>array['Selfish'] then raise exception 'parity selfish keep %',r.selfish;end if;
 r:=endzone_private.endzone_next_trait_record(r,clean,'win');
 if r.selfish<>1.47 or r.traits<>array['Professional'] then raise exception 'parity selfish lose % %',r.selfish,r.traits;end if;
end$$;
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
do $$begin
 if (select x->'traits' from jsonb_array_elements(public.endzone_squad_personality()) x where (x->>'human')::boolean)<>'[]'::jsonb then raise exception 'squad traits';end if;
 begin perform 1 from endzone_private.endzone_trait_records;raise exception 'table readable';exception when insufficient_privilege then null;end;
 begin perform endzone_private.endzone_player_traits('athlete','10000000-0000-4000-8000-000000000003',1);raise exception 'internals callable';exception when insufficient_privilege then null;end;
end$$;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000003',true);
do $$begin if public.endzone_athlete_morale(1)->'traits'<>'[]'::jsonb then raise exception 'athlete traits read';end if;end$$;
reset role;
rollback;
