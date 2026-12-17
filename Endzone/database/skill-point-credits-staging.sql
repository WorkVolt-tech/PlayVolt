-- Stage after equipment-credits-staging and athlete-skills-staging.
-- Purchased points supplement XP rewards and never bypass level or rank restrictions.
begin;
alter table endzone_private.endzone_economy_config add column credits_per_skill_point int not null default 50 check(credits_per_skill_point between 1 and 1000000);
create function endzone_private.endzone_skill_purchase_capacity(p_position text,p_level int,p_skills jsonb,p_points int) returns int
language sql immutable set search_path='' as $$
 select greatest(0,coalesce(sum(greatest(0,d.max_rank-coalesce((p_skills->>k.name)::int,0))),0)::int-p_points)
 from unnest(array['Breakaway','Iron Grip','Eagle Eye','Bulldozer','Sticky Hands','Pocket Escape','Lockdown','Second Wind','Clutch Factor','Field Commander','Pass Protector','Gap Crusher','Sure Tackle','Route Technician','Pinpoint Kick','Leg Drive','Quick Release','Recovery Step']) k(name)
 cross join lateral endzone_private.athlete_skill_definition(p_position,k.name) d
 where d.min_level<=p_level
$$;
create function endzone_private.endzone_skill_credit_quote(p_slot int) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare u uuid:=endzone_private.recruitment_account();a public.endzone_athletes%rowtype;balance bigint;price int;
begin
 if p_slot is null or p_slot not between 1 and 3 then raise exception 'INVALID_SLOT';end if;
 select * into a from public.endzone_athletes where user_id=u and slot=p_slot;
 if not found then raise exception 'ATHLETE_REQUIRED';end if;
 select credits into balance from endzone_private.endzone_athlete_credit_wallets where user_id=u and athlete_slot=p_slot;
 select credits_per_skill_point into strict price from endzone_private.endzone_economy_config where singleton;
 return jsonb_build_object('credits',coalesce(balance,0),'price',price,'skillPoints',a.skill_points,'revision',a.progression_revision,
 'capacity',least(5,endzone_private.endzone_skill_purchase_capacity(a.position,a.level,a.skills,a.skill_points)));
end$$;
create function endzone_private.endzone_buy_skill_points(p_slot int,p_request uuid,p_points int,p_expected_price int,p_revision bigint) returns jsonb
language plpgsql security definer set search_path='' as $$
declare u uuid:=endzone_private.recruitment_account();a public.endzone_athletes%rowtype;prior endzone_private.endzone_economy_receipts%rowtype;balance bigint;price int;cost bigint;
begin
 if p_slot is null or p_slot not between 1 and 3 or p_request is null or p_points is null or p_points not between 1 and 5 or p_expected_price is null or p_revision is null then raise exception 'INVALID_SKILL_PURCHASE';end if;
 select * into a from public.endzone_athletes where user_id=u and slot=p_slot for update;
 if not found then raise exception 'ATHLETE_REQUIRED';end if;
 select * into prior from endzone_private.endzone_economy_receipts where request_id=p_request;
 if found then
  if prior.user_id<>u or prior.athlete_slot<>p_slot or prior.ai_identity is not null or prior.kind<>'skill_points' or prior.detail<>jsonb_build_object('points',p_points,'price',p_expected_price,'revision',p_revision) then raise exception 'REQUEST_CONFLICT';end if;
  return endzone_private.endzone_skill_credit_quote(p_slot);
 end if;
 if a.progression_revision<>p_revision then raise exception 'STALE_PROGRESSION';end if;
 if p_points>endzone_private.endzone_skill_purchase_capacity(a.position,a.level,a.skills,a.skill_points) then raise exception 'SKILL_PURCHASE_CAP';end if;
 select credits_per_skill_point into strict price from endzone_private.endzone_economy_config where singleton for share;
 if price<>p_expected_price then raise exception 'PRICE_CHANGED';end if;
 cost:=p_points::bigint*price;
 select credits into balance from endzone_private.endzone_athlete_credit_wallets where user_id=u and athlete_slot=p_slot for update;
 if coalesce(balance,0)<cost then raise exception 'INSUFFICIENT_CREDITS';end if;
 update endzone_private.endzone_athlete_credit_wallets set credits=credits-cost where user_id=u and athlete_slot=p_slot;
 update public.endzone_athletes set skill_points=skill_points+p_points,progression_revision=progression_revision+1 where user_id=u and slot=p_slot;
 insert into endzone_private.endzone_economy_receipts(request_id,user_id,athlete_slot,kind,money_delta_cents,credits_delta,money_after_cents,credits_after,detail)
 values(p_request,u,p_slot,'skill_points',0,-cost,a.wallet_cents,balance-cost,jsonb_build_object('points',p_points,'price',price,'revision',p_revision));
 return endzone_private.endzone_skill_credit_quote(p_slot);
end$$;
revoke all on function endzone_private.endzone_skill_purchase_capacity(text,int,jsonb,int),endzone_private.endzone_skill_credit_quote(int),endzone_private.endzone_buy_skill_points(int,uuid,int,int,bigint) from public,anon,authenticated;
grant execute on function endzone_private.endzone_skill_credit_quote(int),endzone_private.endzone_buy_skill_points(int,uuid,int,int,bigint) to authenticated;
create function public.endzone_skill_credit_quote(p_slot int) returns jsonb language sql stable security invoker set search_path='' as $$select endzone_private.endzone_skill_credit_quote(p_slot)$$;
create function public.endzone_buy_skill_points(p_slot int,p_request uuid,p_points int,p_expected_price int,p_revision bigint) returns jsonb language sql security invoker set search_path='' as $$select endzone_private.endzone_buy_skill_points(p_slot,p_request,p_points,p_expected_price,p_revision)$$;
revoke all on function public.endzone_skill_credit_quote(int),public.endzone_buy_skill_points(int,uuid,int,int,bigint) from public,anon,authenticated;
grant execute on function public.endzone_skill_credit_quote(int),public.endzone_buy_skill_points(int,uuid,int,int,bigint) to authenticated;
commit;
