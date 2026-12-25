-- Bluff imposter fairness, surgical changes against the live 2026-12-25 snapshot functions.
-- Preserve existing roles, chaos, championship, vote/guess, reactions, permissions, and scoring.
-- The TV and other seats receive aggregate progress only; reveal order is stable random UUID order.
-- Current round author IDs are private during submissions. Existing peek quotas remain unchanged.

-- Broad associations: each hint covers at least three secrets and never includes a candidate list.
-- Keep synchronized with src/imposterHints.js; all 300 current secret words are covered.
CREATE OR REPLACE FUNCTION bluff_private.bluff_imposter_hint(secret_word text)
 RETURNS jsonb
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO 'pg_catalog'
AS $hint$
 SELECT jsonb_build_object('en',g.en,'fr',g.fr) FROM (VALUES
    ('Wild hunters; think about habitat or movement.','Chasseurs sauvages ; pense à leur habitat ou à leurs déplacements.',ARRAY['Cheetah','Coyote','Fox','Jackal','Leopard','Lion','Tiger','Wolf']),
    ('Large land animals; think about size or how they move.','Grands animaux terrestres ; pense à leur taille ou à leurs déplacements.',ARRAY['Camel','Donkey','Elephant','Giraffe','Hippopotamus','Horse','Rhinoceros','Zebra']),
    ('Social animals; think about groups and behavior.','Animaux sociaux ; pense aux groupes et à leur comportement.',ARRAY['Baboon','Chimpanzee','Gorilla','Orangutan']),
    ('Animals with scales or unusual movement.','Animaux à écailles ou aux déplacements inhabituels.',ARRAY['Alligator','Crocodile','Lizard','Snake']),
    ('Animals associated with wings and the outdoors.','Animaux associés aux ailes et au plein air.',ARRAY['Eagle','Falcon','Flamingo','Hawk','Owl']),
    ('Small creatures often seen in gardens or outdoors.','Petites créatures souvent vues dans les jardins ou dehors.',ARRAY['Butterfly','Dragonfly','Firefly','Grasshopper','Ladybug']),
    ('Animals associated with water; think about swimming or habitat.','Animaux associés à l’eau ; pense à la nage ou à leur habitat.',ARRAY['Dolphin','Jellyfish','Octopus','Platypus','Sea Lion','Seal','Squid','Starfish','Whale']),
    ('A feeling or reaction to an experience.','Un sentiment ou une réaction à une expérience.',ARRAY['Anger','Confusion','Curiosity','Fear','Happiness','Nostalgia','Sadness','Surprise','Suspicion']),
    ('A personal quality or way of facing a challenge.','Une qualité personnelle ou une façon de relever un défi.',ARRAY['Courage','Determination','Discipline','Maze','Patience']),
    ('Something that affects relationships between people.','Quelque chose qui influence les relations entre personnes.',ARRAY['Betrayal','Honesty','Loyalty','Respect','Trust']),
    ('A beverage; think about preparation, flavor or when it is served.','Une boisson ; pense à la préparation, au goût ou au moment où on la sert.',ARRAY['Espresso','Hot Chocolate','Lemonade','Smoothie','Tea']),
    ('Something worn or carried when going out.','Un objet porté sur soi ou transporté en sortant.',ARRAY['Backpack','Boots','Briefcase','Gloves','Handbag','Raincoat','Suitcase','Umbrella']),
    ('Tools for measuring, observing or finding your way.','Des outils pour mesurer, observer ou s’orienter.',ARRAY['Clock','Compass','Hourglass','Stopwatch','Telescope','Watch']),
    ('Equipment for sound, pictures or entertainment.','Du matériel pour le son, les images ou le divertissement.',ARRAY['Camera','Microphone','Monitor','Projector','Speaker']),
    ('Things used to prepare, serve or eat food.','Des objets pour préparer, servir ou manger des aliments.',ARRAY['Chopsticks','Fork','Frying Pan','Kettle','Knife','Saucepan','Spoon','Wok']),
    ('Home equipment that helps with food or drinks.','Du matériel ménager utile pour les aliments ou les boissons.',ARRAY['Freezer','Microwave','Refrigerator','Toaster']),
    ('Hand tools for fixing, cutting or organizing things.','Des outils manuels pour réparer, couper ou organiser.',ARRAY['Hammer','Hole Punch','Pliers','Scissors','Screwdriver','Stapler','Tape Dispenser','Wrench']),
    ('Something connected to relaxing, comfort or everyday leisure.','Quelque chose lié à la détente, au confort ou aux loisirs quotidiens.',ARRAY['Hammock','Headphones','Piano','Radio','Television']),
    ('Produce; think about color, texture or taste.','Un produit frais ; pense à sa couleur, sa texture ou son goût.',ARRAY['Apple','Banana','Mango','Papaya','Peach','Pear','Pineapple','Plum']),
    ('Ingredients that grow in or near the ground.','Des ingrédients qui poussent dans le sol ou près du sol.',ARRAY['Beetroot','Carrot','Onion','Potato']),
    ('Food often prepared with bread, dough or batter.','Des aliments souvent préparés avec du pain ou de la pâte.',ARRAY['Crepe','Croissant','French Toast','Pancake','Waffle']),
    ('A meal often eaten by hand or shared casually.','Un repas souvent mangé à la main ou partagé entre amis.',ARRAY['Burger','Burrito','Nachos','Pizza','Quesadilla','Sandwich','Spring Roll','Taco','Wrap']),
    ('A prepared dish with dough, noodles or a filling.','Un plat préparé avec de la pâte, des nouilles ou une garniture.',ARRAY['Dumpling','Gnocchi','Lasagna','Ramen','Ravioli','Spaghetti','Sushi']),
    ('Something sweet, often served as a dessert.','Quelque chose de sucré, souvent servi comme dessert.',ARRAY['Frozen Yogurt','Gelato','Ice Cream','Sorbet','Tiramisu']),
    ('Entertainment involving performance or expression.','Un divertissement lié à la performance ou à l’expression.',ARRAY['Acting','Comedy','Dancing','Singing']),
    ('A tabletop pastime involving decisions, strategy or chance.','Un jeu de table qui fait appel aux décisions, à la stratégie ou au hasard.',ARRAY['Backgammon','Blackjack','Bridge','Checkers','Chess','Dominoes','Poker','Solitaire']),
    ('A creative hobby involving visual work.','Un loisir créatif lié au travail visuel.',ARRAY['Drawing','Painting','Photography','Sculpture']),
    ('Something connected to making music.','Quelque chose lié à la création de musique.',ARRAY['Drum','Flute','Saxophone','Trumpet']),
    ('A natural landscape; think about terrain and surroundings.','Un paysage naturel ; pense au relief et aux environs.',ARRAY['Canyon','Desert','Hill','Mountain','Valley']),
    ('Places in nature associated with plants and wildlife.','Des espaces naturels associés aux plantes et aux animaux.',ARRAY['Forest','Jungle','Meadow','Savanna']),
    ('Natural surroundings where water shapes the landscape.','Des milieux naturels où l’eau façonne le paysage.',ARRAY['Beach','Glacier','Island','Lake','Peninsula','Pond','River','Waterfall']),
    ('A powerful natural event or feature; think about movement.','Un phénomène naturel puissant ; pense au mouvement.',ARRAY['Earthquake','Geyser','Tsunami','Volcano']),
    ('A place connected to travel, transport or arrivals.','Un lieu lié aux voyages, au transport ou aux arrivées.',ARRAY['Airport','Bus Terminal','Harbor','Lighthouse','Train Station']),
    ('A place to stay or spend a holiday.','Un lieu où séjourner ou passer des vacances.',ARRAY['Hostel','Hotel','Motel','Resort']),
    ('A place for food, shopping or supplies.','Un lieu lié à la nourriture, aux achats ou aux provisions.',ARRAY['Bakery','Bookstore','Cafe','Food Court','Market','Restaurant','Shopping Mall','Supermarket','Warehouse']),
    ('A place connected to health or professional care.','Un lieu associé à la santé ou aux soins professionnels.',ARRAY['Clinic','Dental Office','Hospital','Pharmacy']),
    ('A place to learn, read or develop skills.','Un lieu pour apprendre, lire ou développer des compétences.',ARRAY['Daycare','Library','School','Training Center','University']),
    ('A place connected to culture, events or performances.','Un lieu lié à la culture, aux événements ou aux spectacles.',ARRAY['Art Gallery','Cinema','Concert Hall','Museum','Stadium','Theater']),
    ('A place associated with history, architecture or heritage.','Un lieu associé à l’histoire, à l’architecture ou au patrimoine.',ARRAY['Castle','Fortress','Monastery','Palace']),
    ('A place to explore or enjoy leisure and the outdoors.','Un lieu à explorer ou où profiter des loisirs et du plein air.',ARRAY['Aquarium','Coral Reef','Park','Playground','Zoo']),
    ('Work involving food, drinks or serving customers.','Un métier lié à la nourriture, aux boissons ou au service à la clientèle.',ARRAY['Baker','Barista','Chef','Waiter']),
    ('Work involving repair, construction or technical skills.','Un métier lié à la réparation, à la construction ou aux compétences techniques.',ARRAY['Carpenter','Electrician','Mechanic','Plumber']),
    ('Work involving health or care.','Un métier lié à la santé ou aux soins.',ARRAY['Dentist','Doctor','Nurse','Veterinarian']),
    ('Work involving stories, information or creative communication.','Un métier lié aux récits, à l’information ou à la communication créative.',ARRAY['Author','Editor','Journalist','Photographer']),
    ('Work involving travel and moving people.','Un métier lié aux voyages et au déplacement de personnes.',ARRAY['Bus Driver','Flight Attendant','Pilot','Train Conductor']),
    ('Work related to helping people learn or find information.','Un métier qui aide les gens à apprendre ou à trouver de l’information.',ARRAY['Librarian','Professor','Teacher','Tutor']),
    ('A sport involving a racket, bat or striking an object.','Un sport qui utilise une raquette, un bâton ou un objet à frapper.',ARRAY['Badminton','Baseball','Cricket','Softball','Squash','Table Tennis','Tennis']),
    ('A team sport involving a ball or a goal.','Un sport d’équipe impliquant un ballon ou un but.',ARRAY['Basketball','Handball','Hockey','Soccer','Volleyball','Water Polo']),
    ('A sport associated with water and body movement.','Un sport associé à l’eau et aux mouvements du corps.',ARRAY['Diving','Surfing','Swimming']),
    ('A sport involving balance, speed or sliding.','Un sport qui fait appel à l’équilibre, à la vitesse ou à la glisse.',ARRAY['Ice Skating','Skiing','Sledding','Snowboarding','Trampoline']),
    ('A way to travel on roads or paths.','Un moyen de se déplacer sur les routes ou les chemins.',ARRAY['Bicycle','Bus','Car','Motorcycle','Scooter','Skateboard','Truck','Van']),
    ('A way to travel through the air.','Un moyen de se déplacer dans les airs.',ARRAY['Airplane','Glider','Helicopter','Hot Air Balloon']),
    ('A way to travel on or under water.','Un moyen de se déplacer sur l’eau ou sous l’eau.',ARRAY['Canoe','Jet Ski','Kayak','Sailboat','Submarine']),
    ('Severe weather associated with cold conditions.','Un phénomène météo violent associé au froid.',ARRAY['Avalanche','Blizzard','Hailstorm']),
    ('Intense weather that can affect outdoor activity.','Une météo intense qui peut perturber les activités extérieures.',ARRAY['Heatwave','Thunderstorm','Tornado'])
 ) AS g(en,fr,words) WHERE secret_word=ANY(g.words);
$hint$;
REVOKE ALL ON FUNCTION bluff_private.bluff_imposter_hint(text) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION bluff_private.bluff_snapshot(r uuid, p uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog', 'bluff_private'
AS $function$
declare rm bluff_rooms%rowtype; gm bluff_games%rowtype; me bluff_game_players%rowtype; peek_count integer:=0; players jsonb; clues jsonb:='[]'; results jsonb:='[]'; own jsonb; rnd integer; ct integer:=0; required_count integer:=0;
begin
 select * into rm from bluff_rooms where id=r;
 select coalesce(jsonb_agg(jsonb_build_object('id',pl.id,'name',pl.nickname,'emoji',pl.avatar,'spectator',pl.spectator,'departed',pl.departed,'chatMuted',pl.chat_muted,'host',pl.id=rm.host_id,'total',coalesce((select sum(s.base+s.bonus+s.mission) from bluff_scores s join bluff_games g on g.id=s.game_id where g.room_id=r and s.player_id=pl.id),0)) order by pl.joined_at),'[]') into players from bluff_players pl where pl.room_id=r and (not pl.departed or exists(select 1 from bluff_game_players gp where gp.game_id=rm.game_id and gp.player_id=pl.id));
 if rm.game_id is null then return jsonb_build_object('championship',bluff_championship(r),'code',rm.code,'locked',rm.join_locked,'syncTopic','bluff:'||rm.id::text,'me',p,'host',rm.host_id=p,'settings',rm.settings,'phase','lobby','players',players,'serverNow',clock_timestamp()); end if;
 select * into gm from bluff_games where id=rm.game_id;
 select * into me from bluff_game_players where game_id=gm.id and player_id=p;
 rnd:=case when gm.phase in ('clue2','review2') then 2 else 1 end;
 select count(*) into peek_count from bluff_peeks where game_id=gm.id and player_id=p and round=rnd;
 if gm.phase in ('clue1','clue2') then
 select count(*) into ct from bluff_clues c where c.game_id=gm.id and c.round=rnd and exists(select 1 from bluff_players bp where bp.id=c.player_id and not bp.departed);
 select count(*) into required_count from bluff_game_players gp where gp.game_id=gm.id and not gp.muted and (gm.phase not in ('clue1','clue2') or not bluff_pressure_expired(gm.id,gp.player_id,gm.deadline,rnd)) and exists(select 1 from bluff_players bp where bp.id=gp.player_id and not bp.departed);
 elsif gm.phase='vote' then
 select count(*) into ct from bluff_votes v where v.game_id=gm.id and exists(select 1 from bluff_players bp where bp.id=v.player_id and not bp.departed);
 select count(*) into required_count from bluff_game_players gp where gp.game_id=gm.id and exists(select 1 from bluff_players bp where bp.id=gp.player_id and not bp.departed);
 elsif gm.phase='guess' then
 select count(*) into ct from bluff_guesses gg where gg.game_id=gm.id and exists(select 1 from bluff_players bp where bp.id=gg.player_id and not bp.departed);
 select count(*) into required_count from bluff_game_players gp where gp.game_id=gm.id and gp.role='imposter' and exists(select 1 from bluff_players bp where bp.id=gp.player_id and not bp.departed);
 end if;
 -- The pair swap is applied server-side, with the same stable ordering for all viewers.
 with ranked as (select c.*,row_number() over(partition by c.round order by c.created_at,c.id) as rn from bluff_clues c where c.game_id=gm.id),
 display as (select c.*,case when gm.chaos='swap_clues' and c.rn in (1,2) then coalesce((select x.clue from ranked x where x.round=c.round and x.rn=3-c.rn),c.clue) else c.clue end as shown from ranked c)
 select coalesce(jsonb_agg(jsonb_build_object('id',c.id,'round',c.round,'author',case when gm.chaos='blind_round' or (gm.phase in ('clue1','clue2') and c.round=rnd) then null else c.player_id end,'own',c.player_id=p,'text',case when gm.phase='reveal' then c.shown when me.role='imposter' and exists(select 1 from bluff_peeks q where q.game_id=gm.id and q.player_id=p and q.clue_id=c.id and q.ready_at<=clock_timestamp()) then c.clue when gm.phase in ('clue1','clue2') and c.round=rnd then null when me.role is distinct from 'imposter' or c.player_id=p then c.shown else null end,'pending',exists(select 1 from bluff_peeks q where q.game_id=gm.id and q.player_id=p and q.clue_id=c.id and q.ready_at>clock_timestamp())) order by c.round,c.id),'[]') into clues
 from display c where (c.round=1 and gm.phase in ('review','clue2','review2','discussion','vote','guess','reveal')) or (c.round=2 and gm.phase in ('review2','discussion','vote','guess','reveal')) or (me.role='imposter' and gm.phase in ('clue1','clue2') and c.round=rnd and c.player_id<>p);
 own:=case when me.player_id is null then null else jsonb_build_object('role',me.role,'word',me.assigned_word,'muted',me.muted,'objective',me.objective,'submitted',exists(select 1 from bluff_clues where game_id=gm.id and player_id=p and round=rnd),'voted',exists(select 1 from bluff_votes where game_id=gm.id and player_id=p),'guessed',exists(select 1 from bluff_guesses where game_id=gm.id and player_id=p),'peekUsed',peek_count >= (case when rnd=1 or gm.chaos='second_chance' then 2 else 1 end),'revealsRemaining',case when me.role='imposter' then greatest(0,(case when rnd=1 or gm.chaos='second_chance' then 2 else 1 end)-peek_count) else 0 end,'category',case when me.role='imposter' then (select bw.category from bluff_words bw where bw.word=gm.word) else null end) end;
 if me.role='imposter' and gm.phase<>'reveal' then
 own:=own||jsonb_build_object('hint',bluff_imposter_hint(gm.word));end if;
 if me.player_id is not null then
 own:=own||jsonb_build_object('specialRole',case when me.special_role='double_agent' and gm.phase in ('role','clue1','review') then null else me.special_role end,'witnessTarget',case when me.special_role='witness' then (select gp.player_id from bluff_game_players gp where gp.game_id=gm.id and gp.role='imposter' order by gp.player_id limit 1) else null end,'predictionTarget',case when me.special_role='psychic' then me.prediction_target else null end,'chaosEffect',me.chaos_effect,'clueDeadline',case when me.chaos_effect='under_pressure' and gm.phase in ('clue1','clue2') then gm.deadline-interval '15 seconds' else null end,'mindLinkTarget',case when me.chaos_effect='mind_link' then (select x.player_id from bluff_game_players x where x.game_id=gm.id and x.player_id<>p and x.chaos_effect='mind_link' limit 1) else null end);
 own:=own||jsonb_build_object('suspicions',(select coalesce(jsonb_agg(ss.target_id),'[]'::jsonb) from bluff_suspicions ss where ss.game_id=gm.id and ss.player_id=p));
 select coalesce(jsonb_agg(v || case when v->>'text' is not null and gm.phase in ('review','review2','discussion','vote','guess','reveal') then jsonb_build_object('reactions',(select coalesce(jsonb_object_agg(q.reaction,q.n),'{}'::jsonb) from (select br.reaction,count(*) n from bluff_clue_reactions br where br.game_id=gm.id and br.clue_id=(v->>'id')::uuid group by br.reaction) q),'myReaction',(select br.reaction from bluff_clue_reactions br where br.game_id=gm.id and br.clue_id=(v->>'id')::uuid and br.player_id=p)) else '{}'::jsonb end order by ord),'[]'::jsonb) into clues from jsonb_array_elements(clues) with ordinality as z(v,ord);
 end if;
 if me.role='accomplice' then own:=own||jsonb_build_object('allyTarget',(select target_id from bluff_ally_identifications where game_id=gm.id and player_id=p),'signalTarget',(select target_id from bluff_secret_signals where game_id=gm.id and player_id=p));end if;
 if me.player_id is not null and gm.phase in ('review2','discussion','vote','guess') then
 own:=own||jsonb_build_object('incomingSignal',(select clue from bluff_secret_signals where game_id=gm.id and target_id=p limit 1));
 end if;
 if gm.phase='reveal' then
 select coalesce(jsonb_agg(jsonb_build_object('id',gp.player_id,'role',gp.role,'specialRole',gp.special_role,'specialBonus',bluff_special_bonus(gm.id,gp.player_id),'chaosBonus',bluff_chaos_bonus(gm.id,gp.player_id),'base',s.base,'bonus',s.bonus,'points',s.base+s.bonus+s.mission,'mission',case when gp.role='accomplice' then 0 else s.mission end,'signalBonus',case when gp.role='accomplice' then s.mission else 0 end,'objective',gp.objective,'votedFor',v.target_id,'allyTarget',case when gp.role='accomplice' then (select target_id from bluff_ally_identifications where game_id=gp.game_id and player_id=gp.player_id) else null end,'votes',(select count(*)*(case when gm.chaos='double_votes' then 2 else 1 end) from bluff_votes vv where vv.game_id=gm.id and vv.target_id=gp.player_id))),'[]') into results from bluff_game_players gp join bluff_scores s on s.game_id=gp.game_id and s.player_id=gp.player_id left join bluff_votes v on v.game_id=gp.game_id and v.player_id=gp.player_id where gp.game_id=gm.id;
 end if;
 return jsonb_build_object('championship',bluff_championship(r),'code',rm.code,'locked',rm.join_locked,'syncTopic','bluff:'||rm.id::text,'me',p,'host',rm.host_id=p,'settings',gm.settings,'phase',gm.phase,'gameId',gm.id,'players',players,'submissionStatus','[]'::jsonb,'own',own,'deadline',gm.deadline,'serverNow',clock_timestamp(),'chaos',gm.chaos,'voteRound',case when gm.runoff_targets is null then 1 else 2 end,'runoffTargets',to_jsonb(gm.runoff_targets),'immunePlayer',(select x.player_id from bluff_game_players x where x.game_id=gm.id and x.chaos_effect='immune' limit 1),'letter',case when gm.chaos='reveal_first_letter' then left(gm.word,1) else null end,'letterFr',case when gm.chaos='reveal_first_letter' then left(coalesce((select french from bluff_word_translations where word=gm.word),gm.word),1) else null end,'count',ct,'required',required_count,'clues',clues,'results',results,'word',case when gm.phase='reveal' then gm.word else null end);
end $function$;

CREATE OR REPLACE FUNCTION bluff_private.bluff_tv_snapshot(r uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog', 'bluff_private'
AS $function$
declare rm bluff_rooms%rowtype; gm bluff_games%rowtype; roster jsonb; results jsonb:='[]'; clues jsonb:='[]'; n integer:=0; needed integer:=0; rnd integer; data jsonb;
begin
 select * into rm from bluff_rooms where id=r;
 select coalesce(jsonb_agg(jsonb_build_object('id',pl.id,'name',pl.nickname,'emoji',pl.avatar,'spectator',pl.spectator,'host',pl.id=rm.host_id,'total',coalesce((select sum(s.base+s.bonus+s.mission) from bluff_scores s join bluff_games g on g.id=s.game_id where g.room_id=r and s.player_id=pl.id),0)) order by pl.joined_at),'[]') into roster
 from bluff_players pl where pl.room_id=r and (not pl.departed or exists(select 1 from bluff_game_players gp where gp.game_id=rm.game_id and gp.player_id=pl.id));
 if rm.game_id is null then return jsonb_build_object('championship',bluff_championship(r),'code',rm.code,'syncTopic','bluff:'||rm.id::text,'phase','lobby','settings',rm.settings,'players',roster,'serverNow',clock_timestamp());end if;
 select * into gm from bluff_games where id=rm.game_id;
 if gm.phase in ('clue1','clue2','review','review2') then
 rnd:=case when gm.phase in ('clue1','review') then 1 else 2 end;
 select count(*) into n from bluff_clues c where c.game_id=gm.id and c.round=rnd and exists(select 1 from bluff_players bp where bp.id=c.player_id and not bp.departed);
 select count(*) into needed from bluff_game_players gp where gp.game_id=gm.id and not gp.muted and (gm.phase not in ('clue1','clue2') or not bluff_pressure_expired(gm.id,gp.player_id,gm.deadline,rnd)) and exists(select 1 from bluff_players bp where bp.id=gp.player_id and not bp.departed);
 elsif gm.phase='vote' then
 select count(*) into n from bluff_votes v where v.game_id=gm.id and exists(select 1 from bluff_players bp where bp.id=v.player_id and not bp.departed);
 select count(*) into needed from bluff_game_players gp where gp.game_id=gm.id and exists(select 1 from bluff_players bp where bp.id=gp.player_id and not bp.departed);
 end if;
 if gm.phase='reveal' then
 -- Round complete: only now is public reveal data copied from the existing snapshot.
 data:=bluff_snapshot(r,null);
 select coalesce(jsonb_agg(jsonb_build_object('id',x->'id','role',x->'role','specialRole',x->'specialRole','specialBonus',x->'specialBonus','chaosBonus',x->'chaosBonus','points',x->'points','base',x->'base','bonus',x->'bonus','mission',x->'mission','signalBonus',x->'signalBonus','objective',x->'objective','allyTarget',x->'allyTarget','votes',x->'votes')),'[]') into results from jsonb_array_elements(data->'results') x;
 select coalesce(jsonb_agg(jsonb_build_object('round',x->'round','author',x->'author','text',x->'text')),'[]') into clues from jsonb_array_elements(data->'clues') x;
 end if;
 return jsonb_build_object('championship',bluff_championship(r),'code',rm.code,'syncTopic','bluff:'||rm.id::text,'gameId',gm.id,'settings',gm.settings,'chaos',gm.chaos,'voteRound',case when gm.runoff_targets is null then 1 else 2 end,'runoffTargets',to_jsonb(gm.runoff_targets),'immunePlayer',(select x.player_id from bluff_game_players x where x.game_id=gm.id and x.chaos_effect='immune' limit 1),'phase',gm.phase,'deadline',gm.deadline,'serverNow',clock_timestamp(),'players',roster,'submissionStatus','[]'::jsonb,'count',n,'required',needed,'results',results,'clues',clues,'word',case when gm.phase='reveal' then gm.word else null end);
end $function$;
