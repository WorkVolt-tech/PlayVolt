-- Step 119: coach skills that speed the growth of the coach's computer players.
begin;
insert into auth.users values ('10000000-0000-4000-8000-000000000005') on conflict do nothing;
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000005',true);
select public.endzone_create_career('coach','Coach G','Team G','#335577','QB',1);
do $$declare b jsonb;begin
 b:=public.endzone_growth_boosts();
 if (b->>'development')::int<>0 or (b->>'trainingSpecialist')::int<>0 or (b->>'rookieDeveloper')::int<>0 or (b->>'superstarMaker')::int<>0
  or exists(select 1 from jsonb_array_elements(b->'players') x where (x->>'boost')::int<>0) or jsonb_array_length(b->'players')<32 then raise exception 'a new coach has no bonus: %',b;end if;
end$$;
reset role;
-- Six more world years so a player can be 28 (debut ages are 19-23).
insert into endzone_private.endzone_world_years(year_no,starts_at,ends_at) select coalesce((select max(year_no) from endzone_private.endzone_world_years),0)+g,now(),now()+interval '1 day' from generate_series(1,6) g;
do $$declare coach uuid:='10000000-0000-4000-8000-000000000005';yr int:=endzone_private.endzone_current_world_year();begin
 -- The formula table.
 update public.endzone_coaches set attributes=attributes||'{"development":75}',skills='{}' where user_id=coach;
 if endzone_private.endzone_growth_boost(coach,70,25)<>10 then raise exception 'development 75 = +10%%';end if;
 update public.endzone_coaches set attributes=attributes||'{"development":100}',skills='{"Training Specialist":3,"Rookie Developer":2,"Superstar Maker":1}' where user_id=coach;
 if endzone_private.endzone_growth_boost(coach,70,25)<>35 then raise exception 'veteran: 20 + 15';end if;
 if endzone_private.endzone_growth_boost(coach,70,23)<>65 then raise exception 'rookie (23): 20 + 15 + 30';end if;
 if endzone_private.endzone_growth_boost(coach,80,24)<>45 then raise exception 'star: 20 + 15 + 10';end if;
 if endzone_private.endzone_growth_boost(coach,82,21)<>75 then raise exception 'young star: 20 + 15 + 30 + 10';end if;
 if endzone_private.endzone_growth_boost(coach,70,null)<>35 then raise exception 'unknown age: no rookie bonus';end if;
 update public.endzone_coaches set skills='{"Training Specialist":9,"Rookie Developer":9,"Superstar Maker":9}' where user_id=coach;
 if endzone_private.endzone_growth_boost(coach,85,20)<>100 then raise exception 'capped at +100%% (ranks capped at 3: 20+15+45+30=110)';end if;
 if endzone_private.endzone_growth_boost('10000000-0000-4000-8000-000000000099',70,20)<>0 then raise exception 'no coach, no bonus';end if;
 update public.endzone_coaches set skills='{"Training Specialist":3,"Rookie Developer":2,"Superstar Maker":1}' where user_id=coach;
 -- Slot 1: a 21-year-old rated 82; slot 3: a 28-year-old rated 70.
 update public.endzone_roster_players set rating=82,growth='C',growth_xp=0,xp=0 where user_id=coach and slot=1;
 update public.endzone_roster_players set rating=70,growth='C',growth_xp=0,xp=0 where user_id=coach and slot=3;
 update endzone_private.endzone_ai_sponsor_profiles set debut_age=21,debut_world_year=yr where coach_user=coach and roster_slot=1;
 update endzone_private.endzone_ai_sponsor_profiles set debut_age=23,debut_world_year=yr-5 where coach_user=coach and roster_slot=3;
 if endzone_private.endzone_boosted_growth(coach,1,200)<>350 or endzone_private.endzone_boosted_growth(coach,3,200)<>270 or endzone_private.endzone_boosted_growth(coach,3,-5)<>0 then raise exception 'boosted growth';end if;
end$$;
set local role authenticated;
do $$declare b jsonb;begin
 b:=public.endzone_growth_boosts();
 if (b->>'development')::int<>20 or (b->>'trainingSpecialist')::int<>15 or (b->>'rookieDeveloper')::int<>30 or (b->>'superstarMaker')::int<>10 then raise exception 'breakdown: %',b;end if;
 if (select (x->>'boost')::int from jsonb_array_elements(b->'players') x where (x->>'slot')::int=1)<>75 or (select (x->>'boost')::int from jsonb_array_elements(b->'players') x where (x->>'slot')::int=3)<>35 then raise exception 'per player';end if;
 perform public.endzone_challenge_cpu((public.endzone_cpu_teams()->'teams'->0->>'teamId')::uuid,'c9000000-0000-4000-8000-000000000001');
end$$;
reset role;
-- A computer match won 14-7, 11 a side on its one play (slots 1-11): 200 XP each; growth gets the bonus, XP does not.
do $$declare coach uuid:='10000000-0000-4000-8000-000000000005';m uuid;team uuid;j jsonb;plist jsonb;final jsonb:='{"phase":"finished","quarter":4,"seconds":0,"playNumber":1,"score":{"home":14,"away":7}}';tg int;begin
 select match_id,team_id into m,team from endzone_private.endzone_cpu_matches where coach_user=coach;
 j:=public.endzone_runtime_prepare(m,coach);perform public.endzone_runtime_ack(m,coach);
 select jsonb_agg(jsonb_build_object('id',x->>'id','plays',case when (x->>'slot')::int<=11 then 1 else 0 end,'health',case when (x->>'slot')::int<=11 then jsonb_set(x->'health',array['lastExposure'],to_jsonb((x->'health'->>'lastExposure')::bigint+1)) else x->'health' end) order by x->>'id') into plist
  from jsonb_array_elements((j->'home')||(j->'away')) x;
 if not public.endzone_runtime_settle(m,final,plist) then raise exception 'settle';end if;
 if (select xp from public.endzone_roster_players where user_id=coach and slot=1)<>200 or (select growth_xp from public.endzone_roster_players where user_id=coach and slot=1)<>350 then raise exception 'young star banks 350: %',(select growth_xp from public.endzone_roster_players where user_id=coach and slot=1);end if;
 if (select xp from public.endzone_roster_players where user_id=coach and slot=3)<>200 or (select growth_xp from public.endzone_roster_players where user_id=coach and slot=3)<>270 then raise exception 'veteran banks 270';end if;
 select growth_xp into tg from endzone_private.endzone_cpu_players where team_id=team and slot=3;
 if tg<>150 then raise exception 'computer team players (lost: 150) get no bonus: %',tg;end if;
end$$;
-- Coach vs coach path: the same helper feeds endzone_grow_ai_players.
do $$begin
 if (select prosrc from pg_proc where oid='endzone_private.endzone_grow_ai_players(uuid)'::regprocedure) not like '%endzone_boosted_growth(r.user_id,r.slot,r.xp_awarded)%'
  or (select prosrc from pg_proc where oid='endzone_private.endzone_settle_cpu_match(uuid,jsonb,jsonb)'::regprocedure) not like '%endzone_boosted_growth(m.coach_user,(b->>''slot'')::int,gain)%' then raise exception 'both settlements use the bonus';end if;
 if has_function_privilege('anon','public.endzone_growth_boosts()','execute') or not has_function_privilege('authenticated','public.endzone_growth_boosts()','execute')
  or has_function_privilege('authenticated','endzone_private.endzone_boosted_growth(uuid,integer,integer)','execute') then raise exception 'grants';end if;
end$$;
rollback;
