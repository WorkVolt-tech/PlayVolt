-- Step 108b (owner 2026-12-27: "add another 8… tier 1 to 8… only real players and coaches can reach tier 10").
-- * 8 more computer teams, one more at each tier 1–8 (16 in all). Computer teams never go above tier 8.
-- * Team tier 1–10 from team strength (average rating of the starters): tier = (strength − 52) / 3, so tier 1 ≈ 55,
--   tier 8 ≈ 76–78, tier 9 ≈ 79–81, tier 10 ≈ 82+. A coach's team strength counts his computer players' ratings and his
--   real athletes' attribute averages; shown as "Your team: tier N" in Play a computer team.
-- * Computer-team players stop growing at 78 (a team of 78s is tier 8), so only real coaches' teams — with real
--   athletes and their computer players growing to 99 — reach tiers 9 and 10.
begin;
select endzone_private.endzone_seed_cpu_team(x.name,x.coach,x.color,x.tier) from (values
 ('Riverside Mudcats','Coach Tom Bellamy','#7a5c3a',1),('Coastal Mariners','Coach Priya Natarajan','#2a7f8f',2),
 ('Ironwood Lumberjacks','Coach Gus Novak','#5b7a2e',3),('Midtown Monarchs','Coach Andre Fleury','#7b3f8c',4),
 ('Canyon Coyotes','Coach Rosa Medina','#c0602a',5),('Lakeshore Sentinels','Coach Owen Gallagher','#3b5ba5',6),
 ('Blackrock Bulldogs','Coach Darius Cole','#454a52',7),('Northern Lights Aurora','Coach Ingrid Solberg','#2f9e8a',8)) x(name,coach,color,tier);

create function endzone_private.endzone_team_tier(p_strength numeric) returns int
language sql immutable set search_path='' as $$select greatest(1,least(10,floor((coalesce(p_strength,0)-52)/3)::int))$$;
-- Starters: QB1 RB1 FB1 WR3 TE1 OL5 DL4 LB3 CB2 S2 K1 P1 by depth; a real athlete counts as the average of his attributes.
create function endzone_private.endzone_coach_team_strength(p_user uuid) returns int
language sql stable security definer set search_path='' as $$
 select round(avg(coalesce((select avg(v.value::numeric) from public.endzone_athletes a,jsonb_each_text(a.attributes) v
   where a.user_id=k.athlete_user and a.slot=k.athlete_slot and v.value~'^[0-9]+(\.[0-9]+)?$'),r.rating)))::int
 from public.endzone_roster_players r
 left join endzone_private.endzone_contracts k on k.coach_user=r.user_id and k.roster_slot=r.slot and k.closed_at is null
 where r.user_id=p_user and r.depth<=case r.position when 'WR' then 3 when 'OL' then 5 when 'DL' then 4 when 'LB' then 3 when 'CB' then 2 when 'S' then 2 else 1 end
$$;

create or replace function endzone_private.endzone_settle_cpu_match(p_match uuid,p_final jsonb,p_players jsonb) returns boolean
language plpgsql security definer set search_path='' as $$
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
     (select growth_xp from public.endzone_roster_players where user_id=m.coach_user and slot=(b->>'slot')::int)+gain::bigint);
    -- Rating changes are blocked while the roster is locked in a coach-vs-coach match: bank the XP then.
    if exists(select 1 from endzone_private.endzone_match_roster_locks where franchise_user=m.coach_user) then
     update public.endzone_roster_players set health=after_h,health_revision=rev+1,xp=least(xp+gain,1000000000),growth_xp=least(growth_xp::bigint+gain,100000)::int where user_id=m.coach_user and slot=(b->>'slot')::int;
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
end$$;

create or replace function endzone_private.endzone_cpu_teams_list() returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare u uuid:=endzone_private.recruitment_account();
begin
 if not exists(select 1 from public.endzone_franchises where user_id=u) then raise exception 'FRANCHISE_REQUIRED';end if;
 return jsonb_build_object('teams',coalesce((select jsonb_agg(jsonb_build_object('teamId',t.team_id,'name',t.name,'coach',t.coach_name,'color',t.color,'tier',t.tier,
   'strength',(select round(avg(p.rating)) from endzone_private.endzone_cpu_players p where p.team_id=t.team_id and p.depth<=case p.position when 'WR' then 3 when 'OL' then 5 when 'DL' then 4 when 'LB' then 3 when 'CB' then 2 when 'S' then 2 else 1 end),
   'record',jsonb_build_object('wins',t.wins,'losses',t.losses),
   'vsYou',jsonb_build_object(
    'wins',(select count(*) from endzone_private.endzone_cpu_matches m where m.coach_user=u and m.team_id=t.team_id and m.status='settled' and (m.final->'score'->>'home')::int>(m.final->'score'->>'away')::int),
    'losses',(select count(*) from endzone_private.endzone_cpu_matches m where m.coach_user=u and m.team_id=t.team_id and m.status='settled' and (m.final->'score'->>'home')::int<(m.final->'score'->>'away')::int))) order by t.tier) from endzone_private.endzone_cpu_teams t),'[]'::jsonb),
  'open',(select jsonb_build_object('matchId',m.match_id,'teamId',m.team_id,'team',t.name,'status',m.status) from endzone_private.endzone_cpu_matches m join endzone_private.endzone_cpu_teams t on t.team_id=m.team_id where m.coach_user=u and m.status in('created','locked')),
  'franchise',(select name from public.endzone_franchises where user_id=u),
  'you',(select jsonb_build_object('strength',s,'tier',endzone_private.endzone_team_tier(s)) from (select endzone_private.endzone_coach_team_strength(u) s) q));
end$$;

revoke all on function endzone_private.endzone_team_tier(numeric),endzone_private.endzone_coach_team_strength(uuid) from public,anon,authenticated;
commit;
