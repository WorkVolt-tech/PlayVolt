-- Durable AI departures outside voluntary retirement. Preserve actual pre-change
-- roster data, personal assets, and verified identity-linked receipts.
begin;
create table endzone_private.endzone_ai_departure_archive(
 identity_id uuid primary key, coach_user uuid not null references public.endzone_franchises(user_id) on delete cascade,
 roster_slot int not null check(roster_slot between 1 and 53),
 reason text not null check(reason in('human_signing','human_trade','roster_reset','roster_removed','profile_removed')),
 departed_at timestamptz not null default clock_timestamp(),legacy jsonb not null check(jsonb_typeof(legacy)='object'),
 history jsonb not null check(jsonb_typeof(history)='object')
);
create index endzone_ai_departure_owner on endzone_private.endzone_ai_departure_archive(coach_user,departed_at desc,identity_id desc);
alter table endzone_private.endzone_ai_departure_archive enable row level security;
revoke all on endzone_private.endzone_ai_departure_archive from public,anon,authenticated;
create function endzone_private.endzone_archive_ai_departure(a endzone_private.endzone_ai_sponsor_profiles,r public.endzone_roster_players,p_reason text) returns void
language plpgsql security definer set search_path='' as $$
declare u uuid:=a.coach_user;p_slot int:=a.roster_slot;yr int;legacy jsonb;history jsonb;match_stats jsonb;
begin
 if exists(select 1 from endzone_private.endzone_ai_departure_archive where identity_id=a.identity_id) or exists(select 1 from endzone_private.endzone_ai_retirement_archive where identity_id=a.identity_id) then return;end if;
 if r.user_id is distinct from u or r.slot is distinct from p_slot then raise exception 'AI_ARCHIVE_ROSTER_REQUIRED';end if;
 yr:=endzone_private.endzone_current_world_year();
 select jsonb_build_object('verifiedGames',count(distinct m.match_id),'totalPlays',coalesce(sum(m.plays),0)) into match_stats
 from endzone_private.endzone_ai_match_identities d join endzone_private.endzone_match_player_receipts m on m.match_id=d.match_id and m.player_id=d.player_id and m.user_id=u and m.slot=p_slot and m.player_kind='ai' and m.plays>0 where d.identity_id=a.identity_id;
 legacy:=jsonb_build_object('identityId',a.identity_id,'slot',p_slot,'name',r.name,'position',r.position,'rating',r.rating,'depth',r.depth,'debutAge',a.debut_age,'debutYear',a.debut_world_year,'departureAge',a.debut_age+yr-a.debut_world_year,'departureYear',yr,
 'gamesPlayed',a.matches,'walletCents',a.wallet_cents,'credits',a.credits,'salaryCents',r.salary_cents,'careerSalaryCents',coalesce((select sum(amount_cents) from endzone_private.endzone_ai_salary_payments where identity_id=a.identity_id and coach_user=u),0),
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
 insert into endzone_private.endzone_ai_departure_archive(identity_id,coach_user,roster_slot,reason,legacy,history) values(a.identity_id,u,p_slot,p_reason,legacy,history) on conflict(identity_id) do nothing;
end$$;
create function endzone_private.endzone_archive_ai_slot(r public.endzone_roster_players,p_reason text) returns void
language plpgsql security definer set search_path='' as $$
declare a endzone_private.endzone_ai_sponsor_profiles%rowtype;
begin
 select * into a from endzone_private.endzone_ai_sponsor_profiles where coach_user=r.user_id and roster_slot=r.slot for update;
 if found then perform endzone_private.endzone_archive_ai_departure(a,r,p_reason);end if;
end$$;
-- Before-delete safety net for direct profile deletion. Roster reset and trade
-- explicitly capture OLD values; franchise deletion keeps its existing cascade.
create function endzone_private.endzone_archive_ai_profile_delete() returns trigger
language plpgsql security definer set search_path='' as $$
declare r public.endzone_roster_players%rowtype;
begin
 if not exists(select 1 from public.endzone_franchises where user_id=old.coach_user) then return old;end if;
 if exists(select 1 from endzone_private.endzone_ai_departure_archive where identity_id=old.identity_id) or exists(select 1 from endzone_private.endzone_ai_retirement_archive where identity_id=old.identity_id) then return old;end if;
 select * into r from public.endzone_roster_players where user_id=old.coach_user and slot=old.roster_slot;
 if not found then raise exception 'AI_ARCHIVE_ROSTER_REQUIRED';end if;
 perform endzone_private.endzone_archive_ai_departure(old,r,'profile_removed');
 return old;
end$$;
create trigger endzone_archive_ai_profile_delete before delete on endzone_private.endzone_ai_sponsor_profiles for each row execute function endzone_private.endzone_archive_ai_profile_delete();
-- OLD contains the original name, salary, position, rating and health even
-- when the roster row has been changed or removed by the triggering statement.
create or replace function endzone_private.endzone_reset_ai_sponsor_profile() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if tg_op='DELETE' then
  if exists(select 1 from public.endzone_franchises where user_id=old.user_id) then perform endzone_private.endzone_archive_ai_slot(old,'roster_removed');end if;
  delete from endzone_private.endzone_ai_sponsor_profiles where coach_user=old.user_id and roster_slot=old.slot;
  return old;
 end if;
 if old.name is distinct from new.name or old.position is distinct from new.position or old.user_id is distinct from new.user_id or old.slot is distinct from new.slot then
  perform endzone_private.endzone_archive_ai_slot(old,'roster_reset');
  delete from endzone_private.endzone_ai_sponsor_profiles where coach_user=old.user_id and roster_slot=old.slot;
 end if;
 return new;
end$$;
create or replace function endzone_private.endzone_retire_ai_on_human_contract() returns trigger language plpgsql security definer set search_path='' as $$
declare r public.endzone_roster_players%rowtype;
begin
 if new.closed_at is null then
  select * into r from public.endzone_roster_players where user_id=new.coach_user and slot=new.roster_slot;
  if found then perform endzone_private.endzone_archive_ai_slot(r,case when tg_op='UPDATE' then 'human_trade' else 'human_signing' end);end if;
  delete from endzone_private.endzone_ai_sponsor_profiles where coach_user=new.coach_user and roster_slot=new.roster_slot;
 end if;
 return new;
end$$;
-- A confirmed voluntary retirement already has its own complete archive and
-- replay receipt. Remove only the transaction-local generic duplicate.
create function endzone_private.endzone_dedupe_ai_retirement_archive() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 delete from endzone_private.endzone_ai_departure_archive where identity_id=new.identity_id and coach_user=new.coach_user and reason='roster_reset';
 return new;
end$$;
create trigger endzone_dedupe_ai_retirement_archive after insert on endzone_private.endzone_ai_retirement_archive for each row execute function endzone_private.endzone_dedupe_ai_retirement_archive();
create or replace function endzone_private.endzone_execute_trade(p_trade uuid) returns boolean
language plpgsql security definer set search_path='' as $$
declare t endzone_private.endzone_trade_proposals%rowtype;c endzone_private.endzone_contracts%rowtype;src public.endzone_roster_players%rowtype;dst public.endzone_roster_players%rowtype;
 pos text;starters int;source_balance bigint;target_balance bigint;at_time timestamptz;
begin
 select * into t from endzone_private.endzone_trade_proposals where trade_id=p_trade;
 if not found then raise exception 'TRADE_REQUIRED';end if;
 select * into c from endzone_private.endzone_contracts where contract_id=t.contract_id;
 perform 1 from public.endzone_athletes where user_id=c.athlete_user and slot=c.athlete_slot for update;
 if not found then raise exception 'ATHLETE_REQUIRED';end if;
 if exists(select 1 from endzone_private.endzone_trade_executions where trade_id=p_trade) then return false;end if;
 select * into t from endzone_private.endzone_trade_proposals where trade_id=p_trade for update;
 select * into c from endzone_private.endzone_contracts where contract_id=t.contract_id;
 if t.status<>'ready' or not t.target_accepted or not t.athlete_accepted or not endzone_private.endzone_trade_current(t,c) then raise exception 'TRADE_NOT_READY';end if;
 -- This shared validator locks both franchises in stable order and checks both budgets.
 perform endzone_private.endzone_check_trade_budget(t.contract_id,t.target_user,t.fee_cents);
 select * into c from endzone_private.endzone_contracts where contract_id=t.contract_id for update;
 select position into pos from public.endzone_athletes where user_id=c.athlete_user and slot=c.athlete_slot;
 starters:=case pos when 'QB' then 1 when 'RB' then 1 when 'FB' then 0 when 'WR' then 3 when 'TE' then 1 when 'OL' then 5 when 'DL' then 4 when 'LB' then 3 when 'CB' then 2 when 'S' then 2 when 'K' then 1 when 'P' then 1 end;
 select * into src from public.endzone_roster_players where user_id=t.source_user and slot=t.source_slot for update;
 if not found or src.position<>pos or src.salary_cents<>c.salary_cents then raise exception 'ROSTER_CONFLICT';end if;
 select p.* into dst from public.endzone_roster_players p where p.user_id=t.target_user and p.position=pos
 and not exists(select 1 from endzone_private.endzone_contracts x where x.coach_user=p.user_id and x.roster_slot=p.slot and x.closed_at is null)
 and not endzone_private.endzone_ai_renewal_active(p.user_id,p.slot)
 and (c.role='rotation' or (c.role='starter' and p.depth<=starters) or (c.role='backup' and p.depth>starters))
 order by case when c.role='starter' then p.depth else -p.depth end,p.slot limit 1 for update;
 if not found then raise exception 'NO_ROSTER_SLOT';end if;
 select balance_cents+t.fee_cents into source_balance from public.endzone_franchises where user_id=t.source_user;
 select balance_cents-t.fee_cents into target_balance from public.endzone_franchises where user_id=t.target_user;
 at_time:=clock_timestamp();
 update public.endzone_franchises set balance_cents=source_balance,roster_revision=roster_revision+1 where user_id=t.source_user;
 update public.endzone_franchises set balance_cents=target_balance,roster_revision=roster_revision+1 where user_id=t.target_user;
 insert into endzone_private.endzone_trade_executions(trade_id,contract_id,source_user,target_user,source_slot,target_slot,source_ai_salary_cents,target_ai_salary_cents,fee_cents,reserve_cents,source_balance_after_cents,target_balance_after_cents,previous_team_since,executed_at)
 values(p_trade,c.contract_id,t.source_user,t.target_user,src.slot,dst.slot,c.original_ai_salary_cents,dst.salary_cents,t.fee_cents,c.reserved_cents,source_balance,target_balance,c.team_since,at_time);
 -- Capture the actual destination AI terms BEFORE its salary is overwritten.
 perform endzone_private.endzone_archive_ai_slot(dst,'human_trade');
 update public.endzone_roster_players set salary_cents=c.original_ai_salary_cents where user_id=t.source_user and slot=src.slot;
 update public.endzone_roster_players set salary_cents=c.salary_cents where user_id=t.target_user and slot=dst.slot;
 update endzone_private.endzone_contracts set coach_user=t.target_user,roster_slot=dst.slot,original_ai_salary_cents=dst.salary_cents,team_since=at_time where contract_id=c.contract_id;
 -- Prior coach's pending extension cannot be accepted by a new coach.
 update endzone_private.endzone_extension_offers set status='closed',resolved_at=at_time where contract_id=c.contract_id and status='pending';
 insert into public.endzone_financial_ledger(user_id,entry_id,kind,amount_cents,balance_after_cents)
 values(t.source_user,p_trade,'trade_income',t.fee_cents,source_balance),(t.target_user,p_trade,'trade_expense',-t.fee_cents,target_balance);
 update endzone_private.endzone_trade_proposals set status='executed',resolved_at=at_time where trade_id=p_trade;
 return true;
end$$;
-- Page through the coach's former AI players, separately from retired veterans.
create function endzone_private.endzone_ai_departure_list(p_after uuid default null) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare u uuid:=endzone_private.recruitment_account();anchor timestamptz;j jsonb;
begin
 if not exists(select 1 from public.endzone_franchises where user_id=u) then raise exception 'FRANCHISE_REQUIRED';end if;
 if p_after is not null then
  select departed_at into anchor from endzone_private.endzone_ai_departure_archive where identity_id=p_after and coach_user=u;
  if not found then raise exception 'LEGACY_REQUIRED';end if;
 end if;
 select coalesce(jsonb_agg(q.legacy||jsonb_build_object('reason',q.reason,'departedAt',q.departed_at) order by q.departed_at desc,q.identity_id desc),'[]'::jsonb) into j
 from (select * from endzone_private.endzone_ai_departure_archive where coach_user=u and (p_after is null or (departed_at,identity_id)<(anchor,p_after)) order by departed_at desc,identity_id desc limit 25) q;
 return j;
end$$;
create function endzone_private.endzone_ai_departure_history(p_identity uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare u uuid:=endzone_private.recruitment_account();r endzone_private.endzone_ai_departure_archive%rowtype;
begin
 select * into r from endzone_private.endzone_ai_departure_archive where identity_id=p_identity and coach_user=u;
 if not found then raise exception 'LEGACY_REQUIRED';end if;
 return jsonb_build_object('legacy',r.legacy||jsonb_build_object('reason',r.reason,'departedAt',r.departed_at),'history',r.history);
end$$;
create function public.endzone_ai_departure_list(p_after uuid default null) returns jsonb language sql stable security invoker set search_path='' as $$select endzone_private.endzone_ai_departure_list(p_after)$$;
create function public.endzone_ai_departure_history(p_identity uuid) returns jsonb language sql stable security invoker set search_path='' as $$select endzone_private.endzone_ai_departure_history(p_identity)$$;
revoke all on function endzone_private.endzone_archive_ai_departure(endzone_private.endzone_ai_sponsor_profiles,public.endzone_roster_players,text),endzone_private.endzone_archive_ai_slot(public.endzone_roster_players,text),endzone_private.endzone_archive_ai_profile_delete(),endzone_private.endzone_dedupe_ai_retirement_archive(),endzone_private.endzone_ai_departure_list(uuid),endzone_private.endzone_ai_departure_history(uuid),public.endzone_ai_departure_list(uuid),public.endzone_ai_departure_history(uuid) from public,anon,authenticated;
grant execute on function endzone_private.endzone_ai_departure_list(uuid),endzone_private.endzone_ai_departure_history(uuid),public.endzone_ai_departure_list(uuid),public.endzone_ai_departure_history(uuid) to authenticated;
do $$begin if exists(select 1 from pg_roles where rolname='service_role') then
 execute 'revoke all on endzone_private.endzone_ai_departure_archive from service_role';
 execute 'revoke all on function endzone_private.endzone_archive_ai_departure(endzone_private.endzone_ai_sponsor_profiles,public.endzone_roster_players,text),endzone_private.endzone_archive_ai_slot(public.endzone_roster_players,text),endzone_private.endzone_archive_ai_profile_delete(),endzone_private.endzone_dedupe_ai_retirement_archive() from service_role';
end if;end$$;
commit;
