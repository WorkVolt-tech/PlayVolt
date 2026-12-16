-- Staging-only career data. Shared auth.users and public.profiles are not modified.
create table public.endzone_accounts (
 user_id uuid primary key references auth.users(id) on delete cascade,
 career text not null check (career in ('coach','athlete')),
 unique(user_id,career)
);
create table public.endzone_coaches (
 user_id uuid primary key, career text not null default 'coach' check(career='coach'),
 name text not null check(char_length(trim(name)) between 2 and 40),
 level int not null default 1 check(level between 1 and 100), xp bigint not null default 0 check(xp>=0),
 foreign key(user_id,career) references public.endzone_accounts(user_id,career) on delete cascade
);
create table public.endzone_franchises (
 user_id uuid primary key references public.endzone_coaches(user_id) on delete cascade,
 name text not null check(char_length(trim(name)) between 2 and 40),
 color text not null check(color ~ '^#[0-9a-fA-F]{6}$'),
 balance_cents bigint not null default 10000000000 check(balance_cents>=0),
 salary_cap_cents bigint not null default 2500000000 check(salary_cap_cents>=0)
);
create table public.endzone_athletes (
 user_id uuid not null, career text not null default 'athlete' check(career='athlete'),
 slot int not null check(slot between 1 and 3),
 name text not null check(char_length(trim(name)) between 2 and 40),
 position text not null check(position in ('QB','RB','FB','WR','TE','OL','DL','LB','CB','S','K','P')),
 level int not null default 1 check(level between 1 and 100), xp bigint not null default 0 check(xp>=0),
 primary key(user_id,slot),
 foreign key(user_id,career) references public.endzone_accounts(user_id,career) on delete cascade
);
do $$ declare t text; begin
 foreach t in array array['endzone_accounts','endzone_coaches','endzone_franchises','endzone_athletes'] loop
 execute format('alter table public.%I enable row level security',t);
 execute format('revoke all on public.%I from public, anon, authenticated',t);
 execute format('grant select on public.%I to authenticated',t);
 execute format('create policy owner_read on public.%I for select to authenticated using (user_id=(select auth.uid()) and coalesce((select auth.jwt())->>''is_anonymous'',''false'')=''false'')',t);
 end loop;
end $$;
-- Only the validated creation routine writes game records. No client update/delete privileges.
create schema if not exists endzone_private;
revoke all on schema endzone_private from public,anon,authenticated;
create function endzone_private.create_career(p_career text,p_name text,p_team text,p_color text,p_position text,p_slot int)
returns void language plpgsql security definer set search_path='' as $$
declare u uuid := auth.uid(); existing text;
begin
 if u is null or coalesce(auth.jwt()->>'is_anonymous','false')='true' then raise exception 'ACCOUNT_REQUIRED'; end if;
 if p_career is null or p_career not in ('coach','athlete') then raise exception 'INVALID_CAREER'; end if;
 insert into public.endzone_accounts(user_id,career) values(u,p_career) on conflict(user_id) do nothing;
 select career into existing from public.endzone_accounts where user_id=u for update;
 if existing is distinct from p_career then raise exception 'CAREER_LOCKED'; end if;
 if p_career='coach' then
 insert into public.endzone_coaches(user_id,name) values(u,trim(p_name));
 insert into public.endzone_franchises(user_id,name,color) values(u,trim(p_team),p_color);
 else
 insert into public.endzone_athletes(user_id,slot,name,position) values(u,p_slot,trim(p_name),p_position);
 end if;
end $$;
revoke all on function endzone_private.create_career(text,text,text,text,text,int) from public,anon,authenticated;
grant usage on schema endzone_private to authenticated;
grant execute on function endzone_private.create_career(text,text,text,text,text,int) to authenticated;
create function public.endzone_create_career(p_career text,p_name text,p_team text,p_color text,p_position text,p_slot int)
returns void language sql security invoker set search_path='' as $$ select endzone_private.create_career(p_career,p_name,p_team,p_color,p_position,p_slot); $$;
revoke all on function public.endzone_create_career(text,text,text,text,text,int) from public,anon,authenticated;
grant execute on function public.endzone_create_career(text,text,text,text,text,int) to authenticated;
