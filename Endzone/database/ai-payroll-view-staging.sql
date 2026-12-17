-- Stage after ai-payroll-staging. Extend owner-only AI snapshot with salary history.
begin;
create or replace function endzone_private.endzone_ai_sponsor_snapshot(p_slot int) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare u uuid:=endzone_private.recruitment_account();r public.endzone_roster_players%rowtype; a endzone_private.endzone_ai_sponsor_profiles%rowtype; lv int; active boolean; offers jsonb; terms jsonb;
begin
 select * into r from public.endzone_roster_players where user_id=u and slot=p_slot;
 if not found or exists(select 1 from endzone_private.endzone_contracts where coach_user=u and roster_slot=p_slot and closed_at is null) then raise exception 'AI_REQUIRED';end if;
 select * into a from endzone_private.endzone_ai_sponsor_profiles where coach_user=u and roster_slot=p_slot;
 lv:=case when r.rating<55 then 1 when r.rating<65 then 5 when r.rating<78 then 15 when r.rating<90 then 35 else 60 end;
 select exists(select 1 from endzone_private.endzone_ai_sponsor_contracts where identity_id=a.identity_id and ends_at>now()) into active;
 select coalesce(jsonb_agg(jsonb_build_object('brand',s.brand,'days',s.days,'cashCents',s.athlete_cents,'giftId',g.gear_id,'giftValueCents',coalesce(g.price_cents,0),
 'renewal',exists(select 1 from endzone_private.endzone_ai_sponsor_contracts c where c.identity_id=a.identity_id and c.brand=s.brand),
 'eligible',not active and lv>=s.athlete_level and coalesce(a.matches,0)>=s.athlete_matches and s.remaining_cents>=s.athlete_cents) order by s.athlete_level,s.brand),'[]') into offers
 from endzone_private.endzone_sponsor_programs s
 left join lateral(select e.gear_id,e.price_cents from endzone_private.endzone_equipment_catalog e where e.gear_id=any(s.gift_ids) and r.position=any(e.positions) and e.min_level<=lv and e.price_cents<=s.remaining_cents-s.athlete_cents order by e.price_cents desc,e.gear_id limit 1) g on true;
 select coalesce(jsonb_agg(jsonb_build_object('contractId',c.contract_id,'brand',c.brand,'cashCents',c.cash_cents,'giftId',c.gift_id,'startsAt',c.starts_at,'endsAt',c.ends_at,'active',c.ends_at>now()) order by c.starts_at desc),'[]') into terms from endzone_private.endzone_ai_sponsor_contracts c where c.identity_id=a.identity_id;
 return jsonb_build_object('slot',p_slot,'rating',r.rating,'matches',coalesce(a.matches,0),'walletCents',coalesce(a.wallet_cents,0),'offers',offers,'contracts',terms,'credits',coalesce(a.credits,0),'personality',endzone_private.endzone_ai_personality(a.identity_id),'assets',coalesce((select jsonb_agg(jsonb_build_object('kind',o.asset_kind,'id',o.asset_id,'moneyCents',o.paid_money_cents,'credits',o.paid_credits) order by o.acquired_at,o.asset_id) from endzone_private.endzone_ai_personal_assets o where o.identity_id=a.identity_id),'[]'::jsonb),'salaryCents',r.salary_cents,'salaryHistory',coalesce((select jsonb_agg(jsonb_build_object('paymentId',p.payment_id,'amountCents',p.amount_cents,'paidAt',p.paid_at,'walletAfterCents',p.wallet_after_cents) order by p.paid_at desc,p.payment_id) from endzone_private.endzone_ai_salary_payments p where p.identity_id=a.identity_id),'[]'::jsonb),'lastDecision',(select d.decision from endzone_private.endzone_ai_spending_reviews d where d.identity_id=a.identity_id order by d.created_at desc,d.request_id limit 1));
end$$;
commit;
