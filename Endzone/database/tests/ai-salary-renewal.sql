-- Disposable integration only. Actual league calendar, two rollovers, and salary receipts.
begin;
insert into auth.users values ('10000000-0000-4000-8000-000000000003');
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',true);
select public.endzone_create_career('coach','Retention Coach','Retention Team','#123456','QB',1);
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000003',true);
select public.endzone_create_career('coach','Away Coach','Away Team','#123456','QB',1);
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',true);
do $$begin
 if public.endzone_ai_renewal_snapshot(1)->>'reason'<>'PAYROLL_REQUIRED' then raise exception 'missing payroll gate';end if;
end$$;
reset role;
-- Test-only ages: two established veterans, deterministic retirement willingness.
insert into endzone_private.endzone_world_years(year_no,starts_at,ends_at) values(16,now()-interval '1 hour',now()+interval '1 day');
update endzone_private.endzone_ai_sponsor_profiles set debut_age=22,identity_id=(select md5('continue-'||n)::uuid from generate_series(1,100) n where not endzone_private.endzone_ai_wants_retirement(md5('continue-'||n)::uuid,38,17) limit 1)
 where coach_user='10000000-0000-4000-8000-000000000002' and roster_slot=1;
update endzone_private.endzone_ai_sponsor_profiles set debut_age=23,identity_id=(select md5('retire-'||n)::uuid from generate_series(1,100) n where endzone_private.endzone_ai_wants_retirement(md5('retire-'||n)::uuid,38,16) limit 1)
 where coach_user='10000000-0000-4000-8000-000000000002' and roster_slot=2;
do $$
declare u uuid:='10000000-0000-4000-8000-000000000002';v uuid:='10000000-0000-4000-8000-000000000003';m uuid:='a1000000-0000-4000-8000-000000000001';s uuid:='a2000000-0000-4000-8000-000000000001';
 f jsonb:='{"phase":"finished","quarter":4,"seconds":0,"playNumber":80,"score":{"home":21,"away":14}}';
begin
 perform set_config('request.jwt.claim.sub',u::text,true);
 perform endzone_private.endzone_create_league_season(s,'First salary season',jsonb_build_array(jsonb_build_object('matchId',m,'round',1,'notBefore',now(),'homeUser',u,'awayUser',v)));
 if endzone_private.endzone_ai_renewal_snapshot(1)->>'reason'<>'SEASON_IN_PROGRESS' then raise exception 'season in progress gate';end if;
 perform endzone_private.endzone_capture_match_rosters(m,u,v);
 if endzone_private.endzone_ai_renewal_snapshot(1)->>'reason'<>'ROSTER_LOCKED' then raise exception 'roster locked gate';end if;
 perform endzone_private.settle_career_franchises(m,u,v,f);
 insert into endzone_private.endzone_registered_match_receipts(match_id,final_match,player_results) values(m,f,'[]');
 perform endzone_private.endzone_close_match_rosters(m,false);
 perform endzone_private.endzone_rollover_league_season(s);
end$$;
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',true);
do $$
declare q jsonb;r jsonb;id uuid;rev bigint;prior uuid;ask bigint;req uuid:='a3000000-0000-4000-8000-000000000001';
begin
 q:=public.endzone_ai_renewal_snapshot(1);
 if not (q->>'eligible')::boolean or (q->>'age')::int<>37 or (q->>'effectiveWorldYear')::int<>17 or q ? 'minimumCents' then raise exception 'salary quote %',q;end if;
 if public.endzone_ai_renewal_snapshot(2)->>'reason'<>'WANTS_RETIREMENT' then raise exception 'veteran retirement consent';end if;
 id:=(q->>'identityId')::uuid;rev:=(q->>'revision')::bigint;prior:=(q->>'priorSeasonId')::uuid;ask:=(q->>'askingCents')::bigint;
 begin perform public.endzone_offer_ai_renewal(1,id,rev+1,prior,ask,gen_random_uuid());raise exception 'expected stale revision';exception when others then if sqlerrm<>'STALE_ROSTER' then raise;end if;end;
 begin perform public.endzone_offer_ai_renewal(1,gen_random_uuid(),rev,prior,ask,gen_random_uuid());raise exception 'expected stale identity';exception when others then if sqlerrm<>'STALE_AI_IDENTITY' then raise;end if;end;
 r:=public.endzone_offer_ai_renewal(1,id,rev,prior,1000000,req);
 if r->>'outcome'<>'countered' or (r->>'counterCents')::bigint<>ask or r is distinct from public.endzone_offer_ai_renewal(1,id,rev,prior,1000000,req) then raise exception 'counter or replay %',r;end if;
 if (public.endzone_ai_renewal_snapshot(1)->>'salaryCents')::bigint<>(q->>'salaryCents')::bigint or (public.endzone_ai_renewal_snapshot(1)->>'revision')::bigint<>rev then raise exception 'counter changed salary';end if;
 begin perform public.endzone_offer_ai_renewal(1,id,rev,prior,ask,req);raise exception 'expected request conflict';exception when others then if sqlerrm<>'REQUEST_CONFLICT' then raise;end if;end;
end$$;
reset role;
do $$
declare u uuid:='10000000-0000-4000-8000-000000000002';q jsonb;r jsonb;id uuid;rev bigint;prior uuid;ask bigint;old_salary bigint;old_cash bigint;old_cap bigint;old_wallet bigint;req uuid:='a3000000-0000-4000-8000-000000000002';
begin
 perform set_config('request.jwt.claim.sub',u::text,true);
 q:=endzone_private.endzone_ai_renewal_snapshot(1);id:=(q->>'identityId')::uuid;rev:=(q->>'revision')::bigint;prior:=(q->>'priorSeasonId')::uuid;ask:=(q->>'askingCents')::bigint;old_salary:=(q->>'salaryCents')::bigint;
 select balance_cents,salary_cap_cents into old_cash,old_cap from public.endzone_franchises where user_id=u;
 select wallet_cents into old_wallet from endzone_private.endzone_ai_sponsor_profiles where identity_id=id;
 update public.endzone_franchises set balance_cents=0 where user_id=u;
 begin perform endzone_private.endzone_offer_ai_renewal(1,id,rev,prior,ask,req);raise exception 'expected cash gate';exception when others then if sqlerrm<>'INSUFFICIENT_RESERVED_CASH' then raise;end if;end;
 update public.endzone_franchises set balance_cents=old_cash,salary_cap_cents=1 where user_id=u;
 begin perform endzone_private.endzone_offer_ai_renewal(1,id,rev,prior,ask,req);raise exception 'expected cap gate';exception when others then if sqlerrm<>'SALARY_CAP' then raise;end if;end;
 update public.endzone_franchises set salary_cap_cents=old_cap where user_id=u;
 r:=endzone_private.endzone_offer_ai_renewal(1,id,rev,prior,ask,req);
 if r->>'outcome'<>'accepted' or r is distinct from endzone_private.endzone_offer_ai_renewal(1,id,rev,prior,ask,req) then raise exception 'signed renewal replay';end if;
 if (select salary_cents from public.endzone_roster_players where user_id=u and slot=1)<>ask or (select balance_cents from public.endzone_franchises where user_id=u)<>old_cash or (select wallet_cents from endzone_private.endzone_ai_sponsor_profiles where identity_id=id)<>old_wallet then raise exception 'renewal paid early or wrong salary';end if;
 if (select amount_cents from endzone_private.endzone_ai_salary_payments where coach_user=u and identity_id=id and season_id=prior)<>old_salary then raise exception 'historical salary overwritten';end if;
 if not endzone_private.endzone_ai_renewal_active(u,1) or endzone_private.endzone_ai_renewal_snapshot(1)->>'reason'<>'RENEWAL_ACTIVE' or endzone_private.endzone_ai_retirement_reason(u,1,id,38,17)<>'RENEWAL_ACTIVE' then raise exception 'signed agreement not protected';end if;
 begin delete from endzone_private.endzone_ai_sponsor_profiles where identity_id=id;raise exception 'expected identity protection';exception when others then if sqlerrm<>'AI_RENEWAL_ACTIVE' then raise;end if;end;
 begin update public.endzone_roster_players set salary_cents=salary_cents+1 where user_id=u and slot=1;raise exception 'expected salary protection';exception when others then if sqlerrm<>'AI_RENEWAL_ACTIVE' then raise;end if;end;
 if (select count(*) from endzone_private.endzone_ai_salary_renewals where coach_user=u)<>2 then raise exception 'failed proposal left receipt';end if;
end$$;
-- The owner's human recruitment cannot displace the protected starting QB.
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
select public.endzone_create_career('athlete','Free Agent','','#123456','QB',1);
select public.endzone_list_free_agent(1,100000000,true);
select public.endzone_apply_team(1,(select (x->>'teamId')::uuid from jsonb_array_elements(public.endzone_recruitment_teams(null)) x where x->>'name'='Retention Team'),'a4000000-0000-4000-8000-000000000001');
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',true);
select public.endzone_propose_contract('a4000000-0000-4000-8000-000000000001','a5000000-0000-4000-8000-000000000001',0,120000000,1,0,'starter');
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
select public.endzone_respond_contract('a4000000-0000-4000-8000-000000000001','a5000000-0000-4000-8000-000000000001','agree');
do $$begin
 begin perform public.endzone_sign_contract('a4000000-0000-4000-8000-000000000001','a5000000-0000-4000-8000-000000000001');raise exception 'protected starter displaced';exception when others then if sqlerrm<>'NO_ROSTER_SLOT' then raise;end if;end;
end$$;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000003',true);
do $$begin
 if jsonb_array_length(public.endzone_ai_renewal_snapshot(1)->'history')<>0 then raise exception 'foreign history leaked';end if;
end$$;
reset role;
-- Test-only calendar transition; no public world-year mutation.
update endzone_private.endzone_world_years set ends_at=now()-interval '1 second',closed_at=now() where year_no=16;
insert into endzone_private.endzone_world_years(year_no,starts_at,ends_at) values(17,now()-interval '0.5 seconds',now()+interval '1 day');
do $$
declare u uuid:='10000000-0000-4000-8000-000000000002';v uuid:='10000000-0000-4000-8000-000000000003';m uuid:='a1000000-0000-4000-8000-000000000002';s uuid:='a2000000-0000-4000-8000-000000000002';
 f jsonb:='{"phase":"finished","quarter":4,"seconds":0,"playNumber":80,"score":{"home":21,"away":14}}';r endzone_private.endzone_ai_salary_renewals%rowtype;wallet bigint;
begin
 select * into r from endzone_private.endzone_ai_salary_renewals where outcome='accepted';
 select wallet_cents into wallet from endzone_private.endzone_ai_sponsor_profiles where identity_id=r.identity_id;
 if not endzone_private.endzone_ai_renewal_active(u,1) then raise exception 'world year prematurely ended agreement';end if;
 perform endzone_private.endzone_create_league_season(s,'Second salary season',jsonb_build_array(jsonb_build_object('matchId',m,'round',1,'notBefore',now(),'homeUser',u,'awayUser',v)));
 perform endzone_private.endzone_capture_match_rosters(m,u,v);
 perform endzone_private.settle_career_franchises(m,u,v,f);
 insert into endzone_private.endzone_registered_match_receipts(match_id,final_match,player_results) values(m,f,'[]');
 perform endzone_private.endzone_close_match_rosters(m,false);
 perform endzone_private.endzone_rollover_league_season(s);
 if endzone_private.endzone_ai_renewal_active(u,1) or (select amount_cents from endzone_private.endzone_ai_salary_payments where coach_user=u and identity_id=r.identity_id and season_id=s)<>r.offered_cents or (select wallet_cents from endzone_private.endzone_ai_sponsor_profiles where identity_id=r.identity_id)<>wallet+r.offered_cents then raise exception 'agreed salary settlement';end if;
 perform endzone_private.endzone_rollover_league_season(s);
 if (select count(*) from endzone_private.endzone_ai_salary_payments where identity_id=r.identity_id)<>2 then raise exception 'duplicate payroll';end if;
 if has_table_privilege('authenticated','endzone_private.endzone_ai_salary_renewals','select') or has_function_privilege('anon','public.endzone_offer_ai_renewal(int,uuid,bigint,uuid,bigint,uuid)','execute') or has_function_privilege('authenticated','endzone_private.endzone_ai_salary_quote(uuid,int)','execute') then raise exception 'unsafe grants';end if;
end$$;
rollback;
