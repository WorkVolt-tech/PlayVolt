-- Stage after athlete-economy-staging and credit checkout. Human athlete lifestyle only.
begin;
create table endzone_private.endzone_vehicle_catalog(
 vehicle_id text primary key, brand text not null, model text not null,
 tier text not null check(tier in ('budget','standard','premium','luxury')),
 body text not null check(body in ('compact','sedan','suv','sports','supercar','luxury')),
 price_cents bigint not null check(price_cents between 1 and 9007199254740991),
 comfort int not null check(comfort between 0 and 10),prestige int not null check(prestige between 0 and 10)
);
insert into endzone_private.endzone_vehicle_catalog values
('motori-city','Motori','City','budget','compact',800000,2,1),
('motori-touring','Motori','Touring','standard','sedan',2200000,3,2),
('ridgeway-trail','Ridgeway','Trail','standard','suv',3800000,4,2),
('veloce-r6','Veloce','R6','premium','sports',7500000,3,5),
('sterling-executive','Sterling','Executive','luxury','sedan',12000000,5,5),
('veloce-phantom','Veloce','Phantom','luxury','supercar',28000000,3,8),
('sterling-sovereign','Sterling','Sovereign','luxury','luxury',45000000,6,9);
create table endzone_private.endzone_athlete_vehicles(
 user_id uuid not null,athlete_slot int not null,vehicle_id text not null references endzone_private.endzone_vehicle_catalog(vehicle_id),
 paid_cents bigint not null check(paid_cents>0),purchased_at timestamptz not null default clock_timestamp(),
 primary key(user_id,athlete_slot,vehicle_id),
 foreign key(user_id,athlete_slot) references public.endzone_athletes(user_id,slot) on delete cascade
);
alter table endzone_private.endzone_vehicle_catalog enable row level security;
alter table endzone_private.endzone_athlete_vehicles enable row level security;
revoke all on endzone_private.endzone_vehicle_catalog,endzone_private.endzone_athlete_vehicles from public,anon,authenticated;
create function endzone_private.endzone_vehicle_snapshot(p_slot int) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare u uuid:=endzone_private.recruitment_account();a public.endzone_athletes%rowtype;
begin
 if p_slot is null or p_slot not between 1 and 3 then raise exception 'INVALID_SLOT';end if;
 select * into a from public.endzone_athletes where user_id=u and slot=p_slot;
 if not found then raise exception 'ATHLETE_REQUIRED';end if;
 return jsonb_build_object('moneyCents',a.wallet_cents,
 'catalog',(select coalesce(jsonb_agg(jsonb_build_object('id',v.vehicle_id,'brand',v.brand,'model',v.model,'tier',v.tier,'body',v.body,'priceCents',v.price_cents,'comfort',v.comfort,'prestige',v.prestige) order by v.price_cents,v.vehicle_id),'[]'::jsonb) from endzone_private.endzone_vehicle_catalog v),
 'owned',(select coalesce(jsonb_agg(jsonb_build_object('id',v.vehicle_id,'paidCents',v.paid_cents,'purchasedAt',v.purchased_at) order by v.purchased_at desc),'[]'::jsonb) from endzone_private.endzone_athlete_vehicles v where v.user_id=u and v.athlete_slot=p_slot));
end$$;
create function endzone_private.endzone_buy_vehicle(p_slot int,p_request uuid,p_vehicle text,p_expected_price bigint) returns jsonb
language plpgsql security definer set search_path='' as $$
declare u uuid:=endzone_private.recruitment_account();a public.endzone_athletes%rowtype;v endzone_private.endzone_vehicle_catalog%rowtype;prior endzone_private.endzone_economy_receipts%rowtype;balance bigint;
begin
 if p_slot is null or p_slot not between 1 and 3 or p_request is null or p_vehicle is null or p_expected_price is null or p_expected_price<=0 then raise exception 'INVALID_VEHICLE_PURCHASE';end if;
 select * into a from public.endzone_athletes where user_id=u and slot=p_slot for update;
 if not found then raise exception 'ATHLETE_REQUIRED';end if;
 select * into prior from endzone_private.endzone_economy_receipts where request_id=p_request;
 if found then
  if prior.user_id<>u or prior.athlete_slot<>p_slot or prior.ai_identity is not null or prior.kind<>'lifestyle' or prior.detail<>jsonb_build_object('type','vehicle','id',p_vehicle,'priceCents',p_expected_price) then raise exception 'REQUEST_CONFLICT';end if;
  return endzone_private.endzone_vehicle_snapshot(p_slot);
 end if;
 select * into v from endzone_private.endzone_vehicle_catalog where vehicle_id=p_vehicle for share;
 if not found or v.price_cents<>p_expected_price then raise exception 'VEHICLE_PRICE_CHANGED';end if;
 if exists(select 1 from endzone_private.endzone_athlete_vehicles where user_id=u and athlete_slot=p_slot and vehicle_id=p_vehicle) then raise exception 'ALREADY_OWNED';end if;
 if a.wallet_cents<v.price_cents then raise exception 'INSUFFICIENT_MONEY';end if;
 select credits into balance from endzone_private.endzone_athlete_credit_wallets where user_id=u and athlete_slot=p_slot;
 update public.endzone_athletes set wallet_cents=wallet_cents-v.price_cents where user_id=u and slot=p_slot;
 insert into endzone_private.endzone_athlete_vehicles(user_id,athlete_slot,vehicle_id,paid_cents) values(u,p_slot,p_vehicle,v.price_cents);
 insert into endzone_private.endzone_economy_receipts(request_id,user_id,athlete_slot,kind,money_delta_cents,credits_delta,money_after_cents,credits_after,detail)
 values(p_request,u,p_slot,'lifestyle',-v.price_cents,0,a.wallet_cents-v.price_cents,coalesce(balance,0),jsonb_build_object('type','vehicle','id',p_vehicle,'priceCents',p_expected_price));
 return endzone_private.endzone_vehicle_snapshot(p_slot);
end$$;
revoke all on function endzone_private.endzone_vehicle_snapshot(int),endzone_private.endzone_buy_vehicle(int,uuid,text,bigint) from public,anon,authenticated;
grant execute on function endzone_private.endzone_vehicle_snapshot(int),endzone_private.endzone_buy_vehicle(int,uuid,text,bigint) to authenticated;
create function public.endzone_vehicle_snapshot(p_slot int) returns jsonb language sql stable security invoker set search_path='' as $$select endzone_private.endzone_vehicle_snapshot(p_slot)$$;
create function public.endzone_buy_vehicle(p_slot int,p_request uuid,p_vehicle text,p_expected_price bigint) returns jsonb language sql security invoker set search_path='' as $$select endzone_private.endzone_buy_vehicle(p_slot,p_request,p_vehicle,p_expected_price)$$;
revoke all on function public.endzone_vehicle_snapshot(int),public.endzone_buy_vehicle(int,uuid,text,bigint) from public,anon,authenticated;
grant execute on function public.endzone_vehicle_snapshot(int),public.endzone_buy_vehicle(int,uuid,text,bigint) to authenticated;
commit;
