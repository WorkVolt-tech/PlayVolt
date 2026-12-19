-- After athlete-retirement-staging. AI decides each world year; coach confirms
-- replacement only off-season. No client-supplied name/rating/age/salary.
begin;
create table endzone_private.endzone_ai_retirement_archive(
 identity_id uuid primary key,coach_user uuid not null references public.endzone_franchises(user_id) on delete cascade,
 roster_slot int not null check(roster_slot between 1 and 53),request_id uuid not null,
 retired_at timestamptz not null default clock_timestamp(),legacy jsonb not null,history jsonb not null,
 replacement jsonb not null,unique(coach_user,request_id)
);
create index endzone_ai_retirement_owner on endzone_private.endzone_ai_retirement_archive(coach_user,retired_at desc);
alter table endzone_private.endzone_ai_retirement_archive enable row level security;
revoke all on endzone_private.endzone_ai_retirement_archive from public,anon,authenticated;
-- Durable identity attribution for EVERY positive appearance (spending reviews
-- occur only every third match). Older receipts can be backfilled only when a
-- spending review proves the identity; never guess from a reused slot.
create table endzone_private.endzone_ai_match_identities(
 match_id uuid not null,player_id text not null,identity_id uuid not null,
 primary key(match_id,player_id),
 foreign key(match_id,player_id) references endzone_private.endzone_match_player_receipts(match_id,player_id) on delete restrict
);
create index endzone_ai_match_identity on endzone_private.endzone_ai_match_identities(identity_id);
alter table endzone_private.endzone_ai_match_identities enable row level security;
revoke all on endzone_private.endzone_ai_match_identities from public,anon,authenticated;
insert into endzone_private.endzone_ai_match_identities(match_id,player_id,identity_id)
select m.match_id,m.player_id,d.identity_id from endzone_private.endzone_ai_spending_reviews d
join endzone_private.endzone_ai_sponsor_profiles a on a.identity_id=d.identity_id
join endzone_private.endzone_match_player_receipts m on m.match_id=d.match_id and m.user_id=a.coach_user and m.slot=a.roster_slot and m.player_kind='ai' and m.plays>0
on conflict do nothing;
create function endzone_private.endzone_link_ai_match_identity() returns trigger language plpgsql security definer set search_path='' as $$
declare id uuid;
begin
 if new.player_kind='ai' and new.plays>0 then
  select identity_id into id from endzone_private.endzone_ai_sponsor_profiles where coach_user=new.user_id and roster_slot=new.slot;
  if not found then raise exception 'AI_IDENTITY_REQUIRED';end if;
  insert into endzone_private.endzone_ai_match_identities(match_id,player_id,identity_id) values(new.match_id,new.player_id,id);
 end if;
 return new;
end$$;
create trigger endzone_link_ai_match_identity after insert on endzone_private.endzone_match_player_receipts for each row execute function endzone_private.endzone_link_ai_match_identity();
revoke all on function endzone_private.endzone_link_ai_match_identity() from public,anon,authenticated;
-- Stable decision within a world year. No age has guaranteed retirement.
create function endzone_private.endzone_ai_wants_retirement(p_identity uuid,p_age int,p_year int) returns boolean
language sql immutable strict set search_path='' as $$
 select p_age>=38 and mod(abs(hashtext(p_identity::text||':'||p_year::text)::bigint),100) <
 case when p_age=38 then 25 when p_age=39 then 45 when p_age=40 then 65 else 80 end
$$;
create function endzone_private.endzone_ai_retirement_reason(p_coach uuid,p_slot int,p_identity uuid,p_age int,p_year int) returns text
language plpgsql stable security definer set search_path='' as $$
begin
 if p_age<38 then return 'MINIMUM_AGE';end if;
 if not endzone_private.endzone_ai_wants_retirement(p_identity,p_age,p_year) then return 'CONTINUES_PLAYING';end if;
 if exists(select 1 from endzone_private.endzone_contracts where coach_user=p_coach and roster_slot=p_slot and closed_at is null) then return 'HUMAN_SLOT';end if;
 if exists(select 1 from endzone_private.endzone_match_roster_locks where franchise_user=p_coach) then return 'ROSTER_LOCKED';end if;
 if exists(select 1 from endzone_private.endzone_season_fixtures f where p_coach in(f.home_user,f.away_user) and not exists(select 1 from endzone_private.endzone_league_rollovers r where r.season_id=f.season_id)) then return 'SEASON_IN_PROGRESS';end if;
 if exists(select 1 from endzone_private.endzone_ai_sponsor_contracts where identity_id=p_identity and ends_at>now())
 or exists(select 1 from endzone_private.endzone_ai_lifestyle_contracts where identity_id=p_identity and ends_at>now()) then return 'ACTIVE_SPONSOR';end if;
 return null;
end$$;
create function endzone_private.endzone_ai_retirement_overview() returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare u uuid:=endzone_private.recruitment_account();yr int:=endzone_private.endzone_current_world_year();rev bigint; candidates jsonb; archives jsonb;
begin
 select roster_revision into rev from public.endzone_franchises where user_id=u;
 if not found then raise exception 'FRANCHISE_REQUIRED';end if;
 select coalesce(jsonb_agg(jsonb_build_object('slot',q.slot,'identityId',q.identity_id,'name',q.name,'position',q.position,'age',q.age,'rating',q.rating,'reason',q.reason,'eligible',q.reason is null) order by q.age desc,q.slot),'[]'::jsonb)
 into candidates from (
 select p.slot,a.identity_id,p.name,p.position,p.rating,a.debut_age+yr-a.debut_world_year age,
 endzone_private.endzone_ai_retirement_reason(u,p.slot,a.identity_id,a.debut_age+yr-a.debut_world_year,yr) reason
 from public.endzone_roster_players p join endzone_private.endzone_ai_sponsor_profiles a on a.coach_user=p.user_id and a.roster_slot=p.slot
 where p.user_id=u and a.debut_age+yr-a.debut_world_year>=38
 and not exists(select 1 from endzone_private.endzone_contracts c where c.coach_user=u and c.roster_slot=p.slot and c.closed_at is null)
 ) q;
 select coalesce(jsonb_agg(q.legacy||jsonb_build_object('replacement',q.replacement,'retiredAt',q.retired_at) order by q.retired_at desc),'[]'::jsonb) into archives
 from (select legacy,replacement,retired_at from endzone_private.endzone_ai_retirement_archive where coach_user=u order by retired_at desc,identity_id limit 50) q;
 return jsonb_build_object('revision',rev,'worldYear',yr,'candidates',candidates,'retired',archives);
end$$;
create function endzone_private.endzone_ai_retired_legacy(p_identity uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare u uuid:=endzone_private.recruitment_account();r endzone_private.endzone_ai_retirement_archive%rowtype;
begin
 select * into r from endzone_private.endzone_ai_retirement_archive where coach_user=u and identity_id=p_identity;
 if not found then raise exception 'LEGACY_REQUIRED';end if;
 return jsonb_build_object('legacy',r.legacy,'replacement',r.replacement,'history',r.history,'retiredAt',r.retired_at);
end$$;
-- A new identity starts a fresh health snapshot, but slot health revision stays
-- monotonic so old match/medical requests cannot mutate the rookie.
alter table endzone_private.endzone_health_events drop constraint endzone_health_events_event_kind_check,
 add constraint endzone_health_events_event_kind_check check(event_kind in ('exposure','rest','recovery','clearance','identity_reset'));
-- Youth academy hook (Step 42): 0 here, replaced in facilities-staging.sql.
create function endzone_private.endzone_rookie_rating_bonus(p_user uuid) returns int
language sql stable security definer set search_path='' as $$select 0$$;
revoke all on function endzone_private.endzone_rookie_rating_bonus(uuid) from public,anon,authenticated;
create function endzone_private.endzone_replace_retired_ai(p_slot int,p_identity uuid,p_revision bigint,p_request uuid) returns jsonb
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
 new_rating:=50+mod(get_byte(uuid_send(seed),2),16)+endzone_private.endzone_rookie_rating_bonus(u);
 new_salary:=endzone_private.endzone_ai_market_salary(r.position,new_rating,0);
 select coalesce(sum(p.salary_cents),0),coalesce(sum(p.salary_cents) filter(where not exists(select 1 from endzone_private.endzone_contracts c where c.coach_user=u and c.roster_slot=p.slot and c.closed_at is null)),0)
 into payroll,ai_payroll from public.endzone_roster_players p where p.user_id=u;
 select coalesce(sum(c.reserved_cents),0),coalesce(sum(greatest(0,c.original_ai_salary_cents-c.salary_cents)),0),coalesce(sum(c.original_ai_salary_cents),0)
 into reserves,restore_cap,restore_cash from endzone_private.endzone_contracts c where c.coach_user=u and c.closed_at is null;
 if payroll-r.salary_cents+new_salary+restore_cap>f.salary_cap_cents then raise exception 'SALARY_CAP';end if;
 if ai_payroll-r.salary_cents+new_salary+reserves+restore_cash>f.balance_cents then raise exception 'INSUFFICIENT_RESERVED_CASH';end if;
 -- Use durable identity links, never aggregate a previous generation's slot-only receipts.
 select jsonb_build_object('verifiedGames',count(distinct m.match_id),'totalPlays',coalesce(sum(m.plays),0)) into match_stats
 from endzone_private.endzone_ai_match_identities d join endzone_private.endzone_match_player_receipts m on m.match_id=d.match_id and m.player_id=d.player_id and m.user_id=u and m.slot=p_slot and m.player_kind='ai' and m.plays>0
 where d.identity_id=a.identity_id;
 legacy:=jsonb_build_object('identityId',a.identity_id,'slot',p_slot,'name',r.name,'position',r.position,'rating',r.rating,'debutAge',a.debut_age,'debutYear',a.debut_world_year,'retirementAge',age_no,'retirementYear',yr,'elapsedYears',yr-a.debut_world_year,
 'gamesPlayed',a.matches,'walletCents',a.wallet_cents,'credits',a.credits,'salaryCents',r.salary_cents,'careerSalaryCents',coalesce((select sum(amount_cents) from endzone_private.endzone_ai_salary_payments where identity_id=a.identity_id and coach_user=u),0),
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
create function public.endzone_ai_retirement_overview() returns jsonb language sql stable security invoker set search_path='' as $$select endzone_private.endzone_ai_retirement_overview()$$;
create function public.endzone_ai_retired_legacy(p_identity uuid) returns jsonb language sql stable security invoker set search_path='' as $$select endzone_private.endzone_ai_retired_legacy(p_identity)$$;
create function public.endzone_replace_retired_ai(p_slot int,p_identity uuid,p_revision bigint,p_request uuid) returns jsonb language sql security invoker set search_path='' as $$select endzone_private.endzone_replace_retired_ai(p_slot,p_identity,p_revision,p_request)$$;
revoke all on function endzone_private.endzone_ai_wants_retirement(uuid,int,int),endzone_private.endzone_ai_retirement_reason(uuid,int,uuid,int,int),endzone_private.endzone_ai_retirement_overview(),endzone_private.endzone_ai_retired_legacy(uuid),endzone_private.endzone_replace_retired_ai(int,uuid,bigint,uuid),public.endzone_ai_retirement_overview(),public.endzone_ai_retired_legacy(uuid),public.endzone_replace_retired_ai(int,uuid,bigint,uuid) from public,anon,authenticated;
grant execute on function endzone_private.endzone_ai_retirement_overview(),endzone_private.endzone_ai_retired_legacy(uuid),endzone_private.endzone_replace_retired_ai(int,uuid,bigint,uuid),public.endzone_ai_retirement_overview(),public.endzone_ai_retired_legacy(uuid),public.endzone_replace_retired_ai(int,uuid,bigint,uuid) to authenticated;

-- Bind personal sport sponsorship acceptance to the active identity. Old clients
-- retain compatibility on untouched slots, but cannot accidentally sponsor a
-- rookie from a stale veteran offer after replacement.
create function endzone_private.endzone_accept_ai_sponsor_core(p_slot int,p_request uuid,p_brand text,p_cash bigint,p_gift text) returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=endzone_private.recruitment_account(); a endzone_private.endzone_ai_sponsor_profiles%rowtype;s endzone_private.endzone_sponsor_programs%rowtype; prior endzone_private.endzone_ai_sponsor_contracts%rowtype;offer jsonb;gift text;value bigint;started timestamptz:=clock_timestamp();
begin
 if p_slot is null or p_slot not between 1 and 53 or p_request is null or p_brand is null or p_cash is null then raise exception 'INVALID_AI_SPONSOR';end if;
 perform user_id from public.endzone_franchises where user_id=u for update;
 if not found then raise exception 'TEAM_REQUIRED';end if;
 if exists(select 1 from endzone_private.endzone_match_roster_locks where franchise_user=u) then raise exception 'ROSTER_LOCKED';end if;
 perform endzone_private.endzone_ai_sponsor_snapshot(p_slot);
 insert into endzone_private.endzone_ai_sponsor_profiles(coach_user,roster_slot) values(u,p_slot) on conflict do nothing;
 select * into a from endzone_private.endzone_ai_sponsor_profiles where coach_user=u and roster_slot=p_slot for update;
 select * into prior from endzone_private.endzone_ai_sponsor_contracts where request_id=p_request;
 if found then
  if prior.identity_id<>a.identity_id or prior.brand<>p_brand or prior.cash_cents<>p_cash or prior.gift_id is distinct from p_gift then raise exception 'REQUEST_CONFLICT';end if;
  return endzone_private.endzone_ai_sponsor_snapshot(p_slot);
 end if;
 select * into s from endzone_private.endzone_sponsor_programs where brand=p_brand for update;
 if not found then raise exception 'UNKNOWN_SPONSOR';end if;
 select x into offer from jsonb_array_elements(endzone_private.endzone_ai_sponsor_snapshot(p_slot)->'offers') x where x->>'brand'=p_brand;
 if not coalesce((offer->>'eligible')::boolean,false) then raise exception 'SPONSOR_INELIGIBLE';end if;
 gift:=offer->>'giftId';value:=(offer->>'giftValueCents')::bigint;
 if s.athlete_cents<>p_cash or gift is distinct from p_gift then raise exception 'SPONSOR_OFFER_CHANGED';end if;
 if a.wallet_cents>9007199254740991-p_cash then raise exception 'WALLET_LIMIT';end if;
 update endzone_private.endzone_sponsor_programs set remaining_cents=remaining_cents-p_cash-value where brand=p_brand and remaining_cents>=p_cash+value;
 if not found then raise exception 'SPONSOR_BUDGET';end if;
 update endzone_private.endzone_ai_sponsor_profiles set wallet_cents=wallet_cents+p_cash where identity_id=a.identity_id;
 insert into endzone_private.endzone_ai_sponsor_contracts(identity_id,coach_user,roster_slot,request_id,brand,cash_cents,gift_id,gift_value_cents,starts_at,ends_at)
 values(a.identity_id,u,p_slot,p_request,p_brand,p_cash,gift,value,started,started+s.days*interval '1 day');
 return endzone_private.endzone_ai_sponsor_snapshot(p_slot);
end$$;

create or replace function endzone_private.endzone_ai_sponsor_snapshot(p_slot int) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare u uuid:=endzone_private.recruitment_account();r public.endzone_roster_players%rowtype; a endzone_private.endzone_ai_sponsor_profiles%rowtype; lv int; active boolean; offers jsonb; terms jsonb;
begin
 select * into r from public.endzone_roster_players where user_id=u and slot=p_slot;
 if not found or exists(select 1 from endzone_private.endzone_contracts where coach_user=u and roster_slot=p_slot and closed_at is null) then raise exception 'AI_REQUIRED';end if;
 select * into a from endzone_private.endzone_ai_sponsor_profiles where coach_user=u and roster_slot=p_slot;
 lv:=case when r.rating<55 then 1 when r.rating<65 then 5 when r.rating<78 then 15 when r.rating<90 then 35 else 60 end;
 select exists(select 1 from endzone_private.endzone_ai_sponsor_contracts where identity_id=a.identity_id and ends_at>now()) into active;
 select coalesce(jsonb_agg(jsonb_build_object('brand',s.brand,'days',s.days,'cashCents',s.athlete_cents,'giftId',g.gear_id,'giftValueCents',coalesce(g.price_cents,0),
 'renewal',exists(select 1 from endzone_private.endzone_ai_sponsor_contracts c where c.identity_id=a.identity_id and c.brand=s.brand),
 'eligible',not active and lv>=s.athlete_level and coalesce(a.matches,0)>=s.athlete_matches and s.remaining_cents>=s.athlete_cents) order by s.athlete_level,s.brand),'[]') into offers
 from endzone_private.endzone_sponsor_programs s
 left join lateral(select e.gear_id,e.price_cents from endzone_private.endzone_equipment_catalog e where e.gear_id=any(s.gift_ids) and r.position=any(e.positions) and e.min_level<=lv and e.price_cents<=s.remaining_cents-s.athlete_cents order by e.price_cents desc,e.gear_id limit 1) g on true;
 select coalesce(jsonb_agg(jsonb_build_object('contractId',c.contract_id,'brand',c.brand,'cashCents',c.cash_cents,'giftId',c.gift_id,'startsAt',c.starts_at,'endsAt',c.ends_at,'active',c.ends_at>now()) order by c.starts_at desc),'[]') into terms from endzone_private.endzone_ai_sponsor_contracts c where c.identity_id=a.identity_id;
 return jsonb_build_object('slot',p_slot,'identityId',a.identity_id,'rating',r.rating,'matches',coalesce(a.matches,0),'walletCents',coalesce(a.wallet_cents,0),'offers',offers,'contracts',terms,'credits',coalesce(a.credits,0),'personality',endzone_private.endzone_ai_personality(a.identity_id),'assets',coalesce((select jsonb_agg(jsonb_build_object('kind',o.asset_kind,'id',o.asset_id,'moneyCents',o.paid_money_cents,'credits',o.paid_credits) order by o.acquired_at,o.asset_id) from endzone_private.endzone_ai_personal_assets o where o.identity_id=a.identity_id),'[]'::jsonb),'salaryCents',r.salary_cents,'salaryHistory',coalesce((select jsonb_agg(jsonb_build_object('paymentId',p.payment_id,'amountCents',p.amount_cents,'paidAt',p.paid_at,'walletAfterCents',p.wallet_after_cents) order by p.paid_at desc,p.payment_id) from endzone_private.endzone_ai_salary_payments p where p.identity_id=a.identity_id),'[]'::jsonb),'lastDecision',(select d.decision from endzone_private.endzone_ai_spending_reviews d where d.identity_id=a.identity_id order by d.created_at desc,d.request_id limit 1));
end$$;

create or replace function endzone_private.endzone_accept_ai_sponsor(p_slot int,p_request uuid,p_brand text,p_cash bigint,p_gift text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare u uuid:=endzone_private.recruitment_account();
begin
 perform 1 from public.endzone_franchises where user_id=u for update;
 if not found then raise exception 'FRANCHISE_REQUIRED';end if;
 if exists(select 1 from endzone_private.endzone_ai_retirement_archive where coach_user=u and roster_slot=p_slot) then raise exception 'AI_IDENTITY_REQUIRED';end if;
 return endzone_private.endzone_accept_ai_sponsor_core(p_slot,p_request,p_brand,p_cash,p_gift);
end$$;
create function endzone_private.endzone_accept_ai_sponsor_identity(p_slot int,p_identity uuid,p_request uuid,p_brand text,p_cash bigint,p_gift text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare u uuid:=endzone_private.recruitment_account();
begin
 perform 1 from public.endzone_franchises where user_id=u for update;
 if not found then raise exception 'FRANCHISE_REQUIRED';end if;
 if p_identity is null or not exists(select 1 from endzone_private.endzone_ai_sponsor_profiles where coach_user=u and roster_slot=p_slot and identity_id=p_identity) then raise exception 'STALE_AI_IDENTITY';end if;
 return endzone_private.endzone_accept_ai_sponsor_core(p_slot,p_request,p_brand,p_cash,p_gift);
end$$;
create function public.endzone_accept_ai_sponsor_identity(p_slot int,p_identity uuid,p_request uuid,p_brand text,p_cash bigint,p_gift text) returns jsonb language sql security invoker set search_path='' as $$select endzone_private.endzone_accept_ai_sponsor_identity(p_slot,p_identity,p_request,p_brand,p_cash,p_gift)$$;
revoke all on function endzone_private.endzone_accept_ai_sponsor_core(int,uuid,text,bigint,text),endzone_private.endzone_accept_ai_sponsor_identity(int,uuid,uuid,text,bigint,text),public.endzone_accept_ai_sponsor_identity(int,uuid,uuid,text,bigint,text) from public,anon,authenticated;
grant execute on function endzone_private.endzone_accept_ai_sponsor_identity(int,uuid,uuid,text,bigint,text),public.endzone_accept_ai_sponsor_identity(int,uuid,uuid,text,bigint,text) to authenticated;
commit;
