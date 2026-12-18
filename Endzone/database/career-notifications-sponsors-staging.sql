-- Career inbox, part 2 (after career-notifications-staging): sponsors, team gear consent,
-- lifestyle deals and league schedules. Same private table, dedup keys and read RPCs.
-- Forward-only, metadata-only payloads; no backfill and no client write path.
begin;
alter table endzone_private.endzone_career_notifications
 drop constraint endzone_career_notifications_kind_check,
 add constraint endzone_career_notifications_kind_check check(kind in('application','application_status','contract_offer','offer_status','contract_signed','contract_closed','salary_paid','release_paid','match_invitation','invitation_status','match_result','athlete_match','renewal_offer','renewal_status','trade_completed','ai_payroll','ai_renewal','ai_offer','ai_signed','athlete_retired','ai_retired',
  'gear_offer','gear_offer_status','sponsor_signed','sponsor_bonus','sponsor_expired','lifestyle_signed','season_scheduled'));
create function endzone_private.endzone_career_notification_sponsor_trigger() returns trigger
language plpgsql security definer set search_path='' as $$
declare c endzone_private.endzone_sponsor_contracts%rowtype;ath_name text;
begin
 if tg_table_name='endzone_team_gear_offers' then
  select name into ath_name from public.endzone_athletes where user_id=new.athlete_user and slot=new.athlete_slot;
  if tg_op='INSERT' then
   -- The athlete must consent; the coach made the offer and needs no receipt.
   perform endzone_private.endzone_emit_career_notification(new.athlete_user,'gear-offer:'||new.offer_id,'gear_offer',
    jsonb_build_object('gearId',new.gear_id,'valueCents',new.value_cents,'slot',new.athlete_slot,'name',ath_name,'team',(select name from public.endzone_franchises where user_id=new.coach_user)));
  elsif old.status='pending' and new.status in('accepted','declined') then
   perform endzone_private.endzone_emit_career_notification(new.coach_user,'gear-offer:'||new.offer_id||':'||new.status,'gear_offer_status',
    jsonb_build_object('gearId',new.gear_id,'status',new.status,'name',ath_name));
  end if;
 elsif tg_table_name='endzone_sponsor_contracts' then
  if new.subject_slot>0 then select name into ath_name from public.endzone_athletes where user_id=new.user_id and slot=new.subject_slot;end if;
  if tg_op='INSERT' then
   perform endzone_private.endzone_emit_career_notification(new.user_id,'sponsor:'||new.contract_id,'sponsor_signed',
    jsonb_build_object('brand',new.brand,'slot',new.subject_slot,'name',ath_name,'cashCents',new.signing_cents,'giftId',new.gift_id,'endsAt',new.ends_at));
  elsif old.reserve_released_at is null and new.reserve_released_at is not null then
   -- Released only when a term ended without completing its objective.
   perform endzone_private.endzone_emit_career_notification(new.user_id,'sponsor:'||new.contract_id||':expired','sponsor_expired',
    jsonb_build_object('brand',new.brand,'slot',new.subject_slot,'name',ath_name,'progress',new.objective_progress,'target',new.objective_target));
  end if;
 elsif tg_table_name='endzone_sponsor_bonus_payments' then
  select * into c from endzone_private.endzone_sponsor_contracts where contract_id=new.contract_id;
  if c.subject_slot>0 then select name into ath_name from public.endzone_athletes where user_id=c.user_id and slot=c.subject_slot;end if;
  perform endzone_private.endzone_emit_career_notification(c.user_id,'sponsor-bonus:'||new.payment_id,'sponsor_bonus',
   jsonb_build_object('brand',c.brand,'slot',c.subject_slot,'name',ath_name,'amountCents',new.amount_cents));
 elsif tg_table_name='endzone_lifestyle_sponsor_contracts' then
  select name into ath_name from public.endzone_athletes where user_id=new.user_id and slot=new.athlete_slot;
  perform endzone_private.endzone_emit_career_notification(new.user_id,'lifestyle:'||new.contract_id,'lifestyle_signed',
   jsonb_build_object('brand',new.brand,'slot',new.athlete_slot,'name',ath_name,'cashCents',new.cash_cents,'giftKind',new.gift_kind,'giftId',new.gift_id,'endsAt',new.ends_at));
 else
  raise exception 'UNKNOWN_NOTIFICATION_SOURCE';
 end if;
 return new;
end$$;
create trigger endzone_notify_team_gear_offers after insert or update of status on endzone_private.endzone_team_gear_offers for each row execute function endzone_private.endzone_career_notification_sponsor_trigger();
create trigger endzone_notify_sponsor_contracts after insert or update of reserve_released_at on endzone_private.endzone_sponsor_contracts for each row execute function endzone_private.endzone_career_notification_sponsor_trigger();
create trigger endzone_notify_sponsor_bonus_payments after insert on endzone_private.endzone_sponsor_bonus_payments for each row execute function endzone_private.endzone_career_notification_sponsor_trigger();
create trigger endzone_notify_lifestyle_sponsor_contracts after insert on endzone_private.endzone_lifestyle_sponsor_contracts for each row execute function endzone_private.endzone_career_notification_sponsor_trigger();
-- Statement-level: one notice per franchise per season with its full fixture count,
-- however many rows a schedule insert carries. Dedup key keeps later inserts silent.
create function endzone_private.endzone_career_notification_season_trigger() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 perform endzone_private.endzone_emit_career_notification(t.team,'season:'||t.season_id,'season_scheduled',
  jsonb_build_object('season',(select name from endzone_private.endzone_league_seasons where season_id=t.season_id),
   'fixtures',(select count(*) from endzone_private.endzone_season_fixtures f where f.season_id=t.season_id and t.team in(f.home_user,f.away_user))))
 from (select distinct n.season_id,x.team from new_fixtures n cross join lateral unnest(array[n.home_user,n.away_user]) x(team)) t;
 return null;
end$$;
create trigger endzone_notify_season_fixtures after insert on endzone_private.endzone_season_fixtures referencing new table as new_fixtures for each statement execute function endzone_private.endzone_career_notification_season_trigger();
revoke all on function endzone_private.endzone_career_notification_sponsor_trigger(),endzone_private.endzone_career_notification_season_trigger() from public,anon,authenticated;
do $$begin if exists(select 1 from pg_roles where rolname='service_role') then
 execute 'revoke all on function endzone_private.endzone_career_notification_sponsor_trigger(),endzone_private.endzone_career_notification_season_trigger() from service_role';
end if;end$$;
commit;
