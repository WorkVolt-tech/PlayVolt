begin;
-- Validate all position templates using the trusted fixture role.
do $$declare pos text;attrs jsonb;begin
 foreach pos in array array['QB','RB','FB','WR','TE','OL','DL','LB','CB','S','K','P'] loop
 attrs:=endzone_private.athlete_base_attributes(pos);
 if (select count(*) from jsonb_each(attrs))<>11 or exists(select 1 from jsonb_each_text(attrs) where value<>'50') then raise exception 'position parity';end if;
 end loop;
end$$;
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
select public.endzone_create_career('athlete','Player A','','#123456','QB',1);
select public.endzone_create_career('athlete','Player B','','#123456','DL',2);
select public.endzone_create_career('athlete','Player C','','#123456','K',3);
do $$declare s jsonb;begin
 s:=public.endzone_athlete_progress(1);
 if (s->>'attributePoints')::int<>20 or (s->'attributes'->>'throwPower')::int<>50 then raise exception 'initial points';end if;
 if public.endzone_allocate_athlete(1,0,'throwPower',5)<>1 then raise exception 'allocation';end if;
 s:=public.endzone_athlete_progress(1);
 if (s->>'attributePoints')::int<>15 or (s->'attributes'->>'throwPower')::int<>55 then raise exception 'allocation persistence';end if;
 begin perform public.endzone_allocate_athlete(1,0,'throwPower',5);raise exception 'expected stale';exception when others then if sqlerrm<>'STALE_PROGRESSION' then raise;end if;end;
 begin perform public.endzone_allocate_athlete(1,1,'tackling',1);raise exception 'expected position gate';exception when others then if sqlerrm<>'INVALID_ATTRIBUTE' then raise;end if;end;
 begin perform public.endzone_allocate_athlete(1,1,'speed',16);raise exception 'expected budget';exception when others then if sqlerrm<>'INSUFFICIENT_POINTS' then raise;end if;end;
 if (public.endzone_athlete_progress(2)->>'attributePoints')::int<>20 then raise exception 'slot isolation';end if;
 begin perform public.endzone_create_career('coach','Coach','Team','#123456','QB',1);raise exception 'expected career lock';exception when others then if sqlerrm<>'CAREER_LOCKED' then raise;end if;end;
 begin perform public.endzone_create_career('athlete','Player D','','#123456','QB',4);raise exception 'expected slot cap';exception when check_violation then null;end;
 begin update public.endzone_athletes set xp=999999;raise exception 'expected denied';exception when insufficient_privilege then null;end;
end$$;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',true);
do $$begin
 if public.endzone_athlete_progress(1) is not null then raise exception 'cross-account read';end if;
 begin perform public.endzone_allocate_athlete(1,1,'speed',1);raise exception 'expected owner denial';exception when others then if sqlerrm<>'ATHLETE_REQUIRED' then raise;end if;end;
end$$;
reset role;
update public.endzone_athletes set attribute_points=100 where user_id='10000000-0000-4000-8000-000000000001' and slot=1;
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
do $$begin
 begin perform public.endzone_allocate_athlete(1,1,'speed',46);raise exception 'expected universal cap';exception when others then if sqlerrm<>'ATTRIBUTE_CAP' then raise;end if;end;
 begin perform public.endzone_allocate_athlete(1,1,'throwPower',46);raise exception 'expected positional cap';exception when others then if sqlerrm<>'ATTRIBUTE_CAP' then raise;end if;end;
end$$;
select set_config('request.jwt.claims','{"is_anonymous":true}',true);
do $$begin
 if public.endzone_athlete_progress(1) is not null then raise exception 'anonymous read';end if;
 begin perform public.endzone_allocate_athlete(1,1,'speed',1);raise exception 'expected anonymous denial';exception when others then if sqlerrm<>'ACCOUNT_REQUIRED' then raise;end if;end;
end$$;
reset role;
do $$begin if has_function_privilege('anon','public.endzone_allocate_athlete(int,bigint,text,int)','execute') then raise exception 'anon grant';end if;end$$;
rollback;
