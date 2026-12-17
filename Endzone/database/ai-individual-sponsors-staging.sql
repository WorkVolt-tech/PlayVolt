-- Stage after registered settlement and team sponsor branding. No live application.
-- Separate AI identity from a reusable roster slot. Never credit a coach or human wallet.
begin;
create table endzone_private.endzone_ai_sponsor_profiles(
 coach_user uuid not null references public.endzone_franchises(user_id) on delete cascade,
 roster_slot int not null check(roster_slot between 1 and 53),
 identity_id uuid not null unique default gen_random_uuid(),
 matches int not null default 0 check(matches>=0),
 wallet_cents bigint not null default 0 check(wallet_cents>=0),
 primary key(coach_user,roster_slot)
);
create table endzone_private.endzone_ai_sponsor_contracts(
 contract_id uuid primary key default gen_random_uuid(),
 identity_id uuid not null, coach_user uuid not null references public.endzone_franchises(user_id) on delete cascade,
 roster_slot int not null check(roster_slot between 1 and 53),
 request_id uuid not null unique, brand text not null references endzone_private.endzone_sponsor_programs(brand),
 cash_cents bigint not null check(cash_cents>0), gift_id text references endzone_private.endzone_equipment_catalog(gear_id),
 gift_value_cents bigint not null check(gift_value_cents>=0),
 starts_at timestamptz not null, ends_at timestamptz not null check(ends_at>starts_at),
 check((gift_id is null)=(gift_value_cents=0))
);
create index endzone_ai_sponsor_identity_terms on endzone_private.endzone_ai_sponsor_contracts(identity_id,ends_at);
alter table endzone_private.endzone_ai_sponsor_profiles enable row level security;
alter table endzone_private.endzone_ai_sponsor_contracts enable row level security;
revoke all on endzone_private.endzone_ai_sponsor_profiles,endzone_private.endzone_ai_sponsor_contracts from public,anon,authenticated;
-- Retire the AI profile if its roster identity is removed or replaced.
create function endzone_private.endzone_reset_ai_sponsor_profile() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if tg_op='DELETE' then
  delete from endzone_private.endzone_ai_sponsor_profiles where coach_user=old.user_id and roster_slot=old.slot;
  return old;
 end if;
 if old.name is distinct from new.name or old.position is distinct from new.position or old.user_id is distinct from new.user_id or old.slot is distinct from new.slot then
  delete from endzone_private.endzone_ai_sponsor_profiles where coach_user=old.user_id and roster_slot=old.slot;
 end if;
 return new;
end$$;
create trigger endzone_reset_ai_sponsor_profile after update of name,position,user_id,slot or delete on public.endzone_roster_players for each row execute function endzone_private.endzone_reset_ai_sponsor_profile();
-- A human contract occupying a slot ends the prior AI identity. A subsequent AI starts fresh.
create function endzone_private.endzone_retire_ai_on_human_contract() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.closed_at is null then
  delete from endzone_private.endzone_ai_sponsor_profiles where coach_user=new.coach_user and roster_slot=new.roster_slot;
 end if;
 return new;
end$$;
create trigger endzone_retire_ai_on_human_contract after insert or update of closed_at,coach_user,roster_slot on endzone_private.endzone_contracts for each row execute function endzone_private.endzone_retire_ai_on_human_contract();
-- Count one appearance per settled match with positive participation, in settlement's transaction.
create function endzone_private.endzone_ai_sponsor_count_match() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.player_kind='ai' and new.plays>0 then
  insert into endzone_private.endzone_ai_sponsor_profiles(coach_user,roster_slot,matches)
  values(new.user_id,new.slot,1)
  on conflict(coach_user,roster_slot) do update set matches=endzone_ai_sponsor_profiles.matches+1;
 end if;
 return new;
end$$;
create trigger endzone_ai_sponsor_count_match after insert on endzone_private.endzone_match_player_receipts for each row execute function endzone_private.endzone_ai_sponsor_count_match();
-- Computed, owner-scoped offers. No caller-supplied ratings, match counts, amounts or dates.
create function endzone_private.endzone_ai_sponsor_snapshot(p_slot int) returns jsonb language plpgsql stable security definer set search_path='' as $$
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
 return jsonb_build_object('slot',p_slot,'rating',r.rating,'matches',coalesce(a.matches,0),'walletCents',coalesce(a.wallet_cents,0),'offers',offers,'contracts',terms);
end$$;
create function endzone_private.endzone_accept_ai_sponsor(p_slot int,p_request uuid,p_brand text,p_cash bigint,p_gift text) returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=endzone_private.recruitment_account(); a endzone_private.endzone_ai_sponsor_profiles%rowtype;s endzone_private.endzone_sponsor_programs%rowtype; prior endzone_private.endzone_ai_sponsor_contracts%rowtype;offer jsonb;gift text;value bigint;started timestamptz:=clock_timestamp();
begin
 if p_slot is null or p_slot not between 1 and 53 or p_request is null or p_brand is null or p_cash is null then raise exception 'INVALID_AI_SPONSOR';end if;
 perform user_id from public.endzone_franchises where user_id=u for update;
 if not found then raise exception 'TEAM_REQUIRED';end if;
 if exists(select 1 from endzone_private.endzone_match_roster_locks where franchise_user=u) then raise exception 'ROSTER_LOCKED';end if;
 perform endzone_private.endzone_ai_sponsor_snapshot(p_slot);
 insert into endzone_private.endzone_ai_sponsor_profiles(coach_user,roster_slot) values(u,p_slot) on conflict do nothing;
 select * into a from endzone_private.endzone_ai_sponsor_profiles where coach_user=u and roster_slot=p_slot for update;
 select * into prior from endzone_private.endzone_ai_sponsor_contracts where request_id=p_request;
 if found then
  if prior.identity_id<>a.identity_id or prior.brand<>p_brand or prior.cash_cents<>p_cash or prior.gift_id is distinct from p_gift then raise exception 'REQUEST_CONFLICT';end if;
  return endzone_private.endzone_ai_sponsor_snapshot(p_slot);
 end if;
 select * into s from endzone_private.endzone_sponsor_programs where brand=p_brand for update;
 if not found then raise exception 'UNKNOWN_SPONSOR';end if;
 select x into offer from jsonb_array_elements(endzone_private.endzone_ai_sponsor_snapshot(p_slot)->'offers') x where x->>'brand'=p_brand;
 if not coalesce((offer->>'eligible')::boolean,false) then raise exception 'SPONSOR_INELIGIBLE';end if;
 gift:=offer->>'giftId';value:=(offer->>'giftValueCents')::bigint;
 if s.athlete_cents<>p_cash or gift is distinct from p_gift then raise exception 'SPONSOR_OFFER_CHANGED';end if;
 if a.wallet_cents>9007199254740991-p_cash then raise exception 'WALLET_LIMIT';end if;
 update endzone_private.endzone_sponsor_programs set remaining_cents=remaining_cents-p_cash-value where brand=p_brand and remaining_cents>=p_cash+value;
 if not found then raise exception 'SPONSOR_BUDGET';end if;
 update endzone_private.endzone_ai_sponsor_profiles set wallet_cents=wallet_cents+p_cash where identity_id=a.identity_id;
 insert into endzone_private.endzone_ai_sponsor_contracts(identity_id,coach_user,roster_slot,request_id,brand,cash_cents,gift_id,gift_value_cents,starts_at,ends_at)
 values(a.identity_id,u,p_slot,p_request,p_brand,p_cash,gift,value,started,started+s.days*interval '1 day');
 return endzone_private.endzone_ai_sponsor_snapshot(p_slot);
end$$;
revoke all on function endzone_private.endzone_reset_ai_sponsor_profile(),endzone_private.endzone_retire_ai_on_human_contract(),endzone_private.endzone_ai_sponsor_count_match(),endzone_private.endzone_ai_sponsor_snapshot(int),endzone_private.endzone_accept_ai_sponsor(int,uuid,text,bigint,text) from public,anon,authenticated;
grant execute on function endzone_private.endzone_ai_sponsor_snapshot(int),endzone_private.endzone_accept_ai_sponsor(int,uuid,text,bigint,text) to authenticated;
create function public.endzone_ai_sponsor_snapshot(p_slot int) returns jsonb language sql stable security invoker set search_path='' as $$select endzone_private.endzone_ai_sponsor_snapshot(p_slot)$$;
create function public.endzone_accept_ai_sponsor(p_slot int,p_request uuid,p_brand text,p_cash bigint,p_gift text) returns jsonb language sql security invoker set search_path='' as $$select endzone_private.endzone_accept_ai_sponsor(p_slot,p_request,p_brand,p_cash,p_gift)$$;
revoke all on function public.endzone_ai_sponsor_snapshot(int),public.endzone_accept_ai_sponsor(int,uuid,text,bigint,text) from public,anon,authenticated;
grant execute on function public.endzone_ai_sponsor_snapshot(int),public.endzone_accept_ai_sponsor(int,uuid,text,bigint,text) to authenticated;
commit;
