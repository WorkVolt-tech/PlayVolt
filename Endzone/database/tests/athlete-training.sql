begin;
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
select public.endzone_create_career('athlete','Player A','','#123456','QB',1);
select public.endzone_create_career('athlete','Player B','','#123456','WR',2);
do $$declare s jsonb;begin
 s:=public.endzone_athlete_progress(1);
 if (s->>'potential')::int<>75 or s->>'trait' is not null then raise exception 'unfair starting potential';end if;
 perform public.endzone_choose_athlete_trait(1,0,'Workhorse');
 begin perform public.endzone_choose_athlete_trait(1,1,'Quick Learner');raise exception 'expected locked';exception when others then if sqlerrm<>'TRAIT_LOCKED' then raise;end if;end;
 if public.endzone_complete_film_study(1,1,'60000000-0000-4000-8000-000000000001')<>50 then raise exception 'training reward';end if;
 if public.endzone_complete_film_study(1,1,'60000000-0000-4000-8000-000000000001')<>50 then raise exception 'retry result';end if;
 if (select xp from public.endzone_athletes where slot=1)<>50 or (select count(*) from public.endzone_athlete_training)<>1 then raise exception 'duplicate reward';end if;
 begin perform public.endzone_complete_film_study(1,2,'60000000-0000-4000-8000-000000000002');raise exception 'expected cooldown';exception when others then if sqlerrm<>'TRAINING_COOLDOWN' then raise;end if;end;
 if (public.endzone_athlete_progress(2)->>'xp')::int<>0 then raise exception 'slot isolation';end if;
 begin update public.endzone_athlete_training set awarded_xp=50;raise exception 'expected denied';exception when insufficient_privilege then null;end;
end$$;
reset role;
update public.endzone_athletes set last_film_study_at=now()-interval '25 hours' where user_id='10000000-0000-4000-8000-000000000001' and slot=1;
set local role authenticated;
do $$declare s jsonb;begin
 perform public.endzone_complete_film_study(1,2,'60000000-0000-4000-8000-000000000002');
 s:=public.endzone_athlete_progress(1);
 if (s->>'level')::int<>2 or (s->>'xp')::int<>100 or (s->>'attributePoints')::int<>25 or (s->>'skillPoints')::int<>2 then raise exception 'level reward';end if;
end$$;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',true);
do $$begin
 if (select count(*) from public.endzone_athlete_training)<>0 then raise exception 'RLS';end if;
 begin perform public.endzone_complete_film_study(1,3,'60000000-0000-4000-8000-000000000003');raise exception 'expected owner denial';exception when others then if sqlerrm<>'ATHLETE_REQUIRED' then raise;end if;end;
end$$;
reset role;
do $$begin if has_function_privilege('anon','public.endzone_complete_film_study(int,bigint,uuid)','execute') then raise exception 'anonymous grant';end if;end$$;
rollback;
