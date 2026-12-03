-- Bluff rewards are derived solely from the existing immutable account result ledger.
create table bluff_private.bluff_cosmetics(
 user_id uuid primary key references auth.users(id) on delete cascade,
 appearance jsonb not null default '{}'::jsonb
);
alter table bluff_private.bluff_cosmetics enable row level security;
revoke all on bluff_private.bluff_cosmetics from public,anon,authenticated;
alter table bluff_private.bluff_players add column appearance jsonb not null default '{}'::jsonb;
create function bluff_private.bluff_reward_stats(uid uuid) returns jsonb language sql stable set search_path=pg_catalog,bluff_private as $$
 select jsonb_build_object('rounds',count(*),'points',coalesce(sum(points),0),'detective',count(*) filter(where correct_accusation),'sole',count(*) filter(where sole_accuser),'fooled',coalesce(sum(fooled),0),'guesses',count(*) filter(where correct_guess),'imposter',coalesce(sum(points) filter(where role='imposter'),0),'imposterRounds',count(*) filter(where role='imposter')) from bluff_ranked_results where user_id=uid
$$;
create function bluff_private.bluff_trophies() returns table(id text,name text,icon text,metric text,goal integer) language sql immutable set search_path=pg_catalog as $$
 values ('first','First Round','🎖️','rounds',1),('sharp','Sharp Eye','🔍','detective',1),('lone','Lone Detective','🕵️','sole',1),('misdirection','Master of Misdirection','🎭','fooled',5),('reader','Mind Reader','🧠','guesses',1),('veteran','Veteran','⭐','rounds',25),('legend','Bluff Legend','🏆','points',100),
 ('ten','Undercover Rookie','🗝️','rounds',10),('hundred','The Insider','💯','rounds',100),('hunter','Imposter Hunter','🎯','detective',20),('solo','One Against All','🦉','sole',5),('phantom','Phantom','🌑','fooled',25),('oracle','Oracle','🔮','guesses',10),('double','Double Agent','🎲','imposterRounds',20),('elite','Mastermind','💎','points',250),('myth','Untouchable','👑','points',500)
$$;
create function bluff_private.bluff_styles() returns table(kind text,id text,name text,icon text,trophy text) language sql immutable set search_path=pg_catalog as $$
 values
 ('avatar','🎭','Mask','🎭',null),('avatar','🦊','Fox','🦊',null),('avatar','🐙','Octopus','🐙',null),('avatar','🐺','Wolf','🐺',null),('avatar','🦁','Lion','🦁',null),('avatar','🤖','Robot','🤖',null),('avatar','👻','Ghost','👻',null),('avatar','🦅','Eagle','🦅',null),('avatar','🐲','Dragon','🐲',null),('avatar','🕵️','Detective','🕵️',null),('avatar','🐯','Tiger','🐯',null),('avatar','🦈','Shark','🦈',null),
 ('avatar','🦉','Night Watch','🦉','sharp'),('avatar','🥷','Shadow Agent','🥷','misdirection'),('avatar','🧙','Oracle','🧙','reader'),('avatar','🦂','Scorpion','🦂','lone'),('avatar','🐦‍🔥','Phoenix','🐦‍🔥','veteran'),('avatar','👑','Kingpin','👑','legend'),('avatar','🦇','Phantom','🦇','phantom'),('avatar','💀','Untouchable','💀','myth'),
 ('frame','standard','Standard','◻',null),('frame','signal','Signal','🔷','first'),('frame','crimson','Crimson','♦','lone'),('frame','emerald','Emerald','◆','misdirection'),('frame','violet','Violet','🔮','oracle'),('frame','gold','Gold','👑','legend'),('frame','diamond','Diamond','💎','elite'),
 ('theme','default','Original','🔹',null),('theme','crimson','Red Alert','🔴','sharp'),('theme','emerald','Deep Cover','🟢','misdirection'),('theme','violet','Midnight Files','🟣','reader'),('theme','gold','Gold Standard','🟡','legend'),('theme','ice','Cold Case','🧊','hunter'),
 ('title','none','No title','—',null),('title','rookie','Undercover Rookie','🗝️','ten'),('title','sharp','Sharp Eye','🔍','sharp'),('title','lone','Lone Detective','🕵️','lone'),('title','phantom','Phantom','🌑','phantom'),('title','oracle','Oracle','🔮','oracle'),('title','veteran','Veteran','⭐','veteran'),('title','legend','Bluff Legend','🏆','legend'),('title','mastermind','Mastermind','💎','elite'),('title','untouchable','Untouchable','👑','myth'),
 ('badge','none','No badge','—',null),('badge','first','First Round','🎖️','first'),('badge','hunter','Hunter','🎯','hunter'),('badge','double','Double Agent','🎲','double'),('badge','insider','The Insider','💯','hundred'),('badge','elite','Elite','💎','elite')
$$;
create function bluff_private.bluff_valid_style(value jsonb,uid uuid,strict boolean default true) returns jsonb language plpgsql stable set search_path=pg_catalog,bluff_private as $$
declare k text; v text; fallback text; st jsonb:=bluff_reward_stats(uid); item record; result jsonb:='{}';
begin
 if jsonb_typeof(coalesce(value,'{}'))<>'object' then raise exception 'Invalid appearance';end if;
 foreach k in array array['avatar','frame','theme','title','badge'] loop
 fallback:=case k when 'avatar' then '🎭' when 'frame' then 'standard' when 'theme' then 'default' else 'none' end;
 v:=coalesce(value->>k,fallback);
 select s.*,t.metric,t.goal into item from bluff_styles() s left join bluff_trophies() t on t.id=s.trophy where s.kind=k and s.id=v;
 if not found or (item.trophy is not null and (uid is null or coalesce((st->>item.metric)::integer,0)<item.goal)) then
 if strict then raise exception 'Style is locked or unknown: %',k;end if;v:=fallback;
 end if;
 result:=result||jsonb_build_object(k,v);
 end loop;
 return result;
end $$;
create function bluff_private.bluff_rewards(action text default 'get',appearance jsonb default '{}') returns jsonb language plpgsql security definer set search_path=pg_catalog,bluff_private as $$
declare uid uuid:=auth.uid(); st jsonb; chosen jsonb; trophies jsonb; styles jsonb;
begin
 if uid is not null and not exists(select 1 from auth.users where id=uid and not coalesce(is_anonymous,false)) then uid:=null;end if;
 if action='save' then
 if uid is null then raise exception 'Sign in to save your appearance';end if;
 chosen:=bluff_valid_style(appearance,uid);
 insert into bluff_cosmetics(user_id,appearance) values(uid,chosen) on conflict(user_id) do update set appearance=excluded.appearance;
 elsif action='get' then
 select c.appearance into chosen from bluff_cosmetics c where c.user_id=uid;
 chosen:=bluff_valid_style(chosen,uid,false);
 else raise exception 'Unknown reward action';end if;
 st:=bluff_reward_stats(uid);
 select jsonb_agg(to_jsonb(t)||jsonb_build_object('progress',coalesce((st->>t.metric)::integer,0),'unlocked',uid is not null and coalesce((st->>t.metric)::integer,0)>=t.goal) order by t.goal,t.name) into trophies from bluff_trophies() t;
 select jsonb_agg(to_jsonb(s)||jsonb_build_object('unlocked',s.trophy is null or (uid is not null and coalesce((st->>t.metric)::integer,0)>=t.goal),'requirement',t.name) order by s.kind,s.trophy nulls first,s.name) into styles from bluff_styles() s left join bluff_trophies() t on t.id=s.trophy;
 return jsonb_build_object('registered',uid is not null,'appearance',chosen,'stats',st,'trophies',trophies,'styles',styles);
end $$;
revoke all on function bluff_private.bluff_reward_stats(uuid),bluff_private.bluff_trophies(),bluff_private.bluff_styles(),bluff_private.bluff_valid_style(jsonb,uuid,boolean),bluff_private.bluff_rewards(text,jsonb) from public,anon,authenticated;
grant execute on function bluff_private.bluff_rewards(text,jsonb) to anon,authenticated;
create function public.bluff_rewards(action text default 'get',appearance jsonb default '{}') returns jsonb language sql security invoker set search_path=pg_catalog as $$ select bluff_private.bluff_rewards(action,appearance) $$;
revoke all on function public.bluff_rewards(text,jsonb) from public,anon,authenticated;
grant execute on function public.bluff_rewards(text,jsonb) to anon,authenticated;
-- Add only public cosmetic IDs to authorized projections. No extra identity or role information.
create function bluff_private.bluff_add_appearance(data jsonb) returns jsonb language sql stable set search_path=pg_catalog,bluff_private as $$
 select case when jsonb_typeof(data->'players')='array' then jsonb_set(data,'{players}',coalesce((select jsonb_agg(x.value||jsonb_build_object('appearance',coalesce(p.appearance,'{}'::jsonb)) order by x.ordinality) from jsonb_array_elements(data->'players') with ordinality x(value,ordinality) left join bluff_players p on p.id=(x.value->>'id')::uuid),'[]')) else data end
$$;
revoke all on function bluff_private.bluff_add_appearance(jsonb) from public,anon,authenticated;
create function bluff_private.bluff_cosmetic_room(action text,room_code text,seat_token text,payload jsonb default '{}') returns jsonb language plpgsql security definer set search_path=pg_catalog,bluff_private as $$
declare d jsonb; style jsonb; uid uuid:=auth.uid(); chosen jsonb;
begin
 if action in ('create','join') then
 if uid is not null and not exists(select 1 from auth.users where id=uid and not coalesce(is_anonymous,false)) then raise exception 'Use guest play without anonymous sign-in';end if;
 select c.appearance into chosen from bluff_cosmetics c where c.user_id=uid;
 style:=bluff_valid_style(coalesce(payload->'appearance',chosen,'{}')||jsonb_build_object('avatar',coalesce(payload->>'emoji',chosen->>'avatar','🎭')),uid);
 payload:=jsonb_set(coalesce(payload,'{}'),'{emoji}',to_jsonb(style->>'avatar'));
 end if;
 d:=bluff_account_room_action(action,room_code,seat_token,payload);
 if action in ('create','join') then update bluff_players set appearance=style where id=(d->>'me')::uuid;end if;
 return bluff_add_appearance(d);
end $$;
revoke all on function bluff_private.bluff_cosmetic_room(text,text,text,jsonb) from public,anon,authenticated;
grant execute on function bluff_private.bluff_cosmetic_room(text,text,text,jsonb) to anon,authenticated;
create or replace function public.bluff_room_action(action text,room_code text,seat_token text,payload jsonb default '{}') returns jsonb language sql security invoker set search_path=pg_catalog as $$ select bluff_private.bluff_cosmetic_room(action,room_code,seat_token,payload) $$;
revoke execute on function bluff_private.bluff_account_room_action(text,text,text,jsonb) from anon,authenticated;
-- Keep TV validation in the original gateway; enrich only its already-redacted roster.
create function bluff_private.bluff_cosmetic_tv(action text,tv_token text default '',pair_code text default '',room_code text default '',seat_token text default '') returns jsonb language plpgsql security definer set search_path=pg_catalog,bluff_private as $$
begin return bluff_add_appearance(bluff_tv(action,tv_token,pair_code,room_code,seat_token));end $$;
revoke all on function bluff_private.bluff_cosmetic_tv(text,text,text,text,text) from public,anon,authenticated;
grant execute on function bluff_private.bluff_cosmetic_tv(text,text,text,text,text) to anon,authenticated;
create or replace function public.bluff_tv(action text,tv_token text default '',pair_code text default '',room_code text default '',seat_token text default '') returns jsonb language sql security invoker set search_path=pg_catalog as $$ select bluff_private.bluff_cosmetic_tv(action,tv_token,pair_code,room_code,seat_token) $$;
revoke execute on function bluff_private.bluff_tv(text,text,text,text,text) from anon,authenticated;
notify pgrst,'reload schema';
