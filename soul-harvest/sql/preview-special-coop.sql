-- Isolated daily lair / weekly curse endpoint for the preview client. Existing combat_sync and
-- public production routes are unchanged. Apply only after review.
CREATE OR REPLACE FUNCTION soul_harvest_private.special_sync(map_in text, seeds_in jsonb DEFAULT '[]'::jsonb, hits_in jsonb DEFAULT '[]'::jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare u uuid:=auth.uid(); p uuid; leader uuid; n integer; s jsonb; k text; h integer; d integer; e uuid; affected integer; gen integer; current_floor integer; target_floor integer; slot_no integer; slot_count integer; advance_allowed boolean; day_no integer; period_no integer; is_lair boolean; final_stage integer; prefix text; allowed_lair text;
begin
 if u is null or coalesce((auth.jwt()->>'is_anonymous')::boolean,false) then raise exception 'Sign in required';end if;
 if map_in is null or map_in !~ '^(boss_lair|lair_chamber_(morph|beast|speed|summon|magic|ranged|physical)|curse_(blood|hollow|citadel|night|abyss))$' then return null;end if;
 is_lair:=map_in='boss_lair' or map_in like 'lair_chamber_%';
 day_no:=case when is_lair then (now() at time zone 'America/Toronto')::date-date '1970-01-01' else floor(extract(epoch from now())/86400)::integer end;
 allowed_lair:='lair_chamber_'||(array['morph','beast','speed','summon','magic','ranged','physical'])[1+(day_no+3)%7];
 if is_lair and map_in<>'boss_lair' and map_in<>allowed_lair then return null;end if;
 period_no:=case when is_lair then day_no else (day_no+3)/7 end;
 final_stage:=case when map_in='boss_lair' then 0 when is_lair then 4 else 5 end;
 prefix:='^boss_special_p'||period_no||'_s';
 if jsonb_typeof(seeds_in) is distinct from 'array' or jsonb_typeof(hits_in) is distinct from 'array' or jsonb_array_length(seeds_in)>100 or jsonb_array_length(hits_in)>100 then raise exception 'Invalid combat batch';end if;
 select party_id into p from soul_harvest_private.members where user_id=u and pose->>'map'=map_in and pose_at>now()-interval '5 seconds';
 if p is null then return null;end if;
 perform 1 from soul_harvest_private.parties where id=p for update;
 if not exists(select 1 from soul_harvest_private.members where user_id=u and party_id=p and pose->>'map'=map_in and pose_at>now()-interval '5 seconds') then return null;end if;
 if is_lair and not exists(select 1 from public.soul_harvest_character_saves c where c.user_id=u and c.character->'flags'->>'lair_gate_clear'='true') then return null;end if;
 select coalesce(max(substring(enemy_key from '_s([1-5])_')::integer),0) into current_floor from soul_harvest_private.combat_encounters where party_id=p and map_id=map_in and enemy_key ~ (prefix||'[1-5]_[0-6]$');
 slot_count:=case when current_floor=final_stage then 1 when is_lair then (array[4,6,7])[current_floor] else 3+current_floor end;
 advance_allowed:=current_floor=0 or (select count(*)=slot_count and bool_and(hp=0) and max(defeated_at)<=now()-interval '1.5 seconds' from soul_harvest_private.combat_encounters where party_id=p and map_id=map_in and enemy_key ~ (prefix||current_floor||'_[0-6]$'));
 select count(*) into n from soul_harvest_private.members m where m.party_id=p and m.pose->>'map'=map_in and m.pose_at>now()-interval '5 seconds' and coalesce(m.pose->>'dead','false')='false' and (not is_lair or exists(select 1 from public.soul_harvest_character_saves cs where cs.user_id=m.user_id and cs.character->'flags'->>'lair_gate_clear'='true'));
 n:=least(4,greatest(1,n));
 select m.user_id into leader from soul_harvest_private.members m join soul_harvest_private.parties a on a.id=m.party_id where m.party_id=p and m.pose->>'map'=map_in and m.pose_at>now()-interval '5 seconds' and coalesce(m.pose->>'dead','false')='false' and (not is_lair or exists(select 1 from public.soul_harvest_character_saves cs where cs.user_id=m.user_id and cs.character->'flags'->>'lair_gate_clear'='true')) order by (m.user_id=a.host_id) desc,m.joined_at,m.user_id limit 1;
 delete from soul_harvest_private.combat_attack_events where party_id=p and created_at<now()-interval '15 seconds';
 if leader=u then
  for s in select value from jsonb_array_elements(seeds_in) loop
   if s->>'key'='attack_event' then
    if jsonb_typeof(s->'event')='object' and octet_length((s->'event')::text)<2048 and (s->'event'->>'kind') in ('shot','hazard','melee','wave') and (s->'event'->>'id') ~ '^[0-9a-f-]{36}$' then
      insert into soul_harvest_private.combat_attack_events(party_id,map_id,event_id,payload) values(p,map_in,(s->'event'->>'id')::uuid,s->'event') on conflict do nothing;
    end if;
    continue;
   end if;
   k:=s->>'key';if k is null or k !~ (prefix||'[1-5]_[0-6]$') or final_stage=0 then continue;end if;
   target_floor:=substring(k from '_s([1-5])_')::integer;
   slot_no:=substring(k from '_([0-6])$')::integer;
   if target_floor>final_stage or slot_no>=(case when target_floor=final_stage then 1 when is_lair then (array[4,6,7])[target_floor] else 3+target_floor end) then continue;end if;
   if target_floor<>current_floor then
    if target_floor<>current_floor+1 or not coalesce(advance_allowed,false) then continue;end if;
    current_floor:=target_floor;advance_allowed:=false;
   end if;
   if jsonb_typeof(s->'hp') is distinct from 'number' or jsonb_typeof(s->'x') is distinct from 'number' or jsonb_typeof(s->'y') is distinct from 'number' then continue;end if;
   h:=least(2000000,greatest(1,(s->>'hp')::integer));
   h:=round(h*(1+.75*(n-1)));
   insert into soul_harvest_private.combat_encounters(party_id,map_id,enemy_key,hp,max_hp,party_size,x,y,pose,base_xp,loot_meta,base_hp,home_x,home_y,respawn_ms)
   values(p,map_in,k,h,h,n,greatest(-1000,least(100000,(s->>'x')::real)),greatest(-1000,least(100000,(s->>'y')::real)),case when jsonb_typeof(s->'pose')='object' and octet_length((s->'pose')::text)<2048 then s->'pose' else '{}'::jsonb end,least(10000,greatest(1,coalesce((s->>'xp')::integer,1))),case when jsonb_typeof(s->'loot')='object' and octet_length((s->'loot')::text)<1024 then s->'loot' else '{}'::jsonb end,greatest(1,round(h/(1+.75*(n-1)))),greatest(-1000,least(100000,coalesce((s->>'homeX')::real,(s->>'x')::real))),greatest(-1000,least(100000,coalesce((s->>'homeY')::real,(s->>'y')::real))),least(120000,greatest(5000,coalesce((s->>'respawn')::integer,14000))))
   on conflict(party_id,map_id,enemy_key) do update set x=excluded.x,y=excluded.y,pose=excluded.pose,loot_meta=case when combat_encounters.loot_meta='{}'::jsonb then excluded.loot_meta else combat_encounters.loot_meta end where combat_encounters.hp>0 and combat_encounters.generation=coalesce((s->>'generation')::integer,0);
  end loop;
 end if;
 for s in select value from jsonb_array_elements(hits_in) loop
  k:=s->>'key'; e:=(s->>'id')::uuid;d:=least(10000,greatest(0,(s->>'damage')::integer));gen:=coalesce((s->>'generation')::integer,0);
  if k is null or k !~ (prefix||current_floor||'_[0-6]$') or d=0 or e is null or not exists(select 1 from soul_harvest_private.combat_encounters where party_id=p and map_id=map_in and enemy_key=k and generation=gen and hp>0) then continue;end if;
  insert into soul_harvest_private.combat_hits values(p,u,e) on conflict do nothing;
  get diagnostics affected=row_count;
  if affected=1 then
 update soul_harvest_private.combat_encounters set hp=greatest(0,hp-d),defeated_at=case when hp<=d then now() else defeated_at end where party_id=p and map_id=map_in and enemy_key=k and generation=gen and hp>0;
 insert into soul_harvest_private.combat_xp(party_id,map_id,enemy_key,user_id,xp,generation,loot_meta)
 select p,map_in,k,m.user_id,round(c.base_xp*(1+.25*(n-1))),c.generation,c.loot_meta from soul_harvest_private.combat_encounters c join soul_harvest_private.members m on m.party_id=c.party_id
 where c.party_id=p and c.map_id=map_in and c.enemy_key=k and c.generation=gen and c.hp=0 and c.base_xp>0 and m.pose->>'map'=map_in and m.pose_at>now()-interval '5 seconds' and coalesce(m.pose->>'dead','false')='false'
 and (not is_lair or exists(select 1 from public.soul_harvest_character_saves cs where cs.user_id=m.user_id and cs.character->'flags'->>'lair_gate_clear'='true'))
 on conflict do nothing;
 end if;
 end loop;
 -- Preserve current stage and personal receipts, remove earlier stage/period actors.
 if current_floor>0 and (select count(*)=case when current_floor=final_stage then 1 when is_lair then (array[4,6,7])[current_floor] else 3+current_floor end from soul_harvest_private.combat_encounters where party_id=p and map_id=map_in and enemy_key ~ (prefix||current_floor||'_[0-6]$')) then
 delete from soul_harvest_private.combat_encounters where party_id=p and map_id=map_in and enemy_key ~ '^boss_special_p[0-9]+_s[1-5]_[0-6]$' and enemy_key !~ (prefix||current_floor||'_[0-6]$');
 end if;
 return jsonb_build_object('party',p,'period',period_no,'day',day_no,'leader',leader=u,'size',n,'xpClaims',coalesce((select jsonb_agg(jsonb_build_object('id',id,'xp',xp,'map',map_id,'enemy',enemy_key,'loot',loot_meta,'generation',generation)) from soul_harvest_private.combat_xp where party_id=p and user_id=u and not acknowledged),'[]'::jsonb),'attacks',coalesce((select jsonb_agg(payload||jsonb_build_object('age',extract(epoch from (clock_timestamp()-created_at))*1000) order by created_at) from (select payload,created_at from soul_harvest_private.combat_attack_events where party_id=p and map_id=map_in and created_at>now()-interval '5 seconds' order by created_at desc limit 200) recent),'[]'::jsonb),'enemies',coalesce((select jsonb_agg(jsonb_build_object('key',enemy_key,'hp',hp,'maxHp',max_hp,'size',party_size,'x',x,'y',y,'pose',pose,'generation',generation)) from soul_harvest_private.combat_encounters where party_id=p and map_id=map_in and enemy_key ~ (prefix||current_floor||'_[0-6]$')),'[]'::jsonb));
end $function$;
REVOKE ALL ON FUNCTION soul_harvest_private.special_sync(text,jsonb,jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION soul_harvest_private.special_sync(text,jsonb,jsonb) TO authenticated;
CREATE OR REPLACE FUNCTION public.soul_harvest_special_sync(map_in text,seeds_in jsonb DEFAULT '[]'::jsonb,hits_in jsonb DEFAULT '[]'::jsonb)
RETURNS jsonb LANGUAGE sql SECURITY INVOKER SET search_path TO '' AS $function$ SELECT soul_harvest_private.special_sync(map_in,seeds_in,hits_in) $function$;
REVOKE ALL ON FUNCTION public.soul_harvest_special_sync(text,jsonb,jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.soul_harvest_special_sync(text,jsonb,jsonb) TO authenticated;
