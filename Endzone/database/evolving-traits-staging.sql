-- Evolving traits (Step 47). After personality-staging. Staged only; not applied to the shared DB.
-- Earned and lost only from verified settled-match evidence (behaviorEvidence in the trusted
-- receipt payload) — never chosen or edited. Keyed like morale: human athletes by account +
-- athlete slot, AI people by identity (follows the AI, a replacement starts clean).
-- Mirrors shared/evolvingTraits.ts. Professional, Resilient, Hothead, Troublemaker.
begin;
create table endzone_private.endzone_trait_records(
 player_kind text not null check(player_kind in ('athlete','ai')),
 user_id uuid not null,slot int not null check(slot between 0 and 53),
 heat numeric(8,2) not null default 0 check(heat>=0),
 dq_score numeric(8,2) not null default 0 check(dq_score>=0),
 clean_streak int not null default 0 check(clean_streak>=0),
 clean_losses int not null default 0 check(clean_losses>=0),
 traits text[] not null default '{}' check(traits<@array['Professional','Resilient','Hothead','Troublemaker','Selfish']),
 matches int not null default 0 check(matches>=0),
 last_match uuid,updated_at timestamptz not null default clock_timestamp(),
 selfish numeric(8,2) not null default 0 check(selfish>=0), -- Step 53: decaying forced-throw score
 primary key(player_kind,user_id,slot)
);
alter table endzone_private.endzone_trait_records enable row level security;
revoke all on endzone_private.endzone_trait_records from public,anon,authenticated;
-- p_mentor: the coach's Mentor rank (Step 48), heat cools faster (×0.80 → 0.75/0.70/0.65).
create function endzone_private.endzone_next_trait_record(r endzone_private.endzone_trait_records,e jsonb,result text,p_mentor int default 0) returns endzone_private.endzone_trait_records
language plpgsql immutable set search_path='' as $$
declare personal int:=(e->>'personalFlags')::int;deliberate int:=(e->>'deliberateFlags')::int;dq boolean:=(e->>'disqualified')::boolean;clean boolean;
 hothead boolean;troublemaker boolean;professional boolean;resilient boolean;selfish_trait boolean;forced int:=coalesce((e->>'forcedThrows')::int,0);
begin
 if result='none' or (e->>'plays')::int<5 then return r;end if;
 clean:=personal=0 and deliberate=0 and not dq;
 r.heat:=round(r.heat*(0.8-0.05*greatest(0,least(3,p_mentor)))+personal*3+deliberate*4+(case when dq then 8 else 0 end),2);
 r.dq_score:=round(r.dq_score*0.85+dq::int,2);
 r.clean_streak:=case when clean then r.clean_streak+1 else 0 end;
 r.clean_losses:=case when not clean then 0 else r.clean_losses+(result='loss')::int end;
 hothead:=r.heat>=10 or ('Hothead'=any(r.traits) and r.heat>=5);
 troublemaker:=r.dq_score>=1.6 or ('Troublemaker'=any(r.traits) and r.dq_score>=0.8);
 r.selfish:=round(r.selfish*0.8+forced,2);
 selfish_trait:=r.selfish>=3 or ('Selfish'=any(r.traits) and r.selfish>=1.5);
 professional:=not hothead and not selfish_trait and (r.clean_streak>=10 or ('Professional'=any(r.traits) and r.clean_streak>0));
 resilient:=r.clean_losses>=3 or ('Resilient'=any(r.traits) and clean);
 r.traits:=array_remove(array[case when professional then 'Professional' end,case when resilient then 'Resilient' end,case when hothead then 'Hothead' end,case when troublemaker then 'Troublemaker' end,case when selfish_trait then 'Selfish' end],null);
 r.matches:=r.matches+1;
 return r;
end$$;
create function endzone_private.endzone_player_traits(p_kind text,p_user uuid,p_slot int) returns text[]
language sql stable security definer set search_path='' as $$
 select coalesce((select t.traits from endzone_private.endzone_trait_records t,endzone_private.endzone_morale_key(p_kind,p_user,p_slot) k
  where t.player_kind=p_kind and t.user_id=k.k_user and t.slot=k.k_slot),'{}')
$$;
create function endzone_private.endzone_traits_after_receipt() returns trigger
language plpgsql security definer set search_path='' as $$
declare fm jsonb;players jsonb;e jsonb;mine int;theirs int;result text;ku uuid;ks int;r endzone_private.endzone_trait_records;
begin
 select k_user,k_slot into ku,ks from endzone_private.endzone_morale_key(new.player_kind,new.user_id,new.slot);
 if ku is null then return null;end if;
 select final_match,player_results into fm,players from endzone_private.endzone_registered_match_receipts where match_id=new.match_id;
 select x->'behaviorEvidence' into e from jsonb_array_elements(players) x where x->>'id'=new.player_id;
 -- Evidence was validated at settlement; re-check shape and plays parity, otherwise nothing changes.
 if jsonb_typeof(e) is distinct from 'object' or jsonb_typeof(e->'disqualified') is distinct from 'boolean'
  or exists(select 1 from unnest(array['plays','personalFlags','deliberateFlags']) k where not coalesce((e->>k)~'^[0-9]{1,7}$',false))
  or (e ? 'forcedThrows' and not coalesce((e->>'forcedThrows')~'^[0-9]{1,4}$',false))
  or (e->>'plays')::int<>new.plays then return null;end if;
 if coalesce((fm->>'medicalNoContest')::boolean,false) then result:='none';
 else
  mine:=(fm->'score'->>new.team)::int;theirs:=(fm->'score'->>case new.team when 'home' then 'away' else 'home' end)::int;
  result:=case when mine>theirs then 'win' when mine<theirs then 'loss' else 'tie' end;
 end if;
 insert into endzone_private.endzone_trait_records(player_kind,user_id,slot) values(new.player_kind,ku,ks) on conflict do nothing;
 select * into r from endzone_private.endzone_trait_records where player_kind=new.player_kind and user_id=ku and slot=ks for update;
 r:=endzone_private.endzone_next_trait_record(r,e,result,endzone_private.endzone_match_coach_rank(new.match_id,new.team,'Mentor'));
 update endzone_private.endzone_trait_records set selfish=r.selfish,heat=r.heat,dq_score=r.dq_score,clean_streak=r.clean_streak,clean_losses=r.clean_losses,traits=r.traits,matches=r.matches,
  last_match=new.match_id,updated_at=clock_timestamp() where player_kind=new.player_kind and user_id=ku and slot=ks;
 return null;
end$$;
create trigger endzone_traits_after_receipt after insert on endzone_private.endzone_match_player_receipts
 for each row execute function endzone_private.endzone_traits_after_receipt();
-- Snapshot: personality (Step 46) plus earned traits for players that have any.
create or replace function endzone_private.endzone_snapshot_personality(j jsonb) returns jsonb
language sql stable security definer set search_path='' as $$
 select j||jsonb_build_object('personality',coalesce((select jsonb_object_agg(x->>'id',jsonb_build_object('discipline',(pp->>'discipline')::int,'composure',(pp->>'composure')::int,'temperament',(pp->>'temperament')::int,'ambition',(pp->>'ambition')::int,'respect',(pp->>'respect')::int))
  from jsonb_array_elements(coalesce(j->'home','[]')||coalesce(j->'away','[]')) x,
   lateral (select case when x->>'contractId' is not null then endzone_private.endzone_player_personality('athlete',(x->>'athleteUser')::uuid,(x->>'athleteSlot')::int)
    else endzone_private.endzone_player_personality('ai',(x->>'rosterUser')::uuid,(x->>'slot')::int) end pp) q),'{}'::jsonb),
  'evolving',coalesce((select jsonb_object_agg(x->>'id',to_jsonb(tr))
  from jsonb_array_elements(coalesce(j->'home','[]')||coalesce(j->'away','[]')) x,
   lateral (select case when x->>'contractId' is not null then endzone_private.endzone_player_traits('athlete',(x->>'athleteUser')::uuid,(x->>'athleteSlot')::int)
    else endzone_private.endzone_player_traits('ai',(x->>'rosterUser')::uuid,(x->>'slot')::int) end tr) q where cardinality(tr)>0),'{}'::jsonb))
$$;
-- Coach squad read now includes earned traits.
create or replace function endzone_private.endzone_squad_personality() returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare u uuid:=auth.uid();
begin
 if u is null or coalesce(auth.jwt()->>'is_anonymous','false')='true' or not exists(select 1 from public.endzone_franchises where user_id=u) then raise exception 'COACH_REQUIRED';end if;
 return coalesce((select jsonb_agg(jsonb_build_object('slot',p.slot,'name',coalesce(a.name,p.name),'position',p.position,'human',c.contract_id is not null,
   'personality',case when c.contract_id is not null then endzone_private.endzone_player_personality('athlete',c.athlete_user,c.athlete_slot) else endzone_private.endzone_player_personality('ai',u,p.slot) end,
   'traits',to_jsonb(case when c.contract_id is not null then endzone_private.endzone_player_traits('athlete',c.athlete_user,c.athlete_slot) else endzone_private.endzone_player_traits('ai',u,p.slot) end)) order by p.slot)
  from public.endzone_roster_players p
  left join endzone_private.endzone_contracts c on c.coach_user=u and c.roster_slot=p.slot and c.closed_at is null
  left join public.endzone_athletes a on a.user_id=c.athlete_user and a.slot=c.athlete_slot
  where p.user_id=u),'[]'::jsonb);
end$$;
-- Athlete owner read now includes their earned traits.
create or replace function endzone_private.endzone_athlete_morale(p_slot int) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare u uuid:=auth.uid();m endzone_private.endzone_morale%rowtype;
begin
 if u is null or coalesce(auth.jwt()->>'is_anonymous','false')='true' then raise exception 'ACCOUNT_REQUIRED';end if;
 if p_slot is null or not exists(select 1 from public.endzone_athletes where user_id=u and slot=p_slot) then raise exception 'ATHLETE_REQUIRED';end if;
 select * into m from endzone_private.endzone_morale where player_kind='athlete' and user_id=u and slot=p_slot;
 return jsonb_build_object('morale',coalesce(m.morale,70),'matches',coalesce(m.matches,0),'traits',to_jsonb(endzone_private.endzone_player_traits('athlete',u,p_slot)));
end$$;
revoke all on function endzone_private.endzone_next_trait_record(endzone_private.endzone_trait_records,jsonb,text,int),endzone_private.endzone_player_traits(text,uuid,int),
 endzone_private.endzone_traits_after_receipt() from public,anon,authenticated;
do $$begin if exists(select 1 from pg_roles where rolname='service_role') then
 execute 'revoke all on endzone_private.endzone_trait_records from service_role';
end if;end$$;
commit;
