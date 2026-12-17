-- P10 fully paid contract closure; retain contracts and payments permanently.
begin;
alter table endzone_private.endzone_contracts
 add column closed_at timestamptz,
 drop constraint endzone_contracts_athlete_user_athlete_slot_key,
 drop constraint endzone_contracts_coach_user_roster_slot_key,
 add constraint endzone_closed_contract_paid check(closed_at is null or (bonus_paid and paid_seasons=seasons and reserved_cents=0));
create unique index endzone_one_active_athlete_contract on endzone_private.endzone_contracts(athlete_user,athlete_slot) where closed_at is null;
create unique index endzone_one_active_roster_contract on endzone_private.endzone_contracts(coach_user,roster_slot) where closed_at is null;
create or replace function endzone_private.list_free_agent(p_slot int,p_salary bigint,p_listed boolean) returns void language plpgsql security definer set search_path='' as $$
declare u uuid:=endzone_private.recruitment_account();begin
 if p_slot is null or p_slot not between 1 and 3 or p_listed is null or p_salary is null or p_salary not between 1000000 and 35000000000 then raise exception 'INVALID_LISTING';end if;
 perform 1 from public.endzone_athletes where user_id=u and slot=p_slot for update;
 if not found then raise exception 'ATHLETE_REQUIRED';end if;
 if p_listed and exists(select 1 from endzone_private.endzone_contracts where athlete_user=u and athlete_slot=p_slot and closed_at is null) then raise exception 'ALREADY_SIGNED';end if;
 insert into endzone_private.endzone_free_agents(user_id,slot,salary_cents,listed) values(u,p_slot,p_salary,p_listed)
 on conflict(user_id,slot) do update set salary_cents=excluded.salary_cents,listed=excluded.listed,updated_at=now();
end$$;
create or replace function endzone_private.recruitment_inbox(p_slot int) returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=endzone_private.recruitment_account();result jsonb;listing jsonb;
begin
 if p_slot is not null then
  if not exists(select 1 from public.endzone_athletes where user_id=u and slot=p_slot) then raise exception 'ATHLETE_REQUIRED';end if;
  select jsonb_build_object('listed',listed,'salaryCents',salary_cents) into listing from endzone_private.endzone_free_agents where user_id=u and slot=p_slot;
 elsif not exists(select 1 from public.endzone_coaches where user_id=u) then raise exception 'COACH_REQUIRED';end if;
 select coalesce(jsonb_agg(to_jsonb(t) order by t."createdAt" desc),'[]') into result from (
 select r.application_id as "applicationId",a.name as "athlete",a.position,f.name as "team",r.salary_cents as "salaryCents",
 case when r.status='pending' and exists(select 1 from endzone_private.endzone_contracts c where c.athlete_user=r.athlete_user and c.athlete_slot=r.athlete_slot and c.closed_at is null) then 'closed' when r.status='pending' and r.expires_at<=now() then 'expired' else r.status end as status,r.created_at as "createdAt",r.expires_at as "expiresAt"
 from endzone_private.endzone_applications r join public.endzone_athletes a on a.user_id=r.athlete_user and a.slot=r.athlete_slot
 join public.endzone_franchises f on f.user_id=r.coach_user
 where (p_slot is null and r.coach_user=u) or (p_slot is not null and r.athlete_user=u and r.athlete_slot=p_slot)
 order by (r.status='pending' and r.expires_at>now()) desc,r.created_at desc limit 100
 ) t;
 return jsonb_build_object('listing',listing,'applications',result);
end$$;
create or replace function endzone_private.check_offer_budget(p_coach uuid,p_position text,p_salary bigint,p_bonus bigint) returns void
language plpgsql security invoker set search_path='' as $$
declare cap bigint;cash bigint;payroll bigint;replacement bigint;
begin
 select salary_cap_cents,balance_cents into cap,cash from public.endzone_franchises where user_id=p_coach for update;
 if not found then raise exception 'TEAM_REQUIRED';end if;
 select coalesce(sum(salary_cents),0),max(salary_cents) filter(where position=p_position and not exists(select 1 from endzone_private.endzone_contracts c where c.coach_user=p_coach and c.roster_slot=endzone_roster_players.slot and c.closed_at is null)) into payroll,replacement from public.endzone_roster_players where user_id=p_coach;
 if replacement is null then raise exception 'NO_ROSTER_SLOT';end if;
 if payroll-replacement+p_salary>cap then raise exception 'SALARY_CAP';end if;
 if p_bonus+p_salary>cash then raise exception 'INSUFFICIENT_CASH';end if;
end$$;
create or replace function endzone_private.propose_contract(p_application uuid,p_offer uuid,p_revision int,p_salary bigint,p_seasons int,p_bonus bigint,p_role text) returns uuid
language plpgsql security definer set search_path='' as $$
declare u uuid:=endzone_private.recruitment_account();app endzone_private.endzone_applications%rowtype;old endzone_private.endzone_contract_offers%rowtype;prior endzone_private.endzone_contract_offers%rowtype;side text;pos text;rev int;
begin
 if p_application is null or p_offer is null or p_revision is null or p_revision not between 0 and 19 or p_salary is null or p_salary not between 1000000 and 35000000000 or p_seasons is null or p_seasons not between 1 and 5 or p_bonus is null or p_bonus not between 0 and p_salary or p_role is null or p_role not in ('starter','rotation','backup') then raise exception 'INVALID_TERMS';end if;
 select * into app from endzone_private.endzone_applications where application_id=p_application for update;
 if not found or u not in(app.coach_user,app.athlete_user) then raise exception 'APPLICATION_REQUIRED';end if;
 side:=case when u=app.coach_user then 'coach' else 'athlete' end;
 select * into old from endzone_private.endzone_contract_offers where offer_id=p_offer;
 if found then
  if old.application_id<>p_application or old.proposed_by<>side or old.revision<>p_revision+1 or old.salary_cents<>p_salary or old.seasons<>p_seasons or old.bonus_cents<>p_bonus or old.roster_role<>p_role then raise exception 'REQUEST_CONFLICT';end if;
  return p_offer;
 end if;
 if app.status<>'pending' or app.expires_at<=now() or exists(select 1 from endzone_private.endzone_contracts c where c.athlete_user=app.athlete_user and c.athlete_slot=app.athlete_slot and c.closed_at is null) then raise exception 'APPLICATION_CLOSED';end if;
 select * into prior from endzone_private.endzone_contract_offers where application_id=p_application order by revision desc limit 1;
 rev:=coalesce(prior.revision,0);
 if rev<>p_revision then raise exception 'STALE_OFFER';end if;
 if rev=0 and side<>'coach' then raise exception 'COACH_OFFER_REQUIRED';end if;
 if rev>0 and (prior.status<>'pending' or prior.proposed_by=side) then raise exception 'OFFER_NOT_COUNTERABLE';end if;
 select position into pos from public.endzone_athletes where user_id=app.athlete_user and slot=app.athlete_slot;
 perform endzone_private.check_offer_budget(app.coach_user,pos,p_salary,p_bonus);
 if rev>0 then update endzone_private.endzone_contract_offers set status='superseded' where offer_id=prior.offer_id;end if;
 insert into endzone_private.endzone_contract_offers(offer_id,application_id,revision,proposed_by,salary_cents,seasons,bonus_cents,roster_role)
 values(p_offer,p_application,rev+1,side,p_salary,p_seasons,p_bonus,p_role);
 return p_offer;
end$$;
create or replace function endzone_private.respond_contract(p_application uuid,p_offer uuid,p_action text) returns void
language plpgsql security definer set search_path='' as $$
declare u uuid:=endzone_private.recruitment_account();app endzone_private.endzone_applications%rowtype;o endzone_private.endzone_contract_offers%rowtype;side text;target text;pos text;
begin
 if p_action is null or p_action not in ('agree','reject','withdraw') then raise exception 'INVALID_ACTION';end if;
 select * into app from endzone_private.endzone_applications where application_id=p_application for update;
 if not found or u not in(app.coach_user,app.athlete_user) then raise exception 'APPLICATION_REQUIRED';end if;
 select * into o from endzone_private.endzone_contract_offers where application_id=p_application and offer_id=p_offer;
 if not found then raise exception 'OFFER_REQUIRED';end if;
 side:=case when u=app.coach_user then 'coach' else 'athlete' end;
 if (p_action='withdraw')<>(side=o.proposed_by) then raise exception 'RESPONSE_NOT_ALLOWED';end if;
 target:=case p_action when 'agree' then 'agreed' when 'reject' then 'rejected' else 'withdrawn' end;
 if o.status=target then return;end if;
 if app.status<>'pending' or app.expires_at<=now() or o.status<>'pending' or exists(select 1 from endzone_private.endzone_contracts c where c.athlete_user=app.athlete_user and c.athlete_slot=app.athlete_slot and c.closed_at is null) then raise exception 'OFFER_CLOSED';end if;
 if p_action='agree' then
  select position into pos from public.endzone_athletes where user_id=app.athlete_user and slot=app.athlete_slot;
  perform endzone_private.check_offer_budget(app.coach_user,pos,o.salary_cents,o.bonus_cents);
 end if;
 update endzone_private.endzone_contract_offers set status=target where offer_id=p_offer;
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
create or replace function endzone_private.endzone_pay_contract(p_contract uuid,p_installment int) returns bigint
language plpgsql security definer set search_path='' as $$
declare c endzone_private.endzone_contracts%rowtype; athlete public.endzone_athletes%rowtype; f public.endzone_franchises%rowtype; prior endzone_private.endzone_contract_payments%rowtype;
 amount bigint;other_reserves bigint;ai_payroll bigint;next_wallet bigint;next_balance bigint;pay_id uuid:=gen_random_uuid();
begin
 if p_contract is null or p_installment is null or p_installment not between 0 and 5 then raise exception 'INVALID_PAYMENT';end if;
 select * into c from endzone_private.endzone_contracts where contract_id=p_contract;
 if not found then raise exception 'CONTRACT_REQUIRED';end if;
 -- Same athlete -> franchise lock ordering as signing.
 select * into athlete from public.endzone_athletes where user_id=c.athlete_user and slot=c.athlete_slot for update;
 if not found then raise exception 'ATHLETE_REQUIRED';end if;
 select * into f from public.endzone_franchises where user_id=c.coach_user for update;
 if not found then raise exception 'TEAM_REQUIRED';end if;
 select * into c from endzone_private.endzone_contracts where contract_id=p_contract for update;
 if not found then raise exception 'CONTRACT_REQUIRED';end if;
 select * into prior from endzone_private.endzone_contract_payments where contract_id=p_contract and installment=p_installment;
 if found then return prior.amount_cents;end if;
 if c.closed_at is not null then raise exception 'CONTRACT_CLOSED';end if;
 if p_installment>0 and not exists(select 1 from endzone_private.endzone_contract_season_receipts r where r.contract_id=p_contract and r.installment=p_installment) then raise exception 'SEASON_RECEIPT_REQUIRED';end if;
 if p_installment=0 then
  if c.bonus_paid then raise exception 'PAYMENT_HISTORY_MISMATCH';end if;
  amount:=c.bonus_cents;
 else
  if not c.bonus_paid or p_installment<>c.paid_seasons+1 or p_installment>c.seasons then raise exception 'INSTALLMENT_NOT_DUE';end if;
  amount:=c.salary_cents;
 end if;
 select coalesce(sum(reserved_cents),0) into other_reserves from endzone_private.endzone_contracts where coach_user=c.coach_user;
 select coalesce(sum(p.salary_cents),0) into ai_payroll from public.endzone_roster_players p where p.user_id=c.coach_user and not exists(select 1 from endzone_private.endzone_contracts x where x.coach_user=p.user_id and x.roster_slot=p.slot and x.closed_at is null);
 if c.reserved_cents<amount or f.balance_cents<other_reserves+ai_payroll or f.balance_cents<amount then raise exception 'INSUFFICIENT_RESERVED_CASH';end if;
 next_wallet:=athlete.wallet_cents+amount;next_balance:=f.balance_cents-amount;
 if next_wallet>9007199254740991 then raise exception 'WALLET_LIMIT';end if;
 update public.endzone_athletes set wallet_cents=next_wallet where user_id=c.athlete_user and slot=c.athlete_slot;
 update public.endzone_franchises set balance_cents=next_balance where user_id=c.coach_user;
 update endzone_private.endzone_contracts set reserved_cents=reserved_cents-amount,bonus_paid=(bonus_paid or p_installment=0),paid_seasons=case when p_installment=0 then paid_seasons else p_installment end where contract_id=p_contract;
 insert into endzone_private.endzone_contract_payments(contract_id,installment,payment_id,amount_cents,wallet_after_cents,franchise_after_cents) values(p_contract,p_installment,pay_id,amount,next_wallet,next_balance);
 insert into public.endzone_financial_ledger(user_id,entry_id,kind,amount_cents,balance_after_cents) values(c.coach_user,pay_id,case when p_installment=0 then 'signing_bonus' else 'salary' end,-amount,next_balance);
 return amount;
end$$;
create or replace function endzone_private.endzone_contracts_snapshot(p_slot int) returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=endzone_private.recruitment_account(); result jsonb;
begin
 if p_slot is null then
  if not exists(select 1 from public.endzone_coaches where user_id=u) then raise exception 'COACH_REQUIRED';end if;
 elsif not exists(select 1 from public.endzone_athletes where user_id=u and slot=p_slot) then raise exception 'ATHLETE_REQUIRED';end if;
 select coalesce(jsonb_agg(jsonb_build_object('contractId',c.contract_id,'athlete',a.name,'position',a.position,'team',f.name,'salaryCents',c.salary_cents,'seasons',c.seasons,'bonusCents',c.bonus_cents,'role',c.role,'reservedCents',c.reserved_cents,'paidSeasons',c.paid_seasons,'bonusPaid',c.bonus_paid,'status',case when c.closed_at is null then 'active' else 'expired' end,'closedAt',c.closed_at) order by (c.closed_at is null) desc,c.signed_at desc),'[]') into result
 from endzone_private.endzone_contracts c join public.endzone_athletes a on a.user_id=c.athlete_user and a.slot=c.athlete_slot join public.endzone_franchises f on f.user_id=c.coach_user
 where (p_slot is null and c.coach_user=u) or (p_slot is not null and c.athlete_user=u and c.athlete_slot=p_slot);
 return result;
end$$;
create or replace function endzone_private.endzone_bound_roster_snapshot() returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('revision',f.roster_revision,'capCents',f.salary_cap_cents,'reservedCents',coalesce((select sum(c.reserved_cents) from endzone_private.endzone_contracts c where c.coach_user=f.user_id),0),
 'players',coalesce((select jsonb_agg(jsonb_build_object('slot',p.slot,'position',p.position,'name',coalesce(a.name,p.name),'rating',case when c.contract_id is null then p.rating else null end,'level',a.level,'salaryCents',p.salary_cents,'depth',p.depth,'human',c.contract_id is not null,'health',coalesce(a.health,p.health),'healthRevision',coalesce(a.health_revision,p.health_revision)) order by p.slot)
 from public.endzone_roster_players p left join endzone_private.endzone_contracts c on c.coach_user=p.user_id and c.roster_slot=p.slot and c.closed_at is null left join public.endzone_athletes a on a.user_id=c.athlete_user and a.slot=c.athlete_slot where p.user_id=f.user_id),'[]'::jsonb))
 from public.endzone_franchises f where f.user_id=auth.uid() and coalesce(auth.jwt()->>'is_anonymous','false')='false'
$$;
create or replace function endzone_private.endzone_guard_bound_ai_health() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if (new.health is distinct from old.health or new.health_revision is distinct from old.health_revision) and exists(select 1 from endzone_private.endzone_contracts c where c.coach_user=old.user_id and c.roster_slot=old.slot and c.closed_at is null) then raise exception 'HUMAN_SLOT';end if;
 return new;
end$$;
-- Only trusted season orchestration can expire a contract. Caller must establish that
-- no active match holds the roster and that the season is truly over.
-- Outstanding salary never disappears. Exact retries are safe even after re-signing.
create function endzone_private.endzone_expire_contract(p_contract uuid) returns boolean
language plpgsql security definer set search_path='' as $$
declare c endzone_private.endzone_contracts%rowtype;f public.endzone_franchises%rowtype;r public.endzone_roster_players%rowtype;payroll bigint;ai_payroll bigint;reserved bigint;
begin
 select * into c from endzone_private.endzone_contracts where contract_id=p_contract;
 if not found then raise exception 'CONTRACT_REQUIRED';end if;
 perform 1 from public.endzone_athletes where user_id=c.athlete_user and slot=c.athlete_slot for update;
 if not found then raise exception 'ATHLETE_REQUIRED';end if;
 select * into c from endzone_private.endzone_contracts where contract_id=p_contract;
 if c.closed_at is not null then return false;end if;
 if not c.bonus_paid or c.paid_seasons<>c.seasons or c.reserved_cents<>0 or not exists(select 1 from endzone_private.endzone_contract_season_receipts where contract_id=p_contract and installment=c.seasons) then raise exception 'CONTRACT_NOT_COMPLETED';end if;
 -- Close competing, stale applications before locking franchise; athlete lock prevents
 -- a new application/signing from racing this transition.
 update endzone_private.endzone_applications set status='withdrawn',resolved_at=now() where athlete_user=c.athlete_user and athlete_slot=c.athlete_slot and status='pending';
 select * into f from public.endzone_franchises where user_id=c.coach_user for update;
 if not found then raise exception 'TEAM_REQUIRED';end if;
 select * into c from endzone_private.endzone_contracts where contract_id=p_contract for update;
 select * into r from public.endzone_roster_players where user_id=c.coach_user and slot=c.roster_slot for update;
 if not found or r.salary_cents<>c.salary_cents then raise exception 'ROSTER_CONFLICT';end if;
 select coalesce(sum(p.salary_cents),0),coalesce(sum(p.salary_cents) filter(where not exists(select 1 from endzone_private.endzone_contracts x where x.coach_user=p.user_id and x.roster_slot=p.slot and x.closed_at is null)),0) into payroll,ai_payroll from public.endzone_roster_players p where p.user_id=c.coach_user;
 select coalesce(sum(reserved_cents),0) into reserved from endzone_private.endzone_contracts where coach_user=c.coach_user and closed_at is null;
 if payroll-c.salary_cents+c.original_ai_salary_cents>f.salary_cap_cents then raise exception 'RESTORE_SALARY_CAP';end if;
 if ai_payroll+c.original_ai_salary_cents+reserved>f.balance_cents then raise exception 'RESTORE_CASH';end if;
 update endzone_private.endzone_contracts set closed_at=clock_timestamp() where contract_id=p_contract;
 update public.endzone_roster_players set salary_cents=c.original_ai_salary_cents where user_id=c.coach_user and slot=c.roster_slot;
 update public.endzone_franchises set roster_revision=roster_revision+1 where user_id=c.coach_user;
 -- Free agent status does not imply consent to advertise a profile.
 update endzone_private.endzone_free_agents set listed=false,updated_at=now() where user_id=c.athlete_user and slot=c.athlete_slot;
 return true;
end$$;
revoke all on function endzone_private.endzone_expire_contract(uuid) from public,anon,authenticated;
do $$begin if exists(select 1 from pg_roles where rolname='service_role') then
 execute 'revoke all on function endzone_private.endzone_expire_contract(uuid) from service_role';
 execute 'revoke all on function endzone_private.endzone_pay_contract(uuid,int) from service_role';
end if;end$$;
commit;
