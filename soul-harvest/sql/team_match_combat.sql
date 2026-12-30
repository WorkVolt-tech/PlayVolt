-- Depends on team_match_movement.sql. Private normalized combat prototype.
-- Same fixed test kit for every seat, independent of account/guest status.
-- Do not treat this as equipped-loadout parity or ranked combat.
alter table soul_harvest_private.soul_harvest_team_fighters
 add column weapon_id text not null default 'rusty_sword' check(weapon_id='rusty_sword'),
 add column skill_ids text[] not null default array['bat','blood'] check(skill_ids=array['bat','blood']),
 add column weapon_ready_at timestamptz,
 add column skill_ready_at jsonb not null default '{}'::jsonb,
 add column last_attack jsonb;
-- Trusted server-only helper. No client damage, reach, cooldown or target.
create function soul_harvest_private.soul_harvest_team_attack(p_match uuid,p_seat uuid,p_held text[],p_old text[],p_at timestamptz)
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
  kind:='weapon';dmg:=12;reach:=85;cd:=650;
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
  last_attack=jsonb_build_object('kind',kind,'soul',soul,'aim',aim,'at',p_at,'target',target)
 where match_id=p_match and seat_id=p_seat;
 if target is not null then
  update soul_harvest_private.soul_harvest_team_fighters set hp=greatest(0,hp-dmg),
   held=case when hp<=dmg then array[]::text[] else held end
  where match_id=p_match and seat_id=target and team<>f.team and hp>0;
 end if;
end $$;
revoke all on function soul_harvest_private.soul_harvest_team_attack(uuid,uuid,text[],text[],timestamptz) from public,anon,authenticated;
create or replace function soul_harvest_private.soul_harvest_team_match_input(p_match uuid,p_seq bigint,p_held text[],p_token text)
returns boolean language plpgsql security invoker set search_path='' as $$
declare sid uuid; t timestamptz; m soul_harvest_private.soul_harvest_team_matches%rowtype; n integer; old_held text[];
begin
 if p_seq is null or p_seq<0 or p_seq>9007199254740991 or p_held is null or coalesce(array_ndims(p_held),1)<>1 or cardinality(p_held)>12 then raise exception 'Invalid input';end if;
 if exists(select 1 from unnest(p_held) a where a is null or a not in ('left','right','up','down','jump','attack','dash','skill1','skill2','hpPotion','mpPotion','reload')) or cardinality(p_held)<>(select count(distinct a) from unnest(p_held) a) then raise exception 'Invalid input';end if;
 perform pg_catalog.pg_advisory_xact_lock(812423622);
 sid:=soul_harvest_private.soul_harvest_team_match_seat(p_token);
 select * into m from soul_harvest_private.soul_harvest_team_matches where id=p_match;
 if m.id is null or not exists(select 1 from soul_harvest_private.soul_harvest_team_fighters where match_id=p_match and seat_id=sid) then raise exception 'Match membership required'; end if;
 t:=clock_timestamp();
 if t<m.starts_at or t>=m.ends_at or not exists(select 1 from soul_harvest_private.soul_harvest_team_rooms where id=m.room_id and phase in ('locked','active')) then return false;end if;
 -- Advance everyone using the prior inputs before replacing this caller's intent.
 perform soul_harvest_private.soul_harvest_team_advance(p_match,t);
 select held into old_held from soul_harvest_private.soul_harvest_team_fighters where match_id=p_match and seat_id=sid;
 update soul_harvest_private.soul_harvest_team_fighters set held=p_held,input_seq=p_seq,input_at=t,
 vy=case when 'jump'=any(p_held) and not ('jump'=any(old_held)) and y=0 and vy=0 and not ('down'=any(p_held)) then 360 else vy end,
 aim_up='up'=any(p_held),
 crouched=('down'=any(p_held) and y=0 and vy=0)
 where match_id=p_match and seat_id=sid and hp>0 and input_seq<p_seq;
 get diagnostics n=row_count;
 if n=1 then
  update soul_harvest_private.soul_harvest_team_seats set seen_at=t where id=sid;
  update soul_harvest_private.soul_harvest_team_rooms set phase='active' where id=m.room_id and phase='locked';
  perform soul_harvest_private.soul_harvest_team_attack(p_match,sid,p_held,old_held,t);
 end if;
 return n=1;
end $$;
