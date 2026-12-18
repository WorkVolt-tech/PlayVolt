-- Run against migrated database, using transactional fixtures only.
begin;
do $test$
declare g jsonb[]; h jsonb; i int; r jsonb; j jsonb; roomcode text; othercode text; tok text; rid uuid; md text; v jsonb;
begin
 for i in 1..5 loop
  g:=array_append(g,public.drop_block_guest_action('register','',jsonb_build_object('nickname','Reliability Test '||i),''));
 end loop;
 foreach md in array array['classic','power','gravity','speed','elimination','territory','chaos','collapse','team'] loop
  r:=public.drop_block_guest_action('create','',jsonb_build_object('mode',md,'maxPlayers',8),g[1]->>'guestToken');
  roomcode:=r->>'code';tok:=r->>'displayToken';
  begin
   perform public.drop_block_guest_action('create','',jsonb_build_object('mode','classic','maxPlayers',8),g[1]->>'guestToken');
   raise exception 'Duplicate room creation accepted';
  exception when others then if sqlerrm not like 'Leave your existing room%' then raise;end if;end;
  r:=public.drop_block_guest_action('create','',jsonb_build_object('mode','classic','maxPlayers',8),g[5]->>'guestToken');othercode:=r->>'code';
  begin
   perform public.drop_block_guest_action('join',othercode,'{}',g[1]->>'guestToken');raise exception 'Duplicate membership accepted';
  exception when others then if sqlerrm not like 'Leave your existing room%' then raise;end if;end;
  perform public.drop_block_membership('leave',othercode,g[5]->>'guestToken');
  for i in 2..(case when md='team' then 4 else 3 end) loop
   perform public.drop_block_guest_action('join',roomcode,'{}',g[i]->>'guestToken');
   perform public.drop_block_guest_action('ready',roomcode,'{"ready":true}',g[i]->>'guestToken');
  end loop;
  select id into rid from public.drop_block_rooms where code=roomcode;
  update public.drop_block_players set last_seen_at=now()-interval '2 minutes' where room_id=rid and user_id=(g[2]->>'guestId')::uuid;
  begin
   perform public.drop_block_guest_action('start',roomcode,'{}',g[1]->>'guestToken');raise exception 'Away player allowed to start';
  exception when others then if sqlerrm not like 'A player is away%' then raise;end if;end;
  perform public.drop_block_guest_action('ready',roomcode,'{"ready":true}',g[2]->>'guestToken');
  r:=public.drop_block_guest_action('start',roomcode,'{}',g[1]->>'guestToken');
  if md='speed' then
   update public.drop_block_rooms set speed_round_opens_at=clock_timestamp()-interval '1 second' where id=rid;
   r:=public.drop_block_guest_action('drop',roomcode,'{"column":0}',g[1]->>'guestToken');
   perform public.drop_block_membership('leave',roomcode,g[2]->>'guestToken');
   r:=public.drop_block_guest_action('drop',roomcode,'{"column":1}',g[3]->>'guestToken');
   if (r->>'roundNumber')::int<>2 then raise exception 'Speed did not advance';end if;
  else
   v:=jsonb_build_object('column',0,'expectedMatch',r->'matchNumber','expectedRound',r->'roundNumber','expectedMove',r->'moveCount','expectedTurn',r->'turnSeat','expectedDeadline',r->'turnDeadline');
   r:=public.drop_block_guest_action('drop',roomcode,v,g[1]->>'guestToken');
   begin
    perform public.drop_block_guest_action('drop',roomcode,v,g[1]->>'guestToken');raise exception 'Stale move accepted';
   exception when others then if sqlerrm not like 'Game state changed%' then raise;end if;end;
   perform public.drop_block_membership('leave',roomcode,g[2]->>'guestToken');
   j:=public.drop_block_tv_state(roomcode,tok);
   if (j->>'turnSeat')::int<>3 then raise exception 'Departed turn not skipped in %',md;end if;
  end if;
  if md='team' then perform public.drop_block_membership('leave',roomcode,g[4]->>'guestToken');end if;
  perform public.drop_block_membership('leave',roomcode,g[3]->>'guestToken');
  j:=public.drop_block_tv_state(roomcode,tok);
  if j->>'status'<>'cancelled' then raise exception 'No Contest failed in %',md;end if;
  if exists(select 1 from public.drop_block_results where room_id=rid) then raise exception 'Unearned rewards in %',md;end if;
  r:=public.drop_block_guest_action('rematch',roomcode,'{}',g[1]->>'guestToken');
  if r->>'status'<>'lobby' or jsonb_array_length(r->'players')<>1 then raise exception 'Rematch did not remove departed seats in %',md;end if;
  perform public.drop_block_guest_action('join',roomcode,'{}',g[5]->>'guestToken');
  update public.drop_block_players set last_seen_at=now()-interval '2 minutes' where room_id=rid and user_id=(g[5]->>'guestId')::uuid;
  perform public.drop_block_membership('prune',roomcode,g[1]->>'guestToken');
  j:=public.drop_block_tv_state(roomcode,tok);
  if jsonb_array_length(j->'players')<>1 then raise exception 'Prune did not remove inactive seat in %',md;end if;
  perform public.drop_block_membership('leave',roomcode,g[1]->>'guestToken');
  if exists(select 1 from public.drop_block_rooms where id=rid) then raise exception 'Empty lobby was not deleted';end if;
  begin
   perform public.drop_block_tv_state(roomcode,tok);raise exception 'Deleted room still on TV';
  exception when others then if sqlerrm not like 'TV display link is unavailable or expired%' then raise;end if;end;
 end loop;
 -- Expired tokens are rejected, and registration creates a distinct identity.
 update public.drop_block_guest_sessions set expires_at=clock_timestamp()-interval '1 second' where guest_id=(g[2]->>'guestId')::uuid;
 begin
  perform public.drop_block_membership('rooms','',g[2]->>'guestToken');raise exception 'Expired guest accepted';
 exception when others then if sqlerrm not like 'Your play session has expired%' then raise;end if;end;
 h:=public.drop_block_guest_action('register','',jsonb_build_object('nickname','Recovered Guest'),'');
 if h->>'guestId'=g[2]->>'guestId' then raise exception 'Guest identity was reused';end if;
end $test$;
rollback;
select 'All nine mode reliability, rematch, prune and guest expiry regressions passed (rolled back)' as result;
