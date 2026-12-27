-- Step 107 (owner 2026-12-27: "if I don't want to keep a real player, why should I be stuck with it" / "Next").
-- A coach can release a real (contracted) athlete himself, between matches. The release itself is the existing trusted
-- endzone_private.endzone_release_contract: the athlete receives the rest of his guaranteed salary as severance, the
-- contract closes, the roster spot goes back to its computer player, and the existing notification triggers tell
-- both sides (contract_closed, release_paid). This adds only the coach's own quote and confirm calls:
--   * only the contract's coach, signed in (not anonymous), never while his roster is locked in a match;
--   * the confirm call names the severance he was shown; a different amount is STALE_QUOTE (nothing happens);
--   * a retry after success returns the same receipt.
begin;
create function endzone_private.endzone_coach_release_quote(p_contract uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare u uuid:=endzone_private.recruitment_account();c endzone_private.endzone_contracts%rowtype;f public.endzone_franchises%rowtype;a public.endzone_athletes%rowtype;
 amount bigint;payroll bigint;ai_payroll bigint;reserves bigint;restore_cash bigint;restore_cap bigint;reason text:=null;
begin
 if p_contract is null then raise exception 'CONTRACT_REQUIRED';end if;
 select * into c from endzone_private.endzone_contracts where contract_id=p_contract and coach_user=u;
 if not found then raise exception 'CONTRACT_REQUIRED';end if;
 select * into a from public.endzone_athletes where user_id=c.athlete_user and slot=c.athlete_slot;
 select * into f from public.endzone_franchises where user_id=u;
 amount:=c.salary_cents*greatest(0,c.seasons-c.paid_seasons);
 if c.closed_at is not null then reason:='CONTRACT_CLOSED';
 elsif not c.bonus_paid or c.paid_seasons>=c.seasons then reason:='RELEASE_NOT_AVAILABLE';
 elsif exists(select 1 from endzone_private.endzone_match_roster_locks where franchise_user=u) then reason:='ROSTER_LOCKED';
 else
  select coalesce(sum(p.salary_cents),0),coalesce(sum(p.salary_cents) filter(where not exists(select 1 from endzone_private.endzone_contracts x where x.coach_user=p.user_id and x.roster_slot=p.slot and x.closed_at is null)),0) into payroll,ai_payroll from public.endzone_roster_players p where p.user_id=u;
  select coalesce(sum(reserved_cents),0),coalesce(sum(original_ai_salary_cents),0),coalesce(sum(greatest(0,original_ai_salary_cents-salary_cents)),0)
   into reserves,restore_cash,restore_cap from endzone_private.endzone_contracts where coach_user=u and closed_at is null and contract_id<>p_contract;
  if payroll-c.salary_cents+c.original_ai_salary_cents+restore_cap>f.salary_cap_cents then reason:='RESTORE_SALARY_CAP';
  elsif f.balance_cents<amount+ai_payroll+c.original_ai_salary_cents+reserves+restore_cash then reason:='INSUFFICIENT_RESERVED_CASH';end if;
 end if;
 return jsonb_build_object('contractId',c.contract_id,'athlete',a.name,'position',a.position,'salaryCents',c.salary_cents,
  'seasonsLeft',greatest(0,c.seasons-c.paid_seasons),'severanceCents',amount,'returningSalaryCents',c.original_ai_salary_cents,
  'allowed',reason is null,'reason',reason);
end$$;
create function endzone_private.endzone_coach_release(p_contract uuid,p_severance bigint) returns jsonb
language plpgsql security definer set search_path='' as $$
declare u uuid:=endzone_private.recruitment_account();c endzone_private.endzone_contracts%rowtype;paid bigint;q jsonb;
begin
 if p_contract is null or p_severance is null or p_severance<0 then raise exception 'INVALID_RELEASE';end if;
 select * into c from endzone_private.endzone_contracts where contract_id=p_contract and coach_user=u;
 if not found then raise exception 'CONTRACT_REQUIRED';end if;
 -- Retry after success: same receipt, nothing paid twice.
 select amount_cents into paid from endzone_private.endzone_release_payments where contract_id=p_contract;
 if found then
  if paid<>p_severance then raise exception 'REQUEST_CONFLICT';end if;
  return jsonb_build_object('contractId',p_contract,'severanceCents',paid,'released',true);
 end if;
 perform 1 from public.endzone_franchises where user_id=u for update;
 if exists(select 1 from endzone_private.endzone_match_roster_locks where franchise_user=u) then raise exception 'ROSTER_LOCKED';end if;
 q:=endzone_private.endzone_coach_release_quote(p_contract);
 if (q->>'severanceCents')::bigint<>p_severance then raise exception 'STALE_QUOTE';end if;
 if not (q->>'allowed')::boolean then raise exception '%',q->>'reason';end if;
 paid:=endzone_private.endzone_release_contract(p_contract);
 return jsonb_build_object('contractId',p_contract,'severanceCents',paid,'released',true);
end$$;
create function public.endzone_coach_release_quote(p_contract uuid) returns jsonb language sql stable security invoker set search_path='' as $$select endzone_private.endzone_coach_release_quote(p_contract)$$;
create function public.endzone_coach_release(p_contract uuid,p_severance bigint) returns jsonb language sql security invoker set search_path='' as $$select endzone_private.endzone_coach_release(p_contract,p_severance)$$;
revoke all on function endzone_private.endzone_coach_release_quote(uuid),endzone_private.endzone_coach_release(uuid,bigint),public.endzone_coach_release_quote(uuid),public.endzone_coach_release(uuid,bigint) from public,anon,authenticated;
grant execute on function endzone_private.endzone_coach_release_quote(uuid),endzone_private.endzone_coach_release(uuid,bigint),public.endzone_coach_release_quote(uuid),public.endzone_coach_release(uuid,bigint) to authenticated;
do $$begin if exists(select 1 from pg_roles where rolname='service_role') then
 execute 'revoke all on function endzone_private.endzone_coach_release_quote(uuid),endzone_private.endzone_coach_release(uuid,bigint) from service_role';
 end if;end$$;
commit;
