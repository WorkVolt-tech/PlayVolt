-- Stage after real-estate-staging and vehicle-dealership-staging.
-- A selected asset must be owned by the same athlete; selection never spends money or credits.
begin;
create table endzone_private.endzone_athlete_lifestyle(
 user_id uuid not null,athlete_slot int not null,vehicle_id text,property_id text,
 revision bigint not null default 0 check(revision between 0 and 9007199254740991),
 primary key(user_id,athlete_slot),
 foreign key(user_id,athlete_slot) references public.endzone_athletes(user_id,slot) on delete cascade,
 foreign key(user_id,athlete_slot,vehicle_id) references endzone_private.endzone_athlete_vehicles(user_id,athlete_slot,vehicle_id),
 foreign key(user_id,athlete_slot,property_id) references endzone_private.endzone_athlete_properties(user_id,athlete_slot,property_id)
);
alter table endzone_private.endzone_athlete_lifestyle enable row level security;
revoke all on endzone_private.endzone_athlete_lifestyle from public,anon,authenticated;
create function endzone_private.endzone_personal_assets(p_slot int) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare u uuid:=endzone_private.recruitment_account();l endzone_private.endzone_athlete_lifestyle%rowtype;v jsonb;p jsonb;
begin
 if p_slot is null or p_slot not between 1 and 3 then raise exception 'INVALID_SLOT';end if;
 if not exists(select 1 from public.endzone_athletes where user_id=u and slot=p_slot) then raise exception 'ATHLETE_REQUIRED';end if;
 select * into l from endzone_private.endzone_athlete_lifestyle where user_id=u and athlete_slot=p_slot;
 select coalesce(jsonb_agg(jsonb_build_object('id',i.vehicle_id,'name',c.brand||' '||c.model,'nameFr',c.brand||' '||c.model,'paidCents',i.paid_cents,'purchasedAt',i.purchased_at,'comfort',c.comfort,'prestige',c.prestige) order by i.purchased_at,i.vehicle_id),'[]'::jsonb) into v
 from endzone_private.endzone_athlete_vehicles i join endzone_private.endzone_vehicle_catalog c using(vehicle_id) where i.user_id=u and i.athlete_slot=p_slot;
 select coalesce(jsonb_agg(jsonb_build_object('id',i.property_id,'name',c.name,'nameFr',c.name_fr,'paidCents',i.paid_cents,'purchasedAt',i.purchased_at,'comfort',c.comfort,'prestige',c.prestige,'stability',c.stability) order by i.purchased_at,i.property_id),'[]'::jsonb) into p
 from endzone_private.endzone_athlete_properties i join endzone_private.endzone_property_catalog c using(property_id) where i.user_id=u and i.athlete_slot=p_slot;
 return jsonb_build_object('vehicles',v,'properties',p,'primaryVehicle',l.vehicle_id,'primaryResidence',l.property_id,'revision',coalesce(l.revision,0));
end$$;
create function endzone_private.endzone_select_lifestyle(p_slot int,p_vehicle text,p_property text,p_revision bigint) returns jsonb
language plpgsql security definer set search_path='' as $$
declare u uuid:=endzone_private.recruitment_account();l endzone_private.endzone_athlete_lifestyle%rowtype;
begin
 if p_slot is null or p_slot not between 1 and 3 or p_revision is null or p_revision<0 then raise exception 'INVALID_LIFESTYLE_SELECTION';end if;
 perform 1 from public.endzone_athletes where user_id=u and slot=p_slot for update;
 if not found then raise exception 'ATHLETE_REQUIRED';end if;
 insert into endzone_private.endzone_athlete_lifestyle(user_id,athlete_slot) values(u,p_slot) on conflict do nothing;
 select * into l from endzone_private.endzone_athlete_lifestyle where user_id=u and athlete_slot=p_slot for update;
 -- A repeated successful selection is harmless; stale different selections are rejected.
 if l.vehicle_id is not distinct from p_vehicle and l.property_id is not distinct from p_property then return endzone_private.endzone_personal_assets(p_slot);end if;
 if l.revision<>p_revision then raise exception 'STALE_LIFESTYLE';end if;
 if p_vehicle is not null and not exists(select 1 from endzone_private.endzone_athlete_vehicles where user_id=u and athlete_slot=p_slot and vehicle_id=p_vehicle) then raise exception 'VEHICLE_NOT_OWNED';end if;
 if p_property is not null and not exists(select 1 from endzone_private.endzone_athlete_properties where user_id=u and athlete_slot=p_slot and property_id=p_property) then raise exception 'PROPERTY_NOT_OWNED';end if;
 update endzone_private.endzone_athlete_lifestyle set vehicle_id=p_vehicle,property_id=p_property,revision=revision+1 where user_id=u and athlete_slot=p_slot;
 return endzone_private.endzone_personal_assets(p_slot);
end$$;
revoke all on function endzone_private.endzone_personal_assets(int),endzone_private.endzone_select_lifestyle(int,text,text,bigint) from public,anon,authenticated;
grant execute on function endzone_private.endzone_personal_assets(int),endzone_private.endzone_select_lifestyle(int,text,text,bigint) to authenticated;
create function public.endzone_personal_assets(p_slot int) returns jsonb language sql stable security invoker set search_path='' as $$select endzone_private.endzone_personal_assets(p_slot)$$;
create function public.endzone_select_lifestyle(p_slot int,p_vehicle text,p_property text,p_revision bigint) returns jsonb language sql security invoker set search_path='' as $$select endzone_private.endzone_select_lifestyle(p_slot,p_vehicle,p_property,p_revision)$$;
revoke all on function public.endzone_personal_assets(int),public.endzone_select_lifestyle(int,text,text,bigint) from public,anon,authenticated;
grant execute on function public.endzone_personal_assets(int),public.endzone_select_lifestyle(int,text,text,bigint) to authenticated;
commit;
