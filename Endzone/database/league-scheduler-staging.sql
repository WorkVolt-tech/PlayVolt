-- League scheduler (Step 31): coach-created private leagues, invite codes and a
-- server-generated round-robin season. After league-schedule-staging and
-- world-year-aging-staging. The schedule is built only here and handed to the
-- existing trusted endzone_create_league_season, which keeps every calendar rule
-- (world year, one season per team per year, no overlapping active seasons).
-- Lock order everywhere: league row, then franchise rows.
begin;
create table endzone_private.endzone_leagues(
 league_id uuid primary key default gen_random_uuid(),
 owner_user uuid not null references public.endzone_franchises(user_id) on delete cascade,
 request_id uuid not null,
 name text not null check(char_length(name) between 3 and 40 and name=btrim(name)),
 invite_code text not null unique check(invite_code ~ '^[A-HJ-NP-Z2-9]{10}$'),
 max_teams int not null check(max_teams between 2 and 16),
 format text not null check(format in('single','double')),
 status text not null default 'open' check(status in('open','started','closed')),
 season_id uuid unique references endzone_private.endzone_league_seasons(season_id) on delete restrict,
 -- Playoffs (league-playoffs-staging): null until the regular season is decided.
 playoff_status text check(playoff_status in('active','complete','skipped')),
 champion_user uuid references public.endzone_franchises(user_id) on delete set null,
 created_at timestamptz not null default clock_timestamp(),started_at timestamptz,closed_at timestamptz,
 unique(owner_user,request_id),
 check((status='started')=(season_id is not null and started_at is not null)),
 check((status='closed')=(closed_at is not null))
);
create table endzone_private.endzone_league_members(
 league_id uuid not null references endzone_private.endzone_leagues(league_id) on delete cascade,
 user_id uuid not null references public.endzone_franchises(user_id) on delete cascade,
 joined_at timestamptz not null default clock_timestamp(),
 primary key(league_id,user_id)
);
create index endzone_league_members_user on endzone_private.endzone_league_members(user_id);
-- Failed code attempts per account, for a bounded join rate.
create table endzone_private.endzone_league_join_failures(
 user_id uuid not null references public.endzone_accounts(user_id) on delete cascade,
 attempted_at timestamptz not null default clock_timestamp()
);
create index endzone_league_join_failures_user on endzone_private.endzone_league_join_failures(user_id,attempted_at);
alter table endzone_private.endzone_leagues enable row level security;
alter table endzone_private.endzone_league_members enable row level security;
alter table endzone_private.endzone_league_join_failures enable row level security;
revoke all on endzone_private.endzone_leagues,endzone_private.endzone_league_members,endzone_private.endzone_league_join_failures from public,anon,authenticated;

-- A league is active for a team while open, or started with its season unfinished.
create function endzone_private.endzone_active_league(p_user uuid) returns uuid
language sql stable security definer set search_path='' as $$
 select l.league_id from endzone_private.endzone_league_members m join endzone_private.endzone_leagues l using(league_id)
 left join endzone_private.endzone_league_seasons s on s.season_id=l.season_id
 where m.user_id=p_user and (l.status='open' or (l.status='started' and s.completed_at is null))
 order by l.created_at desc limit 1
$$;

create function endzone_private.endzone_league_snapshot() returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare u uuid:=endzone_private.recruitment_account();active uuid;
begin
 if not exists(select 1 from public.endzone_franchises where user_id=u) then return jsonb_build_object('coach',false,'active',null,'recent','[]'::jsonb);end if;
 active:=endzone_private.endzone_active_league(u);
 return jsonb_build_object('coach',true,
  'active',(select endzone_private.endzone_league_json(active,u) where active is not null),
  'recent',coalesce((select jsonb_agg(endzone_private.endzone_league_json(x.league_id,u) order by x.created_at desc) from (
   select l.league_id,l.created_at from endzone_private.endzone_league_members m join endzone_private.endzone_leagues l using(league_id)
   where m.user_id=u and l.league_id is distinct from active order by l.created_at desc limit 5) x),'[]'::jsonb));
end$$;

-- Members only ever see member teams by their opaque recruitment_id.
create function endzone_private.endzone_league_json(p_league uuid,p_viewer uuid) returns jsonb
language sql stable security definer set search_path='' as $$
 select jsonb_build_object('leagueId',l.league_id,'name',l.name,'status',l.status,'format',l.format,'maxTeams',l.max_teams,
  'isOwner',l.owner_user=p_viewer,'inviteCode',case when l.status='open' then l.invite_code end,'seasonId',l.season_id,
  'playoffStatus',l.playoff_status,'champion',(select f.recruitment_id from public.endzone_franchises f where f.user_id=l.champion_user),
  'seasonCompleted',(select s.completed_at is not null from endzone_private.endzone_league_seasons s where s.season_id=l.season_id),
  'members',(select jsonb_agg(jsonb_build_object('teamId',f.recruitment_id,'name',f.name,'color',f.color,'owner',m.user_id=l.owner_user,'me',m.user_id=p_viewer) order by m.joined_at,f.recruitment_id)
   from endzone_private.endzone_league_members m join public.endzone_franchises f on f.user_id=m.user_id where m.league_id=l.league_id))
 from endzone_private.endzone_leagues l where l.league_id=p_league
$$;

create function endzone_private.endzone_create_league(p_request uuid,p_name text,p_max_teams int,p_format text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare u uuid:=endzone_private.recruitment_account();prior endzone_private.endzone_leagues%rowtype;code text;n text:=btrim(p_name);
begin
 if p_request is null or n is null or char_length(n) not between 3 and 40 or p_max_teams is null or p_max_teams not between 2 and 16 or p_format is null or p_format not in('single','double') then raise exception 'INVALID_LEAGUE';end if;
 perform 1 from public.endzone_franchises where user_id=u for update;
 if not found then raise exception 'COACH_REQUIRED';end if;
 select * into prior from endzone_private.endzone_leagues where owner_user=u and request_id=p_request;
 if found then
  if prior.name<>n or prior.max_teams<>p_max_teams or prior.format<>p_format then raise exception 'REQUEST_CONFLICT';end if;
  return endzone_private.endzone_league_snapshot();
 end if;
 if endzone_private.endzone_active_league(u) is not null then raise exception 'LEAGUE_ALREADY_ACTIVE';end if;
 loop
  select string_agg(substr('ABCDEFGHJKLMNPQRSTUVWXYZ23456789',1+(get_byte(b,i)%32),1),'') into code
  from (select uuid_send(gen_random_uuid()) b) r,generate_series(0,9) i;
  exit when not exists(select 1 from endzone_private.endzone_leagues where invite_code=code);
 end loop;
 with l as (insert into endzone_private.endzone_leagues(owner_user,request_id,name,invite_code,max_teams,format) values(u,p_request,n,code,p_max_teams,p_format) returning league_id)
 insert into endzone_private.endzone_league_members(league_id,user_id) select league_id,u from l;
 return endzone_private.endzone_league_snapshot();
end$$;

create function endzone_private.endzone_join_league(p_code text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare u uuid:=endzone_private.recruitment_account();l endzone_private.endzone_leagues%rowtype;code text:=upper(regexp_replace(coalesce(p_code,''),'[^A-Za-z0-9]','','g'));
begin
 if not exists(select 1 from public.endzone_franchises where user_id=u) then raise exception 'COACH_REQUIRED';end if;
 if (select count(*) from endzone_private.endzone_league_join_failures where user_id=u and attempted_at>clock_timestamp()-interval '1 hour')>=10 then raise exception 'JOIN_RATE_LIMITED';end if;
 select * into l from endzone_private.endzone_leagues where invite_code=code for update;
 if not found or l.status<>'open' then
  -- Recorded in its own row; the caller's error does not roll it back because we return normally.
  insert into endzone_private.endzone_league_join_failures(user_id) values(u);
  return jsonb_build_object('error','LEAGUE_CODE_INVALID','snapshot',endzone_private.endzone_league_snapshot());
 end if;
 perform 1 from public.endzone_franchises where user_id=u for update;
 if exists(select 1 from endzone_private.endzone_league_members where league_id=l.league_id and user_id=u) then return endzone_private.endzone_league_snapshot();end if;
 if endzone_private.endzone_active_league(u) is not null then raise exception 'LEAGUE_ALREADY_ACTIVE';end if;
 if (select count(*) from endzone_private.endzone_league_members where league_id=l.league_id)>=l.max_teams then raise exception 'LEAGUE_FULL';end if;
 insert into endzone_private.endzone_league_members(league_id,user_id) values(l.league_id,u);
 return endzone_private.endzone_league_snapshot();
end$$;

create function endzone_private.endzone_leave_league(p_league uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare u uuid:=endzone_private.recruitment_account();l endzone_private.endzone_leagues%rowtype;
begin
 select * into l from endzone_private.endzone_leagues where league_id=p_league for update;
 if not found or not exists(select 1 from endzone_private.endzone_league_members where league_id=p_league and user_id=u) then raise exception 'LEAGUE_REQUIRED';end if;
 if l.status='started' then raise exception 'LEAGUE_STARTED';end if;
 if l.status='closed' then return endzone_private.endzone_league_snapshot();end if;
 if l.owner_user=u then
  -- The organiser leaving before kickoff cancels the league for everyone.
  update endzone_private.endzone_leagues set status='closed',closed_at=clock_timestamp() where league_id=p_league;
 else
  delete from endzone_private.endzone_league_members where league_id=p_league and user_id=u;
 end if;
 return endzone_private.endzone_league_snapshot();
end$$;

-- Playoff field: 8 teams from 8+, 4 from 4–7, a final for 2–3.
create function endzone_private.endzone_playoff_size(p_teams int) returns int
language sql immutable set search_path='' as $$select case when p_teams>=8 then 8 when p_teams>=4 then 4 when p_teams>=2 then 2 else 0 end$$;

-- Circle-method round robin over teams in join order. Odd counts get a bye.
-- Home/away alternates per round; the double format repeats with sides swapped.
create function endzone_private.endzone_round_robin(p_teams uuid[],p_double boolean) returns table(round_no int,home uuid,away uuid)
language plpgsql immutable set search_path='' as $$
declare t uuid[]:=p_teams;n int;r int;i int;a uuid;b uuid;rounds int;
begin
 if coalesce(array_length(t,1),0)<2 then return;end if;
 if array_length(t,1)%2=1 then t:=t||array[null::uuid];end if;
 n:=array_length(t,1);rounds:=n-1;
 for r in 0..rounds-1 loop
  for i in 1..n/2 loop
   a:=t[i];b:=t[n+1-i];
   if a is not null and b is not null then
    if (i=1 and r%2=1) or (i>1 and (r+i)%2=0) then round_no:=r+1;home:=b;away:=a;else round_no:=r+1;home:=a;away:=b;end if;
    return next;
    if p_double then round_no:=r+1+rounds;
     -- swap for the second half
     a:=home;home:=away;away:=a;return next;end if;
   end if;
  end loop;
  t:=array[t[1]]||array[t[n]]||t[2:n-1];
 end loop;
end$$;

create function endzone_private.endzone_start_league(p_league uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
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
 -- At most one round per day; squeeze into the rest of the world year, never below 15 minutes.
 -- Time is reserved for the playoff rounds (log2 of the playoff field) after the regular season.
 gap:=least(interval '1 day',(y.ends_at-started-interval '1 minute')/greatest(rounds+(ln(endzone_private.endzone_playoff_size(array_length(teams,1)))/ln(2))::int,1));
 if gap<interval '15 minutes' then raise exception 'SEASON_WINDOW_TOO_SHORT';end if;
 select jsonb_agg(jsonb_build_object('matchId',gen_random_uuid(),'round',g.round_no,'notBefore',started+(g.round_no-1)*gap,'homeUser',g.home,'awayUser',g.away) order by g.round_no,g.home)
 into fixtures from endzone_private.endzone_round_robin(teams,l.format='double') g;
 perform endzone_private.endzone_create_league_season(sid,l.name,fixtures);
 update endzone_private.endzone_leagues set status='started',season_id=sid,started_at=started where league_id=p_league;
 return endzone_private.endzone_league_snapshot();
end$$;

create function public.endzone_league_snapshot() returns jsonb language sql stable security invoker set search_path='' as $$select endzone_private.endzone_league_snapshot()$$;
create function public.endzone_create_league(p_request uuid,p_name text,p_max_teams int,p_format text) returns jsonb language sql security invoker set search_path='' as $$select endzone_private.endzone_create_league(p_request,p_name,p_max_teams,p_format)$$;
create function public.endzone_join_league(p_code text) returns jsonb language sql security invoker set search_path='' as $$select endzone_private.endzone_join_league(p_code)$$;
create function public.endzone_leave_league(p_league uuid) returns jsonb language sql security invoker set search_path='' as $$select endzone_private.endzone_leave_league(p_league)$$;
create function public.endzone_start_league(p_league uuid) returns jsonb language sql security invoker set search_path='' as $$select endzone_private.endzone_start_league(p_league)$$;
revoke all on function endzone_private.endzone_playoff_size(int),endzone_private.endzone_active_league(uuid),endzone_private.endzone_league_json(uuid,uuid),endzone_private.endzone_round_robin(uuid[],boolean),
 endzone_private.endzone_league_snapshot(),endzone_private.endzone_create_league(uuid,text,int,text),endzone_private.endzone_join_league(text),endzone_private.endzone_leave_league(uuid),endzone_private.endzone_start_league(uuid),
 public.endzone_league_snapshot(),public.endzone_create_league(uuid,text,int,text),public.endzone_join_league(text),public.endzone_leave_league(uuid),public.endzone_start_league(uuid) from public,anon,authenticated;
grant execute on function endzone_private.endzone_league_snapshot(),endzone_private.endzone_create_league(uuid,text,int,text),endzone_private.endzone_join_league(text),endzone_private.endzone_leave_league(uuid),endzone_private.endzone_start_league(uuid),
 public.endzone_league_snapshot(),public.endzone_create_league(uuid,text,int,text),public.endzone_join_league(text),public.endzone_leave_league(uuid),public.endzone_start_league(uuid) to authenticated;
do $$begin if exists(select 1 from pg_roles where rolname='service_role') then
 execute 'revoke all on endzone_private.endzone_leagues,endzone_private.endzone_league_members,endzone_private.endzone_league_join_failures from service_role';
end if;end$$;
commit;
