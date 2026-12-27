-- Step 107: the coach releases a real athlete himself (quote, confirm, retry, guards).
begin;
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',true);
select public.endzone_create_career('coach','Coach B','Team B','#123456','QB',1);
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
select public.endzone_create_career('athlete','Player A','','#123456','QB',1);
select public.endzone_list_free_agent(1,100000000,true);
select public.endzone_apply_team(1,(select (x->>'teamId')::uuid from jsonb_array_elements(public.endzone_recruitment_teams(null)) x where x->>'name'='Team B'),'b7000000-0000-4000-8000-000000000001');
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',true);
select public.endzone_propose_contract('b7000000-0000-4000-8000-000000000001','b7100000-0000-4000-8000-000000000001',0,120000000,3,20000000,'starter');
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
select public.endzone_respond_contract('b7000000-0000-4000-8000-000000000001','b7100000-0000-4000-8000-000000000001','agree');
select public.endzone_sign_contract('b7000000-0000-4000-8000-000000000001','b7100000-0000-4000-8000-000000000001');
-- The athlete cannot release himself through the coach call.
do $$begin begin perform public.endzone_coach_release_quote('b7100000-0000-4000-8000-000000000001');raise exception 'expected coach only';exception when others then if sqlerrm<>'CONTRACT_REQUIRED' then raise;end if;end;end$$;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',true);
do $$declare c uuid:='b7100000-0000-4000-8000-000000000001';q jsonb;r jsonb;begin
 q:=public.endzone_coach_release_quote(c);
 if not (q->>'allowed')::boolean or (q->>'severanceCents')::bigint<>360000000 or (q->>'seasonsLeft')::int<>3 or q->>'athlete'<>'Player A' then raise exception 'quote: %',q;end if;
 begin perform public.endzone_coach_release(c,1);raise exception 'expected stale';exception when others then if sqlerrm<>'STALE_QUOTE' then raise;end if;end;
 if (public.endzone_coach_release_quote(c)->>'allowed')::boolean is not true then raise exception 'stale call changed nothing';end if;
 r:=public.endzone_coach_release(c,360000000);
 if not (r->>'released')::boolean or (r->>'severanceCents')::bigint<>360000000 then raise exception 'release: %',r;end if;
 if public.endzone_coach_release(c,360000000)<>r then raise exception 'retry';end if;
 begin perform public.endzone_coach_release(c,1);raise exception 'expected conflict';exception when others then if sqlerrm<>'REQUEST_CONFLICT' then raise;end if;end;
 q:=public.endzone_coach_release_quote(c);
 if (q->>'allowed')::boolean or q->>'reason'<>'CONTRACT_CLOSED' then raise exception 'closed quote: %',q;end if;
 if exists(select 1 from jsonb_array_elements(public.endzone_roster_snapshot()->'players') x where (x->>'human')::boolean) then raise exception 'spot back to a computer player';end if;
end$$;
reset role;
do $$begin
 if (select wallet_cents from public.endzone_athletes where user_id='10000000-0000-4000-8000-000000000001' and slot=1)<>380000000 then raise exception 'severance paid to the athlete';end if;
 if not exists(select 1 from endzone_private.endzone_career_notifications where kind='release_paid') or not exists(select 1 from endzone_private.endzone_career_notifications where kind='contract_closed') then raise exception 'notices';end if;
 if has_function_privilege('anon','public.endzone_coach_release(uuid,bigint)','execute') or has_function_privilege('anon','public.endzone_coach_release_quote(uuid)','execute') then raise exception 'anon grant';end if;
end$$;
rollback;
