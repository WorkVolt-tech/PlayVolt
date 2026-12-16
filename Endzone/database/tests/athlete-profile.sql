begin;
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
do $$begin
 begin perform public.endzone_create_custom_athlete('Bad','QB',1,150,95,1,'lean','short','#a56e49','pocket');raise exception 'expected invalid';exception when others then if sqlerrm<>'INVALID_SIZE' then raise;end if;end;
 if exists(select 1 from public.endzone_accounts) then raise exception 'invalid request created career';end if;
end$$;
select public.endzone_create_custom_athlete('Player A','QB',1,190,100,12,'lean','braids','#794b36','mobile');
select public.endzone_create_career('athlete','Player B','','#123456','OL',2);
do $$declare p jsonb;begin
 p:=public.endzone_athlete_profile(1);
 if (p->>'heightCm')::int<>190 or (p->>'jersey')::int<>12 or p->>'style'<>'mobile' or p->>'hair'<>'braids' then raise exception 'profile persistence';end if;
 if (public.endzone_athlete_progress(1)->>'attributePoints')::int<>20 then raise exception 'budget';end if;
 p:=public.endzone_athlete_profile(2);
 if (p->>'weightKg')::int<>145 or p->>'style'<>'pass-protection' then raise exception 'legacy defaults';end if;
 begin perform public.endzone_create_custom_athlete('Bad','QB',3,190,100,12,'lean','short','#a56e49','run-blocking');raise exception 'expected invalid';exception when others then if sqlerrm<>'INVALID_PRESET' then raise;end if;end;
 if public.endzone_athlete_profile(3) is not null then raise exception 'invalid profile created athlete';end if;
 begin update public.endzone_athletes set weight_kg=200;raise exception 'expected denied';exception when insufficient_privilege then null;end;
end$$;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',true);
do $$begin if public.endzone_athlete_profile(1) is not null then raise exception 'ownership';end if;end$$;
select set_config('request.jwt.claims','{"is_anonymous":true}',true);
do $$begin begin perform public.endzone_create_custom_athlete('Bad','QB',1,190,100,12,'lean','short','#a56e49','mobile');raise exception 'expected denied';exception when others then if sqlerrm<>'ACCOUNT_REQUIRED' then raise;end if;end;end$$;
reset role;
do $$begin if has_function_privilege('anon','public.endzone_create_custom_athlete(text,text,int,int,int,int,text,text,text,text)','execute') then raise exception 'unexpected grant';end if;end$$;
rollback;
