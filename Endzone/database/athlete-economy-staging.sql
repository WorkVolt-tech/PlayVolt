-- Staged only, after ai-individual-sponsors-staging.
-- Existing cash remains cash; existing owned equipment is untouched.
begin;
create table endzone_private.endzone_athlete_credit_wallets(
 user_id uuid not null, athlete_slot int not null,
 credits bigint not null default 0 check(credits between 0 and 9007199254740991),
 primary key(user_id,athlete_slot),
 foreign key(user_id,athlete_slot) references public.endzone_athletes(user_id,slot) on delete cascade
);
alter table endzone_private.endzone_athlete_credit_wallets enable row level security;
revoke all on endzone_private.endzone_athlete_credit_wallets from public,anon,authenticated;
alter table endzone_private.endzone_ai_sponsor_profiles
 add column credits bigint not null default 0 check(credits between 0 and 9007199254740991);
-- Lazily initialized human credit balance; read-only until exchange is activated.
create function endzone_private.endzone_athlete_economy(p_slot int) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare u uuid:=endzone_private.recruitment_account(); a public.endzone_athletes%rowtype; balance bigint;
begin
 if p_slot is null or p_slot not between 1 and 3 then raise exception 'INVALID_SLOT';end if;
 select * into a from public.endzone_athletes where user_id=u and slot=p_slot;
 if not found then raise exception 'ATHLETE_REQUIRED';end if;
 select credits into balance from endzone_private.endzone_athlete_credit_wallets where user_id=u and athlete_slot=p_slot;
 return jsonb_build_object('moneyCents',a.wallet_cents,'credits',coalesce(balance,0));
end$$;
revoke all on function endzone_private.endzone_athlete_economy(int) from public,anon,authenticated;
grant execute on function endzone_private.endzone_athlete_economy(int) to authenticated;
create function public.endzone_athlete_economy(p_slot int) returns jsonb
language sql stable security invoker set search_path='' as $$select endzone_private.endzone_athlete_economy(p_slot)$$;
revoke all on function public.endzone_athlete_economy(int) from public,anon,authenticated;
grant execute on function public.endzone_athlete_economy(int) to authenticated;
-- Append only transaction receipts for future atomic exchange and purchases.
-- Separate money/credit deltas rather than reinterpreting historical money receipts.
create table endzone_private.endzone_economy_receipts(
 request_id uuid primary key, user_id uuid not null, athlete_slot int not null check(athlete_slot between 1 and 53),
 ai_identity uuid, kind text not null check(kind in ('exchange','equipment','skill_points','lifestyle')),
 money_delta_cents bigint not null, credits_delta bigint not null,
 money_after_cents bigint not null check(money_after_cents between 0 and 9007199254740991),
 credits_after bigint not null check(credits_after between 0 and 9007199254740991),
 detail jsonb not null check(jsonb_typeof(detail)='object'), created_at timestamptz not null default clock_timestamp(),
 check(ai_identity is not null or athlete_slot<=3),
 check((kind='exchange' and money_delta_cents<0 and credits_delta>0)
 or (kind in ('equipment','skill_points') and money_delta_cents=0 and credits_delta<0)
 or (kind='lifestyle' and money_delta_cents<0 and credits_delta=0))
);
alter table endzone_private.endzone_economy_receipts enable row level security;
revoke all on endzone_private.endzone_economy_receipts from public,anon,authenticated;
commit;
