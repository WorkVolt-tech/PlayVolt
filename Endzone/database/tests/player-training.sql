-- Step 135: who came to practice, practice XP, player cards, training focus, football totals, activity badges.
begin;
insert into auth.users values ('10000000-0000-4000-8000-0000000000f1'),('10000000-0000-4000-8000-0000000000f2') on conflict do nothing;
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-0000000000f2',true);
select public.endzone_create_career('coach','Coach G','Team G','#654321','QB',1);
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-0000000000f1',true);
select public.endzone_create_career('coach','Coach F','Team F','#123456','QB',1);
do $$declare c jsonb;begin
 c:=public.endzone_player_cards();
 if jsonb_array_length(c)<22 or (c->0->'stats'->>'speed') is distinct from (c->0->'stats'->>'skill') or c->0->>'focus' is not null or (c->0->>'age')::int not between 18 and 45 or c->0->'personality'->>'professionalism' is null or (c->0->>'morale') is null then raise exception 'cards %',c->0;end if;
 if public.endzone_set_training('[{"slot":1,"focus":"skill"},{"slot":2,"focus":"speed"}]')<>2 or public.endzone_player_cards()->0->>'focus'<>'skill' then raise exception 'focus';end if;
 begin perform public.endzone_set_training('[{"slot":1,"focus":"luck"}]');raise exception 'bad';exception when others then if sqlerrm<>'INVALID_TRAINING' then raise;end if;end;
 begin perform public.endzone_set_training('[{"slot":1,"focus":"skill"},{"slot":1,"focus":"speed"}]');raise exception 'twice';exception when others then if sqlerrm<>'INVALID_TRAINING' then raise;end if;end;
 begin perform public.endzone_set_training('[{"slot":1}]');raise exception 'missing';exception when others then if sqlerrm<>'INVALID_TRAINING' then raise;end if;end;
 begin perform public.endzone_set_training('[{"slot":53,"focus":"skill"}]');raise exception 'nobody';exception when others then if sqlerrm<>'PLAYER_REQUIRED' then raise;end if;end;
 if public.endzone_activity()<>'[]'::jsonb and exists(select 1 from jsonb_array_elements(public.endzone_activity()) x where x->>'section' in('zonebowl','computer','practice','league')) then raise exception 'nothing started %',public.endzone_activity();end if;
 begin perform endzone_private.endzone_activity_at('10000000-0000-4000-8000-0000000000f2',now());raise exception 'private';exception when insufficient_privilege then null;end;
end$$;
reset role;
do $$declare u uuid:='10000000-0000-4000-8000-0000000000f1';g uuid:='10000000-0000-4000-8000-0000000000f2';t0 timestamptz:='2027-03-10 12:00+00';p uuid:=gen_random_uuid();o jsonb;x jsonb;r0 int;n int;before jsonb;after jsonb;m uuid:=gen_random_uuid();nm text;s uuid;begin
 -- Focus: +4 in one stat per point, three points, then spread; the other man without focus gains +1 in all.
 select rating into r0 from public.endzone_roster_players where user_id=u and slot=1;
 update public.endzone_roster_players set rating=50 where user_id=u and slot in(1,3);
 update public.endzone_roster_players set stat_offsets=null where user_id=u and slot in(1,3);
 update public.endzone_roster_players set rating=51 where user_id=u and slot in(1,3);
 if (select stat_offsets from public.endzone_roster_players where user_id=u and slot=1)<>'{"speed":-1,"acceleration":-1,"strength":-1,"skill":3}'::jsonb or (select stat_offsets from public.endzone_roster_players where user_id=u and slot=3) is not null then raise exception 'one point';end if;
 update public.endzone_roster_players set rating=56 where user_id=u and slot=1;
 if (select stat_offsets from public.endzone_roster_players where user_id=u and slot=1)<>'{"speed":-3,"acceleration":-3,"strength":-3,"skill":9}'::jsonb then raise exception 'cap';end if;
 update public.endzone_roster_players set rating=55 where user_id=u and slot=1;
 if (select (stat_offsets->>'skill')::int from public.endzone_roster_players where user_id=u and slot=1)<>9 then raise exception 'a lost point changes nothing';end if;
 update public.endzone_roster_players set name='Brand New Man' where user_id=u and slot=2;
 if (select training_focus from public.endzone_roster_players where user_id=u and slot=2) is not null then raise exception 'new man keeps focus';end if;
 -- Practice: nobody named before it starts, names while it runs, the same names after it, XP only for those who came.
 perform endzone_private.endzone_schedule_practice_at(u,p,t0+interval '2 hours','team',t0);
 o:=endzone_private.endzone_practice_overview_at(u,t0+interval '1 hour')->'coach'->0;
 if jsonb_typeof(o->'players')<>'null' or o->'athletes'<>'[]'::jsonb then raise exception 'early';end if;
 x:=endzone_private.endzone_activity_at(u,t0+interval '1 hour');
 if not x @> '[{"section":"practice","state":"live","code":"practice-next"}]' then raise exception 'next %',x;end if;
 if not endzone_private.endzone_activity_at(u,t0+interval '3 hours') @> '[{"section":"practice","code":"practice-now"}]' then raise exception 'now';end if;
 before:=endzone_private.endzone_practice_overview_at(u,t0+interval '3 hours')->'coach'->0;
 select sum(xp) into n from public.endzone_roster_players where user_id=u;
 after:=endzone_private.endzone_practice_overview_at(u,t0+interval '4 hours')->'coach'->0;
 if after->>'status'<>'final' or before->'players'<>after->'players' or after->'summary' ? 'players' or (after->'summary'->>'xp')::int<>40 then raise exception 'names %',after;end if;
 if (select count(*) from jsonb_array_elements(after->'players') q where (q->>'came')::boolean)<>(after->'summary'->>'aiAttended')::int or jsonb_array_length(after->'players')<>(after->'summary'->>'aiTotal')::int then raise exception 'count';end if;
 if (select sum(xp) from public.endzone_roster_players where user_id=u)-n<>40*(after->'summary'->>'aiAttended')::int or (after->'summary'->>'aiAttended')::int<1 then raise exception 'xp';end if;
 perform endzone_private.endzone_practice_overview_at(u,t0+interval '5 hours');
 if (select sum(xp) from public.endzone_roster_players where user_id=u)-n<>40*(after->'summary'->>'aiAttended')::int then raise exception 'twice';end if;
 if endzone_private.endzone_activity_at(u,t0+interval '5 hours') @> '[{"section":"practice"}]' then raise exception 'over';end if;
 -- Football totals add up over matches, and an older match without them still counts as a game.
 select name into nm from public.endzone_roster_players where user_id=u and slot=1;
 for i in 1..3 loop
  insert into endzone_private.endzone_cpu_matches(match_id,coach_user,team_id,request_id,status,snapshot,final,results,initialized_at,closed_at)
  values(gen_random_uuid(),u,(select team_id from endzone_private.endzone_cpu_teams limit 1),gen_random_uuid(),'settled',jsonb_build_object('home',jsonb_build_array(jsonb_build_object('id','a','slot',1,'aiName',nm,'contractId',null))),
   case when i=3 then '{}'::jsonb else '{"playerStats":{"a":{"passYards":120,"passTds":1},"zz":{"tackles":3}}}' end,'{"players":[{"id":"a","team":"home","plays":40,"xp":150}]}',clock_timestamp(),clock_timestamp());
 end loop;
 perform set_config('request.jwt.claim.sub',u::text,true);
 if public.endzone_player_games()<>'[{"slot":1,"games":3,"snaps":120,"xp":450,"stats":{"passYards":240,"passTds":2}}]'::jsonb then raise exception 'totals %',public.endzone_player_games();end if;
 -- Activity: a season, a match in progress, a challenge, points; nothing leaks to the other coach.
 s:=(public.endzone_zb_start(gen_random_uuid(),(select (l->>'league')::int from jsonb_array_elements(public.endzone_zb_overview()->'leagues') l where (l->>'open')::boolean limit 1))->>'seasonId')::uuid;
 x:=public.endzone_activity();if not x @> '[{"section":"zonebowl","state":"action","code":"zb-game","n":1}]' then raise exception 'zb %',x;end if;
 update endzone_private.endzone_zb_fixtures set status='settled',home_score=7,away_score=3,settled_at=clock_timestamp() where season_id=s and round_no=1 and u in(home_id,away_id);
 x:=public.endzone_activity();if not x @> '[{"section":"zonebowl","state":"live","code":"zb-round"}]' then raise exception 'zb waiting %',x;end if;
 perform public.endzone_zb_abandon(s);
 insert into endzone_private.endzone_cpu_matches(match_id,coach_user,team_id,request_id,status) values(m,u,(select team_id from endzone_private.endzone_cpu_teams limit 1),gen_random_uuid(),'created');
 update public.endzone_coaches set attribute_points=3,skill_points=2 where user_id=u;
 insert into endzone_private.endzone_match_invitations(invitation_id,home_user,away_user,status,expires_at) values(gen_random_uuid(),g,u,'pending',clock_timestamp()+interval '1 day');
 x:=public.endzone_activity();
 if x @> '[{"section":"zonebowl"}]' or not x @> '[{"section":"computer","code":"cpu-match","n":1},{"section":"coaching","n":5},{"section":"challenges","state":"action","code":"challenge-reply"}]' then raise exception 'activity %',x;end if;
 perform set_config('request.jwt.claim.sub',g::text,true);x:=public.endzone_activity();
 if not x @> '[{"section":"challenges","state":"live","code":"challenge-sent"}]' or x @> '[{"section":"computer"}]' then raise exception 'other coach %',x;end if;
 if has_function_privilege('anon','public.endzone_activity()','execute') or has_function_privilege('anon','public.endzone_set_training(jsonb)','execute') or has_function_privilege('authenticated','endzone_private.endzone_practice_ai(uuid)','execute') then raise exception 'grants';end if;
end$$;
rollback;
