-- Step 112 (owner 2026-12-27: "A coach can also send the player a request" / "Go for it" — approved with Step 108).
-- "Ask to part ways": a mutual release a coach proposes to a real athlete under contract.
-- * The coach offers a buyout from $0 up to the full remaining guaranteed salary, with an optional note (≤ 200 chars).
-- * The athlete accepts, declines or counters (an amount above the offer, up to the full remaining salary); the coach
--   accepts the counter or withdraws. One open request per contract; it expires 3 days after it was sent or last
--   countered. Accepting releases the contract at the agreed amount through the same checks as a release (no match in
--   progress, salary cap and cash to restore the computer player), so it can fail with nothing changed.
-- * On acceptance (endzone_part_ways_release): the agreed amount goes to the athlete's wallet, the contract closes,
--   the spot goes back to its computer player, the coach's reserved salary for the contract is freed; the existing
--   release triggers send contract_closed / release_paid. New notices part_ways_request (to the athlete) and
--   part_ways_status (to the other side on every answer).
begin;
alter table endzone_private.endzone_career_notifications
 drop constraint endzone_career_notifications_kind_check,
 add constraint endzone_career_notifications_kind_check check(kind in('application','application_status','contract_offer','offer_status','contract_signed','contract_closed','salary_paid','release_paid','match_invitation','invitation_status','match_result','athlete_match','renewal_offer','renewal_status','trade_completed','ai_payroll','ai_renewal','ai_offer','ai_signed','athlete_retired','ai_retired','gear_offer','gear_offer_status','sponsor_signed','sponsor_bonus','sponsor_expired','lifestyle_signed','season_scheduled','league_replay','league_void','playoff_berth','playoff_missed','playoff_eliminated','league_champion','playing_time_complaint','coach_talk','practice_scheduled','part_ways_request','part_ways_status'));

-- A part-ways release pays the agreed amount; what the athlete gave up of his remaining salary is recorded as waived,
-- so the released-contract rules hold with severance + waived = the full remaining salary (plain releases waive 0).
alter table endzone_private.endzone_contracts
 add column waived_cents bigint not null default 0 check(waived_cents>=0),
 drop constraint endzone_contract_remaining_reserve,
 drop constraint endzone_closed_contract_paid,
 add constraint endzone_contract_remaining_reserve check(
 paid_seasons between 0 and seasons and severance_cents>=0 and
 reserved_cents=salary_cents*(seasons-paid_seasons)+case when bonus_paid then 0 else bonus_cents end-severance_cents-waived_cents and reserved_cents>=0),
 add constraint endzone_closed_contract_paid check(
 (released_at is null and severance_cents=0 and waived_cents=0 and (closed_at is null or (bonus_paid and paid_seasons=seasons and reserved_cents=0)))
 or (released_at is not null and closed_at is not null and released_at=closed_at and bonus_paid and paid_seasons<seasons and severance_cents+waived_cents=salary_cents*(seasons-paid_seasons) and reserved_cents=0));

create table endzone_private.endzone_part_ways(
 request_id uuid primary key,
 contract_id uuid not null references endzone_private.endzone_contracts(contract_id) on delete cascade,
 coach_user uuid not null,
 athlete_user uuid not null,
 athlete_slot int not null,
 offer_cents bigint not null check(offer_cents>=0),
 counter_cents bigint check(counter_cents>=0),
 note text check(note is null or char_length(note)<=200),
 status text not null default 'open' check(status in('open','countered','accepted','declined','withdrawn','expired')),
 agreed_cents bigint,
 created_at timestamptz not null default clock_timestamp(),
 expires_at timestamptz not null default clock_timestamp()+interval '3 days',
 resolved_at timestamptz,
 check((status in('open','countered'))=(resolved_at is null)),
 check(status<>'countered' or counter_cents>offer_cents)
);
create unique index endzone_one_open_part_ways on endzone_private.endzone_part_ways(contract_id) where status in('open','countered');
create index endzone_part_ways_athlete on endzone_private.endzone_part_ways(athlete_user,created_at desc);
create index endzone_part_ways_coach on endzone_private.endzone_part_ways(coach_user,created_at desc);
alter table endzone_private.endzone_part_ways enable row level security;
revoke all on endzone_private.endzone_part_ways from public,anon,authenticated;

-- Release at an agreed amount (≤ the full remaining salary). Same checks and effects as endzone_release_contract,
-- except the athlete receives the agreed amount; the full reserved salary is freed.
create function endzone_private.endzone_part_ways_release(p_contract uuid,p_amount bigint) returns bigint
language plpgsql security definer set search_path='' as $$
declare c endzone_private.endzone_contracts%rowtype;ath public.endzone_athletes%rowtype;f public.endzone_franchises%rowtype;r public.endzone_roster_players%rowtype;
 payroll bigint;ai_payroll bigint;reserves bigint;restore_cash bigint;restore_cap bigint;full_amount bigint;next_wallet bigint;next_balance bigint;pay_id uuid:=gen_random_uuid();closed_time timestamptz;
begin
 select * into c from endzone_private.endzone_contracts where contract_id=p_contract;
 if not found then raise exception 'CONTRACT_REQUIRED';end if;
 select * into ath from public.endzone_athletes where user_id=c.athlete_user and slot=c.athlete_slot for update;
 if not found then raise exception 'ATHLETE_REQUIRED';end if;
 if exists(select 1 from endzone_private.endzone_release_payments where contract_id=p_contract) then raise exception 'CONTRACT_CLOSED';end if;
 select * into f from public.endzone_franchises where user_id=c.coach_user for update;
 select * into c from endzone_private.endzone_contracts where contract_id=p_contract for update;
 if c.closed_at is not null then raise exception 'CONTRACT_CLOSED';end if;
 if not c.bonus_paid or c.paid_seasons>=c.seasons then raise exception 'RELEASE_NOT_AVAILABLE';end if;
 if exists(select 1 from endzone_private.endzone_match_roster_locks where franchise_user=c.coach_user) then raise exception 'ROSTER_LOCKED';end if;
 full_amount:=c.salary_cents*(c.seasons-c.paid_seasons);
 if p_amount is null or p_amount<0 or p_amount>full_amount then raise exception 'INVALID_AMOUNT';end if;
 select * into r from public.endzone_roster_players where user_id=c.coach_user and slot=c.roster_slot for update;
 if not found or r.salary_cents<>c.salary_cents then raise exception 'ROSTER_CONFLICT';end if;
 if c.reserved_cents<>full_amount then raise exception 'RESERVE_CONFLICT';end if;
 select coalesce(sum(p.salary_cents),0),coalesce(sum(p.salary_cents) filter(where not exists(select 1 from endzone_private.endzone_contracts x where x.coach_user=p.user_id and x.roster_slot=p.slot and x.closed_at is null)),0)
  into payroll,ai_payroll from public.endzone_roster_players p where p.user_id=c.coach_user;
 select coalesce(sum(reserved_cents),0),coalesce(sum(original_ai_salary_cents),0),coalesce(sum(greatest(0,original_ai_salary_cents-salary_cents)),0)
  into reserves,restore_cash,restore_cap from endzone_private.endzone_contracts where coach_user=c.coach_user and closed_at is null and contract_id<>p_contract;
 if payroll-c.salary_cents+c.original_ai_salary_cents+restore_cap>f.salary_cap_cents then raise exception 'RESTORE_SALARY_CAP';end if;
 if f.balance_cents<p_amount+ai_payroll+c.original_ai_salary_cents+reserves+restore_cash then raise exception 'INSUFFICIENT_RESERVED_CASH';end if;
 update endzone_private.endzone_applications set status='withdrawn',resolved_at=now() where athlete_user=c.athlete_user and athlete_slot=c.athlete_slot and status='pending';
 next_wallet:=ath.wallet_cents+p_amount;next_balance:=f.balance_cents-p_amount;closed_time:=clock_timestamp();
 if next_wallet>9007199254740991 then raise exception 'WALLET_LIMIT';end if;
 update public.endzone_athletes set wallet_cents=next_wallet where user_id=c.athlete_user and slot=c.athlete_slot;
 update public.endzone_franchises set balance_cents=next_balance,roster_revision=roster_revision+1 where user_id=c.coach_user;
 update endzone_private.endzone_contracts set closed_at=closed_time,released_at=closed_time,severance_cents=p_amount,waived_cents=full_amount-p_amount,reserved_cents=0 where contract_id=p_contract;
 update public.endzone_roster_players set salary_cents=c.original_ai_salary_cents where user_id=c.coach_user and slot=c.roster_slot;
 update endzone_private.endzone_free_agents set listed=false,updated_at=now() where user_id=c.athlete_user and slot=c.athlete_slot;
 insert into endzone_private.endzone_release_payments(contract_id,payment_id,amount_cents,wallet_after_cents,franchise_after_cents,payer_user) values(p_contract,pay_id,p_amount,next_wallet,next_balance,c.coach_user);
 if p_amount>0 then
  insert into public.endzone_financial_ledger(user_id,entry_id,kind,amount_cents,balance_after_cents) values(c.coach_user,pay_id,'severance',-p_amount,next_balance);
 end if;
 return p_amount;
end$$;

-- Lapses requests past their time (called by every part-ways call).
create function endzone_private.endzone_part_ways_expire() returns void language sql security definer set search_path='' as $$
 update endzone_private.endzone_part_ways set status='expired',resolved_at=clock_timestamp() where status in('open','countered') and expires_at<clock_timestamp()
$$;

create function endzone_private.endzone_part_ways_json(w endzone_private.endzone_part_ways,p_side text) returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('requestId',w.request_id,'contractId',w.contract_id,'side',p_side,'athleteSlot',w.athlete_slot,
  'athlete',(select name from public.endzone_athletes where user_id=w.athlete_user and slot=w.athlete_slot),
  'team',(select name from public.endzone_franchises where user_id=w.coach_user),
  'offerCents',w.offer_cents,'counterCents',w.counter_cents,'agreedCents',w.agreed_cents,'note',w.note,'status',w.status,
  'fullCents',(select c.salary_cents*greatest(0,c.seasons-c.paid_seasons) from endzone_private.endzone_contracts c where c.contract_id=w.contract_id),
  'createdAt',w.created_at,'expiresAt',w.expires_at)
$$;

create function endzone_private.endzone_part_ways_offer(p_contract uuid,p_amount bigint,p_note text,p_request uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare u uuid:=endzone_private.recruitment_account();c endzone_private.endzone_contracts%rowtype;w endzone_private.endzone_part_ways%rowtype;full_amount bigint;note text:=nullif(trim(p_note),'');
begin
 if p_contract is null or p_amount is null or p_request is null then raise exception 'INVALID_REQUEST';end if;
 perform endzone_private.endzone_part_ways_expire();
 select * into w from endzone_private.endzone_part_ways where request_id=p_request;
 if found then
  if w.coach_user<>u or w.contract_id<>p_contract or w.offer_cents<>p_amount then raise exception 'REQUEST_CONFLICT';end if;
  return endzone_private.endzone_part_ways_json(w,'coach');
 end if;
 perform 1 from public.endzone_franchises where user_id=u for update;
 select * into c from endzone_private.endzone_contracts where contract_id=p_contract and coach_user=u for update;
 if not found then raise exception 'CONTRACT_REQUIRED';end if;
 if c.closed_at is not null then raise exception 'CONTRACT_CLOSED';end if;
 if not c.bonus_paid or c.paid_seasons>=c.seasons then raise exception 'RELEASE_NOT_AVAILABLE';end if;
 if exists(select 1 from endzone_private.endzone_match_roster_locks where franchise_user=u) then raise exception 'ROSTER_LOCKED';end if;
 full_amount:=c.salary_cents*(c.seasons-c.paid_seasons);
 if p_amount<0 or p_amount>full_amount then raise exception 'INVALID_AMOUNT';end if;
 if note is not null and char_length(note)>200 then raise exception 'NOTE_TOO_LONG';end if;
 if exists(select 1 from endzone_private.endzone_part_ways where contract_id=p_contract and status in('open','countered')) then raise exception 'REQUEST_OPEN';end if;
 insert into endzone_private.endzone_part_ways(request_id,contract_id,coach_user,athlete_user,athlete_slot,offer_cents,note)
 values(p_request,p_contract,u,c.athlete_user,c.athlete_slot,p_amount,note) returning * into w;
 perform endzone_private.endzone_emit_career_notification(c.athlete_user,'part-ways:'||w.request_id,'part_ways_request',
  jsonb_build_object('requestId',w.request_id,'slot',c.athlete_slot,'team',(select name from public.endzone_franchises where user_id=u),'amountCents',p_amount,'note',note));
 return endzone_private.endzone_part_ways_json(w,'coach');
end$$;

-- Athlete: accept | decline | counter (p_amount). Coach: accept (the counter) | withdraw.
create function endzone_private.endzone_part_ways_respond(p_request uuid,p_action text,p_amount bigint) returns jsonb
language plpgsql security definer set search_path='' as $$
declare u uuid:=endzone_private.recruitment_account();w endzone_private.endzone_part_ways%rowtype;side text;full_amount bigint;agreed bigint;other uuid;
begin
 if p_request is null or p_action not in('accept','decline','counter','withdraw') then raise exception 'INVALID_REQUEST';end if;
 perform endzone_private.endzone_part_ways_expire();
 select * into w from endzone_private.endzone_part_ways where request_id=p_request;
 if not found or u not in(w.coach_user,w.athlete_user) then raise exception 'REQUEST_REQUIRED';end if;
 side:=case when u=w.coach_user then 'coach' else 'athlete' end;
 -- Lock order as in a release: athlete, franchise, then the request.
 perform 1 from public.endzone_athletes where user_id=w.athlete_user and slot=w.athlete_slot for update;
 perform 1 from public.endzone_franchises where user_id=w.coach_user for update;
 select * into w from endzone_private.endzone_part_ways where request_id=p_request for update;
 if w.status not in('open','countered') then
  -- A repeated answer that already went through returns the same result.
  if (p_action='accept' and w.status='accepted') or (p_action='decline' and w.status='declined') or (p_action='withdraw' and w.status='withdrawn') then return endzone_private.endzone_part_ways_json(w,side);end if;
  raise exception 'REQUEST_CLOSED';
 end if;
 select c.salary_cents*greatest(0,c.seasons-c.paid_seasons) into full_amount from endzone_private.endzone_contracts c where c.contract_id=w.contract_id;
 if side='athlete' then
  if w.status<>'open' then raise exception 'WAITING_FOR_COACH';end if;
  if p_action='withdraw' then raise exception 'INVALID_REQUEST';end if;
  if p_action='counter' then
   if p_amount is null or p_amount<=w.offer_cents or p_amount>full_amount then raise exception 'INVALID_AMOUNT';end if;
   update endzone_private.endzone_part_ways set status='countered',counter_cents=p_amount,expires_at=clock_timestamp()+interval '3 days' where request_id=p_request returning * into w;
  elsif p_action='decline' then
   update endzone_private.endzone_part_ways set status='declined',resolved_at=clock_timestamp() where request_id=p_request returning * into w;
  else agreed:=w.offer_cents;
  end if;
 else
  if p_action in('decline','counter') then raise exception 'INVALID_REQUEST';end if;
  if p_action='withdraw' then
   update endzone_private.endzone_part_ways set status='withdrawn',resolved_at=clock_timestamp() where request_id=p_request returning * into w;
  else
   if w.status<>'countered' then raise exception 'WAITING_FOR_ATHLETE';end if;
   agreed:=w.counter_cents;
  end if;
 end if;
 if agreed is not null then
  perform endzone_private.endzone_part_ways_release(w.contract_id,agreed);
  update endzone_private.endzone_part_ways set status='accepted',agreed_cents=agreed,resolved_at=clock_timestamp() where request_id=p_request returning * into w;
 end if;
 other:=case when side='coach' then w.athlete_user else w.coach_user end;
 perform endzone_private.endzone_emit_career_notification(other,'part-ways:'||w.request_id||':'||w.status,'part_ways_status',
  jsonb_build_object('requestId',w.request_id,'slot',w.athlete_slot,'status',w.status,'athlete',(select name from public.endzone_athletes where user_id=w.athlete_user and slot=w.athlete_slot),
   'team',(select name from public.endzone_franchises where user_id=w.coach_user),'amountCents',coalesce(w.agreed_cents,w.counter_cents,w.offer_cents)));
 return endzone_private.endzone_part_ways_json(w,side);
end$$;

create function endzone_private.endzone_part_ways_list() returns jsonb
language plpgsql security definer set search_path='' as $$
declare u uuid:=endzone_private.recruitment_account();
begin
 perform endzone_private.endzone_part_ways_expire();
 return coalesce((select jsonb_agg(endzone_private.endzone_part_ways_json(w,case when w.coach_user=u then 'coach' else 'athlete' end) order by w.created_at desc)
  from (select * from endzone_private.endzone_part_ways where u in(coach_user,athlete_user) order by created_at desc limit 30) w),'[]'::jsonb);
end$$;

create function public.endzone_part_ways_offer(p_contract uuid,p_amount bigint,p_note text,p_request uuid) returns jsonb language sql security invoker set search_path='' as $$select endzone_private.endzone_part_ways_offer(p_contract,p_amount,p_note,p_request)$$;
create function public.endzone_part_ways_respond(p_request uuid,p_action text,p_amount bigint) returns jsonb language sql security invoker set search_path='' as $$select endzone_private.endzone_part_ways_respond(p_request,p_action,p_amount)$$;
create function public.endzone_part_ways_list() returns jsonb language sql security invoker set search_path='' as $$select endzone_private.endzone_part_ways_list()$$;

revoke all on function endzone_private.endzone_part_ways_release(uuid,bigint),endzone_private.endzone_part_ways_expire(),endzone_private.endzone_part_ways_json(endzone_private.endzone_part_ways,text),
 endzone_private.endzone_part_ways_offer(uuid,bigint,text,uuid),endzone_private.endzone_part_ways_respond(uuid,text,bigint),endzone_private.endzone_part_ways_list(),
 public.endzone_part_ways_offer(uuid,bigint,text,uuid),public.endzone_part_ways_respond(uuid,text,bigint),public.endzone_part_ways_list() from public,anon,authenticated;
grant execute on function endzone_private.endzone_part_ways_offer(uuid,bigint,text,uuid),endzone_private.endzone_part_ways_respond(uuid,text,bigint),endzone_private.endzone_part_ways_list(),
 public.endzone_part_ways_offer(uuid,bigint,text,uuid),public.endzone_part_ways_respond(uuid,text,bigint),public.endzone_part_ways_list() to authenticated;
do $$begin if exists(select 1 from pg_roles where rolname='service_role') then
 execute 'revoke all on endzone_private.endzone_part_ways from service_role';
 end if;end$$;
commit;
