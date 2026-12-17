-- Stage after team-gear-staging. Team-owned temporary AI equipment, never human inventory.
begin;
create table endzone_private.endzone_ai_gear_issues(
 request_id uuid primary key,
 sponsor_id uuid not null references endzone_private.endzone_sponsor_contracts(contract_id),
 coach_user uuid not null references public.endzone_franchises(user_id),
 roster_slot int not null check(roster_slot between 1 and 53),
 gear_id text not null references endzone_private.endzone_equipment_catalog(gear_id),
 value_cents bigint not null check(value_cents>0),
 issued_at timestamptz not null default clock_timestamp(),
 unique(sponsor_id,roster_slot)
);
alter table endzone_private.endzone_ai_gear_issues enable row level security;
revoke all on endzone_private.endzone_ai_gear_issues from public,anon,authenticated;
create function endzone_private.endzone_issue_ai_gear(p_request uuid,p_slot int,p_gear text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare u uuid:=endzone_private.recruitment_account(); s endzone_private.endzone_sponsor_contracts%rowtype; g endzone_private.endzone_equipment_catalog%rowtype; r public.endzone_roster_players%rowtype; old endzone_private.endzone_ai_gear_issues%rowtype; level int;
begin
 if p_request is null or p_slot is null or p_slot not between 1 and 53 or p_gear is null then raise exception 'INVALID_AI_GEAR';end if;
 perform user_id from public.endzone_franchises where user_id=u for update;
 if not found then raise exception 'TEAM_REQUIRED';end if;
 select * into old from endzone_private.endzone_ai_gear_issues where request_id=p_request;
 if found then
  if old.coach_user<>u or old.roster_slot<>p_slot or old.gear_id<>p_gear then raise exception 'REQUEST_CONFLICT';end if;
  return jsonb_build_object('requestId',old.request_id,'slot',old.roster_slot,'gearId',old.gear_id,'valueCents',old.value_cents);
 end if;
 if exists(select 1 from endzone_private.endzone_match_roster_locks where franchise_user=u) then raise exception 'ROSTER_LOCKED';end if;
 select * into r from public.endzone_roster_players where user_id=u and slot=p_slot;
 if not found or exists(select 1 from endzone_private.endzone_contracts where coach_user=u and roster_slot=p_slot and closed_at is null) then raise exception 'AI_REQUIRED';end if;
 select * into s from endzone_private.endzone_sponsor_contracts where user_id=u and subject_slot=0 and starts_at<=clock_timestamp() and ends_at>clock_timestamp() order by starts_at desc limit 1;
 if not found then raise exception 'TEAM_SPONSOR_REQUIRED';end if;
 level:=case when r.rating<55 then 1 when r.rating<65 then 5 when r.rating<78 then 15 when r.rating<90 then 35 else 60 end;
 select * into g from endzone_private.endzone_equipment_catalog where gear_id=p_gear;
 if not found or g.min_level>level or not(r.position=any(g.positions)) or not exists(select 1 from endzone_private.endzone_sponsor_programs where brand=s.brand and p_gear=any(gift_ids)) then raise exception 'GEAR_REQUIREMENTS';end if;
 if exists(select 1 from endzone_private.endzone_ai_gear_issues where sponsor_id=s.contract_id and roster_slot=p_slot) then raise exception 'AI_GEAR_ALREADY_ISSUED';end if;
 -- AI issues have a separate provisional cap of 32; human offers keep their own cap.
 if (select count(*) from endzone_private.endzone_ai_gear_issues where sponsor_id=s.contract_id)>=32 then raise exception 'AI_GEAR_LIMIT';end if;
 update endzone_private.endzone_sponsor_programs set remaining_cents=remaining_cents-g.price_cents where brand=s.brand and remaining_cents>=g.price_cents;
 if not found then raise exception 'SPONSOR_BUDGET';end if;
 insert into endzone_private.endzone_ai_gear_issues(request_id,sponsor_id,coach_user,roster_slot,gear_id,value_cents) values(p_request,s.contract_id,u,p_slot,p_gear,g.price_cents);
 return jsonb_build_object('requestId',p_request,'slot',p_slot,'gearId',p_gear,'valueCents',g.price_cents);
end$$;
revoke all on function endzone_private.endzone_issue_ai_gear(uuid,int,text) from public,anon,authenticated;
grant execute on function endzone_private.endzone_issue_ai_gear(uuid,int,text) to authenticated;
create function public.endzone_issue_ai_gear(p_request uuid,p_slot int,p_gear text) returns jsonb
language sql security invoker set search_path='' as $$select endzone_private.endzone_issue_ai_gear(p_request,p_slot,p_gear)$$;
revoke all on function public.endzone_issue_ai_gear(uuid,int,text) from public,anon,authenticated;
grant execute on function public.endzone_issue_ai_gear(uuid,int,text) to authenticated;
-- Owner-scoped view of active term, issued loans and eligible unissued AI slots.
create function endzone_private.endzone_ai_gear_snapshot() returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare u uuid:=endzone_private.recruitment_account(); s endzone_private.endzone_sponsor_contracts%rowtype; used int:=0; candidates jsonb:='[]'; issues jsonb:='[]'; locked boolean;
begin
 if not exists(select 1 from public.endzone_franchises where user_id=u) then raise exception 'TEAM_REQUIRED';end if;
 select exists(select 1 from endzone_private.endzone_match_roster_locks where franchise_user=u) into locked;
 select * into s from endzone_private.endzone_sponsor_contracts where user_id=u and subject_slot=0 and starts_at<=now() and ends_at>now() order by starts_at desc limit 1;
 if found then
  select count(*) into used from endzone_private.endzone_ai_gear_issues where sponsor_id=s.contract_id;
  select coalesce(jsonb_agg(jsonb_build_object('slot',p.slot,'name',p.name,'position',p.position,'rating',p.rating,'items',g.items) order by p.depth,p.rating desc,p.slot),'[]') into candidates
  from public.endzone_roster_players p
  join endzone_private.endzone_sponsor_programs sp on sp.brand=s.brand
  cross join lateral (select coalesce(jsonb_agg(jsonb_build_object('gearId',e.gear_id,'valueCents',e.price_cents) order by e.price_cents desc,e.gear_id),'[]') items from endzone_private.endzone_equipment_catalog e
   where e.gear_id=any(sp.gift_ids) and p.position=any(e.positions) and e.min_level<=case when p.rating<55 then 1 when p.rating<65 then 5 when p.rating<78 then 15 when p.rating<90 then 35 else 60 end and e.price_cents<=sp.remaining_cents) g
  where p.user_id=u and used<32 and not locked and jsonb_array_length(g.items)>0
  and not exists(select 1 from endzone_private.endzone_contracts c where c.coach_user=u and c.roster_slot=p.slot and c.closed_at is null)
  and not exists(select 1 from endzone_private.endzone_ai_gear_issues i where i.sponsor_id=s.contract_id and i.roster_slot=p.slot);
 end if;
 select coalesce(jsonb_agg(jsonb_build_object('requestId',i.request_id,'slot',i.roster_slot,'gearId',i.gear_id,'valueCents',i.value_cents,'active',s.contract_id is not null and i.sponsor_id=s.contract_id) order by i.issued_at desc),'[]') into issues
 from (select * from endzone_private.endzone_ai_gear_issues where coach_user=u order by issued_at desc limit 100) i;
 return jsonb_build_object('brand',s.brand,'remainingIssues',case when s.contract_id is null then 0 else greatest(0,32-used) end,'locked',locked,'candidates',candidates,'issues',issues);
end$$;
revoke all on function endzone_private.endzone_ai_gear_snapshot() from public,anon,authenticated;
grant execute on function endzone_private.endzone_ai_gear_snapshot() to authenticated;
create function public.endzone_ai_gear_snapshot() returns jsonb language sql stable security invoker set search_path='' as $$select endzone_private.endzone_ai_gear_snapshot()$$;
revoke all on function public.endzone_ai_gear_snapshot() from public,anon,authenticated;
grant execute on function public.endzone_ai_gear_snapshot() to authenticated;

commit;
