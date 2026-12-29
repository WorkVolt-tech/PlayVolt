-- Step 122: one play counts as playing, none does not. Parity with shared/playingTime.ts and its users; the changed
-- functions stay closed to clients.
begin;
do $$declare r endzone_private.endzone_trait_records;q endzone_private.endzone_trait_records;f text;
 b jsonb:='{"matches":2,"professionalism":50,"disciplineBonus":0,"composureBonus":0}';
 e jsonb:='{"plays":1,"flags":0,"personalFlags":0,"deliberateFlags":0,"disqualified":false}';
begin
 if endzone_private.endzone_next_morale(60,'tie',1)<>62 or endzone_private.endzone_next_morale(60,'tie',0)<>60 or endzone_private.endzone_next_morale(70,'win',1)<>74 then raise exception 'morale';end if;
 if endzone_private.endzone_talk_topics(1,0,0,false,'loss')<>array['praise','defeat'] or endzone_private.endzone_talk_topics(0,0,0,false,'loss')<>array['playing-time'] then raise exception 'topics';end if;
 if endzone_private.endzone_next_behavior(b,e,1)<>'{"matches":3,"professionalism":51,"disciplineBonus":1,"composureBonus":0}'::jsonb then raise exception 'behavior %',endzone_private.endzone_next_behavior(b,e,1);end if;
 if endzone_private.endzone_next_behavior(b,jsonb_set(e,'{plays}','0'),0)<>b then raise exception 'behavior none';end if;
 insert into endzone_private.endzone_trait_records(player_kind,user_id,slot) values('ai','10000000-0000-4000-8000-0000000000aa',0) returning * into r;
 q:=endzone_private.endzone_next_trait_record(r,e,'win');if q.clean_streak<>r.clean_streak+1 then raise exception 'traits';end if;
 q:=endzone_private.endzone_next_trait_record(r,jsonb_set(e,'{plays}','0'),'win');if q is distinct from r then raise exception 'traits none';end if;
 for f in select p.oid::regprocedure::text from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='endzone_private' and p.proname in
  ('endzone_next_morale','endzone_next_trait_record','endzone_next_behavior','endzone_talk_topics','endzone_bench_streak_after_receipt','endzone_chemistry_after_receipt','endzone_sponsor_match_objectives') loop
  if has_function_privilege('anon',f,'execute') or has_function_privilege('authenticated',f,'execute') then raise exception 'open %',f;end if;
 end loop;
end$$;
rollback;
