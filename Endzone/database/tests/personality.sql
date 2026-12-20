-- Personality (Step 46): AI profiles are a fixed function of the AI identity (40–100, mean ~70),
-- follow that identity, humans start neutral at 70; snapshot carries only the match traits;
-- coach-only squad read without account IDs; no client access to internals.
begin;
insert into auth.users values ('10000000-0000-4000-8000-000000000003') on conflict do nothing;
insert into auth.users values ('10000000-0000-4000-8000-000000000002') on conflict do nothing;
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
select public.endzone_create_career('coach','Coach A','Team A','#123456','QB',1);
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',true);
select public.endzone_create_career('coach','Coach B','Team B','#654321','QB',1);
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000003',true);
select public.endzone_create_career('athlete','Persona Ath','','#123456','QB',1);
select public.endzone_list_free_agent(1,100000000,true);
select public.endzone_apply_team(1,(select (x->>'teamId')::uuid from jsonb_array_elements(public.endzone_recruitment_teams(null)) x where x->>'name'='Team A'),'c1000000-0000-4000-8000-000000000046');
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
select public.endzone_propose_contract('c1000000-0000-4000-8000-000000000046','c2000000-0000-4000-8000-000000000046',0,120000000,2,0,'starter');
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000003',true);
select public.endzone_respond_contract('c1000000-0000-4000-8000-000000000046','c2000000-0000-4000-8000-000000000046','agree');
select public.endzone_sign_contract('c1000000-0000-4000-8000-000000000046','c2000000-0000-4000-8000-000000000046');
do $$begin
 begin perform endzone_private.endzone_player_personality('ai','10000000-0000-4000-8000-000000000002',1);raise exception 'client read internals';exception when insufficient_privilege then null;end;
end$$;
reset role;
do $$declare u uuid:='10000000-0000-4000-8000-000000000001';v uuid:='10000000-0000-4000-8000-000000000002';j jsonb;ath text;n int;avg numeric;lo int;hi int;distinct_ai int;
 p1 jsonb;p2 jsonb;ident uuid;slot2 int;begin
 j:=endzone_private.endzone_capture_match_rosters('40000000-0000-4000-8000-000000000046',u,v);
 if (select count(*) from jsonb_object_keys(j->'personality'))<>jsonb_array_length(j->'home')+jsonb_array_length(j->'away') then raise exception 'personality map size';end if;
 if exists(select 1 from jsonb_each(j->'personality') e where (select array_agg(k order by k) from jsonb_object_keys(e.value) k)<>array['ambition','composure','discipline','respect','temperament']) then raise exception 'snapshot keys';end if;
 select x->>'id' into ath from jsonb_array_elements(j->'home') x where x->>'contractId' is not null;
 if j->'personality'->ath is distinct from '{"discipline":70,"composure":70,"temperament":70,"ambition":70,"respect":70}'::jsonb then raise exception 'human not neutral %',j->'personality'->ath;end if;
 -- Every AI with an identity: deterministic, in range, varied, centred near 70.
 select count(*),avg(val),min(val),max(val),count(distinct pp) into n,avg,lo,hi,distinct_ai from (
  select pp,(pp->>t)::int val from endzone_private.endzone_ai_sponsor_profiles a,
   lateral (select endzone_private.endzone_player_personality('ai',a.coach_user,a.roster_slot) pp) q,unnest(endzone_private.endzone_personality_traits()) t) z;
 if n<200 or lo<40 or hi>100 or avg not between 66 and 74 or distinct_ai<20 then raise exception 'distribution n=% avg=% lo=% hi=% distinct=%',n,avg,lo,hi,distinct_ai;end if;
 select identity_id,roster_slot into ident,slot2 from endzone_private.endzone_ai_sponsor_profiles where coach_user=v order by roster_slot limit 1;
 p1:=endzone_private.endzone_player_personality('ai',v,slot2);
 if p1<>endzone_private.endzone_player_personality('ai',v,slot2) or (select count(*) from jsonb_object_keys(p1))<>10 then raise exception 'not deterministic';end if;
 -- A replacement in the slot gets its own profile; the old identity keeps its profile elsewhere.
 update endzone_private.endzone_ai_sponsor_profiles set identity_id=gen_random_uuid() where coach_user=v and roster_slot=slot2;
 p2:=endzone_private.endzone_player_personality('ai',v,slot2);
 if p2=p1 then raise exception 'replacement inherited personality';end if;
 update endzone_private.endzone_ai_sponsor_profiles set identity_id=ident where coach_user=v and roster_slot=slot2+1;
 if endzone_private.endzone_player_personality('ai',v,slot2+1)<>p1 then raise exception 'personality did not follow identity';end if;
 -- AI slot without identity record stays neutral.
 if endzone_private.endzone_player_personality('ai',gen_random_uuid(),1)->>'loyalty'<>'70' then raise exception 'missing identity not neutral';end if;
end$$;
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
do $$declare sq jsonb;begin
 sq:=public.endzone_squad_personality();
 if jsonb_array_length(sq)<>(select count(*) from public.endzone_roster_players where user_id='10000000-0000-4000-8000-000000000001') then raise exception 'squad size';end if;
 if (select x->'personality'->>'leadership' from jsonb_array_elements(sq) x where (x->>'human')::boolean)<>'70' or (select x->>'name' from jsonb_array_elements(sq) x where (x->>'human')::boolean)<>'Persona Ath' then raise exception 'human row';end if;
 if (select count(*) from jsonb_array_elements(sq) x where not (x->>'human')::boolean and x->'personality'->>'leadership'<>'70')<5 then raise exception 'AI not varied';end if;
 if sq::text ~ '10000000-0000-4000-8000' then raise exception 'account id exposed';end if;
end$$;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000003',true);
do $$begin begin perform public.endzone_squad_personality();raise exception 'athlete read squad';exception when others then if sqlerrm<>'COACH_REQUIRED' then raise;end if;end;end$$;
reset role;
rollback;
