-- Stage after lifestyle-sponsorship-staging and ai-personal-spending-staging.
begin;
-- Existing purchased assets retain their cost; a sponsor gift must have zero cost.
alter table endzone_private.endzone_ai_personal_assets
 drop constraint endzone_ai_personal_assets_check,
 add column source text not null default 'purchase' check(source in ('purchase','lifestyle_sponsor')),
 add constraint endzone_ai_asset_payment_check check(
 (source='purchase' and ((asset_kind='equipment' and paid_money_cents=0 and paid_credits>0) or (asset_kind in ('vehicle','property') and paid_money_cents>0 and paid_credits=0)))
 or (source='lifestyle_sponsor' and asset_kind in ('vehicle','property') and paid_money_cents=0 and paid_credits=0));
create table endzone_private.endzone_ai_lifestyle_contracts(
 contract_id uuid primary key default gen_random_uuid(),request_id uuid not null unique,
 identity_id uuid not null,coach_user uuid not null references public.endzone_franchises(user_id) on delete cascade,roster_slot int not null check(roster_slot between 1 and 53),
 brand text not null references endzone_private.endzone_lifestyle_sponsor_programs(brand),cash_cents bigint not null check(cash_cents>0),
 gift_kind text check(gift_kind in ('vehicle','property')),gift_id text,gift_value_cents bigint not null check(gift_value_cents>=0),
 balance_after_cents bigint not null check(balance_after_cents>=0),starts_at timestamptz not null,ends_at timestamptz not null check(ends_at>starts_at),
 check((gift_id is null and gift_kind is null and gift_value_cents=0) or (gift_id is not null and gift_kind is not null and gift_value_cents>0))
);
create index endzone_ai_lifestyle_terms on endzone_private.endzone_ai_lifestyle_contracts(identity_id,ends_at);
alter table endzone_private.endzone_ai_lifestyle_contracts enable row level security;
revoke all on endzone_private.endzone_ai_lifestyle_contracts from public,anon,authenticated;
create function endzone_private.endzone_ai_lifestyle_sponsor_snapshot(p_slot int) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare u uuid:=endzone_private.recruitment_account();r public.endzone_roster_players%rowtype;a endzone_private.endzone_ai_sponsor_profiles%rowtype;lv int;active boolean;offers jsonb;terms jsonb;
begin
 if p_slot is null or p_slot not between 1 and 53 then raise exception 'INVALID_SLOT';end if;
 select * into r from public.endzone_roster_players where user_id=u and slot=p_slot;
 if not found or exists(select 1 from endzone_private.endzone_contracts where coach_user=u and roster_slot=p_slot and closed_at is null) then raise exception 'AI_REQUIRED';end if;
 select * into a from endzone_private.endzone_ai_sponsor_profiles where coach_user=u and roster_slot=p_slot;
 lv:=case when r.rating<55 then 1 when r.rating<65 then 5 when r.rating<78 then 15 when r.rating<90 then 35 else 60 end;
 select exists(select 1 from endzone_private.endzone_ai_lifestyle_contracts where identity_id=a.identity_id and ends_at>now()) into active;
 select coalesce(jsonb_agg(jsonb_build_object('brand',s.brand,'name',s.name,'kind',s.kind,'days',s.days,'cashCents',s.cash_cents,'minLevel',s.min_level,'minMatches',s.min_matches,
 'giftId',g.id,'giftValueCents',coalesce(g.price,0),'eligible',a.identity_id is not null and not active and lv>=s.min_level and coalesce(a.matches,0)>=s.min_matches and s.remaining_cents>=s.cash_cents) order by s.min_level,s.brand),'[]'::jsonb) into offers
 from endzone_private.endzone_lifestyle_sponsor_programs s
 left join lateral(
 select v.vehicle_id as id,v.price_cents as price from endzone_private.endzone_vehicle_catalog v where s.kind='vehicle' and v.vehicle_id=s.gift_id and v.price_cents<=s.remaining_cents-s.cash_cents and not exists(select 1 from endzone_private.endzone_ai_personal_assets o where o.identity_id=a.identity_id and o.asset_kind='vehicle' and o.asset_id=v.vehicle_id)
 union all
 select p.property_id,p.price_cents from endzone_private.endzone_property_catalog p where s.kind='property' and p.property_id=s.gift_id and p.price_cents<=s.remaining_cents-s.cash_cents and not exists(select 1 from endzone_private.endzone_ai_personal_assets o where o.identity_id=a.identity_id and o.asset_kind='property' and o.asset_id=p.property_id)
 ) g on true;
 select coalesce(jsonb_agg(jsonb_build_object('contractId',c.contract_id,'brand',c.brand,'name',s.name,'kind',s.kind,'cashCents',c.cash_cents,'giftId',c.gift_id,'startsAt',c.starts_at,'endsAt',c.ends_at,'active',c.ends_at>now()) order by c.starts_at desc),'[]'::jsonb) into terms from endzone_private.endzone_ai_lifestyle_contracts c join endzone_private.endzone_lifestyle_sponsor_programs s using(brand) where c.identity_id=a.identity_id;
 return jsonb_build_object('identityId',a.identity_id,'level',lv,'matches',coalesce(a.matches,0),'offers',offers,'contracts',terms);
end$$;
create function endzone_private.endzone_accept_ai_lifestyle_sponsor(p_slot int,p_identity uuid,p_request uuid,p_brand text,p_cash bigint,p_gift text,p_gift_value bigint) returns jsonb
language plpgsql security definer set search_path='' as $$
declare u uuid:=endzone_private.recruitment_account();a endzone_private.endzone_ai_sponsor_profiles%rowtype;s endzone_private.endzone_lifestyle_sponsor_programs%rowtype;prior endzone_private.endzone_ai_lifestyle_contracts%rowtype;o jsonb;gift text;value bigint;started timestamptz;
begin
 if p_slot is null or p_slot not between 1 and 53 or p_identity is null or p_request is null or p_brand is null or p_cash is null or p_gift_value is null then raise exception 'INVALID_AI_LIFESTYLE_SPONSOR';end if;
 perform 1 from public.endzone_franchises where user_id=u for update;
 if not found then raise exception 'TEAM_REQUIRED';end if;
 if exists(select 1 from endzone_private.endzone_match_roster_locks where franchise_user=u) then raise exception 'ROSTER_LOCKED';end if;
 perform endzone_private.endzone_ai_lifestyle_sponsor_snapshot(p_slot);
 select * into a from endzone_private.endzone_ai_sponsor_profiles where coach_user=u and roster_slot=p_slot for update;
 if not found or a.identity_id<>p_identity then raise exception 'STALE_AI_IDENTITY';end if;
 select * into prior from endzone_private.endzone_ai_lifestyle_contracts where request_id=p_request;
 if found then
 if prior.identity_id<>a.identity_id or prior.coach_user<>u or prior.roster_slot<>p_slot or prior.brand<>p_brand or prior.cash_cents<>p_cash or prior.gift_id is distinct from p_gift or prior.gift_value_cents<>p_gift_value then raise exception 'REQUEST_CONFLICT';end if;
 return endzone_private.endzone_ai_lifestyle_sponsor_snapshot(p_slot);end if;
 select * into s from endzone_private.endzone_lifestyle_sponsor_programs where brand=p_brand for update;
 if not found then raise exception 'UNKNOWN_SPONSOR';end if;
 select x into o from jsonb_array_elements(endzone_private.endzone_ai_lifestyle_sponsor_snapshot(p_slot)->'offers') x where x->>'brand'=p_brand;
 if not coalesce((o->>'eligible')::boolean,false) then raise exception 'SPONSOR_INELIGIBLE';end if;
 gift:=o->>'giftId';value:=(o->>'giftValueCents')::bigint;
 if p_cash<>s.cash_cents or p_gift is distinct from gift or p_gift_value<>value then raise exception 'SPONSOR_OFFER_CHANGED';end if;
 if a.wallet_cents>9007199254740991-p_cash then raise exception 'WALLET_LIMIT';end if;
 update endzone_private.endzone_lifestyle_sponsor_programs set remaining_cents=remaining_cents-p_cash-value where brand=p_brand and remaining_cents>=p_cash+value;
 if not found then raise exception 'SPONSOR_BUDGET';end if;
 if gift is not null then insert into endzone_private.endzone_ai_personal_assets(identity_id,asset_kind,asset_id,source) values(a.identity_id,s.kind,gift,'lifestyle_sponsor');end if;
 update endzone_private.endzone_ai_sponsor_profiles set wallet_cents=wallet_cents+p_cash where identity_id=a.identity_id;
 started:=clock_timestamp();
 insert into endzone_private.endzone_ai_lifestyle_contracts(request_id,identity_id,coach_user,roster_slot,brand,cash_cents,gift_kind,gift_id,gift_value_cents,balance_after_cents,starts_at,ends_at)
 values(p_request,a.identity_id,u,p_slot,p_brand,p_cash,case when gift is null then null else s.kind end,gift,value,a.wallet_cents+p_cash,started,started+s.days*interval '1 day');
 return endzone_private.endzone_ai_lifestyle_sponsor_snapshot(p_slot);
end$$;
revoke all on function endzone_private.endzone_ai_lifestyle_sponsor_snapshot(int),endzone_private.endzone_accept_ai_lifestyle_sponsor(int,uuid,uuid,text,bigint,text,bigint) from public,anon,authenticated;
grant execute on function endzone_private.endzone_ai_lifestyle_sponsor_snapshot(int),endzone_private.endzone_accept_ai_lifestyle_sponsor(int,uuid,uuid,text,bigint,text,bigint) to authenticated;
create function public.endzone_ai_lifestyle_sponsor_snapshot(p_slot int) returns jsonb language sql stable security invoker set search_path='' as $$select endzone_private.endzone_ai_lifestyle_sponsor_snapshot(p_slot)$$;
create function public.endzone_accept_ai_lifestyle_sponsor(p_slot int,p_identity uuid,p_request uuid,p_brand text,p_cash bigint,p_gift text,p_gift_value bigint) returns jsonb language sql security invoker set search_path='' as $$select endzone_private.endzone_accept_ai_lifestyle_sponsor(p_slot,p_identity,p_request,p_brand,p_cash,p_gift,p_gift_value)$$;
revoke all on function public.endzone_ai_lifestyle_sponsor_snapshot(int),public.endzone_accept_ai_lifestyle_sponsor(int,uuid,uuid,text,bigint,text,bigint) from public,anon,authenticated;
grant execute on function public.endzone_ai_lifestyle_sponsor_snapshot(int),public.endzone_accept_ai_lifestyle_sponsor(int,uuid,uuid,text,bigint,text,bigint) to authenticated;
commit;
