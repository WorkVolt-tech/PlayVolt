-- Step 119 (owner 2026-12-28 "next" — the "Features not started yet" list, team building: coach skills that speed
-- computer-player growth). The coach's own computer players (not computer teams' players) bank more growth XP per match:
-- * Development attribute: +0.4 % per point above 50 (+20 % at 100).
-- * Training Specialist: +5 % per rank, every computer player.
-- * Rookie Developer: +15 % per rank for players aged 23 or younger (draftees, young scouted players).
-- * Superstar Maker: +10 % per rank for players rated 80 or more (the slowest climb to 99).
-- Total at most +100 %. Ranks are capped at 3 (the existing skill cap). The bonus applies to the growth XP that raises
-- the rating (growth_xp); the XP the match awarded (receipts, lifetime xp) is unchanged. Applied in both settlements that
-- grow a coach's computer players: coach vs coach (endzone_grow_ai_players) and coach vs computer team
-- (endzone_settle_cpu_match, coach side). Both are re-created from their current definitions with only those lines changed.
-- public.endzone_growth_boosts(): the coach's breakdown and each computer player's bonus, for the Roster page.
begin;
create function endzone_private.endzone_growth_boost(p_user uuid,p_rating int,p_age int) returns int
language sql stable security definer set search_path='' as $$
 select coalesce((select least(100,
   floor(greatest(0,least(50,coalesce((c.attributes->>'development')::int,50)-50))*0.4)::int
   +5*least(3,greatest(0,coalesce((c.skills->>'Training Specialist')::int,0)))
   +case when p_age is not null and p_age<=23 then 15*least(3,greatest(0,coalesce((c.skills->>'Rookie Developer')::int,0))) else 0 end
   +case when p_rating>=80 then 10*least(3,greatest(0,coalesce((c.skills->>'Superstar Maker')::int,0))) else 0 end)
  from public.endzone_coaches c where c.user_id=p_user),0)
$$;
create function endzone_private.endzone_ai_age(p_user uuid,p_slot int) returns int
language sql stable security definer set search_path='' as $$
 select a.debut_age+endzone_private.endzone_current_world_year()-a.debut_world_year from endzone_private.endzone_ai_sponsor_profiles a where a.coach_user=p_user and a.roster_slot=p_slot
$$;
create function endzone_private.endzone_boosted_growth(p_user uuid,p_slot int,p_gain int) returns bigint
language sql stable security definer set search_path='' as $$
 select greatest(0,p_gain)::bigint+floor(greatest(0,p_gain)::numeric*endzone_private.endzone_growth_boost(p_user,(select rating from public.endzone_roster_players where user_id=p_user and slot=p_slot),endzone_private.endzone_ai_age(p_user,p_slot))/100)::bigint
$$;
create or replace function endzone_private.endzone_grow_ai_players(p_match uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare r record;g bigint;rt int;c int;gr text;
begin
 for r in select x.user_id,x.slot,x.xp_awarded from endzone_private.endzone_match_player_receipts x
  where x.match_id=p_match and x.player_kind='ai' and x.xp_awarded>0 order by x.user_id,x.slot loop
  select growth_xp::bigint+endzone_private.endzone_boosted_growth(r.user_id,r.slot,r.xp_awarded),rating,growth into g,rt,gr from public.endzone_roster_players where user_id=r.user_id and slot=r.slot for update;
  if not found then continue;end if;
  -- Still in another locked match (rating is part of a locked snapshot): bank the XP, grow at the next settlement.
  if exists(select 1 from endzone_private.endzone_match_roster_locks l where l.franchise_user=r.user_id) then
   update public.endzone_roster_players set xp=least(xp+r.xp_awarded,1000000000),growth_xp=least(g,100000)::int where user_id=r.user_id and slot=r.slot;
   continue;
  end if;
  loop
   c:=endzone_private.endzone_ai_point_cost_for(rt,gr);
   exit when c is null or g<c;
   g:=g-c;rt:=rt+1;
  end loop;
  if rt>=99 then g:=0;end if;
  update public.endzone_roster_players set xp=least(xp+r.xp_awarded,1000000000),growth_xp=least(g,100000)::int,rating=rt
   where user_id=r.user_id and slot=r.slot;
 end loop;
end$function$;
create or replace function endzone_private.endzone_settle_cpu_match(p_match uuid, p_final jsonb, p_players jsonb)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare m endzone_private.endzone_cpu_matches%rowtype;c public.endzone_coaches%rowtype;f public.endzone_franchises%rowtype;
 b jsonb;p jsonb;side text;n int;hs int;avs int;won text;plays int;total_home bigint:=0;total_away bigint:=0;old_i jsonb;after_h jsonb;
 avail boolean;gain int;res jsonb:='[]';skipped int:=0;g record;old_xp bigint;old_level int;new_xp bigint;new_level int;rev bigint;actual_h jsonb;
 cx int;fx int;cxp bigint;fxp bigint;cl int;fl int;
begin
 if p_match is null or jsonb_typeof(p_final) is distinct from 'object' or jsonb_typeof(p_players) is distinct from 'array' then raise exception 'INVALID_MATCH_SETTLEMENT';end if;
 select * into m from endzone_private.endzone_cpu_matches where match_id=p_match;
 if not found then raise exception 'MATCH_REQUIRED';end if;
 perform 1 from public.endzone_coaches where user_id=m.coach_user for update;
 perform 1 from public.endzone_franchises where user_id=m.coach_user for update;
 select * into m from endzone_private.endzone_cpu_matches where match_id=p_match for update;
 if m.status='settled' then
  if m.final<>p_final then raise exception 'MATCH_CONFLICT';end if;
  return false;
 end if;
 if m.status<>'locked' or m.initialized_at is null or m.snapshot is null then raise exception 'MATCH_NOT_INITIALIZED';end if;
 if p_final->>'phase' is distinct from 'finished' or p_final->>'quarter' is distinct from '4' or p_final->>'seconds' is distinct from '0' or not coalesce((p_final->>'playNumber')~'^[1-9][0-9]{0,5}$',false)
  or not coalesce((p_final->'score'->>'home')~'^[0-9]{1,3}$',false) or not coalesce((p_final->'score'->>'away')~'^[0-9]{1,3}$',false) then raise exception 'INVALID_FINAL_MATCH';end if;
 n:=(p_final->>'playNumber')::int;hs:=(p_final->'score'->>'home')::int;avs:=(p_final->'score'->>'away')::int;
 if hs>255 or avs>255 or (hs=avs and p_final->'medicalNoContest' is distinct from 'true'::jsonb) then raise exception 'INVALID_FINAL_MATCH';end if;
 won:=case when p_final->'medicalNoContest'='true'::jsonb then null when hs>avs then 'home' else 'away' end;
 if jsonb_array_length(p_players)<>jsonb_array_length(m.snapshot->'home')+jsonb_array_length(m.snapshot->'away') then raise exception 'INCOMPLETE_PARTICIPATION';end if;
 for side in select unnest(array['home','away']) loop
 for b in select x from jsonb_array_elements(m.snapshot->side) x loop
  select x into p from jsonb_array_elements(p_players) x where x->>'id'=b->>'id';
  if not found or jsonb_typeof(p->'plays') is distinct from 'number' or not coalesce((p->>'plays')~'^[0-9]{1,6}$',false) then raise exception 'INVALID_PLAYER_RESULT';end if;
  plays:=(p->>'plays')::int;
  if plays>n then raise exception 'INVALID_PARTICIPATION';end if;
  if side='home' then total_home:=total_home+plays;else total_away:=total_away+plays;end if;
  after_h:=endzone_private.endzone_cpu_after_health(b->'health',p->'health',plays);
  if after_h is null then raise exception 'INVALID_MATCH_HEALTH';end if;
  old_i:=b->'health'->'injury';
  avail:=old_i='null'::jsonb or coalesce((old_i->>'cleared')::boolean,false) or old_i->>'severity'='minor';
  gain:=endzone_private.endzone_match_xp(plays,n,side=won,avail);
  if side='away' then
   select * into g from endzone_private.endzone_ai_grow_values((select rating from endzone_private.endzone_cpu_players where team_id=m.team_id and slot=(b->>'slot')::int),
    (select growth from endzone_private.endzone_cpu_players where team_id=m.team_id and slot=(b->>'slot')::int),
    (select growth_xp from endzone_private.endzone_cpu_players where team_id=m.team_id and slot=(b->>'slot')::int)+gain::bigint);
   -- Step 108b: computer teams stay at tier 8 or below — their players stop growing at 78 (tier 8); only real
   -- coaches' teams reach tiers 9 and 10. A player seeded above 78 keeps his rating.
   update endzone_private.endzone_cpu_players set health=after_h,health_revision=health_revision+1,xp=least(xp+gain,1000000000),
    growth_xp=case when g.rating>greatest(78,rating) then 0 else g.banked end,rating=least(g.rating,greatest(78,rating))
    where team_id=m.team_id and slot=(b->>'slot')::int and health_revision=(b->>'healthRevision')::bigint;
   if not found then skipped:=skipped+1;gain:=0;end if;
  elsif b->>'contractId' is not null then
   select health,health_revision,xp,level into actual_h,rev,old_xp,old_level from public.endzone_athletes a
    where a.user_id=(b->>'athleteUser')::uuid and a.slot=(b->>'athleteSlot')::int and exists(select 1 from endzone_private.endzone_contracts k where k.contract_id=(b->>'contractId')::uuid and k.closed_at is null and k.coach_user=m.coach_user) for update;
   if not found or rev<>(b->>'healthRevision')::bigint or actual_h<>b->'health' then skipped:=skipped+1;gain:=0;
   else
    new_xp:=least(old_xp+gain,252450);
    select max(k+1) into new_level from generate_series(0,99) k where 100*k+25*k*(k-1)<=new_xp;
    gain:=(new_xp-old_xp)::int;
    update public.endzone_athletes set health=after_h,health_revision=rev+1,xp=new_xp,level=greatest(old_level,new_level),attribute_points=attribute_points+5*greatest(0,new_level-old_level),skill_points=skill_points+2*greatest(0,new_level-old_level),progression_revision=progression_revision+case when gain>0 then 1 else 0 end
     where user_id=(b->>'athleteUser')::uuid and slot=(b->>'athleteSlot')::int;
   end if;
  else
   select health,health_revision into actual_h,rev from public.endzone_roster_players r where r.user_id=m.coach_user and r.slot=(b->>'slot')::int
    and not exists(select 1 from endzone_private.endzone_contracts k where k.coach_user=r.user_id and k.roster_slot=r.slot and k.closed_at is null) for update;
   if not found or rev<>(b->>'healthRevision')::bigint or actual_h<>b->'health' then skipped:=skipped+1;gain:=0;
   else
    select * into g from endzone_private.endzone_ai_grow_values((select rating from public.endzone_roster_players where user_id=m.coach_user and slot=(b->>'slot')::int),
     (select growth from public.endzone_roster_players where user_id=m.coach_user and slot=(b->>'slot')::int),
     (select growth_xp from public.endzone_roster_players where user_id=m.coach_user and slot=(b->>'slot')::int)+endzone_private.endzone_boosted_growth(m.coach_user,(b->>'slot')::int,gain));
    -- Rating changes are blocked while the roster is locked in a coach-vs-coach match: bank the XP then.
    if exists(select 1 from endzone_private.endzone_match_roster_locks where franchise_user=m.coach_user) then
     update public.endzone_roster_players set health=after_h,health_revision=rev+1,xp=least(xp+gain,1000000000),growth_xp=least(growth_xp::bigint+endzone_private.endzone_boosted_growth(m.coach_user,(b->>'slot')::int,gain),100000)::int where user_id=m.coach_user and slot=(b->>'slot')::int;
    else
     update public.endzone_roster_players set health=after_h,health_revision=rev+1,xp=least(xp+gain,1000000000),growth_xp=g.banked,rating=g.rating where user_id=m.coach_user and slot=(b->>'slot')::int;
    end if;
   end if;
  end if;
  res:=res||jsonb_build_array(jsonb_build_object('id',b->>'id','team',side,'plays',plays,'xp',gain));
 end loop;
 end loop;
 if total_home<>11::bigint*n or total_away<>11::bigint*n then raise exception 'INCOMPLETE_PARTICIPATION';end if;
 -- Coach and franchise: 60% of a coach-vs-coach result's XP, reputation +1 on a win; no league W/L.
 if p_final->'medicalNoContest' is distinct from 'true'::jsonb then
  select * into c from public.endzone_coaches where user_id=m.coach_user;
  select * into f from public.endzone_franchises where user_id=m.coach_user;
  cx:=(150+case when hs>avs then 250 else 0 end)*6/10;fx:=(150+case when hs>avs then 200 else 0 end)*6/10;
  cxp:=least(c.xp+cx,250*99+60*99*98);fxp:=least(f.xp+fx,500*99+100*99*98);
  select max(k+1) into cl from generate_series(0,99) k where 250*k+60*k*(k-1)<=cxp;
  select max(k+1) into fl from generate_series(0,99) k where 500*k+100*k*(k-1)<=fxp;
  update public.endzone_coaches set xp=cxp,level=greatest(c.level,cl),attribute_points=c.attribute_points+5*greatest(0,cl-c.level),skill_points=c.skill_points+2*greatest(0,cl-c.level) where user_id=m.coach_user;
  update public.endzone_franchises set xp=fxp,level=greatest(f.level,fl),reputation=least(100,f.reputation+case when hs>avs then 1 else 0 end) where user_id=m.coach_user;
  update endzone_private.endzone_cpu_teams set wins=wins+case when avs>hs then 1 else 0 end,losses=losses+case when avs<hs then 1 else 0 end where team_id=m.team_id;
 end if;
 update endzone_private.endzone_cpu_matches set status='settled',final=p_final,results=jsonb_build_object('players',res,'skipped',skipped,'coachXp',coalesce(cx,0),'franchiseXp',coalesce(fx,0)),closed_at=clock_timestamp() where match_id=p_match;
 return true;
end$function$;
create function endzone_private.endzone_growth_boosts() returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare u uuid:=endzone_private.recruitment_account();c public.endzone_coaches%rowtype;
begin
 select * into c from public.endzone_coaches where user_id=u;
 if not found then raise exception 'COACH_REQUIRED';end if;
 return jsonb_build_object(
  'development',floor(greatest(0,least(50,coalesce((c.attributes->>'development')::int,50)-50))*0.4)::int,
  'trainingSpecialist',5*least(3,greatest(0,coalesce((c.skills->>'Training Specialist')::int,0))),
  'rookieDeveloper',15*least(3,greatest(0,coalesce((c.skills->>'Rookie Developer')::int,0))),
  'superstarMaker',10*least(3,greatest(0,coalesce((c.skills->>'Superstar Maker')::int,0))),
  'players',coalesce((select jsonb_agg(jsonb_build_object('slot',p.slot,'boost',endzone_private.endzone_growth_boost(u,p.rating,endzone_private.endzone_ai_age(u,p.slot))) order by p.slot)
   from public.endzone_roster_players p where p.user_id=u and not exists(select 1 from endzone_private.endzone_contracts k where k.coach_user=u and k.roster_slot=p.slot and k.closed_at is null)),'[]'::jsonb));
end$$;
create function public.endzone_growth_boosts() returns jsonb language sql stable security invoker set search_path='' as $$select endzone_private.endzone_growth_boosts()$$;
revoke all on function endzone_private.endzone_growth_boost(uuid,int,int),endzone_private.endzone_ai_age(uuid,int),endzone_private.endzone_boosted_growth(uuid,int,int),
 endzone_private.endzone_growth_boosts(),public.endzone_growth_boosts() from public,anon,authenticated;
grant execute on function endzone_private.endzone_growth_boosts(),public.endzone_growth_boosts() to authenticated;
do $$begin if exists(select 1 from pg_roles where rolname='service_role') then
 execute 'revoke all on function endzone_private.endzone_growth_boost(uuid,int,int),endzone_private.endzone_ai_age(uuid,int),endzone_private.endzone_boosted_growth(uuid,int,int),endzone_private.endzone_growth_boosts() from service_role';
end if;end$$;
commit;
