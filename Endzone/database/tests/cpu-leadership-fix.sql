-- Step 108d: both sides of a computer match snapshot carry a valid leadership profile.
begin;
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',true);
select public.endzone_create_career('coach','Coach B','Team B','#123456','QB',1);
reset role;
do $$declare t uuid;m uuid;j jsonb;begin
 select team_id into t from endzone_private.endzone_cpu_teams where tier=8 limit 1;
 insert into endzone_private.endzone_cpu_matches(coach_user,team_id,request_id) values('10000000-0000-4000-8000-000000000002',t,gen_random_uuid()) returning match_id into m;
 j:=public.endzone_runtime_prepare(m,'10000000-0000-4000-8000-000000000002');
 if (j->'leadership'->'away'->'attributes'->>'leadership')::int<>80 or j->'leadership'->'home'->'attributes'->>'leadership' is null or jsonb_typeof(j->'leadership'->'away'->'skills')<>'object' then raise exception 'leadership: %',j->'leadership';end if;
end$$;
rollback;
