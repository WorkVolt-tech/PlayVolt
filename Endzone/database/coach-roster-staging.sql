-- P08: isolated staging migration, after career-staging and coach-progression-staging.
begin;
alter table public.endzone_franchises add column roster_revision bigint not null default 0 check(roster_revision>=0);
create table public.endzone_roster_players(
 user_id uuid not null references public.endzone_franchises(user_id) on delete cascade,
 slot int not null check(slot between 1 and 53),
 position text not null check(position in ('QB','RB','FB','WR','TE','OL','DL','LB','CB','S','K','P')),
 name text not null check(char_length(name) between 2 and 40),
 rating int not null check(rating between 1 and 100),
 salary_cents bigint not null check(salary_cents>=0),
 depth int not null check(depth between 1 and 53),
 primary key(user_id,slot),
 constraint endzone_roster_unique_depth unique(user_id,position,depth) deferrable initially immediate
);
alter table public.endzone_roster_players enable row level security;
revoke all on public.endzone_roster_players from public,anon,authenticated;
grant select on public.endzone_roster_players to authenticated;
create policy endzone_roster_owner_read on public.endzone_roster_players for select to authenticated
 using(user_id=(select auth.uid()) and coalesce((select auth.jwt())->>'is_anonymous','false')='false');
-- Internal seed, not a callable client endpoint. The approved starting roster has 32 AI players.
create function endzone_private.seed_roster(p_user uuid) returns void
language plpgsql security definer set search_path='' as $$
declare cap bigint; total bigint; n int;
begin
 select salary_cap_cents into cap from public.endzone_franchises where user_id=p_user for update;
 if not found then raise exception 'FRANCHISE_REQUIRED'; end if;
 if exists(select 1 from public.endzone_roster_players where user_id=p_user) then return; end if;
 with template(ord,position,qty,salary) as (values
  (1,'QB',2,95000000),(2,'RB',2,55000000),(3,'FB',1,40000000),(4,'WR',4,65000000),
  (5,'TE',2,55000000),(6,'OL',7,65000000),(7,'DL',4,65000000),(8,'LB',3,55000000),
  (9,'CB',3,60000000),(10,'S',2,55000000),(11,'K',1,35000000),(12,'P',1,35000000))
 insert into public.endzone_roster_players(user_id,slot,position,name,rating,salary_cents,depth)
 select p_user,row_number() over(order by t.ord,g.i)::int,t.position,t.position||' '||g.i,greatest(50,65-(g.i-1)*3),t.salary,g.i
 from template t cross join lateral generate_series(1,t.qty) g(i);
 select count(*),coalesce(sum(salary_cents),0) into n,total from public.endzone_roster_players where user_id=p_user;
 if n<>32 or total>cap then raise exception 'INVALID_STARTING_ROSTER'; end if;
end $$;
revoke all on function endzone_private.seed_roster(uuid) from public,anon,authenticated;
create function endzone_private.on_franchise_roster() returns trigger
language plpgsql security definer set search_path='' as $$begin perform endzone_private.seed_roster(new.user_id);return new;end$$;
revoke all on function endzone_private.on_franchise_roster() from public,anon,authenticated;
create trigger endzone_seed_franchise_roster after insert on public.endzone_franchises
 for each row execute function endzone_private.on_franchise_roster();
-- Backfill existing franchises once, transactionally; never regenerate or overwrite an existing roster.
do $$declare u uuid;begin for u in select user_id from public.endzone_franchises loop perform endzone_private.seed_roster(u);end loop;end$$;
-- One snapshot query, owner-only through RLS. Revision and roster come from the same database snapshot.
create function public.endzone_roster_snapshot() returns jsonb
language sql stable security invoker set search_path='' as $$
 select jsonb_build_object('revision',f.roster_revision,'capCents',f.salary_cap_cents,
 'players',coalesce((select jsonb_agg(jsonb_build_object('slot',p.slot,'position',p.position,'name',p.name,'rating',p.rating,'salaryCents',p.salary_cents,'depth',p.depth) order by p.slot)
 from public.endzone_roster_players p where p.user_id=f.user_id),'[]'::jsonb))
 from public.endzone_franchises f where f.user_id=auth.uid()
 and coalesce(auth.jwt()->>'is_anonymous','false')='false'
$$;
revoke all on function public.endzone_roster_snapshot() from public,anon,authenticated;
grant execute on function public.endzone_roster_snapshot() to authenticated;
create function endzone_private.move_roster_depth(p_slot int,p_depth int,p_expected_revision bigint) returns bigint
language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); rev bigint; old_depth int; pos text; n int;
begin
 if u is null or coalesce(auth.jwt()->>'is_anonymous','false')='true' then raise exception 'ACCOUNT_REQUIRED'; end if;
 if p_slot is null or p_depth is null or p_expected_revision is null or p_slot not between 1 and 53 or p_depth not between 1 and 53 then raise exception 'INVALID_DEPTH'; end if;
 select roster_revision into rev from public.endzone_franchises where user_id=u for update;
 if not found then raise exception 'FRANCHISE_REQUIRED'; end if;
 if rev<>p_expected_revision then raise exception 'STALE_ROSTER'; end if;
 select position,depth into pos,old_depth from public.endzone_roster_players where user_id=u and slot=p_slot;
 if not found then raise exception 'PLAYER_NOT_FOUND'; end if;
 select count(*) into n from public.endzone_roster_players where user_id=u and position=pos;
 if p_depth>n then raise exception 'INVALID_DEPTH';end if;
 if old_depth=p_depth then return rev;end if;
 set constraints public.endzone_roster_unique_depth deferred;
 update public.endzone_roster_players set depth=case
  when slot=p_slot then p_depth
  when old_depth<p_depth and depth>old_depth and depth<=p_depth then depth-1
  when old_depth>p_depth and depth>=p_depth and depth<old_depth then depth+1
  else depth end
 where user_id=u and position=pos;
 set constraints public.endzone_roster_unique_depth immediate;
 update public.endzone_franchises set roster_revision=rev+1 where user_id=u;
 return rev+1;
end $$;
revoke all on function endzone_private.move_roster_depth(int,int,bigint) from public,anon,authenticated;
grant execute on function endzone_private.move_roster_depth(int,int,bigint) to authenticated;
create function public.endzone_move_roster_depth(p_slot int,p_depth int,p_expected_revision bigint) returns bigint
language sql security invoker set search_path='' as $$select endzone_private.move_roster_depth(p_slot,p_depth,p_expected_revision)$$;
revoke all on function public.endzone_move_roster_depth(int,int,bigint) from public,anon,authenticated;
grant execute on function public.endzone_move_roster_depth(int,int,bigint) to authenticated;
commit;
