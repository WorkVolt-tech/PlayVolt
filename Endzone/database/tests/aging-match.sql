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
select public.endzone_apply_team(1,(select (x->>'teamId')::uuid from jsonb_array_elements(public.endzone_recruitment_teams(null)) x where x->>'name'='Team B'),'c1000000-0000-4000-8000-000000000001');
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',true);
select public.endzone_propose_contract('c1000000-0000-4000-8000-000000000001','c2000000-0000-4000-8000-000000000001',0,120000000,3,20000000,'starter');
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
select public.endzone_respond_contract('c1000000-0000-4000-8000-000000000001','c2000000-0000-4000-8000-000000000001','agree');
select public.endzone_sign_contract('c1000000-0000-4000-8000-000000000001','c2000000-0000-4000-8000-000000000001');
reset role;
do $$
declare m uuid:=gen_random_uuid();u uuid:='10000000-0000-4000-8000-000000000002';v uuid:='10000000-0000-4000-8000-000000000003';j jsonb;p jsonb;
begin
 j:=endzone_private.endzone_capture_match_rosters(m,u,v);
 p:=j->'home'->0;
 if (p->>'age')::int is distinct from 22 or p->'attributes'->>'throwAccuracy' is distinct from '50' then raise exception 'human match age / attributes';end if;
 if j is distinct from endzone_private.endzone_capture_match_rosters(m,u,v) then raise exception 'match age replay';end if;
 if exists(select 1 from jsonb_array_elements((j->'home')||(j->'away')) x where (x->>'age')::int is null or (x->>'age')::int not between 19 and 23) then raise exception 'incomplete roster age';end if;
 if has_function_privilege('authenticated','endzone_private.endzone_capture_roster_team(uuid,uuid,text)','execute') or has_function_privilege('anon','endzone_private.endzone_capture_roster_team(uuid,uuid,text)','execute') then raise exception 'unsafe capture grants';end if;
end$$;
rollback;
