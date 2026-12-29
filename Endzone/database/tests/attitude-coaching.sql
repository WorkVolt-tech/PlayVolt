-- Step 136: attitude focus, gains from practice and clean matches, leaders, talks with men who missed practice.
begin;
insert into auth.users values ('10000000-0000-4000-8000-0000000000f3') on conflict do nothing;
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-0000000000f3',true);
select public.endzone_create_career('coach','Coach H','Team H','#123456','QB',1);
reset role;
set local role authenticated;
do $$declare c jsonb;begin
 c:=public.endzone_player_cards()->0;
 if c->'attitude'->'focus'<>'null'::jsonb or c->'attitude'->'gained'<>'{"professionalism":0,"discipline":0,"composure":0}'::jsonb or (c->'attitude'->>'comes')::int<>round(greatest(0,least(31,(c->'personality'->>'professionalism')::int-44))*100/31.0) then raise exception 'card %',c;end if;
 begin perform public.endzone_set_attitude('[{"slot":1,"focus":"luck"}]');raise exception 'bad';exception when others then if sqlerrm<>'INVALID_ATTITUDE' then raise;end if;end;
 begin perform public.endzone_set_attitude('[{"slot":53,"focus":"discipline"}]');raise exception 'nobody';exception when others then if sqlerrm<>'PLAYER_REQUIRED' then raise;end if;end;
 if public.endzone_set_attitude('[{"slot":1,"focus":"professionalism"},{"slot":2,"focus":"discipline"}]')<>2 or public.endzone_player_cards()->0->'attitude'->>'focus'<>'professionalism' then raise exception 'focus';end if;
 begin perform count(*) from endzone_private.endzone_attitude;raise exception 'table';exception when insufficient_privilege then null;end;
end$$;
reset role;
do $$declare u uuid:='10000000-0000-4000-8000-0000000000f3';t0 timestamptz:=clock_timestamp()-interval '1 day';p uuid:=gen_random_uuid();o jsonb;b jsonb;x jsonb;y jsonb;s int;k int;i1 uuid;n int;m uuid:=gen_random_uuid();prof int;g int;l text;nm text;
 lead uuid;begin
 select identity_id into i1 from endzone_private.endzone_ai_sponsor_profiles where coach_user=u and roster_slot=1;
 -- A gain moves only the trained trait, only of that man, and stops at 20 and 100.
 b:=endzone_private.endzone_player_personality('ai',u,1);l:=endzone_private.endzone_attitude_leader(u,1);g:=case when l is null then 1 else 2 end;
 if endzone_private.endzone_attitude_gain(u,array[1,3],1)<>1 then raise exception 'only men with a focus';end if;
 x:=endzone_private.endzone_player_personality('ai',u,1);
 if (x->>'professionalism')::int<>least(100,(b->>'professionalism')::int+g) or x-'professionalism'<>b-'professionalism' then raise exception 'gain % %',b,x;end if;
 perform endzone_private.endzone_attitude_gain(u,array[1],50);
 if (select professionalism from endzone_private.endzone_attitude where identity_id=i1)<>20 or (endzone_private.endzone_player_personality('ai',u,1)->>'professionalism')::int<>least(100,(b->>'professionalism')::int+20) then raise exception 'limit';end if;
 -- A leader is another man of the same position with professionalism and respect of 80 or more.
 for k in 1..500 loop lead:=md5('leader'||k)::uuid;exit when endzone_private.endzone_personality_value(lead::text,'professionalism')>=80 and endzone_private.endzone_personality_value(lead::text,'respect')>=80;end loop;
 select slot into s from public.endzone_roster_players where user_id=u and position=(select position from public.endzone_roster_players where user_id=u and slot=1) and slot<>1 order by slot limit 1;
 update endzone_private.endzone_ai_sponsor_profiles set identity_id=lead where coach_user=u and roster_slot=s;
 if endzone_private.endzone_attitude_leader(u,1) is null or endzone_private.endzone_attitude_leader(u,1)=(select name from public.endzone_roster_players where user_id=u and slot=1) then raise exception 'leader';end if;
 -- Practice: those who came gain, those who missed it can be talked to once.
 update endzone_private.endzone_attitude set professionalism=0,discipline=0;
 perform public.endzone_set_attitude((select jsonb_agg(jsonb_build_object('slot',slot,'focus','composure')) from public.endzone_roster_players where user_id=u));
 insert into endzone_private.endzone_practices(practice_id,coach_user,starts_at,ends_at,focus) values(p,u,t0,t0+interval '2 hours','team');
 o:=endzone_private.endzone_practice_overview_at(u,clock_timestamp())->'coach'->0;
 if o->>'status'<>'final' then raise exception 'practice %',o;end if;
 for x in select * from jsonb_array_elements(o->'players') loop
  select composure into n from endzone_private.endzone_attitude a join endzone_private.endzone_ai_sponsor_profiles q using(identity_id) where q.coach_user=u and q.roster_slot=(x->>'slot')::int;
  if n<>(case when not (x->>'came')::boolean then 0 when endzone_private.endzone_attitude_leader(u,(x->>'slot')::int) is null then 2 else 3 end) then raise exception 'practice gain % %',x,n;end if;
 end loop;
 y:=public.endzone_practice_talk_list();
 if jsonb_array_length(y)<>(select count(*) from jsonb_array_elements(o->'players') q where not (q->>'came')::boolean) or jsonb_array_length(y)<2 then raise exception 'absent %',y;end if;
 if not public.endzone_activity() @> jsonb_build_array(jsonb_build_object('code','practice-talk','n',jsonb_array_length(y))) then raise exception 'activity';end if;
 s:=(y->0->>'slot')::int;prof:=(endzone_private.endzone_player_personality('ai',u,s)->>'professionalism')::int;k:=endzone_private.endzone_player_morale('ai',u,s);
 x:=public.endzone_practice_talk(p,s,'strict');
 if (endzone_private.endzone_player_personality('ai',u,s)->>'professionalism')::int<>least(100,prof+(x->>'gain')::int) or endzone_private.endzone_player_morale('ai',u,s)<>greatest(0,k+(x->>'morale')::int) then raise exception 'talk %',x;end if;
 if (x->>'gain')::int<>(case x->>'reaction' when 'receptive' then 5 when 'neutral' then 2 else 0 end) or (x->>'morale')::int<>(case x->>'reaction' when 'receptive' then 0 when 'neutral' then -1 else -4 end) then raise exception 'talk effect %',x;end if;
 if public.endzone_practice_talk(p,s,'supportive')<>x or (endzone_private.endzone_player_personality('ai',u,s)->>'professionalism')::int<>least(100,prof+(x->>'gain')::int) then raise exception 'twice';end if;
 if public.endzone_practice_talk_list()->0->'talk'<>x then raise exception 'listed';end if;
 begin perform public.endzone_practice_talk(p,(select (q->>'slot')::int from jsonb_array_elements(o->'players') q where (q->>'came')::boolean limit 1),'strict');raise exception 'he came';exception when others then if sqlerrm<>'TALK_UNAVAILABLE' then raise;end if;end;
 begin perform endzone_private.endzone_practice_talk_at(u,p,(y->1->>'slot')::int,'strict',clock_timestamp()+interval '8 days');raise exception 'late';exception when others then if sqlerrm<>'TALK_UNAVAILABLE' then raise;end if;end;
 -- Matches: only a man who played clean gains.
 update endzone_private.endzone_attitude set composure=0;
 insert into endzone_private.endzone_cpu_matches(match_id,coach_user,team_id,request_id,status,snapshot) values(m,u,(select team_id from endzone_private.endzone_cpu_teams limit 1),gen_random_uuid(),'created',
  jsonb_build_object('home',(select jsonb_agg(jsonb_build_object('id',slot::text,'slot',slot,'rosterUser',u,'aiName',name,'contractId',null)) from public.endzone_roster_players where user_id=u and slot<=4),'away','[]'::jsonb));
 n:=endzone_private.endzone_attitude_after_match(m,'[{"id":"1","plays":30,"behaviorEvidence":{"personalFlags":0,"deliberateFlags":0,"disqualified":false}},{"id":"2","plays":30,"behaviorEvidence":{"personalFlags":1,"deliberateFlags":0,"disqualified":false}},{"id":"3","plays":0,"behaviorEvidence":{"personalFlags":0,"deliberateFlags":0,"disqualified":false}},{"id":"4","plays":9,"behaviorEvidence":{"personalFlags":0,"deliberateFlags":0,"disqualified":true}}]');
 if n<>1 or (select composure from endzone_private.endzone_attitude where identity_id=i1)<>2 or (select sum(composure) from endzone_private.endzone_attitude)<>2 then raise exception 'match %',n;end if;
 -- A new man in the spot starts with his own character.
 update public.endzone_roster_players set name='Brand New Man' where user_id=u and slot=1;
 if exists(select 1 from endzone_private.endzone_attitude where identity_id=i1) then raise exception 'new man';end if;
 if has_function_privilege('anon','public.endzone_practice_talk(uuid,int,text)','execute') or has_function_privilege('authenticated','endzone_private.endzone_attitude_gain(uuid,int[],int)','execute') or has_function_privilege('authenticated','public.endzone_runtime_settle(uuid,jsonb,jsonb)','execute') then raise exception 'grants';end if;
end$$;
rollback;
