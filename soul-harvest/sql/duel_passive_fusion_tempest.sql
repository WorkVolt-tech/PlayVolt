-- Frostfire Tempest Resonance: 4% normalized direct soul damage and 1 DEF per scaled power.
-- Guarded incremental patch; requires the immediately preceding Eclipse Nova migration.
alter table soul_harvest_private.duel_matches add column host_fusion_tempest_power numeric, add column guest_fusion_tempest_power numeric;
DO $tempest$
declare f text; old_text text; new_text text; expected int; actual int;
begin
 select pg_get_functiondef('soul_harvest_private.duel_tick(text)'::regprocedure) into f;
 if strpos(f,'fusion_tempest_power')>0 then raise exception 'Frostfire Tempest already present'; end if;
 for old_text,new_text,expected in values
 ('4*m.host_fusion_eclipse_power','4*m.host_fusion_eclipse_power+4*m.host_fusion_tempest_power',16),
 ('+m.host_fusion_eclipse_power','+m.host_fusion_eclipse_power+m.host_fusion_tempest_power',16),
 ('if m.host_fusion_eclipse_power is null then m.host_fusion_eclipse_power:=coalesce((select soul_harvest_private.duel_passive_power(character,''fusion_eclipse'') from public.soul_harvest_character_saves where user_id=r.host),0);end if;','if m.host_fusion_eclipse_power is null then m.host_fusion_eclipse_power:=coalesce((select soul_harvest_private.duel_passive_power(character,''fusion_eclipse'') from public.soul_harvest_character_saves where user_id=r.host),0);end if;
 if m.host_fusion_tempest_power is null then m.host_fusion_tempest_power:=coalesce((select soul_harvest_private.duel_passive_power(character,''fusion_tempest'') from public.soul_harvest_character_saves where user_id=r.host),0);end if;',1),
 ('4*m.guest_fusion_eclipse_power','4*m.guest_fusion_eclipse_power+4*m.guest_fusion_tempest_power',16),
 ('+m.guest_fusion_eclipse_power','+m.guest_fusion_eclipse_power+m.guest_fusion_tempest_power',16),
 ('if m.guest_fusion_eclipse_power is null then m.guest_fusion_eclipse_power:=coalesce((select soul_harvest_private.duel_passive_power(character,''fusion_eclipse'') from public.soul_harvest_character_saves where user_id=r.guest),0);end if;','if m.guest_fusion_eclipse_power is null then m.guest_fusion_eclipse_power:=coalesce((select soul_harvest_private.duel_passive_power(character,''fusion_eclipse'') from public.soul_harvest_character_saves where user_id=r.guest),0);end if;
 if m.guest_fusion_tempest_power is null then m.guest_fusion_tempest_power:=coalesce((select soul_harvest_private.duel_passive_power(character,''fusion_tempest'') from public.soul_harvest_character_saves where user_id=r.guest),0);end if;',1),
 ('host_fusion_eclipse_power=m.host_fusion_eclipse_power,guest_fusion_eclipse_power=m.guest_fusion_eclipse_power,','host_fusion_tempest_power=m.host_fusion_tempest_power,guest_fusion_tempest_power=m.guest_fusion_tempest_power,host_fusion_eclipse_power=m.host_fusion_eclipse_power,guest_fusion_eclipse_power=m.guest_fusion_eclipse_power,',1),
 ('||jsonb_build_object(''fusionEclipseSpellBonus'',4*case when h then m.host_fusion_eclipse_power else m.guest_fusion_eclipse_power end,''otherFusionEclipseSpellBonus'',4*case when h then m.guest_fusion_eclipse_power else m.host_fusion_eclipse_power end,''fusionEclipseDefense'',case when h then m.host_fusion_eclipse_power else m.guest_fusion_eclipse_power end,''otherFusionEclipseDefense'',case when h then m.guest_fusion_eclipse_power else m.host_fusion_eclipse_power end);','||jsonb_build_object(''fusionEclipseSpellBonus'',4*case when h then m.host_fusion_eclipse_power else m.guest_fusion_eclipse_power end,''otherFusionEclipseSpellBonus'',4*case when h then m.guest_fusion_eclipse_power else m.host_fusion_eclipse_power end,''fusionEclipseDefense'',case when h then m.host_fusion_eclipse_power else m.guest_fusion_eclipse_power end,''otherFusionEclipseDefense'',case when h then m.guest_fusion_eclipse_power else m.host_fusion_eclipse_power end)||jsonb_build_object(''fusionTempestSpellBonus'',4*case when h then m.host_fusion_tempest_power else m.guest_fusion_tempest_power end,''otherFusionTempestSpellBonus'',4*case when h then m.guest_fusion_tempest_power else m.host_fusion_tempest_power end,''fusionTempestDefense'',case when h then m.host_fusion_tempest_power else m.guest_fusion_tempest_power end,''otherFusionTempestDefense'',case when h then m.guest_fusion_tempest_power else m.host_fusion_tempest_power end);',1)
 loop
 actual:=(length(f)-length(replace(f,old_text,'')))/length(old_text);
 if actual<>expected then raise exception 'Unexpected duel_tick anchor count: % (expected %)',actual,expected; end if;
 f:=replace(f,old_text,new_text);
 end loop;
 execute f;
end $tempest$;

-- With two fusion and one legendary soul the maximum spell bonus is 28+28+21.
create or replace function soul_harvest_private.duel_int_soul_multiplier(intelligence numeric, bonus_spell_pct numeric)
returns numeric language sql immutable set search_path to '' as $mult$
 select (1+.02*greatest(0,least(28,coalesce(intelligence,0))))*(1+greatest(0,least(77,coalesce(bonus_spell_pct,0)))/100)
$mult$;
