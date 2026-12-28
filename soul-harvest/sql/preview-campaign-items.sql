-- Staged; install in shared Game DB only after owner approval.
begin;
create table if not exists soul_harvest_private.campaign_item_receipts(
 user_id uuid not null references auth.users(id) on delete cascade,
 journey integer not null check(journey between 0 and 7),
 quest_id text not null check(quest_id in ('aldric','tink')),
 created_at timestamptz not null default now(),
 primary key(user_id,journey,quest_id)
);
alter table soul_harvest_private.campaign_item_receipts enable row level security;
revoke all on soul_harvest_private.campaign_item_receipts from public,anon,authenticated;
create or replace function soul_harvest_private.campaign_item_catalogue()
returns table(map_id text,quest_id text,giver_map text,x integer,y integer)
language sql immutable set search_path='' as $$
 values ('wood1','aldric','road1',2010,420),('clock3','tink','clock1',1130,470)
$$;
revoke all on function soul_harvest_private.campaign_item_catalogue() from public,anon,authenticated;
-- Reuse the existing pose sanitizer and capture collection against the same stored pose.
-- Legacy movement and personal saves remain client-influenced, not authoritative physics.
create or replace function soul_harvest_private.campaign_item_pose(pose_in jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); p uuid; h uuid; a jsonb; hs jsonb; s jsonb; j integer; r jsonb; q record; receipts jsonb;
begin
 if u is null or coalesce(auth.jwt()->>'is_anonymous','false')='true' then raise exception 'PlayVolt account required';end if;
 select party_id into p from soul_harvest_private.members where user_id=u;
 -- Existing room/combat operations take the party lock before changing membership.
 if p is not null then
  select host_id into h from soul_harvest_private.parties where id=p for update;
 end if;
 r:=soul_harvest_private.sync_pose(pose_in);
 select character into a from public.soul_harvest_character_saves where user_id=u;
 if a is null or a->>'lab'='true' or coalesce(a->>'journey','0') !~ '^[0-7]$' then return r||jsonb_build_object('campaignItems','[]'::jsonb);end if;
 j:=coalesce(a->>'journey','0')::integer;
 if p is not null and h is not null and r->>'party'=p::text then
  select pose into s from soul_harvest_private.members where user_id=u and party_id=p and pose_at>now()-interval '5 seconds';
  select character into hs from public.soul_harvest_character_saves where user_id=h;
  for q in select * from soul_harvest_private.campaign_item_catalogue() c where c.map_id=s->>'map'
    and coalesce(s->>'dead','false')='false' and abs((s->>'x')::numeric-c.x)<45 and abs((s->>'y')::numeric-(c.y-16))<60
    and a->'quests'->>c.quest_id='active'
  loop
   insert into soul_harvest_private.campaign_item_receipts(user_id,journey,quest_id)
   select m.user_id,j,q.quest_id from soul_harvest_private.members m
   join public.soul_harvest_character_saves cs on cs.user_id=m.user_id
   where m.party_id=p and m.pose_at>now()-interval '5 seconds' and m.pose->>'map'=q.map_id and coalesce(m.pose->>'dead','false')='false'
    and abs((m.pose->>'x')::numeric-q.x)<900 and abs((m.pose->>'y')::numeric-(q.y-16))<520
    and coalesce(cs.character->>'journey','0')=j::text and coalesce(cs.character->>'lab','false')<>'true'
    and coalesce(cs.character->'quests'->>q.quest_id,'')<>'done'
    and not coalesce(cs.character->'qitems' ? q.quest_id,false)
    and (cs.character->'quests'->>q.quest_id='active' or
      (hs->'quests'->>q.quest_id='active' and coalesce(hs->>'journey','0')=j::text and coalesce(hs->>'lab','false')<>'true'
       and jsonb_typeof(cs.character->'visited')='array' and cs.character->'visited' ? q.giver_map))
   on conflict do nothing;
  end loop;
 end if;
 -- Clear only owned receipts after persisted proof, or after moving to a later journey.
 delete from soul_harvest_private.campaign_item_receipts c where c.user_id=u and
  (c.journey<j or (c.journey=j and (a->'quests'->>c.quest_id='done' or (a->'quests'->>c.quest_id='active' and a->'qitems' ? c.quest_id))));
 select coalesce(jsonb_agg(jsonb_build_object('journey',c.journey,'quest',c.quest_id,'map',d.map_id)),'[]'::jsonb) into receipts
 from soul_harvest_private.campaign_item_receipts c join soul_harvest_private.campaign_item_catalogue() d on d.quest_id=c.quest_id
 where c.user_id=u and c.journey=j;
 return r||jsonb_build_object('campaignItems',receipts);
end $$;
revoke all on function soul_harvest_private.campaign_item_pose(jsonb) from public,anon,authenticated;
grant execute on function soul_harvest_private.campaign_item_pose(jsonb) to authenticated;
create or replace function public.soul_harvest_campaign_item_pose(pose_in jsonb)
returns jsonb language sql security invoker set search_path='' as $$
 select soul_harvest_private.campaign_item_pose(pose_in)
$$;
revoke all on function public.soul_harvest_campaign_item_pose(jsonb) from public,anon,authenticated;
grant execute on function public.soul_harvest_campaign_item_pose(jsonb) to authenticated;
commit;
