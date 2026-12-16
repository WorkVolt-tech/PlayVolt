begin;
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
select public.endzone_create_career('coach','Coach A','Team A','#123456','QB',1);
do $$declare snap jsonb; rev bigint;begin
 snap:=public.endzone_roster_snapshot();
 if jsonb_array_length(snap->'players')<>32 then raise exception 'roster size';end if;
 if (select sum(salary_cents) from public.endzone_roster_players)<>1950000000 then raise exception 'payroll mismatch';end if;
 if (snap->>'revision')::int<>0 then raise exception 'initial revision';end if;
 rev:=public.endzone_move_roster_depth(2,1,0);
 if rev<>1 or (select depth from public.endzone_roster_players where slot=2)<>1 or (select depth from public.endzone_roster_players where slot=1)<>2 then raise exception 'depth failure';end if;
 begin perform public.endzone_move_roster_depth(2,1,0);raise exception 'expected stale';exception when others then if sqlerrm<>'STALE_ROSTER' then raise;end if;end;
 begin perform public.endzone_move_roster_depth(2,3,1);raise exception 'expected invalid';exception when others then if sqlerrm<>'INVALID_DEPTH' then raise;end if;end;
 begin update public.endzone_roster_players set salary_cents=0;raise exception 'expected denied';exception when insufficient_privilege then null;end;
end$$;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',true);
select public.endzone_create_career('coach','Coach B','Team B','#123456','QB',1);
do $$begin
 if (select count(*) from public.endzone_roster_players)<>32 then raise exception 'RLS';end if;
 if (select depth from public.endzone_roster_players where slot=2)<>2 then raise exception 'cross account mutation';end if;
 if (public.endzone_roster_snapshot()->>'revision')::int<>0 then raise exception 'cross account revision';end if;
 begin perform endzone_private.seed_roster('10000000-0000-4000-8000-000000000001');raise exception 'expected seed denied';exception when insufficient_privilege then null;end;
end$$;
select set_config('request.jwt.claims','{"is_anonymous":true}',true);
do $$begin
 if (select count(*) from public.endzone_roster_players)<>0 then raise exception 'anonymous RLS';end if;
 begin perform public.endzone_move_roster_depth(2,1,0);raise exception 'expected anonymous denied';exception when others then if sqlerrm<>'ACCOUNT_REQUIRED' then raise;end if;end;
end$$;
reset role;
do $$begin
 if has_function_privilege('anon','public.endzone_move_roster_depth(int,int,bigint)','execute') then raise exception 'anonymous grant';end if;
 if (select count(*) from public.endzone_roster_players)<>64 then raise exception 'duplicate roster';end if;
end$$;
rollback;
