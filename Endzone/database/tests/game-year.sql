-- Step 124: the 14-day game year, driven only by the background runner's RPC. Time passes by moving the dates back.
begin;
delete from endzone_private.endzone_world_years y where not exists(select 1 from endzone_private.endzone_league_seasons s where s.world_year=y.year_no);
do $$begin if exists(select 1 from endzone_private.endzone_world_years) then raise exception 'needs a database without a game year';end if;end$$;
insert into auth.users select ('10000000-0000-4000-8000-0000000000'||n)::uuid from unnest(array['a1','a2','a3','a4','a5']) n;
create function pg_temp.uid(n text) returns uuid language sql as $$select ('10000000-0000-4000-8000-0000000000'||n)::uuid$$;
create function pg_temp.be(n text) returns void language sql as $$select set_config('request.jwt.claim.sub',pg_temp.uid(n)::text,true)$$;
set local role authenticated;
select pg_temp.be('a1');select public.endzone_create_career('coach','Coach A','Alphas','#123456','QB',1);
select pg_temp.be('a2');select public.endzone_create_career('coach','Coach B','Betas','#654321','QB',1);
select pg_temp.be('a3');select public.endzone_create_career('coach','Coach C','Gammas','#abcdef','QB',1);
select pg_temp.be('a4');select public.endzone_create_career('coach','Coach D','Deltas','#fedcba','QB',1);
-- A real athlete signs with the Betas for two seasons.
select pg_temp.be('a5');select public.endzone_create_career('athlete','Player A','','#123456','QB',1);
select public.endzone_list_free_agent(1,100000000,true);
select public.endzone_apply_team(1,(select (x->>'teamId')::uuid from jsonb_array_elements(public.endzone_recruitment_teams(null)) x where x->>'name'='Betas'),'97000000-0000-4000-8000-0000000000a1');
select pg_temp.be('a2');select public.endzone_propose_contract('97000000-0000-4000-8000-0000000000a1','98000000-0000-4000-8000-0000000000a1',0,120000000,2,20000000,'starter');
select pg_temp.be('a5');select public.endzone_respond_contract('97000000-0000-4000-8000-0000000000a1','98000000-0000-4000-8000-0000000000a1','agree');
select public.endzone_sign_contract('97000000-0000-4000-8000-0000000000a1','98000000-0000-4000-8000-0000000000a1');
do $$begin if public.endzone_game_year() is not null then raise exception 'no year yet';end if;end$$;
reset role;

create function pg_temp.tick() returns void language plpgsql as $$begin set local role service_role;perform public.endzone_runtime_league_advance(20);reset role;end$$;
create function pg_temp.pass(p interval) returns void language plpgsql as $$begin
 update endzone_private.endzone_world_years set starts_at=starts_at-p,ends_at=ends_at-p,closed_at=closed_at-p;
 update endzone_private.endzone_season_fixtures f set not_before=not_before-p where not exists(select 1 from endzone_private.endzone_match_rosters r where r.match_id=f.match_id);end$$;
create function pg_temp.play(m uuid) returns void language plpgsql as $$
declare f endzone_private.endzone_season_fixtures%rowtype;fm jsonb;h int;begin
 select * into f from endzone_private.endzone_season_fixtures where match_id=m;h:=case when f.home_user<f.away_user then 21 else 7 end;
 update endzone_private.endzone_season_fixtures set not_before=least(not_before,clock_timestamp()-interval '1 second') where match_id=m;
 fm:=jsonb_build_object('phase','finished','quarter',4,'seconds',0,'playNumber',80,'score',jsonb_build_object('home',h,'away',14));
 perform endzone_private.endzone_capture_match_rosters(m,f.home_user,f.away_user);perform endzone_private.settle_career_franchises(m,f.home_user,f.away_user,fm);
 insert into endzone_private.endzone_registered_match_receipts(match_id,final_match,player_results) values(m,fm,'[]');perform endzone_private.endzone_close_match_rosters(m,false);end$$;
create function pg_temp.play_open(s uuid) returns int language plpgsql as $$declare f record;n int:=0;begin
 for f in select x.match_id from endzone_private.endzone_season_fixtures x where x.season_id=s and not exists(select 1 from endzone_private.endzone_match_rosters r where r.match_id=x.match_id) order by x.round_no,x.match_id loop perform pg_temp.play(f.match_id);n:=n+1;end loop;return n;end$$;
create function pg_temp.league(owner text,others text[],request uuid,fmt text default 'single') returns uuid language plpgsql as $$declare l jsonb;o text;begin
 set local role authenticated;perform pg_temp.be(owner);l:=public.endzone_create_league(request,'League '||left(request::text,8),4,fmt)->'active';
 foreach o in array others loop perform pg_temp.be(o);perform public.endzone_join_league(l->>'inviteCode');end loop;
 perform pg_temp.be(owner);perform public.endzone_start_league((l->>'leagueId')::uuid);reset role;
 return (select season_id from endzone_private.endzone_leagues where league_id=(l->>'leagueId')::uuid);end$$;
create function pg_temp.payroll(u uuid) returns bigint language sql as $$select sum(p.salary_cents)::bigint from public.endzone_roster_players p where p.user_id=u and not exists(select 1 from endzone_private.endzone_contracts c where c.coach_user=u and c.roster_slot=p.slot and c.closed_at is null)$$;

-- 1. The first run opens year 1 for 14 days; repeating changes nothing; nobody has aged.
do $$declare y record;before text;begin
 select md5(string_agg(age::text,',' order by team_id,slot)) into before from endzone_private.endzone_cpu_players;
 perform pg_temp.tick();perform pg_temp.tick();
 select count(*) n,min(year_no) yr,min(ends_at-starts_at) len into y from endzone_private.endzone_world_years;
 if y.n<>1 or y.yr<>1 or y.len<>interval '14 days' then raise exception 'year 1: %',y;end if;
 if before<>(select md5(string_agg(age::text,',' order by team_id,slot)) from endzone_private.endzone_cpu_players) then raise exception 'aged on activation';end if;
 if (select count(*) from endzone_private.endzone_career_notifications where kind='new_year')<>(select count(*) from public.endzone_accounts) then raise exception 'one notice per account';end if;
end$$;
-- 2. A late start is refused when rounds would be under 8 hours apart, and works a year earlier in the calendar.
do $$begin
 perform pg_temp.pass(interval '13 days 4 hours');
 begin perform pg_temp.league('a1',array['a2','a3','a4'],'a4000000-0000-4000-8000-000000000001');raise exception 'late league started';exception when others then if sqlerrm<>'SEASON_WINDOW_TOO_SHORT' then raise;end if;end;
 reset role;perform pg_temp.pass(-interval '13 days 4 hours');
end$$;
-- 3. A full season: closed by the runner, everyone paid once, the contract counted down, the next league waits for the new year.
do $$declare s uuid;cash bigint[];pay bigint[];us uuid[]:=array[pg_temp.uid('a1'),pg_temp.uid('a2'),pg_temp.uid('a3'),pg_temp.uid('a4')];i int;wallet bigint;begin
 s:=pg_temp.league('a1',array['a2','a3','a4'],'a4000000-0000-4000-8000-000000000002');
 if pg_temp.play_open(s)<>6 then raise exception 'regular season';end if;
 perform pg_temp.tick();if pg_temp.play_open(s)<>2 then raise exception 'semi-finals';end if;
 perform pg_temp.tick();
 for i in 1..4 loop cash[i]:=(select coalesce(sum(amount_cents),0) from public.endzone_financial_ledger where user_id=us[i] and kind='salary');pay[i]:=pg_temp.payroll(us[i]);end loop;
 select wallet_cents into wallet from public.endzone_athletes where user_id=pg_temp.uid('a5');
 if exists(select 1 from endzone_private.endzone_league_rollovers where season_id=s) then raise exception 'closed before the final';end if;
 if pg_temp.play_open(s)<>1 then raise exception 'final';end if;
 perform pg_temp.tick();perform pg_temp.tick();
 if not exists(select 1 from endzone_private.endzone_league_rollovers where season_id=s) then raise exception 'not closed: %',(select rollover_error from endzone_private.endzone_league_seasons where season_id=s);end if;
 for i in 1..4 loop if cash[i]-(select sum(amount_cents) from public.endzone_financial_ledger where user_id=us[i] and kind='salary')<>pay[i]+(case when i=2 then 120000000 else 0 end) then raise exception 'team % paid wrong',i;end if;end loop;
 if (select wallet_cents from public.endzone_athletes where user_id=pg_temp.uid('a5'))<>wallet+120000000 or (select paid_seasons from endzone_private.endzone_contracts where contract_id='98000000-0000-4000-8000-0000000000a1')<>1 then raise exception 'athlete salary';end if;
 begin perform pg_temp.league('a1',array['a2'],'a4000000-0000-4000-8000-000000000003');raise exception 'second league in one year';exception when others then if sqlerrm<>'TEAM_WORLD_YEAR_ALREADY_USED' then raise;end if;end;
 reset role;
end$$;
-- 4. New year on the same grid: everybody one year older exactly once.
do $$declare e timestamptz;ages jsonb;begin
 select jsonb_object_agg(team_id||':'||slot,jsonb_build_array(age,health_revision)) into ages from endzone_private.endzone_cpu_players;
 perform pg_temp.pass(interval '14 days 1 hour');select ends_at into e from endzone_private.endzone_world_years;
 perform pg_temp.tick();perform pg_temp.tick();
 if (select count(*) from endzone_private.endzone_world_years)<>2 or (select starts_at from endzone_private.endzone_world_years where year_no=2)<>e or (select ends_at from endzone_private.endzone_world_years where year_no=2)<>e+interval '14 days' then raise exception 'year 2 grid';end if;
 if exists(select 1 from endzone_private.endzone_cpu_players where not (age=(ages->(team_id||':'||slot)->>0)::int+1 and health_revision=(ages->(team_id||':'||slot)->>1)::bigint) and (ages->(team_id||':'||slot)->>0)::int<37) then raise exception 'computer players age by one';end if;
 if (select count(*) from endzone_private.endzone_ai_sponsor_profiles a where a.coach_user=pg_temp.uid('a1') and endzone_private.endzone_ai_age(a.coach_user,a.roster_slot)=a.debut_age+1)<32 then raise exception 'own players age by one';end if;
 set local role authenticated;if (public.endzone_game_year()->>'year')::int<>2 then raise exception 'client year';end if;reset role;
end$$;
-- 5. A team that cannot pay: the athlete in full, its computer players an equal part, no debt, nobody else affected.
--    The bracket is not finished at the end of the year: the year waits and the playoffs are played out.
do $$declare s uuid;u uuid:=pg_temp.uid('a2');owed bigint;wallet bigint;paid bigint;r record;begin
 s:=pg_temp.league('a2',array['a1','a3','a4'],'a4000000-0000-4000-8000-000000000004');
 perform pg_temp.play_open(s);
 perform pg_temp.pass(interval '14 days 2 hours');perform pg_temp.tick();
 if pg_temp.play_open(s)<>2 then raise exception 'late playoffs';end if;perform pg_temp.tick();
 if (select count(*) from endzone_private.endzone_world_years)<>2 then raise exception 'year closed over an unfinished league';end if;
 if (select endzone_private.endzone_league_fixture_deadline(match_id)-not_before from endzone_private.endzone_season_fixtures where season_id=s and playoff_round=2)<>interval '1 hour' then raise exception 'late final deadline';end if;
 owed:=pg_temp.payroll(u);
 select wallet_cents into wallet from public.endzone_athletes where user_id=pg_temp.uid('a5');
 if pg_temp.play_open(s)<>1 then raise exception 'late final';end if;
 update public.endzone_franchises set balance_cents=120000000+owed/3 where user_id=u;
 perform pg_temp.tick();
 if not exists(select 1 from endzone_private.endzone_league_rollovers where season_id=s) then raise exception 'short team blocked: %',(select rollover_error from endzone_private.endzone_league_seasons where season_id=s);end if;
 if (select wallet_cents from public.endzone_athletes where user_id=pg_temp.uid('a5'))<>wallet+120000000 then raise exception 'athlete first';end if;
 if (select closed_at from endzone_private.endzone_contracts where contract_id='98000000-0000-4000-8000-0000000000a1') is null then raise exception 'two-season contract over';end if;
 select total_cents into paid from endzone_private.endzone_ai_payroll_seasons where season_id=s and coach_user=u;
 if paid not between owed/3-60 and owed/3 or (select sum(amount_cents) from endzone_private.endzone_ai_salary_payments where season_id=s and coach_user=u)<>paid then raise exception 'shared payroll % of %',paid,owed;end if;
 if (select balance_cents from public.endzone_franchises where user_id=u) not between 0 and 60 then raise exception 'no debt';end if;
 if exists(select 1 from endzone_private.endzone_ai_salary_payments q join public.endzone_roster_players p on p.user_id=q.coach_user and p.slot=q.roster_slot where q.season_id=s and q.coach_user=u and abs(q.amount_cents-p.salary_cents/3)>1) then raise exception 'equal part';end if;
 if exists(select 1 from endzone_private.endzone_ai_payroll_seasons q where q.season_id=s and q.coach_user<>u and q.total_cents<>pg_temp.payroll(q.coach_user)) then raise exception 'other teams paid in full';end if;
 if (select max(year_no) from endzone_private.endzone_world_years)<>3 then raise exception 'year 3 opens once the league is closed';end if;
 update public.endzone_franchises set balance_cents=100000000000 where user_id=u;
end$$;
-- 6. A league that cannot close keeps its error and holds the year for 3 days at most; it is retried and heals.
do $$declare s uuid;c uuid:=pg_temp.uid('a3');begin
 s:=pg_temp.league('a3',array['a4'],'a4000000-0000-4000-8000-000000000005');
 while not exists(select 1 from endzone_private.endzone_leagues where season_id=s and playoff_status in('complete','skipped')) and pg_temp.play_open(s)>0 loop
  update endzone_private.endzone_season_fixtures set home_revision=home_revision+1 where season_id=s;perform pg_temp.tick();end loop;
 if (select rollover_error from endzone_private.endzone_league_seasons where season_id=s) is distinct from 'CALENDAR_ROSTER_CHANGED' then raise exception 'error kept: %',(select rollover_error from endzone_private.endzone_league_seasons where season_id=s);end if;
 perform pg_temp.pass(interval '15 days');perform pg_temp.tick();if (select max(year_no) from endzone_private.endzone_world_years)<>3 then raise exception 'waits';end if;
 perform pg_temp.pass(interval '3 days');perform pg_temp.tick();if (select max(year_no) from endzone_private.endzone_world_years)<>4 then raise exception 'not forever';end if;
 update endzone_private.endzone_season_fixtures f set home_revision=(select roster_revision from public.endzone_franchises where user_id=f.home_user) where season_id=s;
 perform pg_temp.tick();if (select rollover_error from endzone_private.endzone_league_seasons where season_id=s) is not null or not exists(select 1 from endzone_private.endzone_league_rollovers where season_id=s) then raise exception 'heals';end if;
end$$;
-- 7. After a long outage one year passes, not several, and the grid is kept.
do $$declare e timestamptz;begin
 perform pg_temp.pass(interval '60 days');select ends_at into e from endzone_private.endzone_world_years where year_no=4;perform pg_temp.tick();
 if (select max(year_no) from endzone_private.endzone_world_years)<>5 then raise exception 'one year after an outage';end if;
 if not exists(select 1 from endzone_private.endzone_world_years where year_no=5 and starts_at<=now() and ends_at>now() and mod(extract(epoch from starts_at-e)::bigint,1209600)=0) then raise exception 'grid after an outage';end if;
end$$;
-- 8. Twenty more years, a league every second year. Computer teams stay complete, young enough and near their level.
do $$declare i int;s uuid;r record;t0 jsonb;v int;begin
 for i in 1..20 loop
  if i%2=0 then s:=pg_temp.league('a1',array['a2','a3','a4'],('a4000000-0000-4000-8000-0000000001'||lpad(i::text,2,'0'))::uuid,case when i%4=0 then 'double' else 'single' end);
   while not exists(select 1 from endzone_private.endzone_league_rollovers where season_id=s) loop
    if pg_temp.play_open(s)=0 and exists(select 1 from endzone_private.endzone_league_seasons where season_id=s and rollover_error is not null) then raise exception 'stuck in year %: %',i,(select rollover_error from endzone_private.endzone_league_seasons where season_id=s);end if;
    perform pg_temp.tick();end loop;end if;
  perform pg_temp.pass(interval '14 days');perform pg_temp.tick();
  if (select max(year_no) from endzone_private.endzone_world_years)<>5+i then raise exception 'year % did not open',5+i;end if;
 end loop;
 select count(*) n,min(age) lo,max(age) hi,round(avg(age),1) mean,count(*) filter(where age<24) rookies,count(*) filter(where age>=35) old into r from endzone_private.endzone_cpu_players;
 raise notice 'computer players after 24 turns: %',r;
 if r.lo<19 or r.hi>40 or r.mean not between 26 and 34 or r.rookies=0 then raise exception 'computer ages: %',r;end if;
 if exists(select 1 from endzone_private.endzone_cpu_players group by team_id having count(*)<>32) then raise exception 'complete teams';end if;
 for r in select t.tier,round(avg(p.rating),1) avg from endzone_private.endzone_cpu_teams t join endzone_private.endzone_cpu_players p using(team_id) group by 1 order by 1 loop
  if abs(r.avg-(52+3*r.tier))>4 then raise exception 'level drift: %',r;end if;end loop;
 select count(*) into v from jsonb_array_elements((select payload->'retiring' from endzone_private.endzone_career_notifications where kind='new_year' and recipient_user=pg_temp.uid('a1') order by (payload->>'year')::int desc limit 1));
 if v=0 then raise exception 'veterans want to retire by now';end if;
 if (select sum(jsonb_array_length(payload->'declining')) from endzone_private.endzone_career_notifications where kind='new_year' and recipient_user=pg_temp.uid('a1'))<30 then raise exception 'decline announced once per player';end if;
 perform set_config('request.jwt.claim.sub',pg_temp.uid('a1')::text,true);
 if not exists(select 1 from jsonb_array_elements(public.endzone_ai_retirement_overview()->'candidates') c where (c->>'eligible')::boolean) then raise exception 'coach can confirm a retirement';end if;
end$$;
-- 9. Clients can only read the year.
do $$begin
 if has_function_privilege('anon','public.endzone_game_year()','execute') or not has_function_privilege('authenticated','public.endzone_game_year()','execute') or has_function_privilege('authenticated','endzone_private.endzone_tick_world_year()','execute')
  or has_function_privilege('authenticated','endzone_private.endzone_close_finished_seasons(int)','execute') or has_function_privilege('authenticated','public.endzone_runtime_league_advance(int)','execute') then raise exception 'grants';end if;
end$$;
rollback;
