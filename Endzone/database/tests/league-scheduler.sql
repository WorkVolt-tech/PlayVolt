-- League scheduler: create/join/leave/start, invite codes, limits, schedule shape and grants.
begin;
insert into auth.users values ('10000000-0000-4000-8000-000000000003'),('10000000-0000-4000-8000-000000000004'),('10000000-0000-4000-8000-000000000005'),('10000000-0000-4000-8000-000000000006');
insert into endzone_private.endzone_world_years(year_no,starts_at,ends_at) values(1,now()-interval '1 hour',now()+interval '30 days') on conflict do nothing;
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',true);
select public.endzone_create_career('coach','Coach B','Bears B','#123456','QB',1);
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000003',true);
select public.endzone_create_career('coach','Coach C','Comets C','#654321','QB',1);
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000004',true);
select public.endzone_create_career('coach','Coach D','Dragons D','#abcdef','QB',1);
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000005',true);
select public.endzone_create_career('coach','Coach E','Eagles E','#fedcba','QB',1);
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000006',true);
select public.endzone_create_career('coach','Coach F','Falcons F','#0a0b0c','QB',1);
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
select public.endzone_create_career('athlete','Athlete A','','#123456','QB',1);
do $$declare j jsonb;begin
 j:=public.endzone_league_snapshot();
 if (j->>'coach')::boolean then raise exception 'athlete treated as coach';end if;
 begin perform public.endzone_create_league(gen_random_uuid(),'Nope',4,'single');raise exception 'athlete created';exception when others then if sqlerrm<>'COACH_REQUIRED' then raise;end if;end;
end$$;
-- Bears create a 3-team single round robin; exact retry returns the same league.
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',true);
do $$declare j jsonb;k jsonb;begin
 j:=public.endzone_league_snapshot();
 if not (j->>'coach')::boolean or j->'active'<>'null'::jsonb then raise exception 'initial snapshot %',j;end if;
 begin perform public.endzone_create_league(gen_random_uuid(),'  ',4,'single');raise exception 'blank name';exception when others then if sqlerrm<>'INVALID_LEAGUE' then raise;end if;end;
 begin perform public.endzone_create_league(gen_random_uuid(),'Big',17,'single');raise exception 'too many teams';exception when others then if sqlerrm<>'INVALID_LEAGUE' then raise;end if;end;
 j:=public.endzone_create_league('a1000000-0000-4000-8000-000000000001',' Friday Night ',3,'single');
 k:=public.endzone_create_league('a1000000-0000-4000-8000-000000000001','Friday Night',3,'single');
 if j->'active'->>'leagueId'<>k->'active'->>'leagueId' or j->'active'->>'name'<>'Friday Night' then raise exception 'retry or trim';end if;
 if j->'active'->>'inviteCode' !~ '^[A-HJ-NP-Z2-9]{10}$' or not (j->'active'->>'isOwner')::boolean or jsonb_array_length(j->'active'->'members')<>1 then raise exception 'league shape %',j;end if;
 begin perform public.endzone_create_league('a1000000-0000-4000-8000-000000000001','Other',3,'single');raise exception 'conflict';exception when others then if sqlerrm<>'REQUEST_CONFLICT' then raise;end if;end;
 begin perform public.endzone_create_league(gen_random_uuid(),'Second',3,'single');raise exception 'second league';exception when others then if sqlerrm<>'LEAGUE_ALREADY_ACTIVE' then raise;end if;end;
 perform set_config('endzone.code',j->'active'->>'inviteCode',true);
 perform set_config('endzone.league',j->'active'->>'leagueId',true);
 if j::text ~ '10000000-0000-4000-8000-00000000000' then raise exception 'account id leaked';end if;
end$$;
-- Comets join with a lower-case, dashed code; retry is a no-op.
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000003',true);
do $$declare j jsonb;c text:=lower(substr(current_setting('endzone.code'),1,5)||'-'||substr(current_setting('endzone.code'),6));begin
 j:=public.endzone_join_league(c);j:=public.endzone_join_league(c);
 if jsonb_array_length(j->'active'->'members')<>2 or (j->'active'->>'isOwner')::boolean then raise exception 'join %',j;end if;
 begin perform public.endzone_start_league(current_setting('endzone.league')::uuid);raise exception 'non-owner start';exception when others then if sqlerrm<>'LEAGUE_OWNER_REQUIRED' then raise;end if;end;
 -- Leave and come back before kickoff.
 j:=public.endzone_leave_league(current_setting('endzone.league')::uuid);
 if j->'active'<>'null'::jsonb then raise exception 'leave';end if;
 perform public.endzone_join_league(c);
end$$;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000004',true);
select public.endzone_join_league(current_setting('endzone.code'));
-- League is full at three; Eagles also burn through the failed-code budget.
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000005',true);
do $$declare j jsonb;i int;begin
 begin perform public.endzone_join_league(current_setting('endzone.code'));raise exception 'joined full league';exception when others then if sqlerrm<>'LEAGUE_FULL' then raise;end if;end;
 for i in 1..10 loop
  j:=public.endzone_join_league('ZZZZZZZZZZ');
  if j->>'error'<>'LEAGUE_CODE_INVALID' then raise exception 'bad code result %',j;end if;
 end loop;
 begin perform public.endzone_join_league(current_setting('endzone.code'));raise exception 'not rate limited';exception when others then if sqlerrm<>'JOIN_RATE_LIMITED' then raise;end if;end;
end$$;
-- Bears start: three teams, three rounds, one game each, every pair once.
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',true);
do $$declare j jsonb;o jsonb;begin
 j:=public.endzone_start_league(current_setting('endzone.league')::uuid);
 j:=public.endzone_start_league(current_setting('endzone.league')::uuid);
 if j->'active'->>'status'<>'started' or j->'active'->'inviteCode'<>'null'::jsonb or j->'active'->>'seasonId' is null then raise exception 'start %',j;end if;
 o:=public.endzone_league_overview(null);
 if o->'season'->>'name'<>'Friday Night' or jsonb_array_length(o->'fixtures')<>3 or jsonb_array_length(o->'standings')<>3 then raise exception 'overview %',o;end if;
 if (select count(distinct x->>'round') from jsonb_array_elements(o->'fixtures') x)<>3 then raise exception 'rounds';end if;
 if (select count(*) from jsonb_array_elements(o->'fixtures') x where (x->>'round')::int=1 and x->>'status'<>'scheduled')>0 then raise exception 'status';end if;
 begin perform public.endzone_leave_league(current_setting('endzone.league')::uuid);raise exception 'left started';exception when others then if sqlerrm<>'LEAGUE_STARTED' then raise;end if;end;
end$$;
reset role;
do $$declare s uuid:=(select season_id from endzone_private.endzone_leagues where name='Friday Night');y endzone_private.endzone_world_years%rowtype;begin
 select * into y from endzone_private.endzone_world_years where closed_at is null;
 if (select count(*) from endzone_private.endzone_season_fixtures where season_id=s)<>3 then raise exception 'fixture count';end if;
 if exists(select 1 from endzone_private.endzone_season_fixtures where season_id=s and (not_before<y.starts_at or not_before>=y.ends_at)) then raise exception 'outside world year';end if;
 -- One round per day when the year allows it; round 1 opens immediately.
 if (select max(not_before)-min(not_before) from endzone_private.endzone_season_fixtures where season_id=s)<>interval '2 days' then raise exception 'daily spacing';end if;
 if (select min(not_before) from endzone_private.endzone_season_fixtures where season_id=s)>clock_timestamp() then raise exception 'round 1 not open';end if;
 if (select count(distinct least(home_user,away_user)::text||greatest(home_user,away_user)::text) from endzone_private.endzone_season_fixtures where season_id=s)<>3 then raise exception 'pairs';end if;
 if (select count(*) from endzone_private.endzone_career_notifications where kind='season_scheduled' and payload->>'season'='Friday Night')<>3 then raise exception 'season notices';end if;
end$$;
-- Round-robin shape for even and odd counts, double format.
do $$declare n int;t uuid[];begin
 foreach n in array array[2,6,7,16] loop
  t:=array(select gen_random_uuid() from generate_series(1,n));
  -- every ordered pair (home, away) exactly once => each pair twice with sides swapped
  if (select count(*) from endzone_private.endzone_round_robin(t,true))<>n*(n-1) then raise exception 'games n=%',n;end if;
  if (select count(distinct (home,away)) from endzone_private.endzone_round_robin(t,true))<>n*(n-1) then raise exception 'ordered pairs n=%',n;end if;
  if exists(select 1 from endzone_private.endzone_round_robin(t,true) g cross join lateral unnest(array[g.home,g.away]) x group by g.round_no,x having count(*)>1) then raise exception 'team twice in a round n=%',n;end if;
  if (select max(round_no) from endzone_private.endzone_round_robin(t,false))<>(case when n%2=0 then n-1 else n end) then raise exception 'single rounds n=%',n;end if;
  -- home games balanced within one in a double round robin
  if (select max(c)-min(c) from (select count(*) c from endzone_private.endzone_round_robin(t,true) group by home) h)>0 then raise exception 'home balance n=%',n;end if;
 end loop;
 if (select count(*) from endzone_private.endzone_round_robin(array[gen_random_uuid()],false))<>0 then raise exception 'single team';end if;
end$$;
-- A lone organiser cannot start; leaving as organiser closes the league.
-- (Clear Eagles' failed-code budget from the rate-limit check above.)
reset role;
delete from endzone_private.endzone_league_join_failures;
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000005',true);
do $$declare j jsonb;l uuid;begin
 j:=public.endzone_create_league(gen_random_uuid(),'Solo League',4,'double');l:=(j->'active'->>'leagueId')::uuid;
 begin perform public.endzone_start_league(l);raise exception 'started alone';exception when others then if sqlerrm<>'LEAGUE_TOO_SMALL' then raise;end if;end;
 j:=public.endzone_leave_league(l);
 if j->'active'<>'null'::jsonb or j->'recent'->0->>'status'<>'closed' then raise exception 'organiser leave %',j;end if;
 j:=public.endzone_create_league(gen_random_uuid(),'Short Year',2,'double');
 perform set_config('endzone.short',j->'active'->>'leagueId',true);perform set_config('endzone.short_code',j->'active'->>'inviteCode',true);
end$$;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000006',true);
select public.endzone_join_league(current_setting('endzone.short_code'));
-- Two double rounds cannot fit in 20 minutes at 15 minutes each.
reset role;
update endzone_private.endzone_world_years set ends_at=now()+interval '20 minutes' where closed_at is null;
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000005',true);
do $$begin
 begin perform public.endzone_start_league(current_setting('endzone.short')::uuid);raise exception 'short window started';exception when others then if sqlerrm<>'SEASON_WINDOW_TOO_SHORT' then raise;end if;end;
end$$;
reset role;
update endzone_private.endzone_world_years set ends_at=now()+interval '6 hours' where closed_at is null;
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000005',true);
do $$declare j jsonb;begin
 j:=public.endzone_start_league(current_setting('endzone.short')::uuid);
 if j->'active'->>'status'<>'started' then raise exception 'compressed start';end if;
end$$;
reset role;
do $$declare s uuid:=(select season_id from endzone_private.endzone_leagues where name='Short Year');begin
 -- Squeezed into the six hours left with one playoff round reserved: 2 regular rounds + 1
 -- playoff round share ~6h, so rounds are ~2h apart (would be ~3h without the reservation).
 if (select max(not_before)-min(not_before) from endzone_private.endzone_season_fixtures where season_id=s) not between interval '110 minutes' and interval '2 hours' then raise exception 'compressed spacing';end if;
 if has_function_privilege('anon','public.endzone_join_league(text)','execute') or has_function_privilege('authenticated','endzone_private.endzone_round_robin(uuid[],boolean)','execute')
  or has_function_privilege('authenticated','endzone_private.endzone_league_json(uuid,uuid)','execute') or has_table_privilege('authenticated','endzone_private.endzone_leagues','select') then raise exception 'unsafe grant';end if;
end$$;
rollback;
