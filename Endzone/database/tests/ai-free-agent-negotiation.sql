-- Negotiate an archived player, verify discounted payroll, then re-sign at posted price. Disposable only.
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

reset role;
do $$
declare v uuid:='10000000-0000-4000-8000-000000000003';id uuid:=current_setting('endzone.test_original')::uuid;q jsonb;dep uuid;rev bigint;salary bigint;old_cash bigint;old_cap bigint;
begin
 perform set_config('request.jwt.claim.sub',v::text,true);
 select endzone_private.endzone_ai_free_agent_quote(r) into q from endzone_private.endzone_ai_departure_archive r where identity_id=id and signed_at is null;
 dep:=(q->>'departureId')::uuid;salary:=(q->>'askingCents')::bigint;
 select roster_revision,balance_cents,salary_cap_cents into rev,old_cash,old_cap from public.endzone_franchises where user_id=v;
 update public.endzone_franchises set salary_cap_cents=1 where user_id=v;
 begin perform public.endzone_offer_ai_free_agent(dep,1,rev,salary,salary,gen_random_uuid());raise exception 'cap violation signed';exception when others then if sqlerrm<>'SALARY_CAP' then raise;end if;end;
 update public.endzone_franchises set salary_cap_cents=old_cap,balance_cents=0 where user_id=v;
 begin perform public.endzone_offer_ai_free_agent(dep,1,rev,salary,salary,gen_random_uuid());raise exception 'cash violation signed';exception when others then if sqlerrm<>'INSUFFICIENT_RESERVED_CASH' then raise;end if;end;
 update public.endzone_franchises set balance_cents=old_cash where user_id=v;
 if exists(select 1 from endzone_private.endzone_ai_free_agent_offers) or exists(select 1 from endzone_private.endzone_ai_free_agent_signings) or (select signed_at from endzone_private.endzone_ai_departure_archive where departure_id=dep) is not null or (select roster_revision from public.endzone_franchises where user_id=v)<>rev then raise exception 'failed budget check mutated market';end if;
end$$;
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000003',true);
do $$
declare q jsonb;j jsonb;k jsonb;id uuid:=current_setting('endzone.test_original')::uuid;dep uuid;rev bigint;ask bigint;salary bigint;low bigint;req uuid:='f1000000-0000-4000-8000-000000000001';counter_req uuid:=gen_random_uuid();i int;
begin
 select x into q from jsonb_array_elements(public.endzone_ai_free_agent_market(null,'QB')) x where (x->>'identityId')::uuid=id;
 if q is null or q ? 'walletCents' or q ? 'history' or q ? 'credits' or q->>'position'<>'QB' or (q->>'verifiedGames')::int is distinct from 1 or (q->>'totalPlays')::int is distinct from 12 or (q->>'marketCents')::bigint is null then raise exception 'wrong scouting projection %',q;end if;
 dep:=(q->>'departureId')::uuid;ask:=(q->>'askingCents')::bigint;rev:=(public.endzone_roster_snapshot()->>'revision')::bigint;
 low:=greatest(1000000,(ask/200)*100);salary:=(ask*95/100/100)*100;
 if salary>=ask then raise exception 'test salary not discounted';end if;
 begin perform public.endzone_ai_departure_history(dep);raise exception 'foreign archive leaked';exception when others then if sqlerrm<>'LEGACY_REQUIRED' then raise;end if;end;
 begin perform public.endzone_offer_ai_free_agent(dep,3,rev,ask,low,gen_random_uuid());raise exception 'wrong position offered';exception when others then if sqlerrm<>'AI_SLOT_REQUIRED' then raise;end if;end;
 begin perform public.endzone_offer_ai_free_agent(dep,1,rev,ask+100,low,gen_random_uuid());raise exception 'stale quote offered';exception when others then if sqlerrm<>'STALE_QUOTE' then raise;end if;end;
 begin perform public.endzone_offer_ai_free_agent(dep,1,rev,ask,1,gen_random_uuid());raise exception 'invalid offer';exception when others then if sqlerrm<>'INVALID_OFFER' then raise;end if;end;
 k:=public.endzone_offer_ai_free_agent(dep,1,rev,ask,low,counter_req);
 if k->>'outcome'<>'countered' or (k->>'counterCents')::bigint<>ask or k is distinct from public.endzone_offer_ai_free_agent(dep,1,rev,ask,low,counter_req) then raise exception 'counter or replay %',k;end if;
 if (public.endzone_roster_snapshot()->>'revision')::bigint<>rev or not exists(select 1 from jsonb_array_elements(public.endzone_ai_free_agent_market(null,'QB')) x where (x->>'departureId')::uuid=dep) then raise exception 'counter mutated roster or market';end if;
 begin perform public.endzone_offer_ai_free_agent(dep,1,rev,ask,low+100,counter_req);raise exception 'counter reused';exception when others then if sqlerrm<>'REQUEST_CONFLICT' then raise;end if;end;
 begin perform public.endzone_sign_ai_free_agent(dep,1,rev,ask,counter_req);raise exception 'counter reused by direct sign';exception when others then if sqlerrm<>'REQUEST_CONFLICT' then raise;end if;end;
 if jsonb_array_length(public.endzone_ai_free_agent_offer_history(dep))<>1 then raise exception 'history replay duplicated';end if;
 perform set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',true);
 if public.endzone_ai_free_agent_offer_history(dep)<>'[]'::jsonb then raise exception 'other coach offers leaked';end if;
 perform set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000003',true);
 begin
  for i in 1..7 loop perform public.endzone_offer_ai_free_agent(dep,1,rev,ask,low,gen_random_uuid());end loop;
  begin perform public.endzone_offer_ai_free_agent(dep,1,rev,ask,low,gen_random_uuid());raise exception 'offer limit exceeded';exception when others then if sqlerrm<>'OFFER_LIMIT' then raise;end if;end;
  raise exception 'ROLLBACK_LIMIT_TEST';
 exception when others then if sqlerrm<>'ROLLBACK_LIMIT_TEST' then raise;end if;end;
 j:=public.endzone_offer_ai_free_agent(dep,1,rev,ask,salary,req);
 if j->>'outcome'<>'accepted' or (j->>'salaryCents')::bigint<>salary or j is distinct from public.endzone_offer_ai_free_agent(dep,1,rev,ask,salary,req) or (j->>'identityId')::uuid<>id then raise exception 'discounted signing replay or identity %',j;end if;
 if jsonb_array_length(public.endzone_ai_free_agent_offer_history(dep))<>2 then raise exception 'negotiation history count';end if;
 begin perform public.endzone_offer_ai_free_agent(dep,1,rev,ask,salary+100,req);raise exception 'request reused';exception when others then if sqlerrm<>'REQUEST_CONFLICT' then raise;end if;end;
 if exists(select 1 from jsonb_array_elements(public.endzone_ai_free_agent_market(null,'QB')) x where (x->>'identityId')::uuid=id) then raise exception 'signed AI still listed';end if;
 begin perform public.endzone_offer_ai_free_agent(dep,2,rev+1,ask,salary,gen_random_uuid());raise exception 'duplicate identity signed';exception when others then if sqlerrm<>'AI_UNAVAILABLE' then raise;end if;end;
 perform set_config('endzone.test_first_departure',dep::text,true);
 perform set_config('endzone.test_first_salary',salary::text,true);
end$$;
reset role;
do $$
declare u uuid:='10000000-0000-4000-8000-000000000002';v uuid:='10000000-0000-4000-8000-000000000003';id uuid:=current_setting('endzone.test_original')::uuid;dep uuid:=current_setting('endzone.test_first_departure')::uuid;
 a endzone_private.endzone_ai_sponsor_profiles%rowtype;r endzone_private.endzone_ai_departure_archive%rowtype;
begin
 select * into r from endzone_private.endzone_ai_departure_archive where departure_id=dep;
 select * into a from endzone_private.endzone_ai_sponsor_profiles where coach_user=v and roster_slot=1;
 if r.signed_at is null or a.identity_id<>id or a.wallet_cents<>(r.legacy->>'walletCents')::bigint or a.credits<>(r.legacy->>'credits')::bigint or a.matches<>(r.legacy->>'gamesPlayed')::int or a.debut_age<>(r.legacy->>'debutAge')::int or a.debut_world_year<>(r.legacy->>'debutYear')::int then raise exception 'profile restoration';end if;
 if (select health from public.endzone_roster_players where user_id=v and slot=1)<>r.legacy->'health' or (select count(*) from endzone_private.endzone_ai_personal_assets where identity_id=id)<>1 or (select count(*) from endzone_private.endzone_ai_spending_reviews where identity_id=id)<>1 then raise exception 'personal records not restored';end if;
 if not endzone_private.endzone_ai_renewal_active(v,1) then raise exception 'free-agent salary unprotected';end if;
 begin update public.endzone_roster_players set name='Premature Exit' where user_id=v and slot=1;raise exception 'protected signing removed';exception when others then if sqlerrm<>'AI_RENEWAL_ACTIVE' then raise;end if;end;
 if (select count(*) from endzone_private.endzone_ai_departure_archive where identity_id=id)<>1 then raise exception 'failed departure committed';end if;
 if has_table_privilege('authenticated','endzone_private.endzone_ai_free_agent_offers','select') or has_function_privilege('anon','public.endzone_offer_ai_free_agent(uuid,int,bigint,bigint,bigint,uuid)','execute') or has_function_privilege('authenticated','endzone_private.endzone_sign_ai_free_agent_core(uuid,int,bigint,bigint,uuid,bigint)','execute') or has_table_privilege('authenticated','endzone_private.endzone_ai_free_agent_signings','select') or has_function_privilege('anon','public.endzone_sign_ai_free_agent(uuid,int,bigint,bigint,uuid)','execute') or has_function_privilege('authenticated','endzone_private.endzone_ai_free_agent_quote(endzone_private.endzone_ai_departure_archive)','execute') then raise exception 'unsafe market grants';end if;
end$$;
update endzone_private.endzone_world_years set ends_at=now()-interval '1 second',closed_at=now() where year_no=1;
insert into endzone_private.endzone_world_years(year_no,starts_at,ends_at) values(2,now()-interval '0.5 seconds',now()+interval '1 day');
do $$
declare u uuid:='10000000-0000-4000-8000-000000000002';v uuid:='10000000-0000-4000-8000-000000000003';id uuid:=current_setting('endzone.test_original')::uuid;salary bigint:=current_setting('endzone.test_first_salary')::bigint;
 m uuid:=gen_random_uuid();s uuid:=gen_random_uuid();f jsonb:='{"phase":"finished","quarter":4,"seconds":0,"playNumber":80,"score":{"home":14,"away":21}}';r public.endzone_roster_players%rowtype;h jsonb;d endzone_private.endzone_ai_departure_archive%rowtype;wallet bigint;
begin
 select wallet_cents into wallet from endzone_private.endzone_ai_sponsor_profiles where identity_id=id;
 perform endzone_private.endzone_create_league_season(s,'Free agent next season',jsonb_build_array(jsonb_build_object('matchId',m,'round',1,'notBefore',now(),'homeUser',u,'awayUser',v)));
 perform endzone_private.endzone_capture_match_rosters(m,u,v);
 perform endzone_private.settle_career_franchises(m,u,v,f);
 insert into endzone_private.endzone_registered_match_receipts(match_id,final_match,player_results) values(m,f,'[]');
 select * into r from public.endzone_roster_players where user_id=v and slot=1;
 h:=jsonb_set(jsonb_set(r.health,'{fatigue}','20'),'{lastExposure}','2');
 perform endzone_private.commit_health(v,'ai',1,r.health_revision,m,'exposure',h);
 insert into endzone_private.endzone_match_player_receipts(match_id,player_id,team,player_kind,user_id,slot,plays,xp_awarded,previous_revision,revision,health_before,health_after) values(m,m::text||':away:1','away','ai',v,1,15,0,r.health_revision,r.health_revision+1,r.health,h);
 perform endzone_private.endzone_close_match_rosters(m,false);
 perform endzone_private.endzone_rollover_league_season(s);
 if endzone_private.endzone_ai_renewal_active(v,1) or (select amount_cents from endzone_private.endzone_ai_salary_payments where identity_id=id and season_id=s)<>salary or (select wallet_cents from endzone_private.endzone_ai_sponsor_profiles where identity_id=id)<>wallet+salary then raise exception 'market salary not paid exactly';end if;
 update public.endzone_roster_players set name='New Roster Identity' where user_id=v and slot=1;
 select * into d from endzone_private.endzone_ai_departure_archive where identity_id=id and signed_at is null;
 if not found or (d.legacy->>'verifiedGames')::int<>2 or (d.legacy->>'totalPlays')::int<>27 or (d.legacy->>'gamesPlayed')::int<>2 or (d.legacy->>'careerSalaryCents')::bigint<>(select sum(amount_cents) from endzone_private.endzone_ai_salary_payments where identity_id=id) or (select count(*) from endzone_private.endzone_ai_departure_archive where identity_id=id)<>2 then raise exception 'repeat departure lost history %',d;end if;
 perform set_config('endzone.test_second_departure',d.departure_id::text,true);
end$$;
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',true);
do $$
declare dep uuid:=current_setting('endzone.test_second_departure')::uuid;id uuid:=current_setting('endzone.test_original')::uuid;q jsonb;rev bigint;j jsonb;
begin
 select x into q from jsonb_array_elements(public.endzone_ai_free_agent_market(null,'QB')) x where (x->>'departureId')::uuid=dep;
 if q is null or (q->>'age')::int not between 20 and 24 or (q->>'gamesPlayed')::int<>2 then raise exception 'second listing %',q;end if;
 rev:=(public.endzone_roster_snapshot()->>'revision')::bigint;
 j:=public.endzone_sign_ai_free_agent(dep,2,rev,(q->>'askingCents')::bigint,'f1000000-0000-4000-8000-000000000002');
 if (j->>'identityId')::uuid<>id then raise exception 'second signing changed identity';end if;
 if (public.endzone_ai_departure_history(current_setting('endzone.test_first_departure')::uuid)->'legacy'->>'signedAt') is null then raise exception 'first stint lost';end if;
end$$;
reset role;
do $$
declare id uuid:=current_setting('endzone.test_original')::uuid;u uuid:='10000000-0000-4000-8000-000000000002';d endzone_private.endzone_ai_departure_archive%rowtype;
begin
 select * into d from endzone_private.endzone_ai_departure_archive where departure_id=current_setting('endzone.test_second_departure')::uuid;
 if d.signed_at is null or (select count(*) from endzone_private.endzone_ai_sponsor_profiles where identity_id=id)<>1 or not exists(select 1 from endzone_private.endzone_ai_sponsor_profiles where identity_id=id and coach_user=u and roster_slot=2 and matches=2 and wallet_cents=(d.legacy->>'walletCents')::bigint and credits=(d.legacy->>'credits')::bigint) or (select count(*) from endzone_private.endzone_ai_personal_assets where identity_id=id)<>1 then raise exception 'second restoration failed';end if;
end$$;
rollback;
