begin;
do $$
declare c text; t text:=repeat('a',64);s jsonb;g uuid;ids uuid[]:='{}';i int;
begin
 if (select count(*) from bluff_private.bluff_word_translations)<>360 or exists(select word from bluff_private.bluff_words union select unnest(variants) from bluff_private.bluff_words except select word from bluff_private.bluff_word_translations) then raise exception 'Incomplete translations';end if;
 if not bluff_private.bluff_guess_matches('Chair','chaise') or not bluff_private.bluff_guess_matches('Elephant','elephant') or not bluff_private.bluff_guess_matches('Elephant','ÉLÉPHANT') or not bluff_private.bluff_guess_matches('Piano','piano') or bluff_private.bluff_guess_matches('Hammock','chaise') then raise exception 'Bilingual guess matching failed';end if;
 if bluff_private.bluff_censor('chaise / C H A I S E / ch41se / Éléphant / elephant / P1ano')<>'████ / ████ / ████ / ████ / ████ / ████' then raise exception 'Bilingual censorship failure';end if;
 if bluff_private.bluff_censor('88 Alicia Keys Elton John')<>'88 Alicia Keys Elton John' then raise exception 'Ordinary clues broken';end if;
 s:=public.bluff_room_action('create','',t,'{"name":"Bilingual test"}');c:=s->>'code';ids:=array_append(ids,(s->>'me')::uuid);
 for i in 2..4 loop s:=public.bluff_room_action('join',c,repeat(i::text,64),jsonb_build_object('name','Guest '||i));ids:=array_append(ids,(s->>'me')::uuid);end loop;
 s:=public.bluff_room_action('start',c,t,'{"chaosV2":true}');g:=(s->>'gameId')::uuid;
 update bluff_private.bluff_games set word='Hammock',chaos='reveal_first_letter',phase='guess',deadline=clock_timestamp()+interval '30 seconds' where id=g;
 update bluff_private.bluff_game_players set role=case when player_id=ids[2] then 'imposter' else 'crewmate' end,assigned_word=case when player_id=ids[2] then null else 'Hammock' end where game_id=g;
 s:=public.bluff_room_action('state',c,repeat('2',64));if s->'own'->>'word' is not null or s->>'word' is not null or s->>'letterFr' is distinct from 'H' then raise exception 'Imposter secret leakage or letter missing';end if;
 update bluff_private.bluff_games set word='Butterfly' where id=g;update bluff_private.bluff_game_players set assigned_word='Butterfly' where game_id=g and role<>'imposter';
 s:=public.bluff_room_action('state',c,repeat('2',64));if s->>'letter' is distinct from 'B' or s->>'letterFr' is distinct from 'P' then raise exception 'Translated letter wrong';end if;
 perform public.bluff_room_action('guess',c,repeat('2',64),jsonb_build_object('gameId',g,'phase','guess','text','papillon'));
 if (select bonus from bluff_private.bluff_scores where game_id=g and player_id=ids[2]) is distinct from 1 then raise exception 'French guess bonus failed';end if;
end $$;
rollback;