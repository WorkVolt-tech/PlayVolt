-- REVIEW ONLY. Not an applied migration. Derived from the live sync_pose definition.
-- Preserve existing auth/membership and 12 KiB request limit; no data updates or privilege changes.
CREATE OR REPLACE FUNCTION soul_harvest_private.sync_pose(pose_in jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare u uuid:=auth.uid(); pid uuid; m text; clean jsonb;
begin
 if u is null or coalesce(auth.jwt()->>'is_anonymous','false')='true' then raise exception 'PlayVolt account required'; end if;
 select party_id into pid from soul_harvest_private.members where user_id=u;
 if pid is null then return jsonb_build_object('party',null,'peers','[]'::jsonb); end if;
 if pose_in is null then
   update soul_harvest_private.members set seen_at=now(),pose=null,pose_at=null where user_id=u and party_id=pid;
   return jsonb_build_object('party',pid,'peers','[]'::jsonb);
 end if;
 m:=pose_in->>'map';
 if jsonb_typeof(pose_in)<>'object' or octet_length(pose_in::text)>12288 or m is null or m !~ '^[a-zA-Z0-9_]{1,80}$' or jsonb_typeof(pose_in->'x') is distinct from 'number' or jsonb_typeof(pose_in->'y') is distinct from 'number' then raise exception 'Invalid pose'; end if;
 -- Explicit allowlist, no save data, inventory, drop records or arbitrary nested objects.
 clean:=jsonb_build_object('vx',case when jsonb_typeof(pose_in->'vx')='number' then greatest(-40,least(40,(pose_in->>'vx')::numeric)) else null end,'vy',case when jsonb_typeof(pose_in->'vy')='number' then greatest(-40,least(40,(pose_in->>'vy')::numeric)) else null end,'crouch',case when jsonb_typeof(pose_in->'crouch')='number' then greatest(0,least(1,(pose_in->>'crouch')::numeric)) else null end,'lean',case when jsonb_typeof(pose_in->'lean')='number' then greatest(-3.2,least(3.2,(pose_in->>'lean')::numeric)) else null end,'flip',case when jsonb_typeof(pose_in->'flip')='number' then greatest(0,least(1,(pose_in->>'flip')::numeric)) else null end,'angle',case when jsonb_typeof(pose_in->'angle')='number' then greatest(-20,least(20,(pose_in->>'angle')::numeric)) else null end,'cast',case when jsonb_typeof(pose_in->'cast')='number' then greatest(0,least(10000,(pose_in->>'cast')::numeric)) else null end,'glide',coalesce(pose_in->>'glide'='true',false),'plunge',coalesce(pose_in->>'plunge'='true',false),'guard',coalesce(pose_in->>'guard'='true',false),'wraith',coalesce(pose_in->>'wraith'='true',false),'hang',coalesce(pose_in->>'hang'='true',false),'cling',coalesce(pose_in->>'cling'='true',false),'actions',(select coalesce(jsonb_agg(jsonb_strip_nulls(jsonb_build_object('id',left(e->>'id',64),'kind',e->>'kind','x',case when jsonb_typeof(e->'x')='number' then greatest(-100,least(20000,(e->>'x')::numeric)) end,'y',case when jsonb_typeof(e->'y')='number' then greatest(-200,least(4000,(e->>'y')::numeric)) end,'dir',case when e->>'dir'='-1' then -1 when e->>'dir'='1' then 1 end,'weapon',left(e->>'weapon',64),'age',case when jsonb_typeof(e->'age')='number' then greatest(0,least(2000,(e->>'age')::numeric)) else null end,'duration',case when jsonb_typeof(e->'duration')='number' then greatest(0,least(500,(e->>'duration')::numeric)) else null end,'def',case when e->>'kind'='attack' then jsonb_strip_nulls(jsonb_build_object('from',case when jsonb_typeof((e->'def')->'from')='number' then greatest(-30,least(30,((e->'def')->>'from')::numeric)) else null end,'to',case when jsonb_typeof((e->'def')->'to')='number' then greatest(-30,least(30,((e->'def')->>'to')::numeric)) else null end,'a0',case when jsonb_typeof((e->'def')->'a0')='number' then greatest(0,least(5000,((e->'def')->>'a0')::numeric)) else null end,'a1',case when jsonb_typeof((e->'def')->'a1')='number' then greatest(0,least(5000,((e->'def')->>'a1')::numeric)) else null end,'dur',case when jsonb_typeof((e->'def')->'dur')='number' then greatest(0,least(5000,((e->'def')->>'dur')::numeric)) else null end,'blade',case when jsonb_typeof((e->'def')->'blade')='number' then greatest(0,least(200,((e->'def')->>'blade')::numeric)) else null end,'thrust',case when jsonb_typeof((e->'def')->'thrust')='number' then greatest(-100,least(100,((e->'def')->>'thrust')::numeric)) else null end,'jabs',case when jsonb_typeof((e->'def')->'jabs')='number' then greatest(0,least(20,((e->'def')->>'jabs')::numeric)) else null end,'aim',case when jsonb_typeof((e->'def')->'aim')='number' then greatest(-30,least(30,((e->'def')->>'aim')::numeric)) else null end,'off',coalesce(e->'def'->>'off'='true',false),'both',coalesce(e->'def'->>'both'='true',false),'heavy',coalesce(e->'def'->>'heavy'='true',false),'shot',coalesce(e->'def'->>'shot'='true',false),'id',left(e->'def'->>'id',40),'whipStyle',left(e->'def'->>'whipStyle',24))) else null end)) order by ord),'[]'::jsonb) from jsonb_array_elements(case when jsonb_typeof(pose_in->'actions')='array' then pose_in->'actions' else '[]'::jsonb end) with ordinality as t(e,ord) where ord<=12 and jsonb_typeof(e)='object' and e->>'kind' in ('attack','dash','glide','plunge') and e->>'id' ~ '^[a-zA-Z0-9:._-]{1,64}$'),'map',m,'x',greatest(-100,least(20000,(pose_in->>'x')::numeric)),'y',greatest(-200,least(4000,(pose_in->>'y')::numeric)),
 'dir',case when pose_in->>'dir'='-1' then -1 else 1 end,'ground',pose_in->>'ground'='true','moving',pose_in->>'moving'='true','dash',pose_in->>'dash'='true','dead',pose_in->>'dead'='true',
 'body',case when pose_in->>'body'='female' then 'female' else 'male' end,
 'skin',case when pose_in->>'skin' ~ '^#[a-fA-F0-9]{6}$' then pose_in->>'skin' else '#c09070' end,
 'hairColor',case when pose_in->>'hairColor' ~ '^#[a-fA-F0-9]{6}$' then pose_in->>'hairColor' else '#1a120e' end,
 'eyes',case when pose_in->>'eyes' ~ '^#[a-fA-F0-9]{6}$' then pose_in->>'eyes' else '#ff3333' end,
 'hairStyle',left(coalesce(pose_in->>'hairStyle','short'),24),
 'weapon',left(coalesce(pose_in->>'weapon',''),64),'head',left(coalesce(pose_in->>'head',''),64),'chest',left(coalesce(pose_in->>'chest',''),64),'cloak',left(coalesce(pose_in->>'cloak',''),64),'hands',left(coalesce(pose_in->>'hands',''),64),'feet',left(coalesce(pose_in->>'feet',''),64),
 'evolution',case when pose_in->>'evolution' in ('light','dark','neutral') then pose_in->>'evolution' else null end);

 -- Version 2 cosmetic-only extension: closed fields with shape and byte limits.
 -- Receiver performs stricter per-kind validation before drawing. No combat,
 -- inventory, rewards, or arbitrary root properties admitted.
 clean:=clean||jsonb_strip_nulls(jsonb_build_object(
  'mapVisit',case when jsonb_typeof(pose_in->'mapVisit')='number' then greatest(0,least(100000000,(pose_in->>'mapVisit')::numeric)) end,
  'wallSide',case when pose_in->>'wallSide'='-1' then -1 when pose_in->>'wallSide'='1' then 1 else 0 end,
  'climb',coalesce(pose_in->>'climb'='true',false),
  'stunT',case when jsonb_typeof(pose_in->'stunT')='number' then greatest(0,least(30000,(pose_in->>'stunT')::numeric)) end,
  'guardFresh',coalesce(pose_in->>'guardFresh'='true',false),
  'ghostPoses',(select coalesce(jsonb_agg(e order by ord),'[]'::jsonb) from jsonb_array_elements(case when jsonb_typeof(pose_in->'ghostPoses')='array' then pose_in->'ghostPoses' else '[]'::jsonb end) with ordinality t(e,ord) where ord<=12 and jsonb_typeof(e)='object' and octet_length(e::text)<=128),
  'stonePose',case when jsonb_typeof(pose_in->'stonePose'->'t')='number' then jsonb_build_object('t',greatest(0,least(1600,(pose_in->'stonePose'->>'t')::numeric))) end,
  'squash',case when jsonb_typeof(pose_in->'squash')='number' then greatest(-1,least(1,(pose_in->>'squash')::numeric)) end,
  'runPhase',case when jsonb_typeof(pose_in->'runPhase')='number' then greatest(0,least(10000000,(pose_in->>'runPhase')::numeric)) end,
  'castCol',case when pose_in->>'castCol' ~ '^#[a-fA-F0-9]{6} where user_id=u and party_id=pid;
 return jsonb_build_object('party',pid,'peers',(select coalesce(jsonb_agg(jsonb_build_object('id',a.user_id,'name',left(coalesce(pr.nickname,'Player'),40),'pose',a.pose)),'[]'::jsonb) from soul_harvest_private.members a left join public.profiles pr on pr.id=a.user_id where a.party_id=pid and a.user_id<>u and a.pose_at>now()-interval '3 seconds' and a.pose->>'map'=m));
end;$function$
 then pose_in->>'castCol' end,
  'castId',left(pose_in->>'castId',48),'castForm',left(pose_in->>'castForm',48),
  'weaponVisual',case when jsonb_typeof(pose_in->'weaponVisual')='object' and octet_length((pose_in->'weaponVisual')::text)<=1300 then
    (select coalesce(jsonb_object_agg(key,value),'{}'::jsonb) from jsonb_each(pose_in->'weaponVisual') where key in ('blade','glow','trail'))
    || case when jsonb_typeof(pose_in->'weaponVisual'->'look')='object' then jsonb_build_object('look',
     (select coalesce(jsonb_object_agg(key,value),'{}'::jsonb) from jsonb_each(pose_in->'weaponVisual'->'look') where key in ('style','gem','socketGem','runes','runeCol','tier','rarCol','el','elCol','soul','soulId','elemPower','mix'))) else '{}'::jsonb end
  end,
  'fx',(select coalesce(jsonb_agg(e order by ord),'[]'::jsonb) from jsonb_array_elements(case when jsonb_typeof(pose_in->'fx')='array' then pose_in->'fx' else '[]'::jsonb end) with ordinality t(e,ord) where ord<=24 and jsonb_typeof(e)='array' and octet_length(e::text)<=200),
  'fxEvents',(select coalesce(jsonb_agg(e order by ord),'[]'::jsonb) from jsonb_array_elements(case when jsonb_typeof(pose_in->'fxEvents')='array' then pose_in->'fxEvents' else '[]'::jsonb end) with ordinality t(e,ord) where ord<=12 and jsonb_typeof(e)='array' and octet_length(e::text)<=200),
  'visualEvents',(select coalesce(jsonb_agg(e order by ord),'[]'::jsonb) from jsonb_array_elements(case when jsonb_typeof(pose_in->'visualEvents')='array' then pose_in->'visualEvents' else '[]'::jsonb end) with ordinality t(e,ord) where ord<=24 and jsonb_typeof(e)='array' and octet_length(e::text)<=180),
  'abilityFX',case when jsonb_typeof(pose_in->'abilityFX')='object' and octet_length((pose_in->'abilityFX')::text)<=4800 then
    (select coalesce(jsonb_object_agg(key,value),'{}'::jsonb) from jsonb_each(pose_in->'abilityFX') where key in ('shots','soulEffects','specialClass','weaponEffects','legendary','summons','masteryWaves','rangedFields','classBuffs','masteryCharge')) end,
  'arts',(select coalesce(jsonb_agg(e order by ord),'[]'::jsonb) from jsonb_array_elements(case when jsonb_typeof(pose_in->'arts')='array' then pose_in->'arts' else '[]'::jsonb end) with ordinality t(e,ord) where ord<=8 and jsonb_typeof(e)='object' and octet_length(e::text)<=400)
 ));
 update soul_harvest_private.members set pose=clean,pose_at=now(),seen_at=now() where user_id=u and party_id=pid;
 return jsonb_build_object('party',pid,'peers',(select coalesce(jsonb_agg(jsonb_build_object('id',a.user_id,'name',left(coalesce(pr.nickname,'Player'),40),'pose',a.pose)),'[]'::jsonb) from soul_harvest_private.members a left join public.profiles pr on pr.id=a.user_id where a.party_id=pid and a.user_id<>u and a.pose_at>now()-interval '3 seconds' and a.pose->>'map'=m));
end;$function$
;
