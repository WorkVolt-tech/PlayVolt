-- Step 138: match pay, sponsor wins against computer teams, goal bonus paid once, no pay for no-contests and forfeits.
begin;
insert into auth.users values ('10000000-0000-4000-8000-0000000000f8') on conflict do nothing;
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-0000000000f8',true);
select public.endzone_create_career('coach','Coach P','Team P','#123456','QB',1);
reset role;
-- One whole match: challenge, prepare, start, settle; returns its ID.
create function pg_temp.play(p_tier int,p_home int,p_away int,p_extra jsonb default '{}') returns uuid language plpgsql as $$
declare u uuid:='10000000-0000-4000-8000-0000000000f8';m uuid;j jsonb;plist jsonb;f jsonb;begin
 m:=(public.endzone_challenge_cpu((select team_id from endzone_private.endzone_cpu_teams where tier=p_tier order by name limit 1),gen_random_uuid())->>'matchId')::uuid;
 if public.endzone_match_rewards(m)->>'status'<>'pending' then raise exception 'pending';end if;
 j:=public.endzone_runtime_prepare(m,u);perform public.endzone_runtime_ack(m,u);
 select jsonb_agg(jsonb_build_object('id',x->>'id','plays',case when (x->>'slot')::int<=11 then 1 else 0 end,
  'health',case when (x->>'slot')::int<=11 then jsonb_set(x->'health',array['lastExposure'],to_jsonb((x->'health'->>'lastExposure')::bigint+1)) else x->'health' end)) into plist
  from jsonb_array_elements((j->'home')||(j->'away')) x;
 f:=jsonb_build_object('phase','finished','quarter',4,'seconds',0,'playNumber',1,'score',jsonb_build_object('home',p_home,'away',p_away))||p_extra;
 if not public.endzone_runtime_settle(m,f,plist) then raise exception 'settle';end if;
 if public.endzone_runtime_settle(m,f,plist) then raise exception 'second settle';end if;
 return m;
end$$;
do $$declare u uuid:='10000000-0000-4000-8000-0000000000f8';b0 bigint;b1 bigint;m uuid;s jsonb;o jsonb;r jsonb;c endzone_private.endzone_sponsor_contracts%rowtype;begin
 if endzone_private.endzone_match_pay_cents(1,1,false)<>9000000 or endzone_private.endzone_match_pay_cents(1,1,true)<>14000000 or endzone_private.endzone_match_pay_cents(1,8,true)<>29000000
  or endzone_private.endzone_match_pay_cents(5,1,false)<=9000000 then raise exception 'amounts';end if;
 select balance_cents into b0 from public.endzone_franchises where user_id=u;
 s:=public.endzone_sponsor_snapshot(0);
 if (s->>'wins')::int<>0 or (s->>'cpuWins')::int<>0 then raise exception 'start %',s;end if;
 -- A loss pays the gate; it is not a win.
 m:=pg_temp.play(1,3,10);select balance_cents into b1 from public.endzone_franchises where user_id=u;
 if b1-b0<>9000000 or (public.endzone_match_rewards(m)->>'cashCents')::bigint<>9000000 or (public.endzone_sponsor_snapshot(0)->>'wins')::int<>0 then raise exception 'loss % %',b0,b1;end if;
 -- Neither a medical no-contest nor a forfeit pays or counts.
 m:=pg_temp.play(1,10,3,'{"medicalNoContest":true}');m:=pg_temp.play(1,2,0,'{"forfeit":{"loser":"away"}}');
 if (select balance_cents from public.endzone_franchises where user_id=u)<>b1 or (public.endzone_match_rewards(m)->>'cashCents')::bigint<>0 or (public.endzone_sponsor_snapshot(0)->>'wins')::int<>0 then raise exception 'unfinished';end if;
 -- A win pays the bonus too, and one more win opens the offers that need one.
 o:=(select x from jsonb_array_elements(public.endzone_sponsor_snapshot(0)->'offers') x where x->>'brand'='gridline');
 if (o->>'eligible')::boolean then raise exception 'too early';end if;
 update public.endzone_franchises set reputation=52 where user_id=u;
 m:=pg_temp.play(8,10,3);
 if (select balance_cents from public.endzone_franchises where user_id=u)-b1<>29000000 then raise exception 'win pay';end if;
 s:=public.endzone_sponsor_snapshot(0);o:=(select x from jsonb_array_elements(s->'offers') x where x->>'brand'='gridline');
 if not (o->>'eligible')::boolean or (s->>'wins')::int<>1 or (s->>'cpuWins')::int<>1 or (s->>'coachWins')::int<>0 then raise exception 'offer %',s;end if;
 -- The goal: two wins during the term, bonus once, league record untouched.
 perform public.endzone_accept_sponsor(0,gen_random_uuid(),'gridline',5000000,null);
 select * into c from endzone_private.endzone_sponsor_contracts where user_id=u;
 if c.objective_progress<>0 or c.objective_target<>2 then raise exception 'old wins do not count for the goal';end if;
 perform pg_temp.play(1,10,3);perform pg_temp.play(1,3,10);
 if (select objective_progress from endzone_private.endzone_sponsor_contracts where user_id=u)<>1 then raise exception 'one win';end if;
 select balance_cents into b0 from public.endzone_franchises where user_id=u;
 perform pg_temp.play(1,10,3);
 if (select balance_cents from public.endzone_franchises where user_id=u)-b0<>14000000+2500000 then raise exception 'goal bonus';end if;
 perform pg_temp.play(1,10,3);
 if (select balance_cents from public.endzone_franchises where user_id=u)-b0<>28000000+2500000 or (select count(*) from endzone_private.endzone_sponsor_bonus_payments where contract_id=c.contract_id)<>1 then raise exception 'bonus once';end if;
 if (select wins+losses from public.endzone_franchises where user_id=u)<>0 then raise exception 'league record';end if;
 -- An earned bonus that could not be paid at the time is paid when the coach opens the page.
 delete from endzone_private.endzone_sponsor_bonus_payments where contract_id=c.contract_id;
 select balance_cents into b0 from public.endzone_franchises where user_id=u;
 perform public.endzone_refresh_sponsors(0);perform public.endzone_refresh_sponsors(0);
 if (select balance_cents from public.endzone_franchises where user_id=u)-b0<>2500000 then raise exception 'late bonus';end if;
 begin insert into endzone_private.endzone_sponsor_objective_matches values(c.contract_id,gen_random_uuid());raise exception 'invented match';exception when others then if sqlerrm<>'MATCH_REQUIRED' then raise;end if;end;
 -- Every balance in the ledger follows from the one before.
 if (select sum(amount_cents) from public.endzone_financial_ledger where user_id=u)<>(select balance_cents from public.endzone_franchises where user_id=u) then raise exception 'ledger';end if;
 -- Paying again changes nothing.
 if endzone_private.endzone_pay_cpu_match(m)<>0 then raise exception 'paid twice';end if;
 if has_function_privilege('authenticated','endzone_private.endzone_pay_cpu_match(uuid)','execute') or has_function_privilege('anon','endzone_private.endzone_pay_cpu_match(uuid)','execute') then raise exception 'grants';end if;
end$$;
rollback;
