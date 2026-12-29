-- Step 122: any play counts as playing. Since the clock runs between plays (Step 121) a match has about 66 plays
-- instead of 218, and the fixed 5-play minimum shut out punters almost always and kickers in over a third of matches.
-- Only that number changes (5 -> 1) in the seven functions that use it: morale, evolving traits, learned behavior,
-- talk topics, the bench streak, team chemistry and sponsor objectives. Everything else is the text already in place.
-- No table or data change; "create or replace" keeps owner, grants and triggers.
-- Mirrors shared/playingTime.ts. Apply together with the server code: settlement rejects a match when the server and
-- endzone_next_behavior disagree.
begin;
create or replace function endzone_private.endzone_next_morale(p_prior int,p_result text,p_plays int,p_culture int default 0) returns int
language sql immutable set search_path='' as $$
 select greatest(0,least(100,m+case when m>70 then -1 when m<70 then 1 else 0 end)) from
 (select p_prior+case p_result when 'win' then 4 when 'loss' then -3+greatest(0,least(3,p_culture)) else 0 end
  +case when p_result='none' then 0 when p_plays>=1 then 1 when p_plays=0 then -1 else 0 end m) x
$$;
create or replace function endzone_private.endzone_next_trait_record(r endzone_private.endzone_trait_records,e jsonb,result text,p_mentor int default 0) returns endzone_private.endzone_trait_records
language plpgsql immutable set search_path='' as $$
declare personal int:=(e->>'personalFlags')::int;deliberate int:=(e->>'deliberateFlags')::int;dq boolean:=(e->>'disqualified')::boolean;clean boolean;
 hothead boolean;troublemaker boolean;professional boolean;resilient boolean;selfish_trait boolean;forced int:=coalesce((e->>'forcedThrows')::int,0);
begin
 if result='none' or (e->>'plays')::int<1 then return r;end if;
 clean:=personal=0 and deliberate=0 and not dq;
 r.heat:=round(r.heat*(0.8-0.05*greatest(0,least(3,p_mentor)))+personal*3+deliberate*4+(case when dq then 8 else 0 end),2);
 r.dq_score:=round(r.dq_score*0.85+dq::int,2);
 r.clean_streak:=case when clean then r.clean_streak+1 else 0 end;
 r.clean_losses:=case when not clean then 0 else r.clean_losses+(result='loss')::int end;
 hothead:=r.heat>=10 or ('Hothead'=any(r.traits) and r.heat>=5);
 troublemaker:=r.dq_score>=1.6 or ('Troublemaker'=any(r.traits) and r.dq_score>=0.8);
 r.selfish:=round(r.selfish*0.8+forced,2);
 selfish_trait:=r.selfish>=3 or ('Selfish'=any(r.traits) and r.selfish>=1.5);
 professional:=not hothead and not selfish_trait and (r.clean_streak>=10 or ('Professional'=any(r.traits) and r.clean_streak>0));
 resilient:=r.clean_losses>=3 or ('Resilient'=any(r.traits) and clean);
 r.traits:=array_remove(array[case when professional then 'Professional' end,case when resilient then 'Resilient' end,case when hothead then 'Hothead' end,case when troublemaker then 'Troublemaker' end,case when selfish_trait then 'Selfish' end],null);
 r.matches:=r.matches+1;
 return r;
end$$;
create or replace function endzone_private.endzone_next_behavior(old_p jsonb,e jsonb,played int) returns jsonb
language plpgsql immutable set search_path='' as $$
declare f int;personal int;deliberate int;matched int;clean boolean;composed boolean;
begin
 if jsonb_typeof(e) is distinct from 'object' or jsonb_typeof(e->'disqualified') is distinct from 'boolean'
 or exists(select 1 from unnest(array['plays','flags','personalFlags','deliberateFlags']) k where jsonb_typeof(e->k) is distinct from 'number' or not coalesce((e->>k)~'^[0-9]{1,7}$',false))
 then raise exception 'INVALID_BEHAVIOR_EVIDENCE';end if;
 f:=(e->>'flags')::int;personal:=(e->>'personalFlags')::int;deliberate:=(e->>'deliberateFlags')::int;
 if (e->>'plays')::int<>played or f>played*2 or personal>f or deliberate>f then raise exception 'INVALID_BEHAVIOR_EVIDENCE';end if;
 if played<1 then return old_p;end if;
 clean:=personal=0 and deliberate=0 and not (e->>'disqualified')::boolean;
 composed:=clean and f<=played/10;
 matched:=least(999999,(old_p->>'matches')::int+1);
 return jsonb_build_object('matches',matched,'professionalism',least(100,(old_p->>'professionalism')::int+clean::int),
 'disciplineBonus',least(10,(old_p->>'disciplineBonus')::int+(composed and matched<>(old_p->>'matches')::int and matched%3=0)::int),
 'composureBonus',least(10,(old_p->>'composureBonus')::int+(clean and matched<>(old_p->>'matches')::int and matched%4=0)::int));
end$$;
create or replace function endzone_private.endzone_talk_topics(p_plays int,p_personal int,p_deliberate int,p_dq boolean,p_result text) returns text[]
language sql immutable set search_path='' as $$
 select array_remove(array[
  case when p_plays>=1 and not (p_personal>0 or p_deliberate>0 or p_dq) then 'praise' end,
  case when p_personal>0 or p_deliberate>0 or p_dq then 'conduct' end,
  case when p_plays<1 then 'playing-time' end,
  case when p_result='loss' and p_plays>=1 then 'defeat' end],null)
$$;
create or replace function endzone_private.endzone_bench_streak_after_receipt() returns trigger
language plpgsql security definer set search_path='' as $$
declare ident uuid;fm jsonb;s int;nm text;pos text;
begin
 if new.player_kind<>'ai' then return null;end if;
 select identity_id into ident from endzone_private.endzone_ai_sponsor_profiles where coach_user=new.user_id and roster_slot=new.slot;
 if ident is null then return null;end if;
 select final_match into fm from endzone_private.endzone_registered_match_receipts where match_id=new.match_id;
 if coalesce((fm->>'medicalNoContest')::boolean,false) then return null;end if;
 insert into endzone_private.endzone_ai_bench_streaks(identity_id,streak,last_match) values(ident,0,new.match_id)
 on conflict(identity_id) do nothing;
 update endzone_private.endzone_ai_bench_streaks set streak=case when new.plays<1 then streak+1 else 0 end,last_match=new.match_id
  where identity_id=ident returning streak into s;
 if s=2 and (endzone_private.endzone_player_personality('ai',new.user_id,new.slot)->>'ambition')::int>=80 then
  update endzone_private.endzone_morale set morale=greatest(0,morale-2) where player_kind='ai' and user_id=ident and slot=0;
  select name,position into nm,pos from public.endzone_roster_players where user_id=new.user_id and slot=new.slot;
  perform endzone_private.endzone_emit_career_notification(new.user_id,'playing-time:'||ident||':'||new.match_id,'playing_time_complaint',
   jsonb_build_object('name',nm,'position',pos,'slot',new.slot,'matches',2));
 end if;
 return null;
end$$;
create or replace function endzone_private.endzone_chemistry_after_receipt() returns trigger
language plpgsql security definer set search_path='' as $$
declare r endzone_private.endzone_match_rosters%rowtype;side text;coach uuid;core text[];leaders int;disruptors int;mine int;theirs int;result text;
 c endzone_private.endzone_team_chemistry%rowtype;shared int;
begin
 if coalesce((new.final_match->>'medicalNoContest')::boolean,false) then return null;end if;
 select * into r from endzone_private.endzone_match_rosters where match_id=new.match_id;
 if not found then return null;end if;
 for side in select unnest(array['home','away']) loop
  coach:=case side when 'home' then r.home_user else r.away_user end;
  select coalesce(array_agg(q.k order by q.k) filter(where q.k is not null),'{}'),
   count(*) filter(where q.k is not null and (q.pp->>'leadership')::int>=85),
   count(*) filter(where q.k is not null and q.tr&&array['Hothead','Troublemaker','Selfish'])
  into core,leaders,disruptors from (
   select case when kk.k_user is null then null else id.kind||':'||kk.k_user||':'||kk.k_slot end k,
    endzone_private.endzone_player_personality(id.kind,id.u,id.s) pp,endzone_private.endzone_player_traits(id.kind,id.u,id.s) tr
   from jsonb_array_elements(r.snapshot->side) x
   join jsonb_array_elements(new.player_results) p on p->>'id'=x->>'id' and coalesce((p->>'plays')~'^[0-9]{1,6}$',false) and (p->>'plays')::int>=1,
   lateral (select case when x->>'contractId' is not null then 'athlete' else 'ai' end kind,
    coalesce((x->>'athleteUser')::uuid,(x->>'rosterUser')::uuid) u,coalesce((x->>'athleteSlot')::int,(x->>'slot')::int) s) id,
   lateral endzone_private.endzone_morale_key(id.kind,id.u,id.s) kk
  ) q;
  mine:=(new.final_match->'score'->>side)::int;theirs:=(new.final_match->'score'->>case side when 'home' then 'away' else 'home' end)::int;
  result:=case when mine>theirs then 'win' when mine<theirs then 'loss' else 'tie' end;
  insert into endzone_private.endzone_team_chemistry(coach_user) values(coach) on conflict do nothing;
  select * into c from endzone_private.endzone_team_chemistry where coach_user=coach for update;
  select count(*) into shared from unnest(core) k where k=any(c.last_core);
  update endzone_private.endzone_team_chemistry set chemistry=endzone_private.endzone_next_chemistry(c.chemistry,cardinality(core),shared,cardinality(c.last_core)>0,leaders,disruptors,result),
   matches=c.matches+1,last_core=core,last_match=new.match_id,updated_at=clock_timestamp() where coach_user=coach;
 end loop;
 return null;
end$$;
create or replace function endzone_private.endzone_sponsor_match_objectives() returns trigger
language plpgsql security definer set search_path='' as $$
declare receipt endzone_private.endzone_registered_match_receipts%rowtype; c endzone_private.endzone_sponsor_contracts%rowtype;
 winning_user uuid; balance bigint; payment uuid; n int;
begin
 if old.status<>'locked' or new.status<>'settled' then return new;end if;
 select * into receipt from endzone_private.endzone_registered_match_receipts where match_id=new.match_id;
 if not found then return new;end if;
 if receipt.final_match->'medicalNoContest'='true'::jsonb or receipt.final_match ? 'forfeit' then return new;end if;
 winning_user:=case when (receipt.final_match->'score'->>'home')::int>(receipt.final_match->'score'->>'away')::int then new.home_user when (receipt.final_match->'score'->>'away')::int>(receipt.final_match->'score'->>'home')::int then new.away_user else null end;
 for c in select s.* from endzone_private.endzone_sponsor_contracts s
 where s.objective_target>0 and s.objective_progress<s.objective_target and new.captured_at>=s.starts_at and new.closed_at<=s.ends_at
 and ((s.subject_slot=0 and s.user_id=winning_user) or (s.subject_slot>0 and exists(
 select 1 from endzone_private.endzone_match_player_receipts p
 join lateral jsonb_array_elements(receipt.player_results) e on e->>'id'=p.player_id
 where p.match_id=new.match_id and p.player_kind='athlete' and p.user_id=s.user_id and p.slot=s.subject_slot and p.plays>=1
 and e->'behaviorEvidence'->>'personalFlags'='0' and e->'behaviorEvidence'->>'deliberateFlags'='0' and e->'behaviorEvidence'->>'disqualified'='false')))
 order by s.user_id,s.subject_slot,s.contract_id for update of s loop
  insert into endzone_private.endzone_sponsor_objective_matches(contract_id,match_id) values(c.contract_id,new.match_id) on conflict do nothing;
  if not found then continue;end if;
  update endzone_private.endzone_sponsor_contracts set objective_progress=objective_progress+1 where contract_id=c.contract_id returning objective_progress into n;
  if n<>c.objective_target then continue;end if;
  -- Existing settlement already locks all participating athlete and franchise rows.
  -- An overflow must not prevent match settlement; retain earned unpaid objective.
  if c.subject_slot=0 then
   select balance_cents into balance from public.endzone_franchises where user_id=c.user_id;
  else select wallet_cents into balance from public.endzone_athletes where user_id=c.user_id and slot=c.subject_slot;end if;
  if balance is null or balance>9007199254740991-c.objective_bonus_cents then continue;end if;
  balance:=balance+c.objective_bonus_cents;payment:=gen_random_uuid();
  insert into endzone_private.endzone_sponsor_bonus_payments(contract_id,payment_id,match_id,amount_cents,balance_after_cents)
  values(c.contract_id,payment,new.match_id,c.objective_bonus_cents,balance);
  if c.subject_slot=0 then
   update public.endzone_franchises set balance_cents=balance where user_id=c.user_id;
   insert into public.endzone_financial_ledger(user_id,entry_id,kind,amount_cents,balance_after_cents) values(c.user_id,payment,'sponsorship_income',c.objective_bonus_cents,balance);
  else update public.endzone_athletes set wallet_cents=balance where user_id=c.user_id and slot=c.subject_slot;end if;
 end loop;
 return new;
end$$;
commit;
