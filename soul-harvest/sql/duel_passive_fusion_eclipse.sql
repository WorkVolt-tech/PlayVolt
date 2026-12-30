-- Eclipse Nova Resonance: 4% normalized direct soul damage and 1 DEF per scaled power.
-- Guarded incremental patch; requires the immediately preceding Legendary Void migration.
alter table soul_harvest_private.duel_matches add column host_fusion_eclipse_power numeric, add column guest_fusion_eclipse_power numeric;
DO $eclipse$
declare f text; old_text text; new_text text; expected int; actual int;
begin
 select pg_get_functiondef('soul_harvest_private.duel_tick(text)'::regprocedure) into f;
 if strpos(f,'fusion_eclipse_power')>0 then raise exception 'Eclipse Nova already present'; end if;
 for old_text,new_text,expected in values
 ('3*m.host_legendary_void_power','3*m.host_legendary_void_power+4*m.host_fusion_eclipse_power',16),
 ('+m.host_legendary_void_power','+m.host_legendary_void_power+m.host_fusion_eclipse_power',16),
 ('if m.host_legendary_void_power is null then m.host_legendary_void_power:=coalesce((select soul_harvest_private.duel_passive_power(character,''legendary_soul_void'') from public.soul_harvest_character_saves where user_id=r.host),0);end if;','if m.host_legendary_void_power is null then m.host_legendary_void_power:=coalesce((select soul_harvest_private.duel_passive_power(character,''legendary_soul_void'') from public.soul_harvest_character_saves where user_id=r.host),0);end if;
 if m.host_fusion_eclipse_power is null then m.host_fusion_eclipse_power:=coalesce((select soul_harvest_private.duel_passive_power(character,''fusion_eclipse'') from public.soul_harvest_character_saves where user_id=r.host),0);end if;',1),
 ('3*m.guest_legendary_void_power','3*m.guest_legendary_void_power+4*m.guest_fusion_eclipse_power',16),
 ('+m.guest_legendary_void_power','+m.guest_legendary_void_power+m.guest_fusion_eclipse_power',16),
 ('if m.guest_legendary_void_power is null then m.guest_legendary_void_power:=coalesce((select soul_harvest_private.duel_passive_power(character,''legendary_soul_void'') from public.soul_harvest_character_saves where user_id=r.guest),0);end if;','if m.guest_legendary_void_power is null then m.guest_legendary_void_power:=coalesce((select soul_harvest_private.duel_passive_power(character,''legendary_soul_void'') from public.soul_harvest_character_saves where user_id=r.guest),0);end if;
 if m.guest_fusion_eclipse_power is null then m.guest_fusion_eclipse_power:=coalesce((select soul_harvest_private.duel_passive_power(character,''fusion_eclipse'') from public.soul_harvest_character_saves where user_id=r.guest),0);end if;',1),
 ('host_legendary_void_power=m.host_legendary_void_power,guest_legendary_void_power=m.guest_legendary_void_power,','host_fusion_eclipse_power=m.host_fusion_eclipse_power,guest_fusion_eclipse_power=m.guest_fusion_eclipse_power,host_legendary_void_power=m.host_legendary_void_power,guest_legendary_void_power=m.guest_legendary_void_power,',1),
 ('||jsonb_build_object(''legendaryVoidSpellBonus'',3*case when h then m.host_legendary_void_power else m.guest_legendary_void_power end,''otherLegendaryVoidSpellBonus'',3*case when h then m.guest_legendary_void_power else m.host_legendary_void_power end,''legendaryVoidDefense'',case when h then m.host_legendary_void_power else m.guest_legendary_void_power end,''otherLegendaryVoidDefense'',case when h then m.guest_legendary_void_power else m.host_legendary_void_power end);','||jsonb_build_object(''legendaryVoidSpellBonus'',3*case when h then m.host_legendary_void_power else m.guest_legendary_void_power end,''otherLegendaryVoidSpellBonus'',3*case when h then m.guest_legendary_void_power else m.host_legendary_void_power end,''legendaryVoidDefense'',case when h then m.host_legendary_void_power else m.guest_legendary_void_power end,''otherLegendaryVoidDefense'',case when h then m.guest_legendary_void_power else m.host_legendary_void_power end)||jsonb_build_object(''fusionEclipseSpellBonus'',4*case when h then m.host_fusion_eclipse_power else m.guest_fusion_eclipse_power end,''otherFusionEclipseSpellBonus'',4*case when h then m.guest_fusion_eclipse_power else m.host_fusion_eclipse_power end,''fusionEclipseDefense'',case when h then m.host_fusion_eclipse_power else m.guest_fusion_eclipse_power end,''otherFusionEclipseDefense'',case when h then m.guest_fusion_eclipse_power else m.host_fusion_eclipse_power end);',1)
 loop
 actual:=(length(f)-length(replace(f,old_text,'')))/length(old_text);
 if actual<>expected then raise exception 'Unexpected duel_tick anchor count: % (expected %)',actual,expected; end if;
 f:=replace(f,old_text,new_text);
 end loop;
 execute f;
end $eclipse$;

-- With one fusion and two legendary souls the maximum spell bonus is 28+21+21.
create or replace function soul_harvest_private.duel_int_soul_multiplier(intelligence numeric, bonus_spell_pct numeric)
returns numeric language sql immutable set search_path to '' as $mult$
 select (1+.02*greatest(0,least(28,coalesce(intelligence,0))))*(1+greatest(0,least(70,coalesce(bonus_spell_pct,0)))/100)
$mult$;
