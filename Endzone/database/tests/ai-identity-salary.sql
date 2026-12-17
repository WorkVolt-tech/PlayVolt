begin;
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',true);
select public.endzone_create_career('coach','Coach B','Team B','#123456','QB',1);
do $$declare j jsonb:=public.endzone_roster_snapshot();begin
 if jsonb_array_length(j->'players')<>32 then raise exception 'roster size';end if;
 if (select count(distinct x->>'name') from jsonb_array_elements(j->'players') x)<>32 then raise exception 'duplicate generated name';end if;
 if (select count(distinct x->>'skinTone') from jsonb_array_elements(j->'players') x)<>6 then raise exception 'skin tone variation';end if;
 if exists(select 1 from jsonb_array_elements(j->'players') x where (x->>'salaryCents')::bigint<>(x->>'marketSalaryCents')::bigint or (x->>'salaryCents')::bigint>=15000000) then raise exception 'rookie salary';end if;
end$$;
reset role;
do $$begin
 if endzone_private.endzone_ai_market_salary('QB',65,0)<>11100000 or endzone_private.endzone_ai_market_salary('QB',65,20)<=endzone_private.endzone_ai_market_salary('QB',65,0) then raise exception 'market formula';end if;
end$$;
rollback;
