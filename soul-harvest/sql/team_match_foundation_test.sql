-- Run with prerequisite migrations and team_match_foundation.sql in a rollback transaction.
do $test$
declare a jsonb;b jsonb;c jsonb;d jsonb;e jsonb;mid uuid;rid uuid;sid uuid;ta text;tb text;tc text;td text;
begin
 perform set_config('request.jwt.claims','{"role":"anon"}',true);
 perform set_config('request.jwt.claim.sub','',true);
 a:=public.soul_harvest_team_lobby('create',null,1,'Alpha',null);ta:=a->>'guest_token';rid:=(a->>'id')::uuid;sid:=(a->>'you')::uuid;
 begin perform soul_harvest_private.soul_harvest_team_match_start(ta);raise exception 'premature start accepted';exception when raise_exception then if sqlerrm<>'Four online ready players required' then raise;end if;end;
 b:=public.soul_harvest_team_lobby('join',a->>'code',1,'Bravo',null);tb:=b->>'guest_token';
 c:=public.soul_harvest_team_lobby('join',a->>'code',2,'Charlie',null);tc:=c->>'guest_token';
 d:=public.soul_harvest_team_lobby('join',a->>'code',2,'Delta',null);td:=d->>'guest_token';
 perform public.soul_harvest_team_lobby('ready',null,null,null,ta);
 perform public.soul_harvest_team_lobby('ready',null,null,null,tb);
 perform public.soul_harvest_team_lobby('ready',null,null,null,tc);
 perform public.soul_harvest_team_lobby('ready',null,null,null,td);
 begin perform soul_harvest_private.soul_harvest_team_match_start(tb);raise exception 'nonhost start accepted';exception when raise_exception then if sqlerrm<>'Only the host can start' then raise;end if;end;
 mid:=soul_harvest_private.soul_harvest_team_match_start(ta);
 if (select count(*) from soul_harvest_private.soul_harvest_team_fighters where match_id=mid)<>4 then raise exception 'four fighters';end if;
 if (select phase from soul_harvest_private.soul_harvest_team_rooms where id=rid)<>'locked' or soul_harvest_private.soul_harvest_team_match_start(ta)<>mid then raise exception 'lock/idempotency';end if;
 if (select count(*) from soul_harvest_private.soul_harvest_team_opponents(mid,sid))<>2 or exists(select 1 from soul_harvest_private.soul_harvest_team_opponents(mid,sid) o where o.seat_id=(b->>'you')::uuid) then raise exception 'allegiance';end if;
 if soul_harvest_private.soul_harvest_team_match_input(mid,0,array['up','attack'],ta) then raise exception 'countdown input';end if;
 update soul_harvest_private.soul_harvest_team_matches set starts_at=clock_timestamp()-interval '1 second' where id=mid;
 if not soul_harvest_private.soul_harvest_team_match_input(mid,1,array['up','attack','jump'],ta) then raise exception 'direction input';end if;
 if not exists(select 1 from soul_harvest_private.soul_harvest_team_fighters where match_id=mid and seat_id=sid and held=array['up','attack','jump'] and hp=100 and mp=60) then raise exception 'input storage';end if;
 if soul_harvest_private.soul_harvest_team_match_input(mid,1,array['down'],ta) then raise exception 'replay accepted';end if;
 if not soul_harvest_private.soul_harvest_team_match_input(mid,2,array[]::text[],ta) then raise exception 'release input';end if;
 begin perform soul_harvest_private.soul_harvest_team_match_input(mid,3,array['invalid'],ta);raise exception 'invalid accepted';exception when raise_exception then if sqlerrm<>'Invalid input' then raise;end if;end;
 e:=public.soul_harvest_team_lobby('create',null,1,'Outsider',null);
 begin perform soul_harvest_private.soul_harvest_team_match_input(mid,3,array['left'],e->>'guest_token');raise exception 'outsider accepted';exception when raise_exception then if sqlerrm<>'Match membership required' then raise;end if;end;
 if has_table_privilege('anon','soul_harvest_private.soul_harvest_team_fighters','UPDATE') or has_function_privilege('authenticated','soul_harvest_private.soul_harvest_team_match_start(text)','EXECUTE') then raise exception 'private access';end if;
end $test$;
select 13 as checks_passed;
