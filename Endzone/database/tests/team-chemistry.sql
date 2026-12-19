-- Team chemistry (Step 50): once per team per settled match from trusted plays; continuity,
-- leaders, disruptors and results; first match only applies the result; no-contests skipped;
-- next snapshot carries it; parity with shared/chemistry.ts; coach-only read.
begin;
insert into auth.users values ('10000000-0000-4000-8000-000000000003') on conflict do nothing;
insert into auth.users values ('10000000-0000-4000-8000-000000000002') on conflict do nothing;
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
select public.endzone_create_career('coach','Coach A','Team A','#123456','QB',1);
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',true);
select public.endzone_create_career('coach','Coach B','Team B','#654321','QB',1);
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000003',true);
select public.endzone_create_career('athlete','Chem Ath','','#123456','QB',1);
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
do $$begin if public.endzone_team_chemistry()<>'{"chemistry":50,"matches":0,"coreSize":0,"bonus":0}'::jsonb then raise exception 'fresh read';end if;end$$;
reset role;
-- p_rotate: home players at even positions in the snapshot sit out (0 plays).
create function pg_temp.play(m uuid,fm jsonb,p_rotate boolean default false) returns jsonb language plpgsql as $$
declare j jsonb;res jsonb;
begin
 j:=endzone_private.endzone_capture_match_rosters(m,'10000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000002');
 select jsonb_agg(jsonb_build_object('id',x->>'id','plays',case when p_rotate and s='home' and n%2=0 then 0 else 30 end)) into res
 from (select x,'home' s,n from jsonb_array_elements(j->'home') with ordinality t(x,n) union all select x,'away',n from jsonb_array_elements(j->'away') with ordinality t(x,n)) q;
 perform endzone_private.settle_career_franchises(m,'10000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000002',fm);
 insert into endzone_private.endzone_registered_match_receipts(match_id,final_match,player_results) values(m,fm,res);
 perform endzone_private.endzone_close_match_rosters(m,false);
 return j;
end$$;
create function pg_temp.leaders(j jsonb,side text) returns int language sql as $$
 select count(*)::int from jsonb_array_elements(j->side) x where (endzone_private.endzone_player_personality(case when x->>'contractId' is null then 'ai' else 'athlete' end,
  coalesce((x->>'athleteUser')::uuid,(x->>'rosterUser')::uuid),coalesce((x->>'athleteSlot')::int,(x->>'slot')::int))->>'leadership')::int>=85
$$;
do $$declare fm jsonb:='{"phase":"finished","quarter":4,"seconds":0,"playNumber":80,"score":{"home":21,"away":14}}';
 a uuid:='10000000-0000-4000-8000-000000000001';b uuid:='10000000-0000-4000-8000-000000000002';j jsonb;expected int;core int;begin
 -- First match: no lineup history, only the result: home 51, away 49.
 j:=pg_temp.play('40000000-0000-4000-8000-000000000501',fm);
 if j->'chemistry' is distinct from '{"home":50,"away":50}'::jsonb then raise exception 'first snapshot %',j->'chemistry';end if;
 if (select chemistry from endzone_private.endzone_team_chemistry where coach_user=a)<>51 or (select chemistry from endzone_private.endzone_team_chemistry where coach_user=b)<>49 then raise exception 'first match';end if;
 core:=(select cardinality(last_core) from endzone_private.endzone_team_chemistry where coach_user=a);
 if core<>jsonb_array_length(j->'home') then raise exception 'core size %',core;end if;
 -- No-contest: nothing.
 perform pg_temp.play('40000000-0000-4000-8000-000000000502',fm||'{"medicalNoContest":true}');
 if (select matches from endzone_private.endzone_team_chemistry where coach_user=a)<>1 then raise exception 'no-contest counted';end if;
 -- Same lineup again: full continuity. Snapshot carries 51/49.
 j:=pg_temp.play('40000000-0000-4000-8000-000000000503',fm);
 if j->'chemistry' is distinct from '{"home":51,"away":49}'::jsonb then raise exception 'snapshot carries %',j->'chemistry';end if;
 expected:=round(51*0.75+least(100,80+least(3,pg_temp.leaders(j,'home')))*0.25+1);
 if (select chemistry from endzone_private.endzone_team_chemistry where coach_user=a)<>expected then raise exception 'continuity % vs %',(select chemistry from endzone_private.endzone_team_chemistry where coach_user=a),expected;end if;
 -- Heavy rotation for the home side: about half the core changes → lower target.
 perform pg_temp.play('40000000-0000-4000-8000-000000000504',fm,true);
 if (select cardinality(last_core) from endzone_private.endzone_team_chemistry where coach_user=a)<>core-core/2 then raise exception 'rotated core';end if;
 -- Parity with shared/chemistry.ts.
 if endzone_private.endzone_next_chemistry(50,22,22,true,2,0,'tie')<>58 or endzone_private.endzone_next_chemistry(50,22,22,true,2,0,'win')<>59
  or endzone_private.endzone_next_chemistry(50,22,0,true,2,0,'loss')<>45 or endzone_private.endzone_next_chemistry(50,22,22,false,2,0,'win')<>51
  or endzone_private.endzone_next_chemistry(50,22,11,true,9,9,'tie')<>51 then raise exception 'parity';end if;
 if endzone_private.endzone_chemistry_bonus(0)<>-2 or endzone_private.endzone_chemistry_bonus(43)<>-1 or endzone_private.endzone_chemistry_bonus(44)<>0
  or endzone_private.endzone_chemistry_bonus(62)<>1 or endzone_private.endzone_chemistry_bonus(80)<>3 or endzone_private.endzone_chemistry_bonus(100)<>3 then raise exception 'bonus parity';end if;
end$$;
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
do $$begin
 if (public.endzone_team_chemistry()->>'matches')::int<>3 then raise exception 'own read matches';end if;
 begin perform 1 from endzone_private.endzone_team_chemistry;raise exception 'table readable';exception when insufficient_privilege then null;end;
end$$;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000003',true);
do $$begin begin perform public.endzone_team_chemistry();raise exception 'athlete read';exception when others then if sqlerrm<>'COACH_REQUIRED' then raise;end if;end;end$$;
reset role;
rollback;
