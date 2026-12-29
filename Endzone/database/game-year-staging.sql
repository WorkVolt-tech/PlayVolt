-- Step 124 (owner 2026-12-29 "Build it with a 14-day year"): the shared game year runs by itself.
-- * One year = 14 real days for everybody. The background runner (every 5 minutes, endzone_runtime_league_advance)
--   opens year 1 on its first run after this migration, closes a year at its end and opens the next one on the same
--   14-day grid. After an outage longer than a year the missed years are skipped: players age one year, not several.
-- * Finished coach-vs-coach league seasons close by themselves: salaries paid, contracts counted down and expired.
--   Each league is separate: one that fails keeps its error in endzone_league_seasons.rollover_error, is retried, and
--   holds the year open for 3 days at most.
-- * A team that cannot pay everyone: real athletes first (from the money reserved for them), then its computer players
--   share what is left, each the same part of his salary. No debt. Before, the whole league stayed stuck.
-- * A league whose rounds do not fit in the rest of the year (less than 8 hours apart, was 15 minutes) cannot start.
--   A league still going at the end of the year is played out, playoffs included (they were cancelled before): one hour
--   per late game before it starts without the coaches.
-- * Computer teams' players age one year; from 38 they may retire, at the same odds as a coach's computer players, and
--   at 41 they always do. A rookie at the team's level takes the place.
-- * Fix: scouted players aged 24 or more could not be signed in the first years (their debut year was before year 1).
-- * public.endzone_game_year(): the current year and its end. Inbox notice "new_year".
begin;
alter table endzone_private.endzone_ai_sponsor_profiles drop constraint endzone_ai_sponsor_profiles_debut_world_year_check,
 add constraint endzone_ai_sponsor_profiles_debut_world_year_check check(debut_world_year>-60);
alter table endzone_private.endzone_league_seasons add column rollover_error text;
alter table endzone_private.endzone_career_notifications
 drop constraint endzone_career_notifications_kind_check,
 add constraint endzone_career_notifications_kind_check check(kind in('application','application_status','contract_offer','offer_status','contract_signed','contract_closed','salary_paid','release_paid','match_invitation','invitation_status','match_result','athlete_match','renewal_offer','renewal_status','trade_completed','ai_payroll','ai_renewal','ai_offer','ai_signed','athlete_retired','ai_retired','gear_offer','gear_offer_status','sponsor_signed','sponsor_bonus','sponsor_expired','lifestyle_signed','season_scheduled','league_replay','league_void','playoff_berth','playoff_missed','playoff_eliminated','league_champion','playing_time_complaint','coach_talk','practice_scheduled','part_ways_request','part_ways_status','draft_open','new_year'));

-- Playoff games may be added after the end of the year; regular games still may not.
CREATE OR REPLACE FUNCTION endzone_private.endzone_guard_world_year_fixture()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare y endzone_private.endzone_world_years%rowtype;
begin
 select w.* into y from endzone_private.endzone_world_years w join endzone_private.endzone_league_seasons s on s.world_year=w.year_no where s.season_id=new.season_id;
 if not found or new.not_before<y.starts_at or (new.playoff_round is null and (y.closed_at is not null or new.not_before>=y.ends_at)) then raise exception 'FIXTURE_OUTSIDE_WORLD_YEAR';end if;
 -- A franchise cannot accumulate multiple official annual seasons inside one world year.
 if exists(select 1 from endzone_private.endzone_season_fixtures f join endzone_private.endzone_league_seasons s using(season_id) where f.season_id<>new.season_id and s.world_year=y.year_no
 and (f.home_user in(new.home_user,new.away_user) or f.away_user in(new.home_user,new.away_user))) then raise exception 'TEAM_WORLD_YEAR_ALREADY_USED';end if;
 return new;
end$function$;
CREATE OR REPLACE FUNCTION endzone_private.endzone_league_fixture_deadline(p_match uuid)
 RETURNS timestamp with time zone
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
 select least(f.not_before+interval '24 hours',
  coalesce((select min(n.not_before) from endzone_private.endzone_season_fixtures n where n.season_id=f.season_id and n.round_no>f.round_no
   and (n.home_user in(f.home_user,f.away_user) or n.away_user in(f.home_user,f.away_user))),'infinity'::timestamptz),
  coalesce((select greatest(y.ends_at,f.not_before+interval '1 hour') from endzone_private.endzone_league_seasons s join endzone_private.endzone_world_years y on y.year_no=s.world_year where s.season_id=f.season_id),'infinity'::timestamptz))
 from endzone_private.endzone_season_fixtures f where f.match_id=p_match
$function$;
CREATE OR REPLACE FUNCTION endzone_private.endzone_advance_league_core(p_league uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare l endzone_private.endzone_leagues%rowtype;s endzone_private.endzone_league_seasons%rowtype;
 field int;teams int;cur int;base int;next_round int;last_round int;n int;i int;w1 uuid;w2 uuid;s1 int;s2 int;mid uuid;
 seeds uuid[];order8 int[]:=array[1,8,4,5,3,6,2,7];order4 int[]:=array[1,4,2,3];pairs int[];
begin
 select * into l from endzone_private.endzone_leagues where league_id=p_league for update;
 if not found then raise exception 'LEAGUE_REQUIRED';end if;
 if l.status<>'started' or l.playoff_status in('complete','skipped') then return;end if;
 select * into s from endzone_private.endzone_league_seasons where season_id=l.season_id;
 select max(round_no) into base from endzone_private.endzone_season_fixtures where season_id=s.season_id and playoff_round is null;
 if l.playoff_status is null then
  -- Every regular-season fixture needs an official (settled, verified) result first.
  if exists(select 1 from endzone_private.endzone_season_fixtures f where f.season_id=s.season_id and f.playoff_round is null and not exists(
   select 1 from endzone_private.endzone_match_rosters r join endzone_private.endzone_registered_match_receipts p using(match_id) where r.match_id=f.match_id and r.status='settled'))
  then return;end if;
  select count(*) into teams from endzone_private.endzone_league_members where league_id=p_league;
  field:=endzone_private.endzone_playoff_size(teams);
  if field<2 then
   update endzone_private.endzone_leagues set playoff_status='skipped' where league_id=p_league;
   return;
  end if;
  select array_agg(team order by seed) into seeds from endzone_private.endzone_league_regular_ranking(s.season_id) where seed<=field;
  pairs:=case field when 8 then order8 when 4 then order4 else array[1,2] end;
  for i in 0..field/2-1 loop
   s1:=pairs[2*i+1];s2:=pairs[2*i+2];mid:=gen_random_uuid();
   insert into endzone_private.endzone_season_fixtures(match_id,season_id,round_no,not_before,home_user,away_user,playoff_round)
   values(mid,s.season_id,base+1,clock_timestamp(),seeds[s1],seeds[s2],1);
   insert into endzone_private.endzone_league_playoff_games(match_id,league_id,playoff_round,slot,home_seed,away_seed) values(mid,p_league,1,i,s1,s2);
  end loop;
  update endzone_private.endzone_leagues set playoff_status='active' where league_id=p_league;
  return;
 end if;
 -- Active: move on once every game of the latest playoff round has a winner.
 select max(playoff_round) into cur from endzone_private.endzone_league_playoff_games where league_id=p_league;
 if exists(select 1 from endzone_private.endzone_league_playoff_games g where g.league_id=p_league and g.playoff_round=cur and endzone_private.endzone_playoff_winner(g.match_id) is null)
 then return;end if;
 select count(*) into n from endzone_private.endzone_league_playoff_games where league_id=p_league and playoff_round=cur;
 if n=1 then
  update endzone_private.endzone_leagues set playoff_status='complete',champion_user=(select endzone_private.endzone_playoff_winner(match_id) from endzone_private.endzone_league_playoff_games where league_id=p_league and playoff_round=cur)
  where league_id=p_league;
  return;
 end if;
 next_round:=cur+1;
 -- After every existing fixture (including any replays), so each team's closing fixture stays unique.
 select max(round_no) into last_round from endzone_private.endzone_season_fixtures where season_id=s.season_id;
 for i in 0..n/2-1 loop
  -- Fixed bracket: winners of adjacent slots meet; the better seed is at home.
  select endzone_private.endzone_playoff_winner(g.match_id),case when endzone_private.endzone_playoff_winner(g.match_id)=f.home_user then g.home_seed else g.away_seed end into w1,s1
  from endzone_private.endzone_league_playoff_games g join endzone_private.endzone_season_fixtures f using(match_id) where g.league_id=p_league and g.playoff_round=cur and g.slot=2*i;
  select endzone_private.endzone_playoff_winner(g.match_id),case when endzone_private.endzone_playoff_winner(g.match_id)=f.home_user then g.home_seed else g.away_seed end into w2,s2
  from endzone_private.endzone_league_playoff_games g join endzone_private.endzone_season_fixtures f using(match_id) where g.league_id=p_league and g.playoff_round=cur and g.slot=2*i+1;
  mid:=gen_random_uuid();
  insert into endzone_private.endzone_season_fixtures(match_id,season_id,round_no,not_before,home_user,away_user,playoff_round)
  values(mid,s.season_id,last_round+1,clock_timestamp(),case when s1<s2 then w1 else w2 end,case when s1<s2 then w2 else w1 end,next_round);
  insert into endzone_private.endzone_league_playoff_games(match_id,league_id,playoff_round,slot,home_seed,away_seed) values(mid,p_league,next_round,i,least(s1,s2),greatest(s1,s2));
 end loop;
 return;
end$function$;
CREATE OR REPLACE FUNCTION endzone_private.endzone_start_league(p_league uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare u uuid:=endzone_private.recruitment_account();l endzone_private.endzone_leagues%rowtype;y endzone_private.endzone_world_years%rowtype;
 teams uuid[];rounds int;gap interval;sid uuid:=gen_random_uuid();fixtures jsonb;started timestamptz:=clock_timestamp();
begin
 select * into l from endzone_private.endzone_leagues where league_id=p_league for update;
 if not found or not exists(select 1 from endzone_private.endzone_league_members where league_id=p_league and user_id=u) then raise exception 'LEAGUE_REQUIRED';end if;
 if l.owner_user<>u then raise exception 'LEAGUE_OWNER_REQUIRED';end if;
 if l.status='started' then return endzone_private.endzone_league_snapshot();end if;
 if l.status<>'open' then raise exception 'LEAGUE_CLOSED';end if;
 select array_agg(user_id order by joined_at,user_id) into teams from endzone_private.endzone_league_members where league_id=p_league;
 if array_length(teams,1)<2 then raise exception 'LEAGUE_TOO_SMALL';end if;
 select * into y from endzone_private.endzone_world_years where closed_at is null;
 if not found or started<y.starts_at or started>=y.ends_at then raise exception 'WORLD_YEAR_NOT_OPEN';end if;
 rounds:=(select max(round_no) from endzone_private.endzone_round_robin(teams,l.format='double'));
 -- At most one round per day; squeeze into the rest of the world year, never below 8 hours.
 -- Time is reserved for the playoff rounds (log2 of the playoff field) after the regular season.
 gap:=least(interval '1 day',(y.ends_at-started-interval '1 minute')/greatest(rounds+(ln(endzone_private.endzone_playoff_size(array_length(teams,1)))/ln(2))::int,1));
 if gap<interval '8 hours' then raise exception 'SEASON_WINDOW_TOO_SHORT';end if;
 select jsonb_agg(jsonb_build_object('matchId',gen_random_uuid(),'round',g.round_no,'notBefore',started+(g.round_no-1)*gap,'homeUser',g.home,'awayUser',g.away) order by g.round_no,g.home)
 into fixtures from endzone_private.endzone_round_robin(teams,l.format='double') g;
 perform endzone_private.endzone_create_league_season(sid,l.name,fixtures);
 update endzone_private.endzone_leagues set status='started',season_id=sid,started_at=started where league_id=p_league;
 return endzone_private.endzone_league_snapshot();
end$function$;

-- Guaranteed salaries come from the money reserved for them, so the computer payroll no longer blocks them.
CREATE OR REPLACE FUNCTION endzone_private.endzone_pay_contract(p_contract uuid, p_installment integer)
 RETURNS bigint
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare c endzone_private.endzone_contracts%rowtype; athlete public.endzone_athletes%rowtype; f public.endzone_franchises%rowtype; prior endzone_private.endzone_contract_payments%rowtype;
 amount bigint;other_reserves bigint;ai_payroll bigint;next_wallet bigint;next_balance bigint;pay_id uuid:=gen_random_uuid();
begin
 if p_contract is null or p_installment is null or p_installment not between 0 and 5 then raise exception 'INVALID_PAYMENT';end if;
 select * into c from endzone_private.endzone_contracts where contract_id=p_contract;
 if not found then raise exception 'CONTRACT_REQUIRED';end if;
 -- Same athlete -> franchise lock ordering as signing.
 select * into athlete from public.endzone_athletes where user_id=c.athlete_user and slot=c.athlete_slot for update;
 if not found then raise exception 'ATHLETE_REQUIRED';end if;
 select * into c from endzone_private.endzone_contracts where contract_id=p_contract;
 if not found then raise exception 'CONTRACT_REQUIRED';end if;
 select * into f from public.endzone_franchises where user_id=c.coach_user for update;
 if not found then raise exception 'TEAM_REQUIRED';end if;
 select * into c from endzone_private.endzone_contracts where contract_id=p_contract for update;
 if not found then raise exception 'CONTRACT_REQUIRED';end if;
 select * into prior from endzone_private.endzone_contract_payments where contract_id=p_contract and installment=p_installment;
 if found then return prior.amount_cents;end if;
 if c.closed_at is not null then raise exception 'CONTRACT_CLOSED';end if;
 if p_installment>0 and not exists(select 1 from endzone_private.endzone_contract_season_receipts r where r.contract_id=p_contract and r.installment=p_installment) then raise exception 'SEASON_RECEIPT_REQUIRED';end if;
 if p_installment=0 then
  if c.bonus_paid then raise exception 'PAYMENT_HISTORY_MISMATCH';end if;
  amount:=c.bonus_cents;
 else
  if not c.bonus_paid or p_installment<>c.paid_seasons+1 or p_installment>c.seasons then raise exception 'INSTALLMENT_NOT_DUE';end if;
  amount:=c.salary_cents;
 end if;
 select coalesce(sum(reserved_cents),0) into other_reserves from endzone_private.endzone_contracts where coach_user=c.coach_user;
 select coalesce(sum(p.salary_cents),0) into ai_payroll from public.endzone_roster_players p where p.user_id=c.coach_user and not exists(select 1 from endzone_private.endzone_contracts x where x.coach_user=p.user_id and x.roster_slot=p.slot and x.closed_at is null);
 if c.reserved_cents<amount or f.balance_cents<other_reserves+(case when p_installment=0 then ai_payroll else 0 end) or f.balance_cents<amount then raise exception 'INSUFFICIENT_RESERVED_CASH';end if;
 next_wallet:=athlete.wallet_cents+amount;next_balance:=f.balance_cents-amount;
 if next_wallet>9007199254740991 then raise exception 'WALLET_LIMIT';end if;
 update public.endzone_athletes set wallet_cents=next_wallet where user_id=c.athlete_user and slot=c.athlete_slot;
 update public.endzone_franchises set balance_cents=next_balance where user_id=c.coach_user;
 update endzone_private.endzone_contracts set reserved_cents=reserved_cents-amount,bonus_paid=(bonus_paid or p_installment=0),paid_seasons=case when p_installment=0 then paid_seasons else p_installment end where contract_id=p_contract;
 insert into endzone_private.endzone_contract_payments(contract_id,installment,payment_id,amount_cents,wallet_after_cents,franchise_after_cents,payer_user) values(p_contract,p_installment,pay_id,amount,next_wallet,next_balance,c.coach_user);
 insert into public.endzone_financial_ledger(user_id,entry_id,kind,amount_cents,balance_after_cents) values(c.coach_user,pay_id,case when p_installment=0 then 'signing_bonus' else 'salary' end,-amount,next_balance);
 return amount;
end$function$;
CREATE OR REPLACE FUNCTION endzone_private.endzone_complete_ai_payroll(p_coach uuid, p_season uuid, p_closing_match uuid)
 RETURNS bigint
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare f public.endzone_franchises%rowtype;prior endzone_private.endzone_ai_payroll_seasons%rowtype;
 m endzone_private.endzone_match_rosters%rowtype;r public.endzone_roster_players%rowtype;a endzone_private.endzone_ai_sponsor_profiles%rowtype;
 total bigint;reserves bigint;owed bigint;amount bigint;paid bigint:=0;remaining bigint;next_wallet bigint;pay_id uuid;
begin
 if p_coach is null or p_season is null or p_closing_match is null then raise exception 'INVALID_SEASON_RECEIPT';end if;
 select * into f from public.endzone_franchises where user_id=p_coach for update;
 if not found then raise exception 'TEAM_REQUIRED';end if;
 select * into prior from endzone_private.endzone_ai_payroll_seasons where coach_user=p_coach and season_id=p_season;
 if found then
  if prior.closing_match_id<>p_closing_match then raise exception 'SEASON_RECEIPT_CONFLICT';end if;
  return prior.total_cents;
 end if;
 if exists(select 1 from endzone_private.endzone_ai_payroll_seasons where coach_user=p_coach and closing_match_id=p_closing_match) then raise exception 'SEASON_ALREADY_USED';end if;
 if exists(select 1 from endzone_private.endzone_match_roster_locks where franchise_user=p_coach) then raise exception 'ROSTER_LOCKED';end if;
 select * into m from endzone_private.endzone_match_rosters where match_id=p_closing_match and status='settled' and p_coach in(home_user,away_user);
 if not found or not exists(select 1 from endzone_private.endzone_registered_match_receipts where match_id=p_closing_match) or not exists(select 1 from endzone_private.endzone_career_settlements where match_id=p_closing_match and p_coach in(home_user,away_user)) then raise exception 'CLOSING_MATCH_REQUIRED';end if;
 -- Calendar authority must call at rollover before roster changes. No client grant.
 select coalesce(sum(p.salary_cents),0) into owed from public.endzone_roster_players p
 where p.user_id=p_coach and not exists(select 1 from endzone_private.endzone_contracts c where c.coach_user=p.user_id and c.roster_slot=p.slot and c.closed_at is null);
 select coalesce(sum(reserved_cents),0) into reserves from endzone_private.endzone_contracts where coach_user=p_coach and closed_at is null;
 -- Step 124: money reserved for real athletes stays untouched; a short team pays every computer player the same part.
 total:=greatest(0,least(owed,f.balance_cents-reserves));
 if total<owed then select coalesce(sum(floor(p.salary_cents::numeric*total/owed)),0)::bigint into total from public.endzone_roster_players p
  where p.user_id=p_coach and not exists(select 1 from endzone_private.endzone_contracts c where c.coach_user=p.user_id and c.roster_slot=p.slot and c.closed_at is null);
 end if;
 insert into endzone_private.endzone_ai_payroll_seasons(coach_user,season_id,closing_match_id,total_cents) values(p_coach,p_season,p_closing_match,total);
 remaining:=f.balance_cents;
 for r in select p.* from public.endzone_roster_players p where p.user_id=p_coach and not exists(select 1 from endzone_private.endzone_contracts c where c.coach_user=p.user_id and c.roster_slot=p.slot and c.closed_at is null) order by p.slot for update loop
  insert into endzone_private.endzone_ai_sponsor_profiles(coach_user,roster_slot) values(p_coach,r.slot) on conflict do nothing;
  select * into a from endzone_private.endzone_ai_sponsor_profiles where coach_user=p_coach and roster_slot=r.slot for update;
  amount:=case when total=owed then r.salary_cents else floor(r.salary_cents::numeric*greatest(0,f.balance_cents-reserves)/owed)::bigint end;
  if amount=0 then continue;end if;
  if a.wallet_cents>9007199254740991-amount then raise exception 'WALLET_LIMIT';end if;
  next_wallet:=a.wallet_cents+amount;remaining:=remaining-amount;paid:=paid+amount;pay_id:=gen_random_uuid();
  update endzone_private.endzone_ai_sponsor_profiles set wallet_cents=next_wallet where identity_id=a.identity_id;
  insert into endzone_private.endzone_ai_salary_payments(payment_id,coach_user,season_id,identity_id,roster_slot,amount_cents,wallet_after_cents,franchise_after_cents)
  values(pay_id,p_coach,p_season,a.identity_id,r.slot,amount,next_wallet,remaining);
  insert into public.endzone_financial_ledger(user_id,entry_id,kind,amount_cents,balance_after_cents) values(p_coach,pay_id,'salary',-amount,remaining);
 end loop;
 if paid<>total or remaining<>f.balance_cents-total then raise exception 'PAYROLL_TOTAL_MISMATCH';end if;
 update public.endzone_franchises set balance_cents=remaining where user_id=p_coach;
 return total;
end$function$;

-- A completed contract always ends; a team left over its cap or short of cash just cannot sign anyone new.
CREATE OR REPLACE FUNCTION endzone_private.endzone_expire_contract(p_contract uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare c endzone_private.endzone_contracts%rowtype;f public.endzone_franchises%rowtype;r public.endzone_roster_players%rowtype;
begin
 select * into c from endzone_private.endzone_contracts where contract_id=p_contract;
 if not found then raise exception 'CONTRACT_REQUIRED';end if;
 perform 1 from public.endzone_athletes where user_id=c.athlete_user and slot=c.athlete_slot for update;
 if not found then raise exception 'ATHLETE_REQUIRED';end if;
 select * into c from endzone_private.endzone_contracts where contract_id=p_contract;
 if c.closed_at is not null then return false;end if;
 if not c.bonus_paid or c.paid_seasons<>c.seasons or c.reserved_cents<>0 or not exists(select 1 from endzone_private.endzone_contract_season_receipts where contract_id=p_contract and installment=c.seasons) then raise exception 'CONTRACT_NOT_COMPLETED';end if;
 -- Close competing, stale applications before locking franchise; athlete lock prevents
 -- a new application/signing from racing this transition.
 update endzone_private.endzone_applications set status='withdrawn',resolved_at=now() where athlete_user=c.athlete_user and athlete_slot=c.athlete_slot and status='pending';
 select * into f from public.endzone_franchises where user_id=c.coach_user for update;
 if not found then raise exception 'TEAM_REQUIRED';end if;
 select * into c from endzone_private.endzone_contracts where contract_id=p_contract for update;
 select * into r from public.endzone_roster_players where user_id=c.coach_user and slot=c.roster_slot for update;
 if not found or r.salary_cents<>c.salary_cents then raise exception 'ROSTER_CONFLICT';end if;
 if endzone_private.endzone_activate_human_renewal(p_contract) then return true;end if;
 update endzone_private.endzone_contracts set closed_at=clock_timestamp() where contract_id=p_contract;
 update public.endzone_roster_players set salary_cents=c.original_ai_salary_cents where user_id=c.coach_user and slot=c.roster_slot;
 update public.endzone_franchises set roster_revision=roster_revision+1 where user_id=c.coach_user;
 -- Free agent status does not imply consent to advertise a profile.
 update endzone_private.endzone_free_agents set listed=false,updated_at=now() where user_id=c.athlete_user and slot=c.athlete_slot;
 return true;
end$function$;

-- A year without any league may close, and one stuck league holds it for 3 days at most.
CREATE OR REPLACE FUNCTION endzone_private.endzone_close_world_year(p_year integer)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare y endzone_private.endzone_world_years%rowtype;
begin
 perform pg_catalog.pg_advisory_xact_lock(199027191,1);
 select * into y from endzone_private.endzone_world_years where year_no=p_year for update;
 if not found then raise exception 'WORLD_YEAR_REQUIRED';end if;
 if y.closed_at is not null then return endzone_private.endzone_current_world_year();end if;
 if clock_timestamp()<y.ends_at then raise exception 'WORLD_YEAR_IN_PROGRESS';end if;
 if clock_timestamp()<y.ends_at+interval '3 days' and exists(
 select 1 from endzone_private.endzone_league_seasons s where s.world_year=p_year and not exists(select 1 from endzone_private.endzone_league_rollovers r where r.season_id=s.season_id)
 ) then raise exception 'WORLD_YEAR_ROLLOVERS_REQUIRED';end if;
 update endzone_private.endzone_world_years set closed_at=clock_timestamp() where year_no=p_year;
 return endzone_private.endzone_current_world_year();
end$function$;

create function endzone_private.endzone_close_finished_seasons(p_limit int) returns int
language plpgsql security definer set search_path='' as $$
declare s uuid;n int:=0;
begin
 for s in select l.season_id from endzone_private.endzone_leagues l join endzone_private.endzone_league_seasons x using(season_id)
  where l.status='started' and l.playoff_status in('complete','skipped') and not exists(select 1 from endzone_private.endzone_league_rollovers r where r.season_id=l.season_id)
  order by x.rollover_error nulls first,l.season_id limit p_limit
 loop
  begin
   perform endzone_private.endzone_rollover_league_season(s);
   update endzone_private.endzone_league_seasons set rollover_error=null where season_id=s and rollover_error is not null;
   n:=n+1;
  exception when others then
   update endzone_private.endzone_league_seasons set rollover_error=left(sqlerrm,200) where season_id=s;
  end;
 end loop;
 return n;
end$$;
-- One year older. A retiring player's slot, position and place on the depth chart go to a rookie at the team's level
-- (the seeding formula). The new health revision keeps a match in progress from writing the old player onto the rookie.
create function endzone_private.endzone_age_cpu_players(p_year int) returns int
language plpgsql security definer set search_path='' as $$
declare p record;n int:=0;rt int;rar text;shape int[];idn jsonb;backup int;starters jsonb:='{"QB":1,"RB":1,"FB":1,"WR":3,"TE":1,"OL":5,"DL":4,"LB":3,"CB":2,"S":2,"K":1,"P":1}';
begin
 for p in select c.team_id,c.slot,c.position,c.depth,c.age,t.tier from endzone_private.endzone_cpu_players c join endzone_private.endzone_cpu_teams t using(team_id) order by c.team_id,c.slot for update of c loop
  if p.age+1<=40 and not endzone_private.endzone_ai_wants_retirement(md5(p.team_id::text||':'||p.slot)::uuid,p.age+1,p_year) then
   update endzone_private.endzone_cpu_players set age=age+1 where team_id=p.team_id and slot=p.slot;
   continue;
  end if;
  backup:=greatest(0,p.depth-(starters->>p.position)::int);
  rt:=52+3*p.tier+floor(random()*7)::int-3-case when backup>0 then 4+3*backup else 0 end;
  if backup=0 and random()<.125 then rt:=rt+6;end if;
  rt:=greatest(40,least(90,rt));
  rar:=case when rt>=76 then 'legendary' when rt>=68 then 'epic' when rt>=60 then 'rare' else 'common' end;
  shape:=endzone_private.endzone_prospect_shape(p.position);
  idn:=endzone_private.endzone_ai_identity(gen_random_uuid(),p.slot);
  update endzone_private.endzone_cpu_players set name=idn->>'name',skin_tone=idn->>'skinTone',age=20+floor(random()*4)::int,rating=rt,rarity=rar,
   growth=case rar when 'legendary' then 'S' when 'epic' then 'A' when 'rare' then 'B' else 'C' end,xp=0,growth_xp=0,health=default,health_revision=health_revision+1,
   stat_offsets=jsonb_build_object('speed',greatest(-15,least(15,shape[1]+floor(random()*9)::int-4)),'acceleration',greatest(-15,least(15,shape[2]+floor(random()*9)::int-4)),
    'strength',greatest(-15,least(15,shape[3]+floor(random()*9)::int-4)),'skill',greatest(-15,least(15,shape[4]+floor(random()*9)::int-4)))
   where team_id=p.team_id and slot=p.slot;
  n:=n+1;
 end loop;
 return n;
end$$;
-- Every account hears about the new year; a coach also gets his computer players who start to decline (35) and who
-- want to retire. He still confirms each retirement himself.
create function endzone_private.endzone_announce_world_year(p_year int,p_end timestamptz) returns void
language sql security definer set search_path='' as $$
 with ages as(
  select a.coach_user,r.name,r.slot,a.debut_age+p_year-a.debut_world_year age,endzone_private.endzone_ai_wants_retirement(a.identity_id,a.debut_age+p_year-a.debut_world_year,p_year) retiring
  from endzone_private.endzone_ai_sponsor_profiles a join public.endzone_roster_players r on r.user_id=a.coach_user and r.slot=a.roster_slot
  where not exists(select 1 from endzone_private.endzone_contracts c where c.coach_user=a.coach_user and c.roster_slot=a.roster_slot and c.closed_at is null)
 )
 select endzone_private.endzone_emit_career_notification(u.user_id,'new_year:'||p_year,'new_year',jsonb_build_object('year',p_year,'endsAt',p_end,
  'declining',coalesce((select jsonb_agg(g.name order by g.slot) from ages g where g.coach_user=u.user_id and g.age=35),'[]'::jsonb),
  'retiring',coalesce((select jsonb_agg(g.name order by g.slot) from ages g where g.coach_user=u.user_id and g.retiring),'[]'::jsonb)))
 from public.endzone_accounts u
$$;
create function endzone_private.endzone_tick_world_year() returns boolean
language plpgsql security definer set search_path='' as $$
declare y endzone_private.endzone_world_years%rowtype;t timestamptz:=clock_timestamp();span interval:=interval '14 days';opens timestamptz;no int;had boolean;
begin
 perform pg_catalog.pg_advisory_xact_lock(199027191,1);
 select * into y from endzone_private.endzone_world_years order by year_no desc limit 1;
 had:=found;
 if had and y.closed_at is null then
  if t<y.ends_at then return false;end if;
  begin perform endzone_private.endzone_close_world_year(y.year_no);
  exception when others then if sqlerrm='WORLD_YEAR_ROLLOVERS_REQUIRED' then return false;end if;raise;end;
 end if;
 no:=endzone_private.endzone_current_world_year();
 opens:=case when had then y.ends_at+floor(greatest(0,extract(epoch from t-y.ends_at))/extract(epoch from span))*span else t end;
 perform endzone_private.endzone_open_world_year(no,opens,opens+span);
 if had then perform endzone_private.endzone_age_cpu_players(no);end if;
 perform endzone_private.endzone_announce_world_year(no,opens+span);
 return true;
end$$;
CREATE OR REPLACE FUNCTION public.endzone_runtime_league_advance(p_limit integer DEFAULT 20)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare l uuid;n int:=0;
begin
 if p_limit is null or p_limit not between 1 and 100 then raise exception 'INVALID_LIMIT';end if;
 if not pg_try_advisory_xact_lock(173902,38) then return 0;end if;
 for l in select league_id from endzone_private.endzone_leagues
  where status='started' and playoff_status is distinct from 'complete' and playoff_status is distinct from 'skipped'
  order by league_id limit p_limit
 loop
  begin perform endzone_private.endzone_advance_league_core(l);n:=n+1;exception when others then null;end;
 end loop;
 -- Step 124: close finished seasons, then turn the year. Neither may undo the bracket work above.
 begin perform endzone_private.endzone_close_finished_seasons(p_limit);exception when others then raise warning 'endzone season closing: %',sqlerrm;end;
 begin perform endzone_private.endzone_tick_world_year();exception when others then raise warning 'endzone game year: %',sqlerrm;end;
 return n;
end$function$;

create function endzone_private.endzone_game_year() returns jsonb
language sql stable security definer set search_path='' as $$
 select jsonb_build_object('year',y.year_no,'startsAt',y.starts_at,'endsAt',y.ends_at) from endzone_private.endzone_world_years y where y.closed_at is null
$$;
create function public.endzone_game_year() returns jsonb language sql stable security invoker set search_path='' as $$select endzone_private.endzone_game_year()$$;
revoke all on function endzone_private.endzone_close_finished_seasons(int),endzone_private.endzone_age_cpu_players(int),endzone_private.endzone_announce_world_year(int,timestamptz),
 endzone_private.endzone_tick_world_year(),endzone_private.endzone_game_year(),public.endzone_game_year() from public,anon,authenticated;
grant execute on function endzone_private.endzone_game_year(),public.endzone_game_year() to authenticated;
do $$begin if exists(select 1 from pg_roles where rolname='service_role') then
 execute 'revoke all on function endzone_private.endzone_close_finished_seasons(int),endzone_private.endzone_age_cpu_players(int),endzone_private.endzone_announce_world_year(int,timestamptz),endzone_private.endzone_tick_world_year(),endzone_private.endzone_game_year() from service_role';
end if;end$$;
commit;
