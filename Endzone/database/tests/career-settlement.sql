begin;
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
select public.endzone_create_career('coach','Coach A','Team A','#123456','QB',1);
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',true);
select public.endzone_create_career('coach','Coach B','Team B','#123456','QB',1);
do $$begin begin perform endzone_private.settle_career_franchises(gen_random_uuid(),auth.uid(),auth.uid(),'{}');raise exception 'expected denied';exception when insufficient_privilege then null;end;end$$;
reset role;
do $$
declare h uuid:='10000000-0000-4000-8000-000000000001';a uuid:='10000000-0000-4000-8000-000000000002';m uuid:='80000000-0000-4000-8000-000000000001';m2 uuid:='80000000-0000-4000-8000-000000000002';f jsonb:='{"phase":"finished","quarter":4,"seconds":0,"playNumber":80,"score":{"home":21,"away":14}}';
begin
 begin perform endzone_private.settle_career_franchises(m,h,a,jsonb_set(f,array['phase'],'"overtime-pending"'));raise exception 'expected invalid';exception when others then if sqlerrm<>'INVALID_FINAL_MATCH' then raise;end if;end;
 if not endzone_private.settle_career_franchises(m,h,a,f) then raise exception 'settlement';end if;
 if endzone_private.settle_career_franchises(m,h,a,f) then raise exception 'duplicate';end if;
 begin perform endzone_private.settle_career_franchises(m,a,h,f);raise exception 'expected conflict';exception when others then if sqlerrm<>'MATCH_CONFLICT' then raise;end if;end;
 if (select count(*) from public.endzone_franchise_results where match_id=m)<>2 then raise exception 'not atomic';end if;
 if not exists(select 1 from public.endzone_franchises where user_id=h and wins=1 and xp=350 and balance_cents=10000000000) or not exists(select 1 from public.endzone_franchises where user_id=a and losses=1 and xp=150 and balance_cents=10000000000) then raise exception 'result mismatch';end if;
 -- Simulate an inconsistent old partial receipt; all new writes must roll back.
 perform endzone_private.settle_franchise_match(a,m2,14,21);
 begin perform endzone_private.settle_career_franchises(m2,h,a,f);raise exception 'expected partial';exception when others then if sqlerrm<>'PARTIAL_SETTLEMENT' then raise;end if;end;
 if exists(select 1 from public.endzone_franchise_results where user_id=h and match_id=m2) or exists(select 1 from endzone_private.endzone_career_settlements where match_id=m2) then raise exception 'partial transaction persisted';end if;
end$$;
do $$begin if has_function_privilege('authenticated','endzone_private.settle_career_franchises(uuid,uuid,uuid,jsonb)','execute') or has_function_privilege('anon','endzone_private.settle_career_franchises(uuid,uuid,uuid,jsonb)','execute') then raise exception 'unexpected grant';end if;end$$;
rollback;
