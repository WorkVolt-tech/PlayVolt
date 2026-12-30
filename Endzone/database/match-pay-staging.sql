-- Step 138 (owner 2026-12-30: "do we not win some cash after every win or game?" / "i should have 3 wins no?"): match pay
-- and computer-team wins that count for the team's sponsors.
-- * Every finished match against a computer team (ZoneBowl games included) pays the coach's franchise a gate of 60% of a
--   home league game's ticket income (by stadium level: $90k at level 1); a win adds $50k (tier 1) to $200k (tier 8).
--   New ledger kind 'match_income', entry ID = match ID, so once per match. Medical no-contests and forfeits pay nothing.
-- * Wins against computer teams count toward the wins a sponsor asks for and toward the team's sponsor goal (match started
--   and finished during the term). Reputation is unchanged (it already grew). League records and an athlete's own
--   sponsor goals still take coach-vs-coach matches only.
-- * endzone_match_rewards returns cashCents (match pay or ticket income); the sponsor snapshot returns coachWins/cpuWins.
-- * Matches already settled are paid once, at the stadium's current level.
begin;
alter table public.endzone_financial_ledger drop constraint endzone_financial_ledger_signed_amount;
alter table public.endzone_financial_ledger add constraint endzone_financial_ledger_signed_amount check((kind in ('opening_balance','trade_income','sponsorship_income','ticket_income','prize_income','match_income') and amount_cents>=0) or (kind in ('signing_bonus','salary','severance','trade_expense','staff_contract','facility_upgrade','rename_fee') and amount_cents<=0));

create function endzone_private.endzone_match_pay_cents(p_stadium int,p_tier int,p_won boolean) returns bigint
language sql immutable set search_path='' as $$
 select endzone_private.endzone_ticket_income_cents(p_stadium)*6/10+case when p_won then (50+round(150*(p_tier-1)/7.0))::bigint*100000 else 0 end
$$;
-- A result counts when the match was really finished: no medical no-contest, no forfeit.
create function endzone_private.endzone_cpu_result_counts(p_final jsonb) returns boolean
language sql immutable set search_path='' as $$
 select coalesce(p_final->'medicalNoContest' is distinct from 'true'::jsonb and not p_final ? 'forfeit',false)
$$;
create function endzone_private.endzone_cpu_match_wins(p_coach uuid) returns int
language sql stable security definer set search_path='' as $$
 select count(*)::int from endzone_private.endzone_cpu_matches m where m.coach_user=p_coach and m.status='settled'
 and endzone_private.endzone_cpu_result_counts(m.final) and (m.final->'score'->>'home')::int>(m.final->'score'->>'away')::int
$$;
create function endzone_private.endzone_pay_cpu_match(p_match uuid) returns bigint
language plpgsql security definer set search_path='' as $$
declare m endzone_private.endzone_cpu_matches%rowtype;balance bigint;amount bigint;
begin
 select * into m from endzone_private.endzone_cpu_matches where match_id=p_match;
 if not found or m.status<>'settled' or not endzone_private.endzone_cpu_result_counts(m.final) then return 0;end if;
 select balance_cents into balance from public.endzone_franchises where user_id=m.coach_user for update;
 amount:=endzone_private.endzone_match_pay_cents(endzone_private.endzone_facility_level(m.coach_user,'stadium'),
  (select tier from endzone_private.endzone_cpu_teams where team_id=m.team_id),(m.final->'score'->>'home')::int>(m.final->'score'->>'away')::int);
 -- A full account must not stop the match from being saved.
 if balance is null or balance>9007199254740991-amount then return 0;end if;
 insert into public.endzone_financial_ledger(user_id,entry_id,kind,amount_cents,balance_after_cents) values(m.coach_user,p_match,'match_income',amount,balance+amount) on conflict do nothing;
 if not found then return 0;end if;
 update public.endzone_franchises set balance_cents=balance+amount where user_id=m.coach_user;
 return amount;
end$$;

-- A sponsor goal can now be reached in either kind of match: the two references to coach-vs-coach receipts become a check.
alter table endzone_private.endzone_sponsor_objective_matches drop constraint endzone_sponsor_objective_matches_match_id_fkey;
alter table endzone_private.endzone_sponsor_bonus_payments drop constraint endzone_sponsor_bonus_payments_match_id_fkey;
create function endzone_private.endzone_sponsor_match_exists() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if not exists(select 1 from endzone_private.endzone_registered_match_receipts where match_id=new.match_id)
 and not exists(select 1 from endzone_private.endzone_cpu_matches where match_id=new.match_id and status='settled') then raise exception 'MATCH_REQUIRED';end if;
 return new;
end$$;
create trigger endzone_sponsor_match_exists before insert or update of match_id on endzone_private.endzone_sponsor_objective_matches for each row execute function endzone_private.endzone_sponsor_match_exists();
create trigger endzone_sponsor_match_exists before insert or update of match_id on endzone_private.endzone_sponsor_bonus_payments for each row execute function endzone_private.endzone_sponsor_match_exists();

-- Runs inside the settlement, which already holds the coach's franchise row.
create function endzone_private.endzone_cpu_match_income() returns trigger
language plpgsql security definer set search_path='' as $$
declare c endzone_private.endzone_sponsor_contracts%rowtype;balance bigint;payment uuid;n int;
begin
 if new.status<>'settled' or old.status='settled' then return null;end if;
 perform endzone_private.endzone_pay_cpu_match(new.match_id);
 if not endzone_private.endzone_cpu_result_counts(new.final) or (new.final->'score'->>'home')::int<=(new.final->'score'->>'away')::int then return null;end if;
 for c in select s.* from endzone_private.endzone_sponsor_contracts s where s.user_id=new.coach_user and s.subject_slot=0
  and s.objective_progress<s.objective_target and new.initialized_at>=s.starts_at and new.closed_at<=s.ends_at order by s.contract_id for update of s loop
  insert into endzone_private.endzone_sponsor_objective_matches(contract_id,match_id) values(c.contract_id,new.match_id) on conflict do nothing;
  if not found then continue;end if;
  update endzone_private.endzone_sponsor_contracts set objective_progress=objective_progress+1 where contract_id=c.contract_id returning objective_progress into n;
  if n<>c.objective_target then continue;end if;
  select balance_cents into balance from public.endzone_franchises where user_id=c.user_id;
  -- Unpaid but earned: endzone_maintain_sponsor_subject pays it later.
  if balance is null or balance>9007199254740991-c.objective_bonus_cents then continue;end if;
  balance:=balance+c.objective_bonus_cents;payment:=gen_random_uuid();
  insert into endzone_private.endzone_sponsor_bonus_payments(contract_id,payment_id,match_id,amount_cents,balance_after_cents) values(c.contract_id,payment,new.match_id,c.objective_bonus_cents,balance);
  update public.endzone_franchises set balance_cents=balance where user_id=c.user_id;
  insert into public.endzone_financial_ledger(user_id,entry_id,kind,amount_cents,balance_after_cents) values(c.user_id,payment,'sponsorship_income',c.objective_bonus_cents,balance);
 end loop;
 return null;
end$$;
create trigger endzone_cpu_match_income after update of status on endzone_private.endzone_cpu_matches for each row execute function endzone_private.endzone_cpu_match_income();

CREATE OR REPLACE FUNCTION endzone_private.endzone_sponsor_snapshot(p_slot integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare u uuid:=endzone_private.recruitment_account(); a public.endzone_athletes%rowtype; f public.endzone_franchises%rowtype; matches int:=0; offers jsonb; contracts jsonb; active boolean; cpu_wins int:=0;
begin
 if p_slot is null or p_slot not between 0 and 3 then raise exception 'INVALID_SPONSOR_SUBJECT';end if;
 if p_slot=0 then
  select * into f from public.endzone_franchises where user_id=u;
  if not found then raise exception 'TEAM_REQUIRED';end if;
  cpu_wins:=endzone_private.endzone_cpu_match_wins(u);
 else
  select * into a from public.endzone_athletes where user_id=u and slot=p_slot;
  if not found then raise exception 'ATHLETE_REQUIRED';end if;
  select coalesce((select (progress->>'matches')::int from endzone_private.endzone_athlete_behavior where user_id=u and slot=p_slot),0) into matches;
 end if;
 select exists(select 1 from endzone_private.endzone_sponsor_contracts where user_id=u and subject_slot=p_slot and ends_at>now()) into active;
 select coalesce(jsonb_agg(jsonb_build_object('brand',s.brand,'days',s.days,'cashCents',case when p_slot=0 then s.team_cents else s.athlete_cents end,
 'objectiveTarget',case when p_slot=0 then case s.days when 30 then 2 when 60 then 4 else 6 end else case s.days when 30 then 3 when 60 then 5 else 8 end end,'objectiveBonusCents',(case when p_slot=0 then s.team_cents else s.athlete_cents end)/2,
 'minLevel',s.athlete_level,'minMatches',s.athlete_matches,'minReputation',s.team_reputation,'minWins',s.team_wins,
 'giftId',g.gear_id,'giftValueCents',coalesce(g.price_cents,0),
 'renewal',exists(select 1 from endzone_private.endzone_sponsor_contracts c where c.user_id=u and c.subject_slot=p_slot and c.brand=s.brand),
 'eligible',not active
 and (case when p_slot=0 then f.reputation>=s.team_reputation and f.wins+cpu_wins>=s.team_wins else a.level>=s.athlete_level and matches>=s.athlete_matches end)
 and s.remaining_cents>=case when p_slot=0 then s.team_cents+s.team_cents/2 else s.athlete_cents+s.athlete_cents/2+coalesce(g.price_cents,0) end) order by s.athlete_level,s.brand),'[]'::jsonb) into offers
 from endzone_private.endzone_sponsor_programs s
 left join lateral (select e.gear_id,e.price_cents from endzone_private.endzone_equipment_catalog e where p_slot<>0 and e.gear_id=any(s.gift_ids) and e.min_level<=a.level and a.position=any(e.positions)
 and not exists(select 1 from endzone_private.endzone_equipment_inventory i where i.user_id=u and i.athlete_slot=p_slot and i.gear_id=e.gear_id)
 order by e.price_cents desc,e.gear_id limit 1) g on true;
 select coalesce(jsonb_agg(jsonb_build_object('contractId',c.contract_id,'brand',c.brand,'cashCents',c.signing_cents,'giftId',c.gift_id,'startsAt',c.starts_at,'endsAt',c.ends_at,'active',c.ends_at>now(),'objectiveTarget',c.objective_target,'objectiveProgress',c.objective_progress,'objectiveBonusCents',c.objective_bonus_cents,'reserveReleased',c.reserve_released_at is not null,'objectivePaid',exists(select 1 from endzone_private.endzone_sponsor_bonus_payments p where p.contract_id=c.contract_id)) order by c.starts_at desc),'[]'::jsonb) into contracts
 from endzone_private.endzone_sponsor_contracts c where c.user_id=u and c.subject_slot=p_slot;
 return jsonb_build_object('offers',offers,'contracts',contracts,'level',a.level,'matches',matches,'reputation',f.reputation,'wins',f.wins+cpu_wins,'coachWins',f.wins,'cpuWins',case when p_slot=0 then cpu_wins end);
end$function$
;
CREATE OR REPLACE FUNCTION endzone_private.endzone_maintain_sponsor_subject(p_slot integer)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare u uuid:=endzone_private.recruitment_account(); c endzone_private.endzone_sponsor_contracts%rowtype; balance bigint; payment uuid; earned_match uuid; changes int:=0;
begin
 if p_slot is null or p_slot not between 0 and 3 then raise exception 'INVALID_SPONSOR_SUBJECT';end if;
 if p_slot=0 then perform user_id from public.endzone_franchises where user_id=u for update;
 else perform user_id from public.endzone_athletes where user_id=u and slot=p_slot for update;end if;
 if not found then raise exception 'SPONSOR_SUBJECT_REQUIRED';end if;
 perform brand from endzone_private.endzone_sponsor_programs order by brand for update;
 for c in select s.* from endzone_private.endzone_sponsor_contracts s where s.user_id=u and s.subject_slot=p_slot
 and s.objective_target>0 and s.reserve_released_at is null
 and not exists(select 1 from endzone_private.endzone_sponsor_bonus_payments p where p.contract_id=s.contract_id)
 and (s.ends_at<=now() or s.objective_progress=s.objective_target)
 order by s.contract_id for update of s loop
  if c.objective_progress<c.objective_target then
   -- Expired incomplete contract: return reserved objective amount once.
   update endzone_private.endzone_sponsor_programs set remaining_cents=remaining_cents+c.objective_bonus_cents where brand=c.brand;
   update endzone_private.endzone_sponsor_contracts set reserve_released_at=clock_timestamp() where contract_id=c.contract_id;
   changes:=changes+1;
  else
   -- An earned but unpaid objective remains reserved even after expiry.
   select m.match_id into earned_match from endzone_private.endzone_sponsor_objective_matches m
   left join endzone_private.endzone_registered_match_receipts r on r.match_id=m.match_id
   left join endzone_private.endzone_cpu_matches k on k.match_id=m.match_id
   where m.contract_id=c.contract_id order by coalesce(r.settled_at,k.closed_at) desc nulls last,m.match_id desc limit 1;
   if earned_match is null then continue;end if;
   if p_slot=0 then select balance_cents into balance from public.endzone_franchises where user_id=u;
   else select wallet_cents into balance from public.endzone_athletes where user_id=u and slot=p_slot;end if;
   if balance is null or balance>9007199254740991-c.objective_bonus_cents then continue;end if;
   balance:=balance+c.objective_bonus_cents;payment:=gen_random_uuid();
   insert into endzone_private.endzone_sponsor_bonus_payments(contract_id,payment_id,match_id,amount_cents,balance_after_cents)
   values(c.contract_id,payment,earned_match,c.objective_bonus_cents,balance);
   if p_slot=0 then
    update public.endzone_franchises set balance_cents=balance where user_id=u;
    insert into public.endzone_financial_ledger(user_id,entry_id,kind,amount_cents,balance_after_cents) values(u,payment,'sponsorship_income',c.objective_bonus_cents,balance);
   else update public.endzone_athletes set wallet_cents=balance where user_id=u and slot=p_slot;end if;
   changes:=changes+1;
  end if;
 end loop;
 return changes;
end$function$
;
CREATE OR REPLACE FUNCTION endzone_private.endzone_match_rewards(p_match uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare u uuid:=endzone_private.recruitment_account();m endzone_private.endzone_cpu_matches%rowtype;r endzone_private.endzone_match_rosters%rowtype;
 side text;sc jsonb;fr record;players jsonb;
begin
 if p_match is null then raise exception 'MATCH_REQUIRED';end if;
 select * into m from endzone_private.endzone_cpu_matches where match_id=p_match and coach_user=u;
 if found then
  if m.status<>'settled' then return jsonb_build_object('status',case when m.status='aborted' then 'aborted' else 'pending' end);end if;
  sc:=m.final->'score';
  select coalesce(jsonb_agg(jsonb_build_object('name',coalesce(s->>'aiName',a.name,s->>'position'),'position',s->>'position','plays',(p->>'plays')::int,'xp',(p->>'xp')::int)
    order by (p->>'xp')::int desc,(p->>'plays')::int desc,s->>'position'),'[]'::jsonb) into players
  from jsonb_array_elements(m.results->'players') p
  join jsonb_array_elements(m.snapshot->'home') s on s->>'id'=p->>'id'
  left join public.endzone_athletes a on a.user_id=(s->>'athleteUser')::uuid and a.slot=(s->>'athleteSlot')::int
  where p->>'team'='home';
  return jsonb_build_object('status','settled','kind','cpu','opponent',(select name from endzone_private.endzone_cpu_teams where team_id=m.team_id),
   'score',jsonb_build_object('you',(sc->>'home')::int,'them',(sc->>'away')::int),'noContest',coalesce((m.final->>'medicalNoContest')::boolean,false),
   'coachXp',coalesce((m.results->>'coachXp')::int,0),'franchiseXp',coalesce((m.results->>'franchiseXp')::int,0),'cashCents',coalesce((select sum(l.amount_cents) from public.endzone_financial_ledger l where l.user_id=u and l.entry_id=p_match and l.kind in('match_income','ticket_income')),0)::bigint,'players',players);
 end if;
 select * into r from endzone_private.endzone_match_rosters where match_id=p_match and u in(home_user,away_user);
 if not found then raise exception 'MATCH_REQUIRED';end if;
 side:=case when r.home_user=u then 'home' else 'away' end;
 select final_match->'score' into sc from endzone_private.endzone_registered_match_receipts where match_id=p_match;
 if not found then return jsonb_build_object('status',case when r.status='aborted' then 'aborted' else 'pending' end);end if;
 select coach_xp,franchise_xp into fr from public.endzone_franchise_results where user_id=u and match_id=p_match;
 select coalesce(jsonb_agg(jsonb_build_object('name',coalesce(s->>'aiName',a.name,s->>'position'),'position',s->>'position','plays',x.plays,'xp',x.xp_awarded)
   order by x.xp_awarded desc,x.plays desc,s->>'position'),'[]'::jsonb) into players
 from endzone_private.endzone_match_player_receipts x
 join jsonb_array_elements(r.snapshot->side) s on s->>'id'=x.player_id
 left join public.endzone_athletes a on a.user_id=(s->>'athleteUser')::uuid and a.slot=(s->>'athleteSlot')::int
 where x.match_id=p_match and x.team=side;
 return jsonb_build_object('status','settled','kind','coach','opponent',(select name from public.endzone_franchises where user_id=case when side='home' then r.away_user else r.home_user end),
  'score',jsonb_build_object('you',(sc->>side)::int,'them',(sc->>case when side='home' then 'away' else 'home' end)::int),
  'noContest',coalesce((select (final_match->>'medicalNoContest')::boolean from endzone_private.endzone_registered_match_receipts where match_id=p_match),false),
  'coachXp',coalesce(fr.coach_xp,0),'franchiseXp',coalesce(fr.franchise_xp,0),'cashCents',coalesce((select sum(l.amount_cents) from public.endzone_financial_ledger l where l.user_id=u and l.entry_id=p_match and l.kind in('match_income','ticket_income')),0)::bigint,'players',players);
end$function$
;

revoke all on function endzone_private.endzone_match_pay_cents(int,int,boolean),endzone_private.endzone_cpu_result_counts(jsonb),endzone_private.endzone_cpu_match_wins(uuid),
 endzone_private.endzone_pay_cpu_match(uuid),endzone_private.endzone_sponsor_match_exists(),endzone_private.endzone_cpu_match_income() from public,anon,authenticated;

-- Pay for the matches already played, oldest first.
do $$declare x record;begin
 for x in select match_id from endzone_private.endzone_cpu_matches where status='settled' order by closed_at,match_id loop perform endzone_private.endzone_pay_cpu_match(x.match_id);end loop;
end$$;
commit;
