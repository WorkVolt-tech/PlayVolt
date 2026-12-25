-- Run after 028, with all fixtures rolled back.
begin;
set local role anon;
do $test$
declare h jsonb;a jsonb;b jsonb;r jsonb;j jsonb;roomcode text;tok text;md text;target text;other text;hostkey text;
begin
 h:=public.drop_block_guest_action('register','',jsonb_build_object('nickname','Host removal test'),'');
 a:=public.drop_block_guest_action('register','',jsonb_build_object('nickname','First player'),'');
 b:=public.drop_block_guest_action('register','',jsonb_build_object('nickname','Second player'),'');
 foreach md in array array['classic','power','gravity','speed','elimination','territory','chaos','collapse','team'] loop
  r:=public.drop_block_guest_action('create','',jsonb_build_object('mode',md,'maxPlayers',8),h->>'guestToken');
  roomcode:=r->>'code';tok:=r->>'displayToken';
  perform public.drop_block_guest_action('join',roomcode,'{}',a->>'guestToken');
  j:=public.drop_block_guest_action('join',roomcode,'{}',b->>'guestToken');
  if exists(select 1 from jsonb_array_elements(j->'players') p where p->>'removeKey' is not null) then raise exception 'Non-host received removal keys';end if;
  r:=public.drop_block_guest_action('get',roomcode,'{}',h->>'guestToken');
  select p->>'removeKey' into target from jsonb_array_elements(r->'players') p where (p->>'seat')::int=2;
  select p->>'removeKey' into other from jsonb_array_elements(r->'players') p where (p->>'seat')::int=3;
  select p->>'removeKey' into hostkey from jsonb_array_elements(r->'players') p where (p->>'seat')::int=1;
  if target is null or other is null or hostkey is null then raise exception 'Missing keys for %',md;end if;
  begin
   perform public.drop_block_remove_player(roomcode,target,b->>'guestToken');raise exception 'Unauthorized removal accepted';
  exception when others then if sqlerrm not like 'Only the lobby host%' then raise;end if;end;
  begin
   perform public.drop_block_remove_player(roomcode,hostkey,h->>'guestToken');raise exception 'Host self removal accepted';
  exception when others then if sqlerrm not like 'Use Leave room%' then raise;end if;end;
  if public.drop_block_remove_player(roomcode,target,h->>'guestToken')->>'removed'<>'true' then raise exception 'Removal failed';end if;
  r:=public.drop_block_tv_state(roomcode,tok);
  if jsonb_array_length(r->'players')<>2 then raise exception 'TV roster stale';end if;
  if jsonb_array_length(public.drop_block_membership('rooms','',a->>'guestToken'))<>0 then raise exception 'Removed player still has membership';end if;
  begin
   perform public.drop_block_guest_action('join',roomcode,'{}',a->>'guestToken');raise exception 'Removed player rejoined';
  exception when others then if sqlerrm not like 'You were removed%' then raise;end if;end;
  begin
   perform public.drop_block_remove_player(roomcode,target,h->>'guestToken');raise exception 'Stale target removed wrong player';
  exception when others then if sqlerrm not like 'Player is no longer%' then raise;end if;end;
  if public.drop_block_remove_player(roomcode,other,h->>'guestToken')->>'removed'<>'true' then raise exception 'Stable key failed after reseating';end if;
  perform public.drop_block_membership('leave',roomcode,h->>'guestToken');
 end loop;
end $test$;
rollback;
select 'All nine modes passed host-only immediate removal, TV roster, stale key, and rejoin prevention tests' as result;
