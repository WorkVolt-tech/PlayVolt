-- Once-per-match private investigation; no changes to scoring or random role allocation.
create table bluff_private.bluff_investigations(
 game_id uuid not null,
 detective_id uuid not null,
 target_id uuid not null,
 is_imposter boolean not null,
 primary key(game_id,detective_id),
 check(detective_id<>target_id),
 foreign key(game_id,detective_id) references bluff_private.bluff_game_players(game_id,player_id) on delete cascade,
 foreign key(game_id,target_id) references bluff_private.bluff_game_players(game_id,player_id) on delete cascade
);
alter table bluff_private.bluff_investigations enable row level security;
revoke all on bluff_private.bluff_investigations from public,anon,authenticated;
create function bluff_private.bluff_detective_room(action text,room_code text,seat_token text,payload jsonb default '{}') returns jsonb
language plpgsql security definer set search_path=pg_catalog,bluff_private as $$
declare d jsonb; gid uuid; pid uuid; target uuid; target_role text; investigation bluff_investigations%rowtype;
begin
 -- The existing gateway verifies seat token/account, locks the room and advances its clock.
 d:=bluff_cosmetic_room(case when action='investigate' then 'state' else action end,room_code,seat_token,payload);
 if action='investigate' then
 if d->'own'->>'role' is distinct from 'detective' then raise exception 'Only the Detective can investigate';end if;
 if d->>'phase' is distinct from 'discussion' or payload->>'phase' is distinct from 'discussion' or payload->>'gameId' is distinct from d->>'gameId' or (d->>'deadline')::timestamptz<=clock_timestamp() then raise exception 'Investigation is available during discussion only';end if;
 gid:=(d->>'gameId')::uuid;pid:=(d->>'me')::uuid;target:=(payload->>'target')::uuid;
 if target is null or target=pid then raise exception 'Choose another active player';end if;
 select gp.role into target_role from bluff_game_players gp where gp.game_id=gid and gp.player_id=target;
 if not found then raise exception 'Choose another active player';end if;
 insert into bluff_investigations(game_id,detective_id,target_id,is_imposter)
 values(gid,pid,target,target_role='imposter') on conflict(game_id,detective_id) do nothing;
 select * into investigation from bluff_investigations where game_id=gid and detective_id=pid;
 if investigation.target_id<>target then raise exception 'Investigation already used this match';end if;
 end if;
 -- Never add investigation information to anyone else's snapshot, including TV.
 if d->'own'->>'role'='detective' and d->>'gameId' is not null then
 select * into investigation from bluff_investigations where game_id=(d->>'gameId')::uuid and detective_id=(d->>'me')::uuid;
 d:=jsonb_set(d,'{own,investigation}',case when found then jsonb_build_object('target',investigation.target_id,'isImposter',investigation.is_imposter) else 'null'::jsonb end);
 end if;
 return d;
end $$;
revoke all on function bluff_private.bluff_detective_room(text,text,text,jsonb) from public,anon,authenticated;
grant execute on function bluff_private.bluff_detective_room(text,text,text,jsonb) to anon,authenticated;
create or replace function public.bluff_room_action(action text,room_code text,seat_token text,payload jsonb default '{}') returns jsonb
language sql security invoker set search_path=pg_catalog as $$ select bluff_private.bluff_detective_room(action,room_code,seat_token,payload) $$;
revoke execute on function bluff_private.bluff_cosmetic_room(text,text,text,jsonb) from anon,authenticated;
notify pgrst,'reload schema';
