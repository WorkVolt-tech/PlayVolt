begin;
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
do $$declare opt jsonb;bad int;begin
 opt:=public.endzone_rookie_age_options();
 if opt is distinct from '{"minAge":19,"maxAge":23,"defaultAge":22}'::jsonb then raise exception 'rookie choices';end if;
 foreach bad in array array[18,24,null]::int[] loop
  begin perform public.endzone_create_rookie_athlete('Invalid','QB',1,bad,191,100,12,'lean','short','#a56e49','pocket');raise exception 'expected invalid age';exception when others then if sqlerrm<>'INVALID_ROOKIE_AGE' then raise;end if;end;
 end loop;
 begin perform public.endzone_create_rookie_athlete('Invalid','QB',1,19,150,100,12,'lean','short','#a56e49','pocket');raise exception 'expected invalid profile';exception when others then if sqlerrm<>'INVALID_SIZE' then raise;end if;end;
 if exists(select 1 from public.endzone_accounts) then raise exception 'invalid request created account';end if;
end$$;
select public.endzone_create_rookie_athlete('Young Rookie','QB',1,19,191,100,12,'lean','braids','#794b36','mobile');
select public.endzone_create_rookie_athlete('Older Rookie','QB',2,23,191,100,13,'lean','short','#a56e49','pocket');
select public.endzone_create_career('athlete','Legacy Rookie','','#123456','QB',3);
do $$declare p jsonb;q jsonb;a jsonb;b jsonb;begin
 a:=public.endzone_career_age_snapshot(1,false);b:=public.endzone_career_age_snapshot(2,false);
 if (a->>'age')::int<>19 or (a->>'debutAge')::int<>19 or (a->>'debutYear')::int<>1 or (b->>'age')::int<>23 or (public.endzone_career_age_snapshot(3,false)->>'age')::int<>22 then raise exception 'starting age';end if;
 p:=public.endzone_athlete_progress(1);q:=public.endzone_athlete_progress(2);
 if p->'attributes' is distinct from q->'attributes' or p->'attributePoints' is distinct from q->'attributePoints' or p->'xp' is distinct from q->'xp' or p->'potential' is distinct from q->'potential' then raise exception 'unequal rookie budget';end if;
 if public.endzone_athlete_profile(1)->>'hair'<>'braids' or public.endzone_athlete_profile(1)->>'jersey'<>'12' then raise exception 'profile not persisted';end if;
 begin perform public.endzone_create_rookie_athlete('Overwrite','QB',1,23,191,100,12,'lean','short','#a56e49','pocket');raise exception 'expected conflict';exception when unique_violation then null;end;
 if (public.endzone_career_age_snapshot(1,false)->>'age')::int<>19 then raise exception 'age overwritten';end if;
 begin update public.endzone_athletes set debut_age=23 where slot=1;raise exception 'expected write denial';exception when insufficient_privilege then null;end;
 if (public.endzone_physical_training_snapshot(1)->>'growthUnits')::int<>125 then raise exception 'age did not reach workout authority';end if;
end$$;
reset role;
-- Test-only calendar advance. The production workflow advances through world-year settlement.
insert into endzone_private.endzone_world_years(year_no,starts_at,ends_at) values(2,now()-interval '1 hour',now()+interval '1 day');
set local role authenticated;
do $$begin
 if (public.endzone_career_age_snapshot(1,false)->>'age')::int<>20 or (public.endzone_career_age_snapshot(2,false)->>'age')::int<>24 or (public.endzone_career_age_snapshot(3,false)->>'age')::int<>23 then raise exception 'existing career age advance';end if;
 if (public.endzone_physical_training_snapshot(2)->>'growthUnits')::int<>100 then raise exception 'new prime age not reflected in training';end if;
end$$;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',true);
do $$begin
 begin perform public.endzone_career_age_snapshot(1,false);raise exception 'expected ownership denial';exception when others then if sqlerrm<>'ATHLETE_REQUIRED' then raise;end if;end;
end$$;
select public.endzone_create_rookie_athlete('New Year Rookie','WR',1,21,185,90,15,'lean','short','#a56e49','deep-route');
do $$begin
 if (public.endzone_career_age_snapshot(1,false)->>'age')::int<>21 or (public.endzone_career_age_snapshot(1,false)->>'debutYear')::int<>2 then raise exception 'new athlete inherited earlier years';end if;
end$$;
select set_config('request.jwt.claims','{"is_anonymous":true}',true);
do $$begin
 if public.endzone_rookie_age_options() is not null then raise exception 'anonymous options';end if;
 begin perform public.endzone_create_rookie_athlete('Guest','WR',2,20,185,90,12,'lean','short','#a56e49','deep-route');raise exception 'expected account denial';exception when others then if sqlerrm<>'ACCOUNT_REQUIRED' then raise;end if;end;
end$$;
reset role;
do $$begin
 if has_function_privilege('anon','public.endzone_create_rookie_athlete(text,text,int,int,int,int,int,text,text,text,text)','execute') or has_function_privilege('anon','public.endzone_rookie_age_options()','execute') then raise exception 'unsafe grants';end if;
end$$;
rollback;
