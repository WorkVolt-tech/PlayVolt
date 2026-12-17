-- Legendary Grave / Pallbearer's Requiem Remnant: same normalized passive as Ash, Blood and Thorn.
-- Guarded incremental patch; requires the immediately preceding Thorn migration.
alter table soul_harvest_private.duel_matches add column host_legendary_grave_power numeric, add column guest_legendary_grave_power numeric;
DO $grave$
declare f text; old_text text; new_text text; expected int; actual int;
begin
 select pg_get_functiondef('soul_harvest_private.duel_tick(text)'::regprocedure) into f;
 if strpos(f,'legendary_grave_power')>0 then raise exception 'Grave already present'; end if;
 for old_text,new_text,expected in values
 ('3*m.host_legendary_thorn_power','3*m.host_legendary_thorn_power+3*m.host_legendary_grave_power',16),
 ('+m.host_legendary_thorn_power','+m.host_legendary_thorn_power+m.host_legendary_grave_power',16),
 ('if m.host_legendary_thorn_power is null then m.host_legendary_thorn_power:=coalesce((select soul_harvest_private.duel_passive_power(character,''legendary_soul_thorn'') from public.soul_harvest_character_saves where user_id=r.host),0);end if;','if m.host_legendary_thorn_power is null then m.host_legendary_thorn_power:=coalesce((select soul_harvest_private.duel_passive_power(character,''legendary_soul_thorn'') from public.soul_harvest_character_saves where user_id=r.host),0);end if;
 if m.host_legendary_grave_power is null then m.host_legendary_grave_power:=coalesce((select soul_harvest_private.duel_passive_power(character,''legendary_soul_grave'') from public.soul_harvest_character_saves where user_id=r.host),0);end if;',1),
 ('3*m.guest_legendary_thorn_power','3*m.guest_legendary_thorn_power+3*m.guest_legendary_grave_power',16),
 ('+m.guest_legendary_thorn_power','+m.guest_legendary_thorn_power+m.guest_legendary_grave_power',16),
 ('if m.guest_legendary_thorn_power is null then m.guest_legendary_thorn_power:=coalesce((select soul_harvest_private.duel_passive_power(character,''legendary_soul_thorn'') from public.soul_harvest_character_saves where user_id=r.guest),0);end if;','if m.guest_legendary_thorn_power is null then m.guest_legendary_thorn_power:=coalesce((select soul_harvest_private.duel_passive_power(character,''legendary_soul_thorn'') from public.soul_harvest_character_saves where user_id=r.guest),0);end if;
 if m.guest_legendary_grave_power is null then m.guest_legendary_grave_power:=coalesce((select soul_harvest_private.duel_passive_power(character,''legendary_soul_grave'') from public.soul_harvest_character_saves where user_id=r.guest),0);end if;',1),
 ('host_legendary_thorn_power=m.host_legendary_thorn_power,guest_legendary_thorn_power=m.guest_legendary_thorn_power,','host_legendary_grave_power=m.host_legendary_grave_power,guest_legendary_grave_power=m.guest_legendary_grave_power,host_legendary_thorn_power=m.host_legendary_thorn_power,guest_legendary_thorn_power=m.guest_legendary_thorn_power,',1),
 ('||jsonb_build_object(''legendaryThornSpellBonus'',3*case when h then m.host_legendary_thorn_power else m.guest_legendary_thorn_power end,''otherLegendaryThornSpellBonus'',3*case when h then m.guest_legendary_thorn_power else m.host_legendary_thorn_power end,''legendaryThornDefense'',case when h then m.host_legendary_thorn_power else m.guest_legendary_thorn_power end,''otherLegendaryThornDefense'',case when h then m.guest_legendary_thorn_power else m.host_legendary_thorn_power end);','||jsonb_build_object(''legendaryThornSpellBonus'',3*case when h then m.host_legendary_thorn_power else m.guest_legendary_thorn_power end,''otherLegendaryThornSpellBonus'',3*case when h then m.guest_legendary_thorn_power else m.host_legendary_thorn_power end,''legendaryThornDefense'',case when h then m.host_legendary_thorn_power else m.guest_legendary_thorn_power end,''otherLegendaryThornDefense'',case when h then m.guest_legendary_thorn_power else m.host_legendary_thorn_power end)||jsonb_build_object(''legendaryGraveSpellBonus'',3*case when h then m.host_legendary_grave_power else m.guest_legendary_grave_power end,''otherLegendaryGraveSpellBonus'',3*case when h then m.guest_legendary_grave_power else m.host_legendary_grave_power end,''legendaryGraveDefense'',case when h then m.host_legendary_grave_power else m.guest_legendary_grave_power end,''otherLegendaryGraveDefense'',case when h then m.guest_legendary_grave_power else m.host_legendary_grave_power end);',1)
 loop
 actual:=(length(f)-length(replace(f,old_text,'')))/length(old_text);
 if actual<>expected then raise exception 'Unexpected duel_tick anchor count: % (expected %)',actual,expected; end if;
 f:=replace(f,old_text,new_text);
 end loop;
 execute f;
end $grave$;
