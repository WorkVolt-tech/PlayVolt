-- Staged only; install after owner approval.
begin;
create table if not exists soul_harvest_private.campaign_rescue_receipts(
 user_id uuid not null references auth.users(id) on delete cascade,
 journey integer not null check(journey between 0 and 7),
 quest_id text not null check(quest_id in ('mortimer','yorren')),
 created_at timestamptz not null default now(),
 primary key(user_id,journey,quest_id)
);
alter table soul_harvest_private.campaign_rescue_receipts enable row level security;
revoke all on soul_harvest_private.campaign_rescue_receipts from public,anon,authenticated;
create or replace function soul_harvest_private.campaign_rescue_catalogue()
returns table(map_id text,quest_id text,x integer,y integer,hits integer)
language sql immutable set search_path='' as $$
 values ('crypt1','mortimer',1000,580,4),('frost1','yorren',1200,660,5)
$$;
revoke all on function soul_harvest_private.campaign_rescue_catalogue() from public,anon,authenticated;
-- Legacy cage hit detection and character saves are client-influenced.
-- Require an explicit local completion intent, matching persisted broken marker,
-- current room/pose and journey. No per-hit authoritative cage simulation here.
create or replace function soul_harvest_private.campaign_rescue_pose(pose_in jsonb,rescue_in jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); p uuid; a jsonb; s jsonb; j integer; r jsonb; q record; receipts jsonb; accepted boolean:=false;
begin
 if u is null or coalesce(auth.jwt()->>'is_anonymous','false')='true' then raise exception 'PlayVolt account required';end if;
 -- Existing item wrapper takes the party lock and updates the sanitized pose.
 r:=soul_harvest_private.campaign_item_pose(pose_in);
 select character into a from public.soul_harvest_character_saves where user_id=u;
 if a is null or coalesce(a->>'lab','false')='true' or coalesce(a->>'journey','0') !~ '^[0-7]$' then
  return r||jsonb_build_object('campaignRescues','[]'::jsonb,'rescueAccepted',false);
 end if;
 j:=coalesce(a->>'journey','0')::integer;
 if r->>'party' is not null and jsonb_typeof(rescue_in)='object' and octet_length(rescue_in::text)<=512
  and rescue_in->>'room'=r->>'party' and rescue_in->>'journey'=j::text then
  p:=(r->>'party')::uuid;
  select pose into s from soul_harvest_private.members where user_id=u and party_id=p and pose_at>now()-interval '5 seconds';
  select * into q from soul_harvest_private.campaign_rescue_catalogue() c
  where c.map_id=s->>'map' and c.map_id=rescue_in->>'map' and c.quest_id=rescue_in->>'quest'
   and coalesce(s->>'dead','false')='false' and abs((s->>'x')::numeric-c.x)<260 and abs((s->>'y')::numeric-(c.y-29))<180
   and jsonb_typeof(a->'broken')='array' and a->'broken' ? ('cage_'||c.quest_id);
  if found then
   -- A rescue can precede talking to the captive in the original story.
   -- Nearby teammates in this same room/journey can receive a ready quest.
   insert into soul_harvest_private.campaign_rescue_receipts(user_id,journey,quest_id)
   select m.user_id,j,q.quest_id from soul_harvest_private.members m
   join public.soul_harvest_character_saves cs on cs.user_id=m.user_id
   where m.party_id=p and m.pose_at>now()-interval '5 seconds' and m.pose->>'map'=q.map_id and coalesce(m.pose->>'dead','false')='false'
    and abs((m.pose->>'x')::numeric-q.x)<900 and abs((m.pose->>'y')::numeric-(q.y-29))<520
    and coalesce(cs.character->>'journey','0')=j::text and coalesce(cs.character->>'lab','false')<>'true'
    and coalesce(cs.character->'quests'->>q.quest_id,'')<>'done'
    and not (coalesce(cs.character->'quests'->>q.quest_id,'')='active' and coalesce(cs.character->'broken' ? ('cage_'||q.quest_id),false))
   on conflict do nothing;
   accepted:=true;
  end if;
 end if;
 delete from soul_harvest_private.campaign_rescue_receipts c where c.user_id=u and
  (c.journey<j or (c.journey=j and (a->'quests'->>c.quest_id='done' or
   (a->'quests'->>c.quest_id='active' and a->'broken' ? ('cage_'||c.quest_id)))));
 select coalesce(jsonb_agg(jsonb_build_object('journey',c.journey,'quest',c.quest_id,'map',d.map_id)),'[]'::jsonb) into receipts
 from soul_harvest_private.campaign_rescue_receipts c join soul_harvest_private.campaign_rescue_catalogue() d on d.quest_id=c.quest_id
 where c.user_id=u and c.journey=j;
 return r||jsonb_build_object('campaignRescues',receipts,'rescueAccepted',accepted);
end $$;
revoke all on function soul_harvest_private.campaign_rescue_pose(jsonb,jsonb) from public,anon,authenticated;
grant execute on function soul_harvest_private.campaign_rescue_pose(jsonb,jsonb) to authenticated;
create or replace function public.soul_harvest_campaign_rescue_pose(pose_in jsonb,rescue_in jsonb default null)
returns jsonb language sql security invoker set search_path='' as $$
 select soul_harvest_private.campaign_rescue_pose(pose_in,rescue_in)
$$;
revoke all on function public.soul_harvest_campaign_rescue_pose(jsonb,jsonb) from public,anon,authenticated;
grant execute on function public.soul_harvest_campaign_rescue_pose(jsonb,jsonb) to authenticated;
commit;
