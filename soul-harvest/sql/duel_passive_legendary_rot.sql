-- Legendary Rot / Tyrant's Blight Remnant: same normalized passive as preceding legendary souls.
-- Guarded incremental patch; requires the immediately preceding Grave migration.
alter table soul_harvest_private.duel_matches add column host_legendary_rot_power numeric, add column guest_legendary_rot_power numeric;
DO $rot$
declare f text; old_text text; new_text text; expected int; actual int;
begin
 select pg_get_functiondef('soul_harvest_private.duel_tick(text)'::regprocedure) into f;
 if strpos(f,'legendary_rot_power')>0 then raise exception 'Rot already present'; end if;
 for old_text,new_text,expected in values
 ('3*m.host_legendary_grave_power','3*m.host_legendary_grave_power+3*m.host_legendary_rot_power',16),
 ('+m.host_legendary_grave_power','+m.host_legendary_grave_power+m.host_legendary_rot_power',16),
 ('if m.host_legendary_grave_power is null then m.host_legendary_grave_power:=coalesce((select soul_harvest_private.duel_passive_power(character,''legendary_soul_grave'') from public.soul_harvest_character_saves where user_id=r.host),0);end if;','if m.host_legendary_grave_power is null then m.host_legendary_grave_power:=coalesce((select soul_harvest_private.duel_passive_power(character,''legendary_soul_grave'') from public.soul_harvest_character_saves where user_id=r.host),0);end if;
 if m.host_legendary_rot_power is null then m.host_legendary_rot_power:=coalesce((select soul_harvest_private.duel_passive_power(character,''legendary_soul_rot'') from public.soul_harvest_character_saves where user_id=r.host),0);end if;',1),
 ('3*m.guest_legendary_grave_power','3*m.guest_legendary_grave_power+3*m.guest_legendary_rot_power',16),
 ('+m.guest_legendary_grave_power','+m.guest_legendary_grave_power+m.guest_legendary_rot_power',16),
 ('if m.guest_legendary_grave_power is null then m.guest_legendary_grave_power:=coalesce((select soul_harvest_private.duel_passive_power(character,''legendary_soul_grave'') from public.soul_harvest_character_saves where user_id=r.guest),0);end if;','if m.guest_legendary_grave_power is null then m.guest_legendary_grave_power:=coalesce((select soul_harvest_private.duel_passive_power(character,''legendary_soul_grave'') from public.soul_harvest_character_saves where user_id=r.guest),0);end if;
 if m.guest_legendary_rot_power is null then m.guest_legendary_rot_power:=coalesce((select soul_harvest_private.duel_passive_power(character,''legendary_soul_rot'') from public.soul_harvest_character_saves where user_id=r.guest),0);end if;',1),
 ('host_legendary_grave_power=m.host_legendary_grave_power,guest_legendary_grave_power=m.guest_legendary_grave_power,','host_legendary_rot_power=m.host_legendary_rot_power,guest_legendary_rot_power=m.guest_legendary_rot_power,host_legendary_grave_power=m.host_legendary_grave_power,guest_legendary_grave_power=m.guest_legendary_grave_power,',1),
 ('||jsonb_build_object(''legendaryGraveSpellBonus'',3*case when h then m.host_legendary_grave_power else m.guest_legendary_grave_power end,''otherLegendaryGraveSpellBonus'',3*case when h then m.guest_legendary_grave_power else m.host_legendary_grave_power end,''legendaryGraveDefense'',case when h then m.host_legendary_grave_power else m.guest_legendary_grave_power end,''otherLegendaryGraveDefense'',case when h then m.guest_legendary_grave_power else m.host_legendary_grave_power end);','||jsonb_build_object(''legendaryGraveSpellBonus'',3*case when h then m.host_legendary_grave_power else m.guest_legendary_grave_power end,''otherLegendaryGraveSpellBonus'',3*case when h then m.guest_legendary_grave_power else m.host_legendary_grave_power end,''legendaryGraveDefense'',case when h then m.host_legendary_grave_power else m.guest_legendary_grave_power end,''otherLegendaryGraveDefense'',case when h then m.guest_legendary_grave_power else m.host_legendary_grave_power end)||jsonb_build_object(''legendaryRotSpellBonus'',3*case when h then m.host_legendary_rot_power else m.guest_legendary_rot_power end,''otherLegendaryRotSpellBonus'',3*case when h then m.guest_legendary_rot_power else m.host_legendary_rot_power end,''legendaryRotDefense'',case when h then m.host_legendary_rot_power else m.guest_legendary_rot_power end,''otherLegendaryRotDefense'',case when h then m.guest_legendary_rot_power else m.host_legendary_rot_power end);',1)
 loop
 actual:=(length(f)-length(replace(f,old_text,'')))/length(old_text);
 if actual<>expected then raise exception 'Unexpected duel_tick anchor count: % (expected %)',actual,expected; end if;
 f:=replace(f,old_text,new_text);
 end loop;
 execute f;
end $rot$;
