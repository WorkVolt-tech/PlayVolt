-- Staged only; install after owner approval.
begin;
create table if not exists soul_harvest_private.campaign_relic_receipts(
 user_id uuid not null references auth.users(id) on delete cascade,
 journey integer not null check(journey between 0 and 7),
 relic_id text not null check(relic_id ~ '^[a-z0-9_]{1,64}#[0-9]{1,3}$'),
 created_at timestamptz not null default now(),
 primary key(user_id,journey,relic_id)
);
alter table soul_harvest_private.campaign_relic_receipts enable row level security;
revoke all on soul_harvest_private.campaign_relic_receipts from public,anon,authenticated;
-- Exact original MAPS relic coordinates and region IDs, checked against JS in CI.
create or replace function soul_harvest_private.campaign_relic_catalogue()
returns table(map_id text,relic_id text,region_id text,x integer,y integer)
language sql immutable set search_path='' as $$
 values
    ('road1','road1#0','road',1275,190),
    ('road2','road2#0','road',935,360),
    ('keep1','keep1#0','keep',725,170),
    ('keep1','keep1#1','keep',1195,160),
    ('keep2','keep2#0','keep',1700,300),
    ('wood1','wood1#0','wood',1805,330),
    ('wood1','wood1#1','wood',610,340),
    ('wood3','wood3#0','wood',1075,400),
    ('crypt1','crypt1#0','crypt',1305,400),
    ('crypt1','crypt1#1','crypt',1955,400),
    ('crypt3','crypt3#0','crypt',575,420),
    ('swamp1','swamp1#0','swamp',1375,380),
    ('swamp1','swamp1#1','swamp',2235,370),
    ('swamp3','swamp3#0','swamp',1600,400),
    ('clock1','clock1#0','clock',1225,690),
    ('clock1','clock1#1','clock',1095,580),
    ('clock3','clock3#0','clock',1300,380),
    ('frost1','frost1#0','frost',2105,420),
    ('frost1','frost1#1','frost',355,380),
    ('frost3','frost3#0','frost',1640,330),
    ('sanc1','sanc1#0','sanctuary',655,480),
    ('sanc1','sanc1#1','sanctuary',1300,610),
    ('sanc3','sanc3#0','sanctuary',1180,640),
    ('abyss1','abyss1#0','abyss',300,760),
    ('abyss1','abyss1#1','abyss',1200,400),
    ('abyss1','abyss1#2','abyss',2500,300)
$$;
revoke all on function soul_harvest_private.campaign_relic_catalogue() from public,anon,authenticated;
-- Same original local collision path. Only share a submitted, persisted relic
-- marker from the caller's current room/map/journey, not arbitrary peer metadata.
create or replace function soul_harvest_private.campaign_relic_pose(pose_in jsonb,rescue_in jsonb,relic_in jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); p uuid; a jsonb; s jsonb; j integer; r jsonb; q record; receipts jsonb; accepted boolean:=false;
begin
 if u is null or coalesce(auth.jwt()->>'is_anonymous','false')='true' then raise exception 'PlayVolt account required';end if;
 -- Reuse existing rescue/item wrapper and room lock without changing either RPC.
 r:=soul_harvest_private.campaign_rescue_pose(pose_in,rescue_in);
 select character into a from public.soul_harvest_character_saves where user_id=u;
 if a is null or coalesce(a->>'lab','false')='true' or coalesce(a->>'journey','0') !~ '^[0-7]$' then
  return r||jsonb_build_object('campaignRelics','[]'::jsonb,'relicAccepted',false);
 end if;
 j:=coalesce(a->>'journey','0')::integer;
 if r->>'party' is not null and jsonb_typeof(relic_in)='object' and octet_length(relic_in::text)<=512
  and relic_in->>'room'=r->>'party' and relic_in->>'journey'=j::text then
  p:=(r->>'party')::uuid;
  select pose into s from soul_harvest_private.members where user_id=u and party_id=p and pose_at>now()-interval '5 seconds';
  select * into q from soul_harvest_private.campaign_relic_catalogue() c
  where c.map_id=s->>'map' and c.map_id=relic_in->>'map' and c.relic_id=relic_in->>'relic'
   and coalesce(s->>'dead','false')='false' and abs((s->>'x')::numeric-c.x)<260 and abs((s->>'y')::numeric-(c.y-16))<180
   and jsonb_typeof(a->'relics')='array' and a->'relics' ? c.relic_id;
  if found then
   insert into soul_harvest_private.campaign_relic_receipts(user_id,journey,relic_id)
   select m.user_id,j,q.relic_id from soul_harvest_private.members m
   join public.soul_harvest_character_saves cs on cs.user_id=m.user_id
   where m.party_id=p and m.pose_at>now()-interval '5 seconds' and m.pose->>'map'=q.map_id and coalesce(m.pose->>'dead','false')='false'
    and abs((m.pose->>'x')::numeric-q.x)<900 and abs((m.pose->>'y')::numeric-(q.y-16))<520
    and coalesce(cs.character->>'journey','0')=j::text and coalesce(cs.character->>'lab','false')<>'true'
    and not coalesce(cs.character->'relics' ? q.relic_id,false)
   on conflict do nothing;
   accepted:=true;
  end if;
 end if;
 -- No rewards here: each client applies its own ordinary adventure requirements.
 delete from soul_harvest_private.campaign_relic_receipts c where c.user_id=u and
  (c.journey<j or (c.journey=j and a->'relics' ? c.relic_id));
 select coalesce(jsonb_agg(jsonb_build_object('journey',c.journey,'relic',c.relic_id,'map',d.map_id,'region',d.region_id)),'[]'::jsonb) into receipts
 from soul_harvest_private.campaign_relic_receipts c join soul_harvest_private.campaign_relic_catalogue() d on d.relic_id=c.relic_id
 where c.user_id=u and c.journey=j;
 return r||jsonb_build_object('campaignRelics',receipts,'relicAccepted',accepted);
end $$;
revoke all on function soul_harvest_private.campaign_relic_pose(jsonb,jsonb,jsonb) from public,anon,authenticated;
grant execute on function soul_harvest_private.campaign_relic_pose(jsonb,jsonb,jsonb) to authenticated;
create or replace function public.soul_harvest_campaign_relic_pose(pose_in jsonb,rescue_in jsonb default null,relic_in jsonb default null)
returns jsonb language sql security invoker set search_path='' as $$
 select soul_harvest_private.campaign_relic_pose(pose_in,rescue_in,relic_in)
$$;
revoke all on function public.soul_harvest_campaign_relic_pose(jsonb,jsonb,jsonb) from public,anon,authenticated;
grant execute on function public.soul_harvest_campaign_relic_pose(jsonb,jsonb,jsonb) to authenticated;
commit;
