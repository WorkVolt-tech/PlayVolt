-- Admin-only role viewer. Shared PlayVolt admin membership, verified on every read.
-- Ordinary room/TV snapshots are unchanged. No writes or game progression.
create function bluff_private.bluff_admin_roles(room_code text,seat_token text,game_id uuid)
returns jsonb language plpgsql stable security definer set search_path=pg_catalog,bluff_private as $$
declare uid uuid:=auth.uid(); r uuid; g uuid;
begin
 if uid is null or coalesce(auth.jwt()->>'is_anonymous','false')='true' or not public.am_i_admin() then
  raise exception 'Not available' using errcode='42501';
 end if;
 if seat_token is null or seat_token !~ '^[0-9a-f]{64}$' then raise exception 'Not available' using errcode='42501';end if;
 select rm.id,rm.game_id into r,g from bluff_rooms rm join bluff_players p on p.room_id=rm.id
 where rm.code=upper(btrim(room_code)) and rm.archived_at is null and p.token_hash=sha256(convert_to(seat_token,'UTF8'))
 and not p.departed and p.user_id=uid;
 if r is null then raise exception 'Not available' using errcode='42501';end if;
 if g is null or g is distinct from game_id or not exists(select 1 from bluff_games gm where gm.id=g and gm.room_id=r and gm.phase<>'reveal') then
  return jsonb_build_object('gameId',null,'roles','[]'::jsonb);
 end if;
 return jsonb_build_object('gameId',g,'roles',coalesce((select jsonb_agg(jsonb_build_object('id',gp.player_id,'role',gp.role) order by p.joined_at) from bluff_game_players gp join bluff_players p on p.id=gp.player_id where gp.game_id=g),'[]'::jsonb));
end $$;
create function public.bluff_admin_roles(room_code text,seat_token text,game_id uuid)
returns jsonb language sql stable security invoker set search_path=pg_catalog as $$
 select bluff_private.bluff_admin_roles(room_code,seat_token,game_id)
$$;
revoke all on function bluff_private.bluff_admin_roles(text,text,uuid),public.bluff_admin_roles(text,text,uuid) from public,anon,authenticated;
grant execute on function bluff_private.bluff_admin_roles(text,text,uuid),public.bluff_admin_roles(text,text,uuid) to authenticated;
notify pgrst,'reload schema';
