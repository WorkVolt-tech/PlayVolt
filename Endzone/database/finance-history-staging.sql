-- Stage after full economy and AI identity migrations. Read-only projections over authoritative receipts.
begin;
create function endzone_private.endzone_finance_history(p_slot int,p_ai boolean default false) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare u uuid:=endzone_private.recruitment_account(); identity uuid; cash bigint; credits bigint; rows jsonb;
begin
 if p_slot is null or p_ai is null or p_slot<1 or p_slot>(case when p_ai then 53 else 3 end) then raise exception 'INVALID_SLOT';end if;
 if p_ai then
  if not exists(select 1 from public.endzone_roster_players where user_id=u and slot=p_slot) or exists(select 1 from endzone_private.endzone_contracts where coach_user=u and roster_slot=p_slot and closed_at is null) then raise exception 'AI_REQUIRED';end if;
  select a.identity_id,a.wallet_cents,a.credits into identity,cash,credits from endzone_private.endzone_ai_sponsor_profiles a where a.coach_user=u and a.roster_slot=p_slot;
 else
  select a.wallet_cents,coalesce(w.credits,0) into cash,credits from public.endzone_athletes a left join endzone_private.endzone_athlete_credit_wallets w on w.user_id=a.user_id and w.athlete_slot=a.slot where a.user_id=u and a.slot=p_slot;
  if not found then raise exception 'ATHLETE_REQUIRED';end if;
 end if;
 select coalesce(jsonb_agg(to_jsonb(t) order by t."at" desc,t.id),'[]'::jsonb) into rows from (
 select * from (
 select 'economy:'||r.request_id::text as id,r.kind,r.money_delta_cents as "moneyDeltaCents",r.credits_delta as "creditsDelta",r.money_after_cents as "moneyAfterCents",r.credits_after as "creditsAfter",r.created_at as "at",r.detail
 from endzone_private.endzone_economy_receipts r where r.user_id=u and r.athlete_slot=p_slot and ((not p_ai and r.ai_identity is null) or (p_ai and r.ai_identity=identity))
 union all
 select 'contract:'||p.payment_id,case when p.installment=0 then 'signing_bonus' else 'salary' end,p.amount_cents,0,p.wallet_after_cents,null,p.paid_at,jsonb_build_object('installment',p.installment)
 from endzone_private.endzone_contract_payments p join endzone_private.endzone_contracts c using(contract_id) where not p_ai and c.athlete_user=u and c.athlete_slot=p_slot
 union all
 select 'release:'||r.payment_id,'severance',r.amount_cents,0,r.wallet_after_cents,null,r.paid_at,'{}'::jsonb
 from endzone_private.endzone_release_payments r join endzone_private.endzone_contracts c using(contract_id) where not p_ai and c.athlete_user=u and c.athlete_slot=p_slot
 union all
 select 'sport:'||c.contract_id,'sport_sponsor',c.signing_cents,0,c.balance_after_cents,null,c.starts_at,jsonb_build_object('brand',c.brand,'giftId',c.gift_id)
 from endzone_private.endzone_sponsor_contracts c where not p_ai and c.user_id=u and c.subject_slot=p_slot
 union all
 select 'sport-bonus:'||p.payment_id,'sport_bonus',p.amount_cents,0,p.balance_after_cents,null,p.paid_at,jsonb_build_object('brand',c.brand)
 from endzone_private.endzone_sponsor_bonus_payments p join endzone_private.endzone_sponsor_contracts c using(contract_id) where not p_ai and c.user_id=u and c.subject_slot=p_slot
 union all
 select 'lifestyle:'||c.contract_id,'lifestyle_sponsor',c.cash_cents,0,c.balance_after_cents,null,c.starts_at,jsonb_build_object('brand',c.brand,'giftId',c.gift_id,'giftKind',c.gift_kind)
 from endzone_private.endzone_lifestyle_sponsor_contracts c where not p_ai and c.user_id=u and c.athlete_slot=p_slot
 union all
 select 'legacy-gear:'||r.request_id,'legacy_equipment',-r.amount_cents,0,r.balance_after_cents,null,r.created_at,jsonb_build_object('gearId',r.gear_id)
 from endzone_private.endzone_equipment_receipts r where not p_ai and r.user_id=u and r.athlete_slot=p_slot and r.action='buy' and r.amount_cents>0
 union all
 select 'ai-salary:'||p.payment_id,'salary',p.amount_cents,0,p.wallet_after_cents,null,p.paid_at,jsonb_build_object('seasonId',p.season_id)
 from endzone_private.endzone_ai_salary_payments p where p_ai and p.coach_user=u and p.identity_id=identity
 union all
 select 'ai-sport:'||c.contract_id,'sport_sponsor',c.cash_cents,0,null,null,c.starts_at,jsonb_build_object('brand',c.brand,'giftId',c.gift_id)
 from endzone_private.endzone_ai_sponsor_contracts c where p_ai and c.coach_user=u and c.identity_id=identity
 union all
 select 'ai-lifestyle:'||c.contract_id,'lifestyle_sponsor',c.cash_cents,0,c.balance_after_cents,null,c.starts_at,jsonb_build_object('brand',c.brand,'giftId',c.gift_id,'giftKind',c.gift_kind)
 from endzone_private.endzone_ai_lifestyle_contracts c where p_ai and c.coach_user=u and c.identity_id=identity
 ) z order by z."at" desc,z.id limit 100
 ) t;
 return jsonb_build_object('moneyCents',coalesce(cash,0),'credits',coalesce(credits,0),'history',rows);
end$$;
revoke all on function endzone_private.endzone_finance_history(int,boolean) from public,anon,authenticated;
grant execute on function endzone_private.endzone_finance_history(int,boolean) to authenticated;
create function public.endzone_finance_history(p_slot int,p_ai boolean default false) returns jsonb language sql stable security invoker set search_path='' as $$select endzone_private.endzone_finance_history(p_slot,p_ai)$$;
revoke all on function public.endzone_finance_history(int,boolean) from public,anon,authenticated;
grant execute on function public.endzone_finance_history(int,boolean) to authenticated;
commit;
