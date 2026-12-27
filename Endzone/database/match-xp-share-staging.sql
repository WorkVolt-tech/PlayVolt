-- Step 104 (owner approval 2026-12-27: "Yes work on that" — shared team XP plus a playing-time bonus).
-- Match XP for a contracted athlete, replacing the participation-only formula (ceil(100 or 200 x plays / plays in match),
-- so a reserve who never got on the field earned nothing):
--   shared  = 50, plus 50 if his team won, for every athlete available on the match roster (not out injured);
--   bonus   = ceil(100 x plays / plays in match);
--   total   = shared + bonus, at most 200 (a full game: 200 won, 150 lost; a reserve who did not play: 100 won, 50 lost).
-- AI roster players still earn no XP (they have no progression). Only the XP line of the settlement changes.
begin;
create or replace function endzone_private.endzone_match_xp(p_plays int,p_match_plays int,p_won boolean,p_available boolean) returns int
language sql immutable set search_path='' as $$
 select case when p_plays is null or p_match_plays is null or p_match_plays<1 or p_plays<0 or p_plays>p_match_plays then null
  else least(200,(case when coalesce(p_available,false) or p_plays>0 then 50+case when coalesce(p_won,false) then 50 else 0 end else 0 end)
   +ceil(100::numeric*p_plays/p_match_plays)::int) end
$$;
revoke all on function endzone_private.endzone_match_xp(int,int,boolean,boolean) from public,anon,authenticated;
create or replace function endzone_private.endzone_settle_registered_match(p_match uuid,p_final jsonb,p_players jsonb) returns boolean
language plpgsql security definer set search_path='' as $$
declare r endzone_private.endzone_match_rosters%rowtype;prev endzone_private.endzone_registered_match_receipts%rowtype;
 b jsonb;p jsonb;before_h jsonb;sim_h jsonb;after_h jsonb;old_i jsonb;next_i jsonb;side text;kind text;u uuid;slot_no int;
 n int;plays int;total_home bigint:=0;total_away bigint:=0;won text;rev bigint;actual_h jsonb;xp_gain int;new_xp bigint;new_level int;old_xp bigint;old_level int;
 hist bigint;old_hist bigint;expected_count int;prior_behavior jsonb;new_behavior jsonb;prior_relationship jsonb;new_relationship jsonb;relationship_delta int;match_trust numeric;eligible_home int:=0;eligible_away int:=0;
begin
 if p_match is null or jsonb_typeof(p_final) is distinct from 'object' or jsonb_typeof(p_players) is distinct from 'array' or jsonb_array_length(p_players) not between 44 and 106 then raise exception 'INVALID_MATCH_SETTLEMENT';end if;
 select * into r from endzone_private.endzone_match_rosters where match_id=p_match;
 if not found then raise exception 'MATCH_REQUIRED';end if;
 -- Existing lifecycle order: athletes first, then coaches, then both franchises.
 perform a.user_id from public.endzone_athletes a join jsonb_array_elements((r.snapshot->'home')||(r.snapshot->'away')) x
 on a.user_id=(x->>'athleteUser')::uuid and a.slot=(x->>'athleteSlot')::int order by a.user_id,a.slot for update of a;
 perform user_id from public.endzone_coaches where user_id in(r.home_user,r.away_user) order by user_id for update;
 perform user_id from public.endzone_franchises where user_id in(r.home_user,r.away_user) order by user_id for update;
 select * into r from endzone_private.endzone_match_rosters where match_id=p_match for update;
 select * into prev from endzone_private.endzone_registered_match_receipts where match_id=p_match;
 if found then
  if prev.final_match<>p_final or prev.player_results<>p_players then raise exception 'MATCH_CONFLICT';end if;
  return false;
 end if;
 if r.status<>'locked' or (select count(*) from endzone_private.endzone_match_roster_locks where match_id=p_match and franchise_user in(r.home_user,r.away_user))<>2 then raise exception 'ROSTER_NOT_LOCKED';end if;
 expected_count:=jsonb_array_length(r.snapshot->'home')+jsonb_array_length(r.snapshot->'away');
 if jsonb_array_length(p_players)<>expected_count or (select count(distinct x->>'id') from jsonb_array_elements(p_players) x)<>expected_count then raise exception 'INCOMPLETE_PARTICIPATION';end if;
 -- Existing franchise result validation and rewards, in the SAME transaction.
 if not endzone_private.settle_career_franchises(p_match,r.home_user,r.away_user,p_final) then raise exception 'PARTIAL_SETTLEMENT';end if;
 n:=(p_final->>'playNumber')::int;
 won:=case when p_final->'medicalNoContest'='true'::jsonb then null when (p_final->'score'->>'home')::int>(p_final->'score'->>'away')::int then 'home' else 'away' end;
 insert into endzone_private.endzone_registered_match_receipts(match_id,final_match,player_results) values(p_match,p_final,p_players);
 for side in select unnest(array['home','away']) loop
 for b in select x from jsonb_array_elements(r.snapshot->side) x loop
  select x into p from jsonb_array_elements(p_players) x where x->>'id'=b->>'id';
  if not found or jsonb_typeof(p->'plays') is distinct from 'number' or not coalesce((p->>'plays')~'^[0-9]{1,6}$',false) or not coalesce(endzone_private.valid_health(p->'health'),false) then raise exception 'INVALID_PLAYER_RESULT';end if;
  plays:=(p->>'plays')::int;
  if plays>n then raise exception 'INVALID_PARTICIPATION';end if;
  if side='home' then total_home:=total_home+plays;else total_away:=total_away+plays;end if;
  before_h:=b->'health';sim_h:=p->'health';old_i:=before_h->'injury';next_i:=sim_h->'injury';
  if (next_i='null'::jsonb or (next_i->>'cleared')::boolean or (next_i->>'severity'='minor' and next_i->>'type'<>'concussion')) and not coalesce((p->'behaviorEvidence'->>'disqualified')::boolean,false) then
   if side='home' then eligible_home:=eligible_home+1;else eligible_away:=eligible_away+1;end if;
  end if;
  old_hist:=(before_h->>'injuryHistory')::bigint;hist:=(sim_h->>'injuryHistory')::bigint;
  if (sim_h->>'lastExposure')::bigint<>(before_h->>'lastExposure')::bigint+plays or (sim_h->>'lastRecoveryMatch')::bigint<>(before_h->>'lastRecoveryMatch')::bigint or hist not between old_hist and old_hist+plays then raise exception 'INVALID_MATCH_HEALTH';end if;
  if hist=old_hist and next_i<>old_i then raise exception 'INVALID_MATCH_HEALTH';end if;
  if hist>old_hist and (next_i='null'::jsonb or (next_i->>'cleared')::boolean or (next_i->>'remainingMatches')::int<1) then raise exception 'INVALID_MATCH_HEALTH';end if;
  if old_i<>'null'::jsonb and not (old_i->>'cleared')::boolean then
   if old_i->>'severity'<>'minor' and plays>0 then raise exception 'INELIGIBLE_PARTICIPATION';end if;
   if next_i='null'::jsonb or (next_i->>'cleared')::boolean or (next_i->>'remainingMatches')::int<(old_i->>'remainingMatches')::int then raise exception 'INVALID_MATCH_HEALTH';end if;
  end if;
  if plays=0 and (sim_h->>'fatigue')::numeric>(before_h->>'fatigue')::numeric then raise exception 'INVALID_MATCH_HEALTH';end if;
  after_h:=jsonb_set(jsonb_set(sim_h,array['fatigue'],to_jsonb(greatest(0,(sim_h->>'fatigue')::numeric-45))),array['lastRecoveryMatch'],to_jsonb((sim_h->>'lastRecoveryMatch')::bigint+1));
  -- A newly incurred injury does not recover a match immediately; no automatic clearance.
  if hist=old_hist and next_i<>'null'::jsonb and not (next_i->>'cleared')::boolean then
   after_h:=jsonb_set(after_h,array['injury','remainingMatches'],to_jsonb(greatest(0,(next_i->>'remainingMatches')::int-1)));
  end if;
  if not endzone_private.valid_health(after_h) then raise exception 'INVALID_MATCH_HEALTH';end if;
  xp_gain:=0;
  if b->>'contractId' is not null then
   kind:='athlete';u:=(b->>'athleteUser')::uuid;slot_no:=(b->>'athleteSlot')::int;
   if not exists(select 1 from endzone_private.endzone_contracts c where c.contract_id=(b->>'contractId')::uuid and c.athlete_user=u and c.athlete_slot=slot_no and c.coach_user=(b->>'rosterUser')::uuid and c.roster_slot=(b->>'slot')::int and c.closed_at is null) then raise exception 'CONTRACT_CONFLICT';end if;
   select health,health_revision,xp,level into actual_h,rev,old_xp,old_level from public.endzone_athletes where user_id=u and slot=slot_no for update;
   if not found or rev<>(b->>'healthRevision')::bigint or actual_h<>before_h then raise exception 'STALE_HEALTH';end if;
   if p ? 'behaviorEvidence' or p ? 'behaviorProgress' then
    select progress into prior_behavior from endzone_private.endzone_athlete_behavior where user_id=u and slot=slot_no for update;
    prior_behavior:=coalesce(prior_behavior,'{"disciplineBonus":0,"composureBonus":0,"professionalism":50,"matches":0}'::jsonb);
    if prior_behavior<>coalesce(b->'behaviorProgress','{"disciplineBonus":0,"composureBonus":0,"professionalism":50,"matches":0}'::jsonb) then raise exception 'STALE_BEHAVIOR';end if;
    new_behavior:=endzone_private.endzone_next_behavior(prior_behavior,p->'behaviorEvidence',plays);
    if new_behavior is distinct from p->'behaviorProgress' then raise exception 'INVALID_BEHAVIOR_PROGRESS';end if;
    insert into endzone_private.endzone_athlete_behavior(user_id,slot,progress) values(u,slot_no,new_behavior)
    on conflict(user_id,slot) do update set progress=excluded.progress;
   end if;
   if p ? 'relationshipEvidence' or p ? 'relationship' then
    select relationship into prior_relationship from endzone_private.endzone_coach_relationships where athlete_user=u and athlete_slot=slot_no and coach_user=(b->>'rosterUser')::uuid for update;
    prior_relationship:=coalesce(prior_relationship,'{"trust":60,"respect":60,"matches":0}'::jsonb);
    if prior_relationship<>coalesce(b->'relationship','{"trust":60,"respect":60,"matches":0}'::jsonb) then raise exception 'STALE_RELATIONSHIP';end if;
    if jsonb_typeof(p->'relationshipEvidence'->'matchTrust') is distinct from 'number' then raise exception 'INVALID_COACH_RELATIONSHIP';end if;
    match_trust:=(p->'relationshipEvidence'->>'matchTrust')::numeric;
    if match_trust not between 0 and 100 then raise exception 'INVALID_COACH_RELATIONSHIP';end if;
    if plays=0 then new_relationship:=prior_relationship;
    else
     relationship_delta:=greatest(-3,least(3,trunc((match_trust-(prior_relationship->>'trust')::int)/2)::int));
     new_relationship:=jsonb_build_object('trust',greatest(0,least(100,(prior_relationship->>'trust')::int+relationship_delta)),
     'respect',greatest(0,least(100,(prior_relationship->>'respect')::int+sign(relationship_delta)::int)),
     'matches',least(999999,(prior_relationship->>'matches')::int+1));
    end if;
    if new_relationship is distinct from p->'relationship' then raise exception 'INVALID_COACH_RELATIONSHIP';end if;
    insert into endzone_private.endzone_coach_relationships(athlete_user,athlete_slot,coach_user,relationship)
    values(u,slot_no,(b->>'rosterUser')::uuid,new_relationship)
    on conflict(athlete_user,athlete_slot,coach_user) do update set relationship=excluded.relationship;
   end if;
   -- Step 104 (owner 2026-12-27): shared team XP for everyone available on the match roster plus a playing-time bonus.
   xp_gain:=endzone_private.endzone_match_xp(plays,n,side=won,old_i='null'::jsonb or coalesce((old_i->>'cleared')::boolean,false) or old_i->>'severity'='minor');
   new_xp:=least(old_xp+xp_gain,252450);
   select max(k+1) into new_level from generate_series(0,99) k where 100*k+25*k*(k-1)<=new_xp;
   if new_xp<old_xp or new_level<old_level then raise exception 'INVALID_PROGRESSION';end if;
   xp_gain:=(new_xp-old_xp)::int;
   update public.endzone_athletes set health=after_h,health_revision=rev+1,xp=new_xp,level=new_level,attribute_points=attribute_points+5*(new_level-old_level),skill_points=skill_points+2*(new_level-old_level),progression_revision=progression_revision+case when xp_gain>0 then 1 else 0 end where user_id=u and slot=slot_no;
  else
   kind:='ai';u:=(b->>'rosterUser')::uuid;slot_no:=(b->>'slot')::int;
   select health,health_revision into actual_h,rev from public.endzone_roster_players where user_id=u and slot=slot_no for update;
   if not found or rev<>(b->>'healthRevision')::bigint or actual_h<>before_h then raise exception 'STALE_HEALTH';end if;
   update public.endzone_roster_players set health=after_h,health_revision=rev+1 where user_id=u and slot=slot_no;
  end if;
  insert into endzone_private.endzone_match_player_receipts(match_id,player_id,team,player_kind,user_id,slot,plays,xp_awarded,previous_revision,revision,health_before,health_after)
  values(p_match,b->>'id',side,kind,u,slot_no,plays,xp_gain,rev,rev+1,before_h,after_h);
 end loop;
 end loop;
 if p_final->'medicalNoContest'='true'::jsonb and (eligible_home>=11 or eligible_away>=11 or p_final ? 'forfeit') then raise exception 'INVALID_MEDICAL_TERMINATION';end if;
 if total_home<>11::bigint*n or total_away<>11::bigint*n then raise exception 'INCOMPLETE_PARTICIPATION';end if;
 if not endzone_private.endzone_close_match_rosters(p_match,false) then raise exception 'PARTIAL_SETTLEMENT';end if;
 return true;
end$$;
revoke all on function endzone_private.endzone_settle_registered_match(uuid,jsonb,jsonb) from public,anon,authenticated;
do $$begin if exists(select 1 from pg_roles where rolname='service_role') then
 execute 'revoke all on function endzone_private.endzone_settle_registered_match(uuid,jsonb,jsonb) from service_role';
 execute 'revoke all on function endzone_private.endzone_match_xp(int,int,boolean,boolean) from service_role';
 end if;end$$;
commit;
