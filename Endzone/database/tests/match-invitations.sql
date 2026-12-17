begin;
insert into auth.users values ('10000000-0000-4000-8000-000000000003');
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
select public.endzone_create_career('coach','Coach A','Team A','#123456','QB',1);
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',true);
select public.endzone_create_career('coach','Coach B','Team B','#123456','QB',1);
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000003',true);
select public.endzone_create_career('coach','Coach C','Team C','#123456','QB',1);
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
do $$declare i uuid:='e1000000-0000-4000-8000-000000000001';dst uuid;begin
 dst:=(select (x->>'teamId')::uuid from jsonb_array_elements(public.endzone_trade_teams(null)) x where x->>'name'='Team B');
 if public.endzone_invite_coach(dst,i)<>i or public.endzone_invite_coach(dst,i)<>i then raise exception 'retry';end if;
 begin perform public.endzone_respond_match_invitation(i,'accept');raise exception 'expected consent';exception when others then if sqlerrm<>'RESPONSE_NOT_ALLOWED' then raise;end if;end;
 begin perform public.endzone_invite_coach(dst,gen_random_uuid());raise exception 'expected pending';exception when others then if sqlerrm<>'INVITATION_PENDING' then raise;end if;end;
 begin perform endzone_private.endzone_prepare_accepted_match(i);raise exception 'expected denied';exception when insufficient_privilege then null;end;end;
end$$;
reset role;
do $$begin begin perform endzone_private.endzone_prepare_accepted_match('e1000000-0000-4000-8000-000000000001');raise exception 'expected consent';exception when others then if sqlerrm<>'MATCH_NOT_ACCEPTED' then raise;end if;end;end$$;
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000003',true);
do $$begin
 if jsonb_array_length(public.endzone_match_invitation_inbox())<>0 then raise exception 'inbox leak';end if;
 begin perform public.endzone_respond_match_invitation('e1000000-0000-4000-8000-000000000001','accept');raise exception 'expected denied';exception when others then if sqlerrm<>'INVITATION_REQUIRED' then raise;end if;end;
end$$;
select public.endzone_invite_coach((select (x->>'teamId')::uuid from jsonb_array_elements(public.endzone_trade_teams(null)) x where x->>'name'='Team B'),'e1000000-0000-4000-8000-000000000002');
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',true);
select public.endzone_respond_match_invitation('e1000000-0000-4000-8000-000000000001','accept');
select public.endzone_respond_match_invitation('e1000000-0000-4000-8000-000000000001','accept');
do $$begin
 begin perform public.endzone_respond_match_invitation('e1000000-0000-4000-8000-000000000002','accept');raise exception 'expected reserved match';exception when others then if sqlerrm<>'MATCH_ALREADY_ACCEPTED' then raise;end if;end;
end$$;
reset role;
do $$declare i uuid:='e1000000-0000-4000-8000-000000000001';j jsonb;begin
 if exists(select 1 from endzone_private.endzone_match_roster_locks) then raise exception 'premature locks';end if;
 j:=endzone_private.endzone_prepare_accepted_match(i);
 if j<>endzone_private.endzone_prepare_accepted_match(i) or jsonb_array_length(j->'home')<>32 or (select count(*) from endzone_private.endzone_match_roster_locks where match_id=i)<>2 then raise exception 'initialization retry';end if;
 if exists(select 1 from endzone_private.endzone_career_settlements where match_id=i) then raise exception 'premature reward';end if;
 perform endzone_private.endzone_close_match_rosters(i,true);
 begin perform endzone_private.endzone_prepare_accepted_match(i);raise exception 'expected closed';exception when others then if sqlerrm<>'MATCH_CLOSED' then raise;end if;end;
end$$;
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',true);
select public.endzone_respond_match_invitation('e1000000-0000-4000-8000-000000000002','accept');
do $$begin if not exists(select 1 from jsonb_array_elements(public.endzone_match_invitation_inbox()) x where x->>'status'='aborted') then raise exception 'history';end if;end$$;
reset role;
update endzone_private.endzone_match_invitations set expires_at=clock_timestamp()-interval '1 second' where invitation_id='e1000000-0000-4000-8000-000000000002';
do $$begin
 begin perform endzone_private.endzone_prepare_accepted_match('e1000000-0000-4000-8000-000000000002');raise exception 'expected expiry';exception when others then if sqlerrm<>'INVITATION_CLOSED' then raise;end if;end;
 if has_table_privilege('authenticated','endzone_private.endzone_match_invitations','select') or has_function_privilege('authenticated','endzone_private.endzone_prepare_accepted_match(uuid)','execute') or has_function_privilege('anon','public.endzone_match_invitation_inbox()','execute') then raise exception 'unexpected grant';end if;
end$$;
rollback;
