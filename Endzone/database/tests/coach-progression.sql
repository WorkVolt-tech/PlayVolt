-- Disposable PostgreSQL assertions. No production users or data.
begin;
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
select public.endzone_create_career('coach','Coach A','Team A','#123456','QB',1);
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',true);
select public.endzone_create_career('coach','Coach B','Team B','#123456','QB',1);
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
do $$ declare result jsonb; begin
 if (select count(*) from public.endzone_coaches)<>1 then raise exception 'RLS failure'; end if;
 result:=public.endzone_allocate_coach('20000000-0000-4000-8000-000000000001','attribute','finance',5);
 if (result->>'attributePoints')::int<>15 or (result->'attributes'->>'finance')::int<>55 then raise exception 'attribute allocation failure'; end if;
 result:=public.endzone_allocate_coach('20000000-0000-4000-8000-000000000001','attribute','finance',5);
 if (result->>'attributePoints')::int<>15 then raise exception 'duplicate spend'; end if;
 begin perform public.endzone_allocate_coach('20000000-0000-4000-8000-000000000001','attribute','finance',6);raise exception 'expected conflict'; exception when others then if sqlerrm<>'REQUEST_CONFLICT' then raise; end if;end;
 begin perform public.endzone_allocate_coach('20000000-0000-4000-8000-000000000002','attribute','finance',16);raise exception 'expected insufficient points'; exception when others then if sqlerrm<>'INSUFFICIENT_POINTS' then raise;end if;end;
 begin perform public.endzone_allocate_coach('20000000-0000-4000-8000-000000000002','skill','Salary Architect',1);raise exception 'expected skill lock'; exception when others then if sqlerrm<>'SKILL_LOCKED' then raise;end if;end;
 begin perform public.endzone_allocate_coach('20000000-0000-4000-8000-000000000002','specialization','mentor',1);raise exception 'expected specialization lock'; exception when others then if sqlerrm<>'SPECIALIZATION_LOCKED' then raise;end if;end;
 begin update public.endzone_coaches set xp=999999;raise exception 'expected permission denial'; exception when insufficient_privilege then null;end;
end $$;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',true);
do $$ begin if (select attribute_points from public.endzone_coaches)<>20 then raise exception 'other account mutated';end if;end $$;
select set_config('request.jwt.claims','{"is_anonymous":true}',true);
do $$ begin begin perform public.endzone_allocate_coach('20000000-0000-4000-8000-000000000003','attribute','finance',1);raise exception 'expected anonymous denial';exception when others then if sqlerrm<>'ACCOUNT_REQUIRED' then raise;end if;end;end $$;
reset role;
-- Simulate an authorized server grant solely in the disposable fixture.
update public.endzone_coaches set level=60,xp=219480,skill_points=118 where user_id='10000000-0000-4000-8000-000000000001';
set local role authenticated;
select set_config('request.jwt.claims','{}',true);
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
do $$ declare result jsonb;begin
 perform public.endzone_allocate_coach('30000000-0000-4000-8000-000000000001','skill','Budget Planner',1);
 result:=public.endzone_allocate_coach('30000000-0000-4000-8000-000000000002','skill','Salary Architect',1);
 if (result->'skills'->>'Salary Architect')::int<>1 then raise exception 'skill failure';end if;
 result:=public.endzone_allocate_coach('30000000-0000-4000-8000-000000000003','specialization','mentor',1);
 if (result->>'specializationRank')::int<>1 then raise exception 'specialization failure';end if;
 begin perform public.endzone_allocate_coach('30000000-0000-4000-8000-000000000004','specialization','executive',1);raise exception 'expected path lock';exception when others then if sqlerrm<>'INVALID_PATH' then raise;end if;end;
end $$;
reset role;
do $$ begin if has_function_privilege('anon','public.endzone_allocate_coach(uuid,text,text,int)','execute') then raise exception 'anonymous executable';end if;end $$;
rollback;
