-- Stage after lifestyle-personality and real estate. Separate from equipment contracts.
begin;
-- Gifts have zero purchase cost; historical purchases remain unchanged.
alter table endzone_private.endzone_athlete_vehicles drop constraint endzone_athlete_vehicles_paid_cents_check, add constraint endzone_athlete_vehicles_paid_cents_check check(paid_cents>=0);
alter table endzone_private.endzone_athlete_properties drop constraint endzone_athlete_properties_paid_cents_check, add constraint endzone_athlete_properties_paid_cents_check check(paid_cents>=0);
create table endzone_private.endzone_lifestyle_sponsor_programs(
 brand text primary key,name text not null,kind text not null check(kind in ('vehicle','property')),gift_id text not null,
 min_level int not null check(min_level between 1 and 100),min_matches int not null check(min_matches>=0),
 days int not null check(days between 1 and 365),cash_cents bigint not null check(cash_cents>0),remaining_cents bigint not null check(remaining_cents>=0)
);
insert into endzone_private.endzone_lifestyle_sponsor_programs values
('motori','Motori','vehicle','motori-city',5,3,30,100000,100000000),
('ridgeway','Ridgeway','vehicle','ridgeway-trail',15,8,60,500000,300000000),
('cedar-living','Cedar Living','property','cedar-studio',20,12,60,750000,400000000),
('veloce','Veloce','vehicle','veloce-r6',35,20,90,1500000,800000000),
('skyline-properties','Skyline Properties','property','skyline-penthouse',60,40,90,4000000,3000000000),
('sterling','Sterling','vehicle','sterling-sovereign',60,40,90,3500000,2000000000);
create table endzone_private.endzone_lifestyle_sponsor_contracts(
 contract_id uuid primary key default gen_random_uuid(),request_id uuid not null unique,user_id uuid not null,athlete_slot int not null,
 brand text not null references endzone_private.endzone_lifestyle_sponsor_programs(brand),cash_cents bigint not null check(cash_cents>0),
 gift_kind text check(gift_kind in ('vehicle','property')),gift_id text,gift_value_cents bigint not null check(gift_value_cents>=0),
 balance_after_cents bigint not null check(balance_after_cents>=0),starts_at timestamptz not null,ends_at timestamptz not null check(ends_at>starts_at),
 foreign key(user_id,athlete_slot) references public.endzone_athletes(user_id,slot) on delete cascade,
 check((gift_id is null and gift_kind is null and gift_value_cents=0) or (gift_id is not null and gift_kind is not null and gift_value_cents>0))
);
create index endzone_lifestyle_sponsor_subject on endzone_private.endzone_lifestyle_sponsor_contracts(user_id,athlete_slot,ends_at);
alter table endzone_private.endzone_lifestyle_sponsor_programs enable row level security;
alter table endzone_private.endzone_lifestyle_sponsor_contracts enable row level security;
revoke all on endzone_private.endzone_lifestyle_sponsor_programs,endzone_private.endzone_lifestyle_sponsor_contracts from public,anon,authenticated;
create function endzone_private.endzone_lifestyle_sponsor_snapshot(p_slot int) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare u uuid:=endzone_private.recruitment_account();a public.endzone_athletes%rowtype;m int;active boolean;offers jsonb;terms jsonb;
begin
 if p_slot is null or p_slot not between 1 and 3 then raise exception 'INVALID_SLOT';end if;
 select * into a from public.endzone_athletes where user_id=u and slot=p_slot;
 if not found then raise exception 'ATHLETE_REQUIRED';end if;
 select coalesce((select (progress->>'matches')::int from endzone_private.endzone_athlete_behavior where user_id=u and slot=p_slot),0) into m;
 select exists(select 1 from endzone_private.endzone_lifestyle_sponsor_contracts where user_id=u and athlete_slot=p_slot and ends_at>now()) into active;
 select coalesce(jsonb_agg(jsonb_build_object('brand',s.brand,'name',s.name,'kind',s.kind,'days',s.days,'cashCents',s.cash_cents,'minLevel',s.min_level,'minMatches',s.min_matches,
 'giftId',g.id,'giftValueCents',coalesce(g.price,0),'eligible',not active and a.level>=s.min_level and m>=s.min_matches and s.remaining_cents>=s.cash_cents) order by s.min_level,s.brand),'[]'::jsonb) into offers
 from endzone_private.endzone_lifestyle_sponsor_programs s
 left join lateral(
  select v.vehicle_id as id,v.price_cents as price from endzone_private.endzone_vehicle_catalog v where s.kind='vehicle' and v.vehicle_id=s.gift_id and v.price_cents<=s.remaining_cents-s.cash_cents and not exists(select 1 from endzone_private.endzone_athlete_vehicles o where o.user_id=u and o.athlete_slot=p_slot and o.vehicle_id=v.vehicle_id)
  union all
  select p.property_id,p.price_cents from endzone_private.endzone_property_catalog p where s.kind='property' and p.property_id=s.gift_id and p.price_cents<=s.remaining_cents-s.cash_cents and not exists(select 1 from endzone_private.endzone_athlete_properties o where o.user_id=u and o.athlete_slot=p_slot and o.property_id=p.property_id)
 ) g on true;
 select coalesce(jsonb_agg(jsonb_build_object('contractId',c.contract_id,'brand',c.brand,'name',s.name,'kind',s.kind,'cashCents',c.cash_cents,'giftId',c.gift_id,'startsAt',c.starts_at,'endsAt',c.ends_at,'active',c.ends_at>now()) order by c.starts_at desc),'[]'::jsonb) into terms from endzone_private.endzone_lifestyle_sponsor_contracts c join endzone_private.endzone_lifestyle_sponsor_programs s using(brand) where c.user_id=u and c.athlete_slot=p_slot;
 return jsonb_build_object('level',a.level,'matches',m,'offers',offers,'contracts',terms);
end$$;
create function endzone_private.endzone_accept_lifestyle_sponsor(p_slot int,p_request uuid,p_brand text,p_cash bigint,p_gift text,p_gift_value bigint) returns jsonb
language plpgsql security definer set search_path='' as $$
declare u uuid:=endzone_private.recruitment_account();a public.endzone_athletes%rowtype;s endzone_private.endzone_lifestyle_sponsor_programs%rowtype;prior endzone_private.endzone_lifestyle_sponsor_contracts%rowtype;o jsonb;gift text;value bigint;started timestamptz;
begin
 if p_slot is null or p_slot not between 1 and 3 or p_request is null or p_brand is null or p_cash is null or p_gift_value is null then raise exception 'INVALID_LIFESTYLE_SPONSOR';end if;
 select * into a from public.endzone_athletes where user_id=u and slot=p_slot for update;
 if not found then raise exception 'ATHLETE_REQUIRED';end if;
 select * into prior from endzone_private.endzone_lifestyle_sponsor_contracts where request_id=p_request;
 if found then
  if prior.user_id<>u or prior.athlete_slot<>p_slot or prior.brand<>p_brand or prior.cash_cents<>p_cash or prior.gift_id is distinct from p_gift or prior.gift_value_cents<>p_gift_value then raise exception 'REQUEST_CONFLICT';end if;
  return endzone_private.endzone_lifestyle_sponsor_snapshot(p_slot);
 end if;
 select * into s from endzone_private.endzone_lifestyle_sponsor_programs where brand=p_brand for update;
 if not found then raise exception 'UNKNOWN_SPONSOR';end if;
 select x into o from jsonb_array_elements(endzone_private.endzone_lifestyle_sponsor_snapshot(p_slot)->'offers') x where x->>'brand'=p_brand;
 if not coalesce((o->>'eligible')::boolean,false) then raise exception 'SPONSOR_INELIGIBLE';end if;
 gift:=o->>'giftId';value:=(o->>'giftValueCents')::bigint;
 if p_cash<>s.cash_cents or p_gift is distinct from gift or p_gift_value<>value then raise exception 'SPONSOR_OFFER_CHANGED';end if;
 if a.wallet_cents>9007199254740991-p_cash then raise exception 'WALLET_LIMIT';end if;
 update endzone_private.endzone_lifestyle_sponsor_programs set remaining_cents=remaining_cents-p_cash-value where brand=p_brand and remaining_cents>=p_cash+value;
 if not found then raise exception 'SPONSOR_BUDGET';end if;
 if gift is not null and s.kind='vehicle' then insert into endzone_private.endzone_athlete_vehicles(user_id,athlete_slot,vehicle_id,paid_cents) values(u,p_slot,gift,0);
 elsif gift is not null then insert into endzone_private.endzone_athlete_properties(user_id,athlete_slot,property_id,paid_cents) values(u,p_slot,gift,0);end if;
 update public.endzone_athletes set wallet_cents=wallet_cents+p_cash where user_id=u and slot=p_slot;
 started:=clock_timestamp();
 insert into endzone_private.endzone_lifestyle_sponsor_contracts(request_id,user_id,athlete_slot,brand,cash_cents,gift_kind,gift_id,gift_value_cents,balance_after_cents,starts_at,ends_at)
 values(p_request,u,p_slot,p_brand,p_cash,case when gift is null then null else s.kind end,gift,value,a.wallet_cents+p_cash,started,started+s.days*interval '1 day');
 return endzone_private.endzone_lifestyle_sponsor_snapshot(p_slot);
end$$;
revoke all on function endzone_private.endzone_lifestyle_sponsor_snapshot(int),endzone_private.endzone_accept_lifestyle_sponsor(int,uuid,text,bigint,text,bigint) from public,anon,authenticated;
grant execute on function endzone_private.endzone_lifestyle_sponsor_snapshot(int),endzone_private.endzone_accept_lifestyle_sponsor(int,uuid,text,bigint,text,bigint) to authenticated;
create function public.endzone_lifestyle_sponsor_snapshot(p_slot int) returns jsonb language sql stable security invoker set search_path='' as $$select endzone_private.endzone_lifestyle_sponsor_snapshot(p_slot)$$;
create function public.endzone_accept_lifestyle_sponsor(p_slot int,p_request uuid,p_brand text,p_cash bigint,p_gift text,p_gift_value bigint) returns jsonb language sql security invoker set search_path='' as $$select endzone_private.endzone_accept_lifestyle_sponsor(p_slot,p_request,p_brand,p_cash,p_gift,p_gift_value)$$;
revoke all on function public.endzone_lifestyle_sponsor_snapshot(int),public.endzone_accept_lifestyle_sponsor(int,uuid,text,bigint,text,bigint) from public,anon,authenticated;
grant execute on function public.endzone_lifestyle_sponsor_snapshot(int),public.endzone_accept_lifestyle_sponsor(int,uuid,text,bigint,text,bigint) to authenticated;
commit;
