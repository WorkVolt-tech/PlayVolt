-- Legendary Sun / Fallen Judgment Remnant: same normalized passive as preceding legendary souls.
-- Guarded incremental patch; requires the immediately preceding Rime migration.
alter table soul_harvest_private.duel_matches add column host_legendary_sun_power numeric, add column guest_legendary_sun_power numeric;
DO $sun$
declare f text; old_text text; new_text text; expected int; actual int;
begin
 select pg_get_functiondef('soul_harvest_private.duel_tick(text)'::regprocedure) into f;
 if strpos(f,'legendary_sun_power')>0 then raise exception 'Sun already present'; end if;
 for old_text,new_text,expected in values
 ('3*m.host_legendary_rime_power','3*m.host_legendary_rime_power+3*m.host_legendary_sun_power',16),
 ('+m.host_legendary_rime_power','+m.host_legendary_rime_power+m.host_legendary_sun_power',16),
 ('if m.host_legendary_rime_power is null then m.host_legendary_rime_power:=coalesce((select soul_harvest_private.duel_passive_power(character,''legendary_soul_rime'') from public.soul_harvest_character_saves where user_id=r.host),0);end if;','if m.host_legendary_rime_power is null then m.host_legendary_rime_power:=coalesce((select soul_harvest_private.duel_passive_power(character,''legendary_soul_rime'') from public.soul_harvest_character_saves where user_id=r.host),0);end if;
 if m.host_legendary_sun_power is null then m.host_legendary_sun_power:=coalesce((select soul_harvest_private.duel_passive_power(character,''legendary_soul_sun'') from public.soul_harvest_character_saves where user_id=r.host),0);end if;',1),
 ('3*m.guest_legendary_rime_power','3*m.guest_legendary_rime_power+3*m.guest_legendary_sun_power',16),
 ('+m.guest_legendary_rime_power','+m.guest_legendary_rime_power+m.guest_legendary_sun_power',16),
 ('if m.guest_legendary_rime_power is null then m.guest_legendary_rime_power:=coalesce((select soul_harvest_private.duel_passive_power(character,''legendary_soul_rime'') from public.soul_harvest_character_saves where user_id=r.guest),0);end if;','if m.guest_legendary_rime_power is null then m.guest_legendary_rime_power:=coalesce((select soul_harvest_private.duel_passive_power(character,''legendary_soul_rime'') from public.soul_harvest_character_saves where user_id=r.guest),0);end if;
 if m.guest_legendary_sun_power is null then m.guest_legendary_sun_power:=coalesce((select soul_harvest_private.duel_passive_power(character,''legendary_soul_sun'') from public.soul_harvest_character_saves where user_id=r.guest),0);end if;',1),
 ('host_legendary_rime_power=m.host_legendary_rime_power,guest_legendary_rime_power=m.guest_legendary_rime_power,','host_legendary_sun_power=m.host_legendary_sun_power,guest_legendary_sun_power=m.guest_legendary_sun_power,host_legendary_rime_power=m.host_legendary_rime_power,guest_legendary_rime_power=m.guest_legendary_rime_power,',1),
 ('||jsonb_build_object(''legendaryRimeSpellBonus'',3*case when h then m.host_legendary_rime_power else m.guest_legendary_rime_power end,''otherLegendaryRimeSpellBonus'',3*case when h then m.guest_legendary_rime_power else m.host_legendary_rime_power end,''legendaryRimeDefense'',case when h then m.host_legendary_rime_power else m.guest_legendary_rime_power end,''otherLegendaryRimeDefense'',case when h then m.guest_legendary_rime_power else m.host_legendary_rime_power end);','||jsonb_build_object(''legendaryRimeSpellBonus'',3*case when h then m.host_legendary_rime_power else m.guest_legendary_rime_power end,''otherLegendaryRimeSpellBonus'',3*case when h then m.guest_legendary_rime_power else m.host_legendary_rime_power end,''legendaryRimeDefense'',case when h then m.host_legendary_rime_power else m.guest_legendary_rime_power end,''otherLegendaryRimeDefense'',case when h then m.guest_legendary_rime_power else m.host_legendary_rime_power end)||jsonb_build_object(''legendarySunSpellBonus'',3*case when h then m.host_legendary_sun_power else m.guest_legendary_sun_power end,''otherLegendarySunSpellBonus'',3*case when h then m.guest_legendary_sun_power else m.host_legendary_sun_power end,''legendarySunDefense'',case when h then m.host_legendary_sun_power else m.guest_legendary_sun_power end,''otherLegendarySunDefense'',case when h then m.guest_legendary_sun_power else m.host_legendary_sun_power end);',1)
 loop
 actual:=(length(f)-length(replace(f,old_text,'')))/length(old_text);
 if actual<>expected then raise exception 'Unexpected duel_tick anchor count: % (expected %)',actual,expected; end if;
 f:=replace(f,old_text,new_text);
 end loop;
 execute f;
end $sun$;
