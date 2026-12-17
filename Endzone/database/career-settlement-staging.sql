-- Internal finished career franchise settlement. Staging only.
begin;
create table endzone_private.endzone_career_settlements(
 match_id uuid primary key,
 home_user uuid not null references public.endzone_franchises(user_id) on delete cascade,
 away_user uuid not null references public.endzone_franchises(user_id) on delete cascade,
 final_match jsonb not null,
 settled_at timestamptz not null default now(),
 check(home_user<>away_user)
);
alter table endzone_private.endzone_career_settlements enable row level security;
revoke all on endzone_private.endzone_career_settlements from public,anon,authenticated;
-- Only a trusted match authority may call this with a finished durable session.
-- Structural validation is not itself proof of a match. No API/runtime role grant.
create function endzone_private.settle_career_franchises(p_match uuid,p_home uuid,p_away uuid,p_final jsonb)
returns boolean language plpgsql security definer set search_path='' as $$
declare prev endzone_private.endzone_career_settlements%rowtype;hs int;avs int;locked int;
begin
 if p_match is null or p_home is null or p_away is null or p_home=p_away or jsonb_typeof(p_final) is distinct from 'object' or p_final->>'phase' is distinct from 'finished' or p_final->>'quarter' is distinct from '4' or p_final->>'seconds' is distinct from '0' or not coalesce((p_final->>'playNumber')~'^[1-9][0-9]{0,5}$',false) then raise exception 'INVALID_FINAL_MATCH';end if;
 if jsonb_typeof(p_final->'score'->'home') is distinct from 'number' or jsonb_typeof(p_final->'score'->'away') is distinct from 'number' or not coalesce((p_final->'score'->>'home')~'^[0-9]{1,3}$',false) or not coalesce((p_final->'score'->>'away')~'^[0-9]{1,3}$',false) then raise exception 'INVALID_FINAL_MATCH';end if;
 hs:=(p_final->'score'->>'home')::int;avs:=(p_final->'score'->>'away')::int;
 if hs>255 or avs>255 or (hs=avs and p_final->'medicalNoContest' is distinct from 'true'::jsonb) then raise exception 'INVALID_FINAL_MATCH';end if;
 -- Stable lock ordering prevents opposite-fixture deadlocks.
 perform user_id from public.endzone_coaches where user_id in (p_home,p_away) order by user_id for update;
 get diagnostics locked=row_count;
 if locked<>2 then raise exception 'COACH_REQUIRED';end if;
 perform user_id from public.endzone_franchises where user_id in (p_home,p_away) order by user_id for update;
 get diagnostics locked=row_count;
 if locked<>2 then raise exception 'FRANCHISE_REQUIRED';end if;
 insert into endzone_private.endzone_career_settlements(match_id,home_user,away_user,final_match) values(p_match,p_home,p_away,p_final) on conflict(match_id) do nothing;
 if not found then
  select * into prev from endzone_private.endzone_career_settlements where match_id=p_match;
  if prev.home_user<>p_home or prev.away_user<>p_away or prev.final_match<>p_final then raise exception 'MATCH_CONFLICT';end if;
  return false;
 end if;
 -- No contest records the fixture without awarding franchise wins, losses or coach rewards.
 if p_final->'medicalNoContest'='true'::jsonb then return true;end if;
 if not endzone_private.settle_franchise_match(p_home,p_match,hs,avs) then raise exception 'PARTIAL_SETTLEMENT';end if;
 if not endzone_private.settle_franchise_match(p_away,p_match,avs,hs) then raise exception 'PARTIAL_SETTLEMENT';end if;
 return true;
end$$;
revoke all on function endzone_private.settle_career_franchises(uuid,uuid,uuid,jsonb) from public,anon,authenticated;
do $$begin if exists(select 1 from pg_roles where rolname='service_role') then
 execute 'revoke all on function endzone_private.settle_career_franchises(uuid,uuid,uuid,jsonb) from service_role';
 execute 'revoke all on endzone_private.endzone_career_settlements from service_role';
end if;end$$;
commit;
