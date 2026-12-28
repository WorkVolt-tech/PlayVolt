-- Step 118: season draft after a ZoneBowl season.
begin;
insert into auth.users values ('10000000-0000-4000-8000-000000000003'),('10000000-0000-4000-8000-000000000004') on conflict do nothing;
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000003',true);
select public.endzone_create_career('coach','Coach D','Team D','#224466','QB',1);
reset role;
create temp table t_ids(k text primary key,v uuid);
grant all on t_ids to authenticated;

-- Plays a season to the end: p_home_wins = the home team wins every game (the coach is always at home).
create function pg_temp.finish(p_season uuid,p_home_wins boolean) returns void language plpgsql as $$
begin
 for i in 1..12 loop
  exit when (select status from endzone_private.endzone_zb_seasons where season_id=p_season)='complete';
  update endzone_private.endzone_zb_fixtures set status='settled',home_score=case when p_home_wins then 21 else 7 end,away_score=case when p_home_wins then 7 else 21 end,settled_at=clock_timestamp()
   where season_id=p_season and status='scheduled';
  perform endzone_private.endzone_zb_advance(p_season);
 end loop;
 if (select status from endzone_private.endzone_zb_seasons where season_id=p_season)<>'complete' then raise exception 'season did not finish';end if;
end$$;

do $$declare coach uuid:='10000000-0000-4000-8000-000000000003';s uuid;d endzone_private.endzone_drafts%rowtype;r jsonb;n int;begin
 if endzone_private.endzone_draft_odds(1)<>'{"rare":20,"epic":4,"legendary":0.5}'::jsonb or endzone_private.endzone_draft_odds(6)<>'{"rare":45,"epic":19,"legendary":4.0}'::jsonb then raise exception 'odds table %',endzone_private.endzone_draft_odds(6);end if;
 perform set_config('request.jwt.claim.sub',coach::text,true);
 set local role authenticated;
 r:=public.endzone_draft_room();
 if r->'draft'<>'null'::jsonb or jsonb_array_length(r->'rights')<>0 then raise exception 'no draft before a season ends: %',r;end if;
 s:=(public.endzone_zb_start(gen_random_uuid(),6)->>'seasonId')::uuid;
 reset role;
 insert into t_ids values('season1',s);
 perform pg_temp.finish(s,true);
 select * into d from endzone_private.endzone_drafts where season_id=s;
 if not found then raise exception 'draft opens when the season ends';end if;
 insert into t_ids values('draft1',d.draft_id),('taken',(select prospect_id from endzone_private.endzone_draft_picks where draft_id=d.draft_id and pick_no=1));
 -- Champion picks last; the 7 computer teams picked at once, best rating first.
 if d.pick_order[8]<>coach or coach=any(d.pick_order[1:7]) then raise exception 'champion last: %',d.pick_order;end if;
 if d.current_pick<>8 or d.status<>'open' then raise exception 'waits for the coach at pick 8: %',d.current_pick;end if;
 if (select count(*) from endzone_private.endzone_draft_prospects where draft_id=d.draft_id)<>24 then raise exception '24 players';end if;
 if exists(select 1 from endzone_private.endzone_draft_prospects where draft_id=d.draft_id and (age not between 19 and 22
   or rating<case rarity when 'legendary' then 76 when 'epic' then 68 when 'rare' then 60 else 50 end
   or rating>case rarity when 'legendary' then 86 when 'epic' then 78 when 'rare' then 70 else 62 end
   or growth<>case rarity when 'legendary' then 'S' when 'epic' then 'A' when 'rare' then 'B' else 'C' end
   or rookie_cents<>greatest(1000000,endzone_private.endzone_ai_market_salary(position,rating,0)*60/100))) then raise exception 'class shape';end if;
 if (select count(*) from endzone_private.endzone_draft_picks where draft_id=d.draft_id and auto and prospect_id is not null)<>7 then raise exception 'seven computer picks';end if;
 if exists(select 1 from endzone_private.endzone_draft_picks k join endzone_private.endzone_draft_prospects p using(prospect_id)
   where k.draft_id=d.draft_id and p.rating<(select max(q.rating) from endzone_private.endzone_draft_prospects q where q.draft_id=d.draft_id
    and not exists(select 1 from endzone_private.endzone_draft_picks j where j.prospect_id=q.prospect_id and j.pick_no<k.pick_no))) then raise exception 'computer teams take the best rating left';end if;
 if not exists(select 1 from endzone_private.endzone_career_notifications where recipient_user=coach and kind='draft_open' and payload->>'league'='Elite' and (payload->>'pick')::int=8) then raise exception 'draft notice';end if;
end$$;

-- The coach picks the lowest-rated player left (his choice), then passes his second pick.
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000003',true);
do $$declare r jsonb;low uuid;q uuid:=gen_random_uuid();d uuid:=(select v from t_ids where k='draft1');res jsonb;begin
 r:=public.endzone_draft_room();
 if not (r->'draft'->>'onClock')::boolean or jsonb_array_length(r->'draft'->'available')<>17 or jsonb_array_length(r->'draft'->'picks')<>16
  or r->'draft'->>'leagueName'<>'Elite' or (r->'draft'->'picks'->0->>'mine')::boolean or not (r->'draft'->'picks'->7->>'mine')::boolean then raise exception 'room on the clock: %',r->'draft';end if;
 if r->>'seesGrowth'<>'false' or r->'draft'->'available'->0->'growth'<>'null'::jsonb then raise exception 'growth hidden without Potential Reader/Draft Master';end if;
 low:=(r->'draft'->'available'->16->>'id')::uuid;
 begin perform public.endzone_draft_pick(d,(select v from t_ids where k='taken'),gen_random_uuid());raise exception 'expected unavailable';
 exception when others then if sqlerrm<>'PROSPECT_UNAVAILABLE' then raise;end if;end;
 res:=public.endzone_draft_pick(d,low,q);
 if (res->>'pick')::int<>8 then raise exception 'pick 8';end if;
 if public.endzone_draft_pick(d,low,q)<>res then raise exception 'retry returns the same pick';end if;
 begin perform public.endzone_draft_pick(d,null,q);raise exception 'expected conflict';exception when others then if sqlerrm<>'REQUEST_CONFLICT' then raise;end if;end;
 r:=public.endzone_draft_room();
 if (r->'draft'->>'currentPick')::int<>16 or not (r->'draft'->>'onClock')::boolean then raise exception 'round 2 computer picks made, back to the coach at 16: %',r->'draft'->>'currentPick';end if;
 perform public.endzone_draft_pick(d,null,gen_random_uuid());
 r:=public.endzone_draft_room();
 if r->'draft'->>'status'<>'complete' or not (r->'draft'->'picks'->15->>'passed')::boolean or jsonb_array_length(r->'draft'->'available')<>9 then raise exception 'complete after the pass: %',r->'draft';end if;
 begin perform public.endzone_draft_pick(d,null,gen_random_uuid());raise exception 'expected not your pick';exception when others then if sqlerrm<>'NOT_YOUR_PICK' then raise;end if;end;
 if jsonb_array_length(r->'rights')<>1 or (r->'rights'->0->>'id')::uuid<>low or (r->'rights'->0->>'pick')::int<>8 then raise exception 'one drafted player: %',r->'rights';end if;
 insert into t_ids values('low',low);
end$$;
reset role;

-- Draft Master shows growth.
update public.endzone_coaches set skills=coalesce(skills,'{}'::jsonb)||'{"Draft Master":1}' where user_id='10000000-0000-4000-8000-000000000003';
set local role authenticated;
do $$declare r jsonb;begin
 r:=public.endzone_draft_room();
 if r->>'seesGrowth'<>'true' or r->'rights'->0->>'growth' is null then raise exception 'Draft Master shows growth';end if;
end$$;
reset role;

-- Signing: same rules as a scouted player, at the rookie salary.
do $$declare coach uuid:='10000000-0000-4000-8000-000000000003';p endzone_private.endzone_draft_prospects%rowtype;sl int;wrong int;rev bigint;q uuid:=gen_random_uuid();res jsonb;old text;begin
 select * into p from endzone_private.endzone_draft_prospects where prospect_id=(select v from t_ids where k='low');
 select r.slot,r.name into sl,old from public.endzone_roster_players r where r.user_id=coach and r.position=p.position order by r.depth desc limit 1;
 select r.slot into wrong from public.endzone_roster_players r where r.user_id=coach and r.position<>p.position limit 1;
 select roster_revision into rev from public.endzone_franchises where user_id=coach;
 perform set_config('request.jwt.claim.sub',coach::text,true);
 set local role authenticated;
 begin perform public.endzone_sign_draftee(p.prospect_id,wrong,rev,gen_random_uuid());raise exception 'expected slot';exception when others then if sqlerrm<>'AI_SLOT_REQUIRED' then raise;end if;end;
 begin perform public.endzone_sign_draftee(p.prospect_id,sl,rev+1,gen_random_uuid());raise exception 'expected stale';exception when others then if sqlerrm<>'STALE_ROSTER' then raise;end if;end;
 res:=public.endzone_sign_draftee(p.prospect_id,sl,rev,q);
 if public.endzone_sign_draftee(p.prospect_id,sl,rev,q)<>res then raise exception 'idempotent';end if;
 if jsonb_array_length(public.endzone_draft_room()->'rights')<>0 then raise exception 'signed player leaves the rights list';end if;
 begin perform public.endzone_release_draftee(p.prospect_id);raise exception 'expected unavailable';exception when others then if sqlerrm<>'PROSPECT_UNAVAILABLE' then raise;end if;end;
 reset role;
 if not exists(select 1 from public.endzone_roster_players where user_id=coach and slot=sl and name=p.name and rating=p.rating and salary_cents=p.rookie_cents
   and rarity=p.rarity and growth=p.growth and stat_offsets=p.stat_offsets) then raise exception 'drafted player on the roster';end if;
 if (select roster_revision from public.endzone_franchises where user_id=coach)<>rev+1 then raise exception 'revision';end if;
 if not exists(select 1 from endzone_private.endzone_ai_departure_archive where coach_user=coach and reason='draft_signing' and roster_slot=sl) then raise exception 'archive reason';end if;
 if (select debut_age from endzone_private.endzone_ai_sponsor_profiles where coach_user=coach and roster_slot=sl)<>p.age then raise exception 'rookie age';end if;
end$$;

-- A losing season: the coach picks first. Starting the next draft finishes his open one for him.
do $$declare coach uuid:='10000000-0000-4000-8000-000000000003';s uuid;s3 uuid;d endzone_private.endzone_drafts%rowtype;r jsonb;rights int;begin
 perform set_config('request.jwt.claim.sub',coach::text,true);
 set local role authenticated;
 s:=(public.endzone_zb_start(gen_random_uuid(),3)->>'seasonId')::uuid;
 reset role;
 perform pg_temp.finish(s,false);
 select * into d from endzone_private.endzone_drafts where season_id=s;
 if d.pick_order[1]<>coach or d.current_pick<>1 then raise exception 'last place picks first: % %',d.pick_order,d.current_pick;end if;
 if exists(select 1 from endzone_private.endzone_draft_picks where draft_id=d.draft_id) then raise exception 'nothing picked before him';end if;
 set local role authenticated;
 s3:=(public.endzone_zb_start(gen_random_uuid(),3)->>'seasonId')::uuid;
 reset role;
 perform pg_temp.finish(s3,false);
 select * into d from endzone_private.endzone_drafts where season_id=s;
 if d.status<>'complete' or (select count(*) from endzone_private.endzone_draft_picks where draft_id=d.draft_id and team_id=coach and auto and prospect_id is not null)<>2 then raise exception 'old draft finished for him';end if;
 if (select count(*) from endzone_private.endzone_drafts where coach_user=coach and status='open')<>1 then raise exception 'one open draft';end if;
 set local role authenticated;
 r:=public.endzone_draft_room();
 if (r->'draft'->>'id')::uuid=d.draft_id or not (r->'draft'->>'onClock')::boolean then raise exception 'room shows the newest draft';end if;
 rights:=jsonb_array_length(r->'rights');
 if rights<>2 then raise exception 'two auto-picked rights: %',rights;end if;
 perform public.endzone_release_draftee((r->'rights'->0->>'id')::uuid);
 if jsonb_array_length(public.endzone_draft_room()->'rights')<>1 then raise exception 'released';end if;
 begin perform public.endzone_release_draftee((r->'rights'->0->>'id')::uuid);raise exception 'expected unavailable';exception when others then if sqlerrm<>'PROSPECT_UNAVAILABLE' then raise;end if;end;
 reset role;
end$$;

-- Another coach sees none of it.
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000004',true);
select public.endzone_create_career('coach','Coach E','Team E','#664422','QB',1);
do $$declare r jsonb;begin
 r:=public.endzone_draft_room();
 if r->'draft'<>'null'::jsonb or jsonb_array_length(r->'rights')<>0 then raise exception 'private';end if;
 begin perform public.endzone_draft_pick((select v from t_ids where k='draft1'),null,gen_random_uuid());raise exception 'expected unavailable';exception when others then if sqlerrm<>'DRAFT_UNAVAILABLE' then raise;end if;end;
 begin perform public.endzone_sign_draftee((select v from t_ids where k='low'),1,0,gen_random_uuid());raise exception 'expected unavailable';exception when others then if sqlerrm<>'PROSPECT_UNAVAILABLE' then raise;end if;end;
end$$;
reset role;

do $$begin
 if has_function_privilege('anon','public.endzone_draft_room()','execute') or has_function_privilege('authenticated','endzone_private.endzone_draft_run(uuid,boolean)','execute')
  or has_function_privilege('authenticated','endzone_private.endzone_draft_class(uuid,integer)','execute') or not has_function_privilege('authenticated','public.endzone_sign_draftee(uuid,integer,bigint,uuid)','execute')
  or has_table_privilege('authenticated','endzone_private.endzone_draft_prospects','select') then raise exception 'grants';end if;
end$$;
rollback;
