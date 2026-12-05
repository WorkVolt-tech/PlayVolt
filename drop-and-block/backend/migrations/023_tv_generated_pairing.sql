-- TV-generated four-letter pairing, following Pin & Spin. Additive; legacy RPCs untouched.
create table if not exists public.drop_block_tv_codes (
 code text primary key check(code ~ '^[ACDEFHJKMNPRTUVWXY]{4}$'),
 tv_hash bytea not null unique,
 room_id uuid references public.drop_block_rooms(id) on delete cascade,
 expires_at timestamptz not null default now()+interval '10 minutes',
 created_at timestamptz not null default now()
);
create table if not exists public.drop_block_tv_code_limits (
 scope text primary key,
 attempts integer not null,
 window_start timestamptz not null
);
alter table public.drop_block_tv_codes enable row level security;
alter table public.drop_block_tv_code_limits enable row level security;
revoke all on public.drop_block_tv_codes, public.drop_block_tv_code_limits from public,anon,authenticated;

-- Internal bounded counter. Return false rather than raising so failed guesses persist.
create or replace function public.drop_block_tv_code_allow(p_scope text,p_limit integer,p_window interval)
returns boolean language plpgsql security invoker set search_path='' as $$
declare n integer;
begin
 insert into public.drop_block_tv_code_limits as l(scope,attempts,window_start)
 values(p_scope,1,clock_timestamp())
 on conflict(scope) do update set
 attempts=case when l.window_start<=clock_timestamp()-p_window then 1 else least(l.attempts+1,p_limit+1) end,
 window_start=case when l.window_start<=clock_timestamp()-p_window then clock_timestamp() else l.window_start end
 returning attempts into n;
 return n<=p_limit;
end $$;
revoke all on function public.drop_block_tv_code_allow(text,integer,interval) from public,anon,authenticated;

create or replace function public.drop_block_tv_connect(p_action text,p_pair text default '',
 p_token text default '',p_room text default '',p_guest text default '')
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 alphabet constant text:='ACDEFHJKMNPRTUVWXY';
 v_hash bytea; v_code text; v_pair public.drop_block_tv_codes;
 r public.drop_block_rooms; v_uid uuid; n integer; i integer;
begin
 if p_action in ('tv_start','tv_check') then
  if coalesce(p_token,'') !~ '^[a-f0-9]{64}$' then raise exception 'Invalid TV session'; end if;
  v_hash:=sha256(decode(p_token,'hex'));
  perform pg_advisory_xact_lock(hashtextextended('drop_block_tv:'||encode(v_hash,'hex'),0));
  if p_action='tv_start' then
   select * into v_pair from public.drop_block_tv_codes where tv_hash=v_hash;
   if found and v_pair.room_id is null and v_pair.expires_at>now()+interval '15 seconds' then
    return jsonb_build_object('pairCode',v_pair.code,'expiresAt',v_pair.expires_at,'serverTime',now());
   end if;
   if not public.drop_block_tv_code_allow('start:global',300,interval '1 minute') then
    return jsonb_build_object('error','Too many TV connections. Try again shortly.');
   end if;
   if not public.drop_block_tv_code_allow('start:'||encode(v_hash,'hex'),10,interval '10 minutes') then
    return jsonb_build_object('error','Too many TV codes. Try again in a few minutes.');
   end if;
   delete from public.drop_block_tv_codes where expires_at<=now() or tv_hash=v_hash;
   delete from public.drop_block_tv_code_limits where window_start<now()-interval '1 day';
   for n in 1..30 loop
    v_code:='';
    for i in 1..4 loop
     v_code:=v_code||substr(alphabet,1+get_byte(extensions.gen_random_bytes(1),0)%length(alphabet),1);
    end loop;
    insert into public.drop_block_tv_codes(code,tv_hash) values(v_code,v_hash)
      on conflict do nothing returning * into v_pair;
    if found then
     return jsonb_build_object('pairCode',v_pair.code,'expiresAt',v_pair.expires_at,'serverTime',now());
    end if;
   end loop;
   return jsonb_build_object('error','Could not create TV code. Try again.');
  end if;
  select * into v_pair from public.drop_block_tv_codes
   where code=upper(btrim(p_pair)) and tv_hash=v_hash and expires_at>now();
  if not found then return jsonb_build_object('error','TV code expired'); end if;
  if v_pair.room_id is null then return jsonb_build_object('paired',false); end if;
  select * into r from public.drop_block_rooms where id=v_pair.room_id
    and created_at>now()-interval '24 hours' and status in ('lobby','playing','finished');
  if not found then return jsonb_build_object('error','Room not found or expired'); end if;
  return jsonb_build_object('paired',true,'code',r.code,'displayToken',r.display_token);
 elsif p_action='tv_pair' then
  v_uid:=auth.uid();
  if v_uid is null and coalesce(p_guest,'') ~ '^[a-f0-9]{64}$' then
   select guest_id into v_uid from public.drop_block_guest_sessions
    where token_hash=sha256(decode(p_guest,'hex')) and expires_at>clock_timestamp();
  end if;
  if v_uid is null then raise exception 'Join a room before connecting a TV'; end if;
  select * into r from public.drop_block_rooms where code=upper(btrim(p_room))
    and created_at>now()-interval '24 hours' and status in ('lobby','playing','finished');
  if not found or not exists(select 1 from public.drop_block_players where room_id=r.id and user_id=v_uid) then
   raise exception 'Join the room before connecting a TV';
  end if;
  if not public.drop_block_tv_code_allow('pair:user:'||v_uid::text,10,interval '10 minutes') then
   return jsonb_build_object('error','Too many pairing attempts. Try again in a few minutes.');
  end if;
  if not public.drop_block_tv_code_allow('pair:room:'||r.id::text,30,interval '10 minutes') then
   return jsonb_build_object('error','Too many pairing attempts in this room. Try again shortly.');
  end if;
  if not public.drop_block_tv_code_allow('pair:global',300,interval '1 minute') then
   return jsonb_build_object('error','Too many pairing attempts. Try again shortly.');
  end if;
  v_code:=upper(btrim(coalesce(p_pair,'')));
  select * into v_pair from public.drop_block_tv_codes where code=v_code and expires_at>now() for update;
  if not found or (v_pair.room_id is not null and v_pair.room_id<>r.id) then
   return jsonb_build_object('error','That TV code is incorrect, expired or already connected.');
  end if;
  update public.drop_block_tv_codes set room_id=r.id where code=v_code;
  return jsonb_build_object('paired',true);
 end if;
 raise exception 'Unknown TV action';
end $$;
revoke all on function public.drop_block_tv_connect(text,text,text,text,text) from public,anon,authenticated;
grant execute on function public.drop_block_tv_connect(text,text,text,text,text) to anon,authenticated;
