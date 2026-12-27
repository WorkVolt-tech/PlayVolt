-- Step 108d fix: a computer match snapshot had a leadership profile for the coach's side only; the room requires one
-- for each side (registeredCareerRoster: INVALID_LEADERSHIP_PROFILE), so a computer match could not start. Found by
-- feeding a real database snapshot to the server code (server/cpuSnapshot.test.ts). The computer coach now gets a
-- profile scaled by tier.
begin;
create or replace function endzone_private.endzone_prepare_cpu_match(p_match uuid,p_coach uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare m endzone_private.endzone_cpu_matches%rowtype;t endzone_private.endzone_cpu_teams%rowtype;j jsonb;
begin
 perform 1 from public.endzone_franchises where user_id=p_coach for update;
 select * into m from endzone_private.endzone_cpu_matches where match_id=p_match and coach_user=p_coach for update;
 if not found then raise exception 'MATCH_REQUIRED';end if;
 if m.status in('settled','aborted') then raise exception 'MATCH_CLOSED';end if;
 if m.snapshot is not null then return m.snapshot||jsonb_build_object('status','locked');end if;
 if exists(select 1 from endzone_private.endzone_match_roster_locks where franchise_user=p_coach) then raise exception 'ROSTER_LOCKED';end if;
 select * into t from endzone_private.endzone_cpu_teams where team_id=m.team_id;
 -- Coach's side exactly as in a coach-vs-coach capture (incl. morale/personality/chemistry); computer side appended.
 j:=jsonb_build_object('matchId',p_match,'homeUser',p_coach,'awayUser',t.team_id,
  'sponsors',jsonb_build_object('home',(select brand from endzone_private.endzone_sponsor_contracts where user_id=p_coach and subject_slot=0 and starts_at<=now() and ends_at>now() order by starts_at desc,contract_id limit 1),'away',null),
  'support',jsonb_build_object('home',endzone_private.endzone_match_support(p_coach),'away',jsonb_build_object('medicalLevel',1,'trainerLevel',1)),
  -- The computer coach's leadership profile (the room needs one for each side): 40 + 5 x tier, no people skills.
  'leadership',jsonb_build_object('home',(select jsonb_build_object('attributes',c.attributes,'skills',c.skills) from public.endzone_coaches c where c.user_id=p_coach),
   'away',jsonb_build_object('attributes',jsonb_build_object('offensiveIntelligence',40+5*t.tier,'defensiveIntelligence',40+5*t.tier,'negotiation',50,'leadership',40+5*t.tier,'finance',50,'development',50,'scouting',50,'adaptability',40+5*t.tier),'skills','{}'::jsonb)),
  'home',endzone_private.endzone_capture_roster_team(p_match,p_coach,'home'));
 if jsonb_array_length(j->'home') not between 22 and 53 then raise exception 'INVALID_ROSTER';end if;
 j:=endzone_private.endzone_snapshot_morale(j);
 j:=j||jsonb_build_object('away',endzone_private.endzone_capture_cpu_team(p_match,t.team_id,'away'),'cpu','away',
  'cpuTeam',jsonb_build_object('teamId',t.team_id,'name',t.name,'coach',t.coach_name,'color',t.color,'tier',t.tier));
 update endzone_private.endzone_cpu_matches set snapshot=j,status='locked' where match_id=p_match;
 return j||jsonb_build_object('status','locked');
end$$;
commit;
