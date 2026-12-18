-- Playable league fixtures: ready handshake, accepted invitation = fixture match ID,
-- roster capture through the normal runtime path, lapsed windows, gates and privacy.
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
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',true);
select set_config('endzone.code',public.endzone_create_league('a2000000-0000-4000-8000-000000000001','Ready League',4,'single')->'active'->>'inviteCode',true);
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000003',true);
select public.endzone_join_league(current_setting('endzone.code'));
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000004',true);
select public.endzone_join_league(current_setting('endzone.code'));
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000005',true);
select public.endzone_join_league(current_setting('endzone.code'));
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',true);
select public.endzone_start_league((select (public.endzone_league_snapshot()->'active'->>'leagueId')::uuid));
reset role;
-- Round 1 has two independent games; remember both, ordered by match ID.
do $$declare a endzone_private.endzone_season_fixtures%rowtype;b endzone_private.endzone_season_fixtures%rowtype;later uuid;begin
 select * into a from endzone_private.endzone_season_fixtures where round_no=1 order by match_id limit 1;
 select * into b from endzone_private.endzone_season_fixtures where round_no=1 order by match_id offset 1 limit 1;
 select match_id into later from endzone_private.endzone_season_fixtures where round_no=3 and a.home_user in(home_user,away_user);
 if a.match_id is null or b.match_id is null or later is null then raise exception 'fixtures missing';end if;
 perform set_config('endzone.a',a.match_id::text,true);perform set_config('endzone.a_home',a.home_user::text,true);perform set_config('endzone.a_away',a.away_user::text,true);
 perform set_config('endzone.b',b.match_id::text,true);perform set_config('endzone.b_home',b.home_user::text,true);perform set_config('endzone.b_away',b.away_user::text,true);
 perform set_config('endzone.later',later::text,true);
end$$;
set local role authenticated;
-- An outsider cannot touch the fixture; a future round is not open yet.
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000006',true);
do $$begin
 begin perform public.endzone_ready_league_fixture(current_setting('endzone.a')::uuid);raise exception 'outsider ready';exception when others then if sqlerrm<>'FIXTURE_REQUIRED' then raise;end if;end;
end$$;
select set_config('request.jwt.claim.sub',current_setting('endzone.a_home'),true);
do $$declare j jsonb;f jsonb;begin
 begin perform public.endzone_ready_league_fixture(current_setting('endzone.later')::uuid);raise exception 'future ready';exception when others then if sqlerrm<>'FIXTURE_NOT_OPEN' then raise;end if;end;
 -- Own fixture carries its match ID and play state; others' fixtures do not.
 select x into f from jsonb_array_elements(public.endzone_league_overview(null)->'fixtures') x where x->>'matchId'=current_setting('endzone.a');
 if f is null or (f->>'readyMe')::boolean or (f->>'startable')::boolean then raise exception 'initial state %',f;end if;
 if exists(select 1 from jsonb_array_elements(public.endzone_league_overview(null)->'fixtures') x where not (x->>'mine')::boolean and x ? 'matchId') then raise exception 'other fixture leaked match id';end if;
 j:=public.endzone_ready_league_fixture(current_setting('endzone.a')::uuid);
 if not (j->>'readyMe')::boolean or (j->>'readyOpponent')::boolean or (j->>'startable')::boolean then raise exception 'home ready %',j;end if;
end$$;
reset role;
do $$begin if exists(select 1 from endzone_private.endzone_match_invitations where invitation_id=current_setting('endzone.a')::uuid) then raise exception 'invitation before both ready';end if;end$$;
set local role authenticated;
select set_config('request.jwt.claim.sub',current_setting('endzone.a_away'),true);
do $$declare j jsonb;begin
 j:=public.endzone_ready_league_fixture(current_setting('endzone.a')::uuid);
 if not (j->>'startable')::boolean then raise exception 'away ready did not open window %',j;end if;
 j:=public.endzone_ready_league_fixture(current_setting('endzone.a')::uuid);
 if not (j->>'startable')::boolean then raise exception 'retry %',j;end if;
end$$;
reset role;
do $$declare i endzone_private.endzone_match_invitations%rowtype;begin
 select * into i from endzone_private.endzone_match_invitations where invitation_id=current_setting('endzone.a')::uuid;
 if i.status<>'accepted' or i.home_user<>current_setting('endzone.a_home')::uuid or i.away_user<>current_setting('endzone.a_away')::uuid then raise exception 'invitation %',i;end if;
 if i.expires_at not between clock_timestamp()+interval '14 minutes' and clock_timestamp()+interval '16 minutes' then raise exception 'window';end if;
 if exists(select 1 from endzone_private.endzone_league_fixture_ready where match_id=i.invitation_id) then raise exception 'ready rows kept';end if;
 -- The normal runtime preparation captures rosters under the fixture's own match ID.
 perform endzone_private.endzone_prepare_accepted_match(i.invitation_id);
 if (select status from endzone_private.endzone_match_rosters where match_id=i.invitation_id)<>'locked' then raise exception 'roster not locked';end if;
end$$;
set local role authenticated;
select set_config('request.jwt.claim.sub',current_setting('endzone.a_home'),true);
do $$declare j jsonb;f jsonb;begin
 j:=public.endzone_ready_league_fixture(current_setting('endzone.a')::uuid);
 if not (j->>'startable')::boolean then raise exception 'resume after capture %',j;end if;
 select x into f from jsonb_array_elements(public.endzone_league_overview(null)->'fixtures') x where x->>'matchId'=current_setting('endzone.a');
 if f->>'status'<>'live' or not (f->>'startable')::boolean then raise exception 'live fixture %',f;end if;
end$$;
-- Game B: window opens, lapses without kickoff, then reopens on the same row.
select set_config('request.jwt.claim.sub',current_setting('endzone.b_home'),true);
select public.endzone_ready_league_fixture(current_setting('endzone.b')::uuid);
select set_config('request.jwt.claim.sub',current_setting('endzone.b_away'),true);
select public.endzone_ready_league_fixture(current_setting('endzone.b')::uuid);
reset role;
update endzone_private.endzone_match_invitations set expires_at=clock_timestamp()-interval '1 minute' where invitation_id=current_setting('endzone.b')::uuid;
-- A stale ready from long ago does not count.
update endzone_private.endzone_league_fixture_ready set ready_at=clock_timestamp()-interval '1 hour';
set local role authenticated;
select set_config('request.jwt.claim.sub',current_setting('endzone.b_home'),true);
do $$declare j jsonb;begin
 j:=public.endzone_ready_league_fixture(current_setting('endzone.b')::uuid);
 if (j->>'startable')::boolean or not (j->>'readyMe')::boolean then raise exception 'lapsed window still startable %',j;end if;
end$$;
select set_config('request.jwt.claim.sub',current_setting('endzone.b_away'),true);
do $$declare j jsonb;begin
 j:=public.endzone_ready_league_fixture(current_setting('endzone.b')::uuid);
 if not (j->>'startable')::boolean then raise exception 'reopen %',j;end if;
end$$;
reset role;
do $$begin
 if (select count(*) from endzone_private.endzone_match_invitations where invitation_id=current_setting('endzone.b')::uuid)<>1 then raise exception 'duplicate invitation';end if;
 if (select expires_at from endzone_private.endzone_match_invitations where invitation_id=current_setting('endzone.b')::uuid)<=clock_timestamp() then raise exception 'not reopened';end if;
 -- Open round 2 early: game A is locked but not settled, so its teams must wait.
 update endzone_private.endzone_season_fixtures set not_before=clock_timestamp()-interval '1 minute' where round_no=2;
end$$;
set local role authenticated;
select set_config('request.jwt.claim.sub',current_setting('endzone.a_home'),true);
do $$declare r2 uuid;begin
 select (x->>'matchId')::uuid into r2 from jsonb_array_elements(public.endzone_league_overview(null)->'fixtures') x where (x->>'round')::int=2 and (x->>'mine')::boolean;
 begin perform public.endzone_ready_league_fixture(r2);raise exception 'skipped earlier fixture';exception when others then if sqlerrm<>'EARLIER_FIXTURE_REQUIRED' then raise;end if;end;
end$$;
-- Deadline. (Before it, one-sided ready opens nothing: covered by game A above.)
reset role;
do $$declare d timestamptz;r2 timestamptz;begin
 d:=endzone_private.endzone_league_fixture_deadline(current_setting('endzone.b')::uuid);
 select min(not_before) into r2 from endzone_private.endzone_season_fixtures where round_no=2;
 -- Round 2 was opened early above, so game B's deadline is capped by it (earlier than 24h).
 if d<>r2 then raise exception 'deadline not capped by next round: % vs %',d,r2;end if;
 if endzone_private.endzone_league_fixture_deadline(current_setting('endzone.later')::uuid)>(select ends_at from endzone_private.endzone_world_years where closed_at is null) then raise exception 'deadline after year end';end if;
 -- Close game B's window and clear readiness; its deadline has now passed.
 update endzone_private.endzone_match_invitations set expires_at=clock_timestamp()-interval '1 minute' where invitation_id=current_setting('endzone.b')::uuid;
 delete from endzone_private.endzone_league_fixture_ready;
end$$;
set local role authenticated;
select set_config('request.jwt.claim.sub',current_setting('endzone.b_home'),true);
do $$declare j jsonb;f jsonb;begin
 select x into f from jsonb_array_elements(public.endzone_league_overview(null)->'fixtures') x where x->>'matchId'=current_setting('endzone.b');
 if f->>'deadline' is null or (f->>'deadline')::timestamptz>clock_timestamp() then raise exception 'deadline in overview %',f;end if;
 -- Alone after the deadline: the start window opens without the opponent.
 j:=public.endzone_ready_league_fixture(current_setting('endzone.b')::uuid);
 if not (j->>'startable')::boolean or (j->>'readyOpponent')::boolean then raise exception 'solo start after deadline %',j;end if;
end$$;
reset role;
do $$begin
 if (select expires_at from endzone_private.endzone_match_invitations where invitation_id=current_setting('endzone.b')::uuid)<=clock_timestamp() then raise exception 'solo window not open';end if;
 perform endzone_private.endzone_prepare_accepted_match(current_setting('endzone.b')::uuid);
 if (select status from endzone_private.endzone_match_rosters where match_id=current_setting('endzone.b')::uuid)<>'locked' then raise exception 'solo roster not locked';end if;
end$$;
reset role;
do $$begin
 if has_function_privilege('anon','public.endzone_ready_league_fixture(uuid)','execute') or has_function_privilege('authenticated','endzone_private.endzone_league_fixture_extra(uuid,uuid)','execute') or has_function_privilege('authenticated','endzone_private.endzone_league_fixture_deadline(uuid)','execute')
  or has_table_privilege('authenticated','endzone_private.endzone_league_fixture_ready','select') then raise exception 'unsafe grant';end if;
end$$;
rollback;
