-- P08 career records; isolated staging only, after franchise-branding-staging.
begin;
alter table public.endzone_franchises
 add column wins int not null default 0 check(wins>=0),
 add column losses int not null default 0 check(losses>=0),
 add column ties int not null default 0 check(ties>=0),
 add column points_for bigint not null default 0 check(points_for>=0),
 add column points_against bigint not null default 0 check(points_against>=0),
 add column reputation int not null default 50 check(reputation between 0 and 100);
create table public.endzone_franchise_results(
 user_id uuid not null references public.endzone_franchises(user_id) on delete cascade,
 match_id uuid not null,
 points_for int not null check(points_for between 0 and 255),
 points_against int not null check(points_against between 0 and 255),
 coach_xp int not null check(coach_xp>=0),
 franchise_xp int not null check(franchise_xp>=0),
 settled_at timestamptz not null default now(),
 primary key(user_id,match_id)
);
create table public.endzone_financial_ledger(
 user_id uuid not null references public.endzone_franchises(user_id) on delete cascade,
 entry_id uuid not null default gen_random_uuid(),
 kind text not null check(kind in ('opening_balance')),
 amount_cents bigint not null check(amount_cents>=0),
 balance_after_cents bigint not null check(balance_after_cents>=0),
 created_at timestamptz not null default now(),
 primary key(user_id,entry_id),
 unique(user_id,kind)
);
do $$declare t text;begin
 foreach t in array array['endzone_franchise_results','endzone_financial_ledger'] loop
 execute format('alter table public.%I enable row level security',t);
 execute format('revoke all on public.%I from public,anon,authenticated',t);
 execute format('grant select on public.%I to authenticated',t);
 execute format('create policy owner_read on public.%I for select to authenticated using (user_id=(select auth.uid()) and coalesce((select auth.jwt())->>''is_anonymous'',''false'')=''false'')',t);
 end loop;
end$$;
-- Opening entry is an accounting baseline, not a second grant of money.
insert into public.endzone_financial_ledger(user_id,kind,amount_cents,balance_after_cents)
 select user_id,'opening_balance',balance_cents,balance_cents from public.endzone_franchises;
create function endzone_private.open_franchise_ledger() returns trigger language plpgsql security definer set search_path='' as $$
begin insert into public.endzone_financial_ledger(user_id,kind,amount_cents,balance_after_cents) values(new.user_id,'opening_balance',new.balance_cents,new.balance_cents);return new;end$$;
revoke all on function endzone_private.open_franchise_ledger() from public,anon,authenticated;
create trigger endzone_open_franchise_ledger after insert on public.endzone_franchises for each row execute function endzone_private.open_franchise_ledger();
-- Cap ladder mirrors shared coachProgress. League ceilings are a later league feature.
create function endzone_private.coach_cap(p_level int,p_rank int) returns bigint language sql immutable set search_path='' as $$
 select (v.cap_m::bigint*100000000*(100+2*p_rank))/100
 from (values(1,25),(10,40),(20,60),(30,85),(40,110),(50,140),(60,175),(70,210),(80,250),(90,300),(100,350)) v(lvl,cap_m)
 where v.lvl<=p_level and p_rank between 0 and 10 order by v.lvl desc limit 1
$$;
revoke all on function endzone_private.coach_cap(int,int) from public,anon,authenticated;
create function endzone_private.sync_coach_cap() returns trigger language plpgsql security definer set search_path='' as $$
declare rank_now int:=coalesce((new.skills->>'Salary Architect')::int,0); cap bigint;
begin
 if new.level=old.level and rank_now=coalesce((old.skills->>'Salary Architect')::int,0) then return new;end if;
 cap:=endzone_private.coach_cap(new.level,rank_now);
 if cap is null then raise exception 'INVALID_CAP';end if;
 update public.endzone_franchises set salary_cap_cents=cap where user_id=new.user_id;
 return new;
end$$;
revoke all on function endzone_private.sync_coach_cap() from public,anon,authenticated;
create trigger endzone_sync_coach_cap after update of level,skills on public.endzone_coaches for each row execute function endzone_private.sync_coach_cap();
-- Match settlement is deliberately PRIVATE and not granted to any client or API service role.
-- A future trusted career-match adapter must supply a verified finished match ID and result.
create function endzone_private.settle_franchise_match(p_user uuid,p_match uuid,p_for int,p_against int) returns boolean
language plpgsql security definer set search_path='' as $$
declare c public.endzone_coaches%rowtype; f public.endzone_franchises%rowtype; prev public.endzone_franchise_results%rowtype;
 cx int; fx int; rep int; cxp bigint; fxp bigint; cl int; fl int;
begin
 if p_user is null or p_match is null or p_for is null or p_against is null or p_for not between 0 and 255 or p_against not between 0 and 255 then raise exception 'INVALID_RESULT';end if;
 select * into c from public.endzone_coaches where user_id=p_user for update;
 if not found then raise exception 'COACH_REQUIRED';end if;
 select * into f from public.endzone_franchises where user_id=p_user for update;
 if not found then raise exception 'FRANCHISE_REQUIRED';end if;
 select * into prev from public.endzone_franchise_results where user_id=p_user and match_id=p_match;
 if found then
  if prev.points_for<>p_for or prev.points_against<>p_against then raise exception 'MATCH_CONFLICT';end if;
  return false;
 end if;
 cx:=150+case when p_for>p_against then 250 else 0 end;
 fx:=150+case when p_for>p_against then 200 when p_for=p_against then 50 else 0 end;
 rep:=case when p_for>p_against then 2 when p_for<p_against then -1 else 0 end;
 cxp:=least(c.xp+cx,250*99+60*99*98);
 fxp:=least(f.xp+fx,500*99+100*99*98);
 select max(n+1) into cl from generate_series(0,99) n where 250*n+60*n*(n-1)<=cxp;
 select max(n+1) into fl from generate_series(0,99) n where 500*n+100*n*(n-1)<=fxp;
 if cl<c.level or fl<f.level then raise exception 'INVALID_PROGRESSION';end if;
 update public.endzone_coaches set xp=cxp,level=cl,attribute_points=c.attribute_points+5*(cl-c.level),skill_points=c.skill_points+2*(cl-c.level) where user_id=p_user;
 update public.endzone_franchises set xp=fxp,level=fl,wins=f.wins+case when p_for>p_against then 1 else 0 end,losses=f.losses+case when p_for<p_against then 1 else 0 end,ties=f.ties+case when p_for=p_against then 1 else 0 end,points_for=f.points_for+p_for,points_against=f.points_against+p_against,reputation=greatest(0,least(100,f.reputation+rep)) where user_id=p_user;
 insert into public.endzone_franchise_results(user_id,match_id,points_for,points_against,coach_xp,franchise_xp) values(p_user,p_match,p_for,p_against,(cxp-c.xp)::int,(fxp-f.xp)::int);
 return true;
end$$;
revoke all on function endzone_private.settle_franchise_match(uuid,uuid,int,int) from public,anon,authenticated;
-- Owner read only. No public result settlement or financial mutation endpoint.
create function public.endzone_franchise_overview() returns jsonb language sql stable security invoker set search_path='' as $$
 select jsonb_build_object('level',f.level,'xp',f.xp,'wins',f.wins,'losses',f.losses,'ties',f.ties,'pointsFor',f.points_for,'pointsAgainst',f.points_against,'reputation',f.reputation,'balanceCents',f.balance_cents,'capCents',f.salary_cap_cents,'payrollCents',coalesce((select sum(p.salary_cents) from public.endzone_roster_players p where p.user_id=f.user_id),0),
 'recentResults',coalesce((select jsonb_agg(to_jsonb(r) order by r.settled_at desc,r.match_id) from (select match_id,points_for,points_against,franchise_xp,settled_at from public.endzone_franchise_results where user_id=f.user_id order by settled_at desc,match_id limit 5) r),'[]'::jsonb),
 'ledger',coalesce((select jsonb_agg(jsonb_build_object('kind',e.kind,'amountCents',e.amount_cents,'balanceAfterCents',e.balance_after_cents,'createdAt',e.created_at) order by e.created_at desc) from public.endzone_financial_ledger e where e.user_id=f.user_id),'[]'::jsonb))
 from public.endzone_franchises f where f.user_id=auth.uid() and coalesce(auth.jwt()->>'is_anonymous','false')='false'
$$;
revoke all on function public.endzone_franchise_overview() from public,anon,authenticated;
grant execute on function public.endzone_franchise_overview() to authenticated;
commit;
