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
select public.endzone_propose_contract('97000000-0000-4000-8000-000000000001','98000000-0000-4000-8000-000000000001',0,120000000,2,20000000,'starter');
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
select public.endzone_respond_contract('97000000-0000-4000-8000-000000000001','98000000-0000-4000-8000-000000000001','agree');
select public.endzone_sign_contract('97000000-0000-4000-8000-000000000001','98000000-0000-4000-8000-000000000001');
reset role;
do $$
declare u uuid:='10000000-0000-4000-8000-000000000002';v uuid:='10000000-0000-4000-8000-000000000003';
 c uuid:='98000000-0000-4000-8000-000000000001';s uuid:=gen_random_uuid();m1 uuid:=gen_random_uuid();m2 uuid:=gen_random_uuid();friendly uuid:=gen_random_uuid();schedule jsonb;
 m uuid;f jsonb:='{"phase":"finished","quarter":4,"seconds":0,"playNumber":80,"score":{"home":21,"away":14}}';total bigint;before_cash bigint;
begin
 schedule:=jsonb_build_array(jsonb_build_object('matchId',m1,'round',1,'notBefore',now(),'homeUser',u,'awayUser',v),jsonb_build_object('matchId',m2,'round',2,'notBefore',now(),'homeUser',v,'awayUser',u));
 if endzone_private.endzone_create_league_season(s,'Test League Season 1',schedule)<>s then raise exception 'season creation';end if;
 begin perform endzone_private.endzone_create_league_season(gen_random_uuid(),'Overlap',schedule);raise exception 'expected overlap';exception when others then if sqlerrm<>'TEAM_SEASON_ACTIVE' then raise;end if;end;
 begin perform endzone_private.endzone_capture_match_rosters(m2,v,u);raise exception 'expected round gate';exception when others then if sqlerrm<>'EARLIER_FIXTURE_REQUIRED' then raise;end if;end;
 begin perform endzone_private.endzone_capture_match_rosters(m1,v,u);raise exception 'expected opponent gate';exception when others then if sqlerrm<>'FIXTURE_MISMATCH' then raise;end if;end;
 begin perform endzone_private.endzone_complete_league_calendar(s);raise exception 'expected fixture gate';exception when others then if sqlerrm<>'SEASON_FIXTURES_INCOMPLETE' then raise;end if;end;
 -- Trusted verified settlement fixtures, not public client submissions.
 foreach m in array array[friendly,m1,m2] loop
  if m=m2 then
   perform endzone_private.endzone_capture_match_rosters(m,v,u);
   perform endzone_private.settle_career_franchises(m,v,u,f);
  else
   perform endzone_private.endzone_capture_match_rosters(m,u,v);
   perform endzone_private.settle_career_franchises(m,u,v,f);
  end if;
  insert into endzone_private.endzone_registered_match_receipts(match_id,final_match,player_results) values(m,f,'[]');
  perform endzone_private.endzone_close_match_rosters(m,false);
  if m<>m2 then
   begin perform endzone_private.endzone_complete_league_calendar(s);raise exception 'expected unfinished';exception when others then if sqlerrm<>'SEASON_FIXTURES_INCOMPLETE' then raise;end if;end;
   begin perform endzone_private.endzone_complete_ai_payroll(u,s,m);raise exception 'expected calendar payroll gate';exception when others then if sqlerrm<>'CALENDAR_COMPLETION_REQUIRED' then raise;end if;end;
   begin perform endzone_private.endzone_complete_contract_season(c,1,s,m);raise exception 'expected calendar salary gate';exception when others then if sqlerrm<>'CALENDAR_COMPLETION_REQUIRED' then raise;end if;end;
  end if;
 end loop;
 if not endzone_private.endzone_complete_league_calendar(s) or endzone_private.endzone_complete_league_calendar(s) then raise exception 'completion replay';end if;
 begin perform endzone_private.endzone_complete_ai_payroll(u,s,friendly);raise exception 'expected friendly denial';exception when others then if sqlerrm<>'CALENDAR_CLOSING_MATCH_REQUIRED' then raise;end if;end;
 begin perform endzone_private.endzone_complete_contract_season(c,1,s,m1);raise exception 'expected earlier match denial';exception when others then if sqlerrm<>'CALENDAR_CLOSING_MATCH_REQUIRED' then raise;end if;end;
 begin perform endzone_private.endzone_create_league_season(gen_random_uuid(),'Recycled matches',schedule);raise exception 'expected match reuse denial';exception when others then if sqlerrm<>'MATCH_ALREADY_USED' then raise;end if;end;
 select balance_cents into before_cash from public.endzone_franchises where user_id=u;
 select sum(p.salary_cents) into total from public.endzone_roster_players p where p.user_id=u and not exists(select 1 from endzone_private.endzone_contracts x where x.coach_user=u and x.roster_slot=p.slot and x.closed_at is null);
 if endzone_private.endzone_complete_contract_season(c,1,s,m2)<>120000000 or endzone_private.endzone_complete_contract_season(c,1,s,m2)<>120000000 then raise exception 'human replay';end if;
 if endzone_private.endzone_complete_ai_payroll(u,s,m2)<>total or endzone_private.endzone_complete_ai_payroll(u,s,m2)<>total then raise exception 'AI payroll replay';end if;
 if (select balance_cents from public.endzone_franchises where user_id=u)<>before_cash-total-120000000 then raise exception 'calendar payment conservation';end if;
 update public.endzone_franchises set roster_revision=roster_revision+1 where user_id=v;
 begin perform endzone_private.endzone_complete_ai_payroll(v,s,m2);raise exception 'expected stale roster denial';exception when others then if sqlerrm<>'CALENDAR_ROSTER_CHANGED' then raise;end if;end;
 if exists(select 1 from endzone_private.endzone_ai_payroll_seasons where coach_user=v) then raise exception 'partial stale roster receipt';end if;
 if has_function_privilege('authenticated','endzone_private.endzone_create_league_season(uuid,text,jsonb)','execute') or has_function_privilege('anon','endzone_private.endzone_complete_league_calendar(uuid)','execute') or has_table_privilege('authenticated','endzone_private.endzone_season_fixtures','insert') then raise exception 'unsafe calendar grants';end if;
end$$;
rollback;
