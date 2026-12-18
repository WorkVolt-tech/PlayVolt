-- Disposable integration only: AI retirement, real calendar gates and archived identity.
begin;
insert into auth.users values ('10000000-0000-4000-8000-000000000003');
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',true);
select public.endzone_create_career('coach','Veteran Coach','Veteran Team','#123456','QB',1);
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000003',true);
select public.endzone_create_career('coach','Away Coach','Away Team','#123456','QB',1);
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',true);
do $$begin
 if jsonb_array_length(public.endzone_ai_retirement_overview()->'candidates')<>0 then raise exception 'rookies allowed to retire';end if;
end$$;
reset role;
-- Trusted test fixtures, deterministic identity choices and world-year advance.
insert into endzone_private.endzone_world_years(year_no,starts_at,ends_at) values(23,now()-interval '1 hour',now()+interval '1 day');
update endzone_private.endzone_ai_sponsor_profiles set debut_age=22,identity_id=(select md5('ready-'||n)::uuid from generate_series(1,100) n where endzone_private.endzone_ai_wants_retirement(md5('ready-'||n)::uuid,44,23) limit 1)
 where coach_user='10000000-0000-4000-8000-000000000002' and roster_slot=1;
update endzone_private.endzone_ai_sponsor_profiles set debut_age=22,identity_id=(select md5('stays-'||n)::uuid from generate_series(1,100) n where not endzone_private.endzone_ai_wants_retirement(md5('stays-'||n)::uuid,44,23) limit 1)
 where coach_user='10000000-0000-4000-8000-000000000002' and roster_slot=2;
do $$
declare u uuid:='10000000-0000-4000-8000-000000000002';v uuid:='10000000-0000-4000-8000-000000000003';m uuid:='e1000000-0000-4000-8000-000000000001';s uuid:='e2000000-0000-4000-8000-000000000001';old_id uuid;stay_id uuid;rev bigint;candidate jsonb;offer jsonb;
 f jsonb:='{"phase":"finished","quarter":4,"seconds":0,"playNumber":80,"score":{"home":21,"away":14}}';
 r public.endzone_roster_players%rowtype;old_health jsonb;after_health jsonb;
begin
 select identity_id into old_id from endzone_private.endzone_ai_sponsor_profiles where coach_user=u and roster_slot=1;
 select identity_id into stay_id from endzone_private.endzone_ai_sponsor_profiles where coach_user=u and roster_slot=2;
 select roster_revision into rev from public.endzone_franchises where user_id=u;
 perform set_config('request.jwt.claim.sub',u::text,true);
 select x into candidate from jsonb_array_elements(endzone_private.endzone_ai_retirement_overview()->'candidates') x where (x->>'slot')::int=1;
 if not (candidate->>'eligible')::boolean or (candidate->>'age')::int<>44 then raise exception 'AI choice fixture %',candidate;end if;
 begin perform endzone_private.endzone_replace_retired_ai(2,stay_id,rev,gen_random_uuid());raise exception 'expected voluntary AI denial';exception when others then if sqlerrm<>'CONTINUES_PLAYING' then raise;end if;end;
 -- Real sponsorship acceptance and active term protection.
 select x into offer from jsonb_array_elements(endzone_private.endzone_ai_sponsor_snapshot(1)->'offers') x where x->>'brand'='ironfield';
 perform endzone_private.endzone_accept_ai_sponsor_identity(1,old_id,gen_random_uuid(),'ironfield',(offer->>'cashCents')::bigint,offer->>'giftId');
 begin perform endzone_private.endzone_replace_retired_ai(1,old_id,rev,gen_random_uuid());raise exception 'expected sponsor denial';exception when others then if sqlerrm<>'ACTIVE_SPONSOR' then raise;end if;end;
 update endzone_private.endzone_ai_sponsor_contracts set starts_at=now()-interval '31 days',ends_at=now()-interval '1 day' where identity_id=old_id;
 -- Preserve a personal asset and nonzero credit balance across replacement.
 insert into endzone_private.endzone_ai_personal_assets(identity_id,asset_kind,asset_id,paid_money_cents,paid_credits) values(old_id,'vehicle','motori-city',800000,0);
 update endzone_private.endzone_ai_sponsor_profiles set credits=250 where identity_id=old_id;
 perform endzone_private.endzone_create_league_season(s,'Retirement test',jsonb_build_array(jsonb_build_object('matchId',m,'round',1,'notBefore',now(),'homeUser',u,'awayUser',v)));
 begin perform endzone_private.endzone_replace_retired_ai(1,old_id,rev,gen_random_uuid());raise exception 'expected active season denial';exception when others then if sqlerrm<>'SEASON_IN_PROGRESS' then raise;end if;end;
 perform endzone_private.endzone_capture_match_rosters(m,u,v);
 begin perform endzone_private.endzone_replace_retired_ai(1,old_id,rev,gen_random_uuid());raise exception 'expected locked roster';exception when others then if sqlerrm<>'ROSTER_LOCKED' then raise;end if;end;
 perform endzone_private.settle_career_franchises(m,u,v,f);
 insert into endzone_private.endzone_registered_match_receipts(match_id,final_match,player_results) values(m,f,'[]');
 select * into r from public.endzone_roster_players where user_id=u and slot=1;
 old_health:=r.health;after_health:=jsonb_set(jsonb_set(old_health,'{fatigue}','42'),'{lastExposure}','1');
 perform endzone_private.commit_health(u,'ai',1,r.health_revision,m,'exposure',after_health);
 insert into endzone_private.endzone_match_player_receipts(match_id,player_id,team,player_kind,user_id,slot,plays,xp_awarded,previous_revision,revision,health_before,health_after)
 values(m,m::text||':home:1','home','ai',u,1,12,0,r.health_revision,r.health_revision+1,old_health,after_health);
 perform endzone_private.endzone_close_match_rosters(m,false);
 begin perform endzone_private.endzone_replace_retired_ai(1,old_id,rev,gen_random_uuid());raise exception 'expected unpaid season denial';exception when others then if sqlerrm<>'SEASON_IN_PROGRESS' then raise;end if;end;
 perform endzone_private.endzone_rollover_league_season(s);
end$$;
-- Authenticated owner uses only public RPCs for the actual replacement.
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',true);
do $$
declare c jsonb;r jsonb;t jsonb;a jsonb;id uuid;new_id uuid;rev bigint;req uuid:='e3000000-0000-4000-8000-000000000001';
begin
 select x into c from jsonb_array_elements(public.endzone_ai_retirement_overview()->'candidates') x where (x->>'slot')::int=1;
 id:=(c->>'identityId')::uuid;rev:=(public.endzone_ai_retirement_overview()->>'revision')::bigint;
 begin perform public.endzone_replace_retired_ai(1,id,rev+1,gen_random_uuid());raise exception 'expected stale roster denial';exception when others then if sqlerrm<>'STALE_ROSTER' then raise;end if;end;
 r:=public.endzone_replace_retired_ai(1,id,rev,req);
 new_id:=(r->'replacement'->>'identityId')::uuid;
 if new_id=id or r->'legacy'->>'name'=r->'replacement'->>'name' or r->'replacement'->>'position'<>c->>'position' or (r->'replacement'->>'age')::int not between 19 and 23 or (r->'legacy'->>'gamesPlayed')::int<>1 or (r->'legacy'->>'verifiedGames')::int<>1 or (r->'legacy'->>'totalPlays')::int<>12 or (r->'legacy'->>'careerSalaryCents')::bigint<=0 or (r->'legacy'->>'assetsCount')::int<>1 or (r->'legacy'->>'credits')::int<>250 then raise exception 'retirement result %',r;end if;
 if r is distinct from public.endzone_replace_retired_ai(1,id,rev,req) then raise exception 'replay mismatch';end if;
 begin perform public.endzone_replace_retired_ai(2,id,rev,req);raise exception 'expected request conflict';exception when others then if sqlerrm<>'REQUEST_CONFLICT' then raise;end if;end;
 t:=public.endzone_ai_retired_legacy(id);
 if jsonb_array_length(t->'history'->'assets')<>1 or jsonb_array_length(t->'history'->'matches')<>1 or jsonb_array_length(t->'history'->'salary')<>1 or jsonb_array_length(t->'history'->'sportSponsors')<>1 then raise exception 'history lost %',t;end if;
 a:=public.endzone_ai_sponsor_snapshot(1);
 if (a->>'identityId')::uuid<>new_id or (a->>'walletCents')::int<>0 or (a->>'credits')::int<>0 or (a->>'matches')::int<>0 or jsonb_array_length(a->'assets')<>0 or jsonb_array_length(a->'contracts')<>0 or jsonb_array_length(a->'salaryHistory')<>0 then raise exception 'fresh AI inherited veteran assets';end if;
 if (public.endzone_career_age_snapshot(1,true)->>'age')::int not between 19 and 23 then raise exception 'rookie age not persisted';end if;
 begin perform public.endzone_accept_ai_sponsor_identity(1,id,gen_random_uuid(),'ironfield',50000,null);raise exception 'expected stale sponsor identity';exception when others then if sqlerrm<>'STALE_AI_IDENTITY' then raise;end if;end;
 begin perform public.endzone_accept_ai_sponsor(1,gen_random_uuid(),'ironfield',50000,null);raise exception 'expected identity required';exception when others then if sqlerrm<>'AI_IDENTITY_REQUIRED' then raise;end if;end;
 if jsonb_array_length(public.endzone_roster_snapshot()->'players')<>32 then raise exception 'roster size changed';end if;
end$$;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000003',true);
do $$begin
 if jsonb_array_length(public.endzone_ai_retirement_overview()->'retired')<>0 then raise exception 'foreign archive leaked';end if;
end$$;
reset role;
do $$declare r public.endzone_roster_players%rowtype;a endzone_private.endzone_ai_retirement_archive%rowtype;m jsonb;begin
 select * into a from endzone_private.endzone_ai_retirement_archive;
 select * into r from public.endzone_roster_players where user_id=a.coach_user and slot=a.roster_slot;
 if r.health->>'fatigue'<>'0' or r.health->>'injuryHistory'<>'0' or r.health_revision<>2 then raise exception 'rookie health not reset or revision reused';end if;
 if not exists(select 1 from endzone_private.endzone_health_events where user_id=a.coach_user and slot=a.roster_slot and event_kind='identity_reset' and revision=2) then raise exception 'health reset receipt missing';end if;
 if (select count(*) from endzone_private.endzone_ai_retirement_archive)<>1 or exists(select 1 from endzone_private.endzone_ai_personal_assets where identity_id=a.identity_id) then raise exception 'archive conservation';end if;
 if has_table_privilege('authenticated','endzone_private.endzone_ai_retirement_archive','select') or has_function_privilege('anon','public.endzone_replace_retired_ai(int,uuid,bigint,uuid)','execute') or has_function_privilege('authenticated','endzone_private.endzone_accept_ai_sponsor_core(int,uuid,text,bigint,text)','execute') then raise exception 'unsafe grants';end if;
 perform set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000003',true);
 begin perform endzone_private.endzone_ai_retired_legacy(a.identity_id);raise exception 'expected legacy access denial';exception when others then if sqlerrm<>'LEGACY_REQUIRED' then raise;end if;end;
 m:=endzone_private.endzone_capture_match_rosters(gen_random_uuid(),a.coach_user,'10000000-0000-4000-8000-000000000003');
 if m->'home'->0->>'aiName'<>r.name or (m->'home'->0->>'age')::int not between 19 and 23 or m->'home'->0->'health'->>'fatigue'<>'0' then raise exception 'rookie not captured';end if;
end$$;
rollback;
