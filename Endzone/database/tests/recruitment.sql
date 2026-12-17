begin;
insert into auth.users values ('10000000-0000-4000-8000-000000000003');
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
select public.endzone_create_career('athlete','Player A','','#123456','QB',1);
select public.endzone_create_career('athlete','Player B','','#123456','WR',2);
select public.endzone_list_free_agent(1,100000000,true);
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',true);
select public.endzone_create_career('coach','Coach B','Team B','#123456','QB',1);
do $$declare m jsonb;begin
 m:=public.endzone_recruitment_market('QB',null);
 if jsonb_array_length(m)<>1 or m->0->>'name'<>'Player A' or m->0 ? 'user_id' or m->0 ? 'health' then raise exception 'market privacy';end if;
 if jsonb_array_length(public.endzone_recruitment_market('WR',null))<>0 then raise exception 'position filter';end if;
 if jsonb_array_length(public.endzone_recruitment_market(null,(m->0->>'listingId')::uuid))<>0 then raise exception 'cursor';end if;
 if jsonb_array_length(public.endzone_recruitment_inbox(null)->'applications')<>0 then raise exception 'initial inbox';end if;
end$$;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
do $$declare t uuid;req uuid:='90000000-0000-4000-8000-000000000001';begin
 t:=(public.endzone_recruitment_teams(null)->0->>'teamId')::uuid;
 if public.endzone_apply_team(1,t,req)<>req or public.endzone_apply_team(1,t,req)<>req then raise exception 'application replay';end if;
 if jsonb_array_length(public.endzone_recruitment_inbox(1)->'applications')<>1 then raise exception 'duplicate application';end if;
 begin perform public.endzone_apply_team(2,t,gen_random_uuid());raise exception 'expected listing required';exception when others then if sqlerrm<>'LISTING_REQUIRED' then raise;end if;end;
 begin perform public.endzone_resolve_application(req,'reject');raise exception 'expected denied';exception when others then if sqlerrm<>'APPLICATION_REQUIRED' then raise;end if;end;
end$$;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000003',true);
select public.endzone_create_career('coach','Coach C','Team C','#123456','QB',1);
do $$begin
 if jsonb_array_length(public.endzone_recruitment_inbox(null)->'applications')<>0 then raise exception 'inbox leak';end if;
 begin perform public.endzone_resolve_application('90000000-0000-4000-8000-000000000001','reject');raise exception 'expected denied';exception when others then if sqlerrm<>'APPLICATION_REQUIRED' then raise;end if;end;
end$$;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',true);
do $$begin
 if (public.endzone_recruitment_inbox(null)->'applications'->0->>'salaryCents')::bigint<>100000000 then raise exception 'salary snapshot';end if;
 perform public.endzone_resolve_application('90000000-0000-4000-8000-000000000001','reject');
 if public.endzone_recruitment_inbox(null)->'applications'->0->>'status'<>'rejected' then raise exception 'reject';end if;
end$$;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
select public.endzone_list_free_agent(1,150000000,false);
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',true);
do $$begin if jsonb_array_length(public.endzone_recruitment_market(null,null))<>0 then raise exception 'unlisted athlete visible';end if;end$$;
select set_config('request.jwt.claims','{"is_anonymous":true}',true);
do $$begin begin perform public.endzone_recruitment_market(null,null);raise exception 'expected denied';exception when others then if sqlerrm<>'ACCOUNT_REQUIRED' then raise;end if;end;end$$;
reset role;
do $$begin if has_table_privilege('authenticated','endzone_private.endzone_applications','select') or has_function_privilege('anon','public.endzone_recruitment_market(text,uuid)','execute') then raise exception 'unexpected grant';end if;end$$;
rollback;
