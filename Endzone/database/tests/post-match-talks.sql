-- Post-match talks and AI playing-time complaints (Step 51).
begin;
insert into auth.users values ('10000000-0000-4000-8000-000000000003') on conflict do nothing;
insert into auth.users values ('10000000-0000-4000-8000-000000000002') on conflict do nothing;
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
select public.endzone_create_career('coach','Coach A','Team A','#123456','QB',1);
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',true);
select public.endzone_create_career('coach','Coach B','Team B','#654321','QB',1);
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000003',true);
select public.endzone_create_career('athlete','Talk Ath','','#123456','QB',1);
select public.endzone_list_free_agent(1,100000000,true);
select public.endzone_apply_team(1,(select (x->>'teamId')::uuid from jsonb_array_elements(public.endzone_recruitment_teams(null)) x where x->>'name'='Team A'),'c1000000-0000-4000-8000-000000000051');
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
select public.endzone_propose_contract('c1000000-0000-4000-8000-000000000051','c2000000-0000-4000-8000-000000000051',0,120000000,2,0,'starter');
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000003',true);
select public.endzone_respond_contract('c1000000-0000-4000-8000-000000000051','c2000000-0000-4000-8000-000000000051','agree');
select public.endzone_sign_contract('c1000000-0000-4000-8000-000000000051','c2000000-0000-4000-8000-000000000051');
reset role;
-- Settle one match: every player gets results and a player receipt. ev keys 'home:<slot>' / 'away:<slot>'
-- override plays and fouls; everyone else plays 30 clean.
create function pg_temp.play(m uuid,fm jsonb,ev jsonb) returns void language plpgsql as $$
declare j jsonb;res jsonb:='[]';x jsonb;side text;o jsonb;
begin
 j:=endzone_private.endzone_capture_match_rosters(m,'10000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000002');
 for side,x in select s,v from (select 'home' s,v from jsonb_array_elements(j->'home') v union all select 'away',v from jsonb_array_elements(j->'away') v) q loop
  o:=coalesce(ev->(side||':'||(x->>'slot')),'{}');
  res:=res||jsonb_build_array(jsonb_build_object('id',x->>'id','plays',coalesce((o->>'plays')::int,30),'behaviorEvidence',jsonb_build_object('plays',coalesce((o->>'plays')::int,30),
   'flags',coalesce((o->>'personalFlags')::int,0)+coalesce((o->>'deliberateFlags')::int,0),'personalFlags',coalesce((o->>'personalFlags')::int,0),'deliberateFlags',coalesce((o->>'deliberateFlags')::int,0),'disqualified',false)));
 end loop;
 perform endzone_private.settle_career_franchises(m,'10000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000002',fm);
 insert into endzone_private.endzone_registered_match_receipts(match_id,final_match,player_results) values(m,fm,res);
 for side,x in select s,v from (select 'home' s,v from jsonb_array_elements(j->'home') v union all select 'away',v from jsonb_array_elements(j->'away') v) q loop
  insert into endzone_private.endzone_match_player_receipts(match_id,player_id,team,player_kind,user_id,slot,plays,xp_awarded,previous_revision,revision,health_before,health_after)
  values(m,x->>'id',side,case when x->>'contractId' is null then 'ai' else 'athlete' end,coalesce((x->>'athleteUser')::uuid,(x->>'rosterUser')::uuid),coalesce((x->>'athleteSlot')::int,(x->>'slot')::int),
   coalesce((ev->(side||':'||(x->>'slot'))->>'plays')::int,30),0,0,1,'{}','{}');
 end loop;
 perform endzone_private.endzone_close_match_rosters(m,false);
end$$;
create temp table pick(role text primary key,slot int);
grant all on pick to authenticated;
do $$declare a uuid:='10000000-0000-4000-8000-000000000001';ath int;begin
 select roster_slot into ath from endzone_private.endzone_contracts where coach_user=a and closed_at is null;
 insert into pick values('athlete',ath);
 insert into pick select 'fouler',slot from public.endzone_roster_players where user_id=a and slot<>ath order by slot limit 1;
 insert into pick select 'ambitious',p.slot from public.endzone_roster_players p where p.user_id=a and p.slot not in(select slot from pick)
  and (endzone_private.endzone_player_personality('ai',a,p.slot)->>'ambition')::int>=80 order by p.slot limit 1;
 insert into pick select 'content',p.slot from public.endzone_roster_players p where p.user_id=a and p.slot not in(select slot from pick)
  and (endzone_private.endzone_player_personality('ai',a,p.slot)->>'ambition')::int<80 order by p.slot limit 1;
 if (select count(*) from pick)<>4 then raise exception 'picks';end if;
end$$;
do $$declare fm jsonb:='{"phase":"finished","quarter":4,"seconds":0,"playNumber":80,"score":{"home":21,"away":14}}';ev jsonb;begin
 select jsonb_object_agg('home:'||slot,case role when 'fouler' then '{"personalFlags":2,"deliberateFlags":1}'::jsonb when 'athlete' then '{}'::jsonb else '{"plays":0}'::jsonb end) into ev from pick;
 perform pg_temp.play('40000000-0000-4000-8000-000000000511',fm,ev);
end$$;
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
do $$declare o jsonb:=public.endzone_post_match_options();r jsonb;r2 jsonb;ath int:=(select slot from pick where role='athlete');f int:=(select slot from pick where role='fouler');amb int:=(select slot from pick where role='ambitious');begin
 if o->>'matchId'<>'40000000-0000-4000-8000-000000000511' then raise exception 'options match';end if;
 if (select x->'topics' from jsonb_array_elements(o->'players') x where (x->>'slot')::int=ath)<>'["praise"]' or (select x->'topics' from jsonb_array_elements(o->'players') x where (x->>'slot')::int=f)<>'["conduct"]'
  or (select x->'topics' from jsonb_array_elements(o->'players') x where (x->>'slot')::int=amb)<>'["playing-time"]' then raise exception 'topics %',o;end if;
 if o::text ~ '10000000-0000-4000-8000' then raise exception 'account ids exposed';end if;
 begin perform public.endzone_post_match_talk(ath,'conduct',gen_random_uuid());raise exception 'ineligible';exception when others then if sqlerrm<>'TOPIC_NOT_ELIGIBLE' then raise;end if;end;
 -- Athlete: neutral personality, morale 74 after the win → score 408 → listened, +1 morale.
 r:=public.endzone_post_match_talk(ath,'praise','70000000-0000-4000-8000-000000000001');
 if r->>'reaction'<>'neutral' or (r->>'moraleDelta')::int<>1 or (r->>'morale')::int<>75 then raise exception 'athlete talk %',r;end if;
 r2:=public.endzone_post_match_talk(ath,'praise','70000000-0000-4000-8000-000000000001');
 if r2<>r then raise exception 'retry not idempotent';end if;
 begin perform public.endzone_post_match_talk(ath,'defeat','70000000-0000-4000-8000-000000000001');raise exception 'request reuse';exception when others then if sqlerrm<>'REQUEST_CONFLICT' then raise;end if;end;
 begin perform public.endzone_post_match_talk(ath,'praise',gen_random_uuid());raise exception 'second talk';exception when others then if sqlerrm<>'ALREADY_TALKED' then raise;end if;end;
 r:=public.endzone_post_match_talk(f,'conduct','70000000-0000-4000-8000-000000000002');
 perform set_config('test.fouler',r::text,true);
 if (select x->'talk'->>'topic' from jsonb_array_elements(public.endzone_post_match_options()->'players') x where (x->>'slot')::int=f)<>'conduct' then raise exception 'talk not shown';end if;
end$$;
reset role;
do $$declare a uuid:='10000000-0000-4000-8000-000000000001';f int:=(select slot from pick where role='fouler');r jsonb:=current_setting('test.fouler')::jsonb;pp jsonb;expected int;ident uuid;rec endzone_private.endzone_trait_records;begin
 -- Fouler reaction recomputed independently: heat 10 (Hothead) before the talk.
 pp:=endzone_private.endzone_player_personality('ai',a,f);select identity_id into ident from endzone_private.endzone_ai_sponsor_profiles where coach_user=a and roster_slot=f;
 expected:=endzone_private.endzone_talk_score('conduct',(pp->>'respect')::int,(pp->>'professionalism')::int,(pp->>'temperament')::int,
  (select morale from endzone_private.endzone_morale where player_kind='ai' and user_id=ident)-(r->>'moraleDelta')::int,true,0,0,0);
 if r->>'reaction'<>(case when expected>=450 then 'receptive' when expected>=300 then 'neutral' else 'resistant' end) then raise exception 'fouler reaction % vs %',r,expected;end if;
 select * into rec from endzone_private.endzone_trait_records where player_kind='ai' and user_id=ident;
 if rec.heat<>10+(r->>'heatDelta')::int or ('Hothead'=any(rec.traits))<>(rec.heat>=5) then raise exception 'heat % %',rec.heat,rec.traits;end if;
 -- Reputation: one support (praise) and one strictness (conduct) from talks, friction if resisted.
 if (select (support,strictness,friction) from endzone_private.endzone_coach_reputation where coach_user=a)<>(1.000,1.000,(r->>'reaction'='resistant')::int::numeric) then raise exception 'reputation';end if;
 if not exists(select 1 from endzone_private.endzone_career_notifications where recipient_user='10000000-0000-4000-8000-000000000003' and kind='coach_talk') then raise exception 'athlete notice';end if;
 -- Parity with shared/postMatchTalk.ts.
 if endzone_private.endzone_talk_score('conduct',70,70,70,70,false,0,0,0)<>400 or endzone_private.endzone_talk_score('conduct',70,70,70,70,false,2,0,0)<>460
  or endzone_private.endzone_talk_score('praise',70,70,70,70,false,3,0,0)<>400 or endzone_private.endzone_talk_score('conduct',70,70,45,70,true,0,0,0)<>245
  or endzone_private.endzone_talk_score('defeat',90,80,60,50,false,0,0,3)<>530 then raise exception 'score parity';end if;
 if endzone_private.endzone_talk_topics(30,1,0,false,'loss')<>array['conduct','defeat'] or endzone_private.endzone_talk_topics(0,0,0,true,'tie')<>array['conduct','playing-time']
  or endzone_private.endzone_talk_topics(30,0,0,false,'win')<>array['praise'] then raise exception 'topic parity';end if;
end$$;
-- Second match: both bench players sit again. The ambitious one complains once and loses 2 extra morale.
do $$declare fm jsonb:='{"phase":"finished","quarter":4,"seconds":0,"playNumber":80,"score":{"home":21,"away":14}}';ev jsonb;a uuid:='10000000-0000-4000-8000-000000000001';
 amb uuid;con uuid;begin
 select jsonb_object_agg('home:'||slot,'{"plays":0}'::jsonb) into ev from pick where role in('ambitious','content');
 perform pg_temp.play('40000000-0000-4000-8000-000000000512',fm,ev);
 select identity_id into amb from endzone_private.endzone_ai_sponsor_profiles where coach_user=a and roster_slot=(select slot from pick where role='ambitious');
 select identity_id into con from endzone_private.endzone_ai_sponsor_profiles where coach_user=a and roster_slot=(select slot from pick where role='content');
 if (select count(*) from endzone_private.endzone_career_notifications where recipient_user=a and kind='playing_time_complaint')<>1 then raise exception 'complaint count';end if;
 if (select morale from endzone_private.endzone_morale where player_kind='ai' and user_id=amb)<>(select morale from endzone_private.endzone_morale where player_kind='ai' and user_id=con)-2 then raise exception 'complaint morale';end if;
 -- A replaced AI is no longer reachable by a talk about this match.
 update endzone_private.endzone_ai_sponsor_profiles set identity_id=gen_random_uuid() where coach_user=a and roster_slot=(select slot from pick where role='content') returning identity_id into con;
 -- The newcomer has a morale record from elsewhere (an older match): still not reachable.
 insert into endzone_private.endzone_morale(player_kind,user_id,slot,morale,matches,last_match) values('ai',con,0,70,1,'40000000-0000-4000-8000-000000000511');
end$$;
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
do $$declare o jsonb:=public.endzone_post_match_options();begin
 if o->>'matchId'<>'40000000-0000-4000-8000-000000000512' then raise exception 'window moved';end if;
 if exists(select 1 from jsonb_array_elements(o->'players') x where (x->>'slot')::int=(select slot from pick where role='content')) then raise exception 'replaced AI offered';end if;
 begin perform public.endzone_post_match_talk((select slot from pick where role='content'),'playing-time',gen_random_uuid());raise exception 'replaced talk';exception when others then if sqlerrm<>'TALK_UNAVAILABLE' then raise;end if;end;
 begin perform 1 from endzone_private.endzone_post_match_talks;raise exception 'table readable';exception when insufficient_privilege then null;end;
end$$;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000003',true);
do $$begin begin perform public.endzone_post_match_options();raise exception 'athlete options';exception when others then if sqlerrm<>'COACH_REQUIRED' then raise;end if;end;end$$;
reset role;
rollback;
