-- Verify one biological year across independent league rollovers and free agents.
begin;
insert into auth.users values ('10000000-0000-4000-8000-000000000003'),('10000000-0000-4000-8000-000000000004'),('10000000-0000-4000-8000-000000000005');
select endzone_private.endzone_open_world_year(1,now()-interval '1 day',now()+interval '1 day');
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
select public.endzone_create_career('athlete','Free Agent','','#123456','QB',1);
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',true);
select public.endzone_create_career('coach','Coach B','Team B','#123456','QB',1);
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000003',true);
select public.endzone_create_career('coach','Coach C','Team C','#123456','QB',1);
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000004',true);
select public.endzone_create_career('coach','Coach D','Team D','#123456','QB',1);
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000005',true);
select public.endzone_create_career('coach','Coach E','Team E','#123456','QB',1);
reset role;
do $$
declare u uuid:='10000000-0000-4000-8000-000000000002';v uuid:='10000000-0000-4000-8000-000000000003';w uuid:='10000000-0000-4000-8000-000000000004';z uuid:='10000000-0000-4000-8000-000000000005';
 a uuid:='10000000-0000-4000-8000-000000000001';s1 uuid:=gen_random_uuid();s2 uuid:=gen_random_uuid();m1 uuid:=gen_random_uuid();m2 uuid:=gen_random_uuid();
 i uuid;start_age int;locked jsonb;f jsonb:='{"phase":"finished","quarter":4,"seconds":0,"playNumber":80,"score":{"home":21,"away":14}}';
begin
 if endzone_private.endzone_current_world_year()<>1 then raise exception 'year start';end if;
 if (select count(*) from endzone_private.endzone_ai_sponsor_profiles where coach_user=u)<>(select count(*) from public.endzone_roster_players where user_id=u) then raise exception 'missing rookie identities';end if;
 select identity_id,debut_age into i,start_age from endzone_private.endzone_ai_sponsor_profiles where coach_user=u and roster_slot=1;
 if start_age not between 19 and 23 then raise exception 'invalid rookie age';end if;
 perform endzone_private.endzone_create_league_season(s1,'League A',jsonb_build_array(jsonb_build_object('matchId',m1,'round',1,'notBefore',now(),'homeUser',u,'awayUser',v)));
 perform endzone_private.endzone_create_league_season(s2,'League B',jsonb_build_array(jsonb_build_object('matchId',m2,'round',1,'notBefore',now(),'homeUser',w,'awayUser',z)));
 if (select count(*) from endzone_private.endzone_league_seasons where world_year=1 and season_id in(s1,s2))<>2 then raise exception 'year binding';end if;
 begin perform endzone_private.endzone_close_world_year(1);raise exception 'early year close';exception when others then if sqlerrm<>'WORLD_YEAR_IN_PROGRESS' then raise;end if;end;
 locked:=endzone_private.endzone_capture_match_rosters(m1,u,v);
 if (locked->'home'->0->>'age')::int is distinct from start_age then raise exception 'AI match age not captured';end if;
 if exists(select 1 from jsonb_array_elements((locked->'home')||(locked->'away')) x where (x->>'age')::int is null or (x->>'age')::int not between 19 and 23) then raise exception 'missing AI match age';end if;
 perform endzone_private.settle_career_franchises(m1,u,v,f);
 insert into endzone_private.endzone_registered_match_receipts(match_id,final_match,player_results) values(m1,f,'[]');
 perform endzone_private.endzone_close_match_rosters(m1,false);
 perform endzone_private.endzone_rollover_league_season(s1);
 if endzone_private.endzone_current_world_year()<>1 then raise exception 'league prematurely advanced biological year';end if;
 begin perform endzone_private.endzone_create_league_season(gen_random_uuid(),'Second paid league',jsonb_build_array(jsonb_build_object('matchId',gen_random_uuid(),'round',1,'notBefore',now(),'homeUser',u,'awayUser',v)));raise exception 'second annual season allowed';exception when others then if sqlerrm<>'TEAM_WORLD_YEAR_ALREADY_USED' then raise;end if;end;
 -- Disposable fixture simulates the real calendar deadline passing.
 update endzone_private.endzone_world_years set ends_at=clock_timestamp()-interval '1 millisecond' where year_no=1;
 begin perform endzone_private.endzone_close_world_year(1);raise exception 'year closed before other league';exception when others then if sqlerrm<>'WORLD_YEAR_ROLLOVERS_REQUIRED' then raise;end if;end;
 perform endzone_private.endzone_capture_match_rosters(m2,w,z);
 perform endzone_private.settle_career_franchises(m2,w,z,f);
 insert into endzone_private.endzone_registered_match_receipts(match_id,final_match,player_results) values(m2,f,'[]');
 perform endzone_private.endzone_close_match_rosters(m2,false);
 perform endzone_private.endzone_rollover_league_season(s2);
 if endzone_private.endzone_close_world_year(1)<>2 or endzone_private.endzone_close_world_year(1)<>2 then raise exception 'world year replay';end if;
 if (select debut_age+endzone_private.endzone_current_world_year()-debut_world_year from public.endzone_athletes where user_id=a and slot=1)<>23 then raise exception 'free agent did not age';end if;
 if (select debut_age+endzone_private.endzone_current_world_year()-debut_world_year from endzone_private.endzone_ai_sponsor_profiles where identity_id=i)<>start_age+1 then raise exception 'AI did not age';end if;
 if (select (snapshot->'home'->0->>'age')::int from endzone_private.endzone_match_rosters where match_id=m1) is distinct from start_age then raise exception 'captured age changed after rollover';end if;
 if (endzone_private.endzone_capture_roster_team(gen_random_uuid(),u,'home')->0->>'age')::int is distinct from start_age+1 then raise exception 'new capture did not age';end if;
 -- Replacement receives a new age/identity without inheriting prior athlete years.
 update public.endzone_roster_players set name='New Rookie' where user_id=u and slot=1;
 if not exists(select 1 from endzone_private.endzone_ai_sponsor_profiles where coach_user=u and roster_slot=1 and identity_id<>i and debut_world_year=2 and debut_age between 19 and 23) then raise exception 'replacement age inherited';end if;
 if has_function_privilege('authenticated','endzone_private.endzone_open_world_year(int,timestamptz,timestamptz)','execute') or has_function_privilege('authenticated','endzone_private.endzone_close_world_year(int)','execute') or has_function_privilege('anon','public.endzone_career_age_snapshot(int,boolean)','execute') then raise exception 'unsafe world year grant';end if;
end$$;
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
select public.endzone_create_career('athlete','New Athlete','','#123456','WR',2);
do $$begin
 if (public.endzone_career_age_snapshot(1,false)->>'age')::int<>23 or (public.endzone_career_age_snapshot(2,false)->>'age')::int<>22 then raise exception 'new debut world year';end if;
 begin perform public.endzone_career_age_snapshot(1,true);raise exception 'expected AI owner denial';exception when others then if sqlerrm<>'AI_REQUIRED' then raise;end if;end;
end$$;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',true);
do $$begin
 if (public.endzone_career_age_snapshot(1,true)->>'age')::int not between 19 and 23 then raise exception 'AI rookie projection';end if;
 begin perform public.endzone_career_age_snapshot(1,false);raise exception 'expected athlete owner denial';exception when others then if sqlerrm<>'ATHLETE_REQUIRED' then raise;end if;end;
end$$;
reset role;
rollback;
