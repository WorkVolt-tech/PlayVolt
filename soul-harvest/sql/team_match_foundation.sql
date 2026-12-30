-- Depends on team_room_foundation.sql and team_lobby_service.sql.
-- Private match bootstrap and input contract only. No public match RPC or damage simulation.
create table soul_harvest_private.soul_harvest_team_matches (
 id uuid primary key default gen_random_uuid(),
 room_id uuid not null unique references soul_harvest_private.soul_harvest_team_rooms(id) on delete cascade,
 starts_at timestamptz not null,
 ends_at timestamptz not null check(ends_at>starts_at),
 created_at timestamptz not null default clock_timestamp()
);
create table soul_harvest_private.soul_harvest_team_fighters (
 match_id uuid not null references soul_harvest_private.soul_harvest_team_matches(id) on delete cascade,
 seat_id uuid not null references soul_harvest_private.soul_harvest_team_seats(id) on delete cascade,
 team smallint not null check(team in (1,2)),
 team_slot smallint not null check(team_slot in (1,2)),
 x numeric not null check(x between 24 and 576),
 y numeric not null default 0 check(y>=0),
 facing smallint not null check(facing in (-1,1)),
 hp integer not null default 100 check(hp between 0 and 100),
 mp numeric not null default 60 check(mp between 0 and 60),
 held text[] not null default '{}',
 input_seq bigint not null default -1 check(input_seq>=-1),
 input_at timestamptz,
 primary key(match_id,seat_id),
 unique(match_id,team,team_slot)
);
alter table soul_harvest_private.soul_harvest_team_matches enable row level security;
alter table soul_harvest_private.soul_harvest_team_fighters enable row level security;
revoke all on soul_harvest_private.soul_harvest_team_matches,soul_harvest_private.soul_harvest_team_fighters from public,anon,authenticated;

-- Returns only the authenticated caller's seat. A room code does not authorize play.
create function soul_harvest_private.soul_harvest_team_match_seat(p_token text)
returns uuid language plpgsql stable security invoker set search_path='' as $$
declare u uuid:=auth.uid(); sid uuid;
begin
 if coalesce(auth.jwt()->>'is_anonymous','false')='true' then u:=null; end if;
 if u is not null then
  if p_token is not null then raise exception 'Invalid seat credential'; end if;
  select id into sid from soul_harvest_private.soul_harvest_team_seats where user_id=u;
 elsif p_token is not null and p_token ~ '^[a-f0-9]{64}$' then
  select id into sid from soul_harvest_private.soul_harvest_team_seats where guest_token_hash=pg_catalog.sha256(pg_catalog.convert_to(p_token,'UTF8'));
 end if;
 if sid is null then raise exception 'Seat not found'; end if;
 return sid;
end $$;

-- Same lobby serialization lock. No client-supplied team, player stats or spawn position.
create function soul_harvest_private.soul_harvest_team_match_start(p_token text)
returns uuid language plpgsql security invoker set search_path='' as $$
declare sid uuid; s soul_harvest_private.soul_harvest_team_seats%rowtype; mid uuid; t timestamptz;
begin
 perform pg_catalog.pg_advisory_xact_lock(812423622);
 sid:=soul_harvest_private.soul_harvest_team_match_seat(p_token);
 select * into s from soul_harvest_private.soul_harvest_team_seats where id=sid;
 if not s.is_host then raise exception 'Only the host can start'; end if;
 select id into mid from soul_harvest_private.soul_harvest_team_matches where room_id=s.room_id;
 if mid is not null then return mid; end if;
 if not soul_harvest_private.soul_harvest_team_room_ready(s.room_id) then raise exception 'Four online ready players required';end if;
 t:=clock_timestamp();
 insert into soul_harvest_private.soul_harvest_team_matches(room_id,starts_at,ends_at) values(s.room_id,t+interval '3 seconds',t+interval '183 seconds') returning id into mid;
 insert into soul_harvest_private.soul_harvest_team_fighters(match_id,seat_id,team,team_slot,x,facing)
 select mid,id,team,team_slot,case when team=1 then 80+40*(team_slot-1) else 520-40*(team_slot-1) end,case when team=1 then 1 else -1 end
 from soul_harvest_private.soul_harvest_team_seats where room_id=s.room_id;
 update soul_harvest_private.soul_harvest_team_rooms set phase='locked' where id=s.room_id;
 return mid;
end $$;

-- Raw controller actions stay independent (Up is aim, Jump is separate).
-- A future simulator consumes accepted input; storing intent does not implement attacks.
create function soul_harvest_private.soul_harvest_team_match_input(p_match uuid,p_seq bigint,p_held text[],p_token text)
returns boolean language plpgsql security invoker set search_path='' as $$
declare sid uuid; t timestamptz; m soul_harvest_private.soul_harvest_team_matches%rowtype; n integer;
begin
 if p_seq is null or p_seq<0 or p_seq>9007199254740991 or p_held is null or coalesce(array_ndims(p_held),1)<>1 or cardinality(p_held)>12 then raise exception 'Invalid input';end if;
 if exists(select 1 from unnest(p_held) a where a is null or a not in ('left','right','up','down','jump','attack','dash','skill1','skill2','hpPotion','mpPotion','reload')) or cardinality(p_held)<>(select count(distinct a) from unnest(p_held) a) then raise exception 'Invalid input';end if;
 perform pg_catalog.pg_advisory_xact_lock(812423622);
 sid:=soul_harvest_private.soul_harvest_team_match_seat(p_token);
 select * into m from soul_harvest_private.soul_harvest_team_matches where id=p_match;
 if m.id is null or not exists(select 1 from soul_harvest_private.soul_harvest_team_fighters where match_id=p_match and seat_id=sid) then raise exception 'Match membership required'; end if;
 t:=clock_timestamp();
 if t<m.starts_at or t>=m.ends_at or not exists(select 1 from soul_harvest_private.soul_harvest_team_rooms where id=m.room_id and phase in ('locked','active')) then return false;end if;
 update soul_harvest_private.soul_harvest_team_fighters set held=p_held,input_seq=p_seq,input_at=t
 where match_id=p_match and seat_id=sid and hp>0 and input_seq<p_seq;
 get diagnostics n=row_count;
 if n=1 then
  update soul_harvest_private.soul_harvest_team_seats set seen_at=t where id=sid;
  update soul_harvest_private.soul_harvest_team_rooms set phase='active' where id=m.room_id and phase='locked';
 end if;
 return n=1;
end $$;

-- Team affiliation is immutable during a match. No friendly-fire targets.
create function soul_harvest_private.soul_harvest_team_opponents(p_match uuid,p_seat uuid)
returns table(seat_id uuid) language sql stable security invoker set search_path='' as $$
 select b.seat_id from soul_harvest_private.soul_harvest_team_fighters a
 join soul_harvest_private.soul_harvest_team_fighters b on b.match_id=a.match_id and b.team<>a.team
 where a.match_id=p_match and a.seat_id=p_seat and a.hp>0 and b.hp>0 order by b.team_slot;
$$;
revoke all on function soul_harvest_private.soul_harvest_team_match_seat(text),soul_harvest_private.soul_harvest_team_match_start(text),soul_harvest_private.soul_harvest_team_match_input(uuid,bigint,text[],text),soul_harvest_private.soul_harvest_team_opponents(uuid,uuid) from public,anon,authenticated;
