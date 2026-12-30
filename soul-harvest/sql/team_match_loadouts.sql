-- Depends on team_match_combat.sql. Normalize known existing duel weapon profiles.
-- Saved inventory consistency is NOT proof of earned equipment; friendly prototype only.
-- Ranged profiles currently use the existing geometric resolver, not simulated projectiles.
create function soul_harvest_private.soul_harvest_team_weapon_profile(p_id text)
returns jsonb language sql immutable security invoker set search_path='' as $$
 select jsonb_build_object('type',v.kind,'damage',v.damage,'reach',v.reach,'cooldown',v.cd,'duration',v.duration)
 from (values
 ('rusty_sword','sword',12,85,650,250),
 ('knight_sword','sword',12,85,650,250),
 ('crimson_blade','sword',12,85,650,250),
 ('abyss_blade','sword',12,85,650,250),
 ('mirror_blade','sword',12,85,650,250),
 ('iron_greatsword','greatsword',20,105,1000,510),
 ('reaper_scythe','scythe',17,115,850,440),
 ('moonsilver_scythe','scythe',17,115,850,440),
 ('tinker_daggers','daggers',7,58,350,220),
 ('twin_daggers','daggers',7,58,350,220),
 ('hunter_spear','spear',12,135,690,320),
 ('sanguine_cleaver','axe',18,85,900,460),
 ('woodcutter_axe','axe',18,85,900,460),
 ('brawler_gauntlets','gauntlets',6,45,280,180),
 ('thorn_whip','whip',10,145,680,380),
 ('hunter_bow','bow',11,300,950,500),
 ('iron_crossbow','crossbow',17,330,1400,650),
 ('pocket_glock','glock',6,225,500,240),
 ('old_revolver','revolver',12,280,950,380),
 ('rattler_mg','machinegun',3,200,250,150),
 ('warden_rifle','rifle',7,320,600,280),
 ('hellmouth_bazooka','bazooka',22,310,1800,800),
 ('gnarled_staff','staff',14,260,1100,540),
 ('ember_wand','wand',7,220,600,300)
 ) v(id,kind,damage,reach,cd,duration) where v.id=p_id;
$$;
create function soul_harvest_private.soul_harvest_team_saved_weapon(p_save jsonb)
returns text language sql immutable security invoker set search_path='' as $$
 select coalesce((select item->>'base'
 from jsonb_array_elements(case when jsonb_typeof(p_save->'inv')='array' then p_save->'inv' else '[]'::jsonb end) item
 where item->>'uid'=p_save->'eq'->>'weapon' and item->>'slot'='weapon'
 and soul_harvest_private.soul_harvest_team_weapon_profile(item->>'base') is not null
 order by item->>'base' limit 1),'rusty_sword');
$$;
alter table soul_harvest_private.soul_harvest_team_fighters
 drop constraint soul_harvest_team_fighters_weapon_id_check,
 add constraint soul_harvest_team_fighters_weapon_known check(soul_harvest_private.soul_harvest_team_weapon_profile(weapon_id) is not null);
alter table soul_harvest_private.soul_harvest_team_fighters
 drop constraint soul_harvest_team_fighters_skill_ids_check,
 add constraint soul_harvest_team_fighters_skill_slots check(cardinality(skill_ids)=2);
-- Snapshot loadout on match creation. Client cannot submit a weapon or damage value.
create function soul_harvest_private.soul_harvest_team_snapshot_loadout()
returns trigger language plpgsql security invoker set search_path='' as $$
declare u uuid;c jsonb; slots jsonb; sid text; chosen text[]:=array[]::text[];
begin
 select user_id into u from soul_harvest_private.soul_harvest_team_seats where id=new.seat_id;
 if u is null then new.weapon_id:='rusty_sword';new.skill_ids:=array['bat','blood'];return new;end if;
 select character into c from public.soul_harvest_character_saves where user_id=u;
 new.weapon_id:=soul_harvest_private.soul_harvest_team_saved_weapon(c);
 slots:=soul_harvest_private.duel_soul_loadout(u);
 for i in 0..1 loop
  sid:=slots->>i;
  -- Only strike mechanics implemented so far; do not substitute a different soul.
  if soul_harvest_private.duel_soul_profile(sid)->>'effect' is distinct from 'strike' then sid:=null;end if;
  chosen:=array_append(chosen,sid);
 end loop;
 new.skill_ids:=chosen;
 return new;
end $$;
create trigger soul_harvest_team_snapshot_loadout before insert on soul_harvest_private.soul_harvest_team_fighters
for each row execute function soul_harvest_private.soul_harvest_team_snapshot_loadout();
create or replace function soul_harvest_private.soul_harvest_team_attack(p_match uuid,p_seat uuid,p_held text[],p_old text[],p_at timestamptz)
returns void language plpgsql security invoker set search_path='' as $$
declare f soul_harvest_private.soul_harvest_team_fighters%rowtype; m soul_harvest_private.soul_harvest_team_matches%rowtype; kind text; soul text; profile jsonb; dmg integer; reach numeric; mana integer:=0; cd integer; aim text; target uuid; dir integer;
begin
 select * into m from soul_harvest_private.soul_harvest_team_matches where id=p_match;
 if m.id is null or p_at<m.starts_at or p_at>=m.ends_at or not exists(select 1 from soul_harvest_private.soul_harvest_team_rooms where id=m.room_id and phase='active') then return;end if;
 select * into f from soul_harvest_private.soul_harvest_team_fighters where match_id=p_match and seat_id=p_seat;
 if f.seat_id is null or f.hp<=0 then return;end if;
 if 'skill1'=any(p_held) and not ('skill1'=any(p_old)) then soul:=f.skill_ids[1];
 elsif 'skill2'=any(p_held) and not ('skill2'=any(p_old)) then soul:=f.skill_ids[2];end if;
 if soul is not null then
  kind:='skill';profile:=soul_harvest_private.duel_soul_profile(soul);
  if profile is null or profile->>'effect'<>'strike' then return;end if;
  mana:=(profile->>'mp')::integer;dmg:=(profile->>'damage')::integer;reach:=(profile->>'reach')::numeric;cd:=(profile->>'cd')::integer;
  if f.mp<mana or coalesce((f.skill_ready_at->>soul)::timestamptz,'-infinity')>p_at then return;end if;
 elsif 'attack'=any(p_held) then
  kind:='weapon';profile:=soul_harvest_private.soul_harvest_team_weapon_profile(f.weapon_id);
  if profile is null then return;end if;
  dmg:=(profile->>'damage')::integer;reach:=(profile->>'reach')::numeric;cd:=(profile->>'cooldown')::integer;
  if coalesce(f.weapon_ready_at,'-infinity')>p_at then return;end if;
 else return;end if;
 -- Facing follows current input, not stale movement direction.
 dir:=case when 'left'=any(p_held) and not ('right'=any(p_held)) then -1 when 'right'=any(p_held) and not ('left'=any(p_held)) then 1 else f.facing end;
 aim:=case when 'up'=any(p_held) and not ('down'=any(p_held)) then 'up' when 'down'=any(p_held) and not ('up'=any(p_held)) and f.y>0 then 'down' else 'forward' end;
 -- Basic geometric strike, not full weapon animation/projectile collision.
 select b.seat_id into target from soul_harvest_private.soul_harvest_team_fighters b
 where b.match_id=p_match and b.team<>f.team and b.hp>0
 and ((aim='forward' and (b.x-f.x)*dir>=0 and abs(b.x-f.x)<=reach and abs(b.y-f.y)<=32)
 or (aim='up' and b.y>f.y and b.y-f.y<=reach and abs(b.x-f.x)<=32)
 or (aim='down' and b.y<f.y and f.y-b.y<=reach and abs(b.x-f.x)<=32))
 order by abs(b.x-f.x)+abs(b.y-f.y),b.team_slot limit 1;
 update soul_harvest_private.soul_harvest_team_fighters set
  facing=dir,mp=mp-mana,
  weapon_ready_at=case when kind='weapon' then p_at+cd*interval '1 millisecond' else weapon_ready_at end,
  skill_ready_at=case when kind='skill' then jsonb_set(skill_ready_at,array[soul],to_jsonb(p_at+cd*interval '1 millisecond')) else skill_ready_at end,
  last_attack=jsonb_build_object('kind',kind,'weapon',f.weapon_id,'soul',soul,'aim',aim,'at',p_at,'target',target)
 where match_id=p_match and seat_id=p_seat;
 if target is not null then
  update soul_harvest_private.soul_harvest_team_fighters set hp=greatest(0,hp-dmg),
   held=case when hp<=dmg then array[]::text[] else held end
  where match_id=p_match and seat_id=target and team<>f.team and hp>0;
 end if;
end $$;

revoke all on function soul_harvest_private.soul_harvest_team_weapon_profile(text),soul_harvest_private.soul_harvest_team_saved_weapon(jsonb),soul_harvest_private.soul_harvest_team_snapshot_loadout() from public,anon,authenticated;
