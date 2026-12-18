-- Final-year renewal integration in disposable PostgreSQL only.
begin;
insert into auth.users values ('10000000-0000-4000-8000-000000000003');
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',true);
select public.endzone_create_career('coach','Coach B','Team B','#123456','QB',1);
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000003',true);
select public.endzone_create_career('coach','Coach C','Team C','#123456','QB',1);
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
select public.endzone_create_career('athlete','Player A','','#123456','QB',1);
select public.endzone_list_free_agent(1,100000000,true);
select public.endzone_apply_team(1,(select (x->>'teamId')::uuid from jsonb_array_elements(public.endzone_recruitment_teams(null)) x where x->>'name'='Team B'),'97000000-0000-4000-8000-000000000001');
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',true);
select public.endzone_propose_contract('97000000-0000-4000-8000-000000000001','98000000-0000-4000-8000-000000000001',0,120000000,1,20000000,'starter');
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
select public.endzone_respond_contract('97000000-0000-4000-8000-000000000001','98000000-0000-4000-8000-000000000001','agree');
select public.endzone_sign_contract('97000000-0000-4000-8000-000000000001','98000000-0000-4000-8000-000000000001');

select public.endzone_propose_human_renewal('98000000-0000-4000-8000-000000000001','99000000-0000-4000-8000-000000000001',null,140000000,2);
do $$begin
 begin perform public.endzone_respond_human_renewal('98000000-0000-4000-8000-000000000001','99000000-0000-4000-8000-000000000001','accept');raise exception 'self agreement';exception when others then if sqlerrm<>'RENEWAL_WRONG_PARTY' then raise;end if;end;
end$$;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',true);
select public.endzone_propose_human_renewal('98000000-0000-4000-8000-000000000001','99000000-0000-4000-8000-000000000002','99000000-0000-4000-8000-000000000001',150000000,2);
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000003',true);
do $$begin
 begin perform public.endzone_human_renewal_history('98000000-0000-4000-8000-000000000001');raise exception 'foreign history';exception when others then if sqlerrm<>'CONTRACT_REQUIRED' then raise;end if;end;
end$$;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
select public.endzone_respond_human_renewal('98000000-0000-4000-8000-000000000001','99000000-0000-4000-8000-000000000002','accept');
select public.endzone_respond_human_renewal('98000000-0000-4000-8000-000000000001','99000000-0000-4000-8000-000000000002','accept');
reset role;
insert into endzone_private.endzone_world_years(year_no,starts_at,ends_at) values(1,now()-interval '1 hour',now()+interval '1 day');
do $$
declare u uuid:='10000000-0000-4000-8000-000000000002';v uuid:='10000000-0000-4000-8000-000000000003';a uuid:='10000000-0000-4000-8000-000000000001';c uuid:='98000000-0000-4000-8000-000000000001';r uuid:='99000000-0000-4000-8000-000000000002'; successor uuid;s uuid:=gen_random_uuid();m uuid:=gen_random_uuid();
 f jsonb:='{"phase":"finished","quarter":4,"seconds":0,"playNumber":80,"score":{"home":21,"away":14}}';
 wallet bigint;old endzone_private.endzone_contracts%rowtype;next_term endzone_private.endzone_contracts%rowtype;receipt jsonb;
begin
 select * into old from endzone_private.endzone_contracts where contract_id=c;
 if old.salary_cents<>120000000 or old.reserved_cents<>120000000 or old.seasons<>1 or old.paid_seasons<>0 then raise exception 'old terms changed';end if;
 select wallet_cents into wallet from public.endzone_athletes where user_id=a and slot=1;
 perform endzone_private.endzone_create_league_season(s,'First human term',jsonb_build_array(jsonb_build_object('matchId',m,'round',1,'notBefore',now(),'homeUser',u,'awayUser',v)));
 perform endzone_private.endzone_capture_match_rosters(m,u,v);
 perform endzone_private.settle_career_franchises(m,u,v,f);
 insert into endzone_private.endzone_registered_match_receipts(match_id,final_match,player_results) values(m,f,'[]');
 perform endzone_private.endzone_close_match_rosters(m,false);
 -- Force the exact cash needed to complete current guarantees and restore AI,
 -- but no future human obligation. Roll back the successful lapse scenario
 -- to independently exercise the fully funded activation on the same fixture.
 begin
  update public.endzone_franchises set balance_cents=old.reserved_cents+old.original_ai_salary_cents+2*(select coalesce(sum(salary_cents),0) from public.endzone_roster_players where user_id=u and slot<>old.roster_slot) where user_id=u;
  perform endzone_private.endzone_rollover_league_season(s);
  if (select status from endzone_private.endzone_human_renewals where renewal_id=r)<>'lapsed' or exists(select 1 from endzone_private.endzone_contracts where athlete_user=a and closed_at is null) or (select wallet_cents from public.endzone_athletes where user_id=a and slot=1)<>wallet+120000000 then raise exception 'conditional lapse did not close original normally';end if;
  raise exception 'ROLLBACK_LAPSE_FIXTURE';
 exception when others then if sqlerrm<>'ROLLBACK_LAPSE_FIXTURE' then raise;end if;end;
 receipt:=endzone_private.endzone_rollover_league_season(s);
 if (receipt->>'humanSalaryCents')::bigint<>120000000 then raise exception 'old salary payment';end if;
 select successor_id into successor from endzone_private.endzone_human_renewals where renewal_id=r and status='activated';
 if successor is null then raise exception 'no successor';end if;
 select * into next_term from endzone_private.endzone_contracts where contract_id=successor;
 if next_term.salary_cents<>150000000 or next_term.seasons<>2 or next_term.paid_seasons<>0 or next_term.reserved_cents<>300000000 or next_term.roster_slot<>old.roster_slot or next_term.team_since<>old.team_since or next_term.closed_at is not null or not next_term.bonus_paid then raise exception 'successor terms invalid';end if;
 if (select closed_at from endzone_private.endzone_contracts where contract_id=c) is null or (select wallet_cents from public.endzone_athletes where user_id=a and slot=1)<>wallet+120000000 then raise exception 'old closure or wallet';end if;
 if exists(select 1 from endzone_private.endzone_ai_sponsor_profiles where coach_user=u and roster_slot=old.roster_slot) then raise exception 'phantom AI';end if;
 if receipt is distinct from endzone_private.endzone_rollover_league_season(s) then raise exception 'rollover replay';end if;
 if has_table_privilege('authenticated','endzone_private.endzone_human_renewals','select') or has_function_privilege('authenticated','endzone_private.endzone_activate_human_renewal(uuid)','execute') or has_function_privilege('anon','public.endzone_propose_human_renewal(uuid,uuid,uuid,bigint,int)','execute') then raise exception 'unsafe renewal grants';end if;
end$$;
update endzone_private.endzone_world_years set ends_at=now()-interval '1 second',closed_at=now() where year_no=1;
insert into endzone_private.endzone_world_years(year_no,starts_at,ends_at) values(2,now()-interval '0.5 seconds',now()+interval '1 day');
do $$
declare u uuid:='10000000-0000-4000-8000-000000000002';v uuid:='10000000-0000-4000-8000-000000000003';a uuid:='10000000-0000-4000-8000-000000000001';c uuid;s uuid:=gen_random_uuid();m uuid:=gen_random_uuid();wallet bigint;
 f jsonb:='{"phase":"finished","quarter":4,"seconds":0,"playNumber":80,"score":{"home":21,"away":14}}';
begin
 select successor_id into c from endzone_private.endzone_human_renewals where status='activated';
 select wallet_cents into wallet from public.endzone_athletes where user_id=a and slot=1;
 perform endzone_private.endzone_create_league_season(s,'Renewed term',jsonb_build_array(jsonb_build_object('matchId',m,'round',1,'notBefore',now(),'homeUser',u,'awayUser',v)));
 perform endzone_private.endzone_capture_match_rosters(m,u,v);
 perform endzone_private.settle_career_franchises(m,u,v,f);
 insert into endzone_private.endzone_registered_match_receipts(match_id,final_match,player_results) values(m,f,'[]');
 perform endzone_private.endzone_close_match_rosters(m,false);
 perform endzone_private.endzone_rollover_league_season(s);
 perform endzone_private.endzone_rollover_league_season(s);
 if (select amount_cents from endzone_private.endzone_contract_payments where contract_id=c and installment=1)<>150000000 or (select wallet_cents from public.endzone_athletes where user_id=a and slot=1)<>wallet+150000000 or (select reserved_cents from endzone_private.endzone_contracts where contract_id=c)<>150000000 then raise exception 'new salary settlement';end if;
end$$;
rollback;
