begin;
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
select public.endzone_create_career('coach','Coach A','Team A','#ffffff','QB',1);
do $$declare b jsonb;begin
 b:=public.endzone_branding_snapshot();
 if b->>'away'='#ffffff' or (b->>'revision')::int<>0 then raise exception 'default branding';end if;
 if public.endzone_save_branding(0,'Comets','#123456','#071525','#ffffff','bolt','stripe','Comet Field','urban')<>1 then raise exception 'save failed';end if;
 b:=public.endzone_branding_snapshot();
 if b->>'name'<>'Comets' or b->>'emblem'<>'bolt' or b->>'stadium'<>'Comet Field' then raise exception 'snapshot failed';end if;
 begin perform public.endzone_save_branding(0,'Stale','#123456','#071525','#ffffff','bolt','stripe','Comet Field','urban');raise exception 'expected stale';exception when others then if sqlerrm<>'STALE_BRANDING' then raise;end if;end;
 begin perform public.endzone_save_branding(1,'Comets','#123456','#071525','#123456','bolt','stripe','Comet Field','urban');raise exception 'expected conflict';exception when others then if sqlerrm<>'UNIFORM_CONFLICT' then raise;end if;end;
 begin perform public.endzone_save_branding(1,'Comets','#123456','#071525','#ffffff','external','stripe','Comet Field','urban');raise exception 'expected invalid preset';exception when others then if sqlerrm<>'INVALID_PRESET' then raise;end if;end;
 if (select balance_cents from public.endzone_franchises)<>10000000000 or (select salary_cap_cents from public.endzone_franchises)<>2500000000 then raise exception 'financial mutation';end if;
end$$;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',true);
select public.endzone_create_career('coach','Coach B','Team B','#123456','QB',1);
do $$begin if public.endzone_branding_snapshot()->>'name'<>'Team B' then raise exception 'owner isolation';end if;end$$;
select set_config('request.jwt.claims','{"is_anonymous":true}',true);
do $$begin
 if public.endzone_branding_snapshot() is not null then raise exception 'anonymous read';end if;
 begin perform public.endzone_save_branding(0,'Comets','#123456','#071525','#ffffff','bolt','stripe','Comet Field','urban');raise exception 'expected denial';exception when others then if sqlerrm<>'ACCOUNT_REQUIRED' then raise;end if;end;
end$$;
reset role;
do $$begin if has_function_privilege('anon','public.endzone_save_branding(bigint,text,text,text,text,text,text,text,text)','execute') then raise exception 'anon grant';end if;end$$;
rollback;
