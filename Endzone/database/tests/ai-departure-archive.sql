-- Real signing and trade after verified AI payroll and appearance. Disposable only.
begin;
insert into auth.users values ('10000000-0000-4000-8000-000000000003');
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',true);
select public.endzone_create_career('coach','Archive Coach','Archive Team','#123456','QB',1);
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000003',true);
select public.endzone_create_career('coach','Trade Coach','Trade Team','#123456','QB',1);
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
select public.endzone_create_career('athlete','Incoming Athlete','','#123456','QB',1);
reset role;
insert into endzone_private.endzone_world_years(year_no,starts_at,ends_at) values(1,now()-interval '1 hour',now()+interval '1 day');
do $$
declare u uuid:='10000000-0000-4000-8000-000000000002';v uuid:='10000000-0000-4000-8000-000000000003';m uuid:=gen_random_uuid();s uuid:=gen_random_uuid();id uuid;team uuid;f jsonb:='{"phase":"finished","quarter":4,"seconds":0,"playNumber":80,"score":{"home":21,"away":14}}';r public.endzone_roster_players%rowtype;
begin
 perform set_config('request.jwt.claim.sub',u::text,true);
 select identity_id into id from endzone_private.endzone_ai_sponsor_profiles where coach_user=u and roster_slot=1;
 perform set_config('endzone.test_original',id::text,true);
 select identity_id into id from endzone_private.endzone_ai_sponsor_profiles where coach_user=v and roster_slot=1;
 perform set_config('endzone.test_trade',id::text,true);
 perform endzone_private.endzone_create_league_season(s,'Archive season',jsonb_build_array(jsonb_build_object('matchId',m,'round',1,'notBefore',now(),'homeUser',u,'awayUser',v)));
 perform endzone_private.endzone_capture_match_rosters(m,u,v);
 perform endzone_private.settle_career_franchises(m,u,v,f);
 insert into endzone_private.endzone_registered_match_receipts(match_id,final_match,player_results) values(m,f,'[]');
 foreach team in array array[u,v] loop
  select * into r from public.endzone_roster_players where user_id=team and slot=1;
  select identity_id into id from endzone_private.endzone_ai_sponsor_profiles where coach_user=team and roster_slot=1;
  perform endzone_private.commit_health(team,'ai',1,r.health_revision,m,'exposure',jsonb_set(jsonb_set(r.health,'{fatigue}','10'),'{lastExposure}','1'));
  insert into endzone_private.endzone_match_player_receipts(match_id,player_id,team,player_kind,user_id,slot,plays,xp_awarded,previous_revision,revision,health_before,health_after)
  values(m,m::text||':'||case when team=u then 'home' else 'away' end||':1',case when team=u then 'home' else 'away' end,'ai',team,1,12,0,r.health_revision,r.health_revision+1,r.health,jsonb_set(jsonb_set(r.health,'{fatigue}','10'),'{lastExposure}','1'));
  insert into endzone_private.endzone_ai_personal_assets(identity_id,asset_kind,asset_id,paid_money_cents,paid_credits) values(id,'vehicle','motori-city',800000,0);
  insert into endzone_private.endzone_ai_spending_reviews(identity_id,match_id) values(id,m);
  update endzone_private.endzone_ai_sponsor_profiles set credits=250 where identity_id=id;
 end loop;
 perform endzone_private.endzone_close_match_rosters(m,false);
 perform endzone_private.endzone_rollover_league_season(s);
end$$;
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
select public.endzone_list_free_agent(1,100000000,true);
select public.endzone_apply_team(1,(select (x->>'teamId')::uuid from jsonb_array_elements(public.endzone_recruitment_teams(null)) x where x->>'name'='Archive Team'),'c1000000-0000-4000-8000-000000000001');
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',true);
select public.endzone_propose_contract('c1000000-0000-4000-8000-000000000001','c2000000-0000-4000-8000-000000000001',0,120000000,2,0,'starter');
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
select public.endzone_respond_contract('c1000000-0000-4000-8000-000000000001','c2000000-0000-4000-8000-000000000001','agree');
select public.endzone_sign_contract('c1000000-0000-4000-8000-000000000001','c2000000-0000-4000-8000-000000000001');
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',true);
do $$
declare id uuid:=current_setting('endzone.test_original')::uuid;j jsonb;c uuid:='c2000000-0000-4000-8000-000000000001';t uuid:='c3000000-0000-4000-8000-000000000001';dst uuid;
begin
 j:=public.endzone_ai_departure_history(id);
 if j->'legacy'->>'reason'<>'human_signing' or (j->'legacy'->>'careerSalaryCents')::bigint<=0 or (j->'legacy'->>'verifiedGames')::int<>1 or (j->'legacy'->>'totalPlays')::int<>12 or (j->'legacy'->>'credits')::int<>250 or jsonb_array_length(j->'history'->'assets')<>1 or jsonb_array_length(j->'history'->'spendingReviews')<>1 or jsonb_array_length(j->'history'->'salary')<>1 or jsonb_array_length(j->'history'->'matches')<>1 then raise exception 'signing archive %',j;end if;
 if jsonb_array_length(public.endzone_ai_departure_list(null))<>1 or jsonb_array_length(public.endzone_ai_departure_list(id))<>0 then raise exception 'departure pagination';end if;
 dst:=(public.endzone_trade_teams(null)->0->>'teamId')::uuid;
 perform public.endzone_propose_trade(c,dst,5000000,t);
end$$;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000003',true);
do $$begin
 if jsonb_array_length(public.endzone_ai_departure_list(null))<>0 then raise exception 'foreign list leaked';end if;
 begin perform public.endzone_ai_departure_history(current_setting('endzone.test_original')::uuid);raise exception 'foreign history leaked';exception when others then if sqlerrm<>'LEGACY_REQUIRED' then raise;end if;end;
 begin perform public.endzone_ai_departure_list(current_setting('endzone.test_original')::uuid);raise exception 'foreign cursor leaked';exception when others then if sqlerrm<>'LEGACY_REQUIRED' then raise;end if;end;
end$$;
select public.endzone_respond_trade('c3000000-0000-4000-8000-000000000001','accept');
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
select public.endzone_respond_trade('c3000000-0000-4000-8000-000000000001','accept');
reset role;
do $$
declare u uuid:='10000000-0000-4000-8000-000000000002';v uuid:='10000000-0000-4000-8000-000000000003';t uuid:='c3000000-0000-4000-8000-000000000001';id uuid:=current_setting('endzone.test_trade')::uuid;orig uuid:=current_setting('endzone.test_original')::uuid;restored uuid;reset_id uuid;r public.endzone_roster_players%rowtype;archive endzone_private.endzone_ai_departure_archive%rowtype;cash bigint;destination_salary bigint;
begin
 select salary_cents into destination_salary from public.endzone_roster_players where user_id=v and slot=1;
 if not endzone_private.endzone_execute_trade(t) or endzone_private.endzone_execute_trade(t) then raise exception 'trade replay';end if;
 select * into archive from endzone_private.endzone_ai_departure_archive where identity_id=id;
 if not found or archive.reason<>'human_trade' or (archive.legacy->>'salaryCents')::bigint<>destination_salary or (archive.legacy->>'verifiedGames')::int<>1 or jsonb_array_length(archive.history->'assets')<>1 or jsonb_array_length(archive.history->'salary')<>1 then raise exception 'incorrect trade archive %',archive;end if;
 select identity_id into restored from endzone_private.endzone_ai_sponsor_profiles where coach_user=u and roster_slot=1;
 if restored is null or restored=orig or exists(select 1 from endzone_private.endzone_ai_sponsor_profiles where identity_id in(orig,id)) or exists(select 1 from endzone_private.endzone_ai_personal_assets where identity_id in(orig,id,restored)) or exists(select 1 from endzone_private.endzone_ai_sponsor_profiles where identity_id=restored and (wallet_cents<>0 or credits<>0 or matches<>0)) then raise exception 'old identity inherited';end if;
 select * into r from public.endzone_roster_players where user_id=u and slot=1;
 insert into endzone_private.endzone_ai_personal_assets(identity_id,asset_kind,asset_id,paid_money_cents,paid_credits) values(restored,'property','test-property',100,0);
 update endzone_private.endzone_ai_sponsor_profiles set wallet_cents=12345 where identity_id=restored;
 select balance_cents into cash from public.endzone_franchises where user_id=u;
 update public.endzone_roster_players set name='Fresh Roster Identity',rating=51 where user_id=u and slot=1;
 select * into archive from endzone_private.endzone_ai_departure_archive where identity_id=restored;
 if not found or archive.reason<>'roster_reset' or archive.legacy->>'name'<>r.name or (archive.legacy->>'rating')::int<>r.rating or (archive.legacy->>'walletCents')::bigint<>12345 or jsonb_array_length(archive.history->'assets')<>1 or jsonb_array_length(archive.history->'salary')<>0 or jsonb_array_length(archive.history->'matches')<>0 then raise exception 'reset did not preserve old identity %',archive;end if;
 select identity_id into reset_id from endzone_private.endzone_ai_sponsor_profiles where coach_user=u and roster_slot=1;
 if reset_id is null or reset_id in(restored,orig,id) or exists(select 1 from endzone_private.endzone_ai_sponsor_profiles where identity_id=reset_id and (wallet_cents<>0 or credits<>0 or matches<>0)) or (select balance_cents from public.endzone_franchises where user_id=u)<>cash then raise exception 'reset inheritance or money leak';end if;
 if (select count(*) from endzone_private.endzone_ai_departure_archive)<>3 then raise exception 'unexpected archive count';end if;
 -- The fallback profile-delete trigger also preserves snapshots when invoked
 -- directly by trusted maintenance. A roster delete must use its OLD row.
 select identity_id into reset_id from endzone_private.endzone_ai_sponsor_profiles where coach_user=u and roster_slot=3;
 delete from endzone_private.endzone_ai_sponsor_profiles where identity_id=reset_id;
 if not exists(select 1 from endzone_private.endzone_ai_departure_archive where identity_id=reset_id and reason='profile_removed') then raise exception 'direct profile-delete archive missing';end if;
 select identity_id into reset_id from endzone_private.endzone_ai_sponsor_profiles where coach_user=u and roster_slot=4;
 delete from public.endzone_roster_players where user_id=u and slot=4;
 if not exists(select 1 from endzone_private.endzone_ai_departure_archive where identity_id=reset_id and reason='roster_removed') then raise exception 'roster deletion archive missing';end if;
 if has_table_privilege('authenticated','endzone_private.endzone_ai_departure_archive','select') or has_function_privilege('authenticated','endzone_private.endzone_archive_ai_slot(public.endzone_roster_players,text)','execute') or has_function_privilege('anon','public.endzone_ai_departure_history(uuid)','execute') then raise exception 'unsafe archive grant';end if;
end$$;
rollback;
