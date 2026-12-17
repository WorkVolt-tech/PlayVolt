-- P10 bilateral extension at existing annual salary, total contract term <= 5 seasons.
-- No changes to roster, previously paid installments, signing bonus or current salary.
begin;
create table endzone_private.endzone_extension_offers(
 extension_id uuid primary key,
 contract_id uuid not null references endzone_private.endzone_contracts(contract_id) on delete restrict,
 proposed_by text not null check(proposed_by in ('coach','athlete')),
 base_seasons int not null check(base_seasons between 1 and 4),
 base_paid_seasons int not null check(base_paid_seasons>=0 and base_paid_seasons<base_seasons),
 additional_seasons int not null check(additional_seasons between 1 and 4 and base_seasons+additional_seasons<=5),
 salary_cents bigint not null check(salary_cents>0),
 status text not null default 'pending' check(status in ('pending','accepted','rejected','withdrawn','closed')),
 created_at timestamptz not null default now(),
 expires_at timestamptz not null default(now()+interval '7 days'),
 resolved_at timestamptz
);
create unique index endzone_one_pending_extension on endzone_private.endzone_extension_offers(contract_id) where status='pending';
alter table endzone_private.endzone_extension_offers enable row level security;
revoke all on endzone_private.endzone_extension_offers from public,anon,authenticated;
create function endzone_private.endzone_extension_budget(p_coach uuid,p_extra bigint) returns void
language plpgsql security invoker set search_path='' as $$
declare f public.endzone_franchises%rowtype;payroll bigint;ai_payroll bigint;reserves bigint;restore_cash bigint;restore_cap bigint;
begin
 select * into f from public.endzone_franchises where user_id=p_coach for update;
 if not found then raise exception 'TEAM_REQUIRED';end if;
 select coalesce(sum(p.salary_cents),0),coalesce(sum(p.salary_cents) filter(where not exists(select 1 from endzone_private.endzone_contracts c where c.coach_user=p.user_id and c.roster_slot=p.slot and c.closed_at is null)),0) into payroll,ai_payroll from public.endzone_roster_players p where p.user_id=p_coach;
 select coalesce(sum(reserved_cents),0),coalesce(sum(original_ai_salary_cents),0),coalesce(sum(greatest(0,original_ai_salary_cents-salary_cents)),0) into reserves,restore_cash,restore_cap from endzone_private.endzone_contracts where coach_user=p_coach and closed_at is null;
 if payroll+restore_cap>f.salary_cap_cents then raise exception 'SALARY_CAP';end if;
 if p_extra<=0 or ai_payroll+restore_cash+reserves+p_extra>f.balance_cents then raise exception 'INSUFFICIENT_CASH';end if;
end$$;
revoke all on function endzone_private.endzone_extension_budget(uuid,bigint) from public,anon,authenticated;
create function endzone_private.endzone_propose_extension(p_contract uuid,p_request uuid,p_additional int,p_base int,p_paid int) returns uuid
language plpgsql security definer set search_path='' as $$
declare u uuid:=endzone_private.recruitment_account();c endzone_private.endzone_contracts%rowtype;o endzone_private.endzone_extension_offers%rowtype;side text;
begin
 if p_contract is null or p_request is null or p_additional is null or p_additional not between 1 and 4 or p_base is null or p_base not between 1 and 4 or p_paid is null or p_paid not between 0 and p_base-1 or p_base+p_additional>5 then raise exception 'INVALID_EXTENSION';end if;
 select * into c from endzone_private.endzone_contracts where contract_id=p_contract;
 if not found or u not in(c.athlete_user,c.coach_user) then raise exception 'CONTRACT_REQUIRED';end if;
 perform 1 from public.endzone_athletes where user_id=c.athlete_user and slot=c.athlete_slot for update;
 select * into c from endzone_private.endzone_contracts where contract_id=p_contract;
 side:=case when u=c.coach_user then 'coach' else 'athlete' end;
 select * into o from endzone_private.endzone_extension_offers where extension_id=p_request;
 if found then
  if o.contract_id<>p_contract or o.proposed_by<>side or o.additional_seasons<>p_additional or o.base_seasons<>p_base or o.base_paid_seasons<>p_paid then raise exception 'REQUEST_CONFLICT';end if;
  return p_request;
 end if;
 if c.closed_at is not null or not c.bonus_paid or c.paid_seasons>=c.seasons then raise exception 'EXTENSION_NOT_AVAILABLE';end if;
 if c.seasons<>p_base or c.paid_seasons<>p_paid then raise exception 'STALE_CONTRACT';end if;
 perform endzone_private.endzone_extension_budget(c.coach_user,c.salary_cents*p_additional);
 update endzone_private.endzone_extension_offers set status='closed',resolved_at=now() where contract_id=p_contract and status='pending' and (expires_at<=now() or base_seasons<>c.seasons or base_paid_seasons<>c.paid_seasons);
 if exists(select 1 from endzone_private.endzone_extension_offers where contract_id=p_contract and status='pending') then raise exception 'EXTENSION_PENDING';end if;
 if (select count(*) from endzone_private.endzone_extension_offers where contract_id=p_contract and created_at>now()-interval '24 hours')>=10 then raise exception 'EXTENSION_LIMIT';end if;
 insert into endzone_private.endzone_extension_offers(extension_id,contract_id,proposed_by,base_seasons,base_paid_seasons,additional_seasons,salary_cents)
 values(p_request,p_contract,side,p_base,p_paid,p_additional,c.salary_cents);
 return p_request;
end$$;
create function endzone_private.endzone_respond_extension(p_contract uuid,p_request uuid,p_action text) returns void
language plpgsql security definer set search_path='' as $$
declare u uuid:=endzone_private.recruitment_account();c endzone_private.endzone_contracts%rowtype;o endzone_private.endzone_extension_offers%rowtype;side text;target text;
begin
 if p_action is null or p_action not in ('accept','reject','withdraw') then raise exception 'INVALID_ACTION';end if;
 select * into c from endzone_private.endzone_contracts where contract_id=p_contract;
 if not found or u not in(c.athlete_user,c.coach_user) then raise exception 'CONTRACT_REQUIRED';end if;
 perform 1 from public.endzone_athletes where user_id=c.athlete_user and slot=c.athlete_slot for update;
 select * into c from endzone_private.endzone_contracts where contract_id=p_contract;
 select * into o from endzone_private.endzone_extension_offers where contract_id=p_contract and extension_id=p_request for update;
 if not found then raise exception 'EXTENSION_REQUIRED';end if;
 side:=case when u=c.coach_user then 'coach' else 'athlete' end;
 if (p_action='withdraw')<>(side=o.proposed_by) then raise exception 'RESPONSE_NOT_ALLOWED';end if;
 target:=case p_action when 'accept' then 'accepted' when 'reject' then 'rejected' else 'withdrawn' end;
 if o.status=target then return;end if;
 if o.status<>'pending' then raise exception 'EXTENSION_CLOSED';end if;
 if c.closed_at is not null or not c.bonus_paid or c.paid_seasons>=c.seasons or c.seasons<>o.base_seasons or c.paid_seasons<>o.base_paid_seasons or c.salary_cents<>o.salary_cents or o.expires_at<=now() then raise exception 'STALE_EXTENSION';end if;
 if p_action='accept' then
  perform endzone_private.endzone_extension_budget(c.coach_user,o.salary_cents*o.additional_seasons);
  update endzone_private.endzone_contracts set seasons=seasons+o.additional_seasons,reserved_cents=reserved_cents+o.salary_cents*o.additional_seasons where contract_id=p_contract;
 end if;
 update endzone_private.endzone_extension_offers set status=target,resolved_at=now() where extension_id=p_request;
end$$;
create function endzone_private.endzone_extension_history(p_contract uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare u uuid:=endzone_private.recruitment_account();c endzone_private.endzone_contracts%rowtype;j jsonb;
begin
 select * into c from endzone_private.endzone_contracts where contract_id=p_contract;
 if not found or u not in(c.athlete_user,c.coach_user) then raise exception 'CONTRACT_REQUIRED';end if;
 select coalesce(jsonb_agg(to_jsonb(t) order by t."createdAt" desc,t."extensionId"),'[]') into j from (
 select e.extension_id as "extensionId",e.proposed_by as "proposedBy",e.base_seasons as "baseSeasons",e.base_paid_seasons as "basePaidSeasons",e.additional_seasons as "additionalSeasons",e.salary_cents as "salaryCents",
 case when e.status='pending' and (c.closed_at is not null or c.seasons<>e.base_seasons or c.paid_seasons<>e.base_paid_seasons or c.salary_cents<>e.salary_cents or e.expires_at<=now()) then 'closed' else e.status end as status,e.created_at as "createdAt",e.expires_at as "expiresAt"
 from endzone_private.endzone_extension_offers e where e.contract_id=p_contract order by (e.status='pending') desc,e.created_at desc,e.extension_id limit 100
 ) t;
 return j;
end$$;
revoke all on function endzone_private.endzone_propose_extension(uuid,uuid,int,int,int) from public,anon,authenticated;
grant execute on function endzone_private.endzone_propose_extension(uuid,uuid,int,int,int) to authenticated;
create function public.endzone_propose_extension(p_contract uuid,p_request uuid,p_additional int,p_base int,p_paid int) returns uuid language sql security invoker set search_path='' as $$select endzone_private.endzone_propose_extension(p_contract,p_request,p_additional,p_base,p_paid)$$;
revoke all on function public.endzone_propose_extension(uuid,uuid,int,int,int) from public,anon,authenticated;
grant execute on function public.endzone_propose_extension(uuid,uuid,int,int,int) to authenticated;
revoke all on function endzone_private.endzone_respond_extension(uuid,uuid,text) from public,anon,authenticated;
grant execute on function endzone_private.endzone_respond_extension(uuid,uuid,text) to authenticated;
create function public.endzone_respond_extension(p_contract uuid,p_request uuid,p_action text) returns void language sql security invoker set search_path='' as $$select endzone_private.endzone_respond_extension(p_contract,p_request,p_action)$$;
revoke all on function public.endzone_respond_extension(uuid,uuid,text) from public,anon,authenticated;
grant execute on function public.endzone_respond_extension(uuid,uuid,text) to authenticated;
revoke all on function endzone_private.endzone_extension_history(uuid) from public,anon,authenticated;
grant execute on function endzone_private.endzone_extension_history(uuid) to authenticated;
create function public.endzone_extension_history(p_contract uuid) returns jsonb language sql security invoker set search_path='' as $$select endzone_private.endzone_extension_history(p_contract)$$;
revoke all on function public.endzone_extension_history(uuid) from public,anon,authenticated;
grant execute on function public.endzone_extension_history(uuid) to authenticated;
commit;
