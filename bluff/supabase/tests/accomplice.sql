begin;
do $$
declare c text; tok text:=repeat('a',64);s jsonb;g uuid;rm uuid;ids uuid[]:='{}';tokens text[]:='{}';i int;imp uuid;ally uuid;crew uuid[];it text;at text;bad boolean;
begin
 s:=public.bluff_room_action('create','',tok,'{"name":"Ally host","settings":{"accomplice":true,"chaos":true,"roles":true,"variants":true,"objectives":true}}');c:=s->>'code';ids:=array_append(ids,(s->>'me')::uuid);tokens:=array_append(tokens,tok);
 if s->'settings'->'accomplice' is distinct from 'true'::jsonb or s->'settings'->'chaos' is distinct from 'false'::jsonb then raise exception 'Mode normalization failed';end if;
 for i in 2..4 loop s:=public.bluff_room_action('join',c,repeat(i::text,64),jsonb_build_object('name','Guest '||i));ids:=array_append(ids,(s->>'me')::uuid);tokens:=array_append(tokens,repeat(i::text,64));end loop;
 bad:=false;begin perform public.bluff_room_action('start',c,tok,'{"accompliceV1":true}');exception when others then if sqlerrm='Accomplice requires 5–10 active players' then bad:=true;else raise;end if;end;if not bad then raise exception 'Four player start allowed';end if;
 s:=public.bluff_room_action('join',c,repeat('5',64),'{"name":"Guest 5"}');ids:=array_append(ids,(s->>'me')::uuid);tokens:=array_append(tokens,repeat('5',64));
 bad:=false;begin perform public.bluff_room_action('start',c,tok,'{}');exception when others then if sqlerrm='Update Bluff to play Accomplice' then bad:=true;else raise;end if;end;if not bad then raise exception 'Old client started new mode';end if;
 s:=public.bluff_room_action('start',c,tok,'{"accompliceV1":true,"chaosV2":true}');g:=(s->>'gameId')::uuid;select room_id into rm from bluff_private.bluff_games where id=g;
 select player_id into imp from bluff_private.bluff_game_players where game_id=g and role='imposter';
 select player_id into ally from bluff_private.bluff_game_players where game_id=g and role='accomplice';
 select array_agg(player_id order by player_id) into crew from bluff_private.bluff_game_players where game_id=g and role='crewmate';
 if imp is null or ally is null or cardinality(crew)<>3 or (select count(*) from bluff_private.bluff_game_players where game_id=g and role='imposter')<>1 or (select count(*) from bluff_private.bluff_game_players where game_id=g and role='accomplice')<>1 then raise exception 'Role distribution';end if;
 it:=tokens[array_position(ids,imp)];at:=tokens[array_position(ids,ally)];
 s:=public.bluff_room_action('state',c,it);if s->'own'->>'word' is not null or s->'own'?'allyTarget' or s->>'word' is not null then raise exception 'Imposter sees secret';end if;
 s:=public.bluff_room_action('state',c,at);if s->'own'->>'word' is null or s->'own'->>'role'<>'accomplice' or s->'own'->>'allyTarget' is not null then raise exception 'Helper role invalid';end if;
 update bluff_private.bluff_games set phase='review2',deadline=clock_timestamp()+interval '60 sec' where id=g;
 bad:=false;begin perform public.bluff_room_action('secret_signal',c,it,jsonb_build_object('phase','review2','gameId',g,'target',ally,'text','88 keys'));exception when others then if sqlerrm like 'Secret Signal is available%' then bad:=true;else raise;end if;end;if not bad then raise exception 'Unauthorized signal';end if;
 bad:=false;begin perform public.bluff_room_action('secret_signal',c,at,jsonb_build_object('phase','review2','gameId',g,'target',imp,'text','Chaise'));exception when others then if sqlerrm like 'That clue contains a protected%' then bad:=true;else raise;end if;end;if not bad then raise exception 'Protected signal allowed';end if;
 s:=public.bluff_room_action('secret_signal',c,at,jsonb_build_object('phase','review2','gameId',g,'target',crew[1],'text','88 keys'));
 if s->'own'->>'signalTarget' is distinct from crew[1]::text or s->'own'->>'incomingSignal' is not null then raise exception 'Sender feedback';end if;
 s:=public.bluff_room_action('state',c,tokens[array_position(ids,crew[1])]);if s->'own'->>'incomingSignal' is distinct from '88 keys' or s->'own'?'signalTarget' then raise exception 'Wrong recipient delivery';end if;
 s:=public.bluff_room_action('state',c,it);if s->'own'->>'incomingSignal' is not null or s->'own'?'signalTarget' then raise exception 'Signal leaked';end if;
 bad:=false;begin perform public.bluff_room_action('secret_signal',c,at,jsonb_build_object('phase','review2','gameId',g,'target',imp,'text','88 keys'));exception when others then if sqlerrm='Secret Signal already sent' then bad:=true;else raise;end if;end;if not bad then raise exception 'Second signal accepted';end if;
 -- Reset the synthetic signal to exercise the successful path in this rollback test.
 delete from bluff_private.bluff_secret_signals where game_id=g;
 s:=public.bluff_room_action('secret_signal',c,at,jsonb_build_object('phase','review2','gameId',g,'target',imp,'text','88 keys'));
 s:=public.bluff_room_action('state',c,it);if s->'own'->>'incomingSignal' is distinct from '88 keys' or s->'own'?'signalTarget' then raise exception 'Imposter signal delivery';end if;
 s:=bluff_private.bluff_tv_snapshot(rm);if s::text like '%88 keys%' or s?'own' then raise exception 'Signal leaked to TV';end if;
 update bluff_private.bluff_games set phase='discussion',deadline=clock_timestamp()+interval '90 sec' where id=g;
 bad:=false;begin perform public.bluff_room_action('identify_ally',c,it,jsonb_build_object('phase','discussion','gameId',g,'target',ally));exception when others then if sqlerrm like 'Ally identification is available%' then bad:=true;else raise;end if;end;if not bad then raise exception 'Non helper allowed';end if;
 s:=public.bluff_room_action('identify_ally',c,at,jsonb_build_object('phase','discussion','gameId',g,'target',imp));
 if s->'own'->>'allyTarget' is distinct from imp::text or s->'own'?'isImposter' or s->>'word' is not null then raise exception 'Private selection response';end if;
 bad:=false;begin perform public.bluff_room_action('identify_ally',c,at,jsonb_build_object('phase','discussion','gameId',g,'target',crew[1]));exception when others then if sqlerrm='Ally identification already locked' then bad:=true;else raise;end if;end;if not bad then raise exception 'Changed ally';end if;
 s:=public.bluff_room_action('state',c,it);if s->'own'?'allyTarget' or s->'results'<>'[]'::jsonb then raise exception 'Private selection leaked';end if;
 s:=bluff_private.bluff_tv_snapshot(rm);if s?'own' or s->'results'<>'[]'::jsonb then raise exception 'TV private leak';end if;
 if bluff_private.bluff_ally_bonus(g,imp)<>0 then raise exception 'No ballots bonus';end if;
 update bluff_private.bluff_games set phase='vote',deadline=clock_timestamp()+interval '30 sec' where id=g;
 bad:=false;begin perform public.bluff_room_action('identify_ally',c,at,jsonb_build_object('phase','vote','gameId',g,'target',imp));exception when others then if sqlerrm like 'Ally identification is available%' then bad:=true;else raise;end if;end;if not bad then raise exception 'Late identification';end if;
 -- Zero imposter votes; every innocent receives at least one; ally vote is separate.
 insert into bluff_private.bluff_votes(game_id,player_id,target_id) values(g,imp,crew[1]),(g,ally,crew[2]),(g,crew[1],crew[3]),(g,crew[2],crew[1]),(g,crew[3],crew[2]);
 if bluff_private.bluff_ally_bonus(g,imp)<>3 then raise exception 'Zero vote protection';end if;
 -- Tie at zero with an innocent must not award protection.
 delete from bluff_private.bluff_votes where game_id=g and player_id=crew[1];
 if bluff_private.bluff_ally_bonus(g,imp)<>0 then raise exception 'Tie granted bonus';end if;
 insert into bluff_private.bluff_votes(game_id,player_id,target_id) values(g,crew[1],crew[3]);
 insert into bluff_private.bluff_guesses(game_id,player_id,guess) select g,imp,word from bluff_private.bluff_games where id=g;
 perform bluff_private.bluff_finish(g);
 if (select mission from bluff_private.bluff_scores where game_id=g and player_id=ally)<>1 then raise exception 'Signal bonus failed';end if;
 if (select base+bonus from bluff_private.bluff_scores where game_id=g and player_id=ally)<>4 or (select base from bluff_private.bluff_scores where game_id=g and player_id=imp)<>3 then raise exception 'Wrong score';end if;
 s:=public.bluff_room_action('state',c,it);if not exists(select 1 from jsonb_array_elements(s->'results') x where x->>'role'='accomplice' and x->>'allyTarget'=imp::text and (x->>'points')::int=5 and (x->>'signalBonus')::int=1) then raise exception 'Result reveal';end if;
 if has_table_privilege('anon','bluff_private.bluff_secret_signals','SELECT') or has_table_privilege('authenticated','bluff_private.bluff_secret_signals','SELECT') or has_table_privilege('anon','bluff_private.bluff_ally_identifications','SELECT') or has_table_privilege('authenticated','bluff_private.bluff_ally_identifications','SELECT') or has_function_privilege('anon','bluff_private.bluff_ally_bonus(uuid,uuid)','EXECUTE') then raise exception 'Private permissions';end if;
end $$;
rollback;