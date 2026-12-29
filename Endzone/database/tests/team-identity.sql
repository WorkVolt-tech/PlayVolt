-- Step 134: free colours and emblems, paid names, real games, practice results without waiting when nobody can excuse himself.
begin;
insert into auth.users values ('10000000-0000-4000-8000-0000000000e1'),('10000000-0000-4000-8000-0000000000e2') on conflict do nothing;
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-0000000000e1',true);
select public.endzone_create_career('coach','Coach E','Team E','#123456','QB',1);
do $$declare b jsonb;q jsonb;r bigint;cash bigint;req uuid:=gen_random_uuid();u uuid:='10000000-0000-4000-8000-0000000000e1';begin
 b:=public.endzone_branding_snapshot();
 r:=public.endzone_save_branding((b->>'revision')::bigint,b->>'name','#aa2200',b->>'secondary',b->>'away','wolf',b->>'uniform',b->>'stadium',b->>'theme');
 if r<>(b->>'revision')::bigint+1 or public.endzone_branding_snapshot()->>'emblem'<>'wolf' then raise exception 'free change';end if;
 begin perform public.endzone_save_branding(r,'Another Name','#aa2200',b->>'secondary',b->>'away','wolf',b->>'uniform',b->>'stadium',b->>'theme');raise exception 'free name';exception when others then if sqlerrm<>'RENAME_FEE_REQUIRED' then raise;end if;end;
 begin perform public.endzone_save_branding(r,b->>'name','#aa2200',b->>'secondary',b->>'away','wolf',b->>'uniform','Another Ground',b->>'theme');raise exception 'free stadium';exception when others then if sqlerrm<>'RENAME_FEE_REQUIRED' then raise;end if;end;
 begin perform public.endzone_save_branding(r,b->>'name','#aa2200',b->>'secondary',b->>'away','wolf','modern',b->>'stadium',b->>'theme');raise exception 'style';exception when others then if sqlerrm<>'IDENTITY_LOCKED' then raise;end if;end;
 begin perform public.endzone_save_branding(r,b->>'name','#aa2200',b->>'secondary',b->>'away','dragon',b->>'uniform',b->>'stadium',b->>'theme');raise exception 'emblem';exception when others then if sqlerrm<>'INVALID_PRESET' then raise;end if;end;
 q:=public.endzone_rename_quote();
 if (q->>'teamCents')::bigint<>500000000 or (q->>'stadiumCents')::bigint<>200000000 or (q->>'availableCents')::bigint<=0 then raise exception 'quote %',q;end if;
 begin perform public.endzone_rename_franchise(gen_random_uuid(),'team','Night Owls',1);raise exception 'price';exception when others then if sqlerrm<>'PRICE_CHANGED' then raise;end if;end;
 begin perform public.endzone_rename_franchise(gen_random_uuid(),'team',' Team E ',500000000);raise exception 'same';exception when others then if sqlerrm<>'SAME_NAME' then raise;end if;end;
 begin perform public.endzone_rename_franchise(gen_random_uuid(),'team','x',500000000);raise exception 'short';exception when others then if sqlerrm<>'INVALID_NAME' then raise;end if;end;
 select balance_cents into cash from public.endzone_franchises where user_id=u;
 r:=public.endzone_rename_franchise(req,'team',' Night Owls ',500000000);
 if public.endzone_rename_franchise(req,'team','Night Owls',500000000)<>r then raise exception 'retry';end if;
 if (select balance_cents from public.endzone_franchises where user_id=u)<>cash-500000000 or public.endzone_branding_snapshot()->>'name'<>'Night Owls' then raise exception 'charged once';end if;
 begin perform public.endzone_rename_franchise(req,'stadium','Night Owls',200000000);raise exception 'reuse';exception when others then if sqlerrm<>'REQUEST_CONFLICT' then raise;end if;end;
 perform public.endzone_rename_franchise(gen_random_uuid(),'stadium','The Nest',200000000);
 if (select balance_cents from public.endzone_franchises where user_id=u)<>cash-700000000 or public.endzone_branding_snapshot()->>'stadium'<>'The Nest' then raise exception 'stadium';end if;
 if public.endzone_player_games()<>'[]'::jsonb then raise exception 'no games yet';end if;
 begin perform endzone_private.endzone_free_budget(u);raise exception 'private';exception when insufficient_privilege then null;end;
end$$;
reset role;
do $$declare u uuid:='10000000-0000-4000-8000-0000000000e1';t0 timestamptz:='2027-02-10 12:00+00';p uuid:=gen_random_uuid();o jsonb;m uuid:=gen_random_uuid();n text;pay bigint;begin
 if (select count(*) from public.endzone_financial_ledger where user_id=u and kind='rename_fee')<>2 then raise exception 'ledger';end if;
 -- Salaries are protected: with only the payroll and one cent less than the fee left, there is no rename.
 select coalesce(sum(salary_cents),0) into pay from public.endzone_roster_players where user_id=u;
 update public.endzone_franchises set balance_cents=pay+199999999 where user_id=u;
 perform set_config('request.jwt.claim.sub',u::text,true);
 begin perform public.endzone_rename_franchise(gen_random_uuid(),'stadium','Poor House',200000000);raise exception 'spent payroll';exception when others then if sqlerrm<>'INSUFFICIENT_OPERATING_BUDGET' then raise;end if;end;
 update public.endzone_franchises set balance_cents=pay+200000000 where user_id=u;
 perform public.endzone_rename_franchise(gen_random_uuid(),'stadium','Rich House',200000000);
 -- Only computer players: the result is there as soon as practice ends, not before.
 perform endzone_private.endzone_schedule_practice_at(u,p,t0+interval '2 hours','team',t0);
 o:=endzone_private.endzone_practice_overview_at(u,t0+interval '3 hours 59 minutes');
 if (o->>'humans')::int<>0 or (o->>'computers')::int<22 or o->'coach'->0->>'status'<>'scheduled' or (o->'coach'->0->>'resultAt')::timestamptz<>t0+interval '4 hours' then raise exception 'before %',o;end if;
 o:=endzone_private.endzone_practice_overview_at(u,t0+interval '4 hours');
 if o->'coach'->0->>'status'<>'final' or (o->'coach'->0->'summary'->>'aiTotal')::int<>(o->>'computers')::int then raise exception 'after %',o;end if;
 -- An athlete who answered keeps the 12 hours.
 p:=gen_random_uuid();perform endzone_private.endzone_schedule_practice_at(u,p,t0+interval '1 day','team',t0);
 insert into auth.users values ('10000000-0000-4000-8000-0000000000e2') on conflict do nothing;
 insert into endzone_private.endzone_practice_attendance(practice_id,athlete_user,athlete_slot,response) values(p,'10000000-0000-4000-8000-0000000000e2',1,'attending');
 if endzone_private.endzone_practice_grace(p)<>interval '12 hours' then raise exception 'grace';end if;
 -- Games against computer teams count, for the man himself and only if he took a snap.
 select name into n from public.endzone_roster_players where user_id=u and slot=1;
 insert into endzone_private.endzone_cpu_matches(match_id,coach_user,team_id,request_id,status,snapshot,final,results,initialized_at,closed_at)
 values(m,u,(select team_id from endzone_private.endzone_cpu_teams limit 1),gen_random_uuid(),'settled',
  jsonb_build_object('home',jsonb_build_array(jsonb_build_object('id','a','slot',1,'aiName',n,'contractId',null),jsonb_build_object('id','b','slot',2,'aiName','Somebody Else','contractId',null),jsonb_build_object('id','c','slot',3,'aiName',(select name from public.endzone_roster_players where user_id=u and slot=3),'contractId',null))),'{}',
  '{"players":[{"id":"a","team":"home","plays":40,"xp":150},{"id":"b","team":"home","plays":9,"xp":60},{"id":"c","team":"home","plays":0,"xp":50},{"id":"a","team":"away","plays":40,"xp":1}]}',clock_timestamp(),clock_timestamp());
 if public.endzone_player_games()<>'[{"slot":1,"games":1,"snaps":40,"xp":150},{"slot":3,"games":0,"snaps":0,"xp":50}]'::jsonb then raise exception 'games %',public.endzone_player_games();end if;
 perform set_config('request.jwt.claim.sub','10000000-0000-4000-8000-0000000000e2',true);
 if public.endzone_player_games()<>'[]'::jsonb then raise exception 'other account';end if;
end$$;
do $$begin
 if has_function_privilege('anon','public.endzone_rename_franchise(uuid,text,text,bigint)','execute') or has_function_privilege('anon','public.endzone_player_games()','execute') or has_table_privilege('authenticated','endzone_private.endzone_rename_receipts','select') then raise exception 'grants';end if;
end$$;
rollback;
