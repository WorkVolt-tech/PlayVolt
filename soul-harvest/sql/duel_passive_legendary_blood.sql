alter table soul_harvest_private.duel_matches add column if not exists host_legendary_blood_power numeric, add column if not exists guest_legendary_blood_power numeric;
create or replace function soul_harvest_private.duel_int_soul_multiplier(intelligence numeric,bonus_spell_pct numeric)
returns numeric language sql immutable set search_path to '' as $$
 select (1+.02*greatest(0,least(28,coalesce(intelligence,0))))*(1+greatest(0,least(63,coalesce(bonus_spell_pct,0)))/100)
$$;
revoke all on function soul_harvest_private.duel_int_soul_multiplier(numeric,numeric) from public,anon,authenticated;
CREATE OR REPLACE FUNCTION soul_harvest_private.duel_tick(input text DEFAULT 'idle'::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare u uuid:=auth.uid();r soul_harvest_private.duel_rooms%rowtype;m soul_harvest_private.duel_matches%rowtype;t timestamptz:=clock_timestamp();dt numeric;h boolean;d integer; hw jsonb;gw jsonb;hc integer;gc integer; step integer; power numeric; reach integer; command text; jump boolean; move text; dash boolean; dash_dt numeric; hpj jsonb;gpj jsonb; shot jsonb; shots jsonb; nx numeric; travel numeric; target_x numeric; target_y numeric; target_dash timestamptz; target_guard timestamptz; from_host boolean; hit boolean; load jsonb; skill jsonb; sid text; slot integer; cost integer; cd integer; effect text; caster_x numeric; caster_y numeric; victim_x numeric; victim_y numeric; canhit boolean; status jsonb; applied jsonb; victim_status jsonb; k text; until_at timestamptz; poison_ticks integer; shot_dt numeric; ny numeric; fraction numeric; old_y numeric; impact_y numeric; impulse numeric; force_dir integer; push_result jsonb; aura jsonb; auras jsonb; aura_kind text; aura_profile jsonb; aura_x numeric; aura_y numeric; aura_next timestamptz; aura_end timestamptz; aura_hit boolean; aura_owner_hp integer; aura_last_hp integer; hazard jsonb; hazards jsonb; hazard_kind text; hazard_x numeric; hazard_radius numeric; hazard_start timestamptz; hazard_end timestamptz; hazard_next timestamptz; hazard_hit boolean; pet jsonb; pets jsonb; pet_kind text; pet_x numeric; pet_y numeric; pet_end timestamptz; pet_next timestamptz; pet_period integer; defense jsonb; ballistic_v numeric; ballistic_g numeric; ballistic_floor numeric; ballistic_land boolean; ballistic_time numeric; spark_i integer; spark_angle double precision; spark_x numeric; spark_y numeric; spark_elapsed numeric; spark_hit boolean;
begin
 if u is null or coalesce(auth.jwt()->>'is_anonymous','false')='true' then raise exception 'Sign in required';end if;
 if input is null or input !~ '^(idle|left|right|attack|guard|rematch|jump|jump_left|jump_right|attack_left|attack_right|jump_attack|jump_attack_left|jump_attack_right|dash|dash_left|dash_right|reload|skill1|skill2)$' then raise exception 'Invalid input';end if;
 command:=input;dash:=command like 'dash%';jump:=command like 'jump%';move:=case when command like '%left' then 'left' when command like '%right' then 'right' else 'idle' end;
 if command like '%attack%' then input:='attack';elsif jump or dash then input:='idle';end if;
 perform pg_advisory_xact_lock(812423621);t:=clock_timestamp();
 select * into r from soul_harvest_private.duel_rooms where host=u or guest=u limit 1;
 if r.id is null or r.guest is null or not(r.host_ready and r.guest_ready) then return null;end if;
 h:=r.host=u;
 insert into soul_harvest_private.duel_matches(room_id) values(r.id) on conflict do nothing;
 select * into m from soul_harvest_private.duel_matches where room_id=r.id for update;
 if m.finished and input='rematch' then
 if h then m.host_rematch:=true;else m.guest_rematch:=true;end if;
 update soul_harvest_private.duel_matches set host_rematch=m.host_rematch,guest_rematch=m.guest_rematch where room_id=r.id;
 if m.host_rematch and m.guest_rematch then
 delete from soul_harvest_private.duel_matches where room_id=r.id;
 insert into soul_harvest_private.duel_matches(room_id) values(r.id) returning * into m;
 end if;
 end if;
 if input='rematch' then input:='idle';end if;
 if m.host_bat_speed is null then
 m.host_bat_speed:=coalesce((select soul_harvest_private.duel_bat_passive(character) from public.soul_harvest_character_saves where user_id=r.host),0);end if;
 if m.guest_bat_speed is null then
 m.guest_bat_speed:=coalesce((select soul_harvest_private.duel_bat_passive(character) from public.soul_harvest_character_saves where user_id=r.guest),0);end if;
 if m.host_bone_str is null then
 m.host_bone_str:=coalesce((select soul_harvest_private.duel_bone_passive(character) from public.soul_harvest_character_saves where user_id=r.host),0);end if;
 if m.guest_bone_str is null then
 m.guest_bone_str:=coalesce((select soul_harvest_private.duel_bone_passive(character) from public.soul_harvest_character_saves where user_id=r.guest),0);end if;
 if m.host_ghost_luk is null then m.host_ghost_luk:=coalesce((select soul_harvest_private.duel_ghost_passive(character) from public.soul_harvest_character_saves where user_id=r.host),0);end if;
 if m.guest_ghost_luk is null then m.guest_ghost_luk:=coalesce((select soul_harvest_private.duel_ghost_passive(character) from public.soul_harvest_character_saves where user_id=r.guest),0);end if;
 if m.host_blood_ls is null then m.host_blood_ls:=coalesce((select soul_harvest_private.duel_blood_passive(character) from public.soul_harvest_character_saves where user_id=r.host),0);end if;
 if m.guest_blood_ls is null then m.guest_blood_ls:=coalesce((select soul_harvest_private.duel_blood_passive(character) from public.soul_harvest_character_saves where user_id=r.guest),0);end if;
 if m.host_shadow_dex is null then m.host_shadow_dex:=coalesce((select soul_harvest_private.duel_shadow_passive(character) from public.soul_harvest_character_saves where user_id=r.host),0);end if;
 if m.guest_shadow_dex is null then m.guest_shadow_dex:=coalesce((select soul_harvest_private.duel_shadow_passive(character) from public.soul_harvest_character_saves where user_id=r.guest),0);end if;
 if m.host_lightning_crit is null then m.host_lightning_crit:=coalesce((select soul_harvest_private.duel_lightning_passive(character) from public.soul_harvest_character_saves where user_id=r.host),0);end if;
 if m.guest_lightning_crit is null then m.guest_lightning_crit:=coalesce((select soul_harvest_private.duel_lightning_passive(character) from public.soul_harvest_character_saves where user_id=r.guest),0);end if;
 if m.host_ice_def is null then m.host_ice_def:=coalesce((select soul_harvest_private.duel_ice_passive(character) from public.soul_harvest_character_saves where user_id=r.host),0);end if;
 if m.guest_ice_def is null then m.guest_ice_def:=coalesce((select soul_harvest_private.duel_ice_passive(character) from public.soul_harvest_character_saves where user_id=r.guest),0);end if;
 if m.host_skull_int is null then m.host_skull_int:=coalesce((select soul_harvest_private.duel_skull_passive(character) from public.soul_harvest_character_saves where user_id=r.host),0);m.host_mp:=m.host_mp+4*m.host_skull_int;end if;
 if m.guest_skull_int is null then m.guest_skull_int:=coalesce((select soul_harvest_private.duel_skull_passive(character) from public.soul_harvest_character_saves where user_id=r.guest),0);m.guest_mp:=m.guest_mp+4*m.guest_skull_int;end if;
 if m.host_drain_vit is null then m.host_drain_vit:=coalesce((select soul_harvest_private.duel_drain_passive(character) from public.soul_harvest_character_saves where user_id=r.host),0);if not m.finished and m.host_hp>0 then m.host_hp:=m.host_hp+soul_harvest_private.duel_max_hp(m.host_drain_vit)-100;end if;end if;
 if m.guest_drain_vit is null then m.guest_drain_vit:=coalesce((select soul_harvest_private.duel_drain_passive(character) from public.soul_harvest_character_saves where user_id=r.guest),0);if not m.finished and m.guest_hp>0 then m.guest_hp:=m.guest_hp+soul_harvest_private.duel_max_hp(m.guest_drain_vit)-100;end if;end if;
 if m.host_fire_bonus is null then m.host_fire_bonus:=coalesce((select soul_harvest_private.duel_fire_passive(character) from public.soul_harvest_character_saves where user_id=r.host),0);end if;
 if m.guest_fire_bonus is null then m.guest_fire_bonus:=coalesce((select soul_harvest_private.duel_fire_passive(character) from public.soul_harvest_character_saves where user_id=r.guest),0);end if;
 if m.host_venom_bonus is null then m.host_venom_bonus:=coalesce((select soul_harvest_private.duel_venom_passive(character) from public.soul_harvest_character_saves where user_id=r.host),0);end if;
 if m.guest_venom_bonus is null then m.guest_venom_bonus:=coalesce((select soul_harvest_private.duel_venom_passive(character) from public.soul_harvest_character_saves where user_id=r.guest),0);end if;
 if m.host_thorn_hp is null then m.host_thorn_hp:=coalesce((select soul_harvest_private.duel_thorn_passive(character) from public.soul_harvest_character_saves where user_id=r.host),0);if not m.finished and m.host_hp>0 then m.host_hp:=m.host_hp+m.host_thorn_hp;end if;end if;
 if m.guest_thorn_hp is null then m.guest_thorn_hp:=coalesce((select soul_harvest_private.duel_thorn_passive(character) from public.soul_harvest_character_saves where user_id=r.guest),0);if not m.finished and m.guest_hp>0 then m.guest_hp:=m.guest_hp+m.guest_thorn_hp;end if;end if;
 if m.host_gear_damage_pct is null then m.host_gear_damage_pct:=coalesce((select soul_harvest_private.duel_gear_passive(character) from public.soul_harvest_character_saves where user_id=r.host),0);end if;
 if m.guest_gear_damage_pct is null then m.guest_gear_damage_pct:=coalesce((select soul_harvest_private.duel_gear_passive(character) from public.soul_harvest_character_saves where user_id=r.guest),0);end if;
 if m.host_holy_bonus is null then m.host_holy_bonus:=coalesce((select soul_harvest_private.duel_holy_passive(character) from public.soul_harvest_character_saves where user_id=r.host),0);end if;
 if m.guest_holy_bonus is null then m.guest_holy_bonus:=coalesce((select soul_harvest_private.duel_holy_passive(character) from public.soul_harvest_character_saves where user_id=r.guest),0);end if;
 if m.host_void_crit_damage is null then m.host_void_crit_damage:=coalesce((select soul_harvest_private.duel_void_passive(character) from public.soul_harvest_character_saves where user_id=r.host),0);end if;
 if m.guest_void_crit_damage is null then m.guest_void_crit_damage:=coalesce((select soul_harvest_private.duel_void_passive(character) from public.soul_harvest_character_saves where user_id=r.guest),0);end if;
 if m.host_bramble_power is null then m.host_bramble_power:=coalesce((select soul_harvest_private.duel_passive_power(character,'bramble') from public.soul_harvest_character_saves where user_id=r.host),0);if not m.finished and m.host_hp>0 then m.host_hp:=m.host_hp+round(5*m.host_bramble_power)::integer;end if;end if;
 if m.guest_bramble_power is null then m.guest_bramble_power:=coalesce((select soul_harvest_private.duel_passive_power(character,'bramble') from public.soul_harvest_character_saves where user_id=r.guest),0);if not m.finished and m.guest_hp>0 then m.guest_hp:=m.guest_hp+round(5*m.guest_bramble_power)::integer;end if;end if;
 if m.host_wisp_power is null then m.host_wisp_power:=coalesce((select soul_harvest_private.duel_passive_power(character,'wisp') from public.soul_harvest_character_saves where user_id=r.host),0);if not m.finished and m.host_hp>0 then m.host_hp:=m.host_hp+round(4*m.host_wisp_power)::integer;end if;end if;
 if m.guest_wisp_power is null then m.guest_wisp_power:=coalesce((select soul_harvest_private.duel_passive_power(character,'wisp') from public.soul_harvest_character_saves where user_id=r.guest),0);if not m.finished and m.guest_hp>0 then m.guest_hp:=m.guest_hp+round(4*m.guest_wisp_power)::integer;end if;end if;
 if m.host_briar_power is null then m.host_briar_power:=coalesce((select soul_harvest_private.duel_passive_power(character,'briar') from public.soul_harvest_character_saves where user_id=r.host),0);if not m.finished and m.host_hp>0 then m.host_hp:=m.host_hp+round(4*m.host_briar_power)::integer;end if;end if;
 if m.guest_briar_power is null then m.guest_briar_power:=coalesce((select soul_harvest_private.duel_passive_power(character,'briar') from public.soul_harvest_character_saves where user_id=r.guest),0);if not m.finished and m.guest_hp>0 then m.guest_hp:=m.guest_hp+round(4*m.guest_briar_power)::integer;end if;end if;
 if m.host_ghoul_power is null then m.host_ghoul_power:=coalesce((select soul_harvest_private.duel_passive_power(character,'ghoul') from public.soul_harvest_character_saves where user_id=r.host),0);end if;
 if m.guest_ghoul_power is null then m.guest_ghoul_power:=coalesce((select soul_harvest_private.duel_passive_power(character,'ghoul') from public.soul_harvest_character_saves where user_id=r.guest),0);end if;
 if m.host_rot_power is null then m.host_rot_power:=coalesce((select soul_harvest_private.duel_passive_power(character,'rot') from public.soul_harvest_character_saves where user_id=r.host),0);if not m.finished and m.host_hp>0 then m.host_hp:=m.host_hp+round(6*m.host_rot_power)::integer;end if;end if;
 if m.guest_rot_power is null then m.guest_rot_power:=coalesce((select soul_harvest_private.duel_passive_power(character,'rot') from public.soul_harvest_character_saves where user_id=r.guest),0);if not m.finished and m.guest_hp>0 then m.guest_hp:=m.guest_hp+round(6*m.guest_rot_power)::integer;end if;end if;
 if m.host_plague_power is null then m.host_plague_power:=coalesce((select soul_harvest_private.duel_passive_power(character,'plague') from public.soul_harvest_character_saves where user_id=r.host),0);end if;
 if m.guest_plague_power is null then m.guest_plague_power:=coalesce((select soul_harvest_private.duel_passive_power(character,'plague') from public.soul_harvest_character_saves where user_id=r.guest),0);end if;
 if m.host_hex_power is null then m.host_hex_power:=coalesce((select soul_harvest_private.duel_passive_power(character,'hex') from public.soul_harvest_character_saves where user_id=r.host),0);if not m.finished and m.host_hp>0 then m.host_mp:=m.host_mp+4*m.host_hex_power;end if;end if;
 if m.guest_hex_power is null then m.guest_hex_power:=coalesce((select soul_harvest_private.duel_passive_power(character,'hex') from public.soul_harvest_character_saves where user_id=r.guest),0);if not m.finished and m.guest_hp>0 then m.guest_mp:=m.guest_mp+4*m.guest_hex_power;end if;end if;
 if m.host_miasma_power is null then m.host_miasma_power:=coalesce((select soul_harvest_private.duel_passive_power(character,'miasma') from public.soul_harvest_character_saves where user_id=r.host),0);end if;
 if m.guest_miasma_power is null then m.guest_miasma_power:=coalesce((select soul_harvest_private.duel_passive_power(character,'miasma') from public.soul_harvest_character_saves where user_id=r.guest),0);end if;
 if m.host_brass_power is null then m.host_brass_power:=coalesce((select soul_harvest_private.duel_passive_power(character,'brass') from public.soul_harvest_character_saves where user_id=r.host),0);end if;
 if m.guest_brass_power is null then m.guest_brass_power:=coalesce((select soul_harvest_private.duel_passive_power(character,'brass') from public.soul_harvest_character_saves where user_id=r.guest),0);end if;
 if m.host_tesla_power is null then m.host_tesla_power:=coalesce((select soul_harvest_private.duel_passive_power(character,'tesla') from public.soul_harvest_character_saves where user_id=r.host),0);if not m.finished and m.host_hp>0 then m.host_mp:=m.host_mp+5*m.host_tesla_power;end if;end if;
 if m.guest_tesla_power is null then m.guest_tesla_power:=coalesce((select soul_harvest_private.duel_passive_power(character,'tesla') from public.soul_harvest_character_saves where user_id=r.guest),0);if not m.finished and m.guest_hp>0 then m.guest_mp:=m.guest_mp+5*m.guest_tesla_power;end if;end if;
 if m.host_spark_power is null then m.host_spark_power:=coalesce((select soul_harvest_private.duel_passive_power(character,'spark') from public.soul_harvest_character_saves where user_id=r.host),0);end if;
 if m.guest_spark_power is null then m.guest_spark_power:=coalesce((select soul_harvest_private.duel_passive_power(character,'spark') from public.soul_harvest_character_saves where user_id=r.guest),0);end if;
 if m.host_tinker_power is null then m.host_tinker_power:=coalesce((select soul_harvest_private.duel_passive_power(character,'tinker') from public.soul_harvest_character_saves where user_id=r.host),0);end if;
 if m.guest_tinker_power is null then m.guest_tinker_power:=coalesce((select soul_harvest_private.duel_passive_power(character,'tinker') from public.soul_harvest_character_saves where user_id=r.guest),0);end if;
 if m.host_gyro_power is null then m.host_gyro_power:=coalesce((select soul_harvest_private.duel_passive_power(character,'gyro') from public.soul_harvest_character_saves where user_id=r.host),0);end if;
 if m.guest_gyro_power is null then m.guest_gyro_power:=coalesce((select soul_harvest_private.duel_passive_power(character,'gyro') from public.soul_harvest_character_saves where user_id=r.guest),0);end if;
 if m.host_rimespear_power is null then m.host_rimespear_power:=coalesce((select soul_harvest_private.duel_passive_power(character,'rimespear') from public.soul_harvest_character_saves where user_id=r.host),0);end if;
 if m.guest_rimespear_power is null then m.guest_rimespear_power:=coalesce((select soul_harvest_private.duel_passive_power(character,'rimespear') from public.soul_harvest_character_saves where user_id=r.guest),0);end if;
 if m.host_frostwing_power is null then m.host_frostwing_power:=coalesce((select soul_harvest_private.duel_passive_power(character,'frostwing') from public.soul_harvest_character_saves where user_id=r.host),0);end if;
 if m.guest_frostwing_power is null then m.guest_frostwing_power:=coalesce((select soul_harvest_private.duel_passive_power(character,'frostwing') from public.soul_harvest_character_saves where user_id=r.guest),0);end if;
 if m.host_rimeshroud_power is null then m.host_rimeshroud_power:=coalesce((select soul_harvest_private.duel_passive_power(character,'rimeshroud') from public.soul_harvest_character_saves where user_id=r.host),0);end if;
 if m.guest_rimeshroud_power is null then m.guest_rimeshroud_power:=coalesce((select soul_harvest_private.duel_passive_power(character,'rimeshroud') from public.soul_harvest_character_saves where user_id=r.guest),0);end if;
 if m.host_glacier_power is null then m.host_glacier_power:=coalesce((select soul_harvest_private.duel_passive_power(character,'glacier') from public.soul_harvest_character_saves where user_id=r.host),0);if not m.finished and m.host_hp>0 then m.host_hp:=m.host_hp+soul_harvest_private.duel_max_hp(m.host_drain_vit+m.host_glacier_power)-soul_harvest_private.duel_max_hp(m.host_drain_vit);end if;end if;
 if m.guest_glacier_power is null then m.guest_glacier_power:=coalesce((select soul_harvest_private.duel_passive_power(character,'glacier') from public.soul_harvest_character_saves where user_id=r.guest),0);if not m.finished and m.guest_hp>0 then m.guest_hp:=m.guest_hp+soul_harvest_private.duel_max_hp(m.guest_drain_vit+m.guest_glacier_power)-soul_harvest_private.duel_max_hp(m.guest_drain_vit);end if;end if;
 if m.host_avalanche_power is null then m.host_avalanche_power:=coalesce((select soul_harvest_private.duel_passive_power(character,'avalanche') from public.soul_harvest_character_saves where user_id=r.host),0);if not m.finished and m.host_hp>0 then m.host_hp:=m.host_hp+round(6*m.host_avalanche_power)::integer;end if;end if;
 if m.guest_avalanche_power is null then m.guest_avalanche_power:=coalesce((select soul_harvest_private.duel_passive_power(character,'avalanche') from public.soul_harvest_character_saves where user_id=r.guest),0);if not m.finished and m.guest_hp>0 then m.guest_hp:=m.guest_hp+round(6*m.guest_avalanche_power)::integer;end if;end if;
 if m.host_aegis_power is null then m.host_aegis_power:=coalesce((select soul_harvest_private.duel_passive_power(character,'aegis') from public.soul_harvest_character_saves where user_id=r.host),0);end if;
 if m.guest_aegis_power is null then m.guest_aegis_power:=coalesce((select soul_harvest_private.duel_passive_power(character,'aegis') from public.soul_harvest_character_saves where user_id=r.guest),0);end if;
 if m.host_seraph_power is null then m.host_seraph_power:=coalesce((select soul_harvest_private.duel_passive_power(character,'seraph') from public.soul_harvest_character_saves where user_id=r.host),0);end if;
 if m.guest_seraph_power is null then m.guest_seraph_power:=coalesce((select soul_harvest_private.duel_passive_power(character,'seraph') from public.soul_harvest_character_saves where user_id=r.guest),0);end if;
 if m.host_statue_power is null then m.host_statue_power:=coalesce((select soul_harvest_private.duel_passive_power(character,'statue') from public.soul_harvest_character_saves where user_id=r.host),0);if not m.finished and m.host_hp>0 then m.host_hp:=m.host_hp+soul_harvest_private.duel_max_hp(m.host_drain_vit+m.host_glacier_power+m.host_statue_power)-soul_harvest_private.duel_max_hp(m.host_drain_vit+m.host_glacier_power);end if;end if;
 if m.guest_statue_power is null then m.guest_statue_power:=coalesce((select soul_harvest_private.duel_passive_power(character,'statue') from public.soul_harvest_character_saves where user_id=r.guest),0);if not m.finished and m.guest_hp>0 then m.guest_hp:=m.guest_hp+soul_harvest_private.duel_max_hp(m.guest_drain_vit+m.guest_glacier_power+m.guest_statue_power)-soul_harvest_private.duel_max_hp(m.guest_drain_vit+m.guest_glacier_power);end if;end if;
 if m.host_voidphase_power is null then m.host_voidphase_power:=coalesce((select soul_harvest_private.duel_passive_power(character,'voidphase') from public.soul_harvest_character_saves where user_id=r.host),0);end if;
 if m.guest_voidphase_power is null then m.guest_voidphase_power:=coalesce((select soul_harvest_private.duel_passive_power(character,'voidphase') from public.soul_harvest_character_saves where user_id=r.guest),0);end if;
 if m.host_abyssal_power is null then m.host_abyssal_power:=coalesce((select soul_harvest_private.duel_passive_power(character,'abyssal') from public.soul_harvest_character_saves where user_id=r.host),0);end if;
 if m.guest_abyssal_power is null then m.guest_abyssal_power:=coalesce((select soul_harvest_private.duel_passive_power(character,'abyssal') from public.soul_harvest_character_saves where user_id=r.guest),0);end if;
 if m.host_voidbat_power is null then m.host_voidbat_power:=coalesce((select soul_harvest_private.duel_passive_power(character,'voidbat') from public.soul_harvest_character_saves where user_id=r.host),0);end if;
 if m.guest_voidbat_power is null then m.guest_voidbat_power:=coalesce((select soul_harvest_private.duel_passive_power(character,'voidbat') from public.soul_harvest_character_saves where user_id=r.guest),0);end if;
 if m.host_caller_power is null then m.host_caller_power:=coalesce((select soul_harvest_private.duel_passive_power(character,'caller') from public.soul_harvest_character_saves where user_id=r.host),0);if not m.finished and m.host_hp>0 then m.host_mp:=m.host_mp+4*m.host_caller_power;end if;end if;
 if m.guest_caller_power is null then m.guest_caller_power:=coalesce((select soul_harvest_private.duel_passive_power(character,'caller') from public.soul_harvest_character_saves where user_id=r.guest),0);if not m.finished and m.guest_hp>0 then m.guest_mp:=m.guest_mp+4*m.guest_caller_power;end if;end if;
 if m.host_husk_power is null then m.host_husk_power:=coalesce((select soul_harvest_private.duel_passive_power(character,'husk') from public.soul_harvest_character_saves where user_id=r.host),0);end if;
 if m.guest_husk_power is null then m.guest_husk_power:=coalesce((select soul_harvest_private.duel_passive_power(character,'husk') from public.soul_harvest_character_saves where user_id=r.guest),0);end if;
 if m.host_echo_retainer_power is null then m.host_echo_retainer_power:=coalesce((select soul_harvest_private.duel_passive_power(character,'echo_retainer') from public.soul_harvest_character_saves where user_id=r.host),0);end if;
 if m.guest_echo_retainer_power is null then m.guest_echo_retainer_power:=coalesce((select soul_harvest_private.duel_passive_power(character,'echo_retainer') from public.soul_harvest_character_saves where user_id=r.guest),0);end if;
 if m.host_echo_memory_power is null then m.host_echo_memory_power:=coalesce((select soul_harvest_private.duel_passive_power(character,'echo_memory') from public.soul_harvest_character_saves where user_id=r.host),0);if not m.finished and m.host_hp>0 then m.host_mp:=m.host_mp+6*m.host_echo_memory_power;end if;end if;
 if m.guest_echo_memory_power is null then m.guest_echo_memory_power:=coalesce((select soul_harvest_private.duel_passive_power(character,'echo_memory') from public.soul_harvest_character_saves where user_id=r.guest),0);if not m.finished and m.guest_hp>0 then m.guest_mp:=m.guest_mp+6*m.guest_echo_memory_power;end if;end if;
 if m.host_echo_scribe_power is null then m.host_echo_scribe_power:=coalesce((select soul_harvest_private.duel_passive_power(character,'echo_scribe') from public.soul_harvest_character_saves where user_id=r.host),0);end if;
 if m.guest_echo_scribe_power is null then m.guest_echo_scribe_power:=coalesce((select soul_harvest_private.duel_passive_power(character,'echo_scribe') from public.soul_harvest_character_saves where user_id=r.guest),0);end if;
 if m.host_legendary_ash_power is null then m.host_legendary_ash_power:=coalesce((select soul_harvest_private.duel_passive_power(character,'legendary_soul_ash') from public.soul_harvest_character_saves where user_id=r.host),0);end if;
 if m.guest_legendary_ash_power is null then m.guest_legendary_ash_power:=coalesce((select soul_harvest_private.duel_passive_power(character,'legendary_soul_ash') from public.soul_harvest_character_saves where user_id=r.guest),0);end if;
 if m.host_legendary_blood_power is null then m.host_legendary_blood_power:=coalesce((select soul_harvest_private.duel_passive_power(character,'legendary_soul_blood') from public.soul_harvest_character_saves where user_id=r.host),0);end if;
 if m.guest_legendary_blood_power is null then m.guest_legendary_blood_power:=coalesce((select soul_harvest_private.duel_passive_power(character,'legendary_soul_blood') from public.soul_harvest_character_saves where user_id=r.guest),0);end if;
 hw:=soul_harvest_private.duel_weapon(r.id,r.host);gw:=soul_harvest_private.duel_weapon(r.id,r.guest);
 hw:=hw||jsonb_build_object('holyDamage',soul_harvest_private.duel_holy_damage((hw->>'damage')::numeric,m.host_holy_bonus+2*m.host_aegis_power+2*m.host_seraph_power));
 gw:=gw||jsonb_build_object('holyDamage',soul_harvest_private.duel_holy_damage((gw->>'damage')::numeric,m.guest_holy_bonus+2*m.guest_aegis_power+2*m.guest_seraph_power));
 hw:=hw||jsonb_build_object('poisonDamage',soul_harvest_private.duel_poison_damage((hw->>'damage')::numeric,m.host_venom_bonus+m.host_rot_power+m.host_plague_power+m.host_miasma_power));
 gw:=gw||jsonb_build_object('poisonDamage',soul_harvest_private.duel_poison_damage((gw->>'damage')::numeric,m.guest_venom_bonus+m.guest_rot_power+m.guest_plague_power+m.guest_miasma_power));
 hw:=hw||jsonb_build_object('fireDamage',soul_harvest_private.duel_fire_damage((hw->>'damage')::numeric,m.host_fire_bonus));
 gw:=gw||jsonb_build_object('fireDamage',soul_harvest_private.duel_fire_damage((gw->>'damage')::numeric,m.guest_fire_bonus));
 hw:=hw||jsonb_build_object('damage',(hw->>'damage')::numeric*(1+.02*(m.host_bone_str+m.host_ghoul_power+m.host_tinker_power+m.host_rimespear_power+m.host_avalanche_power+m.host_abyssal_power+m.host_husk_power)*soul_harvest_private.duel_strength_scale(hw->>'type')+.01*(m.host_ghost_luk+m.host_wisp_power+m.host_miasma_power+m.host_spark_power+m.host_rimeshroud_power+m.host_seraph_power)*case when hw->>'type' in ('daggers','bow','glock','staff') then 1 else 0 end+.02*m.host_shadow_dex*soul_harvest_private.duel_dexterity_scale(hw->>'type')+.02*(m.host_skull_int+m.host_hex_power+m.host_caller_power)*soul_harvest_private.duel_intelligence_scale(hw->>'type')+.01*(m.host_drain_vit+m.host_glacier_power+m.host_statue_power)*case when hw->>'type' in ('greatsword','axe','bazooka') then 1 else 0 end));
 gw:=gw||jsonb_build_object('damage',(gw->>'damage')::numeric*(1+.02*(m.guest_bone_str+m.guest_ghoul_power+m.guest_tinker_power+m.guest_rimespear_power+m.guest_avalanche_power+m.guest_abyssal_power+m.guest_husk_power)*soul_harvest_private.duel_strength_scale(gw->>'type')+.01*(m.guest_ghost_luk+m.guest_wisp_power+m.guest_miasma_power+m.guest_spark_power+m.guest_rimeshroud_power+m.guest_seraph_power)*case when gw->>'type' in ('daggers','bow','glock','staff') then 1 else 0 end+.02*m.guest_shadow_dex*soul_harvest_private.duel_dexterity_scale(gw->>'type')+.02*(m.guest_skull_int+m.guest_hex_power+m.guest_caller_power)*soul_harvest_private.duel_intelligence_scale(gw->>'type')+.01*(m.guest_drain_vit+m.guest_glacier_power+m.guest_statue_power)*case when gw->>'type' in ('greatsword','axe','bazooka') then 1 else 0 end));
 hw:=hw||jsonb_build_object('damage',soul_harvest_private.duel_gear_damage((hw->>'damage')::numeric,m.host_gear_damage_pct+m.host_brass_power+m.host_tinker_power+m.host_gyro_power+2*m.host_echo_retainer_power));
 hw:=hw||jsonb_build_object('duration',soul_harvest_private.duel_weapon_interval((hw->>'duration')::numeric,m.host_bat_speed+2*m.host_briar_power+2*m.host_plague_power+2*m.host_gyro_power+2*m.host_frostwing_power+2*m.host_voidbat_power),'cooldown',soul_harvest_private.duel_weapon_interval((hw->>'cooldown')::numeric,m.host_bat_speed+2*m.host_briar_power+2*m.host_plague_power+2*m.host_gyro_power+2*m.host_frostwing_power+2*m.host_voidbat_power));
 gw:=gw||jsonb_build_object('damage',soul_harvest_private.duel_gear_damage((gw->>'damage')::numeric,m.guest_gear_damage_pct+m.guest_brass_power+m.guest_tinker_power+m.guest_gyro_power+2*m.guest_echo_retainer_power));
 gw:=gw||jsonb_build_object('duration',soul_harvest_private.duel_weapon_interval((gw->>'duration')::numeric,m.guest_bat_speed+2*m.guest_briar_power+2*m.guest_plague_power+2*m.guest_gyro_power+2*m.guest_frostwing_power+2*m.guest_voidbat_power),'cooldown',soul_harvest_private.duel_weapon_interval((gw->>'cooldown')::numeric,m.guest_bat_speed+2*m.guest_briar_power+2*m.guest_plague_power+2*m.guest_gyro_power+2*m.guest_frostwing_power+2*m.guest_voidbat_power));
 hc:=soul_harvest_private.duel_chain_length(hw->>'type');gc:=soul_harvest_private.duel_chain_length(gw->>'type');
 hpj:=soul_harvest_private.duel_projectile_profile(hw->>'type');gpj:=soul_harvest_private.duel_projectile_profile(gw->>'type');
 if m.host_ammo is null then m.host_ammo:=(hpj->>'mag')::integer;end if;
 if m.guest_ammo is null then m.guest_ammo:=(gpj->>'mag')::integer;end if;
 if m.host_skills is null then m.host_skills:=soul_harvest_private.duel_soul_loadout(r.host);end if;
 if m.guest_skills is null then m.guest_skills:=soul_harvest_private.duel_soul_loadout(r.guest);end if;
 dt:=least(.3,greatest(0,extract(epoch from t-m.updated_at)));
 if not m.finished and t>=m.starts_at then
 if t-m.host_seen>interval '15 seconds' and t-m.guest_seen>interval '15 seconds' then m.finished:=true;
 elsif t-m.host_seen>interval '15 seconds' then m.finished:=true;m.winner:=r.guest;
 elsif t-m.guest_seen>interval '15 seconds' then m.finished:=true;m.winner:=r.host;
 else
 -- Status durations are server-owned; poison uses a bounded fixed tick cadence.
 for k in select unnest(array['host','guest']) loop
 status:=case when k='host' then m.host_status else m.guest_status end;
 poison_ticks:=0;
 while coalesce((status->>'poison_next')::timestamptz,'infinity'::timestamptz)<=t and (status->>'poison_next')::timestamptz<=(status->>'poison')::timestamptz and poison_ticks<8 loop
 poison_ticks:=poison_ticks+1;
 status:=jsonb_set(status,'{poison_next}',to_jsonb((status->>'poison_next')::timestamptz+interval '1 second'));
 end loop;
 if soul_harvest_private.duel_status_active(status,'burn',t) and coalesce((status->>'burn_next')::timestamptz,'infinity'::timestamptz)<=t then
 if k='host' then m.host_hp:=greatest(0,m.host_hp-2);else m.guest_hp:=greatest(0,m.guest_hp-2);end if;
 status:=status||jsonb_build_object('burn_next',t+interval '1 second');
 end if;
 if poison_ticks>0 then
 if k='host' then m.host_hp:=greatest(0,m.host_hp-poison_ticks*2);else m.guest_hp:=greatest(0,m.guest_hp-poison_ticks*2);end if;
 end if;
 for sid in select unnest(array['freeze','root','hex','poison','stagger','resolve','burn']) loop
 if (status->>sid)::timestamptz<=t then status:=status-sid;if sid='poison' then status:=status-'poison_next';end if;end if;
 end loop;
 if k='host' then m.host_status:=status;else m.guest_status:=status;end if;
 end loop;
 -- Positive height is above the arena floor. Exact constant-gravity integration.
 if (m.host_y>0 or m.host_vy>0) and coalesce(m.host_dash_until,'-infinity'::timestamptz)<=t then
 m.host_y:=greatest(0,m.host_y+m.host_vy*dt-450*dt*dt);m.host_vy:=case when m.host_y=0 then 0 else m.host_vy-900*dt end;
 end if;
 if (m.guest_y>0 or m.guest_vy>0) and coalesce(m.guest_dash_until,'-infinity'::timestamptz)<=t then
 m.guest_y:=greatest(0,m.guest_y+m.guest_vy*dt-450*dt*dt);m.guest_vy:=case when m.guest_y=0 then 0 else m.guest_vy-900*dt end;
 end if;
 if h then
 if jump and not ((soul_harvest_private.duel_status_active(m.host_status,'freeze',t) or soul_harvest_private.duel_status_active(m.host_status,'stone',t)) or soul_harvest_private.duel_status_active(m.host_status,'stagger',t)) and not soul_harvest_private.duel_status_active(m.host_status,'root',t) and not soul_harvest_private.duel_status_active(m.host_status,'glacier_charge',t) and not m.host_jump_held and m.host_y=0 and m.host_vy=0 then m.host_vy:=360;end if;m.host_jump_held:=jump;
 else
 if jump and not ((soul_harvest_private.duel_status_active(m.guest_status,'freeze',t) or soul_harvest_private.duel_status_active(m.guest_status,'stone',t)) or soul_harvest_private.duel_status_active(m.guest_status,'stagger',t)) and not soul_harvest_private.duel_status_active(m.guest_status,'root',t) and not soul_harvest_private.duel_status_active(m.guest_status,'glacier_charge',t) and not m.guest_jump_held and m.guest_y=0 and m.guest_vy=0 then m.guest_vy:=360;end if;m.guest_jump_held:=jump;
 end if;
 dash_dt:=greatest(0,least(dt,extract(epoch from coalesce(m.host_dash_until,m.updated_at)-greatest(m.updated_at,t-dt*interval '1 second'))));
 m.host_x:=greatest(24,least(576,m.host_x+ m.host_knock_v*dt+ m.host_dash_dir*520*dash_dt+case when ((soul_harvest_private.duel_status_active(m.host_status,'freeze',t) or soul_harvest_private.duel_status_active(m.host_status,'stone',t)) or soul_harvest_private.duel_status_active(m.host_status,'stagger',t)) or soul_harvest_private.duel_status_active(m.host_status,'root',t) or soul_harvest_private.duel_status_active(m.host_status,'glacier_charge',t) then 0 else case m.host_input when 'left' then -180*(dt-dash_dt) when 'right' then 180*(dt-dash_dt) else 0 end end));
 dash_dt:=greatest(0,least(dt,extract(epoch from coalesce(m.guest_dash_until,m.updated_at)-greatest(m.updated_at,t-dt*interval '1 second'))));
 m.guest_x:=greatest(24,least(576,m.guest_x+ m.guest_knock_v*dt+ m.guest_dash_dir*520*dash_dt+case when ((soul_harvest_private.duel_status_active(m.guest_status,'freeze',t) or soul_harvest_private.duel_status_active(m.guest_status,'stone',t)) or soul_harvest_private.duel_status_active(m.guest_status,'stagger',t)) or soul_harvest_private.duel_status_active(m.guest_status,'root',t) or soul_harvest_private.duel_status_active(m.guest_status,'glacier_charge',t) then 0 else case m.guest_input when 'left' then -180*(dt-dash_dt) when 'right' then 180*(dt-dash_dt) else 0 end end));
 m.host_knock_v:=sign(m.host_knock_v)*greatest(0,abs(m.host_knock_v)-1400*dt);if m.host_x in (24,576) then m.host_knock_v:=0;end if;
 if m.host_y=0 and m.host_vy=0 then m.host_air_dash:=false;end if;
 m.guest_knock_v:=sign(m.guest_knock_v)*greatest(0,abs(m.guest_knock_v)-1400*dt);if m.guest_x in (24,576) then m.guest_knock_v:=0;end if;
 if m.guest_y=0 and m.guest_vy=0 then m.guest_air_dash:=false;end if;
 if h then
 if dash and not ((soul_harvest_private.duel_status_active(m.host_status,'freeze',t) or soul_harvest_private.duel_status_active(m.host_status,'stone',t)) or soul_harvest_private.duel_status_active(m.host_status,'stagger',t)) and not soul_harvest_private.duel_status_active(m.host_status,'root',t) and not soul_harvest_private.duel_status_active(m.host_status,'glacier_charge',t) and not m.host_dash_held and coalesce(m.host_dash_cd,'-infinity'::timestamptz)<=t and not m.host_air_dash then
 m.host_dash_dir:=case move when 'left' then -1 when 'right' then 1 else case when m.guest_x>=m.host_x then 1 else -1 end end;
 m.host_dash_until:=t+interval '220 milliseconds';m.host_dash_cd:=t+round(1300*(greatest(.25,1-.015*(m.host_ghost_luk+m.host_wisp_power+m.host_miasma_power+m.host_spark_power+m.host_rimeshroud_power+m.host_seraph_power)-.02*m.host_voidphase_power)))*interval '1 millisecond';m.host_air_dash:=m.host_y>0 or m.host_vy<>0;
 if m.host_air_dash then m.host_vy:=0;end if;
 m.host_guard_until:=null;
 end if;m.host_dash_held:=dash;
 else
 if dash and not ((soul_harvest_private.duel_status_active(m.guest_status,'freeze',t) or soul_harvest_private.duel_status_active(m.guest_status,'stone',t)) or soul_harvest_private.duel_status_active(m.guest_status,'stagger',t)) and not soul_harvest_private.duel_status_active(m.guest_status,'root',t) and not soul_harvest_private.duel_status_active(m.guest_status,'glacier_charge',t) and not m.guest_dash_held and coalesce(m.guest_dash_cd,'-infinity'::timestamptz)<=t and not m.guest_air_dash then
 m.guest_dash_dir:=case move when 'left' then -1 when 'right' then 1 else case when m.host_x>=m.guest_x then 1 else -1 end end;
 m.guest_dash_until:=t+interval '220 milliseconds';m.guest_dash_cd:=t+round(1300*(greatest(.25,1-.015*(m.guest_ghost_luk+m.guest_wisp_power+m.guest_miasma_power+m.guest_spark_power+m.guest_rimeshroud_power+m.guest_seraph_power)-.02*m.guest_voidphase_power)))*interval '1 millisecond';m.guest_air_dash:=m.guest_y>0 or m.guest_vy<>0;
 if m.guest_air_dash then m.guest_vy:=0;end if;
 m.guest_guard_until:=null;
 end if;m.guest_dash_held:=dash;
 end if;
 if m.host_reload_until<=t then m.host_ammo:=(hpj->>'mag')::integer;m.host_reload_until:=null;end if;
 if m.guest_reload_until<=t then m.guest_ammo:=(gpj->>'mag')::integer;m.guest_reload_until:=null;end if;
 if h and hpj is not null and (input='reload' or m.host_ammo=0) and m.host_ammo<(hpj->>'mag')::integer and m.host_reload_until is null then m.host_reload_until:=t+(hpj->>'reload')::integer*interval '1 millisecond';end if;
 if not h and gpj is not null and (input='reload' or m.guest_ammo=0) and m.guest_ammo<(gpj->>'mag')::integer and m.guest_reload_until is null then m.guest_reload_until:=t+(gpj->>'reload')::integer*interval '1 millisecond';end if;
 shots:='[]'::jsonb;
 for shot in select value from jsonb_array_elements(m.projectiles) loop
 from_host:=(shot->>'host')::boolean;
 if coalesce((shot->>'launch')::timestamptz,t)<=t then
 shot_dt:=greatest(0,least(dt,extract(epoch from t-coalesce((shot->>'launch')::timestamptz,m.updated_at))));
 else shots:=shots||jsonb_build_array(shot);continue;end if;
 travel:=least((shot->>'remaining')::numeric,(shot->>'speed')::numeric*shot_dt);
 old_y:=(shot->>'y')::numeric;
 ballistic_land:=false;
 ny:=old_y+coalesce((shot->>'vy')::numeric,0)*shot_dt;
 target_x:=case when from_host then m.guest_x else m.host_x end;
 target_y:=case when from_host then m.guest_y else m.host_y end;
 if shot->>'kind'='soul_gyro' and not (shot ? 'ricochets') then shot:=shot||jsonb_build_object('ricochets',0,'damage',3);end if;
 if shot->>'kind'='soul_gear' and not (shot ? 'ballistic') then shot:=shot||jsonb_build_object('remaining',greatest(650,(shot->>'remaining')::numeric)); travel:=least((shot->>'remaining')::numeric,(shot->>'speed')::numeric*shot_dt);end if;
 shot:=soul_harvest_private.duel_steer_projectile(shot,target_x,target_y,shot_dt);
 if shot ? 'heading' then
 nx:=(shot->>'x')::numeric+travel*cos((shot->>'heading')::double precision);
 ny:=old_y+travel*sin((shot->>'heading')::double precision);
 else nx:=(shot->>'x')::numeric+travel*(shot->>'dir')::integer;end if;
 -- Ballistic souls: launch once, integrate gravity, and resolve a ground crossing.
 if shot->>'kind' in ('soul_gear','soul_rot') then
 ballistic_g:=case when shot->>'kind'='soul_gear' then 780 else 920 end;
 ballistic_floor:=0;
 ballistic_v:=case when not (shot ? 'ballistic') then case when shot->>'kind'='soul_gear' then 175+coalesce((shot->>'vy')::numeric,0) else 290 end else coalesce((shot->>'vy')::numeric,0) end;
 ny:=old_y+ballistic_v*shot_dt-ballistic_g*shot_dt*shot_dt/2;
 if shot_dt>0 and ny<=ballistic_floor then
 ballistic_time:=least(shot_dt,greatest(0,(ballistic_v+sqrt(greatest(0,ballistic_v*ballistic_v+2*ballistic_g*greatest(0,old_y-ballistic_floor))))/ballistic_g));
 if shot->>'kind'='soul_gear' and coalesce((shot->>'bounces')::integer,0)<2 then
 ballistic_v:=greatest(105,abs(ballistic_v-ballistic_g*ballistic_time)*.65);
 ny:=greatest(0,ballistic_v*(shot_dt-ballistic_time)-ballistic_g*(shot_dt-ballistic_time)^2/2);
 shot:=shot||jsonb_build_object('ballistic',true,'bounces',coalesce((shot->>'bounces')::integer,0)+1,'vy',ballistic_v-ballistic_g*(shot_dt-ballistic_time));
 else
 ballistic_land:=true;ny:=0;travel:=least(travel,(shot->>'speed')::numeric*ballistic_time);nx:=(shot->>'x')::numeric+travel*(shot->>'dir')::integer;
 end if;
 else shot:=shot||jsonb_build_object('ballistic',true,'vy',ballistic_v-ballistic_g*shot_dt);end if;
 end if;
 target_dash:=case when from_host then greatest(m.guest_dash_until,m.guest_ward_until) else greatest(m.host_dash_until,m.host_ward_until) end;
 target_guard:=case when from_host then m.guest_guard_until else m.host_guard_until end;
 fraction:=case when nx=(shot->>'x')::numeric then 0 else greatest(0,least(1,(target_x-(shot->>'x')::numeric)/(nx-(shot->>'x')::numeric))) end;
 impact_y:=old_y+(ny-old_y)*fraction;
 hit:=shot_dt>0 and target_x between least(nx,(shot->>'x')::numeric)-14 and greatest(nx,(shot->>'x')::numeric)+14 and abs(target_y-impact_y)<=25;
 -- A cog can pass through an opponent once; subsequent frames cannot repeat that hit.
 if shot->>'kind'='soul_gear' and coalesce((shot->>'pierced')::boolean,false) then hit:=false;end if;
 victim_status:=case when from_host then m.guest_status else m.host_status end;
 if hit and coalesce(target_dash,'-infinity'::timestamptz)<=t then
 -- Void Swarm bats seed fixed rifts instead of delivering immediate damage.
 if shot->>'kind'='soul_voidbat' then
 m.auras:=m.auras||jsonb_build_array(jsonb_build_object('id',gen_random_uuid(),'skill','voidbat','host',from_host,'x',target_x,'y',target_y,'radius',48,'damage',(shot->>'damage')::integer,'start',t,'end',t+interval '550 milliseconds','next',t+interval '550 milliseconds'));
 continue;
 end if;
 d:=greatest(1,round(((case when left(shot->>'kind',5)='soul_' then soul_harvest_private.duel_int_soul_multiplier(case when from_host then m.host_skull_int+m.host_hex_power+m.host_caller_power else m.guest_skull_int+m.guest_hex_power+m.guest_caller_power end,case when from_host then 2*m.host_hex_power+3*m.host_echo_scribe_power+3*m.host_legendary_ash_power+3*m.host_legendary_blood_power else 2*m.guest_hex_power+3*m.guest_echo_scribe_power+3*m.guest_legendary_ash_power+3*m.guest_legendary_blood_power end) else 1 end)*(shot->>'damage')::numeric*(case when left(shot->>'kind',5)<>'soul_' then soul_harvest_private.duel_weapon_crit_multiplier(case when from_host then m.host_ghost_luk+m.host_wisp_power+m.host_miasma_power+m.host_spark_power+m.host_rimeshroud_power+m.host_seraph_power else m.guest_ghost_luk+m.guest_wisp_power+m.guest_miasma_power+m.guest_spark_power+m.guest_rimeshroud_power+m.guest_seraph_power end,case when from_host then m.host_shadow_dex else m.guest_shadow_dex end,case when from_host then m.host_lightning_crit+m.host_tesla_power+m.host_spark_power+m.host_echo_memory_power else m.guest_lightning_crit+m.guest_tesla_power+m.guest_spark_power+m.guest_echo_memory_power end,case when from_host then m.host_void_crit_damage+2*m.host_voidphase_power+2*m.host_abyssal_power+m.host_voidbat_power+2*m.host_caller_power+m.host_husk_power+2*m.host_echo_scribe_power else m.guest_void_crit_damage+2*m.guest_voidphase_power+2*m.guest_abyssal_power+m.guest_voidbat_power+2*m.guest_caller_power+m.guest_husk_power+2*m.guest_echo_scribe_power end,random()) else 1 end)+case when left(shot->>'kind',5)<>'soul_' then coalesce((shot->>'fireDamage')::numeric,0)+coalesce((shot->>'poisonDamage')::numeric,0)+coalesce((shot->>'holyDamage')::numeric,0) else 0 end)*case when target_guard>t then .25 else 1 end*soul_harvest_private.duel_status_multiplier(victim_status,t)));
 defense:=soul_harvest_private.duel_defend(case when from_host then m.guest_status else m.host_status end,soul_harvest_private.duel_armor_damage(d,case when from_host then m.guest_ice_def+m.guest_bramble_power+2*m.guest_brass_power+m.guest_rimespear_power+m.guest_frostwing_power+m.guest_rimeshroud_power+m.guest_glacier_power+m.guest_aegis_power+2*m.guest_statue_power+2*m.guest_echo_retainer_power+m.guest_legendary_ash_power+m.guest_legendary_blood_power else m.host_ice_def+m.host_bramble_power+2*m.host_brass_power+m.host_rimespear_power+m.host_frostwing_power+m.host_rimeshroud_power+m.host_glacier_power+m.host_aegis_power+2*m.host_statue_power+2*m.host_echo_retainer_power+m.host_legendary_ash_power+m.host_legendary_blood_power end,case when left(shot->>'kind',5)<>'soul_' then .01*case when from_host then m.host_bone_str+m.host_ghoul_power+m.host_tinker_power+m.host_rimespear_power+m.host_avalanche_power+m.host_abyssal_power+m.host_husk_power else m.guest_bone_str+m.guest_ghoul_power+m.guest_tinker_power+m.guest_rimespear_power+m.guest_avalanche_power+m.guest_abyssal_power+m.guest_husk_power end else 0 end,case when from_host then m.guest_drain_vit+m.guest_glacier_power+m.guest_statue_power else m.host_drain_vit+m.host_glacier_power+m.host_statue_power end),t);
 if from_host then m.guest_status:=defense->'status';m.host_hp:=greatest(0,m.host_hp-(defense->>'reflect')::integer);else m.host_status:=defense->'status';m.guest_hp:=greatest(0,m.guest_hp-(defense->>'reflect')::integer);end if;
 d:=(defense->>'damage')::integer;
 if left(shot->>'kind',5)<>'soul_' then
 if from_host then
 d:=least(d,m.guest_hp);
 m.guest_hp:=greatest(0,m.guest_hp-d);
 if m.host_blood_ls+.5*m.host_ghoul_power>0 and d>0 then
 applied:=soul_harvest_private.duel_blood_heal(m.host_hp,d,m.host_blood_ls+.5*m.host_ghoul_power,m.host_blood_carry,soul_harvest_private.duel_max_hp(m.host_drain_vit+m.host_glacier_power+m.host_statue_power,m.host_thorn_hp+round(5*m.host_bramble_power)::integer+round(4*m.host_wisp_power)::integer+round(4*m.host_briar_power)::integer+round(6*m.host_rot_power)::integer+round(6*m.host_avalanche_power)::integer));
 m.host_hp:=(applied->>'hp')::integer;m.host_blood_carry:=(applied->>'carry')::numeric;
 end if;
 else
 d:=least(d,m.host_hp);
 m.host_hp:=greatest(0,m.host_hp-d);
 if m.guest_blood_ls+.5*m.guest_ghoul_power>0 and d>0 then
 applied:=soul_harvest_private.duel_blood_heal(m.guest_hp,d,m.guest_blood_ls+.5*m.guest_ghoul_power,m.guest_blood_carry,soul_harvest_private.duel_max_hp(m.guest_drain_vit+m.guest_glacier_power+m.guest_statue_power,m.guest_thorn_hp+round(5*m.guest_bramble_power)::integer+round(4*m.guest_wisp_power)::integer+round(4*m.guest_briar_power)::integer+round(6*m.guest_rot_power)::integer+round(6*m.guest_avalanche_power)::integer));
 m.guest_hp:=(applied->>'hp')::integer;m.guest_blood_carry:=(applied->>'carry')::numeric;
 end if;
 end if;
 else
 if from_host then m.guest_hp:=greatest(0,m.guest_hp-d);else m.host_hp:=greatest(0,m.host_hp-d);end if;
 end if;
 if d=0 then continue;end if;
 if left(shot->>'kind',5)='soul_' and coalesce(target_guard,'-infinity'::timestamptz)<=t then
 applied:=soul_harvest_private.duel_apply_status(defense->'status',case when shot->>'kind'='soul_fusion_tempest' and shot->>'element'='fire' then 'fusion_fire' else substr(shot->>'kind',6) end,t);
 if shot->>'kind'='soul_fusion_tempest' and shot->>'element'='fire' then
 if not soul_harvest_private.duel_status_active(applied,'burn',t) then applied:=applied||jsonb_build_object('burn_next',t+interval '1 second');end if;
 applied:=applied||jsonb_build_object('burn',t+interval '3 seconds');
 end if;
 if from_host then m.guest_status:=applied;else m.host_status:=applied;end if;
 end if;
 if from_host then push_result:=soul_harvest_private.duel_force(m.guest_status,shot->>'kind',(shot->>'dir')::integer,coalesce(target_guard>t,false),t);
 if (push_result->>'velocity')::numeric<>0 then
 m.guest_knock_v:=(push_result->>'velocity')::numeric;m.guest_status:=push_result->'status';
 if soul_harvest_private.duel_status_active(m.guest_status,'stagger',t) then m.guest_combo:=0;m.guest_chain_until:=null;m.guest_attack_at:=null;m.guest_input:='idle';end if;
 end if; else push_result:=soul_harvest_private.duel_force(m.host_status,shot->>'kind',(shot->>'dir')::integer,coalesce(target_guard>t,false),t);
 if (push_result->>'velocity')::numeric<>0 then
 m.host_knock_v:=(push_result->>'velocity')::numeric;m.host_status:=push_result->'status';
 if soul_harvest_private.duel_status_active(m.host_status,'stagger',t) then m.host_combo:=0;m.host_chain_until:=null;m.host_attack_at:=null;m.host_input:='idle';end if;
 end if; end if;
 if shot->>'kind' in ('soul_venom','soul_rot') then
 m.hazards:=m.hazards||soul_harvest_private.duel_make_hazards(substr(shot->>'kind',6),from_host,0,greatest(24,least(576,nx)),1,t);
 end if;
 m.impact:=jsonb_build_object('id',shot->>'id','x',target_x,'y',target_y,'kind',shot->>'kind','at',t)||case when left(shot->>'kind',5)<>'soul_' and (coalesce((shot->>'fireDamage')::numeric,0)>0 or coalesce((shot->>'poisonDamage')::numeric,0)>0 or coalesce((shot->>'holyDamage')::numeric,0)>0) then jsonb_build_object('element',soul_harvest_private.duel_weapon_element((shot->>'fireDamage')::numeric,(shot->>'poisonDamage')::numeric,(shot->>'holyDamage')::numeric),'elementDamage',jsonb_build_object('fire',shot->'fireDamage','poison',shot->'poisonDamage','holy',shot->'holyDamage')) else '{}'::jsonb end;
 if shot->>'kind'='soul_gear' and not ballistic_land and travel<(shot->>'remaining')::numeric and nx between 0 and 600 then
 shots:=shots||jsonb_build_array(shot||jsonb_build_object('pierced',true,'x',nx,'y',ny,'remaining',(shot->>'remaining')::numeric-travel));
 elsif shot->>'kind'='soul_gyro' and coalesce((shot->>'ricochets')::integer,0)<5 then
 -- A duel has only one enemy: retreat briefly, then seek that enemy again. Split the original damage across contacts.
 force_dir:=case when target_x<300 then 1 else -1 end;
 shots:=shots||jsonb_build_array(shot||jsonb_build_object('ricochets',coalesce((shot->>'ricochets')::integer,0)+1,'x',greatest(24,least(576,target_x+force_dir*55)),'y',target_y+12,'dir',-force_dir,'heading',case when force_dir=1 then pi() else 0 end,'vy',0,'remaining',150,'damage',case when coalesce((shot->>'ricochets')::integer,0)=4 then 2 else 3 end,'launch',t+interval '220 milliseconds'));
 end if;
 elsif not ballistic_land and travel<(shot->>'remaining')::numeric and nx between 0 and 600 and ny between -25 and 150 then
 shots:=shots||jsonb_build_array(shot||jsonb_build_object('x',nx,'y',ny,'remaining',(shot->>'remaining')::numeric-travel));
 else if shot->>'kind' in ('soul_venom','soul_rot') then
 m.hazards:=m.hazards||soul_harvest_private.duel_make_hazards(substr(shot->>'kind',6),from_host,0,greatest(24,least(576,nx)),1,t);
 end if;
 end if;
 end loop;
 m.projectiles:=shots;
 -- Persistent effects are match-local and advance only on the authoritative clock.
 auras:='[]'::jsonb;
 for aura in select value from jsonb_array_elements(m.auras) loop
 aura_kind:=aura->>'skill';from_host:=(aura->>'host')::boolean;
 aura_profile:=case when aura_kind='legendary_soul_void' then jsonb_build_object('duration',1500,'period',1500,'radius',110,'damage',34) when aura_kind='legendary_soul_grave' then jsonb_build_object('duration',1300,'period',300,'radius',250,'damage',26) when aura_kind='abyssal' then jsonb_build_object('duration',850,'period',850,'radius',65,'damage',24) when aura_kind='glacier' then jsonb_build_object('duration',400,'period',400,'radius',32,'damage',20) when aura_kind='ghoul' then jsonb_build_object('duration',850,'period',180,'radius',70,'damage',6) when aura_kind='voidbat' then jsonb_build_object('duration',550,'period',550,'radius',48,'damage',aura->'damage') else soul_harvest_private.duel_aura_profile(aura_kind) end;
 aura_end:=(aura->>'end')::timestamptz;aura_next:=(aura->>'next')::timestamptz;
 if aura_profile is null then continue;end if;
 aura_x:=case when aura_kind in ('void','fusion_eclipse','voidbat','abyssal','legendary_soul_void') then (aura->>'x')::numeric when from_host then m.host_x else m.guest_x end;
 aura_y:=case when aura_kind in ('void','fusion_eclipse','voidbat','abyssal','legendary_soul_void') then (aura->>'y')::numeric when from_host then m.host_y else m.guest_y end;
 target_x:=case when from_host then m.guest_x else m.host_x end;target_y:=case when from_host then m.guest_y else m.host_y end;
 target_dash:=case when from_host then greatest(m.guest_dash_until,m.guest_ward_until) else greatest(m.host_dash_until,m.host_ward_until) end;
 target_guard:=case when from_host then m.guest_guard_until else m.host_guard_until end;
 aura_hit:=abs(target_x-aura_x)<=(aura_profile->>'radius')::numeric and abs(target_y-aura_y)<=45 and coalesce(target_dash,'-infinity'::timestamptz)<=t;
 if aura_kind in ('void','fusion_eclipse','voidbat') and t<aura_end and aura_hit then
 impulse:=sign(aura_x-target_x)*least(abs(aura_x-target_x),(case when aura_kind='voidbat' then 45 else 95 end)*dt)*case when target_guard>t then .25 else 1 end;
 if from_host then m.guest_x:=greatest(24,least(576,m.guest_x+impulse));else m.host_x:=greatest(24,least(576,m.host_x+impulse));end if;
 end if;
 if aura_kind='legendary_soul_void' then
 -- Emperor's Eclipse: fixed singularity, escalating attraction and final collapse.
 if m.host_hp<=0 or m.guest_hp<=0 or t>aura_end+interval '250 milliseconds' then continue;end if;
 aura_hit:=abs(target_x-aura_x)<=110 and abs(target_y-aura_y)<=70 and coalesce(target_dash,'-infinity'::timestamptz)<=t;
 if t<aura_end and aura_hit then
 impulse:=sign(aura_x-target_x)*least(abs(aura_x-target_x),(65+105*greatest(0,least(1,extract(epoch from t-(aura->>'start')::timestamptz)/1.5)))*dt)*case when target_guard>t then .25 else 1 end;
 if from_host then m.guest_x:=greatest(24,least(576,m.guest_x+impulse));else m.host_x:=greatest(24,least(576,m.host_x+impulse));end if;
 end if;
 if t>=aura_end and not coalesce((aura->>'spent')::boolean,false) then
 aura:=aura||jsonb_build_object('spent',true,'collapseAt',t);
 if aura_hit and abs(target_x-aura_x)<=65 then
 victim_status:=case when from_host then m.guest_status else m.host_status end;
 d:=greatest(1,round(soul_harvest_private.duel_int_soul_multiplier(case when from_host then m.host_skull_int+m.host_hex_power+m.host_caller_power else m.guest_skull_int+m.guest_hex_power+m.guest_caller_power end,case when from_host then 2*m.host_hex_power+3*m.host_echo_scribe_power+3*m.host_legendary_ash_power+3*m.host_legendary_blood_power else 2*m.guest_hex_power+3*m.guest_echo_scribe_power+3*m.guest_legendary_ash_power+3*m.guest_legendary_blood_power end)*34*case when target_guard>t then .25 else 1 end*soul_harvest_private.duel_status_multiplier(victim_status,t)));
 defense:=soul_harvest_private.duel_defend(victim_status,soul_harvest_private.duel_armor_damage(d,case when from_host then m.guest_ice_def+m.guest_bramble_power+2*m.guest_brass_power+m.guest_rimespear_power+m.guest_frostwing_power+m.guest_rimeshroud_power+m.guest_glacier_power+m.guest_aegis_power+2*m.guest_statue_power+2*m.guest_echo_retainer_power+m.guest_legendary_ash_power+m.guest_legendary_blood_power else m.host_ice_def+m.host_bramble_power+2*m.host_brass_power+m.host_rimespear_power+m.host_frostwing_power+m.host_rimeshroud_power+m.host_glacier_power+m.host_aegis_power+2*m.host_statue_power+2*m.host_echo_retainer_power+m.host_legendary_ash_power+m.host_legendary_blood_power end,0,case when from_host then m.guest_drain_vit+m.guest_glacier_power+m.guest_statue_power else m.host_drain_vit+m.host_glacier_power+m.host_statue_power end),t);d:=(defense->>'damage')::integer;victim_status:=defense->'status';
 if from_host then m.guest_status:=victim_status;m.guest_hp:=greatest(0,m.guest_hp-d);m.host_hp:=greatest(0,m.host_hp-(defense->>'reflect')::integer);else m.host_status:=victim_status;m.host_hp:=greatest(0,m.host_hp-d);m.guest_hp:=greatest(0,m.guest_hp-(defense->>'reflect')::integer);end if;
 if d>0 then m.impact:=jsonb_build_object('id',gen_random_uuid(),'x',target_x,'y',target_y,'kind','soul_legendary_soul_void','at',t);end if;
 end if;
 end if;
 if t<aura_end+interval '250 milliseconds' then auras:=auras||jsonb_build_array(aura);end if;
 continue;
 end if;
 if aura_kind='legendary_soul_grave' then
 -- Pallbearer's Requiem: three independent life-drain pulses, capped by actual HP removed.
 status:=case when from_host then m.host_status else m.guest_status end;
 if m.host_hp<=0 or m.guest_hp<=0 or soul_harvest_private.duel_status_active(status,'freeze',t) or soul_harvest_private.duel_status_active(status,'stone',t) or soul_harvest_private.duel_status_active(status,'stagger',t) then continue;end if;
 if t>=aura_next and t<=aura_end then
 step:=coalesce((aura->>'step')::integer,0)+1;
 if step<=3 then
 if aura_hit then
 d:=greatest(1,round(soul_harvest_private.duel_int_soul_multiplier(case when from_host then m.host_skull_int+m.host_hex_power+m.host_caller_power else m.guest_skull_int+m.guest_hex_power+m.guest_caller_power end,case when from_host then 2*m.host_hex_power+3*m.host_echo_scribe_power+3*m.host_legendary_ash_power+3*m.host_legendary_blood_power else 2*m.guest_hex_power+3*m.guest_echo_scribe_power+3*m.guest_legendary_ash_power+3*m.guest_legendary_blood_power end)*(case when step=3 then 10 else 8 end)*case when target_guard>t then .25 else 1 end*soul_harvest_private.duel_status_multiplier(case when from_host then m.guest_status else m.host_status end,t)));
 defense:=soul_harvest_private.duel_defend(case when from_host then m.guest_status else m.host_status end,soul_harvest_private.duel_armor_damage(d,case when from_host then m.guest_ice_def+m.guest_bramble_power+2*m.guest_brass_power+m.guest_rimespear_power+m.guest_frostwing_power+m.guest_rimeshroud_power+m.guest_glacier_power+m.guest_aegis_power+2*m.guest_statue_power+2*m.guest_echo_retainer_power+m.guest_legendary_ash_power+m.guest_legendary_blood_power else m.host_ice_def+m.host_bramble_power+2*m.host_brass_power+m.host_rimespear_power+m.host_frostwing_power+m.host_rimeshroud_power+m.host_glacier_power+m.host_aegis_power+2*m.host_statue_power+2*m.host_echo_retainer_power+m.host_legendary_ash_power+m.host_legendary_blood_power end,0,case when from_host then m.guest_drain_vit+m.guest_glacier_power+m.guest_statue_power else m.host_drain_vit+m.host_glacier_power+m.host_statue_power end),t);d:=(defense->>'damage')::integer;
 if from_host then
 d:=least(d,m.guest_hp);m.guest_status:=defense->'status';m.guest_hp:=greatest(0,m.guest_hp-d);m.host_hp:=greatest(0,m.host_hp-(defense->>'reflect')::integer);
 if m.host_hp>0 then m.host_hp:=least(soul_harvest_private.duel_max_hp(m.host_drain_vit+m.host_glacier_power+m.host_statue_power,m.host_thorn_hp+round(5*m.host_bramble_power)::integer+round(4*m.host_wisp_power)::integer+round(4*m.host_briar_power)::integer+round(6*m.host_rot_power)::integer+round(6*m.host_avalanche_power)::integer),m.host_hp+floor(d*.5)::integer);end if;
 else
 d:=least(d,m.host_hp);m.host_status:=defense->'status';m.host_hp:=greatest(0,m.host_hp-d);m.guest_hp:=greatest(0,m.guest_hp-(defense->>'reflect')::integer);
 if m.guest_hp>0 then m.guest_hp:=least(soul_harvest_private.duel_max_hp(m.guest_drain_vit+m.guest_glacier_power+m.guest_statue_power,m.guest_thorn_hp+round(5*m.guest_bramble_power)::integer+round(4*m.guest_wisp_power)::integer+round(4*m.guest_briar_power)::integer+round(6*m.guest_rot_power)::integer+round(6*m.guest_avalanche_power)::integer),m.guest_hp+floor(d*.5)::integer);end if;
 end if;
 if d>0 then
 aura:=aura||jsonb_build_object('drainAt',t,'drainX',target_x,'drainY',target_y);
 m.impact:=jsonb_build_object('id',gen_random_uuid(),'x',target_x,'y',target_y,'kind','soul_legendary_soul_grave','at',t);
 end if;
 end if;
 aura:=aura||jsonb_build_object('step',step,'next',t+interval '300 milliseconds');
 end if;
 end if;
 elsif aura_kind='abyssal' then
 -- Abyssal Cleave is a moving gravity wave with a single damage budget.
 if m.host_hp<=0 or m.guest_hp<=0 then continue;end if;
 force_dir:=(aura->>'dir')::integer;
 nx:=greatest(0,least(600,(aura->>'origin')::numeric+force_dir*least(230,280*greatest(0,extract(epoch from least(t,aura_end)-(aura->>'start')::timestamptz)))));
 aura_hit:=target_x between least(nx,aura_x)-65 and greatest(nx,aura_x)+65 and abs(target_y-aura_y)<=45 and coalesce(target_dash,'-infinity'::timestamptz)<=t;
 aura_x:=nx;
 if aura_hit then
 impulse:=sign(nx-target_x)*least(abs(nx-target_x),320*greatest(0,least(dt,extract(epoch from least(t,aura_end)-greatest((aura->>'start')::timestamptz,t-dt*interval '1 second')))))*case when target_guard>t then .25 else 1 end;
 if from_host then m.guest_x:=greatest(24,least(576,m.guest_x+impulse));target_x:=m.guest_x;else m.host_x:=greatest(24,least(576,m.host_x+impulse));target_x:=m.host_x;end if;
 if not (aura ? 'contactAt') then aura:=aura||jsonb_build_object('contactAt',t);end if;
 if not coalesce((aura->>'spent')::boolean,false) and abs(target_x-nx)<=32 and (t-(aura->>'contactAt')::timestamptz>=interval '150 milliseconds' or t>=aura_end or nx in (0,600)) then
 d:=greatest(1,round(soul_harvest_private.duel_int_soul_multiplier(case when from_host then m.host_skull_int+m.host_hex_power+m.host_caller_power else m.guest_skull_int+m.guest_hex_power+m.guest_caller_power end,case when from_host then 2*m.host_hex_power+3*m.host_echo_scribe_power+3*m.host_legendary_ash_power+3*m.host_legendary_blood_power else 2*m.guest_hex_power+3*m.guest_echo_scribe_power+3*m.guest_legendary_ash_power+3*m.guest_legendary_blood_power end)*24*case when target_guard>t then .25 else 1 end*soul_harvest_private.duel_status_multiplier(case when from_host then m.guest_status else m.host_status end,t)));
 defense:=soul_harvest_private.duel_defend(case when from_host then m.guest_status else m.host_status end,soul_harvest_private.duel_armor_damage(d,case when from_host then m.guest_ice_def+m.guest_bramble_power+2*m.guest_brass_power+m.guest_rimespear_power+m.guest_frostwing_power+m.guest_rimeshroud_power+m.guest_glacier_power+m.guest_aegis_power+2*m.guest_statue_power+2*m.guest_echo_retainer_power+m.guest_legendary_ash_power+m.guest_legendary_blood_power else m.host_ice_def+m.host_bramble_power+2*m.host_brass_power+m.host_rimespear_power+m.host_frostwing_power+m.host_rimeshroud_power+m.host_glacier_power+m.host_aegis_power+2*m.host_statue_power+2*m.host_echo_retainer_power+m.host_legendary_ash_power+m.host_legendary_blood_power end,0,case when from_host then m.guest_drain_vit+m.guest_glacier_power+m.guest_statue_power else m.host_drain_vit+m.host_glacier_power+m.host_statue_power end),t);d:=(defense->>'damage')::integer;
 if from_host then m.guest_status:=defense->'status';m.guest_hp:=greatest(0,m.guest_hp-d);m.host_hp:=greatest(0,m.host_hp-(defense->>'reflect')::integer);else m.host_status:=defense->'status';m.host_hp:=greatest(0,m.host_hp-d);m.guest_hp:=greatest(0,m.guest_hp-(defense->>'reflect')::integer);end if;
 aura:=aura||jsonb_build_object('spent',true);
 m.impact:=jsonb_build_object('id',gen_random_uuid(),'x',target_x,'y',target_y,'kind','soul_abyssal','at',t);
 end if;
 else aura:=aura-'contactAt';end if;
 if nx in (0,600) then continue;end if;
 elsif aura_kind='glacier' then
 -- Glacier Charge advances through the arena, checking the swept path once per tick.
 status:=case when from_host then m.host_status else m.guest_status end;
 if m.host_hp<=0 or m.guest_hp<=0 or soul_harvest_private.duel_status_active(status,'root',t) or soul_harvest_private.duel_status_active(status,'freeze',t) or soul_harvest_private.duel_status_active(status,'stone',t) or soul_harvest_private.duel_status_active(status,'stagger',t) then
 if from_host then m.host_status:=m.host_status-'glacier_charge';if m.host_ward_until=aura_end then m.host_ward_until:=t;end if;else m.guest_status:=m.guest_status-'glacier_charge';if m.guest_ward_until=aura_end then m.guest_ward_until:=t;end if;end if;
 continue;
 end if;
 force_dir:=(aura->>'dir')::integer;
 impulse:=least(190-coalesce((aura->>'travelled')::numeric,0),475*greatest(0,least(dt,extract(epoch from least(t,aura_end)-greatest((aura->>'start')::timestamptz,t-dt*interval '1 second')))));
 nx:=greatest(24,least(576,aura_x+force_dir*greatest(0,impulse)));
 hit:=impulse>0 and (target_x-aura_x)*force_dir>=-12 and target_x between least(nx,aura_x)-28 and greatest(nx,aura_x)+28 and abs(target_y-aura_y)<=32 and coalesce(target_dash,'-infinity'::timestamptz)<=t;
 if hit then nx:=greatest(24,least(576,target_x-force_dir*24));nx:=case when force_dir=1 then greatest(aura_x,least(nx,aura_x+impulse)) else least(aura_x,greatest(nx,aura_x-impulse)) end;end if;
 if from_host then m.host_x:=nx;else m.guest_x:=nx;end if;
 aura:=aura||jsonb_build_object('travelled',coalesce((aura->>'travelled')::numeric,0)+abs(nx-aura_x));
 aura_x:=nx;
 if hit then
 d:=greatest(1,round(soul_harvest_private.duel_int_soul_multiplier(case when from_host then m.host_skull_int+m.host_hex_power+m.host_caller_power else m.guest_skull_int+m.guest_hex_power+m.guest_caller_power end,case when from_host then 2*m.host_hex_power+3*m.host_echo_scribe_power+3*m.host_legendary_ash_power+3*m.host_legendary_blood_power else 2*m.guest_hex_power+3*m.guest_echo_scribe_power+3*m.guest_legendary_ash_power+3*m.guest_legendary_blood_power end)*20*case when target_guard>t then .25 else 1 end*soul_harvest_private.duel_status_multiplier(case when from_host then m.guest_status else m.host_status end,t)));
 defense:=soul_harvest_private.duel_defend(case when from_host then m.guest_status else m.host_status end,soul_harvest_private.duel_armor_damage(d,case when from_host then m.guest_ice_def+m.guest_bramble_power+2*m.guest_brass_power+m.guest_rimespear_power+m.guest_frostwing_power+m.guest_rimeshroud_power+m.guest_glacier_power+m.guest_aegis_power+2*m.guest_statue_power+2*m.guest_echo_retainer_power+m.guest_legendary_ash_power+m.guest_legendary_blood_power else m.host_ice_def+m.host_bramble_power+2*m.host_brass_power+m.host_rimespear_power+m.host_frostwing_power+m.host_rimeshroud_power+m.host_glacier_power+m.host_aegis_power+2*m.host_statue_power+2*m.host_echo_retainer_power+m.host_legendary_ash_power+m.host_legendary_blood_power end,0,case when from_host then m.guest_drain_vit+m.guest_glacier_power+m.guest_statue_power else m.host_drain_vit+m.host_glacier_power+m.host_statue_power end),t);d:=(defense->>'damage')::integer;victim_status:=defense->'status';
 if d>0 and coalesce(target_guard,'-infinity'::timestamptz)<=t then victim_status:=soul_harvest_private.duel_apply_status(victim_status,'glacier',t);end if;
 if d>0 then push_result:=soul_harvest_private.duel_force(victim_status,'soul_glacier',force_dir,coalesce(target_guard>t,false),t);victim_status:=push_result->'status';end if;
 if from_host then m.guest_status:=victim_status;m.guest_hp:=greatest(0,m.guest_hp-d);m.host_hp:=greatest(0,m.host_hp-(defense->>'reflect')::integer);if d>0 then m.guest_knock_v:=(push_result->>'velocity')::numeric;end if;else m.host_status:=victim_status;m.host_hp:=greatest(0,m.host_hp-d);m.guest_hp:=greatest(0,m.guest_hp-(defense->>'reflect')::integer);if d>0 then m.host_knock_v:=(push_result->>'velocity')::numeric;end if;end if;
 m.impact:=jsonb_build_object('id',gen_random_uuid(),'x',target_x,'y',target_y,'kind','soul_glacier','at',t);
 end if;
 if hit or t>=aura_end or nx in (24,576) or coalesce((aura->>'travelled')::numeric,0)>=190 then
 if from_host then m.host_status:=m.host_status-'glacier_charge';if m.host_ward_until=aura_end then m.host_ward_until:=t;end if;else m.guest_status:=m.guest_status-'glacier_charge';if m.guest_ward_until=aura_end then m.guest_ward_until:=t;end if;end if;
 continue;
 end if;
 elsif aura_kind='ghoul' then
 -- Cancel remaining rakes when the attacker is incapacitated.
 status:=case when from_host then m.host_status else m.guest_status end;
 if soul_harvest_private.duel_status_active(status,'freeze',t) or soul_harvest_private.duel_status_active(status,'stone',t) or soul_harvest_private.duel_status_active(status,'stagger',t) then continue;end if;
 if aura_next<=t and t<=aura_end and m.host_hp>0 and m.guest_hp>0 then
 step:=coalesce((aura->>'step')::integer,0)+1;
 if step<=3 then
 if aura_hit and (target_x-aura_x)*(aura->>'dir')::integer>=-12 and abs(target_y-aura_y)<=32 then
 d:=greatest(1,round(soul_harvest_private.duel_int_soul_multiplier(case when from_host then m.host_skull_int+m.host_hex_power+m.host_caller_power else m.guest_skull_int+m.guest_hex_power+m.guest_caller_power end,case when from_host then 2*m.host_hex_power+3*m.host_echo_scribe_power+3*m.host_legendary_ash_power+3*m.host_legendary_blood_power else 2*m.guest_hex_power+3*m.guest_echo_scribe_power+3*m.guest_legendary_ash_power+3*m.guest_legendary_blood_power end)*(case when step=3 then 5 else 6 end)*case when target_guard>t then .25 else 1 end*soul_harvest_private.duel_status_multiplier(case when from_host then m.guest_status else m.host_status end,t)));
 defense:=soul_harvest_private.duel_defend(case when from_host then m.guest_status else m.host_status end,soul_harvest_private.duel_armor_damage(d,case when from_host then m.guest_ice_def+m.guest_bramble_power+2*m.guest_brass_power+m.guest_rimespear_power+m.guest_frostwing_power+m.guest_rimeshroud_power+m.guest_glacier_power+m.guest_aegis_power+2*m.guest_statue_power+2*m.guest_echo_retainer_power+m.guest_legendary_ash_power+m.guest_legendary_blood_power else m.host_ice_def+m.host_bramble_power+2*m.host_brass_power+m.host_rimespear_power+m.host_frostwing_power+m.host_rimeshroud_power+m.host_glacier_power+m.host_aegis_power+2*m.host_statue_power+2*m.host_echo_retainer_power+m.host_legendary_ash_power+m.host_legendary_blood_power end,0,case when from_host then m.guest_drain_vit+m.guest_glacier_power+m.guest_statue_power else m.host_drain_vit+m.host_glacier_power+m.host_statue_power end),t);
 d:=(defense->>'damage')::integer;
 if from_host then
 d:=least(d,m.guest_hp);m.guest_status:=defense->'status';m.guest_hp:=greatest(0,m.guest_hp-d);m.host_hp:=greatest(0,m.host_hp-(defense->>'reflect')::integer);
 if m.host_hp>0 then m.host_hp:=least(soul_harvest_private.duel_max_hp(m.host_drain_vit+m.host_glacier_power+m.host_statue_power,m.host_thorn_hp+round(5*m.host_bramble_power)::integer+round(4*m.host_wisp_power)::integer+round(4*m.host_briar_power)::integer+round(6*m.host_rot_power)::integer+round(6*m.host_avalanche_power)::integer),m.host_hp+floor(d*.5)::integer);end if;
 else
 d:=least(d,m.host_hp);m.host_status:=defense->'status';m.host_hp:=greatest(0,m.host_hp-d);m.guest_hp:=greatest(0,m.guest_hp-(defense->>'reflect')::integer);
 if m.guest_hp>0 then m.guest_hp:=least(soul_harvest_private.duel_max_hp(m.guest_drain_vit+m.guest_glacier_power+m.guest_statue_power,m.guest_thorn_hp+round(5*m.guest_bramble_power)::integer+round(4*m.guest_wisp_power)::integer+round(4*m.guest_briar_power)::integer+round(6*m.guest_rot_power)::integer+round(6*m.guest_avalanche_power)::integer),m.guest_hp+floor(d*.5)::integer);end if;
 end if;
 if d>0 then m.impact:=jsonb_build_object('id',gen_random_uuid(),'x',target_x,'y',target_y,'kind','soul_ghoul','at',t);end if;
 end if;
 aura:=aura||jsonb_build_object('step',step,'strikeAt',t,'next',t+interval '180 milliseconds');
 end if;
 end if;
 elsif aura_kind='spark' and t<aura_end and m.host_hp>0 and m.guest_hp>0 then
 -- Four sparks follow the same server-clock elliptical orbit as the renderer.
 spark_elapsed:=greatest(0,extract(epoch from t-(aura->>'start')::timestamptz));
 for spark_i in 0..3 loop
 spark_angle:=spark_elapsed*6+spark_i*pi()/2;
 spark_x:=aura_x+cos(spark_angle)*65;spark_y:=aura_y-sin(spark_angle)*30;
 spark_hit:=abs(target_x-spark_x)<=18 and abs(target_y-spark_y)<=24 and coalesce(target_dash,'-infinity'::timestamptz)<=t;
 if spark_hit and coalesce((aura->'sparkCooldowns'->>spark_i::text)::timestamptz,'-infinity'::timestamptz)<=t and m.host_hp>0 and m.guest_hp>0 then
 victim_status:=case when from_host then m.guest_status else m.host_status end;
 d:=greatest(1,round(soul_harvest_private.duel_int_soul_multiplier(case when from_host then m.host_skull_int+m.host_hex_power+m.host_caller_power else m.guest_skull_int+m.guest_hex_power+m.guest_caller_power end,case when from_host then 2*m.host_hex_power+3*m.host_echo_scribe_power+3*m.host_legendary_ash_power+3*m.host_legendary_blood_power else 2*m.guest_hex_power+3*m.guest_echo_scribe_power+3*m.guest_legendary_ash_power+3*m.guest_legendary_blood_power end)*3*case when target_guard>t then .25 else 1 end*soul_harvest_private.duel_status_multiplier(victim_status,t)));
 defense:=soul_harvest_private.duel_defend(victim_status,soul_harvest_private.duel_armor_damage(d,case when from_host then m.guest_ice_def+m.guest_bramble_power+2*m.guest_brass_power+m.guest_rimespear_power+m.guest_frostwing_power+m.guest_rimeshroud_power+m.guest_glacier_power+m.guest_aegis_power+2*m.guest_statue_power+2*m.guest_echo_retainer_power+m.guest_legendary_ash_power+m.guest_legendary_blood_power else m.host_ice_def+m.host_bramble_power+2*m.host_brass_power+m.host_rimespear_power+m.host_frostwing_power+m.host_rimeshroud_power+m.host_glacier_power+m.host_aegis_power+2*m.host_statue_power+2*m.host_echo_retainer_power+m.host_legendary_ash_power+m.host_legendary_blood_power end,0,case when from_host then m.guest_drain_vit+m.guest_glacier_power+m.guest_statue_power else m.host_drain_vit+m.host_glacier_power+m.host_statue_power end),t);d:=(defense->>'damage')::integer;
 if from_host then m.guest_status:=defense->'status';m.guest_hp:=greatest(0,m.guest_hp-d);m.host_hp:=greatest(0,m.host_hp-(defense->>'reflect')::integer);else m.host_status:=defense->'status';m.host_hp:=greatest(0,m.host_hp-d);m.guest_hp:=greatest(0,m.guest_hp-(defense->>'reflect')::integer);end if;
 aura:=aura||jsonb_build_object('sparkCooldowns',coalesce(aura->'sparkCooldowns','{}'::jsonb)||jsonb_build_object(spark_i::text,t+interval '1800 milliseconds'));
 m.impact:=jsonb_build_object('id',gen_random_uuid(),'x',spark_x,'y',spark_y,'kind','soul_spark','at',t);
 end if;
 end loop;
 elsif aura_kind<>'spark' and aura_next<=t and aura_next<=aura_end and m.host_hp>0 and m.guest_hp>0 then
 -- At most one pulse per update; no catch-up burst following a disconnect.
 d:=0;
 if aura_kind='aegis' then
 aura_owner_hp:=case when from_host then m.host_hp else m.guest_hp end;
 aura_last_hp:=coalesce((aura->>'lastHp')::integer,aura_owner_hp);
 -- Aegis retaliation is now calculated on incoming hits.
 if from_host then m.host_hp:=least(soul_harvest_private.duel_max_hp(m.host_drain_vit+m.host_glacier_power+m.host_statue_power,m.host_thorn_hp+round(5*m.host_bramble_power)::integer+round(4*m.host_wisp_power)::integer+round(4*m.host_briar_power)::integer+round(6*m.host_rot_power)::integer+round(6*m.host_avalanche_power)::integer),m.host_hp+4);aura_owner_hp:=m.host_hp;else m.guest_hp:=least(soul_harvest_private.duel_max_hp(m.guest_drain_vit+m.guest_glacier_power+m.guest_statue_power,m.guest_thorn_hp+round(5*m.guest_bramble_power)::integer+round(4*m.guest_wisp_power)::integer+round(4*m.guest_briar_power)::integer+round(6*m.guest_rot_power)::integer+round(6*m.guest_avalanche_power)::integer),m.guest_hp+4);aura_owner_hp:=m.guest_hp;end if;
 aura:=aura||jsonb_build_object('lastHp',aura_owner_hp);
 elsif aura_kind in ('void','fusion_eclipse','voidbat') then
 if aura_hit then d:=(aura_profile->>'damage')::integer;end if;
 elsif aura_hit and (aura_kind<>'rimeshroud' or not coalesce((aura->>'spent')::boolean,false)) then
 d:=(aura_profile->>'damage')::integer;
 if aura_kind='rimeshroud' then aura:=aura||jsonb_build_object('spent',true);end if;
 end if;
 if d>0 then
 victim_status:=case when from_host then m.guest_status else m.host_status end;
 d:=greatest(1,round(soul_harvest_private.duel_int_soul_multiplier(case when from_host then m.host_skull_int+m.host_hex_power+m.host_caller_power else m.guest_skull_int+m.guest_hex_power+m.guest_caller_power end,case when from_host then 2*m.host_hex_power+3*m.host_echo_scribe_power+3*m.host_legendary_ash_power+3*m.host_legendary_blood_power else 2*m.guest_hex_power+3*m.guest_echo_scribe_power+3*m.guest_legendary_ash_power+3*m.guest_legendary_blood_power end)*d*case when target_guard>t then .25 else 1 end*soul_harvest_private.duel_status_multiplier(victim_status,t)));
 defense:=soul_harvest_private.duel_defend(case when from_host then m.guest_status else m.host_status end,soul_harvest_private.duel_armor_damage(d,case when from_host then m.guest_ice_def+m.guest_bramble_power+2*m.guest_brass_power+m.guest_rimespear_power+m.guest_frostwing_power+m.guest_rimeshroud_power+m.guest_glacier_power+m.guest_aegis_power+2*m.guest_statue_power+2*m.guest_echo_retainer_power+m.guest_legendary_ash_power+m.guest_legendary_blood_power else m.host_ice_def+m.host_bramble_power+2*m.host_brass_power+m.host_rimespear_power+m.host_frostwing_power+m.host_rimeshroud_power+m.host_glacier_power+m.host_aegis_power+2*m.host_statue_power+2*m.host_echo_retainer_power+m.host_legendary_ash_power+m.host_legendary_blood_power end,0,case when from_host then m.guest_drain_vit+m.guest_glacier_power+m.guest_statue_power else m.host_drain_vit+m.host_glacier_power+m.host_statue_power end),t);
 if from_host then m.guest_status:=defense->'status';m.host_hp:=greatest(0,m.host_hp-(defense->>'reflect')::integer);else m.host_status:=defense->'status';m.guest_hp:=greatest(0,m.guest_hp-(defense->>'reflect')::integer);end if;
 d:=(defense->>'damage')::integer;
 victim_status:=defense->'status';
 if d>0 and coalesce(target_guard,'-infinity'::timestamptz)<=t then
 if aura_kind='plague' then victim_status:=soul_harvest_private.duel_apply_status(victim_status,'plague',t);
 elsif aura_kind='bramble' then victim_status:=soul_harvest_private.duel_apply_status(victim_status,'thorn',t);
 elsif aura_kind='rimeshroud' then victim_status:=soul_harvest_private.duel_apply_status(victim_status,'ice',t);end if;
 end if;
 if from_host then m.guest_status:=victim_status;else m.host_status:=victim_status;end if;

 
 if from_host then m.guest_hp:=greatest(0,m.guest_hp-d);else m.host_hp:=greatest(0,m.host_hp-d);end if;
 m.impact:=jsonb_build_object('id',gen_random_uuid(),'x',target_x,'y',target_y,'kind','soul_'||aura_kind,'at',t);
 end if;
 aura:=aura||jsonb_build_object('next',greatest(aura_next+(aura_profile->>'period')::integer*interval '1 millisecond',t+interval '1 millisecond'));
 end if;
 if t<aura_end then auras:=auras||jsonb_build_array(aura||jsonb_build_object('x',aura_x,'y',aura_y));end if;
 end loop;
 m.auras:=auras;
 hazards:='[]'::jsonb;
 for hazard in select value from jsonb_array_elements(m.hazards) loop
 hazard_kind:=hazard->>'skill';from_host:=(hazard->>'host')::boolean;
 hazard_x:=(hazard->>'x')::numeric;hazard_radius:=(hazard->>'radius')::numeric;
 hazard_start:=(hazard->>'start')::timestamptz;hazard_end:=(hazard->>'end')::timestamptz;hazard_next:=(hazard->>'next')::timestamptz;
 target_x:=case when from_host then m.guest_x else m.host_x end;target_y:=case when from_host then m.guest_y else m.host_y end;
 target_dash:=case when from_host then greatest(m.guest_dash_until,m.guest_ward_until) else greatest(m.host_dash_until,m.host_ward_until) end;
 target_guard:=case when from_host then m.guest_guard_until else m.host_guard_until end;
 hazard_hit:=abs(target_x-hazard_x)<=hazard_radius and target_y<=case when hazard_kind='rot' then 42 else 20 end and coalesce(target_dash,'-infinity'::timestamptz)<=t;
 -- Fallen Judgment: two directional holy beams, each with a single resolution.
 if hazard_kind='legendary_soul_sun' then
 if t>=hazard_end or m.host_hp<=0 or m.guest_hp<=0 then continue;end if;
 if t>=hazard_start and not coalesce((hazard->>'spent')::boolean,false) then
 hazard:=hazard||jsonb_build_object('spent',true,'pulseAt',t);
 hazard_hit:=target_x between least((hazard->>'origin')::numeric,hazard_x) and greatest((hazard->>'origin')::numeric,hazard_x) and abs(target_y-(hazard->>'height')::numeric)<=hazard_radius and coalesce(target_dash,'-infinity'::timestamptz)<=t;
 if hazard_hit then
 victim_status:=case when from_host then m.guest_status else m.host_status end;
 d:=greatest(1,round(soul_harvest_private.duel_int_soul_multiplier(case when from_host then m.host_skull_int+m.host_hex_power+m.host_caller_power else m.guest_skull_int+m.guest_hex_power+m.guest_caller_power end,case when from_host then 2*m.host_hex_power+3*m.host_echo_scribe_power+3*m.host_legendary_ash_power+3*m.host_legendary_blood_power else 2*m.guest_hex_power+3*m.guest_echo_scribe_power+3*m.guest_legendary_ash_power+3*m.guest_legendary_blood_power end)*(hazard->>'damage')::integer*case when target_guard>t then .25 else 1 end*soul_harvest_private.duel_status_multiplier(victim_status,t)));
 defense:=soul_harvest_private.duel_defend(victim_status,soul_harvest_private.duel_armor_damage(d,case when from_host then m.guest_ice_def+m.guest_bramble_power+2*m.guest_brass_power+m.guest_rimespear_power+m.guest_frostwing_power+m.guest_rimeshroud_power+m.guest_glacier_power+m.guest_aegis_power+2*m.guest_statue_power+2*m.guest_echo_retainer_power+m.guest_legendary_ash_power+m.guest_legendary_blood_power else m.host_ice_def+m.host_bramble_power+2*m.host_brass_power+m.host_rimespear_power+m.host_frostwing_power+m.host_rimeshroud_power+m.host_glacier_power+m.host_aegis_power+2*m.host_statue_power+2*m.host_echo_retainer_power+m.host_legendary_ash_power+m.host_legendary_blood_power end,0,case when from_host then m.guest_drain_vit+m.guest_glacier_power+m.guest_statue_power else m.host_drain_vit+m.host_glacier_power+m.host_statue_power end),t);d:=(defense->>'damage')::integer;victim_status:=defense->'status';
 if from_host then m.guest_status:=victim_status;m.guest_hp:=greatest(0,m.guest_hp-d);m.host_hp:=greatest(0,m.host_hp-(defense->>'reflect')::integer);else m.host_status:=victim_status;m.host_hp:=greatest(0,m.host_hp-d);m.guest_hp:=greatest(0,m.guest_hp-(defense->>'reflect')::integer);end if;
 if d>0 then m.impact:=jsonb_build_object('id',gen_random_uuid(),'x',target_x,'y',target_y,'kind','soul_legendary_soul_sun','at',t);end if;
 end if;
 end if;
 hazards:=hazards||jsonb_build_array(hazard);
 continue;
 end if;
 -- Winter's Collapse: an initial frost burst and a delayed shattering ice field.
 if hazard_kind='legendary_soul_rime' then
 if t>=hazard_end or m.host_hp<=0 or m.guest_hp<=0 then continue;end if;
 if t>=hazard_start and not coalesce((hazard->>'spent')::boolean,false) then
 hazard:=hazard||jsonb_build_object('spent',true,'pulseAt',t);
 step:=(hazard->>'phase')::integer;
 hazard_hit:=abs(target_x-hazard_x)<=hazard_radius and target_y<=case when step=1 then 65 else 85 end and coalesce(target_dash,'-infinity'::timestamptz)<=t;
 if hazard_hit then
 victim_status:=case when from_host then m.guest_status else m.host_status end;
 hit:=soul_harvest_private.duel_status_active(victim_status,'freeze',t);
 d:=greatest(1,round(soul_harvest_private.duel_int_soul_multiplier(case when from_host then m.host_skull_int+m.host_hex_power+m.host_caller_power else m.guest_skull_int+m.guest_hex_power+m.guest_caller_power end,case when from_host then 2*m.host_hex_power+3*m.host_echo_scribe_power+3*m.host_legendary_ash_power+3*m.host_legendary_blood_power else 2*m.guest_hex_power+3*m.guest_echo_scribe_power+3*m.guest_legendary_ash_power+3*m.guest_legendary_blood_power end)*(hazard->>'damage')::integer*case when target_guard>t then .25 else 1 end*soul_harvest_private.duel_status_multiplier(victim_status,t)));
 defense:=soul_harvest_private.duel_defend(victim_status,soul_harvest_private.duel_armor_damage(d,case when from_host then m.guest_ice_def+m.guest_bramble_power+2*m.guest_brass_power+m.guest_rimespear_power+m.guest_frostwing_power+m.guest_rimeshroud_power+m.guest_glacier_power+m.guest_aegis_power+2*m.guest_statue_power+2*m.guest_echo_retainer_power+m.guest_legendary_ash_power+m.guest_legendary_blood_power else m.host_ice_def+m.host_bramble_power+2*m.host_brass_power+m.host_rimespear_power+m.host_frostwing_power+m.host_rimeshroud_power+m.host_glacier_power+m.host_aegis_power+2*m.host_statue_power+2*m.host_echo_retainer_power+m.host_legendary_ash_power+m.host_legendary_blood_power end,0,case when from_host then m.guest_drain_vit+m.guest_glacier_power+m.guest_statue_power else m.host_drain_vit+m.host_glacier_power+m.host_statue_power end),t);d:=(defense->>'damage')::integer;victim_status:=defense->'status';
 if d>0 and coalesce(target_guard,'-infinity'::timestamptz)<=t then
 if step=1 then victim_status:=soul_harvest_private.duel_apply_status(victim_status,'legendary_soul_rime',t);
 elsif hit then victim_status:=victim_status-'freeze';hazard:=hazard||jsonb_build_object('shattered',true);end if;
 end if;
 if from_host then m.guest_status:=victim_status;m.guest_hp:=greatest(0,m.guest_hp-d);m.host_hp:=greatest(0,m.host_hp-(defense->>'reflect')::integer);else m.host_status:=victim_status;m.host_hp:=greatest(0,m.host_hp-d);m.guest_hp:=greatest(0,m.guest_hp-(defense->>'reflect')::integer);end if;
 if d>0 then m.impact:=jsonb_build_object('id',gen_random_uuid(),'x',target_x,'y',target_y,'kind','soul_legendary_soul_rime','at',t);end if;
 end if;
 end if;
 hazards:=hazards||jsonb_build_array(hazard);
 continue;
 end if;
 -- Thunderlock Surge: three separately telegraphed vertical lightning strikes.
 if hazard_kind='legendary_soul_storm' then
 if t>=hazard_end or m.host_hp<=0 or m.guest_hp<=0 then continue;end if;
 if t>=hazard_start and not coalesce((hazard->>'spent')::boolean,false) then
 hazard:=hazard||jsonb_build_object('spent',true,'pulseAt',t);
 hazard_hit:=abs(target_x-hazard_x)<=hazard_radius and coalesce(target_dash,'-infinity'::timestamptz)<=t;
 if hazard_hit then
 victim_status:=case when from_host then m.guest_status else m.host_status end;
 d:=greatest(1,round(soul_harvest_private.duel_int_soul_multiplier(case when from_host then m.host_skull_int+m.host_hex_power+m.host_caller_power else m.guest_skull_int+m.guest_hex_power+m.guest_caller_power end,case when from_host then 2*m.host_hex_power+3*m.host_echo_scribe_power+3*m.host_legendary_ash_power+3*m.host_legendary_blood_power else 2*m.guest_hex_power+3*m.guest_echo_scribe_power+3*m.guest_legendary_ash_power+3*m.guest_legendary_blood_power end)*(hazard->>'damage')::integer*case when target_guard>t then .25 else 1 end*soul_harvest_private.duel_status_multiplier(victim_status,t)));
 defense:=soul_harvest_private.duel_defend(victim_status,soul_harvest_private.duel_armor_damage(d,case when from_host then m.guest_ice_def+m.guest_bramble_power+2*m.guest_brass_power+m.guest_rimespear_power+m.guest_frostwing_power+m.guest_rimeshroud_power+m.guest_glacier_power+m.guest_aegis_power+2*m.guest_statue_power+2*m.guest_echo_retainer_power+m.guest_legendary_ash_power+m.guest_legendary_blood_power else m.host_ice_def+m.host_bramble_power+2*m.host_brass_power+m.host_rimespear_power+m.host_frostwing_power+m.host_rimeshroud_power+m.host_glacier_power+m.host_aegis_power+2*m.host_statue_power+2*m.host_echo_retainer_power+m.host_legendary_ash_power+m.host_legendary_blood_power end,0,case when from_host then m.guest_drain_vit+m.guest_glacier_power+m.guest_statue_power else m.host_drain_vit+m.host_glacier_power+m.host_statue_power end),t);d:=(defense->>'damage')::integer;victim_status:=defense->'status';
 if from_host then m.guest_status:=victim_status;m.guest_hp:=greatest(0,m.guest_hp-d);m.host_hp:=greatest(0,m.host_hp-(defense->>'reflect')::integer);else m.host_status:=victim_status;m.host_hp:=greatest(0,m.host_hp-d);m.guest_hp:=greatest(0,m.guest_hp-(defense->>'reflect')::integer);end if;
 if d>0 then m.impact:=jsonb_build_object('id',gen_random_uuid(),'x',target_x,'y',target_y,'kind','soul_legendary_soul_storm','at',t);end if;
 end if;
 end if;
 hazards:=hazards||jsonb_build_array(hazard);
 continue;
 end if;
 -- Tyrant's Blight: a telegraphed expanding cloud with five independent pulse opportunities.
 if hazard_kind='legendary_soul_rot' then
 if t>=hazard_end or m.host_hp<=0 or m.guest_hp<=0 then continue;end if;
 if t>=hazard_start then
 hazard_radius:=least(95,35+60*greatest(0,least(1,extract(epoch from t-hazard_start)/2)));
 hazard:=hazard||jsonb_build_object('radius',hazard_radius);
 if t>=hazard_next then
 step:=coalesce((hazard->>'step')::integer,0)+1;
 if step<=5 then
 hazard_hit:=abs(target_x-hazard_x)<=hazard_radius and target_y<=45 and coalesce(target_dash,'-infinity'::timestamptz)<=t;
 if hazard_hit then
 victim_status:=case when from_host then m.guest_status else m.host_status end;
 d:=greatest(1,round(soul_harvest_private.duel_int_soul_multiplier(case when from_host then m.host_skull_int+m.host_hex_power+m.host_caller_power else m.guest_skull_int+m.guest_hex_power+m.guest_caller_power end,case when from_host then 2*m.host_hex_power+3*m.host_echo_scribe_power+3*m.host_legendary_ash_power+3*m.host_legendary_blood_power else 2*m.guest_hex_power+3*m.guest_echo_scribe_power+3*m.guest_legendary_ash_power+3*m.guest_legendary_blood_power end)*(case when step=5 then 5 else 6 end)*case when target_guard>t then .25 else 1 end*soul_harvest_private.duel_status_multiplier(victim_status,t)));
 defense:=soul_harvest_private.duel_defend(victim_status,soul_harvest_private.duel_armor_damage(d,case when from_host then m.guest_ice_def+m.guest_bramble_power+2*m.guest_brass_power+m.guest_rimespear_power+m.guest_frostwing_power+m.guest_rimeshroud_power+m.guest_glacier_power+m.guest_aegis_power+2*m.guest_statue_power+2*m.guest_echo_retainer_power+m.guest_legendary_ash_power+m.guest_legendary_blood_power else m.host_ice_def+m.host_bramble_power+2*m.host_brass_power+m.host_rimespear_power+m.host_frostwing_power+m.host_rimeshroud_power+m.host_glacier_power+m.host_aegis_power+2*m.host_statue_power+2*m.host_echo_retainer_power+m.host_legendary_ash_power+m.host_legendary_blood_power end,0,case when from_host then m.guest_drain_vit+m.guest_glacier_power+m.guest_statue_power else m.host_drain_vit+m.host_glacier_power+m.host_statue_power end),t);d:=(defense->>'damage')::integer;victim_status:=defense->'status';
 if d>0 and coalesce(target_guard,'-infinity'::timestamptz)<=t then victim_status:=soul_harvest_private.duel_apply_status(victim_status,'legendary_soul_rot',t);end if;
 if from_host then m.guest_status:=victim_status;m.guest_hp:=greatest(0,m.guest_hp-d);m.host_hp:=greatest(0,m.host_hp-(defense->>'reflect')::integer);else m.host_status:=victim_status;m.host_hp:=greatest(0,m.host_hp-d);m.guest_hp:=greatest(0,m.guest_hp-(defense->>'reflect')::integer);end if;
 if d>0 then m.impact:=jsonb_build_object('id',gen_random_uuid(),'x',target_x,'y',target_y,'kind','soul_legendary_soul_rot','at',t);end if;
 end if;
 hazard:=hazard||jsonb_build_object('step',step,'pulseAt',t,'next',t+interval '500 milliseconds');
 end if;
 end if;
 end if;
 if coalesce((hazard->>'step')::integer,0)<5 then hazards:=hazards||jsonb_build_array(hazard);end if;
 continue;
 end if;
 -- Avalanche travels outward from the cast origin after its ground-slam warning.
 if hazard_kind='avalanche' and hazard ? 'waveDir' and t>=hazard_start then
 force_dir:=(hazard->>'waveDir')::integer;
 nx:=greatest(0,least(600,(hazard->>'origin')::numeric+force_dir*320*greatest(0,least(.65,extract(epoch from t-hazard_start)))));
 hazard_hit:=target_x between least(nx,hazard_x)-hazard_radius and greatest(nx,hazard_x)+hazard_radius
 and (target_x-(hazard->>'origin')::numeric)*force_dir>=0 and target_y<=20 and coalesce(target_dash,'-infinity'::timestamptz)<=t;
 hazard:=hazard||jsonb_build_object('x',nx);
 end if;
 if t>=hazard_start and t>=hazard_next and t<=hazard_end and m.host_hp>0 and m.guest_hp>0 and hazard_hit then
 victim_status:=case when from_host then m.guest_status else m.host_status end;
 d:=greatest(1,round(soul_harvest_private.duel_int_soul_multiplier(case when from_host then m.host_skull_int+m.host_hex_power+m.host_caller_power else m.guest_skull_int+m.guest_hex_power+m.guest_caller_power end,case when from_host then 2*m.host_hex_power+3*m.host_echo_scribe_power+3*m.host_legendary_ash_power+3*m.host_legendary_blood_power else 2*m.guest_hex_power+3*m.guest_echo_scribe_power+3*m.guest_legendary_ash_power+3*m.guest_legendary_blood_power end)*(hazard->>'damage')::integer*case when target_guard>t then .25 else 1 end*soul_harvest_private.duel_status_multiplier(victim_status,t)));
 defense:=soul_harvest_private.duel_defend(case when from_host then m.guest_status else m.host_status end,soul_harvest_private.duel_armor_damage(d,case when from_host then m.guest_ice_def+m.guest_bramble_power+2*m.guest_brass_power+m.guest_rimespear_power+m.guest_frostwing_power+m.guest_rimeshroud_power+m.guest_glacier_power+m.guest_aegis_power+2*m.guest_statue_power+2*m.guest_echo_retainer_power+m.guest_legendary_ash_power+m.guest_legendary_blood_power else m.host_ice_def+m.host_bramble_power+2*m.host_brass_power+m.host_rimespear_power+m.host_frostwing_power+m.host_rimeshroud_power+m.host_glacier_power+m.host_aegis_power+2*m.host_statue_power+2*m.host_echo_retainer_power+m.host_legendary_ash_power+m.host_legendary_blood_power end,0,case when from_host then m.guest_drain_vit+m.guest_glacier_power+m.guest_statue_power else m.host_drain_vit+m.host_glacier_power+m.host_statue_power end),t);
 if from_host then m.guest_status:=defense->'status';m.host_hp:=greatest(0,m.host_hp-(defense->>'reflect')::integer);else m.host_status:=defense->'status';m.guest_hp:=greatest(0,m.guest_hp-(defense->>'reflect')::integer);end if;
 d:=(defense->>'damage')::integer;
 victim_status:=defense->'status';
 if d>0 and coalesce(target_guard,'-infinity'::timestamptz)<=t then
 victim_status:=soul_harvest_private.duel_apply_status(victim_status,case when hazard_kind in ('venom','rot') then 'venom' when hazard_kind='avalanche' then 'ice' when hazard_kind='briar' then 'thorn' else hazard_kind end,t);
 if hazard_kind='tinker' then
 if from_host then m.guest_vy:=greatest(m.guest_vy,260);else m.host_vy:=greatest(m.host_vy,260);end if;
 end if;end if;
 if from_host then m.guest_status:=victim_status;else m.host_status:=victim_status;end if;

 
 if from_host then m.guest_hp:=greatest(0,m.guest_hp-d);else m.host_hp:=greatest(0,m.host_hp-d);end if;
 m.impact:=jsonb_build_object('id',gen_random_uuid(),'x',target_x,'y',target_y,'kind','soul_'||hazard_kind,'at',t);
 if hazard_kind not in ('venom','rot') then continue;end if;
 hazard:=hazard||jsonb_build_object('next',t+interval '750 milliseconds');
 end if;
 if t<hazard_end and not (hazard_kind='avalanche' and hazard ? 'waveDir' and t>=hazard_start and (hazard->>'x')::numeric in (0,600)) then hazards:=hazards||jsonb_build_array(hazard);end if;
 end loop;
 m.hazards:=hazards;
 pets:='[]'::jsonb;
 for pet in select value from jsonb_array_elements(m.summons) loop
 pet_kind:=pet->>'skill';from_host:=(pet->>'host')::boolean;
 pet_end:=(pet->>'end')::timestamptz;pet_next:=(pet->>'next')::timestamptz;
 if t>=pet_end then continue;end if;
 pet_x:=case when pet_kind='tesla' then (pet->>'x')::numeric else greatest(24,least(576,(case when from_host then m.host_x else m.guest_x end)-24)) end;
 pet_y:=case when pet_kind='tesla' then 0 else (case when from_host then m.host_y else m.guest_y end)+20 end;
 target_x:=case when from_host then m.guest_x else m.host_x end;target_y:=case when from_host then m.guest_y else m.host_y end;
 if t>=pet_next and m.host_hp>0 and m.guest_hp>0 then
 pet_period:=case when pet_kind='tesla' then 600 else 850 end;
 if abs(target_x-pet_x)<=(case when pet_kind='tesla' then 250 else 300 end) and abs(target_y-pet_y)<=100 then
 m.projectiles:=m.projectiles||jsonb_build_array(jsonb_build_object('id',gen_random_uuid(),'host',from_host,'x',pet_x,'y',pet_y,'dir',case when target_x>=pet_x then 1 else -1 end,'speed',case when pet_kind='tesla' then 700 else 350 end,'vy',greatest(-200,least(200,(target_y-pet_y)*2)),'remaining',300,'damage',case when pet_kind='tesla' then 3 else 4 end,'kind','soul_'||pet_kind,'launch',t));
 end if;
 pet:=pet||jsonb_build_object('next',t+pet_period*interval '1 millisecond');
 end if;
 pets:=pets||jsonb_build_array(pet||jsonb_build_object('x',pet_x,'y',pet_y));
 end loop;
 m.summons:=pets;
 if soul_harvest_private.duel_status_active(case when h then m.host_status else m.guest_status end,'stone',t) or soul_harvest_private.duel_status_active(case when h then m.host_status else m.guest_status end,'freeze',t) or soul_harvest_private.duel_status_active(case when h then m.host_status else m.guest_status end,'stagger',t) or soul_harvest_private.duel_status_active(case when h then m.host_status else m.guest_status end,'glacier_charge',t) then input:='idle';move:='idle';end if;
 if m.host_hp=0 or m.guest_hp=0 then input:='idle';end if;
 m.host_mp:=least(60+4*(m.host_skull_int+m.host_hex_power+m.host_caller_power)+5*m.host_tesla_power+6*m.host_echo_memory_power,m.host_mp+dt*3);m.guest_mp:=least(60+4*(m.guest_skull_int+m.guest_hex_power+m.guest_caller_power)+5*m.guest_tesla_power+6*m.guest_echo_memory_power,m.guest_mp+dt*3);
 if input in ('skill1','skill2') and (case when h then coalesce(m.host_dash_until,'-infinity'::timestamptz)<=t else coalesce(m.guest_dash_until,'-infinity'::timestamptz)<=t end) then
 slot:=case input when 'skill1' then 0 else 1 end;load:=case when h then m.host_skills else m.guest_skills end;sid:=load->>slot;
 skill:=soul_harvest_private.duel_soul_profile(sid);
 if skill is not null then
 cost:=(skill->>'mp')::integer;cd:=(skill->>'cd')::integer;effect:=skill->>'effect';
 if (case when h then m.host_mp>=cost and coalesce((m.host_skill_cd->>sid)::timestamptz,'-infinity'::timestamptz)<=t else m.guest_mp>=cost and coalesce((m.guest_skill_cd->>sid)::timestamptz,'-infinity'::timestamptz)<=t end) then
 caster_x:=case when h then m.host_x else m.guest_x end;caster_y:=case when h then m.host_y else m.guest_y end;
 victim_x:=case when h then m.guest_x else m.host_x end;victim_y:=case when h then m.guest_y else m.host_y end;
 canhit:=abs(caster_x-victim_x)<=(skill->>'reach')::integer and abs(caster_y-victim_y)<=65 and (case when h then coalesce(m.guest_dash_until,'-infinity'::timestamptz)<=t and coalesce(m.guest_ward_until,'-infinity'::timestamptz)<=t else coalesce(m.host_dash_until,'-infinity'::timestamptz)<=t and coalesce(m.host_ward_until,'-infinity'::timestamptz)<=t end);
 if h then m.host_mp:=m.host_mp-cost;m.host_skill_cd:=m.host_skill_cd||jsonb_build_object(sid,t+cd*interval '1 millisecond');else m.guest_mp:=m.guest_mp-cost;m.guest_skill_cd:=m.guest_skill_cd||jsonb_build_object(sid,t+cd*interval '1 millisecond');end if;
 aura_profile:=soul_harvest_private.duel_aura_profile(sid);
 if sid='legendary_soul_void' then
 aura_x:=greatest(24,least(576,greatest(caster_x-(skill->>'reach')::integer,least(caster_x+(skill->>'reach')::integer,victim_x))));
 m.auras:=m.auras||jsonb_build_array(jsonb_build_object('id',gen_random_uuid(),'skill',sid,'host',h,'x',aura_x,'y',caster_y,'radius',110,'start',t,'end',t+interval '1500 milliseconds','next',t+interval '1500 milliseconds','spent',false));effect:='aura';
 elsif sid='legendary_soul_sun' then
 force_dir:=case when victim_x>=caster_x then 1 else -1 end;
 hazard_x:=greatest(24,least(576,caster_x+force_dir*(skill->>'reach')::integer));
 for step in 1..2 loop
 hazard_start:=t+(case when step=1 then 250 else 750 end)*interval '1 millisecond';
 m.hazards:=m.hazards||jsonb_build_array(jsonb_build_object('id',gen_random_uuid(),'skill',sid,'host',h,'x',hazard_x,'origin',caster_x,'height',caster_y,'radius',case when step=1 then 24 else 45 end,'damage',case when step=1 then 11 else 20 end,'phase',step,'created',t,'start',hazard_start,'end',hazard_start+interval '250 milliseconds','next',hazard_start,'spent',false));
 end loop;
 effect:='hazard';
 elsif sid='legendary_soul_rime' then
 hazard_x:=greatest(24,least(576,greatest(caster_x-(skill->>'reach')::integer,least(caster_x+(skill->>'reach')::integer,victim_x))));
 for step in 1..2 loop
 hazard_start:=t+(case when step=1 then 300 else 850 end)*interval '1 millisecond';
 m.hazards:=m.hazards||jsonb_build_array(jsonb_build_object('id',gen_random_uuid(),'skill',sid,'host',h,'x',hazard_x,'radius',case when step=1 then 48 else 65 end,'damage',case when step=1 then 12 else 18 end,'phase',step,'created',t,'start',hazard_start,'end',hazard_start+interval '250 milliseconds','next',hazard_start,'spent',false));
 end loop;
 effect:='hazard';
 elsif sid='legendary_soul_storm' then
 hazard_x:=greatest(24,least(576,greatest(caster_x-(skill->>'reach')::integer,least(caster_x+(skill->>'reach')::integer,victim_x))));
 for step in 0..2 loop
 hazard_start:=t+(350+step*260)*interval '1 millisecond';
 nx:=greatest(24,least(576,greatest(caster_x-(skill->>'reach')::integer,least(caster_x+(skill->>'reach')::integer,hazard_x+(case when step=0 then 0 when step=1 then -48 else 48 end)))));
 m.hazards:=m.hazards||jsonb_build_array(jsonb_build_object('id',gen_random_uuid(),'skill',sid,'host',h,'x',nx,'radius',28,'damage',10,'created',t,'start',hazard_start,'end',hazard_start+interval '220 milliseconds','next',hazard_start,'spent',false));
 end loop;
 effect:='hazard';
 elsif sid='legendary_soul_rot' then
 hazard_x:=greatest(24,least(576,greatest(caster_x-(skill->>'reach')::integer,least(caster_x+(skill->>'reach')::integer,victim_x))));
 hazard_start:=t+interval '450 milliseconds';
 m.hazards:=m.hazards||jsonb_build_array(jsonb_build_object('id',gen_random_uuid(),'skill',sid,'host',h,'x',hazard_x,'radius',35,'step',0,'created',t,'start',hazard_start,'end',hazard_start+interval '2800 milliseconds','next',hazard_start));effect:='hazard';
 elsif sid='legendary_soul_grave' then
 m.auras:=m.auras||jsonb_build_array(jsonb_build_object('id',gen_random_uuid(),'skill',sid,'host',h,'x',caster_x,'y',caster_y,'radius',(skill->>'reach')::integer,'step',0,'start',t,'end',t+interval '1300 milliseconds','next',t+interval '200 milliseconds'));effect:='drain';
 elsif sid='abyssal' then
 force_dir:=case when victim_x>=caster_x then 1 else -1 end;
 m.auras:=m.auras||jsonb_build_array(jsonb_build_object('id',gen_random_uuid(),'skill','abyssal','host',h,'x',caster_x,'y',caster_y,'origin',caster_x,'radius',65,'dir',force_dir,'start',t,'end',t+interval '850 milliseconds','next',t+interval '850 milliseconds','spent',false));effect:='wave';
 elsif sid='glacier' then
 if not soul_harvest_private.duel_status_active(case when h then m.host_status else m.guest_status end,'root',t) then
 force_dir:=case when victim_x>=caster_x then 1 else -1 end;aura_end:=t+interval '400 milliseconds';
 if h then m.host_status:=m.host_status||jsonb_build_object('glacier_charge',aura_end);m.host_ward_until:=greatest(m.host_ward_until,aura_end);m.host_input:='idle';else m.guest_status:=m.guest_status||jsonb_build_object('glacier_charge',aura_end);m.guest_ward_until:=greatest(m.guest_ward_until,aura_end);m.guest_input:='idle';end if;
 m.auras:=m.auras||jsonb_build_array(jsonb_build_object('id',gen_random_uuid(),'skill','glacier','host',h,'x',caster_x,'y',caster_y,'radius',32,'dir',force_dir,'travelled',0,'start',t,'end',aura_end,'next',aura_end));effect:='charge';
 end if;
 elsif sid='ghoul' then
 force_dir:=case when victim_x>=caster_x then 1 else -1 end;
 impulse:=case when soul_harvest_private.duel_status_active(case when h then m.host_status else m.guest_status end,'root',t) then 0 else force_dir*least(65,greatest(0,abs(victim_x-caster_x)-25)) end;
 if h then m.host_x:=greatest(24,least(576,m.host_x+impulse));m.host_next_attack:=greatest(m.host_next_attack,t+interval '650 milliseconds');else m.guest_x:=greatest(24,least(576,m.guest_x+impulse));m.guest_next_attack:=greatest(m.guest_next_attack,t+interval '650 milliseconds');end if;
 m.auras:=m.auras||jsonb_build_array(jsonb_build_object('id',gen_random_uuid(),'skill','ghoul','host',h,'x',greatest(24,least(576,caster_x+impulse)),'y',caster_y,'radius',70,'dir',force_dir,'step',0,'start',t,'end',t+interval '850 milliseconds','next',t+interval '100 milliseconds'));
 effect:='rake';
 elsif sid='fusion_tempest' then
 m.projectiles:=m.projectiles||soul_harvest_private.duel_fusion_volley(sid,skill,h,caster_x,caster_y,case when victim_x>=caster_x then 1 else -1 end,t);effect:='projectile';
 elsif sid='fusion_storm' then
 m.hazards:=m.hazards||soul_harvest_private.duel_fusion_hazards(h,caster_x,case when victim_x>=caster_x then 1 else -1 end,t);effect:='hazard';
 elsif sid='brass' then
 if h then m.host_status:=m.host_status||jsonb_build_object('brass',t+interval '8 seconds','brass_hits',3);else m.guest_status:=m.guest_status||jsonb_build_object('brass',t+interval '8 seconds','brass_hits',3);end if;effect:='shield';
 elsif sid='statue' then
 if h then m.host_ward_until:=greatest(m.host_ward_until,t+interval '1200 milliseconds');m.host_status:=m.host_status||jsonb_build_object('stone',t+interval '1200 milliseconds');m.host_input:='idle';else m.guest_ward_until:=greatest(m.guest_ward_until,t+interval '1200 milliseconds');m.guest_status:=m.guest_status||jsonb_build_object('stone',t+interval '1200 milliseconds');m.guest_input:='idle';end if;
 m.hazards:=m.hazards||jsonb_build_array(jsonb_build_object('id',gen_random_uuid(),'skill','statue','host',h,'x',caster_x,'radius',100,'damage',18,'created',t,'start',t+interval '1200 milliseconds','end',t+interval '1550 milliseconds','next',t+interval '1200 milliseconds'));effect:='hazard';
 elsif sid in ('tesla','caller') then
 m.summons:=m.summons||jsonb_build_array(jsonb_build_object('id',gen_random_uuid(),'skill',sid,'host',h,'x',caster_x,'y',case when sid='tesla' then 0 else caster_y+20 end,'start',t,'end',t+interval '6 seconds','next',t+interval '600 milliseconds'));effect:='summon';
 elsif sid in ('bat','frostwing','voidbat','gyro') then
 m.projectiles:=m.projectiles||soul_harvest_private.duel_bat_volley(sid,skill,h,caster_x,caster_y,case when victim_x>=caster_x then 1 else -1 end,t);effect:='projectile';
 elsif sid in ('tinker','briar','echo_scribe','avalanche') then
 m.hazards:=m.hazards||soul_harvest_private.duel_make_hazards(sid,h,caster_x,victim_x,case when victim_x>=caster_x then 1 else -1 end,t);effect:='hazard';
 elsif aura_profile is not null then
 aura_end:=t+(aura_profile->>'duration')::integer*interval '1 millisecond';
 aura_x:=case when sid in ('void','fusion_eclipse') then greatest(24,least(576,caster_x+case when victim_x>=caster_x then 1 else -1 end*least(160,abs(victim_x-caster_x)))) else caster_x end;
 aura_y:=case when sid in ('void','fusion_eclipse') then victim_y else caster_y end;
 m.auras:=m.auras||jsonb_build_array(jsonb_build_object('id',gen_random_uuid(),'skill',sid,'host',h,'x',aura_x,'y',aura_y,'radius',aura_profile->'radius','start',t,'end',aura_end,'next',case when sid in ('void','fusion_eclipse') then aura_end else t+(aura_profile->>'period')::integer*interval '1 millisecond' end,'lastHp',case when h then m.host_hp else m.guest_hp end));
 if sid='aegis' then if h then m.host_status:=m.host_status||jsonb_build_object('aegis',aura_end);else m.guest_status:=m.guest_status||jsonb_build_object('aegis',aura_end);end if;end if;
 if sid='rimeshroud' then if h then m.host_ward_until:=greatest(m.host_ward_until,aura_end);else m.guest_ward_until:=greatest(m.guest_ward_until,aura_end);end if;end if;
 effect:='aura';
 elsif effect='ward' then
 if h then m.host_ward_until:=greatest(m.host_ward_until,t+case when sid='ghost' then interval '2500 milliseconds' else interval '1200 milliseconds' end);else m.guest_ward_until:=greatest(m.guest_ward_until,t+case when sid='ghost' then interval '2500 milliseconds' else interval '1200 milliseconds' end);end if;
 elsif effect='heal' then
 if h then m.host_hp:=least(soul_harvest_private.duel_max_hp(m.host_drain_vit+m.host_glacier_power+m.host_statue_power,m.host_thorn_hp+round(5*m.host_bramble_power)::integer+round(4*m.host_wisp_power)::integer+round(4*m.host_briar_power)::integer+round(6*m.host_rot_power)::integer+round(6*m.host_avalanche_power)::integer),m.host_hp+10);else m.guest_hp:=least(soul_harvest_private.duel_max_hp(m.guest_drain_vit+m.guest_glacier_power+m.guest_statue_power,m.guest_thorn_hp+round(5*m.guest_bramble_power)::integer+round(4*m.guest_wisp_power)::integer+round(4*m.guest_briar_power)::integer+round(6*m.guest_rot_power)::integer+round(6*m.guest_avalanche_power)::integer),m.guest_hp+10);end if;
 elsif effect='projectile' then
 m.projectiles:=m.projectiles||soul_harvest_private.duel_soul_volley(sid,skill,h,caster_x,caster_y,case when victim_x>=caster_x then 1 else -1 end,t);
 elsif canhit then
 if sid='glacier' then if h then m.host_ward_until:=greatest(m.host_ward_until,t+interval '400 milliseconds');else m.guest_ward_until:=greatest(m.guest_ward_until,t+interval '400 milliseconds');end if;end if;
 d:=greatest(1,round(soul_harvest_private.duel_int_soul_multiplier(case when h then m.host_skull_int+m.host_hex_power+m.host_caller_power else m.guest_skull_int+m.guest_hex_power+m.guest_caller_power end,case when h then 2*m.host_hex_power+3*m.host_echo_scribe_power+3*m.host_legendary_ash_power+3*m.host_legendary_blood_power else 2*m.guest_hex_power+3*m.guest_echo_scribe_power+3*m.guest_legendary_ash_power+3*m.guest_legendary_blood_power end)*(skill->>'damage')::integer*case when (case when h then m.guest_guard_until else m.host_guard_until end)>t then .25 else 1 end*soul_harvest_private.duel_status_multiplier(case when h then m.guest_status else m.host_status end,t)));
 defense:=soul_harvest_private.duel_defend(case when h then m.guest_status else m.host_status end,soul_harvest_private.duel_armor_damage(d,case when h then m.guest_ice_def+m.guest_bramble_power+2*m.guest_brass_power+m.guest_rimespear_power+m.guest_frostwing_power+m.guest_rimeshroud_power+m.guest_glacier_power+m.guest_aegis_power+2*m.guest_statue_power+2*m.guest_echo_retainer_power+m.guest_legendary_ash_power+m.guest_legendary_blood_power else m.host_ice_def+m.host_bramble_power+2*m.host_brass_power+m.host_rimespear_power+m.host_frostwing_power+m.host_rimeshroud_power+m.host_glacier_power+m.host_aegis_power+2*m.host_statue_power+2*m.host_echo_retainer_power+m.host_legendary_ash_power+m.host_legendary_blood_power end,0,case when h then m.guest_drain_vit+m.guest_glacier_power+m.guest_statue_power else m.host_drain_vit+m.host_glacier_power+m.host_statue_power end),t);
 if h then m.guest_status:=defense->'status';m.host_hp:=greatest(0,m.host_hp-(defense->>'reflect')::integer);else m.host_status:=defense->'status';m.guest_hp:=greatest(0,m.guest_hp-(defense->>'reflect')::integer);end if;
 d:=(defense->>'damage')::integer;
 if d>0 and coalesce(case when h then m.guest_guard_until else m.host_guard_until end,'-infinity'::timestamptz)<=t then
 if h then m.guest_status:=soul_harvest_private.duel_apply_status(m.guest_status,sid,t);else m.host_status:=soul_harvest_private.duel_apply_status(m.host_status,sid,t);end if;
 end if;
 force_dir:=case when victim_x>=caster_x then 1 else -1 end;
 if d>0 then
 if h then push_result:=soul_harvest_private.duel_force(m.guest_status,'soul_'||sid,force_dir,coalesce(m.guest_guard_until>t,false),t);
 if (push_result->>'velocity')::numeric<>0 then
 m.guest_knock_v:=(push_result->>'velocity')::numeric;m.guest_status:=push_result->'status';
 if soul_harvest_private.duel_status_active(m.guest_status,'stagger',t) then m.guest_combo:=0;m.guest_chain_until:=null;m.guest_attack_at:=null;m.guest_input:='idle';end if;
 end if; else push_result:=soul_harvest_private.duel_force(m.host_status,'soul_'||sid,force_dir,coalesce(m.host_guard_until>t,false),t);
 if (push_result->>'velocity')::numeric<>0 then
 m.host_knock_v:=(push_result->>'velocity')::numeric;m.host_status:=push_result->'status';
 if soul_harvest_private.duel_status_active(m.host_status,'stagger',t) then m.host_combo:=0;m.host_chain_until:=null;m.host_attack_at:=null;m.host_input:='idle';end if;
 end if; end if;
 end if;
 if effect='blink' then
 if h then m.host_x:=greatest(24,least(576,victim_x+case when victim_x>=caster_x then 35 else -35 end));m.host_y:=victim_y;m.host_vy:=0;else m.guest_x:=greatest(24,least(576,victim_x+case when victim_x>=caster_x then 35 else -35 end));m.guest_y:=victim_y;m.guest_vy:=0;end if;
 end if;
 if h then m.guest_hp:=greatest(0,m.guest_hp-d);if effect='drain' then m.host_hp:=least(soul_harvest_private.duel_max_hp(m.host_drain_vit+m.host_glacier_power+m.host_statue_power,m.host_thorn_hp+round(5*m.host_bramble_power)::integer+round(4*m.host_wisp_power)::integer+round(4*m.host_briar_power)::integer+round(6*m.host_rot_power)::integer+round(6*m.host_avalanche_power)::integer),m.host_hp+round(d*.5));end if;else m.host_hp:=greatest(0,m.host_hp-d);if effect='drain' then m.guest_hp:=least(soul_harvest_private.duel_max_hp(m.guest_drain_vit+m.guest_glacier_power+m.guest_statue_power,m.guest_thorn_hp+round(5*m.guest_bramble_power)::integer+round(4*m.guest_wisp_power)::integer+round(4*m.guest_briar_power)::integer+round(6*m.guest_rot_power)::integer+round(6*m.guest_avalanche_power)::integer),m.guest_hp+round(d*.5));end if;end if;
 end if;
 m.cast_event:=jsonb_build_object('id',gen_random_uuid(),'skill',sid,'host',h,'x',caster_x,'y',caster_y,'tx',victim_x,'ty',victim_y,'effect',effect,'hit',canhit,'at',t);
 end if;end if;end if;
 if input='guard' then if h then m.host_guard_until:=t+interval '350 milliseconds';else m.guest_guard_until:=t+interval '350 milliseconds';end if;end if;
 if input='attack' then
 if h and coalesce(m.host_dash_until,'-infinity'::timestamptz)<=t and (m.host_next_attack is null or t>=m.host_next_attack) and (hpj is null or (m.host_ammo>0 and m.host_reload_until is null)) then
 step:=case when m.host_chain_until>=t and m.host_combo<hc then m.host_combo+1 else 1 end;
 power:=case when hc>1 and step=hc then 1.45 when step>1 then 1.08 else 1 end;
 reach:=round((hw->>'reach')::integer*case when hc>1 and step=hc then 1.12 else 1 end);
 m.host_combo:=step;m.host_attack_at:=t;
 m.host_next_attack:=t+greatest((hw->>'duration')::integer,round((hw->>'cooldown')::integer*case when hc=1 then 1 when step=hc then 1.35 else .85 end))*interval '1 millisecond';
 m.host_chain_until:=m.host_next_attack+interval '600 milliseconds';
 if hpj is not null then
 m.host_ammo:=m.host_ammo-1;
 m.projectiles:=m.projectiles||jsonb_build_array(jsonb_build_object('id',gen_random_uuid(),'host',true,'x',m.host_x,'y',m.host_y,'dir',case when m.guest_x>=m.host_x then 1 else -1 end,'speed',(hpj->>'speed')::integer,'remaining',reach,'damage',(hw->>'damage')::numeric,'fireDamage',(hw->>'fireDamage')::numeric,'poisonDamage',(hw->>'poisonDamage')::numeric,'holyDamage',(hw->>'holyDamage')::numeric,'kind',hw->>'type'));
 elsif abs(m.host_x-m.guest_x)<=reach and abs(m.host_y-m.guest_y)<=32 and coalesce(greatest(m.guest_dash_until,m.guest_ward_until),'-infinity'::timestamptz)<=t then
 d:=greatest(1,round(((hw->>'damage')::numeric*power*soul_harvest_private.duel_weapon_crit_multiplier(m.host_ghost_luk+m.host_wisp_power+m.host_miasma_power+m.host_spark_power+m.host_rimeshroud_power+m.host_seraph_power,m.host_shadow_dex,m.host_lightning_crit+m.host_tesla_power+m.host_spark_power+m.host_echo_memory_power,m.host_void_crit_damage+2*m.host_voidphase_power+2*m.host_abyssal_power+m.host_voidbat_power+2*m.host_caller_power+m.host_husk_power+2*m.host_echo_scribe_power,random())+(hw->>'fireDamage')::numeric+(hw->>'poisonDamage')::numeric+(hw->>'holyDamage')::numeric)*case when m.guest_guard_until>t then .25 else 1 end*soul_harvest_private.duel_status_multiplier(m.guest_status,t)));
 defense:=soul_harvest_private.duel_defend(m.guest_status,soul_harvest_private.duel_armor_damage(d,m.guest_ice_def+m.guest_bramble_power+2*m.guest_brass_power+m.guest_rimespear_power+m.guest_frostwing_power+m.guest_rimeshroud_power+m.guest_glacier_power+m.guest_aegis_power+2*m.guest_statue_power+2*m.guest_echo_retainer_power+m.guest_legendary_ash_power+m.guest_legendary_blood_power,.01*(m.host_bone_str+m.host_ghoul_power+m.host_tinker_power+m.host_rimespear_power+m.host_avalanche_power+m.host_abyssal_power+m.host_husk_power),m.guest_drain_vit+m.guest_glacier_power+m.guest_statue_power),t);m.guest_status:=defense->'status';m.host_hp:=greatest(0,m.host_hp-(defense->>'reflect')::integer);d:=(defense->>'damage')::integer;
 d:=least(d,m.guest_hp);
 m.guest_hp:=greatest(0,m.guest_hp-d);
 if m.host_blood_ls+.5*m.host_ghoul_power>0 and d>0 then
 applied:=soul_harvest_private.duel_blood_heal(m.host_hp,d,m.host_blood_ls+.5*m.host_ghoul_power,m.host_blood_carry,soul_harvest_private.duel_max_hp(m.host_drain_vit+m.host_glacier_power+m.host_statue_power,m.host_thorn_hp+round(5*m.host_bramble_power)::integer+round(4*m.host_wisp_power)::integer+round(4*m.host_briar_power)::integer+round(6*m.host_rot_power)::integer+round(6*m.host_avalanche_power)::integer));
 m.host_hp:=(applied->>'hp')::integer;m.host_blood_carry:=(applied->>'carry')::numeric;
 end if;
 if d>0 and (m.host_fire_bonus>0 or m.host_venom_bonus+m.host_rot_power+m.host_plague_power+m.host_miasma_power>0 or m.host_holy_bonus+2*m.host_aegis_power+2*m.host_seraph_power>0) then m.impact:=jsonb_build_object('id',gen_random_uuid(),'x',m.guest_x,'y',m.guest_y,'kind',hw->>'type','element',soul_harvest_private.duel_weapon_element((hw->>'fireDamage')::numeric,(hw->>'poisonDamage')::numeric,(hw->>'holyDamage')::numeric),'elementDamage',jsonb_build_object('fire',hw->'fireDamage','poison',hw->'poisonDamage','holy',hw->'holyDamage'),'at',t);end if;
 if d>0 and hc>1 and step=hc then push_result:=soul_harvest_private.duel_force(m.guest_status,'finisher_'||(hw->>'type'),case when m.guest_x>=m.host_x then 1 else -1 end,coalesce(m.guest_guard_until>t,false),t);
 if (push_result->>'velocity')::numeric<>0 then
 m.guest_knock_v:=(push_result->>'velocity')::numeric;m.guest_status:=push_result->'status';
 if soul_harvest_private.duel_status_active(m.guest_status,'stagger',t) then m.guest_combo:=0;m.guest_chain_until:=null;m.guest_attack_at:=null;m.guest_input:='idle';end if;
 end if; end if;
 end if;
 elsif not h and coalesce(m.guest_dash_until,'-infinity'::timestamptz)<=t and (m.guest_next_attack is null or t>=m.guest_next_attack) and (gpj is null or (m.guest_ammo>0 and m.guest_reload_until is null)) then
 step:=case when m.guest_chain_until>=t and m.guest_combo<gc then m.guest_combo+1 else 1 end;
 power:=case when gc>1 and step=gc then 1.45 when step>1 then 1.08 else 1 end;
 reach:=round((gw->>'reach')::integer*case when gc>1 and step=gc then 1.12 else 1 end);
 m.guest_combo:=step;m.guest_attack_at:=t;
 m.guest_next_attack:=t+greatest((gw->>'duration')::integer,round((gw->>'cooldown')::integer*case when gc=1 then 1 when step=gc then 1.35 else .85 end))*interval '1 millisecond';
 m.guest_chain_until:=m.guest_next_attack+interval '600 milliseconds';
 if gpj is not null then
 m.guest_ammo:=m.guest_ammo-1;
 m.projectiles:=m.projectiles||jsonb_build_array(jsonb_build_object('id',gen_random_uuid(),'host',false,'x',m.guest_x,'y',m.guest_y,'dir',case when m.host_x>=m.guest_x then 1 else -1 end,'speed',(gpj->>'speed')::integer,'remaining',reach,'damage',(gw->>'damage')::numeric,'fireDamage',(gw->>'fireDamage')::numeric,'poisonDamage',(gw->>'poisonDamage')::numeric,'holyDamage',(gw->>'holyDamage')::numeric,'kind',gw->>'type'));
 elsif abs(m.host_x-m.guest_x)<=reach and abs(m.host_y-m.guest_y)<=32 and coalesce(greatest(m.host_dash_until,m.host_ward_until),'-infinity'::timestamptz)<=t then
 d:=greatest(1,round(((gw->>'damage')::numeric*power*soul_harvest_private.duel_weapon_crit_multiplier(m.guest_ghost_luk+m.guest_wisp_power+m.guest_miasma_power+m.guest_spark_power+m.guest_rimeshroud_power+m.guest_seraph_power,m.guest_shadow_dex,m.guest_lightning_crit+m.guest_tesla_power+m.guest_spark_power+m.guest_echo_memory_power,m.guest_void_crit_damage+2*m.guest_voidphase_power+2*m.guest_abyssal_power+m.guest_voidbat_power+2*m.guest_caller_power+m.guest_husk_power+2*m.guest_echo_scribe_power,random())+(gw->>'fireDamage')::numeric+(gw->>'poisonDamage')::numeric+(gw->>'holyDamage')::numeric)*case when m.host_guard_until>t then .25 else 1 end*soul_harvest_private.duel_status_multiplier(m.host_status,t)));
 defense:=soul_harvest_private.duel_defend(m.host_status,soul_harvest_private.duel_armor_damage(d,m.host_ice_def+m.host_bramble_power+2*m.host_brass_power+m.host_rimespear_power+m.host_frostwing_power+m.host_rimeshroud_power+m.host_glacier_power+m.host_aegis_power+2*m.host_statue_power+2*m.host_echo_retainer_power+m.host_legendary_ash_power+m.host_legendary_blood_power,.01*(m.guest_bone_str+m.guest_ghoul_power+m.guest_tinker_power+m.guest_rimespear_power+m.guest_avalanche_power+m.guest_abyssal_power+m.guest_husk_power),m.host_drain_vit+m.host_glacier_power+m.host_statue_power),t);m.host_status:=defense->'status';m.guest_hp:=greatest(0,m.guest_hp-(defense->>'reflect')::integer);d:=(defense->>'damage')::integer;
 d:=least(d,m.host_hp);
 m.host_hp:=greatest(0,m.host_hp-d);
 if m.guest_blood_ls+.5*m.guest_ghoul_power>0 and d>0 then
 applied:=soul_harvest_private.duel_blood_heal(m.guest_hp,d,m.guest_blood_ls+.5*m.guest_ghoul_power,m.guest_blood_carry,soul_harvest_private.duel_max_hp(m.guest_drain_vit+m.guest_glacier_power+m.guest_statue_power,m.guest_thorn_hp+round(5*m.guest_bramble_power)::integer+round(4*m.guest_wisp_power)::integer+round(4*m.guest_briar_power)::integer+round(6*m.guest_rot_power)::integer+round(6*m.guest_avalanche_power)::integer));
 m.guest_hp:=(applied->>'hp')::integer;m.guest_blood_carry:=(applied->>'carry')::numeric;
 end if;
 if d>0 and (m.guest_fire_bonus>0 or m.guest_venom_bonus+m.guest_rot_power+m.guest_plague_power+m.guest_miasma_power>0 or m.guest_holy_bonus+2*m.guest_aegis_power+2*m.guest_seraph_power>0) then m.impact:=jsonb_build_object('id',gen_random_uuid(),'x',m.host_x,'y',m.host_y,'kind',gw->>'type','element',soul_harvest_private.duel_weapon_element((gw->>'fireDamage')::numeric,(gw->>'poisonDamage')::numeric,(gw->>'holyDamage')::numeric),'elementDamage',jsonb_build_object('fire',gw->'fireDamage','poison',gw->'poisonDamage','holy',gw->'holyDamage'),'at',t);end if;
 if d>0 and gc>1 and step=gc then push_result:=soul_harvest_private.duel_force(m.host_status,'finisher_'||(gw->>'type'),case when m.host_x>=m.guest_x then 1 else -1 end,coalesce(m.host_guard_until>t,false),t);
 if (push_result->>'velocity')::numeric<>0 then
 m.host_knock_v:=(push_result->>'velocity')::numeric;m.host_status:=push_result->'status';
 if soul_harvest_private.duel_status_active(m.host_status,'stagger',t) then m.host_combo:=0;m.host_chain_until:=null;m.host_attack_at:=null;m.host_input:='idle';end if;
 end if; end if;
 end if;
 end if;end if;
 if m.host_hp=0 or m.guest_hp=0 then m.finished:=true;m.winner:=case when m.host_hp=0 then r.guest else r.host end;end if;
 end if;end if;
 if h then m.host_seen:=t;m.host_input:=move;else m.guest_seen:=t;m.guest_input:=move;end if;
 if not m.finished and t>=m.starts_at+interval '180 seconds' then
 m.finished:=true;m.winner:=case when m.host_hp::numeric*soul_harvest_private.duel_max_hp(m.guest_drain_vit+m.guest_glacier_power+m.guest_statue_power,m.guest_thorn_hp+round(5*m.guest_bramble_power)::integer+round(4*m.guest_wisp_power)::integer+round(4*m.guest_briar_power)::integer+round(6*m.guest_rot_power)::integer+round(6*m.guest_avalanche_power)::integer)>m.guest_hp::numeric*soul_harvest_private.duel_max_hp(m.host_drain_vit+m.host_glacier_power+m.host_statue_power,m.host_thorn_hp+round(5*m.host_bramble_power)::integer+round(4*m.host_wisp_power)::integer+round(4*m.host_briar_power)::integer+round(6*m.host_rot_power)::integer+round(6*m.host_avalanche_power)::integer) then r.host when m.guest_hp::numeric*soul_harvest_private.duel_max_hp(m.host_drain_vit+m.host_glacier_power+m.host_statue_power,m.host_thorn_hp+round(5*m.host_bramble_power)::integer+round(4*m.host_wisp_power)::integer+round(4*m.host_briar_power)::integer+round(6*m.host_rot_power)::integer+round(6*m.host_avalanche_power)::integer)>m.host_hp::numeric*soul_harvest_private.duel_max_hp(m.guest_drain_vit+m.guest_glacier_power+m.guest_statue_power,m.guest_thorn_hp+round(5*m.guest_bramble_power)::integer+round(4*m.guest_wisp_power)::integer+round(4*m.guest_briar_power)::integer+round(6*m.guest_rot_power)::integer+round(6*m.guest_avalanche_power)::integer) then r.guest else null end;
 end if;
 if m.finished then
 insert into soul_harvest_private.duel_history(id,host,guest,winner,host_hp,guest_hp,started_at,ended_at) values(m.id,r.host,r.guest,m.winner,m.host_hp,m.guest_hp,m.starts_at,t) on conflict(id) do nothing;
 end if;
 m.updated_at:=t;
 update soul_harvest_private.duel_matches set host_legendary_blood_power=m.host_legendary_blood_power,guest_legendary_blood_power=m.guest_legendary_blood_power,host_legendary_ash_power=m.host_legendary_ash_power,guest_legendary_ash_power=m.guest_legendary_ash_power,host_echo_scribe_power=m.host_echo_scribe_power,guest_echo_scribe_power=m.guest_echo_scribe_power,host_echo_memory_power=m.host_echo_memory_power,guest_echo_memory_power=m.guest_echo_memory_power,host_echo_retainer_power=m.host_echo_retainer_power,guest_echo_retainer_power=m.guest_echo_retainer_power,host_husk_power=m.host_husk_power,guest_husk_power=m.guest_husk_power,host_caller_power=m.host_caller_power,guest_caller_power=m.guest_caller_power,host_voidbat_power=m.host_voidbat_power,guest_voidbat_power=m.guest_voidbat_power,host_abyssal_power=m.host_abyssal_power,guest_abyssal_power=m.guest_abyssal_power,host_voidphase_power=m.host_voidphase_power,guest_voidphase_power=m.guest_voidphase_power,host_statue_power=m.host_statue_power,guest_statue_power=m.guest_statue_power,host_seraph_power=m.host_seraph_power,guest_seraph_power=m.guest_seraph_power,host_aegis_power=m.host_aegis_power,guest_aegis_power=m.guest_aegis_power,host_avalanche_power=m.host_avalanche_power,guest_avalanche_power=m.guest_avalanche_power,host_glacier_power=m.host_glacier_power,guest_glacier_power=m.guest_glacier_power,host_rimeshroud_power=m.host_rimeshroud_power,guest_rimeshroud_power=m.guest_rimeshroud_power,host_frostwing_power=m.host_frostwing_power,guest_frostwing_power=m.guest_frostwing_power,host_rimespear_power=m.host_rimespear_power,guest_rimespear_power=m.guest_rimespear_power,host_gyro_power=m.host_gyro_power,guest_gyro_power=m.guest_gyro_power,host_tinker_power=m.host_tinker_power,guest_tinker_power=m.guest_tinker_power,host_spark_power=m.host_spark_power,guest_spark_power=m.guest_spark_power,host_tesla_power=m.host_tesla_power,guest_tesla_power=m.guest_tesla_power,host_brass_power=m.host_brass_power,guest_brass_power=m.guest_brass_power,host_miasma_power=m.host_miasma_power,guest_miasma_power=m.guest_miasma_power,host_hex_power=m.host_hex_power,guest_hex_power=m.guest_hex_power,host_plague_power=m.host_plague_power,guest_plague_power=m.guest_plague_power,host_rot_power=m.host_rot_power,guest_rot_power=m.guest_rot_power,host_ghoul_power=m.host_ghoul_power,guest_ghoul_power=m.guest_ghoul_power,host_briar_power=m.host_briar_power,guest_briar_power=m.guest_briar_power,host_wisp_power=m.host_wisp_power,guest_wisp_power=m.guest_wisp_power,host_bramble_power=m.host_bramble_power,guest_bramble_power=m.guest_bramble_power,host_void_crit_damage=m.host_void_crit_damage,guest_void_crit_damage=m.guest_void_crit_damage,host_holy_bonus=m.host_holy_bonus,guest_holy_bonus=m.guest_holy_bonus,host_gear_damage_pct=m.host_gear_damage_pct,guest_gear_damage_pct=m.guest_gear_damage_pct,host_thorn_hp=m.host_thorn_hp,guest_thorn_hp=m.guest_thorn_hp,host_venom_bonus=m.host_venom_bonus,guest_venom_bonus=m.guest_venom_bonus,host_fire_bonus=m.host_fire_bonus,guest_fire_bonus=m.guest_fire_bonus,host_drain_vit=m.host_drain_vit,guest_drain_vit=m.guest_drain_vit,host_skull_int=m.host_skull_int,guest_skull_int=m.guest_skull_int,host_ice_def=m.host_ice_def,guest_ice_def=m.guest_ice_def,host_lightning_crit=m.host_lightning_crit,guest_lightning_crit=m.guest_lightning_crit,host_shadow_dex=m.host_shadow_dex,guest_shadow_dex=m.guest_shadow_dex,host_blood_ls=m.host_blood_ls,guest_blood_ls=m.guest_blood_ls,host_blood_carry=m.host_blood_carry,guest_blood_carry=m.guest_blood_carry,host_ghost_luk=m.host_ghost_luk,guest_ghost_luk=m.guest_ghost_luk,host_bone_str=m.host_bone_str,guest_bone_str=m.guest_bone_str,host_bat_speed=m.host_bat_speed,guest_bat_speed=m.guest_bat_speed,host_x=m.host_x,guest_x=m.guest_x,summons=m.summons,hazards=m.hazards,auras=m.auras,host_knock_v=m.host_knock_v,guest_knock_v=m.guest_knock_v,host_status=m.host_status,guest_status=m.guest_status,host_mp=m.host_mp,guest_mp=m.guest_mp,host_skills=m.host_skills,guest_skills=m.guest_skills,host_skill_cd=m.host_skill_cd,guest_skill_cd=m.guest_skill_cd,host_ward_until=m.host_ward_until,guest_ward_until=m.guest_ward_until,cast_event=m.cast_event,projectiles=m.projectiles,impact=m.impact,host_ammo=m.host_ammo,guest_ammo=m.guest_ammo,host_reload_until=m.host_reload_until,guest_reload_until=m.guest_reload_until,host_dash_until=m.host_dash_until,host_dash_cd=m.host_dash_cd,host_dash_dir=m.host_dash_dir,host_dash_held=m.host_dash_held,host_air_dash=m.host_air_dash,guest_dash_until=m.guest_dash_until,guest_dash_cd=m.guest_dash_cd,guest_dash_dir=m.guest_dash_dir,guest_dash_held=m.guest_dash_held,guest_air_dash=m.guest_air_dash,host_y=m.host_y,guest_y=m.guest_y,host_vy=m.host_vy,guest_vy=m.guest_vy,host_jump_held=m.host_jump_held,guest_jump_held=m.guest_jump_held,host_hp=m.host_hp,guest_hp=m.guest_hp,host_input=m.host_input,guest_input=m.guest_input,host_attack_at=m.host_attack_at,guest_attack_at=m.guest_attack_at,host_combo=m.host_combo,guest_combo=m.guest_combo,host_next_attack=m.host_next_attack,guest_next_attack=m.guest_next_attack,host_chain_until=m.host_chain_until,guest_chain_until=m.guest_chain_until,host_guard_until=m.host_guard_until,guest_guard_until=m.guest_guard_until,host_seen=m.host_seen,guest_seen=m.guest_seen,updated_at=t,winner=m.winner,finished=m.finished where room_id=r.id;
 update soul_harvest_private.duel_rooms set host_seen=case when h then t else host_seen end,guest_seen=case when h then guest_seen else t end where id=r.id;
 return jsonb_build_object('id',m.id,'host',h,'summons',m.summons,'hazards',m.hazards,'auras',m.auras,'knockV',case when h then m.host_knock_v else m.guest_knock_v end,'otherKnockV',case when h then m.guest_knock_v else m.host_knock_v end,'status',case when h then m.host_status else m.guest_status end,'otherStatus',case when h then m.guest_status else m.host_status end,'serverNow',t,'mp',case when h then floor(m.host_mp) else floor(m.guest_mp) end,'maxMp',60+4*case when h then m.host_skull_int+m.host_hex_power+m.host_caller_power else m.guest_skull_int+m.guest_hex_power+m.guest_caller_power end+5*case when h then m.host_tesla_power else m.guest_tesla_power end+6*case when h then m.host_echo_memory_power else m.guest_echo_memory_power end,'skullIntelligence',case when h then m.host_skull_int else m.guest_skull_int end,'otherSkullIntelligence',case when h then m.guest_skull_int else m.host_skull_int end,'shadowDexterity',case when h then m.host_shadow_dex else m.guest_shadow_dex end,'otherShadowDexterity',case when h then m.guest_shadow_dex else m.host_shadow_dex end,'iceDefense',case when h then m.host_ice_def else m.guest_ice_def end,'otherIceDefense',case when h then m.guest_ice_def else m.host_ice_def end,'lightningCritBonus',case when h then m.host_lightning_crit else m.guest_lightning_crit end,'otherLightningCritBonus',case when h then m.guest_lightning_crit else m.host_lightning_crit end,'weaponCritChance',least(75,5+.6*case when h then m.host_shadow_dex else m.guest_shadow_dex end+case when h then m.host_lightning_crit+m.host_tesla_power+m.host_spark_power+m.host_echo_memory_power else m.guest_lightning_crit+m.guest_tesla_power+m.guest_spark_power+m.guest_echo_memory_power end),'bloodLifeSteal',case when h then m.host_blood_ls else m.guest_blood_ls end,'otherBloodLifeSteal',case when h then m.guest_blood_ls else m.host_blood_ls end,'ghostLuck',case when h then m.host_ghost_luk else m.guest_ghost_luk end,'otherGhostLuck',case when h then m.guest_ghost_luk else m.host_ghost_luk end,'ghostDashRecovery',1.5*case when h then m.host_ghost_luk else m.guest_ghost_luk end,'boneStrength',case when h then m.host_bone_str else m.guest_bone_str end,'otherBoneStrength',case when h then m.guest_bone_str else m.host_bone_str end,'briarAttackSpeed',2*case when h then m.host_briar_power else m.guest_briar_power end,'otherBriarAttackSpeed',2*case when h then m.guest_briar_power else m.host_briar_power end,'briarHpBonus',round(4*case when h then m.host_briar_power else m.guest_briar_power end),'otherBriarHpBonus',round(4*case when h then m.guest_briar_power else m.host_briar_power end),'totalAttackSpeed',case when h then m.host_bat_speed+2*m.host_briar_power+2*m.host_plague_power+2*m.host_gyro_power+2*m.host_frostwing_power+2*m.host_voidbat_power else m.guest_bat_speed+2*m.guest_briar_power+2*m.guest_plague_power+2*m.guest_gyro_power+2*m.guest_frostwing_power+2*m.guest_voidbat_power end,'batAttackSpeed',case when h then m.host_bat_speed else m.guest_bat_speed end,'otherBatAttackSpeed',case when h then m.guest_bat_speed else m.host_bat_speed end,'skills',case when h then m.host_skills else m.guest_skills end,'skillCooldowns',case when h then m.host_skill_cd else m.guest_skill_cd end,'ward',case when h then coalesce(m.host_ward_until>t,false) else coalesce(m.guest_ward_until>t,false) end,'otherWard',case when h then coalesce(m.guest_ward_until>t,false) else coalesce(m.host_ward_until>t,false) end,'cast',case when (m.cast_event->>'at')::timestamptz>t-interval '650 milliseconds' then m.cast_event else null end,'projectiles',m.projectiles,'impact',case when (m.impact->>'at')::timestamptz>t-interval '350 milliseconds' then m.impact else null end,'ammo',case when h then m.host_ammo else m.guest_ammo end,'mag',case when h then hpj->'mag' else gpj->'mag' end,'reload',greatest(0,extract(epoch from (case when h then m.host_reload_until else m.guest_reload_until end)-t)*1000),'dash',case when h then coalesce(m.host_dash_until>t,false) else coalesce(m.guest_dash_until>t,false) end,'otherDash',case when h then coalesce(m.guest_dash_until>t,false) else coalesce(m.host_dash_until>t,false) end,'dashDir',case when h then m.host_dash_dir else m.guest_dash_dir end,'otherDashDir',case when h then m.guest_dash_dir else m.host_dash_dir end,'dashCooldown',greatest(0,extract(epoch from (case when h then m.host_dash_cd else m.guest_dash_cd end)-t)*1000))||jsonb_build_object('x',case when h then m.host_x else m.guest_x end,'otherX',case when h then m.guest_x else m.host_x end,'y',case when h then m.host_y else m.guest_y end,'otherY',case when h then m.guest_y else m.host_y end,'vy',case when h then m.host_vy else m.guest_vy end,'otherVy',case when h then m.guest_vy else m.host_vy end,'poisonDamageBonus',case when h then m.host_venom_bonus else m.guest_venom_bonus end,'otherPoisonDamageBonus',case when h then m.guest_venom_bonus else m.host_venom_bonus end,'fireDamageBonus',case when h then m.host_fire_bonus else m.guest_fire_bonus end,'otherFireDamageBonus',case when h then m.guest_fire_bonus else m.host_fire_bonus end,'hp',case when h then m.host_hp else m.guest_hp end,'maxHp',soul_harvest_private.duel_max_hp(case when h then m.host_drain_vit+m.host_glacier_power+m.host_statue_power else m.guest_drain_vit+m.guest_glacier_power+m.guest_statue_power end,case when h then m.host_thorn_hp+round(5*m.host_bramble_power)::integer+round(4*m.host_wisp_power)::integer+round(4*m.host_briar_power)::integer+round(6*m.host_rot_power)::integer+round(6*m.host_avalanche_power)::integer else m.guest_thorn_hp+round(5*m.guest_bramble_power)::integer+round(4*m.guest_wisp_power)::integer+round(4*m.guest_briar_power)::integer+round(6*m.guest_rot_power)::integer+round(6*m.guest_avalanche_power)::integer end),'otherMaxHp',soul_harvest_private.duel_max_hp(case when h then m.guest_drain_vit+m.guest_glacier_power+m.guest_statue_power else m.host_drain_vit+m.host_glacier_power+m.host_statue_power end,case when h then m.guest_thorn_hp+round(5*m.guest_bramble_power)::integer+round(4*m.guest_wisp_power)::integer+round(4*m.guest_briar_power)::integer+round(6*m.guest_rot_power)::integer+round(6*m.guest_avalanche_power)::integer else m.host_thorn_hp+round(5*m.host_bramble_power)::integer+round(4*m.host_wisp_power)::integer+round(4*m.host_briar_power)::integer+round(6*m.host_rot_power)::integer+round(6*m.host_avalanche_power)::integer end),'voidCritDamageBonus',case when h then m.host_void_crit_damage else m.guest_void_crit_damage end,'otherVoidCritDamageBonus',case when h then m.guest_void_crit_damage else m.host_void_crit_damage end,'weaponCritMultiplier',least(2.2,1.6+.012*case when h then m.host_ghost_luk+m.host_wisp_power+m.host_miasma_power+m.host_spark_power+m.host_rimeshroud_power+m.host_seraph_power else m.guest_ghost_luk+m.guest_wisp_power+m.guest_miasma_power+m.guest_spark_power+m.guest_rimeshroud_power+m.guest_seraph_power end)+.01*case when h then m.host_void_crit_damage+2*m.host_voidphase_power+2*m.host_abyssal_power+m.host_voidbat_power+2*m.host_caller_power+m.host_husk_power+2*m.host_echo_scribe_power else m.guest_void_crit_damage+2*m.guest_voidphase_power+2*m.guest_abyssal_power+m.guest_voidbat_power+2*m.guest_caller_power+m.guest_husk_power+2*m.guest_echo_scribe_power end,'holyDamageBonus',case when h then m.host_holy_bonus else m.guest_holy_bonus end,'otherHolyDamageBonus',case when h then m.guest_holy_bonus else m.host_holy_bonus end,'gearDamageBonus',case when h then m.host_gear_damage_pct else m.guest_gear_damage_pct end,'otherGearDamageBonus',case when h then m.guest_gear_damage_pct else m.host_gear_damage_pct end,'wispLuck',case when h then m.host_wisp_power else m.guest_wisp_power end,'otherWispLuck',case when h then m.guest_wisp_power else m.host_wisp_power end,'wispHpBonus',round(4*case when h then m.host_wisp_power else m.guest_wisp_power end),'otherWispHpBonus',round(4*case when h then m.guest_wisp_power else m.host_wisp_power end),'totalDashRecovery',least(75,1.5*case when h then m.host_ghost_luk+m.host_wisp_power+m.host_miasma_power+m.host_spark_power+m.host_rimeshroud_power+m.host_seraph_power else m.guest_ghost_luk+m.guest_wisp_power+m.guest_miasma_power+m.guest_spark_power+m.guest_rimeshroud_power+m.guest_seraph_power end+2*case when h then m.host_voidphase_power else m.guest_voidphase_power end),'brambleDefense',case when h then m.host_bramble_power else m.guest_bramble_power end,'otherBrambleDefense',case when h then m.guest_bramble_power else m.host_bramble_power end,'brambleHpBonus',round(5*case when h then m.host_bramble_power else m.guest_bramble_power end),'otherBrambleHpBonus',round(5*case when h then m.guest_bramble_power else m.host_bramble_power end),'thornHpBonus',case when h then m.host_thorn_hp else m.guest_thorn_hp end,'otherThornHpBonus',case when h then m.guest_thorn_hp else m.host_thorn_hp end,'drainVitality',case when h then m.host_drain_vit else m.guest_drain_vit end,'otherDrainVitality',case when h then m.guest_drain_vit else m.host_drain_vit end,'otherHp',case when h then m.guest_hp else m.host_hp end)||jsonb_build_object('combo',case when h then m.host_combo else m.guest_combo end,'otherCombo',case when h then m.guest_combo else m.host_combo end,'comboMax',case when h then hc else gc end,'otherComboMax',case when h then gc else hc end,'comboWindow',case when h then greatest(0,extract(epoch from m.host_chain_until-t)*1000) else greatest(0,extract(epoch from m.guest_chain_until-t)*1000) end,'recovery',case when h then greatest(0,extract(epoch from m.host_next_attack-t)*1000) else greatest(0,extract(epoch from m.guest_next_attack-t)*1000) end,'weapon',case when h then hw else gw end,'otherWeapon',case when h then gw else hw end,'attackAge',case when h then extract(epoch from t-m.host_attack_at)*1000 else extract(epoch from t-m.guest_attack_at)*1000 end,'otherAttackAge',case when h then extract(epoch from t-m.guest_attack_at)*1000 else extract(epoch from t-m.host_attack_at)*1000 end,'attack',case when h then m.host_attack_at>t-((hw->>'duration')::integer)*interval '1 millisecond' else m.guest_attack_at>t-((gw->>'duration')::integer)*interval '1 millisecond' end,'otherAttack',case when h then m.guest_attack_at>t-((gw->>'duration')::integer)*interval '1 millisecond' else m.host_attack_at>t-((hw->>'duration')::integer)*interval '1 millisecond' end,'guard',case when h then m.host_guard_until>t else m.guest_guard_until>t end,'otherGuard',case when h then m.guest_guard_until>t else m.host_guard_until>t end,'countdown',greatest(0,ceil(extract(epoch from m.starts_at-t))),'finished',m.finished,'youRematch',case when h then m.host_rematch else m.guest_rematch end,'otherRematch',case when h then m.guest_rematch else m.host_rematch end,'seconds',greatest(0,least(180,ceil(extract(epoch from m.starts_at+interval '180 seconds'-t)))),'result',case when not m.finished then null when m.winner is null then 'draw' when m.winner=u then 'win' else 'loss' end)||jsonb_build_object('ghoulStrength',case when h then m.host_ghoul_power else m.guest_ghoul_power end,'otherGhoulStrength',case when h then m.guest_ghoul_power else m.host_ghoul_power end,'ghoulLifeSteal',.5*case when h then m.host_ghoul_power else m.guest_ghoul_power end,'otherGhoulLifeSteal',.5*case when h then m.guest_ghoul_power else m.host_ghoul_power end,'totalLifeSteal',case when h then m.host_blood_ls+.5*m.host_ghoul_power else m.guest_blood_ls+.5*m.guest_ghoul_power end,'totalStrength',case when h then m.host_bone_str+m.host_ghoul_power+m.host_tinker_power+m.host_rimespear_power+m.host_avalanche_power+m.host_abyssal_power+m.host_husk_power else m.guest_bone_str+m.guest_ghoul_power+m.guest_tinker_power+m.guest_rimespear_power+m.guest_avalanche_power+m.guest_abyssal_power+m.guest_husk_power end)||jsonb_build_object('rotHpBonus',round(6*case when h then m.host_rot_power else m.guest_rot_power end),'otherRotHpBonus',round(6*case when h then m.guest_rot_power else m.host_rot_power end),'rotPoisonBonus',case when h then m.host_rot_power else m.guest_rot_power end,'otherRotPoisonBonus',case when h then m.guest_rot_power else m.host_rot_power end,'totalPoisonDamageBonus',case when h then m.host_venom_bonus+m.host_rot_power+m.host_plague_power+m.host_miasma_power else m.guest_venom_bonus+m.guest_rot_power+m.guest_plague_power+m.guest_miasma_power end)||jsonb_build_object('plagueAttackSpeed',2*case when h then m.host_plague_power else m.guest_plague_power end,'otherPlagueAttackSpeed',2*case when h then m.guest_plague_power else m.host_plague_power end,'plaguePoisonBonus',case when h then m.host_plague_power else m.guest_plague_power end,'otherPlaguePoisonBonus',case when h then m.guest_plague_power else m.host_plague_power end)||jsonb_build_object('hexIntelligence',case when h then m.host_hex_power else m.guest_hex_power end,'otherHexIntelligence',case when h then m.guest_hex_power else m.host_hex_power end,'hexSkillDamageBonus',2*case when h then m.host_hex_power else m.guest_hex_power end,'otherHexSkillDamageBonus',2*case when h then m.guest_hex_power else m.host_hex_power end,'totalIntelligence',case when h then m.host_skull_int+m.host_hex_power+m.host_caller_power else m.guest_skull_int+m.guest_hex_power+m.guest_caller_power end,'totalSkillDamageMultiplier',soul_harvest_private.duel_int_soul_multiplier(case when h then m.host_skull_int+m.host_hex_power+m.host_caller_power else m.guest_skull_int+m.guest_hex_power+m.guest_caller_power end,case when h then 2*m.host_hex_power+3*m.host_echo_scribe_power+3*m.host_legendary_ash_power+3*m.host_legendary_blood_power else 2*m.guest_hex_power+3*m.guest_echo_scribe_power+3*m.guest_legendary_ash_power+3*m.guest_legendary_blood_power end))||jsonb_build_object('miasmaLuck',case when h then m.host_miasma_power else m.guest_miasma_power end,'otherMiasmaLuck',case when h then m.guest_miasma_power else m.host_miasma_power end,'miasmaPoisonBonus',case when h then m.host_miasma_power else m.guest_miasma_power end,'otherMiasmaPoisonBonus',case when h then m.guest_miasma_power else m.host_miasma_power end,'totalLuck',case when h then m.host_ghost_luk+m.host_wisp_power+m.host_miasma_power+m.host_spark_power+m.host_rimeshroud_power+m.host_seraph_power else m.guest_ghost_luk+m.guest_wisp_power+m.guest_miasma_power+m.guest_spark_power+m.guest_rimeshroud_power+m.guest_seraph_power end)||jsonb_build_object('brassDefense',2*case when h then m.host_brass_power else m.guest_brass_power end,'otherBrassDefense',2*case when h then m.guest_brass_power else m.host_brass_power end,'brassDamageBonus',case when h then m.host_brass_power else m.guest_brass_power end,'otherBrassDamageBonus',case when h then m.guest_brass_power else m.host_brass_power end,'totalDefense',case when h then m.host_ice_def+m.host_bramble_power+2*m.host_brass_power+m.host_rimespear_power+m.host_frostwing_power+m.host_rimeshroud_power+m.host_glacier_power+m.host_aegis_power+2*m.host_statue_power+2*m.host_echo_retainer_power+m.host_legendary_ash_power+m.host_legendary_blood_power else m.guest_ice_def+m.guest_bramble_power+2*m.guest_brass_power+m.guest_rimespear_power+m.guest_frostwing_power+m.guest_rimeshroud_power+m.guest_glacier_power+m.guest_aegis_power+2*m.guest_statue_power+2*m.guest_echo_retainer_power+m.guest_legendary_ash_power+m.guest_legendary_blood_power end,'totalWeaponDamageBonus',case when h then m.host_gear_damage_pct+m.host_brass_power+m.host_tinker_power+m.host_gyro_power+2*m.host_echo_retainer_power else m.guest_gear_damage_pct+m.guest_brass_power+m.guest_tinker_power+m.guest_gyro_power+2*m.guest_echo_retainer_power end)||jsonb_build_object('teslaCritBonus',case when h then m.host_tesla_power else m.guest_tesla_power end,'otherTeslaCritBonus',case when h then m.guest_tesla_power else m.host_tesla_power end,'teslaMpBonus',5*case when h then m.host_tesla_power else m.guest_tesla_power end,'otherTeslaMpBonus',5*case when h then m.guest_tesla_power else m.host_tesla_power end)||jsonb_build_object('sparkLuck',case when h then m.host_spark_power else m.guest_spark_power end,'otherSparkLuck',case when h then m.guest_spark_power else m.host_spark_power end,'sparkCritBonus',case when h then m.host_spark_power else m.guest_spark_power end,'otherSparkCritBonus',case when h then m.guest_spark_power else m.host_spark_power end)||jsonb_build_object('tinkerStrength',case when h then m.host_tinker_power else m.guest_tinker_power end,'otherTinkerStrength',case when h then m.guest_tinker_power else m.host_tinker_power end,'tinkerDamageBonus',case when h then m.host_tinker_power else m.guest_tinker_power end,'otherTinkerDamageBonus',case when h then m.guest_tinker_power else m.host_tinker_power end)||jsonb_build_object('gyroAttackSpeed',2*case when h then m.host_gyro_power else m.guest_gyro_power end,'otherGyroAttackSpeed',2*case when h then m.guest_gyro_power else m.host_gyro_power end,'gyroDamageBonus',case when h then m.host_gyro_power else m.guest_gyro_power end,'otherGyroDamageBonus',case when h then m.guest_gyro_power else m.host_gyro_power end)||jsonb_build_object('rimespearStrength',case when h then m.host_rimespear_power else m.guest_rimespear_power end,'otherRimespearStrength',case when h then m.guest_rimespear_power else m.host_rimespear_power end,'rimespearDefense',case when h then m.host_rimespear_power else m.guest_rimespear_power end,'otherRimespearDefense',case when h then m.guest_rimespear_power else m.host_rimespear_power end)||jsonb_build_object('frostwingAttackSpeed',2*case when h then m.host_frostwing_power else m.guest_frostwing_power end,'otherFrostwingAttackSpeed',2*case when h then m.guest_frostwing_power else m.host_frostwing_power end,'frostwingDefense',case when h then m.host_frostwing_power else m.guest_frostwing_power end,'otherFrostwingDefense',case when h then m.guest_frostwing_power else m.host_frostwing_power end)||jsonb_build_object('rimeshroudLuck',case when h then m.host_rimeshroud_power else m.guest_rimeshroud_power end,'otherRimeshroudLuck',case when h then m.guest_rimeshroud_power else m.host_rimeshroud_power end,'rimeshroudDefense',case when h then m.host_rimeshroud_power else m.guest_rimeshroud_power end,'otherRimeshroudDefense',case when h then m.guest_rimeshroud_power else m.host_rimeshroud_power end)||jsonb_build_object('glacierVitality',case when h then m.host_glacier_power else m.guest_glacier_power end,'otherGlacierVitality',case when h then m.guest_glacier_power else m.host_glacier_power end,'glacierDefense',case when h then m.host_glacier_power else m.guest_glacier_power end,'otherGlacierDefense',case when h then m.guest_glacier_power else m.host_glacier_power end,'totalVitality',case when h then m.host_drain_vit+m.host_glacier_power+m.host_statue_power else m.guest_drain_vit+m.guest_glacier_power+m.guest_statue_power end)||jsonb_build_object('avalancheStrength',case when h then m.host_avalanche_power else m.guest_avalanche_power end,'otherAvalancheStrength',case when h then m.guest_avalanche_power else m.host_avalanche_power end,'avalancheHpBonus',round(6*case when h then m.host_avalanche_power else m.guest_avalanche_power end),'otherAvalancheHpBonus',round(6*case when h then m.guest_avalanche_power else m.host_avalanche_power end))||jsonb_build_object('aegisDefense',case when h then m.host_aegis_power else m.guest_aegis_power end,'otherAegisDefense',case when h then m.guest_aegis_power else m.host_aegis_power end,'aegisHolyBonus',2*case when h then m.host_aegis_power else m.guest_aegis_power end,'otherAegisHolyBonus',2*case when h then m.guest_aegis_power else m.host_aegis_power end,'totalHolyDamageBonus',case when h then m.host_holy_bonus+2*m.host_aegis_power+2*m.host_seraph_power else m.guest_holy_bonus+2*m.guest_aegis_power+2*m.guest_seraph_power end)||jsonb_build_object('seraphLuck',case when h then m.host_seraph_power else m.guest_seraph_power end,'otherSeraphLuck',case when h then m.guest_seraph_power else m.host_seraph_power end,'seraphHolyBonus',2*case when h then m.host_seraph_power else m.guest_seraph_power end,'otherSeraphHolyBonus',2*case when h then m.guest_seraph_power else m.host_seraph_power end)||jsonb_build_object('statueDefense',2*case when h then m.host_statue_power else m.guest_statue_power end,'otherStatueDefense',2*case when h then m.guest_statue_power else m.host_statue_power end,'statueVitality',case when h then m.host_statue_power else m.guest_statue_power end,'otherStatueVitality',case when h then m.guest_statue_power else m.host_statue_power end)||jsonb_build_object('voidphaseCritDamage',2*case when h then m.host_voidphase_power else m.guest_voidphase_power end,'otherVoidphaseCritDamage',2*case when h then m.guest_voidphase_power else m.host_voidphase_power end,'voidphaseDashRecovery',2*case when h then m.host_voidphase_power else m.guest_voidphase_power end,'otherVoidphaseDashRecovery',2*case when h then m.guest_voidphase_power else m.host_voidphase_power end,'totalCritDamageBonus',case when h then m.host_void_crit_damage+2*m.host_voidphase_power+2*m.host_abyssal_power+m.host_voidbat_power+2*m.host_caller_power+m.host_husk_power+2*m.host_echo_scribe_power else m.guest_void_crit_damage+2*m.guest_voidphase_power+2*m.guest_abyssal_power+m.guest_voidbat_power+2*m.guest_caller_power+m.guest_husk_power+2*m.guest_echo_scribe_power end)||jsonb_build_object('abyssalStrength',case when h then m.host_abyssal_power else m.guest_abyssal_power end,'otherAbyssalStrength',case when h then m.guest_abyssal_power else m.host_abyssal_power end,'abyssalCritDamage',2*case when h then m.host_abyssal_power else m.guest_abyssal_power end,'otherAbyssalCritDamage',2*case when h then m.guest_abyssal_power else m.host_abyssal_power end)||jsonb_build_object('voidbatAttackSpeed',2*case when h then m.host_voidbat_power else m.guest_voidbat_power end,'otherVoidbatAttackSpeed',2*case when h then m.guest_voidbat_power else m.host_voidbat_power end,'voidbatCritDamage',case when h then m.host_voidbat_power else m.guest_voidbat_power end,'otherVoidbatCritDamage',case when h then m.guest_voidbat_power else m.host_voidbat_power end)||jsonb_build_object('callerIntelligence',case when h then m.host_caller_power else m.guest_caller_power end,'otherCallerIntelligence',case when h then m.guest_caller_power else m.host_caller_power end,'callerCritDamage',2*case when h then m.host_caller_power else m.guest_caller_power end,'otherCallerCritDamage',2*case when h then m.guest_caller_power else m.host_caller_power end)||jsonb_build_object('huskStrength',case when h then m.host_husk_power else m.guest_husk_power end,'otherHuskStrength',case when h then m.guest_husk_power else m.host_husk_power end,'huskCritDamage',case when h then m.host_husk_power else m.guest_husk_power end,'otherHuskCritDamage',case when h then m.guest_husk_power else m.host_husk_power end)||jsonb_build_object('echoRetainerDefense',2*case when h then m.host_echo_retainer_power else m.guest_echo_retainer_power end,'otherEchoRetainerDefense',2*case when h then m.guest_echo_retainer_power else m.host_echo_retainer_power end,'echoRetainerWeaponDamage',2*case when h then m.host_echo_retainer_power else m.guest_echo_retainer_power end,'otherEchoRetainerWeaponDamage',2*case when h then m.guest_echo_retainer_power else m.host_echo_retainer_power end)||jsonb_build_object('echoMemoryMpBonus',6*case when h then m.host_echo_memory_power else m.guest_echo_memory_power end,'otherEchoMemoryMpBonus',6*case when h then m.guest_echo_memory_power else m.host_echo_memory_power end,'echoMemoryCritBonus',case when h then m.host_echo_memory_power else m.guest_echo_memory_power end,'otherEchoMemoryCritBonus',case when h then m.guest_echo_memory_power else m.host_echo_memory_power end)||jsonb_build_object('echoScribeSpellBonus',3*case when h then m.host_echo_scribe_power else m.guest_echo_scribe_power end,'otherEchoScribeSpellBonus',3*case when h then m.guest_echo_scribe_power else m.host_echo_scribe_power end,'echoScribeCritDamage',2*case when h then m.host_echo_scribe_power else m.guest_echo_scribe_power end,'otherEchoScribeCritDamage',2*case when h then m.guest_echo_scribe_power else m.host_echo_scribe_power end,'totalSpellDamageBonus',case when h then 2*m.host_hex_power+3*m.host_echo_scribe_power+3*m.host_legendary_ash_power+3*m.host_legendary_blood_power else 2*m.guest_hex_power+3*m.guest_echo_scribe_power+3*m.guest_legendary_ash_power+3*m.guest_legendary_blood_power end)||jsonb_build_object('legendaryAshSpellBonus',3*case when h then m.host_legendary_ash_power else m.guest_legendary_ash_power end,'otherLegendaryAshSpellBonus',3*case when h then m.guest_legendary_ash_power else m.host_legendary_ash_power end,'legendaryAshDefense',case when h then m.host_legendary_ash_power else m.guest_legendary_ash_power end,'otherLegendaryAshDefense',case when h then m.guest_legendary_ash_power else m.host_legendary_ash_power end)||jsonb_build_object('legendaryBloodSpellBonus',3*case when h then m.host_legendary_blood_power else m.guest_legendary_blood_power end,'otherLegendaryBloodSpellBonus',3*case when h then m.guest_legendary_blood_power else m.host_legendary_blood_power end,'legendaryBloodDefense',case when h then m.host_legendary_blood_power else m.guest_legendary_blood_power end,'otherLegendaryBloodDefense',case when h then m.guest_legendary_blood_power else m.host_legendary_blood_power end);
end$function$;
