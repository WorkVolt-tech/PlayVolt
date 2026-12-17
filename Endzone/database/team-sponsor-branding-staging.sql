-- Stage after sponsorship and AI gear migrations. Capture active team brands once, preserving older snapshots.
begin;
create or replace function endzone_private.endzone_capture_match_rosters(p_match uuid,p_home uuid,p_away uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare old endzone_private.endzone_match_rosters%rowtype;j jsonb;n int;
begin
 if p_match is null or p_home is null or p_away is null or p_home=p_away then raise exception 'INVALID_MATCH';end if;
 -- Trusted caller authenticates both coaches and their match acceptance before invoking.
 perform user_id from public.endzone_franchises where user_id in(p_home,p_away) order by user_id for update;
 get diagnostics n=row_count;
 if n<>2 then raise exception 'FRANCHISE_REQUIRED';end if;
 select * into old from endzone_private.endzone_match_rosters where match_id=p_match;
 if found then
  if old.home_user<>p_home or old.away_user<>p_away then raise exception 'MATCH_CONFLICT';end if;
  return old.snapshot||jsonb_build_object('status',old.status);
 end if;
 if exists(select 1 from endzone_private.endzone_career_settlements where match_id=p_match) then raise exception 'MATCH_CLOSED';end if;
 if exists(select 1 from endzone_private.endzone_match_roster_locks where franchise_user in(p_home,p_away)) then raise exception 'ROSTER_LOCKED';end if;
 -- One statement snapshot for both rosters, including their current health/attributes.
 select jsonb_build_object('matchId',p_match,'homeUser',p_home,'awayUser',p_away,
 'sponsors',jsonb_build_object(
 'home',(select brand from endzone_private.endzone_sponsor_contracts where user_id=p_home and subject_slot=0 and starts_at<=now() and ends_at>now() order by starts_at desc,contract_id limit 1),
 'away',(select brand from endzone_private.endzone_sponsor_contracts where user_id=p_away and subject_slot=0 and starts_at<=now() and ends_at>now() order by starts_at desc,contract_id limit 1)),
 'leadership',jsonb_build_object('home',(select jsonb_build_object('attributes',c.attributes,'skills',c.skills) from public.endzone_coaches c where c.user_id=p_home),'away',(select jsonb_build_object('attributes',c.attributes,'skills',c.skills) from public.endzone_coaches c where c.user_id=p_away)),
 'home',endzone_private.endzone_capture_roster_team(p_match,p_home,'home'),
 'away',endzone_private.endzone_capture_roster_team(p_match,p_away,'away')) into j;
 if jsonb_array_length(j->'home') not between 22 and 53 or jsonb_array_length(j->'away') not between 22 and 53 then raise exception 'INVALID_ROSTER';end if;
 insert into endzone_private.endzone_match_rosters(match_id,home_user,away_user,snapshot) values(p_match,p_home,p_away,j);
 insert into endzone_private.endzone_match_roster_locks(franchise_user,match_id) values(p_home,p_match),(p_away,p_match);
 return j||jsonb_build_object('status','locked');
end$$;
revoke all on function endzone_private.endzone_capture_match_rosters(uuid,uuid,uuid) from public,anon,authenticated;
commit;
