-- Stage after vehicle-dealership-staging; human athlete real estate.
begin;
create table endzone_private.endzone_property_catalog(
 property_id text primary key, name text not null,name_fr text not null,
 tier text not null check(tier in ('budget','standard','premium','luxury')),
 body text not null check(body in ('apartment','condo','house','penthouse','mansion')),
 price_cents bigint not null check(price_cents between 1 and 9007199254740991),
 comfort int not null check(comfort between 0 and 10),prestige int not null check(prestige between 0 and 10),
 stability int not null check(stability between 0 and 10)
);
insert into endzone_private.endzone_property_catalog values
('cedar-studio','Cedar Studio','Studio Cedar','budget','apartment',4500000,2,1,2),
('cedar-flat','Cedar Apartment','Appartement Cedar','standard','apartment',9500000,4,2,4),
('harbor-condo','Harbor Condo','Condo Harbor','standard','condo',18000000,5,4,5),
('maple-house','Maple Family House','Maison familiale Maple','premium','house',32000000,8,4,8),
('skyline-penthouse','Skyline Penthouse','Penthouse Skyline','luxury','penthouse',85000000,8,9,6),
('crest-estate','Crest Mansion','Manoir Crest','luxury','mansion',240000000,10,10,9);
create table endzone_private.endzone_athlete_properties(
 user_id uuid not null,athlete_slot int not null,property_id text not null references endzone_private.endzone_property_catalog(property_id),
 paid_cents bigint not null check(paid_cents>0),purchased_at timestamptz not null default clock_timestamp(),
 primary key(user_id,athlete_slot,property_id),
 foreign key(user_id,athlete_slot) references public.endzone_athletes(user_id,slot) on delete cascade
);
alter table endzone_private.endzone_property_catalog enable row level security;
alter table endzone_private.endzone_athlete_properties enable row level security;
revoke all on endzone_private.endzone_property_catalog,endzone_private.endzone_athlete_properties from public,anon,authenticated;
create function endzone_private.endzone_property_snapshot(p_slot int) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare u uuid:=endzone_private.recruitment_account();a public.endzone_athletes%rowtype;
begin
 if p_slot is null or p_slot not between 1 and 3 then raise exception 'INVALID_SLOT';end if;
 select * into a from public.endzone_athletes where user_id=u and slot=p_slot;
 if not found then raise exception 'ATHLETE_REQUIRED';end if;
 return jsonb_build_object('moneyCents',a.wallet_cents,
 'catalog',(select coalesce(jsonb_agg(jsonb_build_object('id',v.property_id,'name',v.name,'nameFr',v.name_fr,'tier',v.tier,'body',v.body,'priceCents',v.price_cents,'comfort',v.comfort,'prestige',v.prestige,'stability',v.stability) order by v.price_cents,v.property_id),'[]'::jsonb) from endzone_private.endzone_property_catalog v),
 'owned',(select coalesce(jsonb_agg(jsonb_build_object('id',v.property_id,'paidCents',v.paid_cents,'purchasedAt',v.purchased_at) order by v.purchased_at desc),'[]'::jsonb) from endzone_private.endzone_athlete_properties v where v.user_id=u and v.athlete_slot=p_slot));
end$$;
create function endzone_private.endzone_buy_property(p_slot int,p_request uuid,p_property text,p_expected_price bigint) returns jsonb
language plpgsql security definer set search_path='' as $$
declare u uuid:=endzone_private.recruitment_account();a public.endzone_athletes%rowtype;v endzone_private.endzone_property_catalog%rowtype;prior endzone_private.endzone_economy_receipts%rowtype;balance bigint;
begin
 if p_slot is null or p_slot not between 1 and 3 or p_request is null or p_property is null or p_expected_price is null or p_expected_price<=0 then raise exception 'INVALID_PROPERTY_PURCHASE';end if;
 select * into a from public.endzone_athletes where user_id=u and slot=p_slot for update;
 if not found then raise exception 'ATHLETE_REQUIRED';end if;
 select * into prior from endzone_private.endzone_economy_receipts where request_id=p_request;
 if found then
  if prior.user_id<>u or prior.athlete_slot<>p_slot or prior.ai_identity is not null or prior.kind<>'lifestyle' or prior.detail<>jsonb_build_object('type','property','id',p_property,'priceCents',p_expected_price) then raise exception 'REQUEST_CONFLICT';end if;
  return endzone_private.endzone_property_snapshot(p_slot);
 end if;
 select * into v from endzone_private.endzone_property_catalog where property_id=p_property for share;
 if not found or v.price_cents<>p_expected_price then raise exception 'PROPERTY_PRICE_CHANGED';end if;
 if exists(select 1 from endzone_private.endzone_athlete_properties where user_id=u and athlete_slot=p_slot and property_id=p_property) then raise exception 'ALREADY_OWNED';end if;
 if a.wallet_cents<v.price_cents then raise exception 'INSUFFICIENT_MONEY';end if;
 select credits into balance from endzone_private.endzone_athlete_credit_wallets where user_id=u and athlete_slot=p_slot;
 update public.endzone_athletes set wallet_cents=wallet_cents-v.price_cents where user_id=u and slot=p_slot;
 insert into endzone_private.endzone_athlete_properties(user_id,athlete_slot,property_id,paid_cents) values(u,p_slot,p_property,v.price_cents);
 insert into endzone_private.endzone_economy_receipts(request_id,user_id,athlete_slot,kind,money_delta_cents,credits_delta,money_after_cents,credits_after,detail)
 values(p_request,u,p_slot,'lifestyle',-v.price_cents,0,a.wallet_cents-v.price_cents,coalesce(balance,0),jsonb_build_object('type','property','id',p_property,'priceCents',p_expected_price));
 return endzone_private.endzone_property_snapshot(p_slot);
end$$;
revoke all on function endzone_private.endzone_property_snapshot(int),endzone_private.endzone_buy_property(int,uuid,text,bigint) from public,anon,authenticated;
grant execute on function endzone_private.endzone_property_snapshot(int),endzone_private.endzone_buy_property(int,uuid,text,bigint) to authenticated;
create function public.endzone_property_snapshot(p_slot int) returns jsonb language sql stable security invoker set search_path='' as $$select endzone_private.endzone_property_snapshot(p_slot)$$;
create function public.endzone_buy_property(p_slot int,p_request uuid,p_property text,p_expected_price bigint) returns jsonb language sql security invoker set search_path='' as $$select endzone_private.endzone_buy_property(p_slot,p_request,p_property,p_expected_price)$$;
revoke all on function public.endzone_property_snapshot(int),public.endzone_buy_property(int,uuid,text,bigint) from public,anon,authenticated;
grant execute on function public.endzone_property_snapshot(int),public.endzone_buy_property(int,uuid,text,bigint) to authenticated;
commit;
