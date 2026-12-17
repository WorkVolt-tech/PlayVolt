-- P10 single-athlete transfer proposal and three-party consent.
-- Ready means consent only. No contract, roster, payment or ledger mutation here.
begin;
create table endzone_private.endzone_trade_proposals(
 trade_id uuid primary key,
 contract_id uuid not null references endzone_private.endzone_contracts(contract_id) on delete restrict,
 source_user uuid not null references public.endzone_franchises(user_id) on delete restrict,
 target_user uuid not null references public.endzone_franchises(user_id) on delete restrict,
 source_slot int not null check(source_slot between 1 and 53),
 salary_cents bigint not null check(salary_cents>0),
 seasons int not null check(seasons between 1 and 5),
 paid_seasons int not null check(paid_seasons between 0 and seasons-1),
 reserve_cents bigint not null check(reserve_cents=salary_cents*(seasons-paid_seasons)),
 role text not null check(role in ('starter','rotation','backup')),
 fee_cents bigint not null check(fee_cents between 0 and salary_cents),
 target_accepted boolean not null default false,
 athlete_accepted boolean not null default false,
 status text not null default 'pending' check(status in ('pending','ready','rejected','withdrawn','closed')),
 created_at timestamptz not null default now(),
 expires_at timestamptz not null default(now()+interval '7 days'),
 resolved_at timestamptz,
 check(source_user<>target_user),
 check(status<>'ready' or (target_accepted and athlete_accepted))
);
create unique index endzone_one_open_trade on endzone_private.endzone_trade_proposals(contract_id) where status in ('pending','ready');
create index endzone_trade_target on endzone_private.endzone_trade_proposals(target_user,created_at desc);
create index endzone_trade_source on endzone_private.endzone_trade_proposals(source_user,created_at desc);
alter table endzone_private.endzone_trade_proposals enable row level security;
revoke all on endzone_private.endzone_trade_proposals from public,anon,authenticated;
create function endzone_private.endzone_trade_current(t endzone_private.endzone_trade_proposals,c endzone_private.endzone_contracts) returns boolean
language sql stable set search_path='' as $$
 select coalesce(c.closed_at is null and c.bonus_paid and c.coach_user=t.source_user and c.roster_slot=t.source_slot
 and c.salary_cents=t.salary_cents and c.seasons=t.seasons and c.paid_seasons=t.paid_seasons
 and c.reserved_cents=t.reserve_cents and c.role=t.role and t.expires_at>now(),false)
$$;
revoke all on function endzone_private.endzone_trade_current(endzone_private.endzone_trade_proposals,endzone_private.endzone_contracts) from public,anon,authenticated;
-- Indicative finance/roster check. Exact destination slot chosen again by future trusted executor.
-- Both franchise locks acquired in stable order, after athlete lock.
create function endzone_private.endzone_check_trade_budget(p_contract uuid,p_target uuid,p_fee bigint) returns void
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
revoke all on function endzone_private.endzone_check_trade_budget(uuid,uuid,bigint) from public,anon,authenticated;
create function endzone_private.endzone_trade_teams(p_after uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare u uuid:=endzone_private.recruitment_account();j jsonb;
begin
 if not exists(select 1 from public.endzone_coaches where user_id=u) then raise exception 'COACH_REQUIRED';end if;
 select coalesce(jsonb_agg(to_jsonb(t) order by t."teamId"),'[]') into j from(
 select f.recruitment_id as "teamId",f.name,c.level from public.endzone_franchises f join public.endzone_coaches c on c.user_id=f.user_id
 where f.user_id<>u and (p_after is null or f.recruitment_id>p_after) order by f.recruitment_id limit 50) t;
 return j;
end$$;
create function endzone_private.endzone_propose_trade(p_contract uuid,p_target uuid,p_fee bigint,p_request uuid) returns uuid
language plpgsql security definer set search_path='' as $$
declare u uuid:=endzone_private.recruitment_account();c endzone_private.endzone_contracts%rowtype;o endzone_private.endzone_trade_proposals%rowtype;target uuid;
begin
 if p_contract is null or p_target is null or p_fee is null or p_fee<0 or p_request is null then raise exception 'INVALID_TRADE';end if;
 select * into c from endzone_private.endzone_contracts where contract_id=p_contract;
 if not found then raise exception 'CONTRACT_REQUIRED';end if;
 perform 1 from public.endzone_athletes where user_id=c.athlete_user and slot=c.athlete_slot for update;
 select * into c from endzone_private.endzone_contracts where contract_id=p_contract;
 select user_id into target from public.endzone_franchises where recruitment_id=p_target;
 if not found or target=u then raise exception 'TEAM_REQUIRED';end if;
 select * into o from endzone_private.endzone_trade_proposals where trade_id=p_request;
 if found then
  if o.source_user<>u or o.contract_id<>p_contract or o.target_user<>target or o.fee_cents<>p_fee then raise exception 'REQUEST_CONFLICT';end if;
  return p_request;
 end if;
 if c.coach_user<>u or c.closed_at is not null or not c.bonus_paid or c.paid_seasons>=c.seasons or p_fee>c.salary_cents then raise exception 'TRADE_NOT_AVAILABLE';end if;
 perform endzone_private.endzone_check_trade_budget(p_contract,target,p_fee);
 update endzone_private.endzone_trade_proposals t set status='closed',resolved_at=now() where t.contract_id=p_contract and t.status in ('pending','ready') and not endzone_private.endzone_trade_current(t,c);
 if exists(select 1 from endzone_private.endzone_trade_proposals where contract_id=p_contract and status in ('pending','ready')) then raise exception 'TRADE_PENDING';end if;
 if (select count(*) from endzone_private.endzone_trade_proposals where contract_id=p_contract and created_at>now()-interval '24 hours')>=10 then raise exception 'TRADE_LIMIT';end if;
 insert into endzone_private.endzone_trade_proposals(trade_id,contract_id,source_user,target_user,source_slot,salary_cents,seasons,paid_seasons,reserve_cents,role,fee_cents)
 values(p_request,p_contract,u,target,c.roster_slot,c.salary_cents,c.seasons,c.paid_seasons,c.reserved_cents,c.role,p_fee);
 return p_request;
end$$;
create function endzone_private.endzone_respond_trade(p_trade uuid,p_action text) returns void
language plpgsql security definer set search_path='' as $$
declare u uuid:=endzone_private.recruitment_account();t endzone_private.endzone_trade_proposals%rowtype;c endzone_private.endzone_contracts%rowtype;side text;
begin
 if p_trade is null or p_action is null or p_action not in ('accept','reject','withdraw') then raise exception 'INVALID_ACTION';end if;
 select * into t from endzone_private.endzone_trade_proposals where trade_id=p_trade;
 if not found then raise exception 'TRADE_REQUIRED';end if;
 select * into c from endzone_private.endzone_contracts where contract_id=t.contract_id;
 if u not in(t.source_user,t.target_user,c.athlete_user) then raise exception 'TRADE_REQUIRED';end if;
 perform 1 from public.endzone_athletes where user_id=c.athlete_user and slot=c.athlete_slot for update;
 select * into c from endzone_private.endzone_contracts where contract_id=t.contract_id;
 select * into t from endzone_private.endzone_trade_proposals where trade_id=p_trade for update;
 side:=case when u=t.source_user then 'source' when u=t.target_user then 'target' else 'athlete' end;
 if (p_action='withdraw')<>(side='source') then raise exception 'RESPONSE_NOT_ALLOWED';end if;
 if p_action='withdraw' and t.status='withdrawn' or p_action='reject' and t.status='rejected' then return;end if;
 if p_action='accept' and t.status in ('pending','ready') and ((side='target' and t.target_accepted) or (side='athlete' and t.athlete_accepted)) then return;end if;
 if t.status not in ('pending','ready') or not endzone_private.endzone_trade_current(t,c) then raise exception 'TRADE_CLOSED';end if;
 if p_action='withdraw' or p_action='reject' then
  update endzone_private.endzone_trade_proposals set status=case when p_action='withdraw' then 'withdrawn' else 'rejected' end,resolved_at=now() where trade_id=p_trade;
  return;
 end if;
 perform endzone_private.endzone_check_trade_budget(t.contract_id,t.target_user,t.fee_cents);
 update endzone_private.endzone_trade_proposals set target_accepted=target_accepted or side='target',athlete_accepted=athlete_accepted or side='athlete',
 status=case when (target_accepted or side='target') and (athlete_accepted or side='athlete') then 'ready' else 'pending' end where trade_id=p_trade;
end$$;
create function endzone_private.endzone_trade_inbox(p_slot int) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare u uuid:=endzone_private.recruitment_account();j jsonb;
begin
 if p_slot is null then
  if not exists(select 1 from public.endzone_coaches where user_id=u) then raise exception 'COACH_REQUIRED';end if;
 elsif not exists(select 1 from public.endzone_athletes where user_id=u and slot=p_slot) then raise exception 'ATHLETE_REQUIRED';end if;
 select coalesce(jsonb_agg(to_jsonb(z) order by z."createdAt" desc,z."tradeId"),'[]') into j from (
 select t.trade_id as "tradeId",t.contract_id as "contractId",a.name as athlete,a.position,src.name as "sourceTeam",dst.name as "targetTeam",
 case when u=t.source_user then 'source' when u=t.target_user then 'target' else 'athlete' end as side,
 t.salary_cents as "salaryCents",t.seasons-t.paid_seasons as "remainingSeasons",t.reserve_cents as "reserveCents",t.role,t.fee_cents as "feeCents",
 t.target_accepted as "targetAccepted",t.athlete_accepted as "athleteAccepted",case when t.status in ('pending','ready') and not endzone_private.endzone_trade_current(t,c) then 'closed' else t.status end as status,t.created_at as "createdAt",t.expires_at as "expiresAt"
 from endzone_private.endzone_trade_proposals t join endzone_private.endzone_contracts c on c.contract_id=t.contract_id
 join public.endzone_athletes a on a.user_id=c.athlete_user and a.slot=c.athlete_slot join public.endzone_franchises src on src.user_id=t.source_user join public.endzone_franchises dst on dst.user_id=t.target_user
 where (p_slot is null and u in(t.source_user,t.target_user)) or (p_slot is not null and c.athlete_user=u and c.athlete_slot=p_slot)
 order by (t.status in ('pending','ready') and endzone_private.endzone_trade_current(t,c)) desc,t.created_at desc,t.trade_id limit 100
 ) z;return j;
end$$;
revoke all on function endzone_private.endzone_trade_teams(uuid) from public,anon,authenticated;
grant execute on function endzone_private.endzone_trade_teams(uuid) to authenticated;
create function public.endzone_trade_teams(p_after uuid) returns jsonb language sql security invoker set search_path='' as $$select endzone_private.endzone_trade_teams(p_after)$$;
revoke all on function public.endzone_trade_teams(uuid) from public,anon,authenticated;
grant execute on function public.endzone_trade_teams(uuid) to authenticated;
revoke all on function endzone_private.endzone_propose_trade(uuid,uuid,bigint,uuid) from public,anon,authenticated;
grant execute on function endzone_private.endzone_propose_trade(uuid,uuid,bigint,uuid) to authenticated;
create function public.endzone_propose_trade(p_contract uuid,p_target uuid,p_fee bigint,p_request uuid) returns uuid language sql security invoker set search_path='' as $$select endzone_private.endzone_propose_trade(p_contract,p_target,p_fee,p_request)$$;
revoke all on function public.endzone_propose_trade(uuid,uuid,bigint,uuid) from public,anon,authenticated;
grant execute on function public.endzone_propose_trade(uuid,uuid,bigint,uuid) to authenticated;
revoke all on function endzone_private.endzone_respond_trade(uuid,text) from public,anon,authenticated;
grant execute on function endzone_private.endzone_respond_trade(uuid,text) to authenticated;
create function public.endzone_respond_trade(p_trade uuid,p_action text) returns void language sql security invoker set search_path='' as $$select endzone_private.endzone_respond_trade(p_trade,p_action)$$;
revoke all on function public.endzone_respond_trade(uuid,text) from public,anon,authenticated;
grant execute on function public.endzone_respond_trade(uuid,text) to authenticated;
revoke all on function endzone_private.endzone_trade_inbox(int) from public,anon,authenticated;
grant execute on function endzone_private.endzone_trade_inbox(int) to authenticated;
create function public.endzone_trade_inbox(p_slot int) returns jsonb language sql security invoker set search_path='' as $$select endzone_private.endzone_trade_inbox(p_slot)$$;
revoke all on function public.endzone_trade_inbox(int) from public,anon,authenticated;
grant execute on function public.endzone_trade_inbox(int) to authenticated;
commit;
