-- Staged only. Requires career, progression, recruitment and payroll.
-- Canonical purchase prices/eligibility mirror shared/equipment.ts; client supplies no price authority.
begin;
create table endzone_private.endzone_equipment_catalog(
 gear_id text primary key, slot text not null check(slot in ('helmet','visor','shoulder-pads','gloves','cleats','wrist-arm','jersey','pants','protective-gear')),
 price_cents bigint not null check(price_cents>0), min_level int not null check(min_level between 1 and 100),
 positions text[] not null check(cardinality(positions)>0), unique(gear_id,slot)
);
insert into endzone_private.endzone_equipment_catalog(gear_id,slot,price_cents,min_level,positions) values
('ironfield-helmet','helmet',18000,1,array['QB','RB','FB','WR','TE','OL','DL','LB','CB','S','K','P']),
('ironfield-visor','visor',4500,1,array['QB','RB','FB','WR','TE','OL','DL','LB','CB','S','K','P']),
('ironfield-shoulder-pads','shoulder-pads',14000,1,array['QB','RB','FB','WR','TE','OL','DL','LB','CB','S','K','P']),
('ironfield-gloves','gloves',5500,1,array['QB','RB','FB','WR','TE','OL','DL','LB','CB','S','K','P']),
('ironfield-cleats','cleats',9000,1,array['QB','RB','FB','WR','TE','OL','DL','LB','CB','S','K','P']),
('ironfield-wrist-arm','wrist-arm',2500,1,array['QB','RB','FB','WR','TE','OL','DL','LB','CB','S','K','P']),
('ironfield-jersey','jersey',6500,1,array['QB','RB','FB','WR','TE','OL','DL','LB','CB','S','K','P']),
('ironfield-pants','pants',5500,1,array['QB','RB','FB','WR','TE','OL','DL','LB','CB','S','K','P']),
('ironfield-protective-gear','protective-gear',4000,1,array['QB','RB','FB','WR','TE','OL','DL','LB','CB','S','K','P']),
('gridline-shell','helmet',43200,5,array['QB','RB','FB','WR','TE','OL','DL','LB','CB','S','K','P']),
('gridline-jersey','jersey',28080,15,array['QB','RB','FB','WR','TE','OL','DL','LB','CB','S','K','P']),
('gridline-pants','pants',13200,5,array['QB','RB','FB','WR','TE','OL','DL','LB','CB','S','K','P']),
('velocity-sprint','cleats',63180,15,array['RB','FB','WR','TE','CB','S']),
('velocity-flash','cleats',117000,35,array['RB','FB','WR','TE','CB','S']),
('velocity-arm','wrist-arm',9750,5,array['QB','RB','FB','WR','TE','OL','DL','LB','CB','S','K','P']),
('aegis-guard','shoulder-pads',158760,15,array['QB','RB','FB','WR','TE','OL','DL','LB','CB','S','K','P']),
('aegis-titan','helmet',378000,35,array['QB','RB','FB','WR','TE','OL','DL','LB','CB','S','K','P']),
('aegis-impact','protective-gear',84000,35,array['QB','RB','FB','WR','TE','OL','DL','LB','CB','S','K','P']),
('apex-visor','visor',283500,60,array['QB','RB','FB','WR','TE','OL','DL','LB','CB','S','K','P']),
('apex-jersey','jersey',45500,1,array['QB','RB','FB','WR','TE','OL','DL','LB','CB','S','K','P']),
('apex-cleats','cleats',567000,60,array['QB','RB','FB','WR','TE','OL','DL','LB','CB','S','K','P']),
('pocketcraft-grip','gloves',38610,15,array['WR','TE']),
('pocketcraft-qb','gloves',38610,15,array['QB']),
('pocketcraft-elite','visor',58500,35,array['QB']),
('stonewall-ol','gloves',23760,15,array['OL']),
('stonewall-dl','gloves',23760,15,array['DL']),
('stonewall-pads','shoulder-pads',33600,5,array['OL','DL']),
('arcstrike-cleats','cleats',189000,35,array['K','P']),
('arcstrike-k','cleats',340200,60,array['K']),
('arcstrike-p','cleats',340200,60,array['P']),
('ironfield-grip','gloves',8250,5,array['RB','FB']),
('ironfield-road','cleats',24300,15,array['QB','RB','FB','WR','TE','OL','DL','LB','CB','S','K','P']),
('ironfield-bastion','shoulder-pads',70000,35,array['QB','RB','FB','WR','TE','OL','DL','LB','CB','S','K','P']),
('ironfield-endurance','protective-gear',36000,60,array['QB','RB','FB','WR','TE','OL','DL','LB','CB','S','K','P']),
('gridline-base','gloves',8800,1,array['QB','RB','FB','WR','TE','OL','DL','LB','CB','S','K','P']),
('gridline-pro','helmet',144000,35,array['QB','RB','FB','WR','TE','OL','DL','LB','CB','S','K','P']),
('gridline-unity','cleats',129600,60,array['QB','RB','FB','WR','TE','OL','DL','LB','CB','S','K','P']),
('velocity-start','cleats',23400,1,array['QB','RB','FB','WR','TE','OL','DL','LB','CB','S','K','P']),
('velocity-afterburn','cleats',210600,60,array['RB','FB','WR','TE','CB','S']),
('aegis-basic','protective-gear',16800,1,array['QB','RB','FB','WR','TE','OL','DL','LB','CB','S','K','P']),
('aegis-flex','shoulder-pads',88200,5,array['QB','RB','FB','WR','TE','OL','DL','LB','CB','S','K','P']),
('aegis-aegis','helmet',680400,60,array['QB','RB','FB','WR','TE','OL','DL','LB','CB','S','K','P']),
('apex-sleeve','wrist-arm',26250,5,array['QB','RB','FB','WR','TE','OL','DL','LB','CB','S','K','P']),
('apex-command','gloves',103950,15,array['QB']),
('apex-plate','shoulder-pads',490000,35,array['QB','RB','FB','WR','TE','OL','DL','LB','CB','S','K','P']),
('apex-helmet','helmet',1134000,60,array['QB','RB','FB','WR','TE','OL','DL','LB','CB','S','K','P']),
('pocketcraft-base','gloves',14300,1,array['WR','TE']),
('pocketcraft-route','wrist-arm',9750,5,array['WR','TE']),
('pocketcraft-signal','visor',105300,60,array['QB']),
('stonewall-base','shoulder-pads',22400,1,array['QB','RB','FB','WR','TE','OL','DL','LB','CB','S','K','P']),
('stonewall-siege','cleats',72000,35,array['OL']),
('stonewall-colossus','shoulder-pads',201600,60,array['DL']),
('arcstrike-base','cleats',37800,1,array['K','P']),
('arcstrike-focus','visor',28350,5,array['K','P']),
('arcstrike-control','cleats',102060,15,array['K','P']);
create table endzone_private.endzone_equipment_inventory(
 user_id uuid not null, athlete_slot int not null, gear_id text not null references endzone_private.endzone_equipment_catalog(gear_id),
 purchased_at timestamptz not null default now(), paid_cents bigint not null check(paid_cents>=0),
 primary key(user_id,athlete_slot,gear_id),
 foreign key(user_id,athlete_slot) references public.endzone_athletes(user_id,slot) on delete cascade
);
create table endzone_private.endzone_equipment_loadout(
 user_id uuid not null, athlete_slot int not null, slot text not null, gear_id text not null,
 primary key(user_id,athlete_slot,slot),
 foreign key(gear_id,slot) references endzone_private.endzone_equipment_catalog(gear_id,slot),
 foreign key(user_id,athlete_slot,gear_id) references endzone_private.endzone_equipment_inventory(user_id,athlete_slot,gear_id) on delete cascade
);
create table endzone_private.endzone_equipment_receipts(
 user_id uuid not null, athlete_slot int not null, request_id uuid not null, action text not null check(action in ('buy','equip','unequip')),
 gear_id text not null references endzone_private.endzone_equipment_catalog(gear_id), expected_price bigint,
 expected_revision bigint not null, amount_cents bigint not null check(amount_cents>=0), balance_after_cents bigint not null check(balance_after_cents>=0), created_at timestamptz not null default now(),
 primary key(user_id,athlete_slot,request_id),
 foreign key(user_id,athlete_slot) references public.endzone_athletes(user_id,slot) on delete cascade
);
alter table public.endzone_athletes add column equipment_revision bigint not null default 0 check(equipment_revision between 0 and 9007199254740991);
do $$declare t text;begin
 foreach t in array array['endzone_equipment_catalog','endzone_equipment_inventory','endzone_equipment_loadout','endzone_equipment_receipts'] loop
 execute format('alter table endzone_private.%I enable row level security',t);
 execute format('revoke all on endzone_private.%I from public,anon,authenticated',t);
 end loop;
end$$;
create function endzone_private.endzone_equipment_snapshot(p_slot int) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare u uuid:=endzone_private.recruitment_account(); result jsonb;
begin
 select jsonb_build_object('balanceCents',a.wallet_cents,'revision',a.equipment_revision,'level',a.level,'position',a.position,
 'owned',coalesce((select jsonb_agg(i.gear_id order by i.gear_id) from endzone_private.endzone_equipment_inventory i where i.user_id=u and i.athlete_slot=p_slot),'[]'::jsonb),
 'equipped',coalesce((select jsonb_object_agg(l.slot,l.gear_id) from endzone_private.endzone_equipment_loadout l where l.user_id=u and l.athlete_slot=p_slot),'{}'::jsonb),
 'purchases',coalesce((select jsonb_agg(to_jsonb(t) order by t."purchasedAt" desc,t."gearId") from (select i.gear_id as "gearId",i.paid_cents as "paidCents",i.purchased_at as "purchasedAt" from endzone_private.endzone_equipment_inventory i where i.user_id=u and i.athlete_slot=p_slot order by i.purchased_at desc limit 100) t),'[]'::jsonb))
 into result from public.endzone_athletes a where a.user_id=u and a.slot=p_slot;
 if not found then raise exception 'ATHLETE_REQUIRED';end if;
 return result;
end$$;
create function endzone_private.endzone_equipment_command(p_slot int,p_request uuid,p_action text,p_gear text,p_revision bigint,p_expected_price bigint default null) returns jsonb
language plpgsql security definer set search_path='' as $$
declare u uuid:=endzone_private.recruitment_account(); a public.endzone_athletes%rowtype; g endzone_private.endzone_equipment_catalog%rowtype; prior endzone_private.endzone_equipment_receipts%rowtype; cost bigint:=0;
begin
 if p_request is null or p_action is null or p_action not in ('buy','equip','unequip') or p_gear is null or p_revision is null or p_revision<0 or (p_action='buy' and p_expected_price is null) or (p_action<>'buy' and p_expected_price is not null) then raise exception 'INVALID_EQUIPMENT_COMMAND';end if;
 select * into a from public.endzone_athletes where user_id=u and slot=p_slot for update;
 if not found then raise exception 'ATHLETE_REQUIRED';end if;
 select * into prior from endzone_private.endzone_equipment_receipts where user_id=u and athlete_slot=p_slot and request_id=p_request;
 if found then
  if prior.action<>p_action or prior.gear_id<>p_gear or prior.expected_revision<>p_revision or prior.expected_price is distinct from p_expected_price then raise exception 'REQUEST_CONFLICT';end if;
  return endzone_private.endzone_equipment_snapshot(p_slot);
 end if;
 if a.equipment_revision<>p_revision then raise exception 'STALE_EQUIPMENT';end if;
 select * into g from endzone_private.endzone_equipment_catalog where gear_id=p_gear;
 if not found then raise exception 'UNKNOWN_GEAR';end if;
 if p_action<>'unequip' and (a.level<g.min_level or not(a.position=any(g.positions))) then raise exception 'GEAR_REQUIREMENTS';end if;
 if p_action='buy' then
  if p_expected_price<>g.price_cents then raise exception 'PRICE_CHANGED';end if;
  if exists(select 1 from endzone_private.endzone_equipment_inventory where user_id=u and athlete_slot=p_slot and gear_id=p_gear) then raise exception 'ALREADY_OWNED';end if;
  cost:=g.price_cents;
  if a.wallet_cents<cost then raise exception 'INSUFFICIENT_WALLET';end if;
  insert into endzone_private.endzone_equipment_inventory(user_id,athlete_slot,gear_id,paid_cents) values(u,p_slot,p_gear,cost);
 elsif p_action='equip' then
  if not exists(select 1 from endzone_private.endzone_equipment_inventory where user_id=u and athlete_slot=p_slot and gear_id=p_gear) then raise exception 'NOT_OWNED';end if;
  insert into endzone_private.endzone_equipment_loadout(user_id,athlete_slot,slot,gear_id) values(u,p_slot,g.slot,p_gear)
  on conflict(user_id,athlete_slot,slot) do update set gear_id=excluded.gear_id;
 else
  delete from endzone_private.endzone_equipment_loadout where user_id=u and athlete_slot=p_slot and slot=g.slot and gear_id=p_gear;
  if not found then raise exception 'NOT_EQUIPPED';end if;
 end if;
 update public.endzone_athletes set wallet_cents=wallet_cents-cost,equipment_revision=equipment_revision+1 where user_id=u and slot=p_slot;
 insert into endzone_private.endzone_equipment_receipts(user_id,athlete_slot,request_id,action,gear_id,expected_price,expected_revision,amount_cents,balance_after_cents) values(u,p_slot,p_request,p_action,p_gear,p_expected_price,p_revision,cost,a.wallet_cents-cost);
 return endzone_private.endzone_equipment_snapshot(p_slot);
end$$;
revoke all on function endzone_private.endzone_equipment_snapshot(int),endzone_private.endzone_equipment_command(int,uuid,text,text,bigint,bigint) from public,anon,authenticated;
grant execute on function endzone_private.endzone_equipment_snapshot(int),endzone_private.endzone_equipment_command(int,uuid,text,text,bigint,bigint) to authenticated;
create function public.endzone_equipment_snapshot(p_slot int) returns jsonb language sql stable security invoker set search_path='' as $$select endzone_private.endzone_equipment_snapshot(p_slot)$$;
create function public.endzone_equipment_command(p_slot int,p_request uuid,p_action text,p_gear text,p_revision bigint,p_expected_price bigint default null) returns jsonb language sql security invoker set search_path='' as $$select endzone_private.endzone_equipment_command(p_slot,p_request,p_action,p_gear,p_revision,p_expected_price)$$;
revoke all on function public.endzone_equipment_snapshot(int),public.endzone_equipment_command(int,uuid,text,text,bigint,bigint) from public,anon,authenticated;
grant execute on function public.endzone_equipment_snapshot(int),public.endzone_equipment_command(int,uuid,text,text,bigint,bigint) to authenticated;
commit;
