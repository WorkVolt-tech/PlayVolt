-- After sponsor-renewal-staging. Team sponsorship supply for contracted human athletes.
-- One offer per athlete per term, up to 32 offers. Funding is checked at acceptance;
-- no promise of reserved inventory, no coach authority over personal loadouts.
begin;
create table endzone_private.endzone_team_gear_offers(
 offer_id uuid primary key, sponsor_id uuid not null references endzone_private.endzone_sponsor_contracts(contract_id),
 roster_contract_id uuid not null references endzone_private.endzone_contracts(contract_id),
 coach_user uuid not null, athlete_user uuid not null, athlete_slot int not null,
 gear_id text not null references endzone_private.endzone_equipment_catalog(gear_id),
 value_cents bigint not null check(value_cents>0), created_at timestamptz not null default clock_timestamp(),
 status text not null default 'pending' check(status in ('pending','accepted','declined')),
 responded_at timestamptz,
 unique(sponsor_id,athlete_user,athlete_slot),
 check((status='pending')=(responded_at is null))
);
alter table endzone_private.endzone_team_gear_offers enable row level security;
revoke all on endzone_private.endzone_team_gear_offers from public,anon,authenticated;
create function endzone_private.endzone_team_gear_snapshot(p_slot int) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare u uuid:=endzone_private.recruitment_account(); sponsor endzone_private.endzone_sponsor_contracts%rowtype; candidates jsonb:='[]'; offers jsonb; used int:=0;
begin
 if p_slot is null or p_slot not between 0 and 3 then raise exception 'INVALID_SLOT';end if;
 if p_slot=0 then
  if not exists(select 1 from public.endzone_franchises where user_id=u) then raise exception 'TEAM_REQUIRED';end if;
  select * into sponsor from endzone_private.endzone_sponsor_contracts where user_id=u and subject_slot=0 and starts_at<=clock_timestamp() and ends_at>clock_timestamp() order by starts_at desc limit 1;
  if found then
   select count(*) into used from endzone_private.endzone_team_gear_offers where sponsor_id=sponsor.contract_id;
   select coalesce(jsonb_agg(jsonb_build_object('contractId',c.contract_id,'name',a.name,'position',a.position,'level',a.level,'items',g.items) order by c.roster_slot),'[]') into candidates
   from endzone_private.endzone_contracts c join public.endzone_athletes a on a.user_id=c.athlete_user and a.slot=c.athlete_slot
   join endzone_private.endzone_sponsor_programs sp on sp.brand=sponsor.brand
   cross join lateral (select coalesce(jsonb_agg(jsonb_build_object('gearId',e.gear_id,'valueCents',e.price_cents) order by e.price_cents desc,e.gear_id),'[]') items from endzone_private.endzone_equipment_catalog e
    where e.gear_id=any(sp.gift_ids) and e.min_level<=a.level and a.position=any(e.positions) and e.price_cents<=sp.remaining_cents
    and not exists(select 1 from endzone_private.endzone_equipment_inventory i where i.user_id=a.user_id and i.athlete_slot=a.slot and i.gear_id=e.gear_id)) g
   where c.coach_user=u and c.closed_at is null and used<32 and jsonb_array_length(g.items)>0
   and not exists(select 1 from endzone_private.endzone_team_gear_offers o where o.sponsor_id=sponsor.contract_id and o.athlete_user=a.user_id and o.athlete_slot=a.slot);
  end if;
 else
  if not exists(select 1 from public.endzone_athletes where user_id=u and slot=p_slot) then raise exception 'ATHLETE_REQUIRED';end if;
 end if;
 select coalesce(jsonb_agg(to_jsonb(z) order by z."createdAt" desc),'[]') into offers from (
 select o.offer_id as "offerId",s.brand,a.name as athlete,f.name as team,o.gear_id as "gearId",o.value_cents as "valueCents",o.created_at as "createdAt",
 case when o.status='pending' and (s.ends_at<=clock_timestamp() or c.closed_at is not null or c.coach_user<>o.coach_user) then 'expired' else o.status end as status
 from endzone_private.endzone_team_gear_offers o join endzone_private.endzone_sponsor_contracts s on s.contract_id=o.sponsor_id
 join endzone_private.endzone_contracts c on c.contract_id=o.roster_contract_id
 join public.endzone_athletes a on a.user_id=o.athlete_user and a.slot=o.athlete_slot
 join public.endzone_franchises f on f.user_id=o.coach_user
 where (p_slot=0 and o.coach_user=u) or (p_slot>0 and o.athlete_user=u and o.athlete_slot=p_slot)
 order by o.created_at desc limit 100) z;
 return jsonb_build_object('brand',sponsor.brand,'remainingOffers',case when sponsor.contract_id is null then 0 else greatest(0,32-used) end,'candidates',candidates,'offers',offers);
end$$;
create function endzone_private.endzone_offer_team_gear(p_request uuid,p_roster_contract uuid,p_gear text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare u uuid:=endzone_private.recruitment_account(); c endzone_private.endzone_contracts%rowtype; a public.endzone_athletes%rowtype; s endzone_private.endzone_sponsor_contracts%rowtype; g endzone_private.endzone_equipment_catalog%rowtype; sp endzone_private.endzone_sponsor_programs%rowtype; prior endzone_private.endzone_team_gear_offers%rowtype;
begin
 if p_request is null or p_roster_contract is null or p_gear is null then raise exception 'INVALID_GEAR_OFFER';end if;
 select * into c from endzone_private.endzone_contracts where contract_id=p_roster_contract and coach_user=u;
 if not found then raise exception 'ROSTER_CONTRACT_REQUIRED';end if;
 select * into a from public.endzone_athletes where user_id=c.athlete_user and slot=c.athlete_slot for update;
 perform user_id from public.endzone_franchises where user_id=u for update;
 select * into prior from endzone_private.endzone_team_gear_offers where offer_id=p_request;
 if found then
  if prior.coach_user<>u or prior.roster_contract_id<>p_roster_contract or prior.gear_id<>p_gear then raise exception 'REQUEST_CONFLICT';end if;
  return endzone_private.endzone_team_gear_snapshot(0);
 end if;
 select * into c from endzone_private.endzone_contracts where contract_id=p_roster_contract and coach_user=u and closed_at is null;
 if not found then raise exception 'ROSTER_CONTRACT_REQUIRED';end if;
 select * into s from endzone_private.endzone_sponsor_contracts where user_id=u and subject_slot=0 and starts_at<=clock_timestamp() and ends_at>clock_timestamp() order by starts_at desc limit 1;
 if not found then raise exception 'TEAM_SPONSOR_REQUIRED';end if;
 select * into sp from endzone_private.endzone_sponsor_programs where brand=s.brand;
 select * into g from endzone_private.endzone_equipment_catalog where gear_id=p_gear;
 if not found or not(p_gear=any(sp.gift_ids)) or a.level<g.min_level or not(a.position=any(g.positions)) then raise exception 'GEAR_REQUIREMENTS';end if;
 if exists(select 1 from endzone_private.endzone_equipment_inventory where user_id=a.user_id and athlete_slot=a.slot and gear_id=p_gear) then raise exception 'ALREADY_OWNED';end if;
 if g.price_cents>sp.remaining_cents then raise exception 'SPONSOR_BUDGET';end if;
 if exists(select 1 from endzone_private.endzone_team_gear_offers where sponsor_id=s.contract_id and athlete_user=a.user_id and athlete_slot=a.slot) then raise exception 'TEAM_GEAR_ALREADY_OFFERED';end if;
 if (select count(*) from endzone_private.endzone_team_gear_offers where sponsor_id=s.contract_id)>=32 then raise exception 'TEAM_GEAR_LIMIT';end if;
 insert into endzone_private.endzone_team_gear_offers(offer_id,sponsor_id,roster_contract_id,coach_user,athlete_user,athlete_slot,gear_id,value_cents)
 values(p_request,s.contract_id,c.contract_id,u,a.user_id,a.slot,p_gear,g.price_cents);
 return endzone_private.endzone_team_gear_snapshot(0);
end$$;
create function endzone_private.endzone_respond_team_gear(p_slot int,p_offer uuid,p_accept boolean) returns jsonb
language plpgsql security definer set search_path='' as $$
declare u uuid:=endzone_private.recruitment_account(); o endzone_private.endzone_team_gear_offers%rowtype; a public.endzone_athletes%rowtype; s endzone_private.endzone_sponsor_contracts%rowtype; g endzone_private.endzone_equipment_catalog%rowtype;
begin
 if p_slot is null or p_slot not between 1 and 3 or p_offer is null or p_accept is null then raise exception 'INVALID_GEAR_RESPONSE';end if;
 select * into a from public.endzone_athletes where user_id=u and slot=p_slot for update;
 if not found then raise exception 'ATHLETE_REQUIRED';end if;
 select * into o from endzone_private.endzone_team_gear_offers where offer_id=p_offer and athlete_user=u and athlete_slot=p_slot;
 if not found then raise exception 'OFFER_REQUIRED';end if;
 perform user_id from public.endzone_franchises where user_id=o.coach_user for update;
 select * into o from endzone_private.endzone_team_gear_offers where offer_id=p_offer for update;
 if o.status<>'pending' then
  if o.status<>(case when p_accept then 'accepted' else 'declined' end) then raise exception 'RESPONSE_CONFLICT';end if;
  return endzone_private.endzone_team_gear_snapshot(p_slot);
 end if;
 if p_accept then
  select * into s from endzone_private.endzone_sponsor_contracts where contract_id=o.sponsor_id and user_id=o.coach_user and subject_slot=0 and ends_at>clock_timestamp();
  if not found or not exists(select 1 from endzone_private.endzone_contracts c where c.contract_id=o.roster_contract_id and c.closed_at is null and c.coach_user=o.coach_user and c.athlete_user=u and c.athlete_slot=p_slot) then raise exception 'OFFER_EXPIRED';end if;
  select * into g from endzone_private.endzone_equipment_catalog where gear_id=o.gear_id;
  if not found or g.price_cents<>o.value_cents or a.level<g.min_level or not(a.position=any(g.positions)) then raise exception 'GEAR_REQUIREMENTS';end if;
  if exists(select 1 from endzone_private.endzone_equipment_inventory where user_id=u and athlete_slot=p_slot and gear_id=o.gear_id) then raise exception 'ALREADY_OWNED';end if;
  update endzone_private.endzone_sponsor_programs set remaining_cents=remaining_cents-o.value_cents where brand=s.brand and remaining_cents>=o.value_cents;
  if not found then raise exception 'SPONSOR_BUDGET';end if;
  insert into endzone_private.endzone_equipment_inventory(user_id,athlete_slot,gear_id,paid_cents) values(u,p_slot,o.gear_id,0);
  update public.endzone_athletes set equipment_revision=equipment_revision+1 where user_id=u and slot=p_slot;
 end if;
 update endzone_private.endzone_team_gear_offers set status=case when p_accept then 'accepted' else 'declined' end,responded_at=clock_timestamp() where offer_id=p_offer;
 return endzone_private.endzone_team_gear_snapshot(p_slot);
end$$;
revoke all on function endzone_private.endzone_team_gear_snapshot(int),endzone_private.endzone_offer_team_gear(uuid,uuid,text),endzone_private.endzone_respond_team_gear(int,uuid,boolean) from public,anon,authenticated;
grant execute on function endzone_private.endzone_team_gear_snapshot(int),endzone_private.endzone_offer_team_gear(uuid,uuid,text),endzone_private.endzone_respond_team_gear(int,uuid,boolean) to authenticated;
create function public.endzone_team_gear_snapshot(p_slot int) returns jsonb language sql stable security invoker set search_path='' as $$select endzone_private.endzone_team_gear_snapshot(p_slot)$$;
create function public.endzone_offer_team_gear(p_request uuid,p_roster_contract uuid,p_gear text) returns jsonb language sql security invoker set search_path='' as $$select endzone_private.endzone_offer_team_gear(p_request,p_roster_contract,p_gear)$$;
create function public.endzone_respond_team_gear(p_slot int,p_offer uuid,p_accept boolean) returns jsonb language sql security invoker set search_path='' as $$select endzone_private.endzone_respond_team_gear(p_slot,p_offer,p_accept)$$;
revoke all on function public.endzone_team_gear_snapshot(int),public.endzone_offer_team_gear(uuid,uuid,text),public.endzone_respond_team_gear(int,uuid,boolean) from public,anon,authenticated;
grant execute on function public.endzone_team_gear_snapshot(int),public.endzone_offer_team_gear(uuid,uuid,text),public.endzone_respond_team_gear(int,uuid,boolean) to authenticated;
commit;
