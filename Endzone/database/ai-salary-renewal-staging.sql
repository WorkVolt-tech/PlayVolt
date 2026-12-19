-- After ai-retirement-staging. A coach can negotiate a single upcoming team
-- season with a paid AI identity, never rewrite historical salary receipts.
begin;
create table endzone_private.endzone_ai_salary_renewals(
 request_id uuid primary key,coach_user uuid not null references public.endzone_franchises(user_id) on delete cascade,
 identity_id uuid not null,roster_slot int not null check(roster_slot between 1 and 53),
 prior_season_id uuid not null references endzone_private.endzone_league_rollovers(season_id),
 prior_career_year int not null check(prior_career_year>0),
 effective_world_year int not null check(effective_world_year>0),
 previous_salary_cents bigint not null check(previous_salary_cents>=0),
 asking_cents bigint not null check(asking_cents>0),offered_cents bigint not null check(offered_cents>0),
 outcome text not null check(outcome in ('accepted','countered')),
 previous_revision bigint not null check(previous_revision>=0),
 result jsonb not null,created_at timestamptz not null default clock_timestamp()
);
create unique index endzone_ai_one_salary_renewal on endzone_private.endzone_ai_salary_renewals(identity_id,prior_season_id) where outcome='accepted';
create index endzone_ai_salary_renewal_identity on endzone_private.endzone_ai_salary_renewals(coach_user,identity_id,created_at desc);
alter table endzone_private.endzone_ai_salary_renewals enable row level security;
revoke all on endzone_private.endzone_ai_salary_renewals from public,anon,authenticated;
-- A promise lasts until a subsequent verified season pays this same identity.
-- World-year aging alone never expires an unpaid salary promise.
create function endzone_private.endzone_ai_renewal_active(p_coach uuid,p_slot int) returns boolean
language sql stable security definer set search_path='' as $$
 select exists(select 1 from endzone_private.endzone_ai_sponsor_profiles a
 join endzone_private.endzone_ai_salary_renewals r on r.identity_id=a.identity_id and r.coach_user=a.coach_user and r.outcome='accepted'
 where a.coach_user=p_coach and a.roster_slot=p_slot and not exists(
 select 1 from endzone_private.endzone_ai_salary_payments p
 join endzone_private.endzone_franchise_season_years y on y.coach_user=p.coach_user and y.season_id=p.season_id
 where p.coach_user=a.coach_user and p.identity_id=a.identity_id and y.career_year>r.prior_career_year and p.amount_cents=r.offered_cents))
$$;
-- Stable, tunable quote: age/market and identity personality, no client-supplied
-- rating, match count, current salary, age, or willingness.
-- Coach reputation hook (Step 49): percent change to AI asks for this coach. Stub; coach-reputation-staging.sql replaces it.
create function endzone_private.endzone_reputation_ask_pct(p_coach uuid) returns int language sql stable security definer set search_path='' as $$select 0$$;
revoke all on function endzone_private.endzone_reputation_ask_pct(uuid) from public,anon,authenticated;
create function endzone_private.endzone_ai_salary_quote(p_coach uuid,p_slot int) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare r public.endzone_roster_players%rowtype;a endzone_private.endzone_ai_sponsor_profiles%rowtype;
 yr int:=endzone_private.endzone_current_world_year();effective int;age_no int;age_next int;
 prior_id uuid;prior_year int;prior_world int;market bigint;ask bigint;floor_no bigint;
 personality text;reason text;attempts int:=0;history jsonb;
begin
 select * into r from public.endzone_roster_players where user_id=p_coach and slot=p_slot;
 if not found or exists(select 1 from endzone_private.endzone_contracts c where c.coach_user=p_coach and c.roster_slot=p_slot and c.closed_at is null) then raise exception 'AI_REQUIRED';end if;
 select * into a from endzone_private.endzone_ai_sponsor_profiles where coach_user=p_coach and roster_slot=p_slot;
 if not found then raise exception 'AI_REQUIRED';end if;
 select y.season_id,y.career_year,s.world_year into prior_id,prior_year,prior_world
 from endzone_private.endzone_franchise_season_years y join endzone_private.endzone_league_seasons s using(season_id)
 where y.coach_user=p_coach order by y.career_year desc limit 1;
 effective:=greatest(yr,coalesce(prior_world+1,yr));age_no:=a.debut_age+yr-a.debut_world_year;age_next:=a.debut_age+effective-a.debut_world_year;
 personality:=endzone_private.endzone_ai_personality(a.identity_id);
 market:=endzone_private.endzone_ai_market_salary(r.position,r.rating,a.matches);
 ask:=greatest(1000000,r.salary_cents*85/100,market*(case when age_next>=38 then 80 when age_next>=35 then 90 else 100 end)*(case personality when 'flashy' then 110 when 'materialistic' then 110 when 'ambitious' then 105 when 'humble' then 95 when 'family-oriented' then 97 else 100 end)/10000);
 ask:=ask*(100+endzone_private.endzone_reputation_ask_pct(p_coach))/100;
 ask:=((ask+99)/100)*100;floor_no:=greatest(1000000,((ask*90/100+99)/100)*100);
 if prior_id is not null then select count(*) into attempts from endzone_private.endzone_ai_salary_renewals n where n.coach_user=p_coach and n.identity_id=a.identity_id and n.prior_season_id=prior_id;end if;
 if endzone_private.endzone_ai_renewal_active(p_coach,p_slot) then reason:='RENEWAL_ACTIVE';
 elsif exists(select 1 from endzone_private.endzone_match_roster_locks where franchise_user=p_coach) then reason:='ROSTER_LOCKED';
 elsif exists(select 1 from endzone_private.endzone_season_fixtures f where p_coach in(f.home_user,f.away_user) and not exists(select 1 from endzone_private.endzone_league_rollovers x where x.season_id=f.season_id)) then reason:='SEASON_IN_PROGRESS';
 elsif prior_id is null or not exists(select 1 from endzone_private.endzone_ai_salary_payments p where p.coach_user=p_coach and p.identity_id=a.identity_id and p.season_id=prior_id) then reason:='PAYROLL_REQUIRED';
 elsif endzone_private.endzone_ai_wants_retirement(a.identity_id,age_no,yr) or endzone_private.endzone_ai_wants_retirement(a.identity_id,age_next,effective) then reason:='WANTS_RETIREMENT';
 elsif attempts>=8 then reason:='OFFER_LIMIT';end if;
 select coalesce(jsonb_agg(q.result order by q.created_at desc),'[]'::jsonb) into history from
 (select n.result,n.created_at from endzone_private.endzone_ai_salary_renewals n where n.coach_user=p_coach and n.identity_id=a.identity_id order by n.created_at desc,n.request_id limit 20) q;
 return jsonb_build_object('slot',p_slot,'identityId',a.identity_id,'name',r.name,'position',r.position,'age',age_no,'effectiveWorldYear',effective,
 'rating',r.rating,'matches',a.matches,'personality',personality,'salaryCents',r.salary_cents,'marketCents',market,'askingCents',ask,'minimumCents',floor_no,
 'maximumCents',least(35000000000,ask*2),'priorSeasonId',prior_id,'priorCareerYear',prior_year,'attempts',attempts,
 'eligible',reason is null,'reason',reason,'history',history);
end$$;
create function endzone_private.endzone_ai_renewal_snapshot(p_slot int) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare u uuid:=endzone_private.recruitment_account();rev bigint;
begin
 if p_slot is null or p_slot not between 1 and 53 then raise exception 'INVALID_SLOT';end if;
 select roster_revision into rev from public.endzone_franchises where user_id=u;
 if not found then raise exception 'FRANCHISE_REQUIRED';end if;
 return (endzone_private.endzone_ai_salary_quote(u,p_slot)-'minimumCents')||jsonb_build_object('revision',rev);
end$$;
create function endzone_private.endzone_offer_ai_renewal(p_slot int,p_identity uuid,p_revision bigint,p_prior uuid,p_offer bigint,p_request uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare u uuid:=endzone_private.recruitment_account();f public.endzone_franchises%rowtype;r public.endzone_roster_players%rowtype;a endzone_private.endzone_ai_sponsor_profiles%rowtype;
 old endzone_private.endzone_ai_salary_renewals%rowtype;q jsonb;ask bigint;minimum_no bigint;decision text;result jsonb;
 payroll bigint;ai_total bigint;reserve_no bigint;restore_cap bigint;restore_cash bigint;
begin
 if p_slot is null or p_slot not between 1 and 53 or p_identity is null or p_revision is null or p_revision<0 or p_prior is null or p_offer is null or p_offer not between 1000000 and 35000000000 or p_offer%100<>0 or p_request is null then raise exception 'INVALID_OFFER';end if;
 perform pg_catalog.pg_advisory_xact_lock(199027191,1);
 select * into f from public.endzone_franchises where user_id=u for update;
 if not found then raise exception 'FRANCHISE_REQUIRED';end if;
 select * into old from endzone_private.endzone_ai_salary_renewals where request_id=p_request;
 if found then
  if old.coach_user<>u or old.identity_id<>p_identity or old.roster_slot<>p_slot or old.previous_revision<>p_revision or old.prior_season_id<>p_prior or old.offered_cents<>p_offer then raise exception 'REQUEST_CONFLICT';end if;
  return old.result;
 end if;
 if f.roster_revision<>p_revision then raise exception 'STALE_ROSTER';end if;
 select * into r from public.endzone_roster_players where user_id=u and slot=p_slot for update;
 if not found then raise exception 'AI_REQUIRED';end if;
 select * into a from endzone_private.endzone_ai_sponsor_profiles where coach_user=u and roster_slot=p_slot for update;
 if not found or a.identity_id<>p_identity then raise exception 'STALE_AI_IDENTITY';end if;
 q:=endzone_private.endzone_ai_salary_quote(u,p_slot);
 if (q->>'priorSeasonId')::uuid is distinct from p_prior then raise exception 'STALE_SEASON';end if;
 if not (q->>'eligible')::boolean then raise exception '%',q->>'reason';end if;
 ask:=(q->>'askingCents')::bigint;minimum_no:=(q->>'minimumCents')::bigint;
 if p_offer>(q->>'maximumCents')::bigint then raise exception 'OFFER_OUT_OF_RANGE';end if;
 decision:=case when p_offer>=minimum_no then 'accepted' else 'countered' end;
 if decision='accepted' then
  select coalesce(sum(p.salary_cents),0),coalesce(sum(p.salary_cents) filter(where not exists(select 1 from endzone_private.endzone_contracts c where c.coach_user=u and c.roster_slot=p.slot and c.closed_at is null)),0) into payroll,ai_total from public.endzone_roster_players p where p.user_id=u;
  select coalesce(sum(c.reserved_cents),0),coalesce(sum(greatest(0,c.original_ai_salary_cents-c.salary_cents)),0),coalesce(sum(c.original_ai_salary_cents),0) into reserve_no,restore_cap,restore_cash from endzone_private.endzone_contracts c where c.coach_user=u and closed_at is null;
  if payroll-r.salary_cents+p_offer+restore_cap>f.salary_cap_cents then raise exception 'SALARY_CAP';end if;
  if 2*(ai_total-r.salary_cents+p_offer)+reserve_no+restore_cash>f.balance_cents then raise exception 'INSUFFICIENT_RESERVED_CASH';end if;
  update public.endzone_roster_players set salary_cents=p_offer where user_id=u and slot=p_slot;
  update public.endzone_franchises set roster_revision=f.roster_revision+1 where user_id=u;
 end if;
 result:=jsonb_build_object('requestId',p_request,'identityId',a.identity_id,'name',r.name,'slot',p_slot,'priorSeasonId',p_prior,'effectiveWorldYear',(q->>'effectiveWorldYear')::int,'previousSalaryCents',r.salary_cents,'askingCents',ask,'offeredCents',p_offer,'outcome',decision,'counterCents',case when decision='countered' then ask else null end,'revision',p_revision+case when decision='accepted' then 1 else 0 end,'createdAt',clock_timestamp());
 insert into endzone_private.endzone_ai_salary_renewals(request_id,coach_user,identity_id,roster_slot,prior_season_id,prior_career_year,effective_world_year,previous_salary_cents,asking_cents,offered_cents,outcome,previous_revision,result)
 values(p_request,u,a.identity_id,p_slot,p_prior,(q->>'priorCareerYear')::int,(q->>'effectiveWorldYear')::int,r.salary_cents,ask,p_offer,decision,p_revision,result);
 return result;
end$$;
-- Do not remove or change a promised salary until verified settlement pays it.
-- Franchise account deletion remains possible; no client table mutation grant.
create function endzone_private.endzone_guard_ai_renewal_identity() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if exists(select 1 from public.endzone_franchises where user_id=old.coach_user) and endzone_private.endzone_ai_renewal_active(old.coach_user,old.roster_slot) then raise exception 'AI_RENEWAL_ACTIVE';end if;
 return old;
end$$;
create trigger endzone_guard_ai_renewal_identity before delete on endzone_private.endzone_ai_sponsor_profiles for each row execute function endzone_private.endzone_guard_ai_renewal_identity();
create function endzone_private.endzone_guard_ai_renewal_salary() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.salary_cents is distinct from old.salary_cents and endzone_private.endzone_ai_renewal_active(old.user_id,old.slot) then raise exception 'AI_RENEWAL_ACTIVE';end if;
 return new;
end$$;
create trigger endzone_guard_ai_renewal_salary before update of salary_cents on public.endzone_roster_players for each row execute function endzone_private.endzone_guard_ai_renewal_salary();
create function public.endzone_ai_renewal_snapshot(p_slot int) returns jsonb language sql stable security invoker set search_path='' as $$select endzone_private.endzone_ai_renewal_snapshot(p_slot)$$;
create function public.endzone_offer_ai_renewal(p_slot int,p_identity uuid,p_revision bigint,p_prior uuid,p_offer bigint,p_request uuid) returns jsonb language sql security invoker set search_path='' as $$select endzone_private.endzone_offer_ai_renewal(p_slot,p_identity,p_revision,p_prior,p_offer,p_request)$$;
revoke all on function endzone_private.endzone_ai_renewal_active(uuid,int),endzone_private.endzone_ai_salary_quote(uuid,int),endzone_private.endzone_guard_ai_renewal_identity(),endzone_private.endzone_guard_ai_renewal_salary(),endzone_private.endzone_ai_renewal_snapshot(int),endzone_private.endzone_offer_ai_renewal(int,uuid,bigint,uuid,bigint,uuid),public.endzone_ai_renewal_snapshot(int),public.endzone_offer_ai_renewal(int,uuid,bigint,uuid,bigint,uuid) from public,anon,authenticated;
grant execute on function endzone_private.endzone_ai_renewal_snapshot(int),endzone_private.endzone_offer_ai_renewal(int,uuid,bigint,uuid,bigint,uuid),public.endzone_ai_renewal_snapshot(int),public.endzone_offer_ai_renewal(int,uuid,bigint,uuid,bigint,uuid) to authenticated;

-- Respect renewed AI commitments in retirement, human signing and trades.
create or replace function endzone_private.endzone_ai_retirement_reason(p_coach uuid,p_slot int,p_identity uuid,p_age int,p_year int) returns text
language plpgsql stable security definer set search_path='' as $$
begin
 if p_age<38 then return 'MINIMUM_AGE';end if;
 if endzone_private.endzone_ai_renewal_active(p_coach,p_slot) then return 'RENEWAL_ACTIVE';end if;
 if not endzone_private.endzone_ai_wants_retirement(p_identity,p_age,p_year) then return 'CONTINUES_PLAYING';end if;
 if exists(select 1 from endzone_private.endzone_contracts where coach_user=p_coach and roster_slot=p_slot and closed_at is null) then return 'HUMAN_SLOT';end if;
 if exists(select 1 from endzone_private.endzone_match_roster_locks where franchise_user=p_coach) then return 'ROSTER_LOCKED';end if;
 if exists(select 1 from endzone_private.endzone_season_fixtures f where p_coach in(f.home_user,f.away_user) and not exists(select 1 from endzone_private.endzone_league_rollovers r where r.season_id=f.season_id)) then return 'SEASON_IN_PROGRESS';end if;
 if exists(select 1 from endzone_private.endzone_ai_sponsor_contracts where identity_id=p_identity and ends_at>now())
 or exists(select 1 from endzone_private.endzone_ai_lifestyle_contracts where identity_id=p_identity and ends_at>now()) then return 'ACTIVE_SPONSOR';end if;
 return null;
end$$;

create or replace function endzone_private.endzone_ai_retired_legacy(p_identity uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare u uuid:=endzone_private.recruitment_account();r endzone_private.endzone_ai_retirement_archive%rowtype;
begin
 select * into r from endzone_private.endzone_ai_retirement_archive where coach_user=u and identity_id=p_identity;
 if not found then raise exception 'LEGACY_REQUIRED';end if;
 return jsonb_build_object('legacy',r.legacy,'replacement',r.replacement,'history',r.history||jsonb_build_object('renewals',coalesce((select jsonb_agg(n.result order by n.created_at desc) from endzone_private.endzone_ai_salary_renewals n where n.coach_user=u and n.identity_id=p_identity),'[]'::jsonb)),'retiredAt',r.retired_at);
end$$;

create or replace function endzone_private.check_offer_budget(p_coach uuid,p_position text,p_salary bigint,p_bonus bigint) returns void
language plpgsql security invoker set search_path='' as $$
declare cap bigint;cash bigint;payroll bigint;replacement bigint;
begin
 select salary_cap_cents,balance_cents into cap,cash from public.endzone_franchises where user_id=p_coach for update;
 if not found then raise exception 'TEAM_REQUIRED';end if;
 select coalesce(sum(salary_cents),0),max(salary_cents) filter(where position=p_position and not exists(select 1 from endzone_private.endzone_contracts c where c.coach_user=p_coach and c.roster_slot=endzone_roster_players.slot and c.closed_at is null) and not endzone_private.endzone_ai_renewal_active(p_coach,endzone_roster_players.slot)) into payroll,replacement from public.endzone_roster_players where user_id=p_coach;
 if replacement is null then raise exception 'NO_ROSTER_SLOT';end if;
 if payroll-replacement+p_salary>cap then raise exception 'SALARY_CAP';end if;
 if p_bonus+p_salary>cash then raise exception 'INSUFFICIENT_CASH';end if;
end$$;

create or replace function endzone_private.endzone_sign_contract(p_application uuid,p_offer uuid) returns uuid
language plpgsql security definer set search_path='' as $$
declare u uuid:=endzone_private.recruitment_account();app endzone_private.endzone_applications%rowtype;o endzone_private.endzone_contract_offers%rowtype;
 athlete public.endzone_athletes%rowtype;f public.endzone_franchises%rowtype;candidate public.endzone_roster_players%rowtype;
 prior endzone_private.endzone_contracts%rowtype;payroll bigint;ai_payroll bigint;reserved bigint;obligation bigint;starters int;restore_cap bigint;restore_cash bigint;
begin
 if p_application is null or p_offer is null then raise exception 'INVALID_CONTRACT';end if;
 select * into app from endzone_private.endzone_applications where application_id=p_application;
 if not found or u not in(app.athlete_user,app.coach_user) then raise exception 'APPLICATION_REQUIRED';end if;
 select * into athlete from public.endzone_athletes where user_id=app.athlete_user and slot=app.athlete_slot for update;
 if not found then raise exception 'ATHLETE_REQUIRED';end if;
 select * into app from endzone_private.endzone_applications where application_id=p_application for update;
 if not found or u not in(app.athlete_user,app.coach_user) then raise exception 'APPLICATION_REQUIRED';end if;
 select * into prior from endzone_private.endzone_contracts where application_id=p_application and offer_id=p_offer;
 if found then perform endzone_private.endzone_pay_contract(prior.contract_id,0);return prior.contract_id;end if;
 if exists(select 1 from endzone_private.endzone_contracts where athlete_user=app.athlete_user and athlete_slot=app.athlete_slot and closed_at is null) then raise exception 'ALREADY_SIGNED';end if;
 if app.status<>'pending' or app.expires_at<=now() then raise exception 'APPLICATION_CLOSED';end if;
 select * into o from endzone_private.endzone_contract_offers where application_id=p_application and offer_id=p_offer;
 if not found or o.status<>'agreed' then raise exception 'AGREEMENT_REQUIRED';end if;
 select * into f from public.endzone_franchises where user_id=app.coach_user for update;
 if not found then raise exception 'TEAM_REQUIRED';end if;
 starters:=case athlete.position when 'QB' then 1 when 'RB' then 1 when 'FB' then 0 when 'WR' then 3 when 'TE' then 1 when 'OL' then 5 when 'DL' then 4 when 'LB' then 3 when 'CB' then 2 when 'S' then 2 when 'K' then 1 when 'P' then 1 end;
 select p.* into candidate from public.endzone_roster_players p where p.user_id=app.coach_user and p.position=athlete.position
  and not exists(select 1 from endzone_private.endzone_contracts c where c.coach_user=p.user_id and c.roster_slot=p.slot and c.closed_at is null)
  and not endzone_private.endzone_ai_renewal_active(p.user_id,p.slot)
  and (o.roster_role='rotation' or (o.roster_role='starter' and p.depth<=starters) or (o.roster_role='backup' and p.depth>starters))
 order by case when o.roster_role='starter' then p.depth else -p.depth end,p.slot limit 1 for update;
 if not found then raise exception 'NO_ROSTER_SLOT';end if;
 select coalesce(sum(p.salary_cents),0),coalesce(sum(p.salary_cents) filter(where not exists(select 1 from endzone_private.endzone_contracts c where c.coach_user=p.user_id and c.roster_slot=p.slot and c.closed_at is null)),0) into payroll,ai_payroll from public.endzone_roster_players p where p.user_id=app.coach_user;
 select coalesce(sum(reserved_cents),0) into reserved from endzone_private.endzone_contracts where coach_user=app.coach_user;
 select coalesce(sum(greatest(0,original_ai_salary_cents-salary_cents)),0),coalesce(sum(original_ai_salary_cents),0) into restore_cap,restore_cash from endzone_private.endzone_contracts where coach_user=app.coach_user and closed_at is null;
 obligation:=o.salary_cents*o.seasons+o.bonus_cents;
 if payroll-candidate.salary_cents+greatest(o.salary_cents,candidate.salary_cents)+restore_cap>f.salary_cap_cents then raise exception 'SALARY_CAP';end if;
 if ai_payroll+restore_cash+reserved+obligation>f.balance_cents then raise exception 'INSUFFICIENT_CASH';end if;
 insert into endzone_private.endzone_contracts(contract_id,application_id,offer_id,athlete_user,athlete_slot,coach_user,roster_slot,salary_cents,seasons,bonus_cents,role,original_ai_salary_cents,reserved_cents)
 values(p_offer,p_application,p_offer,app.athlete_user,app.athlete_slot,app.coach_user,candidate.slot,o.salary_cents,o.seasons,o.bonus_cents,o.roster_role,candidate.salary_cents,obligation);
 update public.endzone_roster_players set salary_cents=o.salary_cents where user_id=app.coach_user and slot=candidate.slot;
 update public.endzone_franchises set roster_revision=roster_revision+1 where user_id=app.coach_user;
 update endzone_private.endzone_free_agents set listed=false,updated_at=now() where user_id=app.athlete_user and slot=app.athlete_slot;
 update endzone_private.endzone_applications set status='signed',resolved_at=now() where application_id=p_application;
 perform endzone_private.endzone_pay_contract(p_offer,0);
 return p_offer;
end$$;

create or replace function endzone_private.endzone_check_trade_budget(p_contract uuid,p_target uuid,p_fee bigint) returns void
language plpgsql security invoker set search_path='' as $$
declare c endzone_private.endzone_contracts%rowtype;f public.endzone_franchises%rowtype;r public.endzone_roster_players%rowtype;
 pos text;starters int;payroll bigint;ai_cash bigint;reserved bigint;restore_cap bigint;locked int;
begin
 select * into c from endzone_private.endzone_contracts where contract_id=p_contract;
 if not found or c.closed_at is not null or not c.bonus_paid or c.paid_seasons>=c.seasons or p_target=c.coach_user or p_fee is null or p_fee not between 0 and c.salary_cents then raise exception 'INVALID_TRADE';end if;
 perform user_id from public.endzone_franchises where user_id in(c.coach_user,p_target) order by user_id for update;
 get diagnostics locked=row_count;
 if locked<>2 then raise exception 'TEAM_REQUIRED';end if;
 select position into pos from public.endzone_athletes where user_id=c.athlete_user and slot=c.athlete_slot;
 starters:=case pos when 'QB' then 1 when 'RB' then 1 when 'FB' then 0 when 'WR' then 3 when 'TE' then 1 when 'OL' then 5 when 'DL' then 4 when 'LB' then 3 when 'CB' then 2 when 'S' then 2 when 'K' then 1 when 'P' then 1 end;
 select * into f from public.endzone_franchises where user_id=p_target;
 select p.* into r from public.endzone_roster_players p where p.user_id=p_target and p.position=pos
 and not exists(select 1 from endzone_private.endzone_contracts x where x.coach_user=p.user_id and x.roster_slot=p.slot and x.closed_at is null)
 and not endzone_private.endzone_ai_renewal_active(p.user_id,p.slot)
 and (c.role='rotation' or (c.role='starter' and p.depth<=starters) or (c.role='backup' and p.depth>starters))
 order by case when c.role='starter' then p.depth else -p.depth end,p.slot limit 1;
 if not found then raise exception 'NO_ROSTER_SLOT';end if;
 select coalesce(sum(p.salary_cents),0) into payroll from public.endzone_roster_players p where p.user_id=p_target;
 select coalesce(sum(x.reserved_cents),0),coalesce(sum(greatest(0,x.original_ai_salary_cents-x.salary_cents)),0) into reserved,restore_cap from endzone_private.endzone_contracts x where x.coach_user=p_target and x.closed_at is null;
 select coalesce(sum(coalesce(x.original_ai_salary_cents,p.salary_cents)),0) into ai_cash from public.endzone_roster_players p left join endzone_private.endzone_contracts x on x.coach_user=p.user_id and x.roster_slot=p.slot and x.closed_at is null where p.user_id=p_target;
 if payroll-r.salary_cents+greatest(r.salary_cents,c.salary_cents)+restore_cap>f.salary_cap_cents then raise exception 'SALARY_CAP';end if;
 if ai_cash+reserved+c.reserved_cents+p_fee>f.balance_cents then raise exception 'INSUFFICIENT_CASH';end if;
 select * into f from public.endzone_franchises where user_id=c.coach_user;
 select coalesce(sum(p.salary_cents),0) into payroll from public.endzone_roster_players p where p.user_id=c.coach_user;
 select coalesce(sum(x.reserved_cents),0),coalesce(sum(greatest(0,x.original_ai_salary_cents-x.salary_cents)),0) into reserved,restore_cap from endzone_private.endzone_contracts x where x.coach_user=c.coach_user and x.closed_at is null and x.contract_id<>p_contract;
 select coalesce(sum(coalesce(x.original_ai_salary_cents,p.salary_cents)),0) into ai_cash from public.endzone_roster_players p left join endzone_private.endzone_contracts x on x.coach_user=p.user_id and x.roster_slot=p.slot and x.closed_at is null where p.user_id=c.coach_user;
 if payroll-c.salary_cents+c.original_ai_salary_cents+restore_cap>f.salary_cap_cents then raise exception 'SOURCE_SALARY_CAP';end if;
 if ai_cash+reserved>f.balance_cents+p_fee then raise exception 'SOURCE_CASH';end if;
end$$;

create or replace function endzone_private.endzone_execute_trade(p_trade uuid) returns boolean
language plpgsql security definer set search_path='' as $$
declare t endzone_private.endzone_trade_proposals%rowtype;c endzone_private.endzone_contracts%rowtype;src public.endzone_roster_players%rowtype;dst public.endzone_roster_players%rowtype;
 pos text;starters int;source_balance bigint;target_balance bigint;at_time timestamptz;
begin
 select * into t from endzone_private.endzone_trade_proposals where trade_id=p_trade;
 if not found then raise exception 'TRADE_REQUIRED';end if;
 select * into c from endzone_private.endzone_contracts where contract_id=t.contract_id;
 perform 1 from public.endzone_athletes where user_id=c.athlete_user and slot=c.athlete_slot for update;
 if not found then raise exception 'ATHLETE_REQUIRED';end if;
 if exists(select 1 from endzone_private.endzone_trade_executions where trade_id=p_trade) then return false;end if;
 select * into t from endzone_private.endzone_trade_proposals where trade_id=p_trade for update;
 select * into c from endzone_private.endzone_contracts where contract_id=t.contract_id;
 if t.status<>'ready' or not t.target_accepted or not t.athlete_accepted or not endzone_private.endzone_trade_current(t,c) then raise exception 'TRADE_NOT_READY';end if;
 -- This shared validator locks both franchises in stable order and checks both budgets.
 perform endzone_private.endzone_check_trade_budget(t.contract_id,t.target_user,t.fee_cents);
 select * into c from endzone_private.endzone_contracts where contract_id=t.contract_id for update;
 select position into pos from public.endzone_athletes where user_id=c.athlete_user and slot=c.athlete_slot;
 starters:=case pos when 'QB' then 1 when 'RB' then 1 when 'FB' then 0 when 'WR' then 3 when 'TE' then 1 when 'OL' then 5 when 'DL' then 4 when 'LB' then 3 when 'CB' then 2 when 'S' then 2 when 'K' then 1 when 'P' then 1 end;
 select * into src from public.endzone_roster_players where user_id=t.source_user and slot=t.source_slot for update;
 if not found or src.position<>pos or src.salary_cents<>c.salary_cents then raise exception 'ROSTER_CONFLICT';end if;
 select p.* into dst from public.endzone_roster_players p where p.user_id=t.target_user and p.position=pos
 and not exists(select 1 from endzone_private.endzone_contracts x where x.coach_user=p.user_id and x.roster_slot=p.slot and x.closed_at is null)
 and not endzone_private.endzone_ai_renewal_active(p.user_id,p.slot)
 and (c.role='rotation' or (c.role='starter' and p.depth<=starters) or (c.role='backup' and p.depth>starters))
 order by case when c.role='starter' then p.depth else -p.depth end,p.slot limit 1 for update;
 if not found then raise exception 'NO_ROSTER_SLOT';end if;
 select balance_cents+t.fee_cents into source_balance from public.endzone_franchises where user_id=t.source_user;
 select balance_cents-t.fee_cents into target_balance from public.endzone_franchises where user_id=t.target_user;
 at_time:=clock_timestamp();
 update public.endzone_franchises set balance_cents=source_balance,roster_revision=roster_revision+1 where user_id=t.source_user;
 update public.endzone_franchises set balance_cents=target_balance,roster_revision=roster_revision+1 where user_id=t.target_user;
 insert into endzone_private.endzone_trade_executions(trade_id,contract_id,source_user,target_user,source_slot,target_slot,source_ai_salary_cents,target_ai_salary_cents,fee_cents,reserve_cents,source_balance_after_cents,target_balance_after_cents,previous_team_since,executed_at)
 values(p_trade,c.contract_id,t.source_user,t.target_user,src.slot,dst.slot,c.original_ai_salary_cents,dst.salary_cents,t.fee_cents,c.reserved_cents,source_balance,target_balance,c.team_since,at_time);
 update public.endzone_roster_players set salary_cents=c.original_ai_salary_cents where user_id=t.source_user and slot=src.slot;
 update public.endzone_roster_players set salary_cents=c.salary_cents where user_id=t.target_user and slot=dst.slot;
 update endzone_private.endzone_contracts set coach_user=t.target_user,roster_slot=dst.slot,original_ai_salary_cents=dst.salary_cents,team_since=at_time where contract_id=c.contract_id;
 -- Prior coach's pending extension cannot be accepted by a new coach.
 update endzone_private.endzone_extension_offers set status='closed',resolved_at=at_time where contract_id=c.contract_id and status='pending';
 insert into public.endzone_financial_ledger(user_id,entry_id,kind,amount_cents,balance_after_cents)
 values(t.source_user,p_trade,'trade_income',t.fee_cents,source_balance),(t.target_user,p_trade,'trade_expense',-t.fee_cents,target_balance);
 update endzone_private.endzone_trade_proposals set status='executed',resolved_at=at_time where trade_id=p_trade;
 return true;
end$$;
commit;
