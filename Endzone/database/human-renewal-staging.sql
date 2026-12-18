-- Final-year successor terms: conditional until official rollover, no signing bonus.
begin;
create table endzone_private.endzone_human_renewals(
 renewal_id uuid primary key,contract_id uuid not null references endzone_private.endzone_contracts(contract_id) on delete restrict,
 athlete_user uuid not null,coach_user uuid not null,base_seasons int not null,base_slot int not null,
 proposed_by text not null check(proposed_by in('coach','athlete')),
 salary_cents bigint not null check(salary_cents between 1000000 and 35000000000),
 seasons int not null check(seasons between 1 and 5),
 status text not null default 'pending' check(status in('pending','superseded','rejected','withdrawn','agreed','activated','lapsed','closed')),
 prior_id uuid references endzone_private.endzone_human_renewals(renewal_id),successor_id uuid,created_at timestamptz not null default now(),
 check((status='activated')=(successor_id is not null))
);
create unique index endzone_human_renewal_current on endzone_private.endzone_human_renewals(contract_id) where status in('pending','agreed');
alter table endzone_private.endzone_human_renewals enable row level security;
revoke all on endzone_private.endzone_human_renewals from public,anon,authenticated;
create function endzone_private.endzone_human_renewal_budget(c endzone_private.endzone_contracts,p_salary bigint,p_seasons int) returns boolean
language sql stable security definer set search_path='' as $$
 select (select coalesce(sum(p.salary_cents),0) from public.endzone_roster_players p where p.user_id=c.coach_user)
 -c.salary_cents+greatest(p_salary,c.original_ai_salary_cents)
 +(select coalesce(sum(greatest(0,x.original_ai_salary_cents-x.salary_cents)),0) from endzone_private.endzone_contracts x where x.coach_user=c.coach_user and x.closed_at is null and x.contract_id<>c.contract_id)<=f.salary_cap_cents
 and (select coalesce(sum(p.salary_cents),0) from public.endzone_roster_players p where p.user_id=c.coach_user and not exists(select 1 from endzone_private.endzone_contracts x where x.coach_user=p.user_id and x.roster_slot=p.slot and x.closed_at is null))
 +(select coalesce(sum(x.reserved_cents+x.original_ai_salary_cents),0) from endzone_private.endzone_contracts x where x.coach_user=c.coach_user and x.closed_at is null)
 +p_salary*p_seasons<=f.balance_cents from public.endzone_franchises f where f.user_id=c.coach_user
$$;
create function endzone_private.endzone_lock_human_renewal(p_contract uuid,u uuid) returns endzone_private.endzone_contracts
language plpgsql security definer set search_path='' as $$
declare c endzone_private.endzone_contracts%rowtype;
begin
 select * into c from endzone_private.endzone_contracts where contract_id=p_contract;
 if not found or u not in(c.athlete_user,c.coach_user) then raise exception 'CONTRACT_REQUIRED';end if;
 perform 1 from public.endzone_athletes where user_id=c.athlete_user and slot=c.athlete_slot for update;
 select * into c from endzone_private.endzone_contracts where contract_id=p_contract;
 if not found or u not in(c.athlete_user,c.coach_user) then raise exception 'CONTRACT_REQUIRED';end if;
 perform 1 from public.endzone_franchises where user_id=c.coach_user for update;
 select * into c from endzone_private.endzone_contracts where contract_id=p_contract for update;
 return c;
end$$;
create function endzone_private.endzone_propose_human_renewal(p_contract uuid,p_request uuid,p_prior uuid,p_salary bigint,p_seasons int) returns uuid
language plpgsql security definer set search_path='' as $$
declare u uuid:=endzone_private.recruitment_account();c endzone_private.endzone_contracts%rowtype;o endzone_private.endzone_human_renewals%rowtype;side text;
begin
 if p_request is null or p_salary is null or p_salary not between 1000000 and 35000000000 or p_seasons is null or p_seasons not between 1 and 5 then raise exception 'INVALID_RENEWAL';end if;
 c:=endzone_private.endzone_lock_human_renewal(p_contract,u);side:=case when u=c.coach_user then 'coach' else 'athlete' end;
 select * into o from endzone_private.endzone_human_renewals where renewal_id=p_request;
 if found then
  if o.contract_id=p_contract and o.proposed_by=side and o.coach_user=c.coach_user and o.athlete_user=c.athlete_user and o.prior_id is not distinct from p_prior and o.salary_cents=p_salary and o.seasons=p_seasons then return p_request;end if;
  raise exception 'RENEWAL_REQUEST_CONFLICT';
 end if;
 if c.closed_at is not null or not c.bonus_paid or c.paid_seasons<>c.seasons-1 then raise exception 'FINAL_SEASON_REQUIRED';end if;
 select * into o from endzone_private.endzone_human_renewals where contract_id=p_contract and status in('pending','agreed');
 if found then
  if o.status<>'pending' or o.renewal_id is distinct from p_prior or o.proposed_by=side then raise exception 'RENEWAL_STALE';end if;
 elsif p_prior is not null then raise exception 'RENEWAL_STALE';end if;
 if not coalesce(endzone_private.endzone_human_renewal_budget(c,p_salary,p_seasons),false) then raise exception 'RENEWAL_BUDGET';end if;
 if p_prior is not null then update endzone_private.endzone_human_renewals set status='superseded' where renewal_id=p_prior;end if;
 insert into endzone_private.endzone_human_renewals(renewal_id,contract_id,athlete_user,coach_user,base_seasons,base_slot,proposed_by,salary_cents,seasons,prior_id)
 values(p_request,p_contract,c.athlete_user,c.coach_user,c.seasons,c.roster_slot,side,p_salary,p_seasons,p_prior);
 return p_request;
end$$;
create function endzone_private.endzone_respond_human_renewal(p_contract uuid,p_request uuid,p_action text) returns void
language plpgsql security definer set search_path='' as $$
declare u uuid:=endzone_private.recruitment_account();c endzone_private.endzone_contracts%rowtype;o endzone_private.endzone_human_renewals%rowtype;side text;target text;
begin
 if p_action is null or p_action not in('accept','reject','withdraw') then raise exception 'INVALID_RENEWAL_ACTION';end if;
 c:=endzone_private.endzone_lock_human_renewal(p_contract,u);side:=case when u=c.coach_user then 'coach' else 'athlete' end;
 select * into o from endzone_private.endzone_human_renewals where renewal_id=p_request and contract_id=p_contract and coach_user=c.coach_user and athlete_user=c.athlete_user;
 if not found then raise exception 'RENEWAL_REQUIRED';end if;
 if (p_action='withdraw')<>(o.proposed_by=side) then raise exception 'RENEWAL_WRONG_PARTY';end if;
 target:=case p_action when 'accept' then 'agreed' when 'reject' then 'rejected' else 'withdrawn' end;
 if o.status=target or (p_action='accept' and o.status='activated') then return;end if;
 if o.status<>'pending' or c.closed_at is not null or c.seasons<>o.base_seasons or c.paid_seasons<>c.seasons-1 or c.roster_slot<>o.base_slot then raise exception 'RENEWAL_STALE';end if;
 if p_action='accept' and not coalesce(endzone_private.endzone_human_renewal_budget(c,o.salary_cents,o.seasons),false) then raise exception 'RENEWAL_BUDGET';end if;
 update endzone_private.endzone_human_renewals set status=target where renewal_id=p_request;
end$$;
create function endzone_private.endzone_close_stale_human_renewal() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if new.closed_at is distinct from old.closed_at or new.coach_user<>old.coach_user or new.roster_slot<>old.roster_slot or new.seasons<>old.seasons then
 update endzone_private.endzone_human_renewals set status='closed' where contract_id=old.contract_id and status in('pending','agreed');end if;return new;
end$$;
create trigger endzone_close_stale_human_renewal after update of closed_at,coach_user,roster_slot,seasons on endzone_private.endzone_contracts for each row execute function endzone_private.endzone_close_stale_human_renewal();
create function endzone_private.endzone_human_renewal_history(p_contract uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare u uuid:=endzone_private.recruitment_account();j jsonb;
begin
 if not exists(select 1 from endzone_private.endzone_contracts where contract_id=p_contract and u in(athlete_user,coach_user)) and not exists(select 1 from endzone_private.endzone_human_renewals where contract_id=p_contract and u in(athlete_user,coach_user)) then raise exception 'CONTRACT_REQUIRED';end if;
 select coalesce(jsonb_agg(to_jsonb(t) order by t."createdAt" desc,t."renewalId"),'[]') into j from (
 select renewal_id as "renewalId",proposed_by as "proposedBy",salary_cents as "salaryCents",seasons,status,successor_id as "successorId",created_at as "createdAt"
 from endzone_private.endzone_human_renewals where contract_id=p_contract and u in(athlete_user,coach_user)
 order by (status in('pending','agreed')) desc,created_at desc,renewal_id limit 100) t;return j;
end$$;
create function endzone_private.endzone_activate_human_renewal(p_contract uuid) returns boolean
language plpgsql security definer set search_path='' as $$
declare c endzone_private.endzone_contracts%rowtype;o endzone_private.endzone_human_renewals%rowtype;app uuid:=gen_random_uuid();successor uuid:=gen_random_uuid();
begin
 select * into c from endzone_private.endzone_contracts where contract_id=p_contract;
 select * into o from endzone_private.endzone_human_renewals where contract_id=p_contract and status='agreed' for update;
 if not found then return false;end if;
 if c.closed_at is not null or not c.bonus_paid or c.paid_seasons<>c.seasons or c.reserved_cents<>0 or c.seasons<>o.base_seasons or c.roster_slot<>o.base_slot or c.coach_user<>o.coach_user or c.athlete_user<>o.athlete_user then raise exception 'RENEWAL_STALE';end if;
 if not exists(select 1 from endzone_private.endzone_contract_season_receipts r join endzone_private.endzone_league_rollovers l on l.season_id=r.season_id where r.contract_id=p_contract and r.installment=c.seasons) then raise exception 'RENEWAL_ROLLOVER_REQUIRED';end if;
 if not coalesce(endzone_private.endzone_human_renewal_budget(c,o.salary_cents,o.seasons),false) then
 update endzone_private.endzone_human_renewals set status='lapsed' where renewal_id=o.renewal_id;return false;end if;
 update endzone_private.endzone_human_renewals set status='activated',successor_id=successor where renewal_id=o.renewal_id;
 update endzone_private.endzone_contracts set closed_at=clock_timestamp() where contract_id=p_contract;
 insert into endzone_private.endzone_applications(application_id,athlete_user,athlete_slot,coach_user,salary_cents,status,resolved_at)
 values(app,c.athlete_user,c.athlete_slot,c.coach_user,o.salary_cents,'signed',now());
 insert into endzone_private.endzone_contract_offers(offer_id,application_id,revision,proposed_by,salary_cents,seasons,bonus_cents,roster_role,status)
 values(successor,app,1,o.proposed_by,o.salary_cents,o.seasons,0,c.role,'agreed');
 insert into endzone_private.endzone_contracts(contract_id,application_id,offer_id,athlete_user,athlete_slot,coach_user,roster_slot,salary_cents,seasons,bonus_cents,role,original_ai_salary_cents,reserved_cents,team_since)
 values(successor,app,successor,c.athlete_user,c.athlete_slot,c.coach_user,c.roster_slot,o.salary_cents,o.seasons,0,c.role,c.original_ai_salary_cents,o.salary_cents*o.seasons,c.team_since);
 update public.endzone_roster_players set salary_cents=o.salary_cents where user_id=c.coach_user and slot=c.roster_slot;
 update public.endzone_franchises set roster_revision=roster_revision+1 where user_id=c.coach_user;
 perform endzone_private.endzone_pay_contract(successor,0);
 return true;
end$$;
create or replace function endzone_private.endzone_seed_restored_ai_rookie_age() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if tg_op='UPDATE' then
 if old.closed_at is null and new.closed_at is not null and exists(select 1 from endzone_private.endzone_human_renewals where contract_id=old.contract_id and status='activated') then return new;end if;end if;
 if tg_op='UPDATE' or tg_op='DELETE' then perform endzone_private.endzone_ensure_ai_rookie_identity(old.coach_user,old.roster_slot);end if;
 if tg_op='DELETE' then return old;end if;
 if new.closed_at is not null then perform endzone_private.endzone_ensure_ai_rookie_identity(new.coach_user,new.roster_slot);end if;return new;
end$$;
create or replace function endzone_private.endzone_expire_contract(p_contract uuid) returns boolean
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
 if endzone_private.endzone_activate_human_renewal(p_contract) then return true;end if;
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
create function public.endzone_propose_human_renewal(p_contract uuid,p_request uuid,p_prior uuid,p_salary bigint,p_seasons int) returns uuid language sql security invoker set search_path='' as $$select endzone_private.endzone_propose_human_renewal(p_contract,p_request,p_prior,p_salary,p_seasons)$$;
create function public.endzone_respond_human_renewal(p_contract uuid,p_request uuid,p_action text) returns void language sql security invoker set search_path='' as $$select endzone_private.endzone_respond_human_renewal(p_contract,p_request,p_action)$$;
create function public.endzone_human_renewal_history(p_contract uuid) returns jsonb language sql stable security invoker set search_path='' as $$select endzone_private.endzone_human_renewal_history(p_contract)$$;
revoke all on function endzone_private.endzone_human_renewal_budget(endzone_private.endzone_contracts,bigint,int),endzone_private.endzone_lock_human_renewal(uuid,uuid),endzone_private.endzone_close_stale_human_renewal(),endzone_private.endzone_activate_human_renewal(uuid),endzone_private.endzone_propose_human_renewal(uuid,uuid,uuid,bigint,int),endzone_private.endzone_respond_human_renewal(uuid,uuid,text),endzone_private.endzone_human_renewal_history(uuid),public.endzone_propose_human_renewal(uuid,uuid,uuid,bigint,int),public.endzone_respond_human_renewal(uuid,uuid,text),public.endzone_human_renewal_history(uuid) from public,anon,authenticated;
grant execute on function endzone_private.endzone_propose_human_renewal(uuid,uuid,uuid,bigint,int),endzone_private.endzone_respond_human_renewal(uuid,uuid,text),endzone_private.endzone_human_renewal_history(uuid),public.endzone_propose_human_renewal(uuid,uuid,uuid,bigint,int),public.endzone_respond_human_renewal(uuid,uuid,text),public.endzone_human_renewal_history(uuid) to authenticated;
do $$begin if exists(select 1 from pg_roles where rolname='service_role') then
 execute 'revoke all on endzone_private.endzone_human_renewals from service_role';
 execute 'revoke all on function endzone_private.endzone_human_renewal_budget(endzone_private.endzone_contracts,bigint,int),endzone_private.endzone_lock_human_renewal(uuid,uuid),endzone_private.endzone_close_stale_human_renewal(),endzone_private.endzone_activate_human_renewal(uuid) from service_role';
end if;end$$;
commit;
