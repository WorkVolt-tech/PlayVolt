-- Bluff-only account progression. Existing account and profile tables are read, never modified.
create unique index bluff_one_account_per_active_room on bluff_private.bluff_players(room_id,user_id) where user_id is not null and not departed;
create table bluff_private.bluff_ranked_results(
 game_id uuid not null references bluff_private.bluff_games(id) on delete restrict,
 user_id uuid not null references auth.users(id) on delete cascade,
 role text not null check(role in ('imposter','crewmate','confused','detective')),
 points integer not null check(points>=0), correct_accusation boolean not null, sole_accuser boolean not null,
 fooled integer not null check(fooled>=0), correct_guess boolean not null,
 recorded_at timestamptz not null default clock_timestamp(),
 primary key(game_id,user_id)
);
create index bluff_ranked_user_idx on bluff_private.bluff_ranked_results(user_id);
alter table bluff_private.bluff_ranked_results enable row level security;
revoke all on bluff_private.bluff_ranked_results from public,anon,authenticated;
-- Scores are only awarded by the existing private server-side finish function.
-- Guests, anonymous-auth identities, spectators and seats with no submitted clue/vote/guess never receive permanent credit.
create function bluff_private.bluff_record_ranked_result() returns trigger language plpgsql set search_path=pg_catalog,bluff_private as $$
begin
 insert into bluff_ranked_results(game_id,user_id,role,points,correct_accusation,sole_accuser,fooled,correct_guess)
 select new.game_id,p.user_id,gp.role,new.base+new.bonus,
 gp.role<>'imposter' and new.base=1,gp.role<>'imposter' and new.bonus=2,
 case when gp.role='imposter' then new.base else 0 end,gp.role='imposter' and new.bonus=1
 from bluff_players p join auth.users u on u.id=p.user_id
 join bluff_game_players gp on gp.player_id=p.id and gp.game_id=new.game_id
 where p.id=new.player_id and not coalesce(u.is_anonymous,false) and not p.spectator
 and (exists(select 1 from bluff_clues c where c.game_id=new.game_id and c.player_id=p.id)
 or exists(select 1 from bluff_votes v where v.game_id=new.game_id and v.player_id=p.id)
 or exists(select 1 from bluff_guesses g where g.game_id=new.game_id and g.player_id=p.id and trim(g.guess)<>''))
 on conflict(game_id,user_id) do nothing;
 return new;
end $$;
revoke all on function bluff_private.bluff_record_ranked_result() from public,anon,authenticated;
create trigger bluff_record_ranked_result after insert on bluff_private.bluff_scores for each row execute function bluff_private.bluff_record_ranked_result();
-- Derived totals are immutable to clients. Public board exposes display names and aggregates, not account IDs or emails.
create function bluff_private.bluff_rankings(metric text default 'points') returns jsonb
language plpgsql security definer set search_path=pg_catalog,bluff_private as $$
declare uid uuid:=auth.uid(); board jsonb; mine jsonb;
begin
 if metric not in ('points','imposter','detective','fooled','guesses') then raise exception 'Invalid ranking'; end if;
 with stats as (
 select r.user_id,count(*)::integer as rounds, sum(r.points)::integer as points,
 coalesce(sum(r.points) filter(where r.role='imposter'),0)::integer as imposter,
 count(*) filter(where r.correct_accusation)::integer as detective,
 sum(r.fooled)::integer as fooled,count(*) filter(where r.correct_guess)::integer as guesses,
 count(*) filter(where r.sole_accuser)::integer as sole
 from bluff_ranked_results r group by r.user_id
 ), ranked as (
 select s.*,coalesce(nullif(trim(p.nickname),''),'PlayVolt player') as name,
 dense_rank() over(order by case metric when 'imposter' then s.imposter when 'detective' then s.detective when 'fooled' then s.fooled when 'guesses' then s.guesses else s.points end desc) as rank
 from stats s left join public.profiles p on p.id=s.user_id
 ), limited as (select * from ranked order by rank,name,user_id limit 50)
 select coalesce((select jsonb_agg(jsonb_build_object('rank',rank,'name',name,'rounds',rounds,'points',points,'imposter',imposter,'detective',detective,'fooled',fooled,'guesses',guesses,'isMe',coalesce(user_id=uid,false)) order by rank,name,user_id) from limited),'[]'::jsonb),
 (select jsonb_build_object('rank',rank,'rounds',rounds,'points',points,'imposter',imposter,'detective',detective,'fooled',fooled,'guesses',guesses,'sole',sole,
 'achievements',to_jsonb(array_remove(array[case when rounds>=1 then 'First Round' end,case when detective>=1 then 'Sharp Eye' end,case when sole>=1 then 'Lone Detective' end,case when fooled>=5 then 'Master of Misdirection' end,case when guesses>=1 then 'Mind Reader' end,case when rounds>=25 then 'Veteran' end,case when points>=100 then 'Bluff Legend' end],null))) from ranked where user_id=uid)
 into board,mine;
 return jsonb_build_object('metric',metric,'leaders',board,'mine',mine);
end $$;
revoke all on function bluff_private.bluff_rankings(text) from public,anon,authenticated;
grant execute on function bluff_private.bluff_rankings(text) to anon,authenticated;
create function public.bluff_rankings(metric text default 'points') returns jsonb language sql security invoker set search_path=pg_catalog as $$ select bluff_private.bluff_rankings(metric) $$;
revoke all on function public.bluff_rankings(text) from public,anon,authenticated;
grant execute on function public.bluff_rankings(text) to anon,authenticated;
-- Account status in snapshots is computed from the verified seat; no identity accepted in payload.
create function bluff_private.bluff_account_room_action(action text,room_code text,seat_token text,payload jsonb default '{}'::jsonb) returns jsonb
language plpgsql security definer set search_path=pg_catalog,bluff_private as $$
declare result jsonb; p bluff_players%rowtype; registered boolean:=false; saved boolean:=false;
begin
 if auth.uid() is not null and coalesce(auth.jwt()->>'is_anonymous','false')='true' then raise exception 'Use guest play without anonymous sign-in'; end if;
 result:=bluff_room_action(action,room_code,seat_token,payload);
 if action='leave' then return result; end if;
 select * into p from bluff_players where id=(result->>'me')::uuid;
 registered:=p.user_id is not null and p.user_id=auth.uid();
 if registered and result->>'phase'='reveal' then
 select exists(select 1 from bluff_ranked_results r where r.game_id=(result->>'gameId')::uuid and r.user_id=p.user_id) into saved;
 end if;
 return result||jsonb_build_object('registered',coalesce(registered,false),'rankedSaved',saved);
end $$;
revoke all on function bluff_private.bluff_account_room_action(text,text,text,jsonb) from public,anon,authenticated;
grant execute on function bluff_private.bluff_account_room_action(text,text,text,jsonb) to anon,authenticated;
create or replace function public.bluff_room_action(action text,room_code text,seat_token text,payload jsonb default '{}'::jsonb) returns jsonb language sql security invoker set search_path=pg_catalog as $$ select bluff_private.bluff_account_room_action(action,room_code,seat_token,payload) $$;
-- The old private gateway is no longer directly callable by client roles.
revoke execute on function bluff_private.bluff_room_action(text,text,text,jsonb) from anon,authenticated;
notify pgrst,'reload schema';
