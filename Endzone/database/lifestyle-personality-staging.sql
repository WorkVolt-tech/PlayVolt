-- Stage after personal-assets-staging. Lifestyle preference is independent of athletic trait.
begin;
alter table endzone_private.endzone_athlete_lifestyle add column personality text not null default 'humble' check(personality in ('ambitious','humble','flashy','family-oriented','workaholic','materialistic'));
create or replace function endzone_private.endzone_personal_assets(p_slot int) returns jsonb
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
 return jsonb_build_object('vehicles',v,'properties',p,'primaryVehicle',l.vehicle_id,'primaryResidence',l.property_id,'revision',coalesce(l.revision,0),'personality',coalesce(l.personality,'humble'));
end$$;

create function endzone_private.endzone_choose_personality(p_slot int,p_personality text,p_revision bigint) returns jsonb
language plpgsql security definer set search_path='' as $$
declare u uuid:=endzone_private.recruitment_account();l endzone_private.endzone_athlete_lifestyle%rowtype;
begin
 if p_slot is null or p_slot not between 1 and 3 or p_personality is null or p_personality not in ('ambitious','humble','flashy','family-oriented','workaholic','materialistic') or p_revision is null or p_revision<0 then raise exception 'INVALID_PERSONALITY';end if;
 perform 1 from public.endzone_athletes where user_id=u and slot=p_slot for update;
 if not found then raise exception 'ATHLETE_REQUIRED';end if;
 insert into endzone_private.endzone_athlete_lifestyle(user_id,athlete_slot) values(u,p_slot) on conflict do nothing;
 select * into l from endzone_private.endzone_athlete_lifestyle where user_id=u and athlete_slot=p_slot for update;
 if l.personality=p_personality then return endzone_private.endzone_personal_assets(p_slot);end if;
 if l.revision<>p_revision then raise exception 'STALE_LIFESTYLE';end if;
 update endzone_private.endzone_athlete_lifestyle set personality=p_personality,revision=revision+1 where user_id=u and athlete_slot=p_slot;
 return endzone_private.endzone_personal_assets(p_slot);
end$$;
revoke all on function endzone_private.endzone_choose_personality(int,text,bigint) from public,anon,authenticated;
grant execute on function endzone_private.endzone_choose_personality(int,text,bigint) to authenticated;
create function public.endzone_choose_personality(p_slot int,p_personality text,p_revision bigint) returns jsonb language sql security invoker set search_path='' as $$select endzone_private.endzone_choose_personality(p_slot,p_personality,p_revision)$$;
revoke all on function public.endzone_choose_personality(int,text,bigint) from public,anon,authenticated;
grant execute on function public.endzone_choose_personality(int,text,bigint) to authenticated;
commit;
