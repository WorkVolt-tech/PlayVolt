-- Keep the existing canonical secret and variant IDs. Only display is localized.
create table bluff_private.bluff_word_translations(word text primary key,french text not null unique);
alter table bluff_private.bluff_word_translations enable row level security;
revoke all on bluff_private.bluff_word_translations from public,anon,authenticated;
insert into bluff_private.bluff_word_translations(word,french) values
('Piano','Piano'),
('Guitar','Guitare'),
('Violin','Violon'),
('Keyboard','Clavier musical'),
('Lighthouse','Phare'),
('Watchtower','Tour de guet'),
('Beacon','Balise'),
('Pier','Jetée'),
('Compass','Boussole'),
('Map','Carte'),
('GPS','GPS'),
('Sundial','Cadran solaire'),
('Telescope','Télescope'),
('Binoculars','Jumelles'),
('Microscope','Microscope'),
('Lens','Lentille'),
('Submarine','Sous-marin'),
('Boat','Bateau'),
('Ship','Navire'),
('Torpedo','Torpille'),
('Flamingo','Flamant rose'),
('Pelican','Pélican'),
('Heron','Héron'),
('Stork','Cigogne'),
('Croissant','Croissant'),
('Baguette','Baguette'),
('Danish','Viennoiserie danoise'),
('Brioche','Brioche'),
('Tornado','Tornade'),
('Hurricane','Ouragan'),
('Whirlpool','Tourbillon d''eau'),
('Vortex','Vortex'),
('Hammock','Hamac'),
('Swing','Balançoire'),
('Chair','Chaise'),
('Bed','Lit'),
('Glacier','Glacier'),
('Iceberg','Iceberg'),
('Snowfield','Champ de neige'),
('Tundra','Toundra'),
('Espresso','Espresso'),
('Cappuccino','Cappuccino'),
('Lungo','Lungo'),
('Ristretto','Ristretto'),
('Trampoline','Trampoline'),
('Springboard','Tremplin'),
('Mattress','Matelas'),
('Mat','Tapis'),
('Nostalgia','Nostalgie'),
('Longing','Aspiration'),
('Homesickness','Mal du pays'),
('Memory','Souvenir'),
('Betrayal','Trahison'),
('Deception','Tromperie'),
('Backstab','Coup dans le dos'),
('Disloyalty','Déloyauté'),
('Platypus','Ornithorynque'),
('Beaver','Castor'),
('Otter','Loutre'),
('Echidna','Échidné'),
('Maze','Dédale'),
('Labyrinth','Labyrinthe'),
('Puzzle','Casse-tête'),
('Grid','Grille'),
('Coral Reef','Récif corallien'),
('Seabed','Fond marin'),
('Kelp Forest','Forêt de varech'),
('Tide Pool','Mare de marée'),
('Firefly','Luciole'),
('Moth','Papillon de nuit'),
('Bioluminescence','Bioluminescence'),
('Glowworm','Ver luisant'),
('Tiramisu','Tiramisu'),
('Panna Cotta','Panna cotta'),
('Mousse','Mousse'),
('Cheesecake','Gâteau au fromage'),
('Avalanche','Avalanche'),
('Landslide','Glissement de terrain'),
('Flood','Inondation'),
('Rockfall','Chute de pierres'),
('Lion','Lion'),
('Tiger','Tigre'),
('Leopard','Léopard'),
('Cheetah','Guépard'),
('Elephant','Éléphant'),
('Rhinoceros','Rhinocéros'),
('Hippopotamus','Hippopotame'),
('Giraffe','Girafe'),
('Wolf','Loup'),
('Fox','Renard'),
('Coyote','Coyote'),
('Jackal','Chacal'),
('Gorilla','Gorille'),
('Chimpanzee','Chimpanzé'),
('Orangutan','Orang-outan'),
('Baboon','Babouin'),
('Dolphin','Dauphin'),
('Whale','Baleine'),
('Seal','Phoque'),
('Sea Lion','Otarie'),
('Octopus','Pieuvre'),
('Squid','Calmar'),
('Jellyfish','Méduse'),
('Starfish','Étoile de mer'),
('Eagle','Aigle'),
('Owl','Hibou'),
('Hawk','Buse'),
('Falcon','Faucon'),
('Butterfly','Papillon'),
('Dragonfly','Libellule'),
('Ladybug','Coccinelle'),
('Grasshopper','Sauterelle'),
('Crocodile','Crocodile'),
('Alligator','Alligator'),
('Lizard','Lézard'),
('Snake','Serpent'),
('Horse','Cheval'),
('Donkey','Âne'),
('Zebra','Zèbre'),
('Camel','Chameau'),
('Pizza','Pizza'),
('Burger','Hamburger'),
('Sandwich','Sandwich'),
('Wrap','Roulé'),
('Taco','Taco'),
('Burrito','Burrito'),
('Quesadilla','Quesadilla'),
('Nachos','Nachos'),
('Sushi','Sushi'),
('Ramen','Ramen'),
('Dumpling','Ravioli asiatique'),
('Spring Roll','Rouleau de printemps'),
('Spaghetti','Spaghetti'),
('Lasagna','Lasagne'),
('Ravioli','Ravioli'),
('Gnocchi','Gnocchi'),
('Pancake','Crêpe épaisse'),
('Waffle','Gaufre'),
('Crepe','Crêpe'),
('French Toast','Pain doré'),
('Apple','Pomme'),
('Pear','Poire'),
('Peach','Pêche'),
('Plum','Prune'),
('Banana','Banane'),
('Pineapple','Ananas'),
('Mango','Mangue'),
('Papaya','Papaye'),
('Carrot','Carotte'),
('Potato','Pomme de terre'),
('Onion','Oignon'),
('Beetroot','Betterave'),
('Ice Cream','Crème glacée'),
('Sorbet','Sorbet'),
('Frozen Yogurt','Yogourt glacé'),
('Gelato','Gelato'),
('Tea','Thé'),
('Hot Chocolate','Chocolat chaud'),
('Lemonade','Limonade'),
('Smoothie','Boisson frappée'),
('Spoon','Cuillère'),
('Fork','Fourchette'),
('Knife','Couteau'),
('Chopsticks','Baguettes chinoises'),
('Frying Pan','Poêle'),
('Saucepan','Casserole'),
('Wok','Wok'),
('Kettle','Bouilloire'),
('Refrigerator','Réfrigérateur'),
('Freezer','Congélateur'),
('Microwave','Four à micro-ondes'),
('Toaster','Grille-pain'),
('Hammer','Marteau'),
('Screwdriver','Tournevis'),
('Wrench','Clé de serrage'),
('Pliers','Pince'),
('Scissors','Ciseaux'),
('Stapler','Agrafeuse'),
('Hole Punch','Perforatrice'),
('Tape Dispenser','Dévidoir de ruban'),
('Backpack','Sac à dos'),
('Suitcase','Valise'),
('Handbag','Sac à main'),
('Briefcase','Porte-documents'),
('Watch','Montre'),
('Clock','Horloge'),
('Stopwatch','Chronomètre'),
('Hourglass','Sablier'),
('Umbrella','Parapluie'),
('Raincoat','Imperméable'),
('Boots','Bottes'),
('Gloves','Gants'),
('Camera','Appareil photo'),
('Projector','Projecteur'),
('Television','Téléviseur'),
('Monitor','Moniteur'),
('Headphones','Casque d''écoute'),
('Microphone','Microphone'),
('Speaker','Haut-parleur'),
('Radio','Radio'),
('Library','Bibliothèque'),
('Bookstore','Librairie'),
('Museum','Musée'),
('Art Gallery','Galerie d''art'),
('Airport','Aéroport'),
('Train Station','Gare ferroviaire'),
('Bus Terminal','Terminus d''autobus'),
('Harbor','Port'),
('Hospital','Hôpital'),
('Clinic','Clinique'),
('Pharmacy','Pharmacie'),
('Dental Office','Cabinet dentaire'),
('Restaurant','Restaurant'),
('Cafe','Café'),
('Bakery','Boulangerie'),
('Food Court','Aire de restauration'),
('Cinema','Cinéma'),
('Theater','Théâtre'),
('Concert Hall','Salle de concert'),
('Stadium','Stade'),
('Hotel','Hôtel'),
('Hostel','Auberge de jeunesse'),
('Motel','Motel'),
('Resort','Complexe touristique'),
('School','École'),
('University','Université'),
('Daycare','Garderie'),
('Training Center','Centre de formation'),
('Park','Parc'),
('Playground','Terrain de jeux'),
('Zoo','Zoo'),
('Aquarium','Aquarium'),
('Castle','Château'),
('Palace','Palais'),
('Fortress','Forteresse'),
('Monastery','Monastère'),
('Supermarket','Supermarché'),
('Market','Marché'),
('Shopping Mall','Centre commercial'),
('Warehouse','Entrepôt'),
('Mountain','Montagne'),
('Hill','Colline'),
('Valley','Vallée'),
('Canyon','Canyon'),
('River','Rivière'),
('Lake','Lac'),
('Pond','Étang'),
('Waterfall','Chute d''eau'),
('Forest','Forêt'),
('Jungle','Jungle'),
('Meadow','Prairie'),
('Savanna','Savane'),
('Desert','Désert'),
('Beach','Plage'),
('Island','Île'),
('Peninsula','Péninsule'),
('Thunderstorm','Orage'),
('Blizzard','Blizzard'),
('Hailstorm','Tempête de grêle'),
('Heatwave','Canicule'),
('Volcano','Volcan'),
('Earthquake','Séisme'),
('Tsunami','Tsunami'),
('Geyser','Geyser'),
('Bicycle','Vélo'),
('Motorcycle','Moto'),
('Scooter','Trottinette'),
('Skateboard','Planche à roulettes'),
('Car','Voiture'),
('Van','Fourgonnette'),
('Truck','Camion'),
('Bus','Autobus'),
('Airplane','Avion'),
('Helicopter','Hélicoptère'),
('Glider','Planeur'),
('Hot Air Balloon','Montgolfière'),
('Canoe','Canot'),
('Kayak','Kayak'),
('Sailboat','Voilier'),
('Jet Ski','Motomarine'),
('Soccer','Soccer'),
('Basketball','Basketball'),
('Volleyball','Volleyball'),
('Handball','Handball'),
('Tennis','Tennis'),
('Badminton','Badminton'),
('Squash','Squash'),
('Table Tennis','Tennis de table'),
('Baseball','Baseball'),
('Softball','Balle-molle'),
('Cricket','Cricket'),
('Hockey','Hockey'),
('Swimming','Natation'),
('Diving','Plongeon'),
('Surfing','Surf'),
('Water Polo','Water-polo'),
('Skiing','Ski'),
('Snowboarding','Planche à neige'),
('Ice Skating','Patinage sur glace'),
('Sledding','Luge'),
('Chess','Échecs'),
('Checkers','Jeu de dames'),
('Dominoes','Dominos'),
('Backgammon','Backgammon'),
('Poker','Poker'),
('Blackjack','Blackjack'),
('Solitaire','Solitaire'),
('Bridge','Bridge'),
('Painting','Peinture'),
('Drawing','Dessin'),
('Sculpture','Sculpture'),
('Photography','Photographie'),
('Drum','Tambour'),
('Trumpet','Trompette'),
('Saxophone','Saxophone'),
('Flute','Flûte'),
('Singing','Chant'),
('Dancing','Danse'),
('Acting','Jeu d''acteur'),
('Comedy','Comédie'),
('Doctor','Médecin'),
('Nurse','Infirmier'),
('Dentist','Dentiste'),
('Veterinarian','Vétérinaire'),
('Teacher','Enseignant'),
('Librarian','Bibliothécaire'),
('Professor','Professeur'),
('Tutor','Tuteur'),
('Chef','Chef cuisinier'),
('Baker','Boulanger'),
('Barista','Barista'),
('Waiter','Serveur'),
('Carpenter','Charpentier'),
('Plumber','Plombier'),
('Electrician','Électricien'),
('Mechanic','Mécanicien'),
('Pilot','Pilote'),
('Flight Attendant','Agent de bord'),
('Train Conductor','Chef de train'),
('Bus Driver','Chauffeur d''autobus'),
('Photographer','Photographe'),
('Journalist','Journaliste'),
('Author','Auteur'),
('Editor','Éditeur'),
('Happiness','Bonheur'),
('Sadness','Tristesse'),
('Anger','Colère'),
('Fear','Peur'),
('Trust','Confiance'),
('Respect','Respect'),
('Loyalty','Loyauté'),
('Honesty','Honnêteté'),
('Patience','Patience'),
('Courage','Courage'),
('Discipline','Discipline'),
('Determination','Détermination'),
('Surprise','Surprise'),
('Curiosity','Curiosité'),
('Confusion','Confusion'),
('Suspicion','Soupçon');
create function bluff_private.bluff_answer_fold(value text) returns text language sql immutable set search_path=pg_catalog as $$ select lower(regexp_replace(normalize(btrim(coalesce(value,'')),NFKD),'[̀-ͯ]','','g')) $$;
create function bluff_private.bluff_guess_matches(word_id text,guess text) returns boolean language sql stable set search_path=pg_catalog,bluff_private as $$ select bluff_answer_fold(guess)<>'' and (bluff_answer_fold(guess)=bluff_answer_fold(word_id) or exists(select 1 from bluff_word_translations t where t.word=word_id and bluff_answer_fold(guess)=bluff_answer_fold(t.french))) $$;
revoke all on function bluff_private.bluff_answer_fold(text),bluff_private.bluff_guess_matches(text,text) from public,anon,authenticated;
CREATE OR REPLACE FUNCTION bluff_private.bluff_protected_pattern(value text)
 RETURNS text
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO 'pg_catalog'
AS $function$
 select string_agg(case ch when 'a' then '[aàâäáãå4@]' when 'b' then '[b8]' when 'e' then '[eéèêë3]' when 'g' then '[g9]' when 'i' then '[iîïíì1!]' when 'l' then '[l1]' when 'o' then '[oôöóòõ0]' when 's' then '[s5$]' when 't' then '[t7]' when 'z' then '[z2]' when 'c' then '[cç]' when 'u' then '[uùûüú]' when 'y' then '[yÿý]' when 'n' then '[nñ]' else ch end,'[^[:alnum:]]*' order by ord)
 from regexp_split_to_table(regexp_replace(lower(regexp_replace(normalize(value,NFKD),'[̀-ͯ]','','g')),'[^a-z0-9]','','g'),'') with ordinality s(ch,ord)
$function$;

CREATE OR REPLACE FUNCTION bluff_private.bluff_censor(value text)
 RETURNS text
 LANGUAGE plpgsql
 STABLE
 SET search_path TO 'pg_catalog', 'bluff_private'
AS $function$
declare result text:=normalize(coalesce(value,''),NFKC); pattern text;
begin
 select string_agg(bluff_protected_pattern(w),'|' order by length(w) desc,w) into pattern
 from (select word as w from bluff_words union select unnest(variants) from bluff_words union select french from bluff_word_translations union select unnest(array['Pianist','Pianoforte','Pianiste','Chevaux','Hiboux','Ciseaux','Bateaux','Navires'])) p;
 if pattern is null then return result;end if;
 return regexp_replace(result,'(?<![[:alnum:]])(?:'||pattern||')(?:s|es)?(?![[:alnum:]])','████','gi');
end $function$;

CREATE OR REPLACE FUNCTION bluff_private.bluff_finish(g uuid)
 RETURNS void
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog', 'bluff_private'
AS $function$
declare correct_count integer; fooled_count integer;
begin
 select count(*) filter(where target.role='imposter'),count(*) filter(where target.role<>'imposter')
 into correct_count,fooled_count
 from bluff_votes v join bluff_game_players voter on voter.game_id=v.game_id and voter.player_id=v.player_id
 join bluff_game_players target on target.game_id=v.game_id and target.player_id=v.target_id
 where v.game_id=g and voter.role<>'imposter';
 insert into bluff_scores(game_id,player_id,base,bonus,mission)
 select gp.game_id,gp.player_id,
 case when gp.role='imposter' then fooled_count when target.role='imposter' then 1 else 0 end,
 case when gp.role='imposter' then case when bluff_guess_matches(gm.word,gg.guess) then 1 else 0 end
 when target.role='imposter' and correct_count=1 then 2 else 0 end,
 bluff_mission_points(gp.game_id,gp.player_id,gp.objective)
 from bluff_game_players gp join bluff_games gm on gm.id=gp.game_id
 left join bluff_votes v on v.game_id=gp.game_id and v.player_id=gp.player_id
 left join bluff_game_players target on target.game_id=v.game_id and target.player_id=v.target_id
 left join bluff_guesses gg on gg.game_id=gp.game_id and gg.player_id=gp.player_id
 where gp.game_id=g on conflict do nothing;
 update bluff_games set phase='reveal',deadline=null where id=g;
end $function$;

CREATE OR REPLACE FUNCTION bluff_private.bluff_snapshot(r uuid, p uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO 'pg_catalog', 'bluff_private'
AS $function$
declare rm bluff_rooms%rowtype; gm bluff_games%rowtype; me bluff_game_players%rowtype; pk bluff_peeks%rowtype; players jsonb; clues jsonb:='[]'; results jsonb:='[]'; own jsonb; rnd integer; ct integer:=0; required_count integer:=0;
begin
 select * into rm from bluff_rooms where id=r;
 select coalesce(jsonb_agg(jsonb_build_object('id',pl.id,'name',pl.nickname,'emoji',pl.avatar,'spectator',pl.spectator,'departed',pl.departed,'chatMuted',pl.chat_muted,'host',pl.id=rm.host_id,'total',coalesce((select sum(s.base+s.bonus+s.mission) from bluff_scores s join bluff_games g on g.id=s.game_id where g.room_id=r and s.player_id=pl.id),0)) order by pl.joined_at),'[]') into players from bluff_players pl where pl.room_id=r and (not pl.departed or exists(select 1 from bluff_game_players gp where gp.game_id=rm.game_id and gp.player_id=pl.id));
 if rm.game_id is null then return jsonb_build_object('code',rm.code,'locked',rm.join_locked,'syncTopic','bluff:'||rm.id::text,'me',p,'host',rm.host_id=p,'settings',rm.settings,'phase','lobby','players',players,'serverNow',clock_timestamp()); end if;
 select * into gm from bluff_games where id=rm.game_id;
 select * into me from bluff_game_players where game_id=gm.id and player_id=p;
 select * into pk from bluff_peeks where game_id=gm.id and player_id=p;
 rnd:=case when gm.phase in ('clue2','review2') then 2 else 1 end;
 if gm.phase in ('clue1','clue2') then
 select count(*) into ct from bluff_clues c where c.game_id=gm.id and c.round=rnd;
 select count(*) into required_count from bluff_game_players gp where gp.game_id=gm.id and not gp.muted;
 elsif gm.phase='vote' then
 select count(*) into ct from bluff_votes v where v.game_id=gm.id;
 select count(*) into required_count from bluff_game_players gp where gp.game_id=gm.id;
 elsif gm.phase='guess' then
 select count(*) into ct from bluff_guesses gg where gg.game_id=gm.id;
 select count(*) into required_count from bluff_game_players gp where gp.game_id=gm.id and gp.role='imposter';
 end if;
 -- The pair swap is applied server-side, with the same stable ordering for all viewers.
 with ranked as (select c.*,row_number() over(partition by c.round order by c.created_at,c.id) as rn from bluff_clues c where c.game_id=gm.id),
 display as (select c.*,case when gm.chaos='swap_clues' and c.rn in (1,2) then coalesce((select x.clue from ranked x where x.round=c.round and x.rn=3-c.rn),c.clue) else c.clue end as shown from ranked c)
 select coalesce(jsonb_agg(jsonb_build_object('id',c.id,'round',c.round,'author',case when gm.chaos='blind_round' then null else c.player_id end,'own',c.player_id=p,'text',case when me.role is distinct from 'imposter' or c.player_id=p or (pk.clue_id=c.id and pk.ready_at<=clock_timestamp()) or gm.phase='reveal' then c.shown else null end,'pending',coalesce(pk.clue_id=c.id and pk.ready_at>clock_timestamp(),false)) order by c.round,c.rn),'[]') into clues
 from display c where (c.round=1 and gm.phase in ('review','clue2','review2','discussion','vote','guess','reveal')) or (c.round=2 and gm.phase in ('review2','discussion','vote','guess','reveal'));
 own:=case when me.player_id is null then null else jsonb_build_object('role',me.role,'word',me.assigned_word,'muted',me.muted,'objective',me.objective,'submitted',exists(select 1 from bluff_clues where game_id=gm.id and player_id=p and round=rnd),'voted',exists(select 1 from bluff_votes where game_id=gm.id and player_id=p),'guessed',exists(select 1 from bluff_guesses where game_id=gm.id and player_id=p),'peekUsed',pk.player_id is not null) end;
 if gm.phase='reveal' then
 select coalesce(jsonb_agg(jsonb_build_object('id',gp.player_id,'role',gp.role,'base',s.base,'bonus',s.bonus,'points',s.base+s.bonus+s.mission,'mission',s.mission,'objective',gp.objective,'votedFor',v.target_id,'votes',(select count(*)*(case when gm.chaos='double_votes' then 2 else 1 end) from bluff_votes vv where vv.game_id=gm.id and vv.target_id=gp.player_id))),'[]') into results from bluff_game_players gp join bluff_scores s on s.game_id=gp.game_id and s.player_id=gp.player_id left join bluff_votes v on v.game_id=gp.game_id and v.player_id=gp.player_id where gp.game_id=gm.id;
 end if;
 return jsonb_build_object('code',rm.code,'locked',rm.join_locked,'syncTopic','bluff:'||rm.id::text,'me',p,'host',rm.host_id=p,'settings',gm.settings,'phase',gm.phase,'gameId',gm.id,'players',players,'own',own,'deadline',gm.deadline,'serverNow',clock_timestamp(),'chaos',gm.chaos,'letter',case when gm.chaos='reveal_first_letter' then left(gm.word,1) else null end,'letterFr',case when gm.chaos='reveal_first_letter' then left(coalesce((select french from bluff_word_translations where word=gm.word),gm.word),1) else null end,'count',ct,'required',required_count,'clues',clues,'results',results,'word',case when gm.phase='reveal' then gm.word else null end);
end $function$;
notify pgrst,'reload schema';
