-- Cinder Rupture: extend the existing 1v1 soul volley and status helpers.
-- Preserve every other soul and the existing normalized profile.
do $patch$
declare v text;s text;next_v text;next_s text;
begin
 v:=pg_get_functiondef('soul_harvest_private.duel_soul_volley(text,jsonb,boolean,numeric,numeric,integer,timestamptz)'::regprocedure);
 s:=pg_get_functiondef('soul_harvest_private.duel_apply_status(jsonb,text,timestamptz)'::regprocedure);
 if strpos(v,'when ''legendary_soul_ash'' then')>0 or strpos(s,'sid=''legendary_soul_ash''')>0 then
  raise exception 'Ash already refined; inspect before applying';
 end if;
 next_v:=replace(v,'when ''echo_memory'' then 5 else 1 end','when ''echo_memory'' then 5 when ''legendary_soul_ash'' then 5 else 1 end');
 if next_v=v then raise exception 'Unexpected volley count';end if;
 v:=next_v;
 next_v:=replace(v,'when ''echo_memory'' then 70 else 0 end','when ''echo_memory'' then 70 when ''legendary_soul_ash'' then 100 else 0 end');
 if next_v=v then raise exception 'Unexpected volley timing';end if;
 v:=next_v;
 next_v:=replace(v,'when ''venom'' then 22 else 5 end','when ''venom'' then 22 when ''legendary_soul_ash'' then 24 else 5 end');
 if next_v=v then raise exception 'Unexpected volley spread';end if;
 next_s:=replace(s,' return status;', $insert$
 if sid='legendary_soul_ash' then
  if not soul_harvest_private.duel_status_active(status,'burn',t) then
   status:=status||jsonb_build_object('burn_next',t+interval '1 second');
  end if;
  status:=status||jsonb_build_object('burn',greatest((status->>'burn')::timestamptz,t+interval '3 seconds'));
 end if;
 return status;$insert$);
 if next_s=s then raise exception 'Unexpected status helper';end if;
 execute next_v;
 execute next_s;
end $patch$;
-- Existing duel_tick calls these helpers for projectile casts and successful
-- unguarded contact. Mana, cooldown, range and defensive resolution unchanged.
