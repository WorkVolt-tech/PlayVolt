-- Stage after lifestyle-personality-staging and the AI gear capture migration. Preserve prior gear and behavior capture.
begin;
create or replace function endzone_private.endzone_capture_roster_team(p_match uuid,p_user uuid,p_side text) returns jsonb
language sql stable set search_path='' as $$
 select coalesce(jsonb_agg(jsonb_build_object(
 'id',p_match::text||':'||p_side||':'||p.slot,'rosterUser',p.user_id,'slot',p.slot,
 'position',p.position,'depth',p.depth,'rating',case when c.contract_id is null then p.rating else null end,
 'contractId',c.contract_id,'athleteUser',c.athlete_user,'athleteSlot',c.athlete_slot,
 'equipment',case when a.user_id is null then null else coalesce((select jsonb_object_agg(l.slot,l.gear_id) from endzone_private.endzone_equipment_loadout l where l.user_id=a.user_id and l.athlete_slot=a.slot),'{}'::jsonb) end,
 'aiSponsorGear',case when c.contract_id is null then (select i.gear_id from endzone_private.endzone_ai_gear_issues i join endzone_private.endzone_sponsor_contracts s on s.contract_id=i.sponsor_id join endzone_private.endzone_equipment_catalog g on g.gear_id=i.gear_id where i.coach_user=p.user_id and i.roster_slot=p.slot and s.user_id=p.user_id and s.subject_slot=0 and s.starts_at<=now() and s.ends_at>now() and p.position=any(g.positions) and g.min_level<=case when p.rating<55 then 1 when p.rating<65 then 5 when p.rating<78 then 15 when p.rating<90 then 35 else 60 end order by i.issued_at desc,i.request_id limit 1) else null end,
 'lifestyle',case when a.user_id is null then null else jsonb_build_object(
 'personality',coalesce(ls.personality,'humble'),'inputs',jsonb_build_object(
 'vehicleComfort',coalesce(vc.comfort,0),'vehiclePrestige',coalesce(vc.prestige,0),
 'homeComfort',coalesce(pc.comfort,0),'homePrestige',coalesce(pc.prestige,0),'homeStability',coalesce(pc.stability,0))) end,
 'attributes',a.attributes,'skills',a.skills,'level',a.level,'specialization',a.specialization,'specializationRank',a.specialization_rank,'trait',a.trait,'progressionRevision',a.progression_revision,
 'health',coalesce(a.health,p.health),'healthRevision',coalesce(a.health_revision,p.health_revision),
 'behaviorProgress',coalesce(bp.progress,'{"disciplineBonus":0,"composureBonus":0,"professionalism":50,"matches":0}'::jsonb),
 'relationship',coalesce(cr.relationship,'{"trust":60,"respect":60,"matches":0}'::jsonb)
 ) order by p.slot),'[]'::jsonb)
 from public.endzone_roster_players p
 left join endzone_private.endzone_contracts c on c.coach_user=p.user_id and c.roster_slot=p.slot and c.closed_at is null
 left join public.endzone_athletes a on a.user_id=c.athlete_user and a.slot=c.athlete_slot
 left join endzone_private.endzone_athlete_behavior bp on bp.user_id=a.user_id and bp.slot=a.slot
 left join endzone_private.endzone_coach_relationships cr on cr.athlete_user=a.user_id and cr.athlete_slot=a.slot and cr.coach_user=p.user_id
 left join endzone_private.endzone_athlete_lifestyle ls on ls.user_id=a.user_id and ls.athlete_slot=a.slot
 left join endzone_private.endzone_vehicle_catalog vc on vc.vehicle_id=ls.vehicle_id
 left join endzone_private.endzone_property_catalog pc on pc.property_id=ls.property_id
 where p.user_id=p_user
$$;
revoke all on function endzone_private.endzone_capture_roster_team(uuid,uuid,text) from public,anon,authenticated;
commit;
