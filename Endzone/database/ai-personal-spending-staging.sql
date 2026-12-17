-- Stage after lifestyle-match-staging, credit checkout and AI individual sponsorships.
-- Only trusted settled match receipts trigger decisions. No client spending RPC.
begin;
create table endzone_private.endzone_ai_personal_assets(
 identity_id uuid not null references endzone_private.endzone_ai_sponsor_profiles(identity_id) on delete cascade,
 asset_kind text not null check(asset_kind in ('vehicle','property','equipment')),
 asset_id text not null, paid_money_cents bigint not null default 0 check(paid_money_cents>=0),
 paid_credits bigint not null default 0 check(paid_credits>=0), acquired_at timestamptz not null default clock_timestamp(),
 primary key(identity_id,asset_kind,asset_id),
 check((asset_kind='equipment' and paid_money_cents=0 and paid_credits>0) or (asset_kind in ('vehicle','property') and paid_money_cents>0 and paid_credits=0))
);
create table endzone_private.endzone_ai_spending_reviews(
 identity_id uuid not null references endzone_private.endzone_ai_sponsor_profiles(identity_id) on delete cascade,
 match_id uuid not null, request_id uuid not null unique default gen_random_uuid(),
 decision jsonb not null default '{"kind":"save"}', created_at timestamptz not null default clock_timestamp(),
 primary key(identity_id,match_id)
);
alter table endzone_private.endzone_ai_personal_assets enable row level security;
alter table endzone_private.endzone_ai_spending_reviews enable row level security;
revoke all on endzone_private.endzone_ai_personal_assets,endzone_private.endzone_ai_spending_reviews from public,anon,authenticated;
-- Stable identity-derived preference; no client-chosen AI personality.
create function endzone_private.endzone_ai_personality(p_identity uuid) returns text
language sql immutable strict set search_path='' as $$
 select (array['ambitious','humble','flashy','family-oriented','workaholic','materialistic'])[1+get_byte(uuid_send(p_identity),0)%6]
$$;
create function endzone_private.endzone_review_ai_spending(p_identity uuid,p_match uuid) returns void
language plpgsql security definer set search_path='' as $$
declare a endzone_private.endzone_ai_sponsor_profiles%rowtype;r public.endzone_roster_players%rowtype;
 personality text;reserve int;spendable bigint;rate int;lv int;category text;ordering text[];candidate record;needed bigint;qty bigint;
 req uuid;money_delta bigint:=0;credit_delta bigint:=0;chosen_decision jsonb:='{"kind":"save"}';
begin
 select * into a from endzone_private.endzone_ai_sponsor_profiles where identity_id=p_identity for update;
 if not found or a.matches=0 or a.matches%3<>0 then return;end if;
 select * into r from public.endzone_roster_players where user_id=a.coach_user and slot=a.roster_slot;
 if not found or exists(select 1 from endzone_private.endzone_contracts where coach_user=a.coach_user and roster_slot=a.roster_slot and closed_at is null) then return;end if;
 insert into endzone_private.endzone_ai_spending_reviews(identity_id,match_id) values(p_identity,p_match)
 on conflict do nothing returning request_id into req;
 if not found then return;end if;
 personality:=endzone_private.endzone_ai_personality(p_identity);
 reserve:=case personality when 'ambitious' then 35 when 'humble' then 60 when 'flashy' then 20 when 'family-oriented' then 45 when 'workaholic' then 30 else 25 end;
 spendable:=a.wallet_cents-ceil(a.wallet_cents::numeric*reserve/100)::bigint;
 select cents_per_credit into strict rate from endzone_private.endzone_economy_config where singleton for share;
 lv:=case when r.rating<55 then 1 when r.rating<65 then 5 when r.rating<78 then 15 when r.rating<90 then 35 else 60 end;
 ordering:=case when personality in ('flashy','materialistic') then array['vehicle','property','equipment'] when personality in ('family-oriented','humble') then array['property','vehicle','equipment'] else array['equipment','property','vehicle'] end;
 foreach category in array ordering loop
  if category='vehicle' then
   select v.vehicle_id as id,v.price_cents as price into candidate from endzone_private.endzone_vehicle_catalog v
   where v.price_cents<=spendable and not exists(select 1 from endzone_private.endzone_ai_personal_assets o where o.identity_id=p_identity and o.asset_kind='vehicle' and o.asset_id=v.vehicle_id)
   and not exists(select 1 from endzone_private.endzone_ai_personal_assets o join endzone_private.endzone_vehicle_catalog old on old.vehicle_id=o.asset_id where o.identity_id=p_identity and o.asset_kind='vehicle' and (case when personality in ('flashy','materialistic') then old.prestige*3+old.comfort else old.comfort*3+old.prestige end)>=(case when personality in ('flashy','materialistic') then v.prestige*3+v.comfort else v.comfort*3+v.prestige end))
   order by case when personality in ('flashy','materialistic') then v.prestige*3+v.comfort else v.comfort*3+v.prestige end desc,v.price_cents,v.vehicle_id limit 1;
  elsif category='property' then
   select v.property_id as id,v.price_cents as price into candidate from endzone_private.endzone_property_catalog v
   where v.price_cents<=spendable and not exists(select 1 from endzone_private.endzone_ai_personal_assets o where o.identity_id=p_identity and o.asset_kind='property' and o.asset_id=v.property_id)
   and not exists(select 1 from endzone_private.endzone_ai_personal_assets o join endzone_private.endzone_property_catalog old on old.property_id=o.asset_id where o.identity_id=p_identity and o.asset_kind='property' and (case when personality in ('flashy','materialistic') then old.prestige*3+old.comfort else old.stability*3+old.comfort end)>=(case when personality in ('flashy','materialistic') then v.prestige*3+v.comfort else v.stability*3+v.comfort end))
   order by case when personality in ('flashy','materialistic') then v.prestige*3+v.comfort else v.stability*3+v.comfort end desc,v.price_cents,v.property_id limit 1;
  else
   select g.gear_id as id,g.price_credits as price into candidate from endzone_private.endzone_equipment_catalog g
   where g.price_credits<=a.credits and r.position=any(g.positions) and g.min_level<=lv and not exists(select 1 from endzone_private.endzone_ai_personal_assets o join endzone_private.endzone_equipment_catalog old on old.gear_id=o.asset_id where o.identity_id=p_identity and o.asset_kind='equipment' and old.slot=g.slot and old.min_level>=g.min_level)
   order by g.min_level desc,g.price_credits,g.gear_id limit 1;
   if not found then
    select min(g.price_credits) into needed from endzone_private.endzone_equipment_catalog g where r.position=any(g.positions) and g.min_level<=lv and not exists(select 1 from endzone_private.endzone_ai_personal_assets o join endzone_private.endzone_equipment_catalog old on old.gear_id=o.asset_id where o.identity_id=p_identity and o.asset_kind='equipment' and old.slot=g.slot and old.min_level>=g.min_level);
    qty:=needed-a.credits;
    if qty between 1 and 1000000 and qty<=spendable/rate then
     money_delta:=-qty*rate;credit_delta:=qty;chosen_decision:=jsonb_build_object('kind','exchange','credits',qty,'costCents',-money_delta,'rate',rate);exit;
    end if;
    continue;
   end if;
  end if;
  if found then
   if category='equipment' then credit_delta:=-candidate.price;else money_delta:=-candidate.price;end if;
   insert into endzone_private.endzone_ai_personal_assets(identity_id,asset_kind,asset_id,paid_money_cents,paid_credits) values(p_identity,category,candidate.id,-money_delta,-credit_delta);
   chosen_decision:=jsonb_build_object('kind',category,'id',candidate.id,'price',candidate.price);exit;
  end if;
 end loop;
 if money_delta<>0 or credit_delta<>0 then
  update endzone_private.endzone_ai_sponsor_profiles set wallet_cents=wallet_cents+money_delta,credits=credits+credit_delta where identity_id=p_identity;
  insert into endzone_private.endzone_economy_receipts(request_id,user_id,athlete_slot,ai_identity,kind,money_delta_cents,credits_delta,money_after_cents,credits_after,detail)
  values(req,a.coach_user,a.roster_slot,p_identity,case when chosen_decision->>'kind'='exchange' then 'exchange' when chosen_decision->>'kind'='equipment' then 'equipment' else 'lifestyle' end,money_delta,credit_delta,a.wallet_cents+money_delta,a.credits+credit_delta,chosen_decision);
 end if;
 update endzone_private.endzone_ai_spending_reviews set decision=chosen_decision where identity_id=p_identity and match_id=p_match;
end$$;
-- Replace prior counting trigger function; same trusted settlement event, same match count.
create or replace function endzone_private.endzone_ai_sponsor_count_match() returns trigger language plpgsql security definer set search_path='' as $$
declare identity uuid;
begin
 if new.player_kind='ai' and new.plays>0 then
  insert into endzone_private.endzone_ai_sponsor_profiles(coach_user,roster_slot,matches) values(new.user_id,new.slot,1)
  on conflict(coach_user,roster_slot) do update set matches=endzone_ai_sponsor_profiles.matches+1 returning identity_id into identity;
  perform endzone_private.endzone_review_ai_spending(identity,new.match_id);
 end if;
 return new;
end$$;
revoke all on function endzone_private.endzone_ai_personality(uuid),endzone_private.endzone_review_ai_spending(uuid,uuid),endzone_private.endzone_ai_sponsor_count_match() from public,anon,authenticated;
commit;
