do $test$
declare t timestamptz:='2026-12-13T00:00:00Z'; p jsonb; v jsonb; s jsonb;
begin
 p:=soul_harvest_private.duel_soul_profile('legendary_soul_ash');
 if p->>'damage'<>'30' or p->>'mp'<>'30' or p->>'cd'<>'6500' then raise exception 'profile changed';end if;
 v:=soul_harvest_private.duel_soul_volley('legendary_soul_ash',p,true,100,0,1,t);
 if jsonb_array_length(v)<>5 then raise exception 'count';end if;
 if (select sum((j->>'damage')::integer) from jsonb_array_elements(v) j)<>30 then raise exception 'budget';end if;
 if exists(select 1 from jsonb_array_elements(v) with ordinality q(j,i) where (j->>'launch')::timestamptz<>t+(i-1)*interval '100 milliseconds' or j->>'kind'<>'soul_legendary_soul_ash' or j->>'remaining'<>'340') then raise exception 'timing or range';end if;
 s:=soul_harvest_private.duel_apply_status('{}','legendary_soul_ash',t);
 if (s->>'burn')::timestamptz is distinct from t+interval '3 seconds' or (s->>'burn_next')::timestamptz is distinct from t+interval '1 second' then raise exception 'burn';end if;
 s:=soul_harvest_private.duel_apply_status(s,'legendary_soul_ash',t+interval '500 milliseconds');
 if (s->>'burn')::timestamptz is distinct from t+interval '3500 milliseconds' or (s->>'burn_next')::timestamptz is distinct from t+interval '1 second' then raise exception 'refresh';end if;
 v:=soul_harvest_private.duel_soul_volley('fire',soul_harvest_private.duel_soul_profile('fire'),false,500,0,-1,t);
 if jsonb_array_length(v)<>8 then raise exception 'fire regression';end if;
 if not soul_harvest_private.duel_apply_status('{}','ice',t)?'freeze' then raise exception 'ice regression';end if;
end $test$;
select 8 as ash_checks_passed;
