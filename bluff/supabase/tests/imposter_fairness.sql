-- Run after the migration, inside a transaction or via the rollback-safe test block below.
-- Creates temporary QA rooms only; all writes are undone even if assertions pass.
DO $test$
DECLARE
 mode text; tokens text[]; ids uuid[]; s jsonb; data jsonb; tv jsonb; code text;
 game uuid; room uuid; imp int; crew int; i int; clueid text; nextclue text; ordered text[];
 n int; spec_token text; hint jsonb;
BEGIN
 IF EXISTS (SELECT 1 FROM bluff_private.bluff_words w
   WHERE bluff_private.bluff_imposter_hint(w.word)->>'en' IS NULL OR bluff_private.bluff_imposter_hint(w.word)->>'fr' IS NULL)
 THEN RAISE EXCEPTION 'A live secret lacks a bilingual hint'; END IF;
 IF EXISTS (SELECT 1 FROM bluff_private.bluff_words w GROUP BY bluff_private.bluff_imposter_hint(w.word) HAVING count(*)<3)
 THEN RAISE EXCEPTION 'Hint identifies fewer than three possible secrets'; END IF;
 IF has_function_privilege('anon','bluff_private.bluff_imposter_hint(text)','EXECUTE')
 OR has_function_privilege('authenticated','bluff_private.bluff_imposter_hint(text)','EXECUTE')
 THEN RAISE EXCEPTION 'Hint helper must not be a public RPC'; END IF;
 BEGIN
  FOREACH mode IN ARRAY ARRAY['Classic','Undercover','Chaos','Accomplice'] LOOP
   n:=CASE WHEN mode='Accomplice' THEN 5 ELSE 4 END;
   tokens:=ARRAY[]::text[]; ids:=ARRAY[]::uuid[]; imp:=null; crew:=null;
   FOR i IN 1..n LOOP tokens:=array_append(tokens,encode(extensions.gen_random_bytes(32),'hex')); END LOOP;
   s:=public.bluff_room_action('create','',tokens[1],jsonb_build_object('name','Fairness QA 1','settings',
    jsonb_build_object('wordAssist',true,'chaos',mode='Chaos','roles',mode IN ('Chaos','Undercover'),'variants',mode='Undercover','accomplice',mode='Accomplice')));
   code:=s->>'code'; ids:=array_append(ids,(s->>'me')::uuid);
   FOR i IN 2..n LOOP
    s:=public.bluff_room_action('join',code,tokens[i],jsonb_build_object('name','Fairness QA '||i));
    ids:=array_append(ids,(s->>'me')::uuid);
   END LOOP;
   spec_token:=encode(extensions.gen_random_bytes(32),'hex');
   s:=public.bluff_room_action('join',code,spec_token,'{"name":"QA spectator","spectator":true}');
   s:=public.bluff_room_action('start',code,tokens[1],'{"chaosV2":true,"accompliceV1":true}');
   game:=(s->>'gameId')::uuid;
   SELECT room_id INTO room FROM bluff_private.bluff_games WHERE id=game;
   -- Controlled test fixture, including Chaos: avoid random silence/swap affecting assertions.
   UPDATE bluff_private.bluff_games SET word='Piano',chaos=null WHERE id=game;
   UPDATE bluff_private.bluff_game_players SET muted=false WHERE game_id=game;
   FOR i IN 1..n LOOP
    s:=public.bluff_room_action('state',code,tokens[i],'{}');
    IF s->'own'->>'role'='imposter' THEN
     imp:=i; hint:=s->'own'->'hint';
     IF s->'own'->>'word' IS NOT NULL OR hint IS DISTINCT FROM bluff_private.bluff_imposter_hint('Piano') THEN
      RAISE EXCEPTION '%: missing private hint or secret leaked',mode;
     END IF;
    ELSE
     crew:=i;
     IF s->'own' ? 'hint' THEN RAISE EXCEPTION '%: private hint leaked to other role',mode; END IF;
    END IF;
   END LOOP;
   IF imp IS NULL OR crew IS NULL THEN RAISE EXCEPTION '%: invalid role fixture',mode; END IF;
   s:=public.bluff_room_action('state',code,spec_token,'{}');
   IF s->'own' IS DISTINCT FROM 'null'::jsonb OR s ? 'hint' THEN RAISE EXCEPTION '%: spectator privacy',mode; END IF;
   UPDATE bluff_private.bluff_games SET phase='clue1',deadline=clock_timestamp()+interval '60 seconds' WHERE id=game;
   FOR i IN 1..n LOOP
    IF i<>imp THEN
     s:=public.bluff_room_action('clue',code,tokens[i],jsonb_build_object('gameId',game,'phase','clue1','text','sample clue '||i));
    END IF;
   END LOOP;
   s:=public.bluff_room_action('state',code,tokens[crew],'{}');
   IF s->'submissionStatus' IS DISTINCT FROM '[]'::jsonb OR (s->>'count')::int<>n-1 OR jsonb_array_length(s->'clues')<>0 THEN
    RAISE EXCEPTION '%: individual waiters or locked clues exposed',mode;
   END IF;
   tv:=bluff_private.bluff_tv_snapshot(room);
   IF tv->'submissionStatus' IS DISTINCT FROM '[]'::jsonb OR tv ? 'own' OR tv ? 'hint' OR (tv->>'count')::int<>n-1 OR jsonb_array_length(tv->'clues')<>0 THEN
    RAISE EXCEPTION '%: television privacy/progress failure',mode;
   END IF;
   data:=public.bluff_room_action('state',code,tokens[imp],'{}');
   IF EXISTS (SELECT 1 FROM jsonb_array_elements(data->'clues') x WHERE x->>'author' IS NOT NULL OR x->>'text' IS NOT NULL) THEN
    RAISE EXCEPTION '%: anonymous locked clue leak',mode;
   END IF;
   clueid:=data->'clues'->0->>'id';
   data:=public.bluff_room_action('peek',code,tokens[imp],jsonb_build_object('gameId',game,'phase','clue1','clue',clueid));
   IF NOT EXISTS (SELECT 1 FROM jsonb_array_elements(data->'clues') x WHERE x->>'id'=clueid AND x->>'text' IS NOT NULL)
     OR (data->'own'->>'revealsRemaining')::int<>1 THEN RAISE EXCEPTION '%: first peek unavailable',mode; END IF;
   data:=public.bluff_room_action('clue',code,tokens[imp],jsonb_build_object('gameId',game,'phase','clue1','text','sample imposter clue'));
   IF data->>'phase'<>'review' THEN RAISE EXCEPTION '%: imposter submission failed',mode; END IF;
   s:=public.bluff_room_action('state',code,tokens[crew],'{}');
   SELECT array_agg(x->>'id' ORDER BY ord) INTO ordered FROM jsonb_array_elements(s->'clues') WITH ORDINALITY AS z(x,ord);
   IF ordered IS DISTINCT FROM (SELECT array_agg(c.id::text ORDER BY c.id) FROM bluff_private.bluff_clues c WHERE game_id=game AND round=1)
    OR EXISTS(SELECT 1 FROM jsonb_array_elements(s->'clues') x WHERE x->>'text' IS NULL OR x->>'author' IS NULL) THEN
    RAISE EXCEPTION '%: clue reveal order or content failure',mode;
   END IF;
   data:=public.bluff_room_action('state',code,tokens[imp],'{}');
   IF ordered IS DISTINCT FROM (SELECT array_agg(x->>'id' ORDER BY ord) FROM jsonb_array_elements(data->'clues') WITH ORDINALITY AS z(x,ord)) THEN RAISE EXCEPTION '%: inconsistent order across players',mode; END IF;
   UPDATE bluff_private.bluff_games SET phase='clue2',deadline=clock_timestamp()+interval '60 seconds' WHERE id=game;
   data:=public.bluff_room_action('state',code,tokens[imp],'{}');
   IF NOT EXISTS (SELECT 1 FROM jsonb_array_elements(data->'clues') x WHERE x->>'id'=clueid AND x->>'text' IS NOT NULL)
      OR EXISTS (SELECT 1 FROM jsonb_array_elements(data->'clues') x WHERE x->>'id'<>clueid AND x->>'own'='false' AND x->>'text' IS NOT NULL)
      OR (data->'own'->>'revealsRemaining')::int<>1
      OR data->'own'->'hint' IS DISTINCT FROM hint THEN RAISE EXCEPTION '%: second-round clue recall or quota failure',mode; END IF;
   s:=public.bluff_room_action('clue',code,tokens[crew],jsonb_build_object('gameId',game,'phase','clue2','text','sample round two'));
   data:=public.bluff_room_action('state',code,tokens[imp],'{}');
   SELECT x->>'id' INTO nextclue FROM jsonb_array_elements(data->'clues') x WHERE x->>'round'='2';
   data:=public.bluff_room_action('peek',code,tokens[imp],jsonb_build_object('gameId',game,'phase','clue2','clue',nextclue));
   IF (data->'own'->>'revealsRemaining')::int<>0 OR NOT EXISTS(SELECT 1 FROM jsonb_array_elements(data->'clues') x WHERE x->>'id'=nextclue AND x->>'text'='sample round two') THEN RAISE EXCEPTION '%: second reveal failure',mode; END IF;
  END LOOP;
  RAISE EXCEPTION USING ERRCODE='P9001',MESSAGE='rollback QA test rooms';
 EXCEPTION WHEN SQLSTATE 'P9001' THEN NULL;
 END;
END $test$;
