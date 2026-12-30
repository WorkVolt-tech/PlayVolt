-- 2v2 lobby foundation. Private storage only; no public entry point or match start.
-- Account and guest seats have distinct identity proofs. Guest tokens must be
-- generated and verified by a future server RPC; room codes are not credentials.
create table soul_harvest_private.soul_harvest_team_rooms (
 id uuid primary key default gen_random_uuid(),
 code text not null unique check (code ~ '^[A-F0-9]{8}$'),
 phase text not null default 'lobby' check (phase in ('lobby','locked','active','finished')),
 created_at timestamptz not null default now()
);
create table soul_harvest_private.soul_harvest_team_seats (
 id uuid primary key default gen_random_uuid(),
 room_id uuid not null references soul_harvest_private.soul_harvest_team_rooms(id) on delete cascade,
 user_id uuid references auth.users(id) on delete cascade,
 guest_token_hash bytea,
 nickname text not null check (char_length(trim(nickname)) between 1 and 40),
 team smallint not null check (team in (1,2)),
 team_slot smallint not null check (team_slot in (1,2)),
 is_host boolean not null default false,
 ready boolean not null default false,
 joined_at timestamptz not null default now(),
 seen_at timestamptz not null default now(),
 constraint sh_team_seat_identity check (
 (user_id is not null and guest_token_hash is null) or
 (user_id is null and guest_token_hash is not null and octet_length(guest_token_hash)=32)),
 unique(room_id,team,team_slot),
 unique(user_id),
 unique(guest_token_hash)
);
create unique index soul_harvest_team_one_host on soul_harvest_private.soul_harvest_team_seats(room_id) where is_host;
alter table soul_harvest_private.soul_harvest_team_rooms enable row level security;
alter table soul_harvest_private.soul_harvest_team_seats enable row level security;
revoke all on soul_harvest_private.soul_harvest_team_rooms,soul_harvest_private.soul_harvest_team_seats from public,anon,authenticated;
create function soul_harvest_private.soul_harvest_team_room_ready(p_room uuid)
returns boolean language sql stable security invoker set search_path = '' as $$
 select exists(
 select 1 from soul_harvest_private.soul_harvest_team_rooms r
 join soul_harvest_private.soul_harvest_team_seats s on s.room_id=r.id
 where r.id=p_room and r.phase='lobby'
 group by r.id
 having count(*)=4 and count(*) filter(where s.team=1)=2
 and count(*) filter(where s.team=2)=2 and count(*) filter(where s.is_host)=1
 and bool_and(s.ready and s.seen_at>now()-interval '90 seconds'));
$$;
revoke all on function soul_harvest_private.soul_harvest_team_room_ready(uuid) from public,anon,authenticated;
