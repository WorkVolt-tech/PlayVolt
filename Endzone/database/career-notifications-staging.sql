-- Career inbox: transactional metadata-only notifications, no external push.
-- Forward-only: avoid historical backfill and misattribution after trades.
begin;
create table endzone_private.endzone_career_notifications(
 notification_id uuid primary key default gen_random_uuid(),
 recipient_user uuid not null references public.endzone_accounts(user_id) on delete cascade,
 event_key text not null check(length(event_key) between 1 and 240),
 kind text not null check(kind in('application','application_status','contract_offer','offer_status','contract_signed','contract_closed','salary_paid','release_paid','match_invitation','invitation_status','match_result','athlete_match','renewal_offer','renewal_status','trade_completed','ai_payroll','ai_renewal','ai_offer','ai_signed','athlete_retired','ai_retired')),
 payload jsonb not null check(jsonb_typeof(payload)='object' and octet_length(payload::text)<=4096),
 created_at timestamptz not null default clock_timestamp(),read_at timestamptz,
 unique(recipient_user,event_key)
);
create index endzone_career_notification_cursor on endzone_private.endzone_career_notifications(recipient_user,created_at desc,notification_id desc);
create index endzone_career_notification_unread on endzone_private.endzone_career_notifications(recipient_user,created_at desc,notification_id desc) where read_at is null;
alter table endzone_private.endzone_career_notifications enable row level security;
revoke all on endzone_private.endzone_career_notifications from public,anon,authenticated;
create function endzone_private.endzone_emit_career_notification(p_recipient uuid,p_key text,p_kind text,p_payload jsonb) returns void
language sql security definer set search_path='' as $$
 insert into endzone_private.endzone_career_notifications(recipient_user,event_key,kind,payload)
 select user_id,p_key,p_kind,p_payload from public.endzone_accounts where user_id=p_recipient
 on conflict(recipient_user,event_key) do nothing
$$;
create function endzone_private.endzone_career_notification_trigger() returns trigger
language plpgsql security definer set search_path='' as $$
declare src uuid;dst uuid;ath uuid;slot_no int;ath_name text;k text;kind_no text;j jsonb;home_team uuid;away_team uuid;score_home int;score_away int;no_contest boolean;
begin
 if tg_table_name='endzone_applications' then
  if tg_op='UPDATE' then
   if old.status is not distinct from new.status or new.status not in('rejected','withdrawn','expired') then return new;end if;
   k:='application:'||new.application_id||':'||new.status;kind_no:='application_status';src:=new.coach_user;dst:=new.athlete_user;
  else
   k:='application:'||new.application_id;kind_no:='application';src:=new.coach_user;
  end if;
  select name into ath_name from public.endzone_athletes where user_id=new.athlete_user and slot=new.athlete_slot;
  j:=jsonb_build_object('name',ath_name,'status',new.status,'salaryCents',new.salary_cents);
 elsif tg_table_name='endzone_contract_offers' then
  select a.coach_user,a.athlete_user,a.athlete_slot into src,dst,slot_no from endzone_private.endzone_applications a where application_id=new.application_id;
  select name into ath_name from public.endzone_athletes where user_id=dst and slot=slot_no;
  if tg_op='UPDATE' then
   if old.status is not distinct from new.status or new.status not in('agreed','rejected','withdrawn') then return new;end if;
   k:='offer:'||new.offer_id||':'||new.status;kind_no:='offer_status';
  else
   k:='offer:'||new.offer_id;kind_no:='contract_offer';
   if new.proposed_by='coach' then src:=null;else dst:=null;end if;
  end if;
  j:=jsonb_build_object('name',ath_name,'status',new.status,'salaryCents',new.salary_cents,'seasons',new.seasons,'bonusCents',new.bonus_cents);
 elsif tg_table_name='endzone_contracts' then
  if tg_op='UPDATE' then
   if old.closed_at is not null or new.closed_at is null then return new;end if;
   k:='contract:'||new.contract_id||':closed';kind_no:='contract_closed';
  else
   k:='contract:'||new.contract_id||':signed';kind_no:='contract_signed';
  end if;
  src:=new.coach_user;dst:=new.athlete_user;
  select name into ath_name from public.endzone_athletes where user_id=dst and slot=new.athlete_slot;
  j:=jsonb_build_object('name',ath_name,'salaryCents',new.salary_cents,'seasons',new.seasons);
 elsif tg_table_name in('endzone_contract_payments','endzone_release_payments') then
  select coach_user,athlete_user,athlete_slot into src,dst,slot_no from endzone_private.endzone_contracts where contract_id=new.contract_id;
  select name into ath_name from public.endzone_athletes where user_id=dst and slot=slot_no;
  k:='payment:'||new.payment_id;
  if tg_table_name='endzone_contract_payments' then
   kind_no:='salary_paid';j:=jsonb_build_object('name',ath_name,'amountCents',new.amount_cents,'installment',new.installment);
  else
   kind_no:='release_paid';j:=jsonb_build_object('name',ath_name,'amountCents',new.amount_cents);
  end if;
 elsif tg_table_name='endzone_match_invitations' then
  if tg_op='UPDATE' then
   if old.status is not distinct from new.status then return new;end if;
   k:='invitation:'||new.invitation_id||':'||new.status;kind_no:='invitation_status';src:=new.home_user;dst:=new.away_user;
  else
   k:='invitation:'||new.invitation_id;kind_no:='match_invitation';src:=new.away_user;
  end if;
  j:=jsonb_build_object('status',new.status,'team',(select name from public.endzone_franchises where user_id=new.home_user),'opponent',(select name from public.endzone_franchises where user_id=new.away_user));
 elsif tg_table_name='endzone_registered_match_receipts' then
  select home_user,away_user into home_team,away_team from endzone_private.endzone_match_rosters where match_id=new.match_id;
  score_home:=(new.final_match->'score'->>'home')::int;score_away:=(new.final_match->'score'->>'away')::int;no_contest:=coalesce((new.final_match->>'medicalNoContest')::boolean,false);
  k:='match:'||new.match_id;
  perform endzone_private.endzone_emit_career_notification(home_team,k,'match_result',jsonb_build_object('myScore',score_home,'opponentScore',score_away,'noContest',no_contest,'opponent',(select name from public.endzone_franchises where user_id=away_team)));
  perform endzone_private.endzone_emit_career_notification(away_team,k,'match_result',jsonb_build_object('myScore',score_away,'opponentScore',score_home,'noContest',no_contest,'opponent',(select name from public.endzone_franchises where user_id=home_team)));
  return new;
 elsif tg_table_name='endzone_match_player_receipts' then
  if new.player_kind<>'athlete' or new.plays=0 then return new;end if;
  src:=new.user_id;k:='player-match:'||new.match_id||':'||new.player_id;kind_no:='athlete_match';
  select name into ath_name from public.endzone_athletes where user_id=src and slot=new.slot;
  j:=jsonb_build_object('name',ath_name,'slot',new.slot,'plays',new.plays,'xp',new.xp_awarded,'injury',coalesce(new.health_after->'injury'<>'null'::jsonb,false));
 elsif tg_table_name='endzone_human_renewals' then
  src:=new.coach_user;dst:=new.athlete_user;
  select a.name into ath_name from endzone_private.endzone_contracts c join public.endzone_athletes a on a.user_id=c.athlete_user and a.slot=c.athlete_slot where c.contract_id=new.contract_id;
  if tg_op='UPDATE' then
   if old.status is not distinct from new.status or new.status not in('agreed','rejected','withdrawn','activated','lapsed','closed') then return new;end if;
   k:='renewal:'||new.renewal_id||':'||new.status;kind_no:='renewal_status';
  else
   k:='renewal:'||new.renewal_id;kind_no:='renewal_offer';
   if new.proposed_by='coach' then src:=null;else dst:=null;end if;
  end if;
  j:=jsonb_build_object('name',ath_name,'status',new.status,'salaryCents',new.salary_cents,'seasons',new.seasons);
 elsif tg_table_name='endzone_trade_executions' then
  select athlete_user,athlete_slot into ath,slot_no from endzone_private.endzone_contracts where contract_id=new.contract_id;
  select name into ath_name from public.endzone_athletes where user_id=ath and slot=slot_no;
  k:='trade:'||new.trade_id;kind_no:='trade_completed';src:=new.source_user;dst:=new.target_user;
  j:=jsonb_build_object('name',ath_name,'team',(select name from public.endzone_franchises where user_id=src),'opponent',(select name from public.endzone_franchises where user_id=dst));
  perform endzone_private.endzone_emit_career_notification(ath,k,kind_no,j);
 elsif tg_table_name='endzone_ai_payroll_seasons' then
  src:=new.coach_user;k:='ai-payroll:'||new.season_id;kind_no:='ai_payroll';j:=jsonb_build_object('amountCents',new.total_cents);
 elsif tg_table_name='endzone_ai_salary_renewals' then
  src:=new.coach_user;k:='ai-renewal:'||new.request_id;kind_no:='ai_renewal';
  select name into ath_name from public.endzone_roster_players where user_id=src and slot=new.roster_slot;
  j:=jsonb_build_object('name',ath_name,'status',new.outcome,'salaryCents',new.offered_cents,'askingCents',new.asking_cents);
 elsif tg_table_name='endzone_ai_free_agent_offers' then
  -- Accepted negotiations also have a signing receipt; render one signed event.
  if new.result->>'outcome' <> 'countered' then return new;end if;
  src:=new.coach_user;k:='ai-offer:'||new.request_id;kind_no:='ai_offer';
  j:=jsonb_build_object('name',new.result->>'name','status','countered','salaryCents',new.offer_cents,'askingCents',new.asking_cents);
 elsif tg_table_name='endzone_ai_free_agent_signings' then
  src:=new.coach_user;k:='ai-sign:'||new.request_id;kind_no:='ai_signed';
  j:=jsonb_build_object('name',new.result->>'name','salaryCents',new.salary_cents);
 elsif tg_table_name='endzone_athlete_retirements' then
  src:=new.user_id;k:='athlete-retire:'||new.request_id;kind_no:='athlete_retired';
  j:=jsonb_build_object('name',new.legacy->>'name','slot',new.slot);
 elsif tg_table_name='endzone_ai_retirement_archive' then
  src:=new.coach_user;k:='ai-retire:'||new.identity_id;kind_no:='ai_retired';
  j:=jsonb_build_object('name',new.legacy->>'name');
 else
  raise exception 'UNKNOWN_NOTIFICATION_SOURCE';
 end if;
 if src is not null then perform endzone_private.endzone_emit_career_notification(src,k,kind_no,j);end if;
 if dst is not null and dst is distinct from src then perform endzone_private.endzone_emit_career_notification(dst,k,kind_no,j);end if;
 return new;
end$$;
create trigger endzone_notify_applications after insert or update of status on endzone_private.endzone_applications for each row execute function endzone_private.endzone_career_notification_trigger();
create trigger endzone_notify_contract_offers after insert or update of status on endzone_private.endzone_contract_offers for each row execute function endzone_private.endzone_career_notification_trigger();
create trigger endzone_notify_contracts after insert or update of closed_at on endzone_private.endzone_contracts for each row execute function endzone_private.endzone_career_notification_trigger();
create trigger endzone_notify_contract_payments after insert on endzone_private.endzone_contract_payments for each row execute function endzone_private.endzone_career_notification_trigger();
create trigger endzone_notify_release_payments after insert on endzone_private.endzone_release_payments for each row execute function endzone_private.endzone_career_notification_trigger();
create trigger endzone_notify_match_invitations after insert or update of status on endzone_private.endzone_match_invitations for each row execute function endzone_private.endzone_career_notification_trigger();
create trigger endzone_notify_registered_match_receipts after insert on endzone_private.endzone_registered_match_receipts for each row execute function endzone_private.endzone_career_notification_trigger();
create trigger endzone_notify_match_player_receipts after insert on endzone_private.endzone_match_player_receipts for each row execute function endzone_private.endzone_career_notification_trigger();
create trigger endzone_notify_human_renewals after insert or update of status on endzone_private.endzone_human_renewals for each row execute function endzone_private.endzone_career_notification_trigger();
create trigger endzone_notify_trade_executions after insert on endzone_private.endzone_trade_executions for each row execute function endzone_private.endzone_career_notification_trigger();
create trigger endzone_notify_ai_payroll_seasons after insert on endzone_private.endzone_ai_payroll_seasons for each row execute function endzone_private.endzone_career_notification_trigger();
create trigger endzone_notify_ai_salary_renewals after insert on endzone_private.endzone_ai_salary_renewals for each row execute function endzone_private.endzone_career_notification_trigger();
create trigger endzone_notify_ai_free_agent_offers after insert on endzone_private.endzone_ai_free_agent_offers for each row execute function endzone_private.endzone_career_notification_trigger();
create trigger endzone_notify_ai_free_agent_signings after insert on endzone_private.endzone_ai_free_agent_signings for each row execute function endzone_private.endzone_career_notification_trigger();
create trigger endzone_notify_athlete_retirements after insert on endzone_private.endzone_athlete_retirements for each row execute function endzone_private.endzone_career_notification_trigger();
create trigger endzone_notify_ai_retirement_archive after insert on endzone_private.endzone_ai_retirement_archive for each row execute function endzone_private.endzone_career_notification_trigger();
create function endzone_private.endzone_career_inbox(p_before uuid default null,p_unread_only boolean default false) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare u uuid:=endzone_private.recruitment_account();anchor_at timestamptz;items jsonb;n bigint;has_more boolean;
begin
 if not exists(select 1 from public.endzone_accounts where user_id=u) then raise exception 'CAREER_REQUIRED';end if;
 if p_unread_only is null then raise exception 'INVALID_FILTER';end if;
 if p_before is not null then
  select created_at into anchor_at from endzone_private.endzone_career_notifications where recipient_user=u and notification_id=p_before;
  if not found then raise exception 'NOTIFICATION_REQUIRED';end if;
 end if;
 select count(*) into n from endzone_private.endzone_career_notifications where recipient_user=u and read_at is null;
 with page as (
  select notification_id,kind,payload,created_at,read_at from endzone_private.endzone_career_notifications
  where recipient_user=u and (not p_unread_only or read_at is null) and (p_before is null or (created_at,notification_id)<(anchor_at,p_before))
  order by created_at desc,notification_id desc limit 26
 ), shortlist as (select * from page order by created_at desc,notification_id desc limit 25)
 select coalesce((select jsonb_agg(jsonb_build_object('id',notification_id,'kind',kind,'payload',payload,'createdAt',created_at,'readAt',read_at) order by created_at desc,notification_id desc) from shortlist),'[]'::jsonb),(select count(*)>25 from page) into items,has_more;
 return jsonb_build_object('items',items,'unreadCount',n,'hasMore',has_more);
end$$;
create function endzone_private.endzone_mark_career_notifications_read(p_id uuid default null,p_all boolean default false) returns bigint
language plpgsql security definer set search_path='' as $$
declare u uuid:=endzone_private.recruitment_account();n bigint;
begin
 if not exists(select 1 from public.endzone_accounts where user_id=u) then raise exception 'CAREER_REQUIRED';end if;
 if p_all is null or (p_all and p_id is not null) or (not p_all and p_id is null) then raise exception 'INVALID_NOTIFICATION_REQUEST';end if;
 if not p_all and not exists(select 1 from endzone_private.endzone_career_notifications where recipient_user=u and notification_id=p_id) then raise exception 'NOTIFICATION_REQUIRED';end if;
 update endzone_private.endzone_career_notifications set read_at=clock_timestamp() where recipient_user=u and read_at is null and (p_all or notification_id=p_id);
 select count(*) into n from endzone_private.endzone_career_notifications where recipient_user=u and read_at is null;
 return n;
end$$;
create function public.endzone_career_inbox(p_before uuid default null,p_unread_only boolean default false) returns jsonb language sql stable security invoker set search_path='' as $$select endzone_private.endzone_career_inbox(p_before,p_unread_only)$$;
create function public.endzone_mark_career_notifications_read(p_id uuid default null,p_all boolean default false) returns bigint language sql security invoker set search_path='' as $$select endzone_private.endzone_mark_career_notifications_read(p_id,p_all)$$;
revoke all on function endzone_private.endzone_emit_career_notification(uuid,text,text,jsonb),endzone_private.endzone_career_notification_trigger(),endzone_private.endzone_career_inbox(uuid,boolean),endzone_private.endzone_mark_career_notifications_read(uuid,boolean),public.endzone_career_inbox(uuid,boolean),public.endzone_mark_career_notifications_read(uuid,boolean) from public,anon,authenticated;
grant execute on function endzone_private.endzone_career_inbox(uuid,boolean),endzone_private.endzone_mark_career_notifications_read(uuid,boolean),public.endzone_career_inbox(uuid,boolean),public.endzone_mark_career_notifications_read(uuid,boolean) to authenticated;
do $$begin if exists(select 1 from pg_roles where rolname='service_role') then
 execute 'revoke all on endzone_private.endzone_career_notifications from service_role';
 execute 'revoke all on function endzone_private.endzone_emit_career_notification(uuid,text,text,jsonb),endzone_private.endzone_career_notification_trigger() from service_role';
end if;end$$;
commit;
