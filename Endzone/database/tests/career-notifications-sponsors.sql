-- Inbox part 2: team gear consent, sponsors, bonuses, expiry, lifestyle deals and schedules.
begin;
insert into auth.users values ('10000000-0000-4000-8000-000000000003');
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',true);
select public.endzone_create_career('coach','Coach B','Team B','#123456','QB',1);
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000003',true);
select public.endzone_create_career('coach','Coach C','Team C','#123456','QB',1);
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
select public.endzone_create_career('athlete','Player A','','#123456','QB',1);
select public.endzone_list_free_agent(1,100000000,true);
select public.endzone_apply_team(1,(select (x->>'teamId')::uuid from jsonb_array_elements(public.endzone_recruitment_teams(null)) x where x->>'name'='Team B'),'c1000000-0000-4000-8000-000000000001');
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',true);
select public.endzone_propose_contract('c1000000-0000-4000-8000-000000000001','c2000000-0000-4000-8000-000000000001',0,120000000,3,20000000,'starter');
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
select public.endzone_respond_contract('c1000000-0000-4000-8000-000000000001','c2000000-0000-4000-8000-000000000001','agree');
select public.endzone_sign_contract('c1000000-0000-4000-8000-000000000001','c2000000-0000-4000-8000-000000000001');
-- Team sponsor, then a gear offer to the contracted athlete.
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',true);
select public.endzone_accept_sponsor(0,'a6000000-0000-4000-8000-000000000001','ironfield',2500000,null);
select public.endzone_offer_team_gear('a6000000-0000-4000-8000-000000000002','c2000000-0000-4000-8000-000000000001','ironfield-gloves');
select public.endzone_offer_team_gear('a6000000-0000-4000-8000-000000000002','c2000000-0000-4000-8000-000000000001','ironfield-gloves');
do $$declare j jsonb;begin
 j:=public.endzone_career_inbox(null,false);
 if exists(select 1 from jsonb_array_elements(j->'items') x where x->>'kind' in('gear_offer','gear_offer_status')) then raise exception 'coach received own gear offer';end if;
 if (select count(*) from jsonb_array_elements(j->'items') x where x->>'kind'='sponsor_signed' and x->'payload'->>'brand'='ironfield' and (x->'payload'->>'slot')::int=0 and (x->'payload'->>'cashCents')::bigint=2500000)<>1 then raise exception 'team sponsor notice';end if;
end$$;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
do $$declare j jsonb;o jsonb;begin
 j:=public.endzone_career_inbox(null,false);
 select x into o from jsonb_array_elements(j->'items') x where x->>'kind'='gear_offer';
 if (select count(*) from jsonb_array_elements(j->'items') x where x->>'kind'='gear_offer')<>1 then raise exception 'gear offer count';end if;
 if o->'payload'->>'gearId'<>'ironfield-gloves' or o->'payload'->>'team'<>'Team B' or o->'payload'->>'name'<>'Player A' or (o->'payload'->>'slot')::int<>1 or o->>'readAt' is not null then raise exception 'gear offer payload %',o;end if;
 perform public.endzone_respond_team_gear(1,'a6000000-0000-4000-8000-000000000002',true);
 perform public.endzone_respond_team_gear(1,'a6000000-0000-4000-8000-000000000002',true);
 -- Personal sponsor for the athlete slot.
 select x into o from jsonb_array_elements(public.endzone_sponsor_snapshot(1)->'offers') x where x->>'brand'='ironfield';
 perform public.endzone_accept_sponsor(1,'a6000000-0000-4000-8000-000000000003','ironfield',(o->>'cashCents')::bigint,o->>'giftId');
 j:=public.endzone_career_inbox(null,false);
 if (select count(*) from jsonb_array_elements(j->'items') x where x->>'kind'='sponsor_signed' and (x->'payload'->>'slot')::int=1 and x->'payload'->>'name'='Player A' and x->'payload'->>'giftId' is not distinct from o->>'giftId')<>1 then raise exception 'athlete sponsor notice %',j;end if;
 if exists(select 1 from jsonb_array_elements(j->'items') x where x->>'kind'='sponsor_signed' and (x->'payload'->>'slot')::int=0) then raise exception 'team sponsor leaked to athlete';end if;
end$$;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',true);
do $$declare j jsonb;begin
 j:=public.endzone_career_inbox(null,false);
 if (select count(*) from jsonb_array_elements(j->'items') x where x->>'kind'='gear_offer_status' and x->'payload'->>'status'='accepted' and x->'payload'->>'name'='Player A')<>1 then raise exception 'gear status to coach %',j;end if;
end$$;
-- Expired incomplete athlete objective: one notice on release, none on repeat maintenance.
reset role;
update endzone_private.endzone_sponsor_contracts set starts_at=now()-interval '31 days',ends_at=now()-interval '1 day' where user_id='10000000-0000-4000-8000-000000000001' and subject_slot=1;
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
select public.endzone_refresh_sponsors(1);
select public.endzone_refresh_sponsors(1);
do $$declare j jsonb;begin
 j:=public.endzone_career_inbox(null,false);
 if (select count(*) from jsonb_array_elements(j->'items') x where x->>'kind'='sponsor_expired' and x->'payload'->>'brand'='ironfield' and (x->'payload'->>'target')::int>0)<>1 then raise exception 'sponsor expiry notice %',j;end if;
end$$;
-- League schedule: one notice per franchise per season; verified match; sponsor bonus.
reset role;
insert into endzone_private.endzone_world_years(year_no,starts_at,ends_at) values(1,now()-interval '1 hour',now()+interval '1 day') on conflict do nothing;
do $$
declare u uuid:='10000000-0000-4000-8000-000000000002';v uuid:='10000000-0000-4000-8000-000000000003';m uuid:=gen_random_uuid();m2 uuid:=gen_random_uuid();s uuid:=gen_random_uuid();c uuid;
 f jsonb:='{"phase":"finished","quarter":4,"seconds":0,"playNumber":80,"score":{"home":21,"away":14}}';
begin
 perform set_config('request.jwt.claim.sub',u::text,true);
 perform endzone_private.endzone_create_league_season(s,'Inbox season',jsonb_build_array(
  jsonb_build_object('matchId',m,'round',1,'notBefore',now(),'homeUser',u,'awayUser',v),
  jsonb_build_object('matchId',m2,'round',2,'notBefore',now()+interval '1 hour','homeUser',v,'awayUser',u)));
 if (select count(*) from endzone_private.endzone_career_notifications where kind='season_scheduled')<>2 then raise exception 'season notice count';end if;
 if exists(select 1 from endzone_private.endzone_career_notifications where kind='season_scheduled' and recipient_user='10000000-0000-4000-8000-000000000001') then raise exception 'athlete got franchise schedule';end if;
 if exists(select 1 from endzone_private.endzone_career_notifications where kind='season_scheduled' and (payload->>'season'<>'Inbox season' or (payload->>'fixtures')::int<>2)) then raise exception 'season payload';end if;
 perform endzone_private.endzone_capture_match_rosters(m,u,v);
 perform endzone_private.settle_career_franchises(m,u,v,f);
 insert into endzone_private.endzone_registered_match_receipts(match_id,final_match,player_results) values(m,f,'[]');
 select contract_id into c from endzone_private.endzone_sponsor_contracts where user_id=u and subject_slot=0;
 insert into endzone_private.endzone_sponsor_bonus_payments(contract_id,match_id,amount_cents,balance_after_cents) values(c,m,1250000,1);
 if (select count(*) from endzone_private.endzone_career_notifications where kind='sponsor_bonus' and recipient_user=u and (payload->>'amountCents')::bigint=1250000 and payload->>'brand'='ironfield')<>1 then raise exception 'sponsor bonus notice';end if;
end$$;
-- Lifestyle sponsor (fixture mirrors athlete-economy: verified match count, never a client grant).
update public.endzone_athletes set level=5 where user_id='10000000-0000-4000-8000-000000000001' and slot=1;
insert into endzone_private.endzone_athlete_behavior(user_id,slot,progress)
 values('10000000-0000-4000-8000-000000000001',1,'{"disciplineBonus":0,"composureBonus":0,"professionalism":50,"matches":3}')
 on conflict(user_id,slot) do update set progress=excluded.progress;
set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
do $$declare j jsonb;o jsonb;begin
 select x into o from jsonb_array_elements(public.endzone_lifestyle_sponsor_snapshot(1)->'offers') x where x->>'brand'='motori';
 perform public.endzone_accept_lifestyle_sponsor(1,'a6000000-0000-4000-8000-000000000004','motori',(o->>'cashCents')::bigint,o->>'giftId',coalesce((o->>'giftValueCents')::bigint,0));
 j:=public.endzone_career_inbox(null,false);
 if (select count(*) from jsonb_array_elements(j->'items') x where x->>'kind'='lifestyle_signed' and x->'payload'->>'brand'='motori' and x->'payload'->>'name'='Player A')<>1 then raise exception 'lifestyle notice %',j;end if;
 -- Unread filter and mark-all still cover the new kinds.
 if (j->>'unreadCount')::int<4 then raise exception 'unread count';end if;
 perform public.endzone_mark_career_notifications_read(null,true);
end$$;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
do $$begin
 if (public.endzone_career_inbox(null,true)->>'unreadCount')::int<>0 then raise exception 'mark all';end if;
end$$;
-- Coach C was never involved: nothing from these sources.
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000003',true);
do $$declare j jsonb;begin
 j:=public.endzone_career_inbox(null,false);
 if exists(select 1 from jsonb_array_elements(j->'items') x where x->>'kind' in('gear_offer','gear_offer_status','sponsor_signed','sponsor_bonus','sponsor_expired','lifestyle_signed')) then raise exception 'cross-account leak %',j;end if;
 if (select count(*) from jsonb_array_elements(j->'items') x where x->>'kind'='season_scheduled' and (x->'payload'->>'fixtures')::int=2)<>1 then raise exception 'away schedule notice %',j;end if;
end$$;
reset role;
do $$begin
 if has_function_privilege('authenticated','endzone_private.endzone_career_notification_sponsor_trigger()','execute') or has_function_privilege('anon','endzone_private.endzone_career_notification_sponsor_trigger()','execute') or has_function_privilege('authenticated','endzone_private.endzone_career_notification_season_trigger()','execute') then raise exception 'unsafe trigger grant';end if;
end$$;
rollback;
