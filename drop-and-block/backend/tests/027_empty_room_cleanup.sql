-- Transactional regression: actual completed game remains in history after
-- final departure, and an unplayed solo room is deleted.
begin;
do $test$
declare ids uuid[]; a uuid; b uuid; r jsonb; roomcode text; rid uuid; i int; before_list jsonb; before_progress jsonb; g jsonb; tok text;
begin
 select array_agg(id) into ids from (select u.id from auth.users u join public.profiles p on p.id=u.id where nullif(btrim(p.nickname),'') is not null and not exists(select 1 from public.drop_block_players pl join public.drop_block_rooms rr on rr.id=pl.room_id where pl.user_id=u.id and pl.left_at is null and rr.created_at>now()-interval '24 hours') limit 2) q;
 if coalesce(array_length(ids,1),0)<2 then raise exception 'Need two inactive registered test identities';end if;
 a:=ids[1];b:=ids[2];
 perform set_config('request.jwt.claim.sub',a::text,true);
 r:=public.drop_block_action('create','', '{"mode":"classic","maxPlayers":8}');roomcode:=r->>'code';tok:=r->>'displayToken';
 select id into rid from public.drop_block_rooms rr where rr.code=roomcode;
 perform set_config('request.jwt.claim.sub',b::text,true);
 perform public.drop_block_action('join',roomcode,'{}');perform public.drop_block_action('ready',roomcode,'{"ready":true}');
 perform set_config('request.jwt.claim.sub',a::text,true);
 r:=public.drop_block_action('start',roomcode,'{}');
 for i in 1..7 loop
  perform set_config('request.jwt.claim.sub',case when mod(i,2)=1 then a::text else b::text end,true);
  r:=public.drop_block_action('drop',roomcode,jsonb_build_object('column',case when mod(i,2)=1 then 0 else 1 end));
 end loop;
 if r->>'status'<>'finished' then raise exception 'Test match did not finish';end if;
 perform set_config('request.jwt.claim.sub',a::text,true);
 before_list:=public.drop_block_match_history('list','',1,0);
 before_progress:=public.drop_block_progress('all','all',25);
 perform public.drop_block_membership('leave',roomcode,'');
 if not exists(select 1 from public.drop_block_rooms where id=rid) then raise exception 'Room removed while another player remains';end if;
 perform set_config('request.jwt.claim.sub',b::text,true);
 perform public.drop_block_membership('leave',roomcode,'');
 if exists(select 1 from public.drop_block_rooms where id=rid) or exists(select 1 from public.drop_block_players where room_id=rid) or exists(select 1 from public.drop_block_moves where room_id=rid) then raise exception 'Live room data remains';end if;
 perform set_config('request.jwt.claim.sub',a::text,true);
 if public.drop_block_match_history('list','',1,0) is distinct from before_list or public.drop_block_progress('all','all',25) is distinct from before_progress then raise exception 'Completed history or rewards changed';end if;
 if (select count(*) from drop_block_history.results where room_id=rid)<>2 then raise exception 'Archived results missing';end if;
 if to_regclass('drop_block_history.moves') is not null or to_regclass('drop_block_history.players') is not null then raise exception 'Replay or roster archive must not exist';end if;
 begin
  perform public.drop_block_match_history('detail',roomcode,1,0);raise exception 'Permanent replay still accessible';
 exception when others then if sqlerrm not like 'Replays are only available in the room%' then raise;end if;end;
 begin
  perform public.drop_block_tv_state(roomcode,tok);raise exception 'Deleted room TV still accessible';
 exception when others then if sqlerrm not like 'TV display link is unavailable or expired%' then raise;end if;end;
 perform set_config('request.jwt.claim.sub','',true);
 g:=public.drop_block_guest_action('register','',jsonb_build_object('nickname','Empty Room Test'),'');
 for i in 1..20 loop
  r:=public.drop_block_guest_action('create','','{"mode":"classic","maxPlayers":8}',g->>'guestToken');roomcode:=r->>'code';
  perform public.drop_block_membership('leave',roomcode,g->>'guestToken');
  if exists(select 1 from public.drop_block_rooms rr where rr.code=roomcode) then raise exception 'Solo room remains';end if;
 end loop;
 begin
  perform public.drop_block_guest_action('create','','{"mode":"classic","maxPlayers":8}',g->>'guestToken');raise exception 'Creation rate limit bypassed';
 exception when others then if sqlerrm not like 'Too many rooms created today%' then raise;end if;end;
end $test$;
rollback;
select 'Completed history, scores, solo cleanup and creation limit preserved; rolled back' as result;
