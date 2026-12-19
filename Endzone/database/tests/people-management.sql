-- People Management (Step 48): seventh skill tree in the server catalog (tiers, prerequisites,
-- caps); Culture Architect and Mentor ranks frozen in the match snapshot drive morale and
-- hothead cooling; parity with shared/morale.ts and shared/evolvingTraits.ts.
begin;
insert into auth.users values ('10000000-0000-4000-8000-000000000002') on conflict do nothing;
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
select public.endzone_create_career('coach','Coach A','Team A','#123456','QB',1);
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',true);
select public.endzone_create_career('coach','Coach B','Team B','#654321','QB',1);
reset role;
update public.endzone_coaches set level=30,xp=55970,skill_points=30 where user_id='10000000-0000-4000-8000-000000000002';
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',true);
do $$declare r jsonb;n int:=0;
begin
 begin perform public.endzone_allocate_coach(gen_random_uuid(),'skill','Anger Management',1);raise exception 'prereq skipped';exception when others then if sqlerrm<>'SKILL_LOCKED' then raise;end if;end;
 perform public.endzone_allocate_coach(gen_random_uuid(),'skill','Authority',1);
 perform public.endzone_allocate_coach(gen_random_uuid(),'skill','Anger Management',1);
 perform public.endzone_allocate_coach(gen_random_uuid(),'skill','Mediator',1);
 perform public.endzone_allocate_coach(gen_random_uuid(),'skill','Mental Preparation',1);
 -- Mentor unlocks at level 25 (coach is 30); Culture Architect needs level 35.
 perform public.endzone_allocate_coach(gen_random_uuid(),'skill','Mentor',1) from generate_series(1,3);
 begin perform public.endzone_allocate_coach(gen_random_uuid(),'skill','Mentor',1);raise exception 'cap';exception when others then if sqlerrm<>'SKILL_CAP' then raise;end if;end;
 begin perform public.endzone_allocate_coach(gen_random_uuid(),'skill','Culture Architect',1);raise exception 'level gate';exception when others then if sqlerrm<>'SKILL_LOCKED' then raise;end if;end;
 begin perform public.endzone_allocate_coach(gen_random_uuid(),'skill','Charisma',1);raise exception 'unknown';exception when others then if sqlerrm<>'INVALID_SKILL' then raise;end if;end;
 r:=public.endzone_allocate_coach(gen_random_uuid(),'skill','Authority',1);
 if (r->'skills'->>'Mentor')::int<>3 or (r->'skills'->>'Authority')::int<>2 or (r->>'skillPoints')::int<>30-8 then raise exception 'allocation %',r;end if;
end$$;
reset role;
update public.endzone_coaches set level=35,xp=75820,skills=skills||'{"Culture Architect":3}' where user_id='10000000-0000-4000-8000-000000000002';
create function pg_temp.play(m uuid,fm jsonb,ev jsonb) returns text language plpgsql as $$
declare j jsonb;x jsonb;ai_id text;
begin
 j:=endzone_private.endzone_capture_match_rosters(m,'10000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000002');
 if (j->'leadership'->'away'->'skills'->>'Culture Architect')::int<>3 then raise exception 'skills not frozen';end if;
 select e into x from jsonb_array_elements(j->'away') e where e->>'position'='QB' order by (e->>'depth')::int limit 1;ai_id:=x->>'id';
 perform endzone_private.settle_career_franchises(m,'10000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000002',fm);
 insert into endzone_private.endzone_registered_match_receipts(match_id,final_match,player_results) values(m,fm,jsonb_build_array(jsonb_build_object('id',ai_id,'behaviorEvidence',ev)));
 insert into endzone_private.endzone_match_player_receipts(match_id,player_id,team,player_kind,user_id,slot,plays,xp_awarded,previous_revision,revision,health_before,health_after)
 values(m,ai_id,'away','ai',(x->>'rosterUser')::uuid,(x->>'slot')::int,30,0,0,1,'{}','{}');
 perform endzone_private.endzone_close_match_rosters(m,false);
 return (x->>'slot');
end$$;
do $$declare fm jsonb:='{"phase":"finished","quarter":4,"seconds":0,"playNumber":80,"score":{"home":21,"away":14}}';
 v uuid:='10000000-0000-4000-8000-000000000002';qb int;ident uuid;begin
 qb:=pg_temp.play('40000000-0000-4000-8000-000000000481',fm,'{"plays":30,"flags":3,"personalFlags":2,"deliberateFlags":1,"disqualified":false}')::int;
 -- Loss with Culture Architect 3: 70 − 3 + 3 + 1 (played) − 1 (drift) = 70, not 69.
 if endzone_private.endzone_player_morale('ai',v,qb)<>70 then raise exception 'culture architect %',endzone_private.endzone_player_morale('ai',v,qb);end if;
 perform pg_temp.play('40000000-0000-4000-8000-000000000482',fm,'{"plays":30,"flags":0,"personalFlags":0,"deliberateFlags":0,"disqualified":false}');
 select identity_id into ident from endzone_private.endzone_ai_sponsor_profiles where coach_user=v and roster_slot=qb;
 -- Mentor 3: heat 10 → 6.5 (×0.65), not 8.
 if (select heat from endzone_private.endzone_trait_records where player_kind='ai' and user_id=ident)<>6.5 then raise exception 'mentor heat %',(select heat from endzone_private.endzone_trait_records where player_kind='ai' and user_id=ident);end if;
 -- Parity and bounds.
 if endzone_private.endzone_next_morale(70,'loss',30)<>69 or endzone_private.endzone_next_morale(70,'loss',30,3)<>70 or endzone_private.endzone_next_morale(70,'loss',30,9)<>70
  or endzone_private.endzone_next_morale(70,'win',30,3)<>endzone_private.endzone_next_morale(70,'win',30) then raise exception 'morale parity';end if;
 if endzone_private.endzone_match_coach_rank(gen_random_uuid(),'home','Mentor')<>0 then raise exception 'unknown match rank';end if;
end$$;
do $$begin if has_function_privilege('authenticated','endzone_private.endzone_match_coach_rank(uuid,text,text)','execute') or has_function_privilege('authenticated','endzone_private.endzone_coach_skill_catalog()','execute') then raise exception 'unsafe grant';end if;end$$;
rollback;
