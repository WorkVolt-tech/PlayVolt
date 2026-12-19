-- Negotiated AI free agency and privacy-safe scouting. Staged only.
begin;
create table endzone_private.endzone_ai_free_agent_offers(
 request_id uuid primary key,coach_user uuid not null references public.endzone_franchises(user_id) on delete cascade,
 departure_id uuid not null,world_year int not null,roster_slot int not null check(roster_slot between 1 and 53),
 roster_revision bigint not null,asking_cents bigint not null,offer_cents bigint not null,
 result jsonb not null,created_at timestamptz not null default clock_timestamp()
);
create index endzone_ai_offer_history on endzone_private.endzone_ai_free_agent_offers(coach_user,departure_id,world_year,created_at desc);
alter table endzone_private.endzone_ai_free_agent_offers enable row level security;
revoke all on endzone_private.endzone_ai_free_agent_offers from public,anon,authenticated;
-- Scouting hook (Step 43): 0 here; facilities-staging.sql replaces it with the calling
-- coach's scouting-department discount. Every quote, offer and signing runs inside the same
-- coach's request, so they all see the same discounted asking price.
create function endzone_private.endzone_scouting_discount_pct() returns int
language sql stable security definer set search_path='' as $$select 0$$;
revoke all on function endzone_private.endzone_scouting_discount_pct() from public,anon,authenticated;
create or replace function endzone_private.endzone_ai_free_agent_quote(r endzone_private.endzone_ai_departure_archive) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare yr int:=endzone_private.endzone_current_world_year();age_no int;market bigint;ask bigint;personality text;reason text;
begin
 age_no:=(r.legacy->>'debutAge')::int+yr-(r.legacy->>'debutYear')::int;
 personality:=endzone_private.endzone_ai_personality(r.identity_id);
 market:=endzone_private.endzone_ai_market_salary(r.legacy->>'position',(r.legacy->>'rating')::int,(r.legacy->>'gamesPlayed')::int);
 ask:=greatest(1000000,market*(case when age_no>=38 then 80 when age_no>=35 then 90 else 100 end)*(case personality when 'flashy' then 110 when 'materialistic' then 110 when 'ambitious' then 105 when 'humble' then 95 when 'family-oriented' then 97 else 100 end)/10000);
 ask:=least(35000000000,((ask+99)/100)*100);
 ask:=greatest(1000000,((ask*(100-endzone_private.endzone_scouting_discount_pct())/100+99)/100)*100);
 ask:=greatest(1000000,((ask*(100+endzone_private.endzone_reputation_ask_pct(auth.uid()))/100+99)/100)*100);
 if r.signed_at is not null or exists(select 1 from endzone_private.endzone_ai_sponsor_profiles where identity_id=r.identity_id) or exists(select 1 from endzone_private.endzone_ai_retirement_archive where identity_id=r.identity_id) then reason:='AI_UNAVAILABLE';
 elsif endzone_private.endzone_ai_wants_retirement(r.identity_id,age_no,yr) then reason:='WANTS_RETIREMENT';end if;
 return jsonb_build_object('departureId',r.departure_id,'identityId',r.identity_id,'name',r.legacy->>'name','position',r.legacy->>'position','rating',(r.legacy->>'rating')::int,'age',age_no,'gamesPlayed',(r.legacy->>'gamesPlayed')::int,'askingCents',ask,'marketCents',market,'verifiedGames',coalesce((r.legacy->>'verifiedGames')::int,0),'totalPlays',coalesce((r.legacy->>'totalPlays')::bigint,0),'eligible',reason is null,'reason',reason);
end$$;

create function endzone_private.endzone_sign_ai_free_agent_core(p_departure uuid,p_slot int,p_revision bigint,p_salary bigint,p_request uuid,p_quoted_asking bigint) returns jsonb
language plpgsql security definer set search_path='' as $$
declare u uuid:=endzone_private.recruitment_account();f public.endzone_franchises%rowtype;dst public.endzone_roster_players%rowtype;
 r endzone_private.endzone_ai_departure_archive%rowtype;a endzone_private.endzone_ai_sponsor_profiles%rowtype;prior endzone_private.endzone_ai_free_agent_signings%rowtype;
 q jsonb;result jsonb;payroll bigint;ai_total bigint;reserves bigint;restore_cap bigint;restore_cash bigint;year_no int;h jsonb;asset_count int;
begin
 if p_departure is null or p_slot is null or p_slot not between 1 and 53 or p_revision is null or p_revision<0 or p_salary is null or p_salary not between 1000000 and 35000000000 or p_request is null then raise exception 'INVALID_SIGNING';end if;
 perform pg_catalog.pg_advisory_xact_lock(199027191,1);
 select * into f from public.endzone_franchises where user_id=u for update;
 if not found then raise exception 'FRANCHISE_REQUIRED';end if;
 select * into prior from endzone_private.endzone_ai_free_agent_signings where request_id=p_request;
 if found then
  if prior.coach_user<>u or prior.departure_id<>p_departure or prior.roster_slot<>p_slot or prior.previous_revision<>p_revision or prior.salary_cents<>p_salary then raise exception 'REQUEST_CONFLICT';end if;
  return prior.result;
 end if;
 if f.roster_revision<>p_revision then raise exception 'STALE_ROSTER';end if;
 if exists(select 1 from endzone_private.endzone_match_roster_locks where franchise_user=u) then raise exception 'ROSTER_LOCKED';end if;
 if exists(select 1 from endzone_private.endzone_season_fixtures x where u in(x.home_user,x.away_user) and not exists(select 1 from endzone_private.endzone_league_rollovers y where y.season_id=x.season_id)) then raise exception 'SEASON_IN_PROGRESS';end if;
 select * into r from endzone_private.endzone_ai_departure_archive where departure_id=p_departure for update;
 if not found then raise exception 'AI_UNAVAILABLE';end if;
 q:=endzone_private.endzone_ai_free_agent_quote(r);
 if not (q->>'eligible')::boolean then raise exception '%',q->>'reason';end if;
 if p_quoted_asking is distinct from (q->>'askingCents')::bigint then raise exception 'STALE_QUOTE';end if;
 select * into dst from public.endzone_roster_players where user_id=u and slot=p_slot for update;
 if not found or dst.position<>r.legacy->>'position' or exists(select 1 from endzone_private.endzone_contracts c where c.coach_user=u and c.roster_slot=p_slot and c.closed_at is null) then raise exception 'AI_SLOT_REQUIRED';end if;
 select * into a from endzone_private.endzone_ai_sponsor_profiles where coach_user=u and roster_slot=p_slot for update;
 if not found then raise exception 'AI_SLOT_REQUIRED';end if;
 if endzone_private.endzone_ai_renewal_active(u,p_slot) then raise exception 'AI_RENEWAL_ACTIVE';end if;
 h:=r.legacy->'health';
 if not coalesce(endzone_private.valid_health(h),false) or jsonb_typeof(r.history->'assets')<>'array' or jsonb_typeof(r.history->'spendingReviews')<>'array' then raise exception 'INVALID_ARCHIVED_STATE';end if;
 select coalesce(sum(p.salary_cents),0),coalesce(sum(p.salary_cents) filter(where not exists(select 1 from endzone_private.endzone_contracts c where c.coach_user=u and c.roster_slot=p.slot and c.closed_at is null)),0) into payroll,ai_total from public.endzone_roster_players p where p.user_id=u;
 select coalesce(sum(c.reserved_cents),0),coalesce(sum(greatest(0,c.original_ai_salary_cents-c.salary_cents)),0),coalesce(sum(c.original_ai_salary_cents),0) into reserves,restore_cap,restore_cash from endzone_private.endzone_contracts c where c.coach_user=u and c.closed_at is null;
 if payroll-dst.salary_cents+p_salary+restore_cap>f.salary_cap_cents then raise exception 'SALARY_CAP';end if;
 if 2*(ai_total-dst.salary_cents+p_salary)+reserves+restore_cash>f.balance_cents then raise exception 'INSUFFICIENT_RESERVED_CASH';end if;
 select coalesce(max(career_year),0) into year_no from endzone_private.endzone_franchise_season_years where coach_user=u;
 -- Archive the old target BEFORE changing roster fields, including same-name
 -- replacements. The seed trigger may create a fresh empty placeholder; only
 -- that transaction-local profile is converted back to the archived identity.
 perform endzone_private.endzone_archive_ai_slot(dst,'free_agent_signing');
 delete from endzone_private.endzone_ai_sponsor_profiles where coach_user=u and roster_slot=p_slot;
 update public.endzone_roster_players set name=r.legacy->>'name',rating=(r.legacy->>'rating')::int,skin_tone=r.legacy->>'skinTone',salary_cents=p_salary,health=h,health_revision=dst.health_revision+1 where user_id=u and slot=p_slot;
 select * into a from endzone_private.endzone_ai_sponsor_profiles where coach_user=u and roster_slot=p_slot for update;
 if not found or a.matches<>0 or a.credits<>0 or a.wallet_cents<>0 or exists(select 1 from endzone_private.endzone_ai_personal_assets where identity_id=a.identity_id) then raise exception 'AI_RESTORE_CONFLICT';end if;
 update endzone_private.endzone_ai_sponsor_profiles set identity_id=r.identity_id,matches=(r.legacy->>'gamesPlayed')::int,wallet_cents=(r.legacy->>'walletCents')::bigint,credits=(r.legacy->>'credits')::bigint,debut_age=(r.legacy->>'debutAge')::int,debut_world_year=(r.legacy->>'debutYear')::int where coach_user=u and roster_slot=p_slot;
 insert into endzone_private.endzone_ai_personal_assets select x.* from jsonb_populate_recordset(null::endzone_private.endzone_ai_personal_assets,r.history->'assets') x;
 get diagnostics asset_count=row_count;
 if asset_count<>(r.legacy->>'assetsCount')::int then raise exception 'AI_RESTORE_ASSET_MISMATCH';end if;
 insert into endzone_private.endzone_ai_spending_reviews select x.* from jsonb_populate_recordset(null::endzone_private.endzone_ai_spending_reviews,r.history->'spendingReviews') x;
 insert into endzone_private.endzone_health_events(user_id,player_kind,slot,event_id,event_kind,previous_revision,revision,health) values(u,'ai',p_slot,p_request,'identity_reset',dst.health_revision,dst.health_revision+1,h);
 update endzone_private.endzone_ai_departure_archive set signed_at=clock_timestamp() where departure_id=p_departure;
 update public.endzone_franchises set roster_revision=f.roster_revision+1 where user_id=u;
 result:=jsonb_build_object('requestId',p_request,'departureId',p_departure,'identityId',r.identity_id,'name',r.legacy->>'name','slot',p_slot,'salaryCents',p_salary,'revision',f.roster_revision+1,'age',(q->>'age')::int,'gamesPlayed',(r.legacy->>'gamesPlayed')::int);
 insert into endzone_private.endzone_ai_free_agent_signings(request_id,departure_id,identity_id,coach_user,roster_slot,previous_revision,prior_career_year,salary_cents,result) values(p_request,p_departure,r.identity_id,u,p_slot,p_revision,year_no,p_salary,result);
 return result;
end$$;

revoke all on function endzone_private.endzone_sign_ai_free_agent_core(uuid,int,bigint,bigint,uuid,bigint) from public,anon,authenticated;
create or replace function endzone_private.endzone_sign_ai_free_agent(p_departure uuid,p_slot int,p_revision bigint,p_salary bigint,p_request uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
begin
 perform pg_catalog.pg_advisory_xact_lock(199027191,1);
 if exists(select 1 from endzone_private.endzone_ai_free_agent_offers where request_id=p_request) then raise exception 'REQUEST_CONFLICT';end if;
 return endzone_private.endzone_sign_ai_free_agent_core(p_departure,p_slot,p_revision,p_salary,p_request,p_salary);
end$$;
create function endzone_private.endzone_offer_ai_free_agent(p_departure uuid,p_slot int,p_revision bigint,p_asking bigint,p_offer bigint,p_request uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare u uuid:=endzone_private.recruitment_account();f public.endzone_franchises%rowtype;dst public.endzone_roster_players%rowtype;
 r endzone_private.endzone_ai_departure_archive%rowtype;prior endzone_private.endzone_ai_free_agent_offers%rowtype;
 q jsonb;j jsonb;yr int;floor_cents bigint;
begin
 if p_departure is null or p_slot is null or p_slot not between 1 and 53 or p_revision is null or p_revision<0 or p_asking is null or p_asking not between 1000000 and 35000000000 or p_offer is null or p_offer not between 1000000 and least(35000000000,2*p_asking) or p_offer%100<>0 or p_request is null then raise exception 'INVALID_OFFER';end if;
 perform pg_catalog.pg_advisory_xact_lock(199027191,1);
 select * into f from public.endzone_franchises where user_id=u for update;
 if not found then raise exception 'FRANCHISE_REQUIRED';end if;
 select * into prior from endzone_private.endzone_ai_free_agent_offers where request_id=p_request;
 if found then
  if prior.coach_user<>u or prior.departure_id<>p_departure or prior.roster_slot<>p_slot or prior.roster_revision<>p_revision or prior.asking_cents<>p_asking or prior.offer_cents<>p_offer then raise exception 'REQUEST_CONFLICT';end if;
  return prior.result;
 end if;
 if exists(select 1 from endzone_private.endzone_ai_free_agent_signings where request_id=p_request) then raise exception 'REQUEST_CONFLICT';end if;
 if f.roster_revision<>p_revision then raise exception 'STALE_ROSTER';end if;
 if exists(select 1 from endzone_private.endzone_match_roster_locks where franchise_user=u) then raise exception 'ROSTER_LOCKED';end if;
 if exists(select 1 from endzone_private.endzone_season_fixtures x where u in(x.home_user,x.away_user) and not exists(select 1 from endzone_private.endzone_league_rollovers y where y.season_id=x.season_id)) then raise exception 'SEASON_IN_PROGRESS';end if;
 select * into r from endzone_private.endzone_ai_departure_archive where departure_id=p_departure for update;
 if not found then raise exception 'AI_UNAVAILABLE';end if;
 q:=endzone_private.endzone_ai_free_agent_quote(r);
 if not (q->>'eligible')::boolean then raise exception '%',q->>'reason';end if;
 if p_asking is distinct from (q->>'askingCents')::bigint then raise exception 'STALE_QUOTE';end if;
 select * into dst from public.endzone_roster_players where user_id=u and slot=p_slot for update;
 if not found or dst.position<>r.legacy->>'position' or exists(select 1 from endzone_private.endzone_contracts c where c.coach_user=u and c.roster_slot=p_slot and c.closed_at is null) or not exists(select 1 from endzone_private.endzone_ai_sponsor_profiles a where a.coach_user=u and a.roster_slot=p_slot) then raise exception 'AI_SLOT_REQUIRED';end if;
 if endzone_private.endzone_ai_renewal_active(u,p_slot) then raise exception 'AI_RENEWAL_ACTIVE';end if;
 yr:=endzone_private.endzone_current_world_year();
 if (select count(*) from endzone_private.endzone_ai_free_agent_offers where coach_user=u and departure_id=p_departure and world_year=yr)>=8 then raise exception 'OFFER_LIMIT';end if;
 floor_cents:=greatest(1000000,((p_asking*90/100+99)/100)*100);
 if p_offer>=floor_cents then
  j:=endzone_private.endzone_sign_ai_free_agent_core(p_departure,p_slot,p_revision,p_offer,p_request,p_asking)||jsonb_build_object('outcome','accepted','askingCents',p_asking,'offeredCents',p_offer,'counterCents',null);
 else
  j:=jsonb_build_object('requestId',p_request,'departureId',p_departure,'identityId',r.identity_id,'name',r.legacy->>'name','slot',p_slot,'revision',p_revision,'outcome','countered','askingCents',p_asking,'offeredCents',p_offer,'counterCents',p_asking);
 end if;
 insert into endzone_private.endzone_ai_free_agent_offers(request_id,coach_user,departure_id,world_year,roster_slot,roster_revision,asking_cents,offer_cents,result) values(p_request,u,p_departure,yr,p_slot,p_revision,p_asking,p_offer,j);
 return j;
end$$;
create function endzone_private.endzone_ai_free_agent_offer_history(p_departure uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare u uuid:=endzone_private.recruitment_account();j jsonb;
begin
 if not exists(select 1 from public.endzone_franchises where user_id=u) then raise exception 'FRANCHISE_REQUIRED';end if;
 select coalesce(jsonb_agg(x.result||jsonb_build_object('worldYear',x.world_year,'createdAt',x.created_at) order by x.created_at desc,x.request_id),'[]'::jsonb) into j
 from (select * from endzone_private.endzone_ai_free_agent_offers where coach_user=u and departure_id=p_departure order by created_at desc,request_id limit 16) x;
 return j;
end$$;
create function public.endzone_offer_ai_free_agent(p_departure uuid,p_slot int,p_revision bigint,p_asking bigint,p_offer bigint,p_request uuid) returns jsonb language sql security invoker set search_path='' as $$select endzone_private.endzone_offer_ai_free_agent(p_departure,p_slot,p_revision,p_asking,p_offer,p_request)$$;
create function public.endzone_ai_free_agent_offer_history(p_departure uuid) returns jsonb language sql stable security invoker set search_path='' as $$select endzone_private.endzone_ai_free_agent_offer_history(p_departure)$$;
revoke all on function endzone_private.endzone_offer_ai_free_agent(uuid,int,bigint,bigint,bigint,uuid),endzone_private.endzone_ai_free_agent_offer_history(uuid),public.endzone_offer_ai_free_agent(uuid,int,bigint,bigint,bigint,uuid),public.endzone_ai_free_agent_offer_history(uuid) from public,anon,authenticated;
grant execute on function endzone_private.endzone_offer_ai_free_agent(uuid,int,bigint,bigint,bigint,uuid),endzone_private.endzone_ai_free_agent_offer_history(uuid),public.endzone_offer_ai_free_agent(uuid,int,bigint,bigint,bigint,uuid),public.endzone_ai_free_agent_offer_history(uuid) to authenticated;
do $$begin if exists(select 1 from pg_roles where rolname='service_role') then
 execute 'revoke all on endzone_private.endzone_ai_free_agent_offers from service_role';
 execute 'revoke all on function endzone_private.endzone_sign_ai_free_agent_core(uuid,int,bigint,bigint,uuid,bigint) from service_role';
end if;end$$;
commit;
