-- League schedule and standings: visibility, official results only, ordering, no account IDs.
begin;
insert into auth.users values ('10000000-0000-4000-8000-000000000003'),('10000000-0000-4000-8000-000000000004'),('10000000-0000-4000-8000-000000000005'),('10000000-0000-4000-8000-000000000006');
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
select public.endzone_create_career('athlete','Free Agent','','#123456','QB',1);
-- Athlete 1 signs with Bears B, so they follow that team's league.
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
select public.endzone_create_career('athlete','Signed Athlete','','#123456','QB',1);
select public.endzone_list_free_agent(1,100000000,true);
select public.endzone_apply_team(1,(select (x->>'teamId')::uuid from jsonb_array_elements(public.endzone_recruitment_teams(null)) x where x->>'name'='Bears B'),'c1000000-0000-4000-8000-000000000001');
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',true);
select public.endzone_propose_contract('c1000000-0000-4000-8000-000000000001','c2000000-0000-4000-8000-000000000001',0,120000000,2,0,'starter');
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
select public.endzone_respond_contract('c1000000-0000-4000-8000-000000000001','c2000000-0000-4000-8000-000000000001','agree');
select public.endzone_sign_contract('c1000000-0000-4000-8000-000000000001','c2000000-0000-4000-8000-000000000001');
-- Before any season: empty, not an error.
do $$declare j jsonb;begin
 j:=public.endzone_league_overview(null);
 if j->'season'<>'null'::jsonb or jsonb_array_length(j->'seasons')<>0 then raise exception 'empty overview %',j;end if;
end$$;
reset role;
insert into endzone_private.endzone_world_years(year_no,starts_at,ends_at) values(1,now()-interval '1 hour',now()+interval '1 day') on conflict do nothing;
do $$
declare b uuid:='10000000-0000-4000-8000-000000000002';c uuid:='10000000-0000-4000-8000-000000000003';d uuid:='10000000-0000-4000-8000-000000000004';
 m1 uuid:='d1000000-0000-4000-8000-000000000001';m2 uuid:='d1000000-0000-4000-8000-000000000002';m3 uuid:='d1000000-0000-4000-8000-000000000003';
 f jsonb:='{"phase":"finished","quarter":4,"seconds":0,"playNumber":80,"score":{"home":21,"away":14}}';
 nc jsonb:='{"phase":"finished","quarter":4,"seconds":0,"playNumber":1,"score":{"home":7,"away":3},"medicalNoContest":true}';
begin
 perform endzone_private.endzone_create_league_season('e1000000-0000-4000-8000-000000000001','Spring League',jsonb_build_array(
  jsonb_build_object('matchId',m1,'round',1,'notBefore',now()-interval '10 minutes','homeUser',b,'awayUser',c),
  jsonb_build_object('matchId',m2,'round',2,'notBefore',now()-interval '5 minutes','homeUser',c,'awayUser',d),
  jsonb_build_object('matchId',m3,'round',3,'notBefore',now()+interval '1 hour','homeUser',d,'awayUser',b)));
 -- Round 1: official 21-14 home win.
 perform endzone_private.endzone_capture_match_rosters(m1,b,c);
 perform endzone_private.settle_career_franchises(m1,b,c,f);
 insert into endzone_private.endzone_registered_match_receipts(match_id,final_match,player_results) values(m1,f,'[]');
 perform endzone_private.endzone_close_match_rosters(m1,false);
 -- Round 2: medical no-contest is shown but never counted.
 perform endzone_private.endzone_capture_match_rosters(m2,c,d);
 perform endzone_private.settle_career_franchises(m2,c,d,nc);
 insert into endzone_private.endzone_registered_match_receipts(match_id,final_match,player_results) values(m2,nc,'[]');
 perform endzone_private.endzone_close_match_rosters(m2,false);
end$$;
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',true);
do $$declare j jsonb;s jsonb;f jsonb;t jsonb;bears text;comets text;dragons text;begin
 j:=public.endzone_league_overview(null);
 if j->'season'->>'name'<>'Spring League' or (j->'season'->>'completed')::boolean or jsonb_array_length(j->'seasons')<>1 then raise exception 'season %',j->'season';end if;
 -- No account IDs anywhere in the payload.
 if j::text ~ '10000000-0000-4000-8000-00000000000' then raise exception 'account id leaked';end if;
 select x->>'id' into bears from jsonb_array_elements(j->'teams') x where x->>'name'='Bears B';
 select x->>'id' into comets from jsonb_array_elements(j->'teams') x where x->>'name'='Comets C';
 select x->>'id' into dragons from jsonb_array_elements(j->'teams') x where x->>'name'='Dragons D';
 if bears is null or comets is null or dragons is null or jsonb_array_length(j->'teams')<>3 then raise exception 'teams %',j->'teams';end if;
 if bears<>(select recruitment_id::text from public.endzone_franchises where name='Bears B') then raise exception 'team id is not the opaque recruitment id';end if;
 if not (select (x->>'mine')::boolean from jsonb_array_elements(j->'teams') x where x->>'id'=bears) or (select (x->>'mine')::boolean from jsonb_array_elements(j->'teams') x where x->>'id'=comets) then raise exception 'mine flags';end if;
 -- Standings: Bears 1-0 (1000), Dragons 0-0 (0, diff 0), Comets 0-1 (0, diff -7).
 s:=j->'standings';
 if s->0->>'id'<>bears or s->1->>'id'<>dragons or s->2->>'id'<>comets then raise exception 'order %',s;end if;
 if (s->0->>'wins')::int<>1 or (s->0->>'played')::int<>1 or (s->0->>'pointsFor')::int<>21 or (s->0->>'pointsAgainst')::int<>14 or (s->0->>'pctMilli')::int<>1000 then raise exception 'bears row %',s->0;end if;
 if (s->2->>'losses')::int<>1 or (s->2->>'played')::int<>1 or (s->1->>'played')::int<>0 then raise exception 'no-contest counted %',s;end if;
 -- Fixtures in round order with statuses.
 f:=j->'fixtures';
 -- With league-replays installed the no-contest also gets a makeup game as round 4.
 if to_regproc('endzone_private.endzone_schedule_fixture_replay') is not null then
  if jsonb_array_length(f)<>4 or not (f->3->>'replay')::boolean or f->3->>'status'<>'scheduled' or f->3->>'home'<>f->1->>'home' or f->1->>'resolution'<>'replay' then raise exception 'replay %',f;end if;
  f:=f-3;
 end if;
 if jsonb_array_length(f)<>3 or f->0->>'status'<>'final' or (f->0->>'homeScore')::int<>21 or (f->0->>'awayScore')::int<>14 or (f->0->>'forfeit')::boolean then raise exception 'round 1 %',f->0;end if;
 if f->1->>'status'<>'noContest' or f->1->'homeScore'<>'null'::jsonb or (f->1->>'mine')::boolean then raise exception 'round 2 %',f->1;end if;
 if f->2->>'status'<>'scheduled' or not (f->2->>'mine')::boolean or f->2->>'away'<>bears then raise exception 'round 3 %',f->2;end if;
 -- Explicit selection of a visible season works.
 if public.endzone_league_overview('e1000000-0000-4000-8000-000000000001')->'season'->>'name'<>'Spring League' then raise exception 'explicit season';end if;
end$$;
-- Contracted athlete follows the employer's league; standings identical.
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
do $$declare j jsonb;begin
 j:=public.endzone_league_overview(null);
 if j->'season'->>'name'<>'Spring League' or j->'standings'->0->>'id'<>(select recruitment_id::text from public.endzone_franchises where name='Bears B') then raise exception 'athlete view %',j;end if;
 if not (select (x->>'mine')::boolean from jsonb_array_elements(j->'teams') x where x->>'name'='Bears B') then raise exception 'athlete mine flag';end if;
end$$;
-- Unsigned athlete and a coach outside the league see nothing and cannot request the season.
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000006',true);
do $$begin
 if public.endzone_league_overview(null)->'season'<>'null'::jsonb then raise exception 'free agent saw league';end if;
end$$;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000005',true);
do $$begin
 if public.endzone_league_overview(null)->'season'<>'null'::jsonb then raise exception 'outsider saw league';end if;
 begin perform public.endzone_league_overview('e1000000-0000-4000-8000-000000000001');raise exception 'expected denial';exception when others then if sqlerrm<>'SEASON_REQUIRED' then raise;end if;end;
end$$;
reset role;
do $$begin
 if has_function_privilege('anon','public.endzone_league_overview(uuid)','execute') then raise exception 'anon grant';end if;
 if not has_function_privilege('authenticated','public.endzone_league_overview(uuid)','execute') then raise exception 'missing grant';end if;
end$$;
rollback;
