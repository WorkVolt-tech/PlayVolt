-- Calendar integration in disposable PostgreSQL only.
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
reset role;
do $$
declare u uuid:='10000000-0000-4000-8000-000000000002';v uuid:='10000000-0000-4000-8000-000000000003';a uuid:='10000000-0000-4000-8000-000000000001';
 c uuid:='98000000-0000-4000-8000-000000000001';s uuid:=gen_random_uuid();s2 uuid:=gen_random_uuid();m uuid:=gen_random_uuid();m2 uuid:=gen_random_uuid();
 schedule jsonb;next_schedule jsonb;f jsonb:='{"phase":"finished","quarter":4,"seconds":0,"playNumber":80,"score":{"home":21,"away":14}}';receipt jsonb;
 cash_u bigint;cash_v bigint;wallet bigint;ai_u bigint;ai_v bigint;
begin
 schedule:=jsonb_build_array(jsonb_build_object('matchId',m,'round',1,'notBefore',now(),'homeUser',u,'awayUser',v));
 next_schedule:=jsonb_build_array(jsonb_build_object('matchId',m2,'round',1,'notBefore',now(),'homeUser',u,'awayUser',v));
 perform endzone_private.endzone_create_league_season(s,'Year 1',schedule);
 begin perform endzone_private.endzone_rollover_league_season(s);raise exception 'early rollover allowed';exception when others then if sqlerrm<>'SEASON_FIXTURES_INCOMPLETE' then raise;end if;end;
 perform endzone_private.endzone_capture_match_rosters(m,u,v);
 perform endzone_private.settle_career_franchises(m,u,v,f);
 insert into endzone_private.endzone_registered_match_receipts(match_id,final_match,player_results) values(m,f,'[]');
 perform endzone_private.endzone_close_match_rosters(m,false);
 perform endzone_private.endzone_complete_league_calendar(s);
 begin perform endzone_private.endzone_create_league_season(s2,'Year 2',next_schedule);raise exception 'next year before rollover';exception when others then if sqlerrm<>'PREVIOUS_ROLLOVER_REQUIRED' then raise;end if;end;
 begin update public.endzone_franchises set roster_revision=roster_revision+1 where user_id=u;raise exception 'roster change before rollover';exception when others then if sqlerrm<>'SEASON_ROLLOVER_PENDING' then raise;end if;end;
 select balance_cents into cash_u from public.endzone_franchises where user_id=u;
 select balance_cents into cash_v from public.endzone_franchises where user_id=v;
 select wallet_cents into wallet from public.endzone_athletes where user_id=a and slot=1;
 select sum(p.salary_cents) into ai_u from public.endzone_roster_players p where p.user_id=u and not exists(select 1 from endzone_private.endzone_contracts x where x.coach_user=u and x.roster_slot=p.slot and x.closed_at is null);
 select sum(p.salary_cents) into ai_v from public.endzone_roster_players p where p.user_id=v;
 -- Fail second team's payroll; first team's salary, AI receipts and expiry must not survive.
 update public.endzone_franchises set balance_cents=0 where user_id=v;
 begin perform endzone_private.endzone_rollover_league_season(s);raise exception 'expected insufficient funds';exception when others then if sqlerrm<>'INSUFFICIENT_RESERVED_CASH' then raise;end if;end;
 if (select balance_cents from public.endzone_franchises where user_id=u)<>cash_u or (select wallet_cents from public.endzone_athletes where user_id=a and slot=1)<>wallet
 or exists(select 1 from endzone_private.endzone_ai_payroll_seasons where season_id=s)
 or exists(select 1 from endzone_private.endzone_contract_season_receipts where season_id=s)
 or exists(select 1 from endzone_private.endzone_league_rollovers where season_id=s) then raise exception 'partial rollover survived';end if;
 update public.endzone_franchises set balance_cents=cash_v where user_id=v;
 receipt:=endzone_private.endzone_rollover_league_season(s);
 if (receipt->>'yearsAdvanced')::int<>1 or (receipt->>'teams')::int<>2 or (receipt->>'humanContractsPaid')::int<>1 or (receipt->>'contractsExpired')::int<>1 or (receipt->>'humanSalaryCents')::bigint<>120000000 or (receipt->>'aiSalaryCents')::bigint<>ai_u+ai_v then raise exception 'rollover totals %',receipt;end if;
 if receipt is distinct from endzone_private.endzone_rollover_league_season(s) then raise exception 'rollover retry';end if;
 if (select balance_cents from public.endzone_franchises where user_id=u)<>cash_u-ai_u-120000000 or (select balance_cents from public.endzone_franchises where user_id=v)<>cash_v-ai_v or (select wallet_cents from public.endzone_athletes where user_id=a and slot=1)<>wallet+120000000 then raise exception 'rollover balance conservation';end if;
 if (select closed_at from endzone_private.endzone_contracts where contract_id=c) is null or (select paid_seasons from endzone_private.endzone_contracts where contract_id=c)<>1 then raise exception 'contract expiry';end if;
 if (select count(*) from endzone_private.endzone_franchise_season_years where season_id=s and career_year=1)<>2 then raise exception 'career year advancement';end if;
 -- Next season is allowed only after all first-season payroll and expirations.
 perform endzone_private.endzone_create_league_season(s2,'Year 2',next_schedule);
 perform endzone_private.endzone_capture_match_rosters(m2,u,v);
 perform endzone_private.settle_career_franchises(m2,u,v,f);
 insert into endzone_private.endzone_registered_match_receipts(match_id,final_match,player_results) values(m2,f,'[]');
 perform endzone_private.endzone_close_match_rosters(m2,false);
 receipt:=endzone_private.endzone_rollover_league_season(s2);
 if (receipt->>'humanContractsPaid')::int<>0 or (select count(*) from endzone_private.endzone_franchise_season_years where season_id=s2 and career_year=2)<>2 then raise exception 'second year advancement';end if;
 if (select wallet_cents from public.endzone_athletes where user_id=a and slot=1)<>wallet+120000000 then raise exception 'expired athlete paid twice';end if;
 if has_function_privilege('authenticated','endzone_private.endzone_rollover_league_season(uuid)','execute') or has_function_privilege('anon','endzone_private.endzone_rollover_league_season(uuid)','execute') or has_table_privilege('authenticated','endzone_private.endzone_franchise_season_years','insert') then raise exception 'unsafe rollover grant';end if;
end$$;
rollback;
