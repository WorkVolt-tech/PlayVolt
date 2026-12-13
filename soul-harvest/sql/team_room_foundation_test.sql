-- Run within a rollback transaction after team_room_foundation.sql.
do $test$ declare r uuid; r2 uuid; begin
 insert into soul_harvest_private.soul_harvest_team_rooms(code) values('A1B2C3D4') returning id into r;
 if soul_harvest_private.soul_harvest_team_room_ready(r) then raise exception 'empty ready'; end if;
 for i in 1..4 loop
 insert into soul_harvest_private.soul_harvest_team_seats(room_id,guest_token_hash,nickname,team,team_slot,is_host,ready)
 values(r,decode(lpad(i::text,64,'0'),'hex'),'Test '||i,case when i<=2 then 1 else 2 end,1+((i-1)%2),i=1,true);
 end loop;
 if not soul_harvest_private.soul_harvest_team_room_ready(r) then raise exception 'four ready'; end if;
 update soul_harvest_private.soul_harvest_team_seats set ready=false where room_id=r and team=2 and team_slot=2;
 if soul_harvest_private.soul_harvest_team_room_ready(r) then raise exception 'unready'; end if;
 update soul_harvest_private.soul_harvest_team_seats set ready=true,seen_at=now()-interval '100 seconds' where room_id=r and team=2 and team_slot=2;
 if soul_harvest_private.soul_harvest_team_room_ready(r) then raise exception 'stale ready'; end if;
 begin
 insert into soul_harvest_private.soul_harvest_team_seats(room_id,guest_token_hash,nickname,team,team_slot) values(r,decode(lpad('5',64,'0'),'hex'),'Overflow',1,1);
 raise exception 'duplicate seat permitted'; exception when unique_violation then null; end;
 begin
 insert into soul_harvest_private.soul_harvest_team_seats(room_id,guest_token_hash,nickname,team,team_slot) values(r,decode(lpad('6',64,'0'),'hex'),'Overflow',1,3);
 raise exception 'invalid slot permitted'; exception when check_violation then null; end;
 insert into soul_harvest_private.soul_harvest_team_rooms(code) values('B1B2C3D4') returning id into r2;
 begin
 insert into soul_harvest_private.soul_harvest_team_seats(room_id,nickname,team,team_slot) values(r2,'No identity',1,1);
 raise exception 'missing identity permitted'; exception when check_violation then null; end;
 begin
 insert into soul_harvest_private.soul_harvest_team_seats(room_id,guest_token_hash,nickname,team,team_slot) values(r2,decode(lpad('1',64,'0'),'hex'),'Duplicate guest',1,1);
 raise exception 'duplicate credential permitted'; exception when unique_violation then null; end;
 if has_table_privilege('anon','soul_harvest_private.soul_harvest_team_seats','SELECT') or has_table_privilege('authenticated','soul_harvest_private.soul_harvest_team_seats','INSERT') or has_function_privilege('authenticated','soul_harvest_private.soul_harvest_team_room_ready(uuid)','EXECUTE') then raise exception 'public access'; end if;
 delete from soul_harvest_private.soul_harvest_team_rooms where id=r;
 if exists(select 1 from soul_harvest_private.soul_harvest_team_seats where room_id=r) then raise exception 'orphan seat';end if;
 end $test$;
 select 10 as checks_passed;
