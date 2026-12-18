-- Re-sign existing, non-retired identities; immutable departure stints and
-- one verified-season salary commitment. Staged only.
begin;
alter table endzone_private.endzone_ai_departure_archive
 add column departure_id uuid not null default gen_random_uuid(),
 add column signed_at timestamptz,
 drop constraint endzone_ai_departure_archive_pkey,
 add primary key(departure_id),
 drop constraint endzone_ai_departure_archive_reason_check,
 add constraint endzone_ai_departure_archive_reason_check check(reason in('human_signing','human_trade','roster_reset','roster_removed','profile_removed','free_agent_signing'));
create unique index endzone_ai_one_open_departure on endzone_private.endzone_ai_departure_archive(identity_id) where signed_at is null;
create index endzone_ai_departure_history_cursor on endzone_private.endzone_ai_departure_archive(coach_user,departed_at desc,departure_id desc);
create table endzone_private.endzone_ai_free_agent_signings(
 request_id uuid primary key,departure_id uuid not null unique,identity_id uuid not null,
 coach_user uuid not null references public.endzone_franchises(user_id) on delete cascade,
 roster_slot int not null check(roster_slot between 1 and 53),previous_revision bigint not null,
 prior_career_year int not null check(prior_career_year>=0),salary_cents bigint not null check(salary_cents>0),
 result jsonb not null,created_at timestamptz not null default clock_timestamp()
);
create index endzone_ai_signing_identity on endzone_private.endzone_ai_free_agent_signings(coach_user,identity_id);
alter table endzone_private.endzone_ai_free_agent_signings enable row level security;
revoke all on endzone_private.endzone_ai_free_agent_signings from public,anon,authenticated;
create or replace function endzone_private.endzone_archive_ai_departure(a endzone_private.endzone_ai_sponsor_profiles,r public.endzone_roster_players,p_reason text) returns void
language plpgsql security definer set search_path='' as $$
declare u uuid:=a.coach_user;p_slot int:=a.roster_slot;yr int;legacy jsonb;history jsonb;match_stats jsonb;
begin
 if exists(select 1 from endzone_private.endzone_ai_departure_archive where identity_id=a.identity_id and signed_at is null) or exists(select 1 from endzone_private.endzone_ai_retirement_archive where identity_id=a.identity_id) then return;end if;
 if r.user_id is distinct from u or r.slot is distinct from p_slot then raise exception 'AI_ARCHIVE_ROSTER_REQUIRED';end if;
 yr:=endzone_private.endzone_current_world_year();
 select jsonb_build_object('verifiedGames',count(distinct m.match_id),'totalPlays',coalesce(sum(m.plays),0)) into match_stats
 from endzone_private.endzone_ai_match_identities d join endzone_private.endzone_match_player_receipts m on m.match_id=d.match_id and m.player_id=d.player_id and m.player_kind='ai' and m.plays>0 where d.identity_id=a.identity_id;
 legacy:=jsonb_build_object('identityId',a.identity_id,'slot',p_slot,'name',r.name,'position',r.position,'rating',r.rating,'depth',r.depth,'debutAge',a.debut_age,'debutYear',a.debut_world_year,'departureAge',a.debut_age+yr-a.debut_world_year,'departureYear',yr,
 'gamesPlayed',a.matches,'walletCents',a.wallet_cents,'credits',a.credits,'salaryCents',r.salary_cents,'careerSalaryCents',coalesce((select sum(amount_cents) from endzone_private.endzone_ai_salary_payments where identity_id=a.identity_id),0),
 'assetsCount',(select count(*) from endzone_private.endzone_ai_personal_assets where identity_id=a.identity_id),'skinTone',r.skin_tone,'health',r.health,'healthRevision',r.health_revision,'personality',endzone_private.endzone_ai_personality(a.identity_id))||match_stats;
 select jsonb_build_object(
 'assets',coalesce((select jsonb_agg(to_jsonb(x) order by x.acquired_at,x.asset_id) from endzone_private.endzone_ai_personal_assets x where x.identity_id=a.identity_id),'[]'::jsonb),
 'spendingReviews',coalesce((select jsonb_agg(to_jsonb(x) order by x.created_at,x.request_id) from endzone_private.endzone_ai_spending_reviews x where x.identity_id=a.identity_id),'[]'::jsonb),
 'salary',coalesce((select jsonb_agg(to_jsonb(x) order by x.paid_at,x.payment_id) from endzone_private.endzone_ai_salary_payments x where x.identity_id=a.identity_id and x.coach_user=u),'[]'::jsonb),
 'sportSponsors',coalesce((select jsonb_agg(to_jsonb(x) order by x.starts_at,x.contract_id) from endzone_private.endzone_ai_sponsor_contracts x where x.identity_id=a.identity_id and x.coach_user=u),'[]'::jsonb),
 'lifestyleSponsors',coalesce((select jsonb_agg(to_jsonb(x) order by x.starts_at,x.contract_id) from endzone_private.endzone_ai_lifestyle_contracts x where x.identity_id=a.identity_id and x.coach_user=u),'[]'::jsonb),
 'economy',coalesce((select jsonb_agg(to_jsonb(x) order by x.created_at,x.request_id) from endzone_private.endzone_economy_receipts x where x.ai_identity=a.identity_id and x.user_id=u),'[]'::jsonb),
 'matches',coalesce((select jsonb_agg(to_jsonb(m) order by m.match_id,m.player_id) from endzone_private.endzone_ai_match_identities d join endzone_private.endzone_match_player_receipts m on m.match_id=d.match_id and m.player_id=d.player_id and m.user_id=u and m.slot=p_slot and m.player_kind='ai' and m.plays>0 where d.identity_id=a.identity_id),'[]'::jsonb)
,
 'renewals',coalesce((select jsonb_agg(n.result order by n.created_at desc) from endzone_private.endzone_ai_salary_renewals n where n.coach_user=u and n.identity_id=a.identity_id),'[]'::jsonb)
 ) into history;
 insert into endzone_private.endzone_ai_departure_archive(identity_id,coach_user,roster_slot,reason,legacy,history) values(a.identity_id,u,p_slot,p_reason,legacy,history) on conflict do nothing;
end$$;
create or replace function endzone_private.endzone_archive_ai_profile_delete() returns trigger
language plpgsql security definer set search_path='' as $$
declare r public.endzone_roster_players%rowtype;
begin
 if not exists(select 1 from public.endzone_franchises where user_id=old.coach_user) then return old;end if;
 if exists(select 1 from endzone_private.endzone_ai_departure_archive where identity_id=old.identity_id and signed_at is null) or exists(select 1 from endzone_private.endzone_ai_retirement_archive where identity_id=old.identity_id) then return old;end if;
 select * into r from public.endzone_roster_players where user_id=old.coach_user and slot=old.roster_slot;
 if not found then raise exception 'AI_ARCHIVE_ROSTER_REQUIRED';end if;
 perform endzone_private.endzone_archive_ai_departure(old,r,'profile_removed');
 return old;
end$$;
create or replace function endzone_private.endzone_dedupe_ai_retirement_archive() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 delete from endzone_private.endzone_ai_departure_archive where identity_id=new.identity_id and coach_user=new.coach_user and reason='roster_reset' and signed_at is null;
 return new;
end$$;
-- Keep former team snapshots queryable after re-signing; cursor uses the unique
-- stint ID, while an older client passing a player ID can read its newest stint.
create or replace function endzone_private.endzone_ai_departure_list(p_after uuid default null) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare u uuid:=endzone_private.recruitment_account();anchor timestamptz;anchor_id uuid;j jsonb;
begin
 if not exists(select 1 from public.endzone_franchises where user_id=u) then raise exception 'FRANCHISE_REQUIRED';end if;
 if p_after is not null then
  select departed_at,departure_id into anchor,anchor_id from endzone_private.endzone_ai_departure_archive where coach_user=u and (departure_id=p_after or identity_id=p_after) order by (departure_id=p_after) desc,departed_at desc,departure_id desc limit 1;
  if not found then raise exception 'LEGACY_REQUIRED';end if;
 end if;
 select coalesce(jsonb_agg(q.legacy||jsonb_build_object('departureId',q.departure_id,'reason',q.reason,'departedAt',q.departed_at,'signedAt',q.signed_at) order by q.departed_at desc,q.departure_id desc),'[]'::jsonb) into j
 from (select * from endzone_private.endzone_ai_departure_archive where coach_user=u and (p_after is null or (departed_at,departure_id)<(anchor,anchor_id)) order by departed_at desc,departure_id desc limit 25) q;return j;
end$$;
create or replace function endzone_private.endzone_ai_departure_history(p_identity uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare u uuid:=endzone_private.recruitment_account();r endzone_private.endzone_ai_departure_archive%rowtype;
begin
 select * into r from endzone_private.endzone_ai_departure_archive where coach_user=u and (departure_id=p_identity or identity_id=p_identity) order by (departure_id=p_identity) desc,departed_at desc,departure_id desc limit 1;
 if not found then raise exception 'LEGACY_REQUIRED';end if;
 return jsonb_build_object('legacy',r.legacy||jsonb_build_object('departureId',r.departure_id,'reason',r.reason,'departedAt',r.departed_at,'signedAt',r.signed_at),'history',r.history);
end$$;
-- Full career totals on subsequent retirement, but detailed club receipts
-- remain scoped to their owning franchise.
create or replace function endzone_private.endzone_replace_retired_ai(p_slot int,p_identity uuid,p_revision bigint,p_request uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare u uuid:=endzone_private.recruitment_account();f public.endzone_franchises%rowtype;r public.endzone_roster_players%rowtype;a endzone_private.endzone_ai_sponsor_profiles%rowtype;fresh endzone_private.endzone_ai_sponsor_profiles%rowtype;
 prev endzone_private.endzone_ai_retirement_archive%rowtype;yr int;age_no int;reason text;seed uuid;j jsonb;new_name text;new_rating int;new_salary bigint;
 payroll bigint;ai_payroll bigint;reserves bigint;restore_cap bigint;restore_cash bigint;legacy jsonb;history jsonb;replacement jsonb;match_stats jsonb;
 reset_health jsonb:='{"fatigue":0,"injury":null,"injuryHistory":0,"lastExposure":0,"lastRecoveryMatch":0}';
begin
 if p_slot is null or p_slot not between 1 and 53 or p_identity is null or p_revision is null or p_revision<0 or p_request is null then raise exception 'INVALID_RETIREMENT';end if;
 -- Calendar lock then franchise then roster/profile; same order as rollover.
 perform pg_catalog.pg_advisory_xact_lock(199027191,1);
 select * into f from public.endzone_franchises where user_id=u for update;
 if not found then raise exception 'FRANCHISE_REQUIRED';end if;
 select * into prev from endzone_private.endzone_ai_retirement_archive where coach_user=u and request_id=p_request;
 if found then
  if prev.identity_id<>p_identity or prev.roster_slot<>p_slot or (prev.replacement->>'previousRevision')::bigint<>p_revision then raise exception 'REQUEST_CONFLICT';end if;
  return jsonb_build_object('legacy',prev.legacy,'replacement',prev.replacement);
 end if;
 if f.roster_revision<>p_revision then raise exception 'STALE_ROSTER';end if;
 select * into r from public.endzone_roster_players where user_id=u and slot=p_slot for update;
 if not found or exists(select 1 from endzone_private.endzone_contracts where coach_user=u and roster_slot=p_slot and closed_at is null) then raise exception 'AI_REQUIRED';end if;
 select * into a from endzone_private.endzone_ai_sponsor_profiles where coach_user=u and roster_slot=p_slot for update;
 if not found or a.identity_id<>p_identity then raise exception 'STALE_AI_IDENTITY';end if;
 yr:=endzone_private.endzone_current_world_year();age_no:=a.debut_age+yr-a.debut_world_year;
 reason:=endzone_private.endzone_ai_retirement_reason(u,p_slot,a.identity_id,age_no,yr);
 if reason is not null then raise exception '%',reason;end if;
 -- Use existing rookie-range rating, name and market salary generator;
 -- avoid the veteran's name or another current teammate's name.
 for attempt in 1..96 loop
  seed:=gen_random_uuid();j:=endzone_private.endzone_ai_identity(seed,p_slot);new_name:=j->>'name';
  exit when not exists(select 1 from public.endzone_roster_players where user_id=u and name=new_name);
  new_name:=null;
 end loop;
 if new_name is null then raise exception 'ROOKIE_NAME_UNAVAILABLE';end if;
 new_rating:=50+mod(get_byte(uuid_send(seed),2),16);
 new_salary:=endzone_private.endzone_ai_market_salary(r.position,new_rating,0);
 select coalesce(sum(p.salary_cents),0),coalesce(sum(p.salary_cents) filter(where not exists(select 1 from endzone_private.endzone_contracts c where c.coach_user=u and c.roster_slot=p.slot and c.closed_at is null)),0)
 into payroll,ai_payroll from public.endzone_roster_players p where p.user_id=u;
 select coalesce(sum(c.reserved_cents),0),coalesce(sum(greatest(0,c.original_ai_salary_cents-c.salary_cents)),0),coalesce(sum(c.original_ai_salary_cents),0)
 into reserves,restore_cap,restore_cash from endzone_private.endzone_contracts c where c.coach_user=u and c.closed_at is null;
 if payroll-r.salary_cents+new_salary+restore_cap>f.salary_cap_cents then raise exception 'SALARY_CAP';end if;
 if ai_payroll-r.salary_cents+new_salary+reserves+restore_cash>f.balance_cents then raise exception 'INSUFFICIENT_RESERVED_CASH';end if;
 -- Use durable identity links, never aggregate a previous generation's slot-only receipts.
 select jsonb_build_object('verifiedGames',count(distinct m.match_id),'totalPlays',coalesce(sum(m.plays),0)) into match_stats
 from endzone_private.endzone_ai_match_identities d join endzone_private.endzone_match_player_receipts m on m.match_id=d.match_id and m.player_id=d.player_id and m.player_kind='ai' and m.plays>0
 where d.identity_id=a.identity_id;
 legacy:=jsonb_build_object('identityId',a.identity_id,'slot',p_slot,'name',r.name,'position',r.position,'rating',r.rating,'debutAge',a.debut_age,'debutYear',a.debut_world_year,'retirementAge',age_no,'retirementYear',yr,'elapsedYears',yr-a.debut_world_year,
 'gamesPlayed',a.matches,'walletCents',a.wallet_cents,'credits',a.credits,'salaryCents',r.salary_cents,'careerSalaryCents',coalesce((select sum(amount_cents) from endzone_private.endzone_ai_salary_payments where identity_id=a.identity_id),0),
 'assetsCount',(select count(*) from endzone_private.endzone_ai_personal_assets where identity_id=a.identity_id),'skinTone',r.skin_tone,'health',r.health,'healthRevision',r.health_revision,'personality',endzone_private.endzone_ai_personality(a.identity_id))||match_stats;
 -- Two cascading tables must be archived BEFORE the profile deletion; keep
 -- complete identity-bound financial receipts and match links in the legacy.
 select jsonb_build_object(
 'assets',coalesce((select jsonb_agg(to_jsonb(x) order by x.acquired_at,x.asset_id) from endzone_private.endzone_ai_personal_assets x where x.identity_id=a.identity_id),'[]'::jsonb),
 'spendingReviews',coalesce((select jsonb_agg(to_jsonb(x) order by x.created_at,x.request_id) from endzone_private.endzone_ai_spending_reviews x where x.identity_id=a.identity_id),'[]'::jsonb),
 'salary',coalesce((select jsonb_agg(to_jsonb(x) order by x.paid_at,x.payment_id) from endzone_private.endzone_ai_salary_payments x where x.identity_id=a.identity_id and x.coach_user=u),'[]'::jsonb),
 'sportSponsors',coalesce((select jsonb_agg(to_jsonb(x) order by x.starts_at,x.contract_id) from endzone_private.endzone_ai_sponsor_contracts x where x.identity_id=a.identity_id and x.coach_user=u),'[]'::jsonb),
 'lifestyleSponsors',coalesce((select jsonb_agg(to_jsonb(x) order by x.starts_at,x.contract_id) from endzone_private.endzone_ai_lifestyle_contracts x where x.identity_id=a.identity_id and x.coach_user=u),'[]'::jsonb),
 'economy',coalesce((select jsonb_agg(to_jsonb(x) order by x.created_at,x.request_id) from endzone_private.endzone_economy_receipts x where x.ai_identity=a.identity_id and x.user_id=u),'[]'::jsonb),
 'matches',coalesce((select jsonb_agg(to_jsonb(m) order by m.match_id,m.player_id) from endzone_private.endzone_ai_match_identities d join endzone_private.endzone_match_player_receipts m on m.match_id=d.match_id and m.player_id=d.player_id and m.user_id=u and m.slot=p_slot and m.player_kind='ai' and m.plays>0 where d.identity_id=a.identity_id),'[]'::jsonb)
 ) into history;
 -- Existing roster identity triggers delete old personal rows and seed a new
 -- 19–23-year-old identity. Preserve position/depth and franchise cash.
 update public.endzone_roster_players set name=new_name,skin_tone=j->>'skinTone',rating=new_rating,salary_cents=new_salary,health=reset_health,health_revision=r.health_revision+1 where user_id=u and slot=p_slot;
 select * into fresh from endzone_private.endzone_ai_sponsor_profiles where coach_user=u and roster_slot=p_slot;
 if not found or fresh.identity_id=a.identity_id or fresh.matches<>0 or fresh.wallet_cents<>0 or fresh.credits<>0 or fresh.debut_age not between 19 and 23 or fresh.debut_world_year<>yr then raise exception 'ROOKIE_IDENTITY_INVALID';end if;
 insert into endzone_private.endzone_health_events(user_id,player_kind,slot,event_id,event_kind,previous_revision,revision,health)
 values(u,'ai',p_slot,p_request,'identity_reset',r.health_revision,r.health_revision+1,reset_health);
 update public.endzone_franchises set roster_revision=f.roster_revision+1 where user_id=u;
 replacement:=jsonb_build_object('identityId',fresh.identity_id,'slot',p_slot,'name',new_name,'position',r.position,'age',fresh.debut_age,'rating',new_rating,'salaryCents',new_salary,'previousRevision',p_revision,'revision',f.roster_revision+1);
 insert into endzone_private.endzone_ai_retirement_archive(identity_id,coach_user,roster_slot,request_id,legacy,history,replacement)
 values(a.identity_id,u,p_slot,p_request,legacy,history,replacement);
 return jsonb_build_object('legacy',legacy,'replacement',replacement);
end$$;
-- Extend existing renewal protection to a market signing until that team pays
-- the accepted salary in a subsequent verified team season.
create or replace function endzone_private.endzone_ai_renewal_active(p_coach uuid,p_slot int) returns boolean
language sql stable security definer set search_path='' as $$
 select exists(select 1 from endzone_private.endzone_ai_sponsor_profiles a
 join endzone_private.endzone_ai_salary_renewals r on r.identity_id=a.identity_id and r.coach_user=a.coach_user and r.outcome='accepted'
 where a.coach_user=p_coach and a.roster_slot=p_slot and not exists(
 select 1 from endzone_private.endzone_ai_salary_payments p join endzone_private.endzone_franchise_season_years y on y.coach_user=p.coach_user and y.season_id=p.season_id
 where p.coach_user=a.coach_user and p.identity_id=a.identity_id and y.career_year>r.prior_career_year and p.amount_cents=r.offered_cents))
 or exists(select 1 from endzone_private.endzone_ai_sponsor_profiles a
 join endzone_private.endzone_ai_free_agent_signings r on r.identity_id=a.identity_id and r.coach_user=a.coach_user
 where a.coach_user=p_coach and a.roster_slot=p_slot and not exists(
 select 1 from endzone_private.endzone_ai_salary_payments p join endzone_private.endzone_franchise_season_years y on y.coach_user=p.coach_user and y.season_id=p.season_id
 where p.coach_user=a.coach_user and p.identity_id=a.identity_id and y.career_year>r.prior_career_year and p.amount_cents=r.salary_cents))
$$;
create function endzone_private.endzone_ai_free_agent_quote(r endzone_private.endzone_ai_departure_archive) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare yr int:=endzone_private.endzone_current_world_year();age_no int;market bigint;ask bigint;personality text;reason text;
begin
 age_no:=(r.legacy->>'debutAge')::int+yr-(r.legacy->>'debutYear')::int;
 personality:=endzone_private.endzone_ai_personality(r.identity_id);
 market:=endzone_private.endzone_ai_market_salary(r.legacy->>'position',(r.legacy->>'rating')::int,(r.legacy->>'gamesPlayed')::int);
 ask:=greatest(1000000,market*(case when age_no>=38 then 80 when age_no>=35 then 90 else 100 end)*(case personality when 'flashy' then 110 when 'materialistic' then 110 when 'ambitious' then 105 when 'humble' then 95 when 'family-oriented' then 97 else 100 end)/10000);
 ask:=least(35000000000,((ask+99)/100)*100);
 if r.signed_at is not null or exists(select 1 from endzone_private.endzone_ai_sponsor_profiles where identity_id=r.identity_id) or exists(select 1 from endzone_private.endzone_ai_retirement_archive where identity_id=r.identity_id) then reason:='AI_UNAVAILABLE';
 elsif endzone_private.endzone_ai_wants_retirement(r.identity_id,age_no,yr) then reason:='WANTS_RETIREMENT';end if;
 return jsonb_build_object('departureId',r.departure_id,'identityId',r.identity_id,'name',r.legacy->>'name','position',r.legacy->>'position','rating',(r.legacy->>'rating')::int,'age',age_no,'gamesPlayed',(r.legacy->>'gamesPlayed')::int,'askingCents',ask,'eligible',reason is null,'reason',reason);
end$$;
create function endzone_private.endzone_ai_free_agent_market(p_after uuid default null,p_position text default null) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare u uuid:=endzone_private.recruitment_account();j jsonb;
begin
 if not exists(select 1 from public.endzone_franchises where user_id=u) then raise exception 'FRANCHISE_REQUIRED';end if;
 if p_position is not null and p_position not in('QB','RB','FB','WR','TE','OL','DL','LB','CB','S','K','P') then raise exception 'INVALID_POSITION';end if;
 select coalesce(jsonb_agg(q.quote order by q.departure_id),'[]'::jsonb) into j
 from (select r.departure_id,endzone_private.endzone_ai_free_agent_quote(r) quote from endzone_private.endzone_ai_departure_archive r
 where r.signed_at is null and (p_after is null or r.departure_id>p_after) and (p_position is null or r.legacy->>'position'=p_position)
 and not exists(select 1 from endzone_private.endzone_ai_sponsor_profiles a where a.identity_id=r.identity_id)
 and not exists(select 1 from endzone_private.endzone_ai_retirement_archive a where a.identity_id=r.identity_id)
 and not endzone_private.endzone_ai_wants_retirement(r.identity_id,(r.legacy->>'debutAge')::int+endzone_private.endzone_current_world_year()-(r.legacy->>'debutYear')::int,endzone_private.endzone_current_world_year())
 order by r.departure_id limit 25) q;
 return j;
end$$;
create function endzone_private.endzone_sign_ai_free_agent(p_departure uuid,p_slot int,p_revision bigint,p_salary bigint,p_request uuid) returns jsonb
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
 if p_salary<>(q->>'askingCents')::bigint then raise exception 'STALE_QUOTE';end if;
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
create function public.endzone_ai_free_agent_market(p_after uuid default null,p_position text default null) returns jsonb language sql stable security invoker set search_path='' as $$select endzone_private.endzone_ai_free_agent_market(p_after,p_position)$$;
create function public.endzone_sign_ai_free_agent(p_departure uuid,p_slot int,p_revision bigint,p_salary bigint,p_request uuid) returns jsonb language sql security invoker set search_path='' as $$select endzone_private.endzone_sign_ai_free_agent(p_departure,p_slot,p_revision,p_salary,p_request)$$;
revoke all on function endzone_private.endzone_ai_free_agent_quote(endzone_private.endzone_ai_departure_archive),endzone_private.endzone_ai_free_agent_market(uuid,text),endzone_private.endzone_sign_ai_free_agent(uuid,int,bigint,bigint,uuid),public.endzone_ai_free_agent_market(uuid,text),public.endzone_sign_ai_free_agent(uuid,int,bigint,bigint,uuid) from public,anon,authenticated;
grant execute on function endzone_private.endzone_ai_free_agent_market(uuid,text),endzone_private.endzone_sign_ai_free_agent(uuid,int,bigint,bigint,uuid),public.endzone_ai_free_agent_market(uuid,text),public.endzone_sign_ai_free_agent(uuid,int,bigint,bigint,uuid) to authenticated;
do $$begin if exists(select 1 from pg_roles where rolname='service_role') then
 execute 'revoke all on endzone_private.endzone_ai_free_agent_signings from service_role';
 execute 'revoke all on function endzone_private.endzone_ai_free_agent_quote(endzone_private.endzone_ai_departure_archive) from service_role';
end if;end$$;
commit;
