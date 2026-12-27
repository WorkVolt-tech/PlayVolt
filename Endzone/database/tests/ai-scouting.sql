-- Step 106: weekly scouting list — generation, what shapes it, signing, stat profile in the match snapshot.
begin;
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',true);
select public.endzone_create_career('coach','Scout Coach','Scout Team','#123456','QB',1);
do $$declare r jsonb;r2 jsonb;p jsonb;begin
 r:=public.endzone_scouting_report();
 if jsonb_array_length(r->'prospects')<>3 or (r->'profile'->>'count')::int<>3 then raise exception 'base list size: %',r->'profile';end if;
 if (r->'profile'->'odds'->>'legendary')::numeric<>0 or (r->'profile'->>'seesGrowth')::boolean then raise exception 'base profile: %',r->'profile';end if;
 r2:=public.endzone_scouting_report();
 if r2->'prospects'<>r->'prospects' then raise exception 'list must stay the same all week';end if;
 for p in select x from jsonb_array_elements(r->'prospects') x loop
  if p->'growth'<>'null'::jsonb then raise exception 'growth hidden without Potential Reader';end if;
  if not ((p->>'rarity')='common' and (p->>'rating')::int between 50 and 62 or (p->>'rarity')='rare' and (p->>'rating')::int between 60 and 70
   or (p->>'rarity')='epic' and (p->>'rating')::int between 68 and 78) then raise exception 'rating outside rarity band: %',p;end if;
  if (p->'stats'->>'speed')::int-(p->>'rating')::int not between -15 and 15 then raise exception 'stats: %',p;end if;
  if (p->>'askingCents')::bigint<1000000 then raise exception 'asking';end if;
 end loop;
end$$;
reset role;
-- Odds: the base coach never sees legendary prospects; scouting, Talent Spotter and the department raise rare/epic.
do $$declare u uuid:='10000000-0000-4000-8000-000000000002';i int;base_rare int:=0;base_leg int:=0;top_rare int:=0;top_epic int:=0;top_leg int:=0;n_top int:=0;pf jsonb;begin
 for i in 1..60 loop
  delete from endzone_private.endzone_scouting_prospects where coach_user=u and signed_at is null;
  perform endzone_private.endzone_ensure_prospects(u);
  select base_rare+count(*) filter(where rarity in('rare','epic','legendary')),base_leg+count(*) filter(where rarity='legendary') into base_rare,base_leg from endzone_private.endzone_scouting_prospects where coach_user=u;
 end loop;
 if base_leg<>0 then raise exception 'legendary for a level-1 coach';end if;
 if base_rare not between 10 and 60 then raise exception 'base rare count % of 180',base_rare;end if;
 update public.endzone_coaches set level=20,attributes=jsonb_set(attributes,'{scouting}','100'),skills=skills||'{"Talent Spotter":3,"International Scout":3,"Hidden Gem":3}'::jsonb where user_id=u;
 insert into endzone_private.endzone_facilities(user_id,facility,level) values(u,'scouting-department',11),(u,'youth-academy',19)
  on conflict (user_id,facility) do update set level=excluded.level;
 pf:=endzone_private.endzone_scouting_profile(u);
 if (pf->>'count')::int<>8 or not (pf->>'seesGrowth')::boolean or (pf->'odds'->>'legendary')::numeric<=0 or (pf->'ageRange'->>1)::int<>23 then raise exception 'top profile: %',pf;end if;
 for i in 1..60 loop
  delete from endzone_private.endzone_scouting_prospects where coach_user=u and signed_at is null;
  perform endzone_private.endzone_ensure_prospects(u);
  select n_top+count(*),top_rare+count(*) filter(where rarity='rare'),top_epic+count(*) filter(where rarity='epic'),top_leg+count(*) filter(where rarity='legendary')
   into n_top,top_rare,top_epic,top_leg from endzone_private.endzone_scouting_prospects where coach_user=u;
 end loop;
 if n_top<>480 or top_leg<5 or top_epic<70 or top_rare+top_epic+top_leg<300 then raise exception 'top odds: % rare % epic % legendary of %',top_rare,top_epic,top_leg,n_top;end if;
 if exists(select 1 from endzone_private.endzone_scouting_prospects where coach_user=u and age>23) then raise exception 'youth academy age';end if;
 if exists(select 1 from endzone_private.endzone_scouting_prospects where coach_user=u and (rarity='legendary' and growth<>'S' or rarity='epic' and growth<>'A' or rarity='rare' and growth<>'B' or rarity='common' and growth not in('C','A'))) then raise exception 'growth by rarity';end if;
 if endzone_private.endzone_ai_point_cost_for(60,'S')<>440 or endzone_private.endzone_ai_point_cost_for(60,null)<>800 or endzone_private.endzone_ai_point_cost_for(60,'B')<>680 then raise exception 'growth cost';end if;
end$$;
-- Signing replaces a computer player at the same position.
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',true);
do $$declare r jsonb;p jsonb;snap jsonb;slot int;wrong int;res jsonb;res2 jsonb;req uuid:=gen_random_uuid();row public.endzone_roster_players%rowtype;begin
 r:=public.endzone_scouting_report();
 if (r->'prospects'->0->>'growth') is null then raise exception 'growth shown with department 11';end if;
 p:=r->'prospects'->0;snap:=public.endzone_roster_snapshot();
 select (x->>'slot')::int into slot from jsonb_array_elements(snap->'players') x where x->>'position'=p->>'position' and not (x->>'human')::boolean order by (x->>'depth')::int desc limit 1;
 select (x->>'slot')::int into wrong from jsonb_array_elements(snap->'players') x where x->>'position'<>p->>'position' limit 1;
 begin perform public.endzone_sign_prospect((p->>'id')::uuid,wrong,(snap->>'revision')::bigint,gen_random_uuid());raise exception 'expected slot check';exception when others then if sqlerrm<>'AI_SLOT_REQUIRED' then raise;end if;end;
 begin perform public.endzone_sign_prospect((p->>'id')::uuid,slot,(snap->>'revision')::bigint+1,gen_random_uuid());raise exception 'expected stale';exception when others then if sqlerrm<>'STALE_ROSTER' then raise;end if;end;
 res:=public.endzone_sign_prospect((p->>'id')::uuid,slot,(snap->>'revision')::bigint,req);
 res2:=public.endzone_sign_prospect((p->>'id')::uuid,slot,(snap->>'revision')::bigint,req);
 if res<>res2 then raise exception 'retry must return the same result';end if;
 begin perform public.endzone_sign_prospect((p->>'id')::uuid,slot,(snap->>'revision')::bigint+1,gen_random_uuid());raise exception 'expected unavailable';exception when others then if sqlerrm<>'PROSPECT_UNAVAILABLE' then raise;end if;end;
 snap:=public.endzone_roster_snapshot();
 select x into p from jsonb_array_elements(snap->'players') x where (x->>'slot')::int=slot;
 if p->>'name'<>res->>'name' or (p->>'rating')::int<>(res->>'rating')::int or p->>'rarity'<>res->>'rarity' or p->'stats' is null or p->'growth' is null or (p->>'xp')::int<>0 then raise exception 'signed player in roster: %',p;end if;
 if not (r->'prospects'->0->>'signed')::boolean and not (public.endzone_scouting_report()->'prospects'->0->>'signed')::boolean then raise exception 'list marks signed';end if;
end$$;
reset role;
do $$declare u uuid:='10000000-0000-4000-8000-000000000002';pr endzone_private.endzone_scouting_prospects%rowtype;age int;j jsonb;x jsonb;begin
 select * into pr from endzone_private.endzone_scouting_prospects where coach_user=u and signed_at is not null;
 if not exists(select 1 from endzone_private.endzone_ai_departure_archive where coach_user=u and reason='prospect_signing') then raise exception 'replaced player archived';end if;
 select ap.debut_age+endzone_private.endzone_current_world_year()-ap.debut_world_year into age from endzone_private.endzone_ai_sponsor_profiles ap where coach_user=u and roster_slot=pr.signed_slot;
 if age<>pr.age then raise exception 'age % vs %',age,pr.age;end if;
 if (select stat_offsets from public.endzone_roster_players where user_id=u and slot=pr.signed_slot)<>pr.stat_offsets then raise exception 'stat profile';end if;
 -- The stat profile travels with the locked match snapshot.
 j:=endzone_private.endzone_capture_roster_team(gen_random_uuid(),u,'home');
 select e into x from jsonb_array_elements(j) e where (e->>'slot')::int=pr.signed_slot;
 if x->'aiStats'<>pr.stat_offsets then raise exception 'capture aiStats: %',x->'aiStats';end if;
 if exists(select 1 from jsonb_array_elements(j) e where (e->>'slot')::int<>pr.signed_slot and e->'aiStats'<>'null'::jsonb) then raise exception 'older players have no profile';end if;
 -- A later identity change (retirement, free agency) drops the profile.
 update public.endzone_roster_players set name='Someone Else' where user_id=u and slot=pr.signed_slot;
 if (select rarity is not null or growth is not null or stat_offsets is not null from public.endzone_roster_players where user_id=u and slot=pr.signed_slot) then raise exception 'identity reset';end if;
 if has_function_privilege('anon','public.endzone_scouting_report()','execute') or has_function_privilege('anon','public.endzone_sign_prospect(uuid,int,bigint,uuid)','execute')
  or has_function_privilege('authenticated','endzone_private.endzone_ensure_prospects(uuid)','execute') or has_table_privilege('authenticated','endzone_private.endzone_scouting_prospects','select') then raise exception 'grants';end if;
 begin perform endzone_private.endzone_valid_ai_stats('{"speed":16,"acceleration":0,"strength":0,"skill":0}');
  if endzone_private.endzone_valid_ai_stats('{"speed":16,"acceleration":0,"strength":0,"skill":0}') then raise exception 'stat bound';end if;end;
end$$;
rollback;
