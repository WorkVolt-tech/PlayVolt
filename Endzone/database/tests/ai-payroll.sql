-- Run only after full staged AI economy migrations, in disposable PostgreSQL.
begin;
insert into auth.users values ('10000000-0000-4000-8000-000000000003');
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',true);
select public.endzone_create_career('coach','Coach B','Team B','#123456','QB',1);
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000003',true);
select public.endzone_create_career('coach','Coach C','Team C','#123456','QB',1);
reset role;
do $$
declare u uuid:='10000000-0000-4000-8000-000000000002';away uuid:='10000000-0000-4000-8000-000000000003';
 m uuid:=gen_random_uuid();s uuid:=gen_random_uuid();total bigint;before_cash bigint;paid bigint;f jsonb:='{"phase":"finished","quarter":4,"seconds":0,"playNumber":80,"score":{"home":21,"away":14}}';
begin
 if has_function_privilege('authenticated','endzone_private.endzone_complete_ai_payroll(uuid,uuid,uuid)','execute') or has_function_privilege('anon','endzone_private.endzone_complete_ai_payroll(uuid,uuid,uuid)','execute') then raise exception 'unexpected payroll grant';end if;
 begin perform endzone_private.endzone_complete_ai_payroll(u,s,m);raise exception 'expected closing match';exception when others then if sqlerrm<>'CLOSING_MATCH_REQUIRED' then raise;end if;end;
 -- Trusted fixture creates closing-match evidence; calendar itself is not implemented.
 perform endzone_private.endzone_capture_match_rosters(m,u,away);
 perform endzone_private.settle_career_franchises(m,u,away,f);
 insert into endzone_private.endzone_registered_match_receipts(match_id,final_match,player_results) values(m,f,'[]');
 perform endzone_private.endzone_close_match_rosters(m,false);
 select balance_cents into before_cash from public.endzone_franchises where user_id=u;
 select sum(salary_cents) into total from public.endzone_roster_players where user_id=u;
 update public.endzone_franchises set balance_cents=0 where user_id=u;
 begin perform endzone_private.endzone_complete_ai_payroll(u,s,m);raise exception 'expected funds';exception when others then if sqlerrm<>'INSUFFICIENT_RESERVED_CASH' then raise;end if;end;
 if exists(select 1 from endzone_private.endzone_ai_payroll_seasons where coach_user=u) then raise exception 'partial payroll';end if;
 update public.endzone_franchises set balance_cents=before_cash where user_id=u;
 paid:=endzone_private.endzone_complete_ai_payroll(u,s,m);
 if paid<>total or endzone_private.endzone_complete_ai_payroll(u,s,m)<>total then raise exception 'payroll replay';end if;
 if (select balance_cents from public.endzone_franchises where user_id=u)<>before_cash-total then raise exception 'wrong franchise debit';end if;
 if (select sum(wallet_cents) from endzone_private.endzone_ai_sponsor_profiles where coach_user=u)<>total then raise exception 'wrong athlete credits';end if;
 if (select count(*) from endzone_private.endzone_ai_salary_payments where coach_user=u)<>(select count(*) from public.endzone_roster_players where user_id=u) then raise exception 'wrong payment count';end if;
 if (select sum(amount_cents) from public.endzone_financial_ledger where user_id=u and kind='salary')<>-total then raise exception 'ledger mismatch';end if;
 begin perform endzone_private.endzone_complete_ai_payroll(u,gen_random_uuid(),m);raise exception 'expected duplicate match';exception when others then if sqlerrm<>'SEASON_ALREADY_USED' then raise;end if;end;
end$$;
rollback;
