-- Step 108b: 16 computer teams, two per tier 1–8, never above tier 8; the coach's own team tier 1–10.
begin;
do $$begin
 if (select count(*) from endzone_private.endzone_cpu_teams)<>16 then raise exception 'teams';end if;
 if exists(select tier from endzone_private.endzone_cpu_teams group by tier having count(*)<>2) or (select max(tier) from endzone_private.endzone_cpu_teams)<>8 then raise exception 'two per tier to 8';end if;
 if exists(select 1 from endzone_private.endzone_cpu_teams t where (select count(*) from endzone_private.endzone_cpu_players p where p.team_id=t.team_id)<>32) then raise exception 'rosters';end if;
 begin insert into endzone_private.endzone_cpu_teams(name,coach_name,color,tier) values('Too Strong','Coach X','#000000',9);raise exception 'expected tier check';exception when check_violation then null;end;
 if endzone_private.endzone_team_tier(55)<>1 or endzone_private.endzone_team_tier(40)<>1 or endzone_private.endzone_team_tier(77)<>8 or endzone_private.endzone_team_tier(79)<>9
  or endzone_private.endzone_team_tier(82)<>10 or endzone_private.endzone_team_tier(99)<>10 then raise exception 'tier scale';end if;
 -- A computer team full of 78s is tier 8; one of 99s would be 10 — only reachable by real teams.
 if endzone_private.endzone_team_tier(78)<>8 then raise exception '78 is tier 8';end if;
end$$;
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',true);
select public.endzone_create_career('coach','Coach B','Team B','#123456','QB',1);
do $$declare l jsonb:=public.endzone_cpu_teams();begin
 if jsonb_array_length(l->'teams')<>16 or (l->'teams'->15->>'tier')::int<>8 then raise exception 'list';end if;
 if l->'you'->>'tier' is null or (l->'you'->>'strength')::int not between 40 and 99 then raise exception 'your tier: %',l->'you';end if;
 perform set_config('test.team',l->'teams'->15->>'teamId',true);
 perform set_config('test.match',public.endzone_challenge_cpu((l->'teams'->15->>'teamId')::uuid,gen_random_uuid())->>'matchId',true);
end$$;
reset role;
-- Growth cap: a computer-team player at 78 with plenty of banked XP stays at 78; one at 70 still grows.
do $$declare coach uuid:='10000000-0000-4000-8000-000000000002';m uuid:=current_setting('test.match')::uuid;team uuid:=current_setting('test.team')::uuid;j jsonb;plist jsonb;
 final jsonb:='{"phase":"finished","quarter":4,"seconds":0,"playNumber":1,"score":{"home":14,"away":7}}';begin
 update endzone_private.endzone_cpu_players set rating=78,growth_xp=99000 where team_id=team and slot=1;
 update endzone_private.endzone_cpu_players set rating=70,growth_xp=endzone_private.endzone_ai_point_cost_for(70,growth)-10 where team_id=team and slot=2;
 j:=public.endzone_runtime_prepare(m,coach);perform public.endzone_runtime_ack(m,coach);
 select jsonb_agg(jsonb_build_object('id',x->>'id','plays',case when (x->>'slot')::int<=11 then 1 else 0 end,
  'health',case when (x->>'slot')::int<=11 then jsonb_set(x->'health',array['lastExposure'],to_jsonb((x->'health'->>'lastExposure')::bigint+1)) else x->'health' end)) into plist
  from jsonb_array_elements((j->'home')||(j->'away')) x;
 perform public.endzone_runtime_settle(m,final,plist);
 if (select rating from endzone_private.endzone_cpu_players where team_id=team and slot=1)<>78 or (select growth_xp from endzone_private.endzone_cpu_players where team_id=team and slot=1)<>0 then raise exception 'capped at 78';end if;
 if (select rating from endzone_private.endzone_cpu_players where team_id=team and slot=2)<>71 then raise exception 'below the cap still grows';end if;
end$$;
rollback;
