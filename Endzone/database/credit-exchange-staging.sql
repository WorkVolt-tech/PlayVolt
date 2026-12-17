-- Stage after athlete-economy-staging. Activate together with credit equipment checkout.
begin;
create table endzone_private.endzone_economy_config(
 singleton boolean primary key default true check(singleton),
 cents_per_credit int not null check(cents_per_credit between 1 and 1000000)
);
insert into endzone_private.endzone_economy_config(cents_per_credit) values(1000);
alter table endzone_private.endzone_economy_config enable row level security;
revoke all on endzone_private.endzone_economy_config from public,anon,authenticated;
create or replace function endzone_private.endzone_athlete_economy(p_slot int) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare u uuid:=endzone_private.recruitment_account(); a public.endzone_athletes%rowtype; balance bigint; rate int;
begin
 if p_slot is null or p_slot not between 1 and 3 then raise exception 'INVALID_SLOT';end if;
 select * into a from public.endzone_athletes where user_id=u and slot=p_slot;
 if not found then raise exception 'ATHLETE_REQUIRED';end if;
 select credits into balance from endzone_private.endzone_athlete_credit_wallets where user_id=u and athlete_slot=p_slot;
 select cents_per_credit into strict rate from endzone_private.endzone_economy_config where singleton;
 return jsonb_build_object('moneyCents',a.wallet_cents,'credits',coalesce(balance,0),'centsPerCredit',rate);
end$$;
create function endzone_private.endzone_buy_credits(p_slot int,p_request uuid,p_credits int,p_expected_rate int) returns jsonb
language plpgsql security definer set search_path='' as $$
declare u uuid:=endzone_private.recruitment_account();a public.endzone_athletes%rowtype;prior endzone_private.endzone_economy_receipts%rowtype;balance bigint;rate int;cost bigint;
begin
 if p_slot is null or p_slot not between 1 and 3 or p_request is null or p_credits is null or p_credits not between 1 and 1000000 or p_expected_rate is null then raise exception 'INVALID_EXCHANGE';end if;
 select * into a from public.endzone_athletes where user_id=u and slot=p_slot for update;
 if not found then raise exception 'ATHLETE_REQUIRED';end if;
 select * into prior from endzone_private.endzone_economy_receipts where request_id=p_request;
 if found then
  if prior.user_id<>u or prior.athlete_slot<>p_slot or prior.ai_identity is not null or prior.kind<>'exchange' or prior.credits_delta<>p_credits or (prior.detail->>'rate')::int is distinct from p_expected_rate then raise exception 'REQUEST_CONFLICT';end if;
  return endzone_private.endzone_athlete_economy(p_slot);
 end if;
 select cents_per_credit into strict rate from endzone_private.endzone_economy_config where singleton for share;
 if rate<>p_expected_rate then raise exception 'EXCHANGE_RATE_CHANGED';end if;
 cost:=p_credits::bigint*rate;
 if a.wallet_cents<cost then raise exception 'INSUFFICIENT_MONEY';end if;
 insert into endzone_private.endzone_athlete_credit_wallets(user_id,athlete_slot) values(u,p_slot) on conflict do nothing;
 select credits into strict balance from endzone_private.endzone_athlete_credit_wallets where user_id=u and athlete_slot=p_slot for update;
 if balance>9007199254740991-p_credits then raise exception 'CREDIT_LIMIT';end if;
 update public.endzone_athletes set wallet_cents=wallet_cents-cost where user_id=u and slot=p_slot;
 update endzone_private.endzone_athlete_credit_wallets set credits=credits+p_credits where user_id=u and athlete_slot=p_slot;
 insert into endzone_private.endzone_economy_receipts(request_id,user_id,athlete_slot,kind,money_delta_cents,credits_delta,money_after_cents,credits_after,detail)
 values(p_request,u,p_slot,'exchange',-cost,p_credits,a.wallet_cents-cost,balance+p_credits,jsonb_build_object('rate',rate));
 return endzone_private.endzone_athlete_economy(p_slot);
end$$;
revoke all on function endzone_private.endzone_buy_credits(int,uuid,int,int) from public,anon,authenticated;
grant execute on function endzone_private.endzone_buy_credits(int,uuid,int,int) to authenticated;
create function public.endzone_buy_credits(p_slot int,p_request uuid,p_credits int,p_expected_rate int) returns jsonb
language sql security invoker set search_path='' as $$select endzone_private.endzone_buy_credits(p_slot,p_request,p_credits,p_expected_rate)$$;
revoke all on function public.endzone_buy_credits(int,uuid,int,int) from public,anon,authenticated;
grant execute on function public.endzone_buy_credits(int,uuid,int,int) to authenticated;
commit;
