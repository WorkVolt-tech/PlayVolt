-- Persistent morale (Step 44): snapshot freezes morale by lineup ID; one update per player
-- per settled match from trusted results (win/loss, plays, no-contest drift only); parity with
-- shared/morale.ts; owner-only read; no client writes.
begin;
insert into auth.users values ('10000000-0000-4000-8000-000000000003') on conflict do nothing;
insert into auth.users values ('10000000-0000-4000-8000-000000000002') on conflict do nothing;
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
select public.endzone_create_career('coach','Coach A','Team A','#123456','QB',1);
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',true);
select public.endzone_create_career('coach','Coach B','Team B','#654321','QB',1);
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000003',true);
select public.endzone_create_career('athlete','Morale Ath','','#123456','QB',1);
select public.endzone_list_free_agent(1,100000000,true);
select public.endzone_apply_team(1,(select (x->>'teamId')::uuid from jsonb_array_elements(public.endzone_recruitment_teams(null)) x where x->>'name'='Team A'),'c1000000-0000-4000-8000-000000000044');
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
select public.endzone_propose_contract('c1000000-0000-4000-8000-000000000044','c2000000-0000-4000-8000-000000000044',0,120000000,2,0,'starter');
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000003',true);
select public.endzone_respond_contract('c1000000-0000-4000-8000-000000000044','c2000000-0000-4000-8000-000000000044','agree');
select public.endzone_sign_contract('c1000000-0000-4000-8000-000000000044','c2000000-0000-4000-8000-000000000044');
do $$begin if (public.endzone_athlete_morale(1)->>'morale')::int<>70 then raise exception 'baseline';end if;end$$;
reset role;
create function pg_temp.receipt(m uuid,j jsonb,pid text,plays int) returns void language plpgsql as $$
declare x jsonb;side text;
begin
 select v,s into x,side from (select v,'home' s from jsonb_array_elements(j->'home') v union all select v,'away' from jsonb_array_elements(j->'away') v) q where v->>'id'=pid;
 insert into endzone_private.endzone_match_player_receipts(match_id,player_id,team,player_kind,user_id,slot,plays,xp_awarded,previous_revision,revision,health_before,health_after)
 values(m,pid,side,case when x->>'contractId' is null then 'ai' else 'athlete' end,coalesce((x->>'athleteUser')::uuid,(x->>'rosterUser')::uuid),coalesce((x->>'athleteSlot')::int,(x->>'slot')::int),plays,0,0,1,'{}','{}');
end$$;
do $$declare u uuid:='10000000-0000-4000-8000-000000000001';v uuid:='10000000-0000-4000-8000-000000000002';j jsonb;ath text;ai text;
 fm jsonb:='{"phase":"finished","quarter":4,"seconds":0,"playNumber":80,"score":{"home":21,"away":14}}';begin
 j:=endzone_private.endzone_capture_match_rosters('40000000-0000-4000-8000-000000000044',u,v);
 select x->>'id' into ath from jsonb_array_elements(j->'home') x where x->>'contractId' is not null;
 select x->>'id' into ai from jsonb_array_elements(j->'away') x where x->>'position'='QB' order by (x->>'depth')::int limit 1;
 if ath is null or (select count(*) from jsonb_object_keys(j->'morale'))<>jsonb_array_length(j->'home')+jsonb_array_length(j->'away') or (j->'morale'->>ath)::int<>70 then raise exception 'snapshot morale %',j->'morale';end if;
 perform endzone_private.settle_career_franchises('40000000-0000-4000-8000-000000000044',u,v,fm);
 insert into endzone_private.endzone_registered_match_receipts(match_id,final_match,player_results) values('40000000-0000-4000-8000-000000000044',fm,'[]');
 perform pg_temp.receipt('40000000-0000-4000-8000-000000000044',j,ath,30);
 perform pg_temp.receipt('40000000-0000-4000-8000-000000000044',j,ai,0);
 perform endzone_private.endzone_close_match_rosters('40000000-0000-4000-8000-000000000044',false);
 -- Winner who played: 70 + 4 + 1 − 1 = 74. Loser with no snaps: 70 − 3 − 1 + 1 = 67.
 if endzone_private.endzone_player_morale('athlete','10000000-0000-4000-8000-000000000003',1)<>74 then raise exception 'athlete morale %',endzone_private.endzone_player_morale('athlete','10000000-0000-4000-8000-000000000003',1);end if;
 if endzone_private.endzone_player_morale('ai',v,(select (x->>'slot')::int from jsonb_array_elements(j->'away') x where x->>'id'=ai))<>67 then raise exception 'ai morale';end if;
 -- A player receipt is immutable: the same player cannot be counted twice for one match.
 begin perform pg_temp.receipt('40000000-0000-4000-8000-000000000044',j,ath,30);raise exception 'double count';exception when unique_violation then null;end;
 if (select matches from endzone_private.endzone_morale where player_kind='athlete' and user_id='10000000-0000-4000-8000-000000000003')<>1 then raise exception 'matches';end if;
 -- Medical no-contest: drift only (74 → 73), and the next snapshot carries the new value.
 j:=endzone_private.endzone_capture_match_rosters('40000000-0000-4000-8000-000000000045',u,v);
 select x->>'id' into ath from jsonb_array_elements(j->'home') x where x->>'contractId' is not null;
 if (j->'morale'->>ath)::int<>74 then raise exception 'snapshot carries morale';end if;
 perform endzone_private.settle_career_franchises('40000000-0000-4000-8000-000000000045',u,v,fm||'{"medicalNoContest":true}');
 insert into endzone_private.endzone_registered_match_receipts(match_id,final_match,player_results) values('40000000-0000-4000-8000-000000000045',fm||'{"medicalNoContest":true}','[]');
 perform pg_temp.receipt('40000000-0000-4000-8000-000000000045',j,ath,12);
 perform endzone_private.endzone_close_match_rosters('40000000-0000-4000-8000-000000000045',false);
 if endzone_private.endzone_player_morale('athlete','10000000-0000-4000-8000-000000000003',1)<>73 then raise exception 'no-contest drift';end if;
 -- Parity with shared/morale.ts nextMorale.
 if endzone_private.endzone_next_morale(70,'win',30)<>74 or endzone_private.endzone_next_morale(70,'loss',0)<>67 or endzone_private.endzone_next_morale(74,'none',0)<>73
  or endzone_private.endzone_next_morale(100,'win',10)<>100 or endzone_private.endzone_next_morale(0,'loss',0)<>0 or endzone_private.endzone_next_morale(70,'tie',3)<>70 or endzone_private.endzone_next_morale(50,'tie',5)<>52
 then raise exception 'parity';end if;
end$$;
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000003',true);
do $$begin
 if public.endzone_athlete_morale(1)->>'morale'<>'73' or public.endzone_athlete_morale(1)->>'matches'<>'2' then raise exception 'owner read %',public.endzone_athlete_morale(1);end if;
 begin perform public.endzone_athlete_morale(2);raise exception 'other slot';exception when others then if sqlerrm<>'ATHLETE_REQUIRED' then raise;end if;end;
end$$;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
do $$begin
 begin perform public.endzone_athlete_morale(1);raise exception 'coach read athlete';exception when others then if sqlerrm<>'ATHLETE_REQUIRED' then raise;end if;end;
 begin perform 1 from endzone_private.endzone_morale;raise exception 'table readable';exception when insufficient_privilege then null;end;
end$$;
reset role;
do $$begin if has_function_privilege('authenticated','endzone_private.endzone_player_morale(text,uuid,int)','execute') or has_function_privilege('anon','public.endzone_athlete_morale(int)','execute') then raise exception 'unsafe grant';end if;end$$;
-- Step 45: AI morale follows the AI identity; a replacement in the same slot starts at 70.
do $$declare v uuid:='10000000-0000-4000-8000-000000000002';qb int;old uuid;begin
 select (x->>'slot')::int into qb from jsonb_array_elements((select snapshot->'away' from endzone_private.endzone_match_rosters where match_id='40000000-0000-4000-8000-000000000044')) x where x->>'position'='QB' order by (x->>'depth')::int limit 1;
 if endzone_private.endzone_player_morale('ai',v,qb)<>67 then raise exception 'ai before replacement';end if;
 select identity_id into old from endzone_private.endzone_ai_sponsor_profiles where coach_user=v and roster_slot=qb;
 update endzone_private.endzone_ai_sponsor_profiles set identity_id=gen_random_uuid() where coach_user=v and roster_slot=qb;
 if endzone_private.endzone_player_morale('ai',v,qb)<>70 then raise exception 'replacement inherited morale';end if;
 if (select morale from endzone_private.endzone_morale where player_kind='ai' and user_id=old and slot=0)<>67 then raise exception 'identity morale lost';end if;
 perform set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
end$$;
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
do $$declare sq jsonb;begin
 sq:=public.endzone_squad_morale();
 if jsonb_array_length(sq)<>32 then raise exception 'squad size %',jsonb_array_length(sq);end if;
 if (select count(*) from jsonb_array_elements(sq) x where (x->>'human')::boolean)<>1 or (select (x->>'morale')::int from jsonb_array_elements(sq) x where (x->>'human')::boolean)<>73
  or (select x->>'name' from jsonb_array_elements(sq) x where (x->>'human')::boolean)<>'Morale Ath' then raise exception 'human row %',sq;end if;
 if sq::text ~ '10000000-0000-4000-8000' then raise exception 'account id exposed';end if;
end$$;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000003',true);
do $$begin begin perform public.endzone_squad_morale();raise exception 'athlete read squad';exception when others then if sqlerrm<>'COACH_REQUIRED' then raise;end if;end;end$$;
reset role;
rollback;
