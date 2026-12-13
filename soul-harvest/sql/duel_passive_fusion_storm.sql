-- Storm Bloom Resonance: 4% normalized direct soul damage and 1 DEF per scaled power.
-- Guarded incremental patch; requires the immediately preceding Frostfire Tempest migration.
alter table soul_harvest_private.duel_matches add column host_fusion_storm_power numeric, add column guest_fusion_storm_power numeric;
DO $storm$
declare f text; old_text text; new_text text; expected int; actual int;
begin
 select pg_get_functiondef('soul_harvest_private.duel_tick(text)'::regprocedure) into f;
 if strpos(f,'fusion_storm_power')>0 then raise exception 'Storm Bloom already present'; end if;
 for old_text,new_text,expected in values
 ('4*m.host_fusion_tempest_power','4*m.host_fusion_tempest_power+4*m.host_fusion_storm_power',16),
 ('+m.host_fusion_tempest_power','+m.host_fusion_tempest_power+m.host_fusion_storm_power',16),
 ('if m.host_fusion_tempest_power is null then m.host_fusion_tempest_power:=coalesce((select soul_harvest_private.duel_passive_power(character,''fusion_tempest'') from public.soul_harvest_character_saves where user_id=r.host),0);end if;','if m.host_fusion_tempest_power is null then m.host_fusion_tempest_power:=coalesce((select soul_harvest_private.duel_passive_power(character,''fusion_tempest'') from public.soul_harvest_character_saves where user_id=r.host),0);end if;
 if m.host_fusion_storm_power is null then m.host_fusion_storm_power:=coalesce((select soul_harvest_private.duel_passive_power(character,''fusion_storm'') from public.soul_harvest_character_saves where user_id=r.host),0);end if;',1),
 ('4*m.guest_fusion_tempest_power','4*m.guest_fusion_tempest_power+4*m.guest_fusion_storm_power',16),
 ('+m.guest_fusion_tempest_power','+m.guest_fusion_tempest_power+m.guest_fusion_storm_power',16),
 ('if m.guest_fusion_tempest_power is null then m.guest_fusion_tempest_power:=coalesce((select soul_harvest_private.duel_passive_power(character,''fusion_tempest'') from public.soul_harvest_character_saves where user_id=r.guest),0);end if;','if m.guest_fusion_tempest_power is null then m.guest_fusion_tempest_power:=coalesce((select soul_harvest_private.duel_passive_power(character,''fusion_tempest'') from public.soul_harvest_character_saves where user_id=r.guest),0);end if;
 if m.guest_fusion_storm_power is null then m.guest_fusion_storm_power:=coalesce((select soul_harvest_private.duel_passive_power(character,''fusion_storm'') from public.soul_harvest_character_saves where user_id=r.guest),0);end if;',1),
 ('host_fusion_tempest_power=m.host_fusion_tempest_power,guest_fusion_tempest_power=m.guest_fusion_tempest_power,','host_fusion_storm_power=m.host_fusion_storm_power,guest_fusion_storm_power=m.guest_fusion_storm_power,host_fusion_tempest_power=m.host_fusion_tempest_power,guest_fusion_tempest_power=m.guest_fusion_tempest_power,',1),
 ('||jsonb_build_object(''fusionTempestSpellBonus'',4*case when h then m.host_fusion_tempest_power else m.guest_fusion_tempest_power end,''otherFusionTempestSpellBonus'',4*case when h then m.guest_fusion_tempest_power else m.host_fusion_tempest_power end,''fusionTempestDefense'',case when h then m.host_fusion_tempest_power else m.guest_fusion_tempest_power end,''otherFusionTempestDefense'',case when h then m.guest_fusion_tempest_power else m.host_fusion_tempest_power end);','||jsonb_build_object(''fusionTempestSpellBonus'',4*case when h then m.host_fusion_tempest_power else m.guest_fusion_tempest_power end,''otherFusionTempestSpellBonus'',4*case when h then m.guest_fusion_tempest_power else m.host_fusion_tempest_power end,''fusionTempestDefense'',case when h then m.host_fusion_tempest_power else m.guest_fusion_tempest_power end,''otherFusionTempestDefense'',case when h then m.guest_fusion_tempest_power else m.host_fusion_tempest_power end)||jsonb_build_object(''fusionStormSpellBonus'',4*case when h then m.host_fusion_storm_power else m.guest_fusion_storm_power end,''otherFusionStormSpellBonus'',4*case when h then m.guest_fusion_storm_power else m.host_fusion_storm_power end,''fusionStormDefense'',case when h then m.host_fusion_storm_power else m.guest_fusion_storm_power end,''otherFusionStormDefense'',case when h then m.guest_fusion_storm_power else m.host_fusion_storm_power end);',1)
 loop
 actual:=(length(f)-length(replace(f,old_text,'')))/length(old_text);
 if actual<>expected then raise exception 'Unexpected duel_tick anchor count: % (expected %)',actual,expected; end if;
 f:=replace(f,old_text,new_text);
 end loop;
 execute f;
end $storm$;

-- With three fusion souls the maximum spell bonus is 28+28+28.
create or replace function soul_harvest_private.duel_int_soul_multiplier(intelligence numeric, bonus_spell_pct numeric)
returns numeric language sql immutable set search_path to '' as $mult$
 select (1+.02*greatest(0,least(28,coalesce(intelligence,0))))*(1+greatest(0,least(84,coalesce(bonus_spell_pct,0)))/100)
$mult$;
