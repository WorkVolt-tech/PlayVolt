-- Run after team_match_loadouts.sql inside rollback transaction.
do $test$ declare a jsonb;b jsonb;c jsonb;d jsonb;mid uuid;sid uuid;cid uuid;ta text;tb text;tc text;td text;t timestamptz;begin
 if soul_harvest_private.soul_harvest_team_saved_weapon('{"eq":{"weapon":"a"},"inv":[{"uid":"a","slot":"weapon","base":"hunter_spear"}]}'::jsonb)<>'hunter_spear' then raise exception 'equipped weapon';end if;
 if soul_harvest_private.soul_harvest_team_saved_weapon('{"eq":{"weapon":"a"},"inv":[{"uid":"b","slot":"weapon","base":"hunter_spear"}]}'::jsonb)<>'rusty_sword' then raise exception 'missing instance';end if;
 if soul_harvest_private.soul_harvest_team_saved_weapon('{"eq":{"weapon":"a"},"inv":[{"uid":"a","slot":"weapon","base":"unknown"}]}'::jsonb)<>'rusty_sword' then raise exception 'unknown weapon';end if;
 if soul_harvest_private.soul_harvest_team_saved_weapon('{"eq":{"weapon":"a"},"inv":[{"uid":"a","slot":"armor","base":"hunter_spear"}]}'::jsonb)<>'rusty_sword' then raise exception 'wrong slot';end if;
 if soul_harvest_private.soul_harvest_team_saved_weapon('{"inv":{}}'::jsonb)<>'rusty_sword' then raise exception 'malformed inventory';end if;
 if soul_harvest_private.soul_harvest_team_weapon_profile('hunter_spear')->>'reach'<>'135' or soul_harvest_private.soul_harvest_team_weapon_profile('reaper_scythe')->>'damage'<>'17' then raise exception 'profile values';end if;
 perform set_config('request.jwt.claims','{"role":"anon"}',true);perform set_config('request.jwt.claim.sub','',true);
 a:=public.soul_harvest_team_lobby('create',null,1,'Alpha',null);ta:=a->>'guest_token';sid:=(a->>'you')::uuid;
 b:=public.soul_harvest_team_lobby('join',a->>'code',1,'Bravo',null);tb:=b->>'guest_token';
 c:=public.soul_harvest_team_lobby('join',a->>'code',2,'Charlie',null);tc:=c->>'guest_token';cid:=(c->>'you')::uuid;
 d:=public.soul_harvest_team_lobby('join',a->>'code',2,'Delta',null);td:=d->>'guest_token';
 perform public.soul_harvest_team_lobby('ready',null,null,null,ta);perform public.soul_harvest_team_lobby('ready',null,null,null,tb);perform public.soul_harvest_team_lobby('ready',null,null,null,tc);perform public.soul_harvest_team_lobby('ready',null,null,null,td);
 mid:=soul_harvest_private.soul_harvest_team_match_start(ta);
 if (select count(*) from soul_harvest_private.soul_harvest_team_fighters where match_id=mid and weapon_id='rusty_sword' and skill_ids=array['bat','blood'])<>4 then raise exception 'guest defaults';end if;
 t:=clock_timestamp()-interval '5 seconds';
 update soul_harvest_private.soul_harvest_team_matches set starts_at=t,simulated_at=t where id=mid;
 update soul_harvest_private.soul_harvest_team_rooms set phase='active' where id=(a->>'id')::uuid;
 update soul_harvest_private.soul_harvest_team_fighters set x=100,weapon_id='reaper_scythe' where match_id=mid and seat_id=sid;
 update soul_harvest_private.soul_harvest_team_fighters set x=210 where match_id=mid and seat_id=cid;
 perform soul_harvest_private.soul_harvest_team_attack(mid,sid,array['right','attack'],array[]::text[],t);
 if (select hp from soul_harvest_private.soul_harvest_team_fighters where match_id=mid and seat_id=cid)<>83 then raise exception 'scythe damage/reach';end if;
 if (select weapon_ready_at from soul_harvest_private.soul_harvest_team_fighters where match_id=mid and seat_id=sid)<>t+interval '850 milliseconds' then raise exception 'scythe cooldown';end if;
 if has_function_privilege('anon','soul_harvest_private.soul_harvest_team_saved_weapon(jsonb)','EXECUTE') or has_function_privilege('authenticated','soul_harvest_private.soul_harvest_team_snapshot_loadout()','EXECUTE') then raise exception 'private grants';end if;
end $test$;
select 10 as loadout_checks_passed;
