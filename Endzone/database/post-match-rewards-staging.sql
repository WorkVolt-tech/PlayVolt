-- Step 114 (pending list: "XP shown on the post-match screen"; owner "next"): what a match earned, for the coach who
-- played it. Read-only. Works for coach-vs-coach (registered) matches and computer matches.
-- Returns {status:'pending'} until the match is settled; then the final score from the caller's side, the opponent,
-- coach and franchise XP, and every player of the caller's team with plays and XP (most XP first), named as they were
-- in the match (computer players by their match name, real athletes by their athlete name).
begin;
create function endzone_private.endzone_match_rewards(p_match uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare u uuid:=endzone_private.recruitment_account();m endzone_private.endzone_cpu_matches%rowtype;r endzone_private.endzone_match_rosters%rowtype;
 side text;sc jsonb;fr record;players jsonb;
begin
 if p_match is null then raise exception 'MATCH_REQUIRED';end if;
 select * into m from endzone_private.endzone_cpu_matches where match_id=p_match and coach_user=u;
 if found then
  if m.status<>'settled' then return jsonb_build_object('status',case when m.status='aborted' then 'aborted' else 'pending' end);end if;
  sc:=m.final->'score';
  select coalesce(jsonb_agg(jsonb_build_object('name',coalesce(s->>'aiName',a.name,s->>'position'),'position',s->>'position','plays',(p->>'plays')::int,'xp',(p->>'xp')::int)
    order by (p->>'xp')::int desc,(p->>'plays')::int desc,s->>'position'),'[]'::jsonb) into players
  from jsonb_array_elements(m.results->'players') p
  join jsonb_array_elements(m.snapshot->'home') s on s->>'id'=p->>'id'
  left join public.endzone_athletes a on a.user_id=(s->>'athleteUser')::uuid and a.slot=(s->>'athleteSlot')::int
  where p->>'team'='home';
  return jsonb_build_object('status','settled','kind','cpu','opponent',(select name from endzone_private.endzone_cpu_teams where team_id=m.team_id),
   'score',jsonb_build_object('you',(sc->>'home')::int,'them',(sc->>'away')::int),'noContest',coalesce((m.final->>'medicalNoContest')::boolean,false),
   'coachXp',coalesce((m.results->>'coachXp')::int,0),'franchiseXp',coalesce((m.results->>'franchiseXp')::int,0),'players',players);
 end if;
 select * into r from endzone_private.endzone_match_rosters where match_id=p_match and u in(home_user,away_user);
 if not found then raise exception 'MATCH_REQUIRED';end if;
 side:=case when r.home_user=u then 'home' else 'away' end;
 select final_match->'score' into sc from endzone_private.endzone_registered_match_receipts where match_id=p_match;
 if not found then return jsonb_build_object('status',case when r.status='aborted' then 'aborted' else 'pending' end);end if;
 select coach_xp,franchise_xp into fr from public.endzone_franchise_results where user_id=u and match_id=p_match;
 select coalesce(jsonb_agg(jsonb_build_object('name',coalesce(s->>'aiName',a.name,s->>'position'),'position',s->>'position','plays',x.plays,'xp',x.xp_awarded)
   order by x.xp_awarded desc,x.plays desc,s->>'position'),'[]'::jsonb) into players
 from endzone_private.endzone_match_player_receipts x
 join jsonb_array_elements(r.snapshot->side) s on s->>'id'=x.player_id
 left join public.endzone_athletes a on a.user_id=(s->>'athleteUser')::uuid and a.slot=(s->>'athleteSlot')::int
 where x.match_id=p_match and x.team=side;
 return jsonb_build_object('status','settled','kind','coach','opponent',(select name from public.endzone_franchises where user_id=case when side='home' then r.away_user else r.home_user end),
  'score',jsonb_build_object('you',(sc->>side)::int,'them',(sc->>case when side='home' then 'away' else 'home' end)::int),
  'noContest',coalesce((select (final_match->>'medicalNoContest')::boolean from endzone_private.endzone_registered_match_receipts where match_id=p_match),false),
  'coachXp',coalesce(fr.coach_xp,0),'franchiseXp',coalesce(fr.franchise_xp,0),'players',players);
end$$;
create function public.endzone_match_rewards(p_match uuid) returns jsonb language sql stable security invoker set search_path='' as $$select endzone_private.endzone_match_rewards(p_match)$$;
revoke all on function endzone_private.endzone_match_rewards(uuid),public.endzone_match_rewards(uuid) from public,anon,authenticated;
grant execute on function endzone_private.endzone_match_rewards(uuid),public.endzone_match_rewards(uuid) to authenticated;
commit;
