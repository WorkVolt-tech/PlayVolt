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
 new_rating:=50+mod(get_byte(uuid_send(seed),2),16);
 new_salary:=endzone_private.endzone_ai_market_salary(r.position,new_rating,0);
 select coalesce(sum(p.salary_cents),0),coalesce(sum(p.salary_cents) filter(where not exists(select 1 from endzone_private.endzone_contracts c where c.coach_user=u and c.roster_slot=p.slot and c.closed_at is null)),0)
 into payroll,ai_payroll from public.endzone_roster_players p where p.user_id=u;
 select coalesce(sum(c.reserved_cents),0),coalesce(sum(greatest(0,c.original_ai_salary_cents-c.salary_cents)),0),coalesce(sum(c.original_ai_salary_cents),0)
 into reserves,restore_cap,restore_cash from endzone_private.endzone_contracts c where c.coach_user=u and c.closed_at is null;
 if payroll-r.salary_cents+new_salary+restore_cap>f.salary_cap_cents then raise exception 'SALARY_CAP';end if;
 if ai_payroll-r.salary_cents+new_salary+reserves+restore_cash>f.balance_cents then raise exception 'INSUFFICIENT_RESERVED_CASH';end if;
 -- Match spending reviews carry the durable identity. Never count slot-only
 -- receipts from a different generation; retain the authoritative matches counter.
 select jsonb_build_object('verifiedGames',count(distinct m.match_id),'totalPlays',coalesce(sum(m.plays),0)) into match_stats
 from endzone_private.endzone_ai_spending_reviews d join endzone_private.endzone_match_player_receipts m on m.match_id=d.match_id and m.user_id=u and m.slot=p_slot and m.player_kind='ai' and m.plays>0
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
 'matches',coalesce((select jsonb_agg(to_jsonb(m) order by m.match_id,m.player_id) from endzone_private.endzone_ai_spending_reviews d join endzone_private.endzone_match_player_receipts m on m.match_id=d.match_id and m.user_id=u and m.slot=p_slot and m.player_kind='ai' and m.plays>0 where d.identity_id=a.identity_id),'[]'::jsonb)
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
commit;
