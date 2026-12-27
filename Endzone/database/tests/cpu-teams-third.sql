-- Step 108c: 24 computer teams, three per tier 1–8.
begin;
do $$begin
 if (select count(*) from endzone_private.endzone_cpu_teams)<>24 or exists(select tier from endzone_private.endzone_cpu_teams group by tier having count(*)<>3) or (select max(tier) from endzone_private.endzone_cpu_teams)<>8 then raise exception 'three per tier';end if;
 if exists(select 1 from endzone_private.endzone_cpu_teams t where (select count(*) from endzone_private.endzone_cpu_players p where p.team_id=t.team_id)<>32) then raise exception 'rosters';end if;
end$$;
rollback;
