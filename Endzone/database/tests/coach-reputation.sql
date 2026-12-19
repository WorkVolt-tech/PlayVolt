-- Coach reputation (Step 49): built once per coach per settled match from trusted per-player
-- coaching evidence; styles and parity with shared/coachReputation.ts; malformed evidence and
-- no-contests ignored; AI renewal/free-agent asks follow the style; athletes see it in team list.
begin;
insert into auth.users values ('10000000-0000-4000-8000-000000000003') on conflict do nothing;
insert into auth.users values ('10000000-0000-4000-8000-000000000002') on conflict do nothing;
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
select public.endzone_create_career('coach','Coach A','Team A','#123456','QB',1);
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',true);
select public.endzone_create_career('coach','Coach B','Team B','#654321','QB',1);
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000003',true);
select public.endzone_create_career('athlete','Rep Ath','','#123456','QB',1);
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
do $$begin if public.endzone_coach_reputation()->>'style'<>'unknown' then raise exception 'fresh style';end if;end$$;
reset role;
-- One settled match. Home players 1–2 were encouraged (receptive); away players 1–2 reprimanded (resistant).
create function pg_temp.play(m uuid,fm jsonb,extra jsonb default '[]') returns void language plpgsql as $$
declare j jsonb;res jsonb;h1 text;h2 text;a1 text;a2 text;
begin
 j:=endzone_private.endzone_capture_match_rosters(m,'10000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000002');
 h1:=j->'home'->0->>'id';h2:=j->'home'->1->>'id';a1:=j->'away'->0->>'id';a2:=j->'away'->1->>'id';
 res:=jsonb_build_array(
  jsonb_build_object('id',h1,'coaching','{"calm":1,"encourage":1,"warn":0,"reprimand":0,"bench":0,"reinstate":0,"receptive":2,"resistant":0}'::jsonb),
  jsonb_build_object('id',h2,'coaching','{"calm":0,"encourage":1,"warn":0,"reprimand":0,"bench":0,"reinstate":0,"receptive":1,"resistant":0}'::jsonb),
  jsonb_build_object('id',a1,'coaching','{"calm":0,"encourage":0,"warn":0,"reprimand":1,"bench":1,"reinstate":0,"receptive":0,"resistant":2}'::jsonb),
  jsonb_build_object('id',a2,'coaching','{"calm":0,"encourage":0,"warn":0,"reprimand":1,"bench":0,"reinstate":0,"receptive":0,"resistant":1}'::jsonb))||extra;
 perform endzone_private.settle_career_franchises(m,'10000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000002',fm);
 insert into endzone_private.endzone_registered_match_receipts(match_id,final_match,player_results) values(m,fm,res);
 perform endzone_private.endzone_close_match_rosters(m,false);
end$$;
do $$declare fm jsonb:='{"phase":"finished","quarter":4,"seconds":0,"playNumber":80,"score":{"home":21,"away":14}}';
 a uuid:='10000000-0000-4000-8000-000000000001';b uuid:='10000000-0000-4000-8000-000000000002';ra endzone_private.endzone_coach_reputation;rb endzone_private.endzone_coach_reputation;begin
 -- Match 1 also carries malformed evidence on a home player (ignored entirely).
 perform pg_temp.play('40000000-0000-4000-8000-000000000491',fm,
  jsonb_build_array(jsonb_build_object('id','not-a-player','coaching','{"calm":50}'::jsonb)));
 select * into ra from endzone_private.endzone_coach_reputation where coach_user=a;
 select * into rb from endzone_private.endzone_coach_reputation where coach_user=b;
 if (ra.matches,ra.support,ra.strictness,ra.friction,ra.winning)<>(1,3,0,0,1) then raise exception 'home after 1: %',ra;end if;
 if (rb.matches,rb.support,rb.strictness,rb.friction,rb.winning)<>(1,0,3,3,0) then raise exception 'away after 1: %',rb;end if;
 -- Medical no-contest: nothing counts.
 perform pg_temp.play('40000000-0000-4000-8000-000000000492',fm||'{"medicalNoContest":true}');
 if (select matches from endzone_private.endzone_coach_reputation where coach_user=a)<>1 then raise exception 'no-contest counted';end if;
 perform pg_temp.play(('40000000-0000-4000-8000-00000000049'||n)::uuid,fm) from generate_series(3,5) n;
 if endzone_private.endzone_coach_style(a)<>'unknown' then raise exception 'style before 5 matches';end if;
 perform pg_temp.play(('40000000-0000-4000-8000-00000000049'||n)::uuid,fm) from generate_series(6,7) n;
 if endzone_private.endzone_coach_style(a)<>'inspirational' or endzone_private.endzone_coach_style(b)<>'toxic' then raise exception 'styles % %',endzone_private.endzone_coach_style(a),endzone_private.endzone_coach_style(b);end if;
 if endzone_private.endzone_reputation_ask_pct(a)<>-5 or endzone_private.endzone_reputation_ask_pct(b)<>10 then raise exception 'ask pct';end if;
 -- Parity with shared/coachReputation.ts reputationStyle.
 if endzone_private.endzone_reputation_style(row(a,4,30,0,0,9,null,now())::endzone_private.endzone_coach_reputation)<>'unknown'
  or endzone_private.endzone_reputation_style(row(a,6,6,4,0,1,null,now())::endzone_private.endzone_coach_reputation)<>'supportive'
  or endzone_private.endzone_reputation_style(row(a,6,1,4,0,1,null,now())::endzone_private.endzone_coach_reputation)<>'strict'
  or endzone_private.endzone_reputation_style(row(a,8,0,0,0,4.85,null,now())::endzone_private.endzone_coach_reputation)<>'respected'
  or endzone_private.endzone_reputation_style(row(a,6,2,2,1,1,null,now())::endzone_private.endzone_coach_reputation)<>'balanced'
 then raise exception 'style parity';end if;
end$$;
-- AI renewal ask follows reputation: compare Coach B's quote for slot 1 with and without the toxic record.
do $$declare b uuid:='10000000-0000-4000-8000-000000000002';q0 jsonb;q1 jsonb;saved endzone_private.endzone_coach_reputation;begin
 q1:=endzone_private.endzone_ai_salary_quote(b,1);
 select * into saved from endzone_private.endzone_coach_reputation where coach_user=b;
 delete from endzone_private.endzone_coach_reputation where coach_user=b;
 q0:=endzone_private.endzone_ai_salary_quote(b,1);
 insert into endzone_private.endzone_coach_reputation select saved.*;
 if (q1->>'askingCents')::bigint not between (q0->>'askingCents')::bigint*109/100 and (q0->>'askingCents')::bigint*111/100 then raise exception 'renewal ask % vs %',q1->>'askingCents',q0->>'askingCents';end if;
end$$;
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
do $$declare r jsonb:=public.endzone_coach_reputation();begin
 if r->>'style'<>'inspirational' or (r->>'matches')::int<>6 or (r->>'askPct')::int<>-5 then raise exception 'own read %',r;end if;
 begin perform 1 from endzone_private.endzone_coach_reputation;raise exception 'table readable';exception when insufficient_privilege then null;end;
 begin perform endzone_private.endzone_coach_style('10000000-0000-4000-8000-000000000002');raise exception 'internal callable';exception when insufficient_privilege then null;end;
end$$;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000003',true);
do $$declare t jsonb:=public.endzone_recruitment_teams(null);begin
 if (select x->>'reputation' from jsonb_array_elements(t) x where x->>'name'='Team A')<>'inspirational' or (select x->>'reputation' from jsonb_array_elements(t) x where x->>'name'='Team B')<>'toxic' then raise exception 'team list %',t;end if;
 begin perform public.endzone_coach_reputation();raise exception 'athlete read';exception when others then if sqlerrm<>'COACH_REQUIRED' then raise;end if;end;
end$$;
reset role;
rollback;
