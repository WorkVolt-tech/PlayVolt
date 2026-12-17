-- P10 negotiation, staging only. Agreement is not a signed/active contract.
begin;
create table endzone_private.endzone_contract_offers(
 offer_id uuid primary key,
 application_id uuid not null references endzone_private.endzone_applications(application_id) on delete cascade,
 revision int not null check(revision between 1 and 20),
 proposed_by text not null check(proposed_by in ('coach','athlete')),
 salary_cents bigint not null check(salary_cents between 1000000 and 35000000000),
 seasons int not null check(seasons between 1 and 5),
 bonus_cents bigint not null check(bonus_cents between 0 and salary_cents),
 roster_role text not null check(roster_role in ('starter','rotation','backup')),
 status text not null default 'pending' check(status in ('pending','superseded','agreed','rejected','withdrawn')),
 created_at timestamptz not null default now(),
 unique(application_id,revision)
);
create unique index endzone_current_contract_offer on endzone_private.endzone_contract_offers(application_id) where status in ('pending','agreed');
alter table endzone_private.endzone_contract_offers enable row level security;
revoke all on endzone_private.endzone_contract_offers from public,anon,authenticated;
-- Estimate only: initial signing will replace a same-position AI, not add a 33rd starter.
-- No reserved payroll or cash, no contractual obligation until a separate atomic signing.
create function endzone_private.check_offer_budget(p_coach uuid,p_position text,p_salary bigint,p_bonus bigint) returns void
language plpgsql security invoker set search_path='' as $$
declare cap bigint;cash bigint;payroll bigint;replacement bigint;
begin
 select salary_cap_cents,balance_cents into cap,cash from public.endzone_franchises where user_id=p_coach for update;
 if not found then raise exception 'TEAM_REQUIRED';end if;
 select coalesce(sum(salary_cents),0),max(salary_cents) filter(where position=p_position) into payroll,replacement from public.endzone_roster_players where user_id=p_coach;
 if replacement is null then raise exception 'NO_ROSTER_SLOT';end if;
 if payroll-replacement+p_salary>cap then raise exception 'SALARY_CAP';end if;
 if p_bonus+p_salary>cash then raise exception 'INSUFFICIENT_CASH';end if;
end$$;
revoke all on function endzone_private.check_offer_budget(uuid,text,bigint,bigint) from public,anon,authenticated;
create function endzone_private.propose_contract(p_application uuid,p_offer uuid,p_revision int,p_salary bigint,p_seasons int,p_bonus bigint,p_role text) returns uuid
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
 if app.status<>'pending' or app.expires_at<=now() then raise exception 'APPLICATION_CLOSED';end if;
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
create function endzone_private.respond_contract(p_application uuid,p_offer uuid,p_action text) returns void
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
 if app.status<>'pending' or app.expires_at<=now() or o.status<>'pending' then raise exception 'OFFER_CLOSED';end if;
 if p_action='agree' then
  select position into pos from public.endzone_athletes where user_id=app.athlete_user and slot=app.athlete_slot;
  perform endzone_private.check_offer_budget(app.coach_user,pos,o.salary_cents,o.bonus_cents);
 end if;
 update endzone_private.endzone_contract_offers set status=target where offer_id=p_offer;
end$$;
create function endzone_private.contract_history(p_application uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare u uuid:=endzone_private.recruitment_account();app endzone_private.endzone_applications%rowtype;result jsonb;
begin
 select * into app from endzone_private.endzone_applications where application_id=p_application;
 if not found or u not in(app.coach_user,app.athlete_user) then raise exception 'APPLICATION_REQUIRED';end if;
 select coalesce(jsonb_agg(jsonb_build_object('offerId',o.offer_id,'revision',o.revision,'proposedBy',o.proposed_by,'salaryCents',o.salary_cents,'seasons',o.seasons,'bonusCents',o.bonus_cents,'role',o.roster_role,'status',case when o.status in ('pending','agreed') and (app.status<>'pending' or app.expires_at<=now()) then 'closed' else o.status end) order by o.revision desc),'[]') into result from endzone_private.endzone_contract_offers o where o.application_id=p_application;
 return result;
end$$;
revoke all on function endzone_private.propose_contract(uuid,uuid,int,bigint,int,bigint,text) from public,anon,authenticated;
grant execute on function endzone_private.propose_contract(uuid,uuid,int,bigint,int,bigint,text) to authenticated;
create function public.endzone_propose_contract(p_application uuid,p_offer uuid,p_revision int,p_salary bigint,p_seasons int,p_bonus bigint,p_role text) returns uuid language sql security invoker set search_path='' as $$select endzone_private.propose_contract(p_application,p_offer,p_revision,p_salary,p_seasons,p_bonus,p_role)$$;
revoke all on function public.endzone_propose_contract(uuid,uuid,int,bigint,int,bigint,text) from public,anon,authenticated;
grant execute on function public.endzone_propose_contract(uuid,uuid,int,bigint,int,bigint,text) to authenticated;
revoke all on function endzone_private.respond_contract(uuid,uuid,text) from public,anon,authenticated;
grant execute on function endzone_private.respond_contract(uuid,uuid,text) to authenticated;
create function public.endzone_respond_contract(p_application uuid,p_offer uuid,p_action text) returns void language sql security invoker set search_path='' as $$select endzone_private.respond_contract(p_application,p_offer,p_action)$$;
revoke all on function public.endzone_respond_contract(uuid,uuid,text) from public,anon,authenticated;
grant execute on function public.endzone_respond_contract(uuid,uuid,text) to authenticated;
revoke all on function endzone_private.contract_history(uuid) from public,anon,authenticated;
grant execute on function endzone_private.contract_history(uuid) to authenticated;
create function public.endzone_contract_history(p_application uuid) returns jsonb language sql security invoker set search_path='' as $$select endzone_private.contract_history(p_application)$$;
revoke all on function public.endzone_contract_history(uuid) from public,anon,authenticated;
grant execute on function public.endzone_contract_history(uuid) to authenticated;
commit;
