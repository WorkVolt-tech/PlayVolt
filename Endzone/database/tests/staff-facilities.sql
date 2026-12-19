-- Staff contracts (first CI run) and franchise facilities (Step 39): hire/renew/dismiss,
-- facility upgrades, exact replay, conflicts, stale level, max level, budget including
-- contract reserves and AI payroll, roster lock, ledger kinds and totals, cost parity with
-- shared/facilities.ts, non-coach and anonymous callers, grants.
begin;
insert into auth.users values ('10000000-0000-4000-8000-000000000003') on conflict do nothing;
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
select public.endzone_create_career('coach','Coach A','Team A','#123456','QB',1);
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000003',true);
select public.endzone_create_career('athlete','Ath','','#123456','QB',1);
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
do $$declare b0 bigint;b bigint;s jsonb;r uuid;begin
 select balance_cents into b0 from public.endzone_franchises where user_id=auth.uid();
 -- Staff: hire a medical director for 12 weeks (fee $250k + 12 × $120k).
 r:=public.endzone_hire_staff('f1000000-0000-4000-8000-000000000001','medical',12);
 select balance_cents into b from public.endzone_franchises where user_id=auth.uid();
 if b<>b0-169000000 then raise exception 'hire cost % -> %',b0,b;end if;
 if public.endzone_hire_staff('f1000000-0000-4000-8000-000000000001','medical',12)<>r or (select balance_cents from public.endzone_franchises where user_id=auth.uid())<>b then raise exception 'hire replay charged';end if;
 begin perform public.endzone_hire_staff('f1000000-0000-4000-8000-000000000001','physical-trainer',12);raise exception 'conflict accepted';exception when others then if sqlerrm<>'REQUEST_CONFLICT' then raise;end if;end;
 begin perform public.endzone_hire_staff('f1000000-0000-4000-8000-000000000002','medical',4);raise exception 'second medical';exception when others then if sqlerrm<>'STAFF_SLOT_OCCUPIED' then raise;end if;end;
 s:=public.endzone_staff_snapshot();
 if jsonb_array_length(s)<>1 or s->0->>'role'<>'medical' or (s->0->>'level')::int<>1 or not (s->0->>'active')::boolean then raise exception 'staff snapshot %',s;end if;
 -- Renew 4 weeks ($480k), then dismiss (no refund); a new hire is then allowed.
 perform public.endzone_manage_staff('f1000000-0000-4000-8000-000000000003',r,'renew',4);
 if (select balance_cents from public.endzone_franchises where user_id=auth.uid())<>b-48000000 then raise exception 'renew cost';end if;
 perform public.endzone_manage_staff('f1000000-0000-4000-8000-000000000004',r,'dismiss',0);
 if (select balance_cents from public.endzone_franchises where user_id=auth.uid())<>b-48000000 then raise exception 'dismiss refunded';end if;
 begin perform public.endzone_manage_staff('f1000000-0000-4000-8000-000000000005',r,'renew',4);raise exception 'renewed dismissed';exception when others then if sqlerrm<>'STAFF_DISMISSED' then raise;end if;end;
 perform public.endzone_hire_staff('f1000000-0000-4000-8000-000000000006','physical-trainer',4);
 perform public.endzone_hire_staff('f1000000-0000-4000-8000-000000000007','medical',4);
end$$;
do $$declare s jsonb;b bigint;begin
 -- Facilities: four at level 1 with server-quoted next cost.
 s:=public.endzone_facilities_snapshot();
 if jsonb_array_length(s)<>7 or s->6->>'facility'<>'youth-academy' or (s->4->>'nextCostCents')::bigint<>80000000 or s->0->>'facility'<>'medical-center' or (s->0->>'level')::int<>1 or (s->0->>'nextCostCents')::bigint<>60000000 or (s->3->>'nextCostCents')::bigint<>40000000 then raise exception 'facility snapshot %',s;end if;
 select balance_cents into b from public.endzone_franchises where user_id=auth.uid();
 if public.endzone_upgrade_facility('f2000000-0000-4000-8000-000000000001','medical-center',1)<>2 then raise exception 'upgrade';end if;
 if (select balance_cents from public.endzone_franchises where user_id=auth.uid())<>b-60000000 then raise exception 'upgrade cost';end if;
 if public.endzone_upgrade_facility('f2000000-0000-4000-8000-000000000001','medical-center',1)<>2 or (select balance_cents from public.endzone_franchises where user_id=auth.uid())<>b-60000000 then raise exception 'upgrade replay charged';end if;
 begin perform public.endzone_upgrade_facility('f2000000-0000-4000-8000-000000000001','gym',1);raise exception 'conflict';exception when others then if sqlerrm<>'REQUEST_CONFLICT' then raise;end if;end;
 -- A second tab that still saw level 1 cannot buy another level.
 begin perform public.endzone_upgrade_facility('f2000000-0000-4000-8000-000000000002','medical-center',1);raise exception 'stale accepted';exception when others then if sqlerrm<>'STALE_FACILITY_LEVEL' then raise;end if;end;
 if public.endzone_upgrade_facility('f2000000-0000-4000-8000-000000000003','medical-center',2)<>3 then raise exception 'second upgrade';end if;
 if (select balance_cents from public.endzone_franchises where user_id=auth.uid())<>b-60000000-75000000 then raise exception 'level 2 cost';end if;
 begin perform public.endzone_upgrade_facility('f2000000-0000-4000-8000-000000000004','pool',1);raise exception 'unknown facility';exception when others then if sqlerrm<>'INVALID_FACILITY' then raise;end if;end;
 s:=public.endzone_facilities_snapshot();
 if (s->0->>'level')::int<>3 or (s->1->>'level')::int<>1 then raise exception 'levels %',s;end if;
end$$;
-- Non-coaches and anonymous sessions are refused.
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000003',true);
do $$begin
 begin perform public.endzone_facilities_snapshot();raise exception 'athlete read';exception when others then if sqlerrm<>'COACH_REQUIRED' then raise;end if;end;
 begin perform public.endzone_upgrade_facility('f2000000-0000-4000-8000-000000000009','gym',1);raise exception 'athlete upgrade';exception when others then if sqlerrm<>'COACH_REQUIRED' then raise;end if;end;
end$$;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
select set_config('request.jwt.claims','{"is_anonymous":"true"}',true);
do $$begin begin perform public.endzone_upgrade_facility('f2000000-0000-4000-8000-000000000009','gym',1);raise exception 'anonymous upgrade';exception when others then if sqlerrm<>'COACH_REQUIRED' then raise;end if;end;end$$;
select set_config('request.jwt.claims','',true);
do $$begin
 begin perform 1 from endzone_private.endzone_facilities;raise exception 'table readable';exception when insufficient_privilege then null;end;
end$$;
reset role;
do $$declare u uuid:='10000000-0000-4000-8000-000000000001';b bigint;begin
 -- Cost parity with shared/facilities.ts (values computed from the TypeScript rules).
 if endzone_private.endzone_facility_upgrade_cost('medical-center',10)<>447034800 or endzone_private.endzone_facility_upgrade_cost('medical-center',19)<>3330669100
  or endzone_private.endzone_facility_upgrade_cost('gym',19)<>2775557600 or endzone_private.endzone_facility_upgrade_cost('training-grounds',2)<>56250000
  or endzone_private.endzone_facility_upgrade_cost('scouting-department',19)<>2220446000 or endzone_private.endzone_facility_upgrade_cost('gym',20) is not null
  or (select sum(endzone_private.endzone_facility_upgrade_cost('medical-center',l)) from generate_series(1,19) l)<>16413345400
 then raise exception 'cost parity';end if;
 -- Ledger: entries carry their kinds and reconcile with the balance.
 if (select count(*) from public.endzone_financial_ledger where user_id=u and kind='staff_contract')<>4 or (select count(*) from public.endzone_financial_ledger where user_id=u and kind='facility_upgrade')<>2 then raise exception 'ledger kinds';end if;
 if (select sum(amount_cents) from public.endzone_financial_ledger where user_id=u)<>(select balance_cents from public.endzone_franchises where user_id=u) then raise exception 'ledger does not reconcile';end if;
 if exists(select 1 from public.endzone_financial_ledger where kind='facility_upgrade' and amount_cents>=0) then raise exception 'sign';end if;
 -- Max level.
 update endzone_private.endzone_facilities set level=20 where user_id=u and facility='medical-center';
 perform set_config('role','authenticated',true);perform set_config('request.jwt.claim.sub',u::text,true);
 begin perform public.endzone_upgrade_facility('f2000000-0000-4000-8000-000000000010','medical-center',20);raise exception 'past max';exception when others then if sqlerrm<>'FACILITY_MAX_LEVEL' then raise;end if;end;
 if public.endzone_facilities_snapshot()->0->'nextCostCents'<>'null'::jsonb then raise exception 'max next cost';end if;
 perform set_config('role','postgres',true);
 -- Budget counts AI payroll: cash just above the cost but below cost + payroll is refused.
 update public.endzone_franchises set balance_cents=50000000+1 where user_id=u;
 perform set_config('role','authenticated',true);
 begin perform public.endzone_upgrade_facility('f2000000-0000-4000-8000-000000000011','gym',1);raise exception 'overspent';exception when others then if sqlerrm<>'INSUFFICIENT_OPERATING_BUDGET' then raise;end if;end;
 perform set_config('role','postgres',true);
 if endzone_private.endzone_facility_level(u,'gym')<>1 then raise exception 'refused upgrade applied';end if;
 -- No upgrades while a match roster is locked.
 update public.endzone_franchises set balance_cents=10000000000 where user_id=u;
 set local session_replication_role=replica;
 insert into endzone_private.endzone_match_roster_locks(franchise_user,match_id) values(u,'40000000-0000-4000-8000-000000000099');
 set local session_replication_role=origin;
 perform set_config('role','authenticated',true);
 begin perform public.endzone_upgrade_facility('f2000000-0000-4000-8000-000000000012','gym',1);raise exception 'locked upgrade';exception when others then if sqlerrm<>'ROSTER_LOCKED' then raise;end if;end;
 perform set_config('role','postgres',true);
 if has_function_privilege('anon','public.endzone_upgrade_facility(uuid,text,int)','execute') or has_function_privilege('authenticated','endzone_private.endzone_facility_level(uuid,text)','execute') then raise exception 'unsafe grant';end if;
end$$;
-- Step 40: match snapshots freeze staff and facility levels.
delete from endzone_private.endzone_match_roster_locks where match_id='40000000-0000-4000-8000-000000000099';
insert into auth.users values ('10000000-0000-4000-8000-000000000002') on conflict do nothing;
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',true);
select public.endzone_create_career('coach','Coach B','Team B','#654321','QB',1);
reset role;
do $$declare u uuid:='10000000-0000-4000-8000-000000000001';j jsonb;again jsonb;begin
 -- Active medical director with 450 XP → level 4; the dismissed one has more XP but must not count;
 -- the trainer's contract has expired, so trainer support falls back to level 1.
 update endzone_private.endzone_staff set xp=450 where user_id=u and role='medical' and dismissed_at is null;
 update endzone_private.endzone_staff set xp=18050 where user_id=u and role='medical' and dismissed_at is not null;
 update endzone_private.endzone_staff set xp=18050,expires_at=hired_at+interval '1 second' where user_id=u and role='physical-trainer';
 update endzone_private.endzone_staff set hired_at=hired_at-interval '1 day',expires_at=hired_at-interval '1 day'+interval '1 second' where user_id=u and role='physical-trainer';
 j:=endzone_private.endzone_capture_match_rosters('40000000-0000-4000-8000-000000000098',u,'10000000-0000-4000-8000-000000000002');
 if j->'support'<>jsonb_build_object('home',jsonb_build_object('medicalLevel',4,'trainerLevel',1,'medicalCenter',20,'gym',1,'lockerRoom',1),'away',jsonb_build_object('medicalLevel',1,'trainerLevel',1,'medicalCenter',1,'gym',1,'lockerRoom',1))
 then raise exception 'support snapshot %',j->'support';end if;
 -- Later changes only affect the next match: a retry returns the frozen snapshot.
 update endzone_private.endzone_facilities set level=5 where user_id=u and facility='medical-center';
 again:=endzone_private.endzone_capture_match_rosters('40000000-0000-4000-8000-000000000098',u,'10000000-0000-4000-8000-000000000002');
 if again->'support'<>j->'support' then raise exception 'support not frozen';end if;
 if has_function_privilege('authenticated','endzone_private.endzone_match_support(uuid)','execute') then raise exception 'unsafe grant';end if;
end$$;
-- Step 41: medical staff earn XP per settled match; training grounds boost contracted athletes'
-- training XP and the team's physical trainer earns XP from it.
do $$declare u uuid:='10000000-0000-4000-8000-000000000001';fm jsonb:='{"phase":"finished","quarter":4,"seconds":0,"playNumber":80,"score":{"home":21,"away":14}}';begin
 perform endzone_private.settle_career_franchises('40000000-0000-4000-8000-000000000098',u,'10000000-0000-4000-8000-000000000002',fm);
 insert into endzone_private.endzone_registered_match_receipts(match_id,final_match,player_results) values('40000000-0000-4000-8000-000000000098',fm,'[]');
 perform endzone_private.endzone_close_match_rosters('40000000-0000-4000-8000-000000000098',false);
 -- potential 70: 25 × (0.75 + 0.35) = 27.5 → 28
 if (select xp from endzone_private.endzone_staff where user_id=u and role='medical' and dismissed_at is null)<>478 then raise exception 'medical XP after match %',(select xp from endzone_private.endzone_staff where user_id=u and role='medical' and dismissed_at is null);end if;
 if (select xp from endzone_private.endzone_staff where user_id=u and role='medical' and dismissed_at is not null)<>18050 then raise exception 'dismissed staff gained';end if;
 perform endzone_private.endzone_close_match_rosters('40000000-0000-4000-8000-000000000098',false);
 if (select xp from endzone_private.endzone_staff where user_id=u and role='medical' and dismissed_at is null)<>478 then raise exception 'second close granted XP';end if;
 update endzone_private.endzone_facilities set level=20 where user_id=u and facility='training-grounds';
 insert into endzone_private.endzone_facilities(user_id,facility,level) values(u,'training-grounds',20) on conflict do nothing;
end$$;
set local role authenticated;
-- A free agent trains at the base 50 XP.
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000003',true);
do $$begin if public.endzone_complete_film_study(1,(select progression_revision from public.endzone_athletes where user_id=auth.uid() and slot=1),'f3000000-0000-4000-8000-000000000001')<>50 then raise exception 'free agent XP';end if;end$$;
-- Sign with Team A (training grounds 20) and hire a physical trainer.
select public.endzone_list_free_agent(1,100000000,true);
select public.endzone_apply_team(1,(select (x->>'teamId')::uuid from jsonb_array_elements(public.endzone_recruitment_teams(null)) x where x->>'name'='Team A'),'c1000000-0000-4000-8000-000000000041');
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
select public.endzone_propose_contract('c1000000-0000-4000-8000-000000000041','c2000000-0000-4000-8000-000000000041',0,120000000,2,0,'starter');
select public.endzone_hire_staff('f1000000-0000-4000-8000-000000000041','physical-trainer',4);
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000003',true);
select public.endzone_respond_contract('c1000000-0000-4000-8000-000000000041','c2000000-0000-4000-8000-000000000041','agree');
select public.endzone_sign_contract('c1000000-0000-4000-8000-000000000041','c2000000-0000-4000-8000-000000000041');
reset role;
update public.endzone_athletes set last_film_study_at=last_film_study_at-interval '25 hours' where user_id='10000000-0000-4000-8000-000000000003' and slot=1;
set local role authenticated;
do $$declare g int;begin
 g:=public.endzone_complete_film_study(1,(select progression_revision from public.endzone_athletes where user_id=auth.uid() and slot=1),'f3000000-0000-4000-8000-000000000002');
 -- 50 × (1 + 0.2 × (1 − 0.88^19)) = 59 (shared/facilities.ts trainingXpWithGrounds).
 if g<>59 then raise exception 'training grounds XP %',g;end if;
 if public.endzone_complete_film_study(1,0,'f3000000-0000-4000-8000-000000000002')<>59 then raise exception 'replay XP';end if;
end$$;
reset role;
do $$begin
 if (select xp from endzone_private.endzone_staff where user_id='10000000-0000-4000-8000-000000000001' and role='physical-trainer' and dismissed_at is null and expires_at>clock_timestamp())<>28 then raise exception 'trainer XP';end if;
 if (select awarded_xp from public.endzone_athlete_training where request_id='f3000000-0000-4000-8000-000000000002')<>59 then raise exception 'receipt XP';end if;
end$$;
-- Step 42: stadium ticket income (league home games only, once, not for no-contests),
-- locker room in snapshots, youth academy rookie bonus.
do $$declare u uuid:='10000000-0000-4000-8000-000000000001';v uuid:='10000000-0000-4000-8000-000000000002';b bigint;fm jsonb:='{"phase":"finished","quarter":4,"seconds":0,"playNumber":80,"score":{"home":7,"away":3}}';j jsonb;begin
 -- The earlier challenge match paid no tickets.
 if exists(select 1 from public.endzone_financial_ledger where kind='ticket_income') then raise exception 'challenge paid tickets';end if;
 -- Two league fixtures (rows inserted directly; insert-time guard and notice triggers bypassed).
 set local session_replication_role=replica;
 insert into endzone_private.endzone_league_seasons(season_id,name) values('50000000-0000-4000-8000-000000000042','Ticket test season');
 insert into endzone_private.endzone_season_fixtures(match_id,season_id,round_no,not_before,home_user,away_user) values
  ('40000000-0000-4000-8000-000000000097','50000000-0000-4000-8000-000000000042',1,clock_timestamp()-interval '1 hour',u,v),
  ('40000000-0000-4000-8000-000000000096','50000000-0000-4000-8000-000000000042',2,clock_timestamp()-interval '1 hour',u,v);
 set local session_replication_role=origin;
 insert into endzone_private.endzone_facilities(user_id,facility,level) values(u,'stadium',10),(u,'locker-room',20) on conflict(user_id,facility) do update set level=excluded.level;
 j:=endzone_private.endzone_capture_match_rosters('40000000-0000-4000-8000-000000000097',u,v);
 if (j->'support'->'home'->>'lockerRoom')::int<>20 then raise exception 'locker room not frozen';end if;
 select balance_cents into b from public.endzone_franchises where user_id=u;
 perform endzone_private.settle_career_franchises('40000000-0000-4000-8000-000000000097',u,v,fm);
 insert into endzone_private.endzone_registered_match_receipts(match_id,final_match,player_results) values('40000000-0000-4000-8000-000000000097',fm,'[]');
 perform endzone_private.endzone_close_match_rosters('40000000-0000-4000-8000-000000000097',false);
 -- Stadium level 10: $150,000 + $307,585 (shared/facilities.ts ticketIncomeCents).
 if (select amount_cents from public.endzone_financial_ledger where user_id=u and entry_id='40000000-0000-4000-8000-000000000097')<>45758500 then raise exception 'ticket amount';end if;
 if (select balance_cents from public.endzone_franchises where user_id=u)-b<>45758500 then raise exception 'ticket balance %',(select balance_cents from public.endzone_franchises where user_id=u)-b;end if;
 if exists(select 1 from public.endzone_financial_ledger where user_id=v and kind='ticket_income') then raise exception 'away team paid';end if;
 perform endzone_private.endzone_close_match_rosters('40000000-0000-4000-8000-000000000097',false);
 if (select count(*) from public.endzone_financial_ledger where kind='ticket_income')<>1 then raise exception 'tickets paid twice';end if;
 -- A medical no-contest pays nothing.
 perform endzone_private.endzone_capture_match_rosters('40000000-0000-4000-8000-000000000096',u,v);
 perform endzone_private.settle_career_franchises('40000000-0000-4000-8000-000000000096',u,v,fm||'{"medicalNoContest":true}');
 insert into endzone_private.endzone_registered_match_receipts(match_id,final_match,player_results) values('40000000-0000-4000-8000-000000000096',fm||'{"medicalNoContest":true}','[]');
 perform endzone_private.endzone_close_match_rosters('40000000-0000-4000-8000-000000000096',false);
 if (select count(*) from public.endzone_financial_ledger where kind='ticket_income')<>1 then raise exception 'no-contest paid tickets';end if;
 -- (Earlier steps set the balance directly, so compare movements: only the ticket entry moved both.)
 if (select balance_cents from public.endzone_franchises where user_id=u)-b<>(select sum(amount_cents) from public.endzone_financial_ledger where user_id=u and kind='ticket_income') then raise exception 'ledger does not match balance movement';end if;
 -- Parity with shared/facilities.ts.
 if endzone_private.endzone_ticket_income_cents(1)<>15000000 or endzone_private.endzone_ticket_income_cents(2)<>20400000 or endzone_private.endzone_ticket_income_cents(20)<>56033700 then raise exception 'ticket parity';end if;
 if endzone_private.endzone_rookie_rating_bonus(v)<>0 then raise exception 'academy level 1';end if;
 insert into endzone_private.endzone_facilities(user_id,facility,level) values(u,'youth-academy',20),(v,'youth-academy',10) on conflict(user_id,facility) do update set level=excluded.level;
 if endzone_private.endzone_rookie_rating_bonus(u)<>7 or endzone_private.endzone_rookie_rating_bonus(v)<>5 then raise exception 'academy bonus';end if;
 if endzone_private.endzone_facility_upgrade_cost('stadium',19)<>4440892100 or endzone_private.endzone_facility_upgrade_cost('locker-room',1)<>35000000 then raise exception 'new cost parity';end if;
end$$;
-- Step 43: scouting department lowers AI free-agent asking prices for the calling coach only.
do $$declare r endzone_private.endzone_ai_departure_archive;base bigint;cheap bigint;begin
 r:=jsonb_populate_record(null::endzone_private.endzone_ai_departure_archive,jsonb_build_object('departure_id',gen_random_uuid(),'identity_id','60000000-0000-4000-8000-000000000043',
  'legacy',jsonb_build_object('name','Scout Test','position','QB','rating',72,'gamesPlayed',30,'debutAge',24,'debutYear',coalesce(endzone_private.endzone_current_world_year(),1))));
 perform set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
 update endzone_private.endzone_facilities set level=1 where user_id=auth.uid() and facility='scouting-department';
 if endzone_private.endzone_scouting_discount_pct()<>0 then raise exception 'level 1 discount';end if;
 base:=(endzone_private.endzone_ai_free_agent_quote(r)->>'askingCents')::bigint;
 insert into endzone_private.endzone_facilities(user_id,facility,level) values(auth.uid(),'scouting-department',20) on conflict(user_id,facility) do update set level=20;
 if endzone_private.endzone_scouting_discount_pct()<>9 then raise exception 'level 20 discount %',endzone_private.endzone_scouting_discount_pct();end if;
 cheap:=(endzone_private.endzone_ai_free_agent_quote(r)->>'askingCents')::bigint;
 if cheap<>greatest(1000000,((base*91/100+99)/100)*100) or cheap>=base then raise exception 'quote % vs %',cheap,base;end if;
 -- Other coaches and non-coaches pay full price.
 perform set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',true);
 if (endzone_private.endzone_ai_free_agent_quote(r)->>'askingCents')::bigint<>base then raise exception 'other coach discounted';end if;
 perform set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000003',true);
 if endzone_private.endzone_scouting_discount_pct()<>0 then raise exception 'athlete discount';end if;
 perform set_config('request.jwt.claim.sub','',true);
 if endzone_private.endzone_scouting_discount_pct()<>0 then raise exception 'anonymous discount';end if;
 if has_function_privilege('authenticated','endzone_private.endzone_scouting_discount_pct()','execute') then raise exception 'unsafe grant';end if;
end$$;
rollback;
