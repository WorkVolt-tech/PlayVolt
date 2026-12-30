-- Depends on team_match_foundation.sql. Private server-clock simulation.
-- Provisional movement constants match existing 1v1 (180 units/s, gravity 900, jump 360).
-- Up affects aim only; Down crouches on the flat floor; no platforms or plunge attacks yet.
alter table soul_harvest_private.soul_harvest_team_matches add column simulated_at timestamptz;
alter table soul_harvest_private.soul_harvest_team_fighters
 add column vy numeric not null default 0,
 add column aim_up boolean not null default false,
 add column crouched boolean not null default false;
-- Internal only: trusted callers supply server time, never a client timestamp.
create function soul_harvest_private.soul_harvest_team_advance(p_match uuid,p_at timestamptz)
returns void language plpgsql security invoker set search_path='' as $$
declare m soul_harvest_private.soul_harvest_team_matches%rowtype; f soul_harvest_private.soul_harvest_team_fighters%rowtype;
 t timestamptz; prev timestamptz; dt numeric; move_dt numeric; dir integer; height numeric; velocity numeric; fresh boolean; ground_crouch boolean;
begin
 perform pg_catalog.pg_advisory_xact_lock(812423622);
 select * into m from soul_harvest_private.soul_harvest_team_matches where id=p_match;
 if m.id is null or p_at is null or not exists(select 1 from soul_harvest_private.soul_harvest_team_rooms where id=m.room_id and phase in ('locked','active')) then return;end if;
 t:=least(p_at,m.ends_at);prev:=greatest(m.starts_at,coalesce(m.simulated_at,m.starts_at));
 if t<=prev then return;end if;
 dt:=extract(epoch from t-prev);
 for f in select * from soul_harvest_private.soul_harvest_team_fighters where match_id=p_match loop
  fresh:=coalesce(f.input_at+interval '350 milliseconds'>t,false) and f.hp>0;
  move_dt:=case when f.hp>0 and f.input_at is not null then greatest(0,extract(epoch from least(t,f.input_at+interval '350 milliseconds')-greatest(prev,f.input_at))) else 0 end;
  dir:=case when 'left'=any(f.held) and not ('right'=any(f.held)) then -1 when 'right'=any(f.held) and not ('left'=any(f.held)) then 1 else 0 end;
  ground_crouch:=('down'=any(f.held) and f.y=0 and f.vy=0);
  height:=f.y;velocity:=f.vy;
  if f.y>0 or f.vy>0 then
   height:=greatest(0,f.y+f.vy*dt-450*dt*dt);
   velocity:=case when height=0 then 0 else f.vy-900*dt end;
  end if;
  update soul_harvest_private.soul_harvest_team_fighters set
   x=greatest(24,least(576,f.x+dir*180*move_dt*case when ground_crouch then 0 else 1 end)),
   y=height,vy=velocity,
   facing=case when move_dt>0 and dir<>0 then dir else f.facing end,
   held=case when fresh then f.held else array[]::text[] end,
   aim_up=fresh and 'up'=any(f.held),
   crouched=fresh and 'down'=any(f.held) and height=0 and velocity=0
  where match_id=p_match and seat_id=f.seat_id;
 end loop;
 update soul_harvest_private.soul_harvest_team_matches set simulated_at=t where id=p_match;
end $$;
revoke all on function soul_harvest_private.soul_harvest_team_advance(uuid,timestamptz) from public,anon,authenticated;
create or replace function soul_harvest_private.soul_harvest_team_match_input(p_match uuid,p_seq bigint,p_held text[],p_token text)
returns boolean language plpgsql security invoker set search_path='' as $$
declare sid uuid; t timestamptz; m soul_harvest_private.soul_harvest_team_matches%rowtype; n integer; old_held text[];
begin
 if p_seq is null or p_seq<0 or p_seq>9007199254740991 or p_held is null or coalesce(array_ndims(p_held),1)<>1 or cardinality(p_held)>12 then raise exception 'Invalid input';end if;
 if exists(select 1 from unnest(p_held) a where a is null or a not in ('left','right','up','down','jump','attack','dash','skill1','skill2','hpPotion','mpPotion','reload')) or cardinality(p_held)<>(select count(distinct a) from unnest(p_held) a) then raise exception 'Invalid input';end if;
 perform pg_catalog.pg_advisory_xact_lock(812423622);
 sid:=soul_harvest_private.soul_harvest_team_match_seat(p_token);
 select * into m from soul_harvest_private.soul_harvest_team_matches where id=p_match;
 if m.id is null or not exists(select 1 from soul_harvest_private.soul_harvest_team_fighters where match_id=p_match and seat_id=sid) then raise exception 'Match membership required'; end if;
 t:=clock_timestamp();
 if t<m.starts_at or t>=m.ends_at or not exists(select 1 from soul_harvest_private.soul_harvest_team_rooms where id=m.room_id and phase in ('locked','active')) then return false;end if;
 -- Advance everyone using the prior inputs before replacing this caller's intent.
 perform soul_harvest_private.soul_harvest_team_advance(p_match,t);
 select held into old_held from soul_harvest_private.soul_harvest_team_fighters where match_id=p_match and seat_id=sid;
 update soul_harvest_private.soul_harvest_team_fighters set held=p_held,input_seq=p_seq,input_at=t,
 vy=case when 'jump'=any(p_held) and not ('jump'=any(old_held)) and y=0 and vy=0 and not ('down'=any(p_held)) then 360 else vy end,
 aim_up='up'=any(p_held),
 crouched=('down'=any(p_held) and y=0 and vy=0)
 where match_id=p_match and seat_id=sid and hp>0 and input_seq<p_seq;
 get diagnostics n=row_count;
 if n=1 then
  update soul_harvest_private.soul_harvest_team_seats set seen_at=t where id=sid;
  update soul_harvest_private.soul_harvest_team_rooms set phase='active' where id=m.room_id and phase='locked';
 end if;
 return n=1;
end $$;
-- Authenticated private read/advance path, to be called by a future match gateway.
create function soul_harvest_private.soul_harvest_team_snapshot(p_match uuid,p_token text)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare sid uuid; m soul_harvest_private.soul_harvest_team_matches%rowtype; t timestamptz;
begin
 perform pg_catalog.pg_advisory_xact_lock(812423622);
 sid:=soul_harvest_private.soul_harvest_team_match_seat(p_token);
 if not exists(select 1 from soul_harvest_private.soul_harvest_team_fighters where match_id=p_match and seat_id=sid) then raise exception 'Match membership required';end if;
 t:=clock_timestamp();
 perform soul_harvest_private.soul_harvest_team_advance(p_match,t);
 select * into m from soul_harvest_private.soul_harvest_team_matches where id=p_match;
 update soul_harvest_private.soul_harvest_team_seats set seen_at=t where id=sid;
 return jsonb_build_object('id',m.id,'you',sid,'serverNow',t,'startsAt',m.starts_at,'endsAt',m.ends_at,'phase',(select phase from soul_harvest_private.soul_harvest_team_rooms where id=m.room_id),
 'fighters',(select jsonb_agg(jsonb_build_object('id',f.seat_id,'nickname',s.nickname,'team',f.team,'slot',f.team_slot,'x',f.x,'y',f.y,'vy',f.vy,'facing',f.facing,'hp',f.hp,'mp',f.mp,'aimUp',f.aim_up,'crouched',f.crouched,'inputSeq',f.input_seq) order by f.team,f.team_slot) from soul_harvest_private.soul_harvest_team_fighters f join soul_harvest_private.soul_harvest_team_seats s on s.id=f.seat_id where f.match_id=m.id));
end $$;
revoke all on function soul_harvest_private.soul_harvest_team_snapshot(uuid,text) from public,anon,authenticated;
