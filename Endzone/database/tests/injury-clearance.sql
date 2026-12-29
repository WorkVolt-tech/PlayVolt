-- Step 123: the match that ends the countdown clears the injury; new injuries wait; helper closed to clients.
begin;
do $$declare h jsonb:='{"fatigue":50,"injury":{"type":"strain","severity":"moderate","remainingMatches":2,"cleared":false},"injuryHistory":1,"lastExposure":9,"lastRecoveryMatch":3}';
 a jsonb;s jsonb;f text;
begin
 a:=endzone_private.endzone_cpu_after_health(h,h,0);
 if a->'injury'<>'{"type":"strain","severity":"moderate","remainingMatches":1,"cleared":false}'::jsonb then raise exception 'early %',a;end if;
 a:=endzone_private.endzone_cpu_after_health(a,a,0);
 if a->'injury'<>'{"type":"strain","severity":"moderate","remainingMatches":0,"cleared":true}'::jsonb or not endzone_private.valid_health(a) then raise exception 'cleared %',a;end if;
 -- a cleared player may play again and stays cleared
 s:=a||'{"lastExposure":14}';s:=endzone_private.endzone_cpu_after_health(a,s,5);
 if s is null or not (s->'injury'->>'cleared')::boolean then raise exception 'return %',s;end if;
 -- an injury already stuck at 0 heals at the next match
 a:=jsonb_set(jsonb_set(h,'{injury,remainingMatches}','0'),'{injury,cleared}','false');a:=endzone_private.endzone_cpu_after_health(a,a,0);
 if not (a->'injury'->>'cleared')::boolean then raise exception 'stuck %',a;end if;
 -- a one-match injury suffered in this match is not cleared by this match
 s:=h||'{"injury":{"type":"bruise","severity":"minor","remainingMatches":1,"cleared":false},"injuryHistory":2,"lastExposure":10}';
 a:=endzone_private.endzone_cpu_after_health(h||'{"injury":null}',s,1);
 if a->'injury' is distinct from s->'injury' then raise exception 'new injury %',a;end if;
 if endzone_private.endzone_recover_injury('null')<>'null'::jsonb then raise exception 'healthy';end if;
 foreach f in array array['endzone_private.endzone_recover_injury(jsonb)','endzone_private.endzone_cpu_after_health(jsonb,jsonb,integer)','endzone_private.endzone_settle_registered_match(uuid,jsonb,jsonb)'] loop
  if has_function_privilege('anon',f,'execute') or has_function_privilege('authenticated',f,'execute') then raise exception 'open %',f;end if;
 end loop;
end$$;
rollback;
