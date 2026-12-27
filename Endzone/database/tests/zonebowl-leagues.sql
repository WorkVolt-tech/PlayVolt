-- Step 111: six leagues, opponents from the league's tiers, eligibility by team tier, rewards scaled by league,
-- 40 computer teams (8 at tier 1 and tier 8, 4 at tiers 2–7).
begin;
do $$begin
 if (select count(*) from endzone_private.endzone_cpu_teams)<>40 or (select count(*) from endzone_private.endzone_cpu_teams where tier=1)<>8 or (select count(*) from endzone_private.endzone_cpu_teams where tier=8)<>8
  or exists(select tier from endzone_private.endzone_cpu_teams where tier between 2 and 7 group by tier having count(*)<>4) then raise exception 'team counts';end if;
 if endzone_private.endzone_zb_league_tiers(1)<>array[1,1] or endzone_private.endzone_zb_league_tiers(5)<>array[7,8] or endzone_private.endzone_zb_league_tiers(6)<>array[8,8]
  or endzone_private.endzone_zb_league_name(4)<>'Gold' or endzone_private.endzone_zb_league_multiplier(6)<>3 then raise exception 'league table';end if;
end$$;
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',true);
select public.endzone_create_career('coach','Coach B','Team B','#123456','QB',1);
reset role;
do $$declare coach uuid:='10000000-0000-4000-8000-000000000002';s uuid;l int;o jsonb;begin
 -- A fresh starting roster is tier 3 and may enter every league; each picks its 7 opponents from its own tiers.
 if endzone_private.endzone_team_tier(endzone_private.endzone_coach_team_strength(coach))<>3 then raise exception 'starting roster tier 3';end if;
 for l in 1..6 loop
  perform set_config('request.jwt.claim.sub',coach::text,true);
  set local role authenticated;
  s:=(public.endzone_zb_start(gen_random_uuid(),l)->>'seasonId')::uuid;
  o:=public.endzone_zb_overview();
  if (o->'season'->>'league')::int<>l or o->'season'->>'leagueName'<>(array['Development','Bronze','Silver','Gold','Platinum','Elite'])[l] or jsonb_array_length(o->'leagues')<>6 then raise exception 'overview league %',l;end if;
  perform public.endzone_zb_abandon(s);
  reset role;
  if exists(select 1 from endzone_private.endzone_cpu_teams c,endzone_private.endzone_zb_seasons z where z.season_id=s and c.team_id=any(z.teams)
   and c.tier not between (endzone_private.endzone_zb_league_tiers(l))[1] and (endzone_private.endzone_zb_league_tiers(l))[2]) then raise exception 'league % opponents outside its tiers',l;end if;
  if (select cardinality(teams) from endzone_private.endzone_zb_seasons where season_id=s)<>7 then raise exception 'seven';end if;
 end loop;
 -- A strong team can't enter a league whose top tier is more than one below it; Elite is always open.
 update public.endzone_roster_players set rating=90 where user_id=coach;
 if endzone_private.endzone_team_tier(endzone_private.endzone_coach_team_strength(coach))<>10 then raise exception 'tier 10 roster';end if;
 set local role authenticated;
 o:=public.endzone_zb_overview();
 if (select count(*) from jsonb_array_elements(o->'leagues') x where (x->>'open')::boolean)<>2 or not (o->'leagues'->5->>'open')::boolean or not (o->'leagues'->4->>'open')::boolean then raise exception 'tier 10: Platinum and Elite';end if;
 begin perform public.endzone_zb_start(gen_random_uuid(),4);raise exception 'expected too low';exception when others then if sqlerrm<>'LEAGUE_TOO_LOW' then raise;end if;end;
 begin perform public.endzone_zb_start(gen_random_uuid(),7);raise exception 'expected invalid';exception when others then if sqlerrm<>'INVALID_REQUEST' then raise;end if;end;
 s:=(public.endzone_zb_start(gen_random_uuid(),6)->>'seasonId')::uuid;
 reset role;
 -- Elite champion: rewards ×3.
 update endzone_private.endzone_zb_fixtures set status='settled',home_score=21,away_score=7,settled_at=clock_timestamp() where season_id=s;
 perform endzone_private.endzone_zb_advance(s);
 update endzone_private.endzone_zb_fixtures set status='settled',home_score=21,away_score=7,settled_at=clock_timestamp() where season_id=s and status='scheduled';
 perform endzone_private.endzone_zb_advance(s);
 update endzone_private.endzone_zb_fixtures set status='settled',home_score=21,away_score=7,settled_at=clock_timestamp() where season_id=s and status='scheduled';
 perform endzone_private.endzone_zb_advance(s);
 if (select status from endzone_private.endzone_zb_seasons where season_id=s)<>'complete' or (select champion from endzone_private.endzone_zb_seasons where season_id=s)<>coach then raise exception 'coach wins as home team every time';end if;
 if (select (awards->>'prizeCents')::bigint from endzone_private.endzone_zb_seasons where season_id=s)<>600000000 or (select (awards->>'coachXp')::int from endzone_private.endzone_zb_seasons where season_id=s)<>9000 then raise exception 'Elite ×3';end if;
end$$;
rollback;
