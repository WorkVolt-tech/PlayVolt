-- Step 134 (owner 2026-12-29). Stage after game-year-staging. Applied to the shared database 2026-12-29 as migration endzone_team_identity ("Apply and push").
-- 1. Team identity: "other than the colors and maybe emblem, nothing else should be modifiable... need way more [emblems].
--    To change name and/or stadium name, coaches should pay a fee". Colours and emblem stay free (40 emblems); the uniform
--    style and stadium look keep what they are; the team name costs $5,000,000 and the stadium name $2,000,000 from the
--    franchise budget. Money reserved for salaries can't be spent, exactly as for facility upgrades.
-- 2. Computer players' real games: "why is the rating showing 0 games?" — the counter only knew coach-vs-coach matches.
--    endzone_player_games() counts every settled match a player took a snap in, computer teams and leagues included.
--    Salaries still use the old counter: showing the games changes no price.
-- 3. Practice results come right after practice when no human athlete is involved; the 12 hours are there for excuses.
begin;
alter table public.endzone_franchises drop constraint endzone_franchises_emblem_check,
 add constraint endzone_franchises_emblem_check check(emblem in('shield','bolt','star','wing','football','crown','flame','sun','moon','mountain','wave','anchor','swords','axe','hammer','trident','arrow','target','diamond','spade','clover','gear','rocket','comet','snowflake','tornado','compass','horseshoe','key','tree','paw','claw','bull','ram','wolf','bear','cat','fox','shark','eagle'));
alter table public.endzone_financial_ledger drop constraint endzone_financial_ledger_signed_amount,
 add constraint endzone_financial_ledger_signed_amount check((kind in ('opening_balance','trade_income','sponsorship_income','ticket_income','prize_income') and amount_cents>=0) or (kind in ('signing_bonus','salary','severance','trade_expense','staff_contract','facility_upgrade','rename_fee') and amount_cents<=0));
create table endzone_private.endzone_rename_receipts(
 request_id uuid primary key,user_id uuid not null references public.endzone_franchises(user_id) on delete cascade,
 kind text not null check(kind in('team','stadium')),old_name text not null,new_name text not null,cost_cents bigint not null check(cost_cents>0),
 revision bigint not null,created_at timestamptz not null default clock_timestamp()
);
create index endzone_rename_receipts_user on endzone_private.endzone_rename_receipts(user_id);
alter table endzone_private.endzone_rename_receipts enable row level security;
revoke all on endzone_private.endzone_rename_receipts from public,anon,authenticated;
create function endzone_private.endzone_rename_price(p_kind text) returns bigint language sql immutable set search_path='' as $$
 select case p_kind when 'team' then 500000000 when 'stadium' then 200000000 end::bigint$$;
-- What the coach may spend: the balance less money already promised to players.
create function endzone_private.endzone_free_budget(p_user uuid) returns bigint language sql stable security definer set search_path='' as $$
 select f.balance_cents-coalesce((select sum(c.reserved_cents+coalesce(c.original_ai_salary_cents,0)) from endzone_private.endzone_contracts c where c.coach_user=p_user and c.closed_at is null),0)::bigint
  -coalesce((select sum(p.salary_cents) from public.endzone_roster_players p where p.user_id=p_user and not exists(select 1 from endzone_private.endzone_contracts c where c.coach_user=p_user and c.roster_slot=p.slot and c.closed_at is null)),0)::bigint
 from public.endzone_franchises f where f.user_id=p_user$$;
create function endzone_private.endzone_rename_quote() returns jsonb language plpgsql stable security definer set search_path='' as $$
declare u uuid:=auth.uid();
begin
 if u is null or coalesce(auth.jwt()->>'is_anonymous','false')='true' or not exists(select 1 from public.endzone_franchises where user_id=u) then raise exception 'COACH_REQUIRED';end if;
 return jsonb_build_object('teamCents',endzone_private.endzone_rename_price('team'),'stadiumCents',endzone_private.endzone_rename_price('stadium'),'availableCents',greatest(0,endzone_private.endzone_free_budget(u)));
end$$;
create function endzone_private.endzone_rename_franchise(p_request uuid,p_kind text,p_name text,p_price bigint) returns bigint language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid();f public.endzone_franchises%rowtype;prior endzone_private.endzone_rename_receipts%rowtype;cost bigint;wanted text:=trim(p_name);old text;
begin
 if u is null or coalesce(auth.jwt()->>'is_anonymous','false')='true' then raise exception 'COACH_REQUIRED';end if;
 if p_request is null or p_kind is null or p_kind not in('team','stadium') or p_price is null then raise exception 'INVALID_RENAME';end if;
 if wanted is null or char_length(wanted) not between 2 and 40 or wanted ~ '[[:cntrl:]]' then raise exception 'INVALID_NAME';end if;
 select * into f from public.endzone_franchises where user_id=u for update;
 if not found then raise exception 'COACH_REQUIRED';end if;
 select * into prior from endzone_private.endzone_rename_receipts where request_id=p_request;
 if found then
  if prior.user_id<>u or prior.kind<>p_kind or prior.new_name<>wanted then raise exception 'REQUEST_CONFLICT';end if;
  return prior.revision;
 end if;
 old:=case p_kind when 'team' then f.name else f.stadium_name end;
 if old=wanted then raise exception 'SAME_NAME';end if;
 cost:=endzone_private.endzone_rename_price(p_kind);
 -- The coach pays the price that was on the screen, or nothing.
 if cost<>p_price then raise exception 'PRICE_CHANGED';end if;
 if endzone_private.endzone_free_budget(u)<cost then raise exception 'INSUFFICIENT_OPERATING_BUDGET';end if;
 update public.endzone_franchises set name=case when p_kind='team' then wanted else name end,stadium_name=case when p_kind='stadium' then wanted else stadium_name end,balance_cents=balance_cents-cost,branding_revision=branding_revision+1 where user_id=u;
 insert into endzone_private.endzone_rename_receipts(request_id,user_id,kind,old_name,new_name,cost_cents,revision) values(p_request,u,p_kind,old,wanted,cost,f.branding_revision+1);
 insert into public.endzone_financial_ledger(user_id,entry_id,kind,amount_cents,balance_after_cents) values(u,p_request,'rename_fee',-cost,f.balance_cents-cost);
 return f.branding_revision+1;
end$$;
create or replace function endzone_private.save_branding(p_revision bigint,p_name text,p_primary text,p_secondary text,p_away text,p_emblem text,p_uniform text,p_stadium text,p_theme text) returns bigint
language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid();f public.endzone_franchises%rowtype;
begin
 if u is null or coalesce(auth.jwt()->>'is_anonymous','false')='true' then raise exception 'ACCOUNT_REQUIRED'; end if;
 if p_revision is null or p_name is null or p_stadium is null then raise exception 'INVALID_NAME';end if;
 if p_primary is null or p_secondary is null or p_away is null or p_primary !~ '^#[0-9a-fA-F]{6}$' or p_secondary !~ '^#[0-9a-fA-F]{6}$' or p_away !~ '^#[0-9a-fA-F]{6}$' then raise exception 'INVALID_COLOR';end if;
 if lower(p_primary)=lower(p_away) then raise exception 'UNIFORM_CONFLICT';end if;
 if p_emblem is null or p_uniform is null or p_theme is null or p_emblem not in('shield','bolt','star','wing','football','crown','flame','sun','moon','mountain','wave','anchor','swords','axe','hammer','trident','arrow','target','diamond','spade','clover','gear','rocket','comet','snowflake','tornado','compass','horseshoe','key','tree','paw','claw','bull','ram','wolf','bear','cat','fox','shark','eagle') then raise exception 'INVALID_PRESET';end if;
 select * into f from public.endzone_franchises where user_id=u for update;
 if not found then raise exception 'FRANCHISE_REQUIRED';end if;
 if f.branding_revision<>p_revision then raise exception 'STALE_BRANDING';end if;
 -- Free changes are the colours and the emblem; names go through endzone_rename_franchise.
 if trim(p_name)<>trim(f.name) or trim(p_stadium)<>trim(f.stadium_name) then raise exception 'RENAME_FEE_REQUIRED';end if;
 if p_uniform<>f.uniform_style or p_theme<>f.stadium_theme then raise exception 'IDENTITY_LOCKED';end if;
 update public.endzone_franchises set color=lower(p_primary),secondary_color=lower(p_secondary),away_color=lower(p_away),emblem=p_emblem,branding_revision=f.branding_revision+1 where user_id=u;
 return f.branding_revision+1;
end$$;
create function endzone_private.endzone_player_games() returns jsonb language sql stable security definer set search_path='' as $$
 with me as (select auth.uid() u where auth.uid() is not null and coalesce(auth.jwt()->>'is_anonymous','false')='false'),
 played as (
  select (s->>'slot')::int slot,s->>'aiName' player,(p->>'plays')::int plays,(p->>'xp')::int xp
  from me join endzone_private.endzone_cpu_matches m on m.coach_user=me.u and m.status='settled'
  cross join lateral jsonb_array_elements(m.snapshot->'home') s join lateral jsonb_array_elements(m.results->'players') p on p->>'id'=s->>'id' and p->>'team'='home'
  where s->>'contractId' is null
  union all
  select x.slot,s->>'aiName',x.plays,x.xp_awarded
  from me join endzone_private.endzone_match_player_receipts x on x.user_id=me.u and x.player_kind='ai' join endzone_private.endzone_match_rosters r on r.match_id=x.match_id
  cross join lateral jsonb_array_elements(r.snapshot->x.team) s where s->>'id'=x.player_id)
 -- A new man in the same roster spot starts from zero: only matches under his own name count.
 select coalesce(jsonb_agg(jsonb_build_object('slot',g.slot,'games',g.games,'snaps',g.snaps,'xp',g.xp) order by g.slot),'[]'::jsonb) from (
  select r.slot,count(*) filter(where p.plays>0) games,sum(p.plays) snaps,sum(p.xp) xp from me join public.endzone_roster_players r on r.user_id=me.u join played p on p.slot=r.slot and p.player=r.name group by r.slot) g$$;
create function endzone_private.endzone_practice_grace(p_practice uuid) returns interval language sql stable security definer set search_path='' as $$
 select case when exists(select 1 from endzone_private.endzone_practice_attendance a where a.practice_id=p.practice_id)
  or exists(select 1 from endzone_private.endzone_contracts c where c.coach_user=p.coach_user and c.closed_at is null) then interval '12 hours' else interval '0' end
 from endzone_private.endzone_practices p where p.practice_id=p_practice$$;
create or replace function endzone_private.endzone_finalize_practices_at(p_coach uuid,p_now timestamptz) returns int
language plpgsql security definer set search_path='' as $$
declare p endzone_private.endzone_practices%rowtype;a record;n int:=0;v_outcome text;trust_delta int;morale_delta int;ku uuid;ks int;
 humans_expected int;humans_attended int;ai_total int;ai_attended int;chem_delta int;counts jsonb;rec endzone_private.endzone_trait_records%rowtype;r record;
begin
 if exists(select 1 from endzone_private.endzone_match_roster_locks where franchise_user=p_coach) then return 0;end if;
 for p in select * from endzone_private.endzone_practices where coach_user=p_coach and status='scheduled' and ends_at+endzone_private.endzone_practice_grace(practice_id)<=p_now order by starts_at for update loop
  -- Humans: only those still under contract with this coach.
  for a in select x.* from endzone_private.endzone_practice_attendance x join endzone_private.endzone_contracts c on c.athlete_user=x.athlete_user and c.athlete_slot=x.athlete_slot and c.coach_user=p_coach and c.closed_at is null
   where x.practice_id=p.practice_id loop
   v_outcome:=case when a.checked_in_at is not null then case when a.checked_in_at<=p.starts_at+interval '30 minutes' then 'punctual' else 'late' end
    when a.response='attending' then 'no-show' when a.response='excused' then 'excused' else 'absent' end;
   update endzone_private.endzone_practice_attendance set outcome=v_outcome where practice_id=p.practice_id and athlete_user=a.athlete_user and athlete_slot=a.athlete_slot;
   morale_delta:=case when v_outcome in('punctual','late') then 1 else 0 end;trust_delta:=case v_outcome when 'punctual' then 1 when 'no-show' then -2 else 0 end;
   if morale_delta<>0 then
    insert into endzone_private.endzone_morale(player_kind,user_id,slot) values('athlete',a.athlete_user,a.athlete_slot) on conflict do nothing;
    update endzone_private.endzone_morale set morale=least(100,morale+morale_delta),updated_at=clock_timestamp() where player_kind='athlete' and user_id=a.athlete_user and slot=a.athlete_slot;
   end if;
   if trust_delta<>0 then
    insert into endzone_private.endzone_coach_relationships(athlete_user,athlete_slot,coach_user,relationship) values(a.athlete_user,a.athlete_slot,p_coach,'{"trust":60,"respect":60,"matches":0}') on conflict do nothing;
    update endzone_private.endzone_coach_relationships set relationship=jsonb_set(relationship,'{trust}',to_jsonb(greatest(0,least(100,(relationship->>'trust')::int+trust_delta))))
     where athlete_user=a.athlete_user and athlete_slot=a.athlete_slot and coach_user=p_coach;
   end if;
   if v_outcome in('punctual','late') and p.focus='discipline' then
    insert into endzone_private.endzone_trait_records(player_kind,user_id,slot) values('athlete',a.athlete_user,a.athlete_slot) on conflict do nothing;
    update endzone_private.endzone_trait_records set heat=greatest(0,heat-1),traits=case when 'Hothead'=any(traits) and greatest(0,heat-1)<5 then array_remove(traits,'Hothead') else traits end
     where player_kind='athlete' and user_id=a.athlete_user and slot=a.athlete_slot;
   end if;
  end loop;
  select count(*) filter(where outcome in('punctual','late','no-show')),count(*) filter(where outcome in('punctual','late')),
   jsonb_build_object('punctual',count(*) filter(where outcome='punctual'),'late',count(*) filter(where outcome='late'),'noShow',count(*) filter(where outcome='no-show'),'excused',count(*) filter(where outcome='excused'))
  into humans_expected,humans_attended,counts from endzone_private.endzone_practice_attendance where practice_id=p.practice_id and outcome is not null;
  -- AI on the roster (not contracted slots) with an identity.
  ai_total:=0;ai_attended:=0;
  for r in select rp.slot,ap.identity_id from public.endzone_roster_players rp join endzone_private.endzone_ai_sponsor_profiles ap on ap.coach_user=p_coach and ap.roster_slot=rp.slot
   where rp.user_id=p_coach and not exists(select 1 from endzone_private.endzone_contracts c where c.coach_user=p_coach and c.roster_slot=rp.slot and c.closed_at is null) loop
   ai_total:=ai_total+1;
   if (endzone_private.endzone_player_personality('ai',p_coach,r.slot)->>'professionalism')::int+(get_byte(decode(md5(r.identity_id::text||':'||p.practice_id::text),'hex'),0)%31)-15>=60 then
    ai_attended:=ai_attended+1;
    insert into endzone_private.endzone_morale(player_kind,user_id,slot) values('ai',r.identity_id,0) on conflict do nothing;
    update endzone_private.endzone_morale set morale=least(100,morale+1),updated_at=clock_timestamp() where player_kind='ai' and user_id=r.identity_id and slot=0;
    if p.focus='discipline' then
     update endzone_private.endzone_trait_records set heat=greatest(0,heat-1),traits=case when 'Hothead'=any(traits) and greatest(0,heat-1)<5 then array_remove(traits,'Hothead') else traits end
      where player_kind='ai' and user_id=r.identity_id and slot=0;
    end if;
   end if;
  end loop;
  chem_delta:=case when humans_expected+ai_total>0 and (humans_attended+ai_attended)*4>=(humans_expected+ai_total)*3 then 1 else 0 end;
  if chem_delta>0 then
   insert into endzone_private.endzone_team_chemistry(coach_user) values(p_coach) on conflict do nothing;
   update endzone_private.endzone_team_chemistry set chemistry=least(100,chemistry+1),updated_at=clock_timestamp() where coach_user=p_coach;
  end if;
  update endzone_private.endzone_practices set status='final',summary=counts||jsonb_build_object('aiAttended',ai_attended,'aiTotal',ai_total,'chemistry',chem_delta) where practice_id=p.practice_id;
  n:=n+1;
 end loop;
 return n;
end$$;
create or replace function endzone_private.endzone_practice_overview_at(p_user uuid,p_now timestamptz) returns jsonb
language plpgsql security definer set search_path='' as $$
declare coaches uuid[];
begin
 if p_user is null then raise exception 'ACCOUNT_REQUIRED';end if;
 select array_agg(distinct x) into coaches from (select p_user x where exists(select 1 from public.endzone_franchises where user_id=p_user)
  union select c.coach_user from endzone_private.endzone_contracts c where c.athlete_user=p_user and c.closed_at is null) q;
 perform endzone_private.endzone_finalize_practices_at(c,p_now) from unnest(coalesce(coaches,'{}')) c;
 return jsonb_build_object('now',p_now,
  'humans',(select count(*) from endzone_private.endzone_contracts c where c.coach_user=p_user and c.closed_at is null),
  'computers',(select count(*) from public.endzone_roster_players r where r.user_id=p_user and not exists(select 1 from endzone_private.endzone_contracts c where c.coach_user=p_user and c.roster_slot=r.slot and c.closed_at is null)),
  'coach',case when exists(select 1 from public.endzone_franchises where user_id=p_user) then coalesce((select jsonb_agg(jsonb_build_object('practiceId',p.practice_id,'startsAt',p.starts_at,'focus',p.focus,'status',p.status,'summary',p.summary,'resultAt',p.ends_at+endzone_private.endzone_practice_grace(p.practice_id),
    'replies',(select jsonb_build_object('attending',count(*) filter(where response='attending'),'excused',count(*) filter(where response='excused'),'checkedIn',count(*) filter(where checked_in_at is not null)) from endzone_private.endzone_practice_attendance x where x.practice_id=p.practice_id)) order by p.starts_at)
   from endzone_private.endzone_practices p where p.coach_user=p_user and p.ends_at>p_now-interval '14 days'),'[]'::jsonb) end,
  'athlete',coalesce((select jsonb_agg(jsonb_build_object('practiceId',p.practice_id,'slot',c.athlete_slot,'name',a.name,'team',f.name,'startsAt',p.starts_at,'focus',p.focus,'status',p.status,
    'response',x.response,'checkedInAt',x.checked_in_at,'outcome',x.outcome) order by p.starts_at,c.athlete_slot)
   from endzone_private.endzone_contracts c join endzone_private.endzone_practices p on p.coach_user=c.coach_user and p.ends_at>p_now-interval '14 days'
   join public.endzone_athletes a on a.user_id=c.athlete_user and a.slot=c.athlete_slot join public.endzone_franchises f on f.user_id=c.coach_user
   left join endzone_private.endzone_practice_attendance x on x.practice_id=p.practice_id and x.athlete_user=c.athlete_user and x.athlete_slot=c.athlete_slot
   where c.athlete_user=p_user and c.closed_at is null),'[]'::jsonb));
end$$;
create function public.endzone_rename_quote() returns jsonb language sql stable security invoker set search_path='' as $$select endzone_private.endzone_rename_quote()$$;
create function public.endzone_rename_franchise(p_request uuid,p_kind text,p_name text,p_price bigint) returns bigint language sql security invoker set search_path='' as $$select endzone_private.endzone_rename_franchise(p_request,p_kind,p_name,p_price)$$;
create function public.endzone_player_games() returns jsonb language sql stable security invoker set search_path='' as $$select endzone_private.endzone_player_games()$$;
revoke all on function endzone_private.endzone_rename_price(text),endzone_private.endzone_free_budget(uuid),endzone_private.endzone_practice_grace(uuid),endzone_private.endzone_rename_quote(),endzone_private.endzone_rename_franchise(uuid,text,text,bigint),endzone_private.endzone_player_games(),
 public.endzone_rename_quote(),public.endzone_rename_franchise(uuid,text,text,bigint),public.endzone_player_games() from public,anon,authenticated;
grant execute on function endzone_private.endzone_rename_quote(),endzone_private.endzone_rename_franchise(uuid,text,text,bigint),endzone_private.endzone_player_games(),
 public.endzone_rename_quote(),public.endzone_rename_franchise(uuid,text,text,bigint),public.endzone_player_games() to authenticated;
do $$begin if exists(select 1 from pg_roles where rolname='service_role') then
 execute 'revoke all on function endzone_private.endzone_rename_price(text),endzone_private.endzone_free_budget(uuid),endzone_private.endzone_practice_grace(uuid),endzone_private.endzone_rename_quote(),endzone_private.endzone_rename_franchise(uuid,text,text,bigint),endzone_private.endzone_player_games() from service_role';
end if;end$$;
commit;
