-- Role-aware clue validation and fixed-dictionary chat censorship.
-- All vocabulary is based on the 360 shipped words, definitions and curated clues.
create table bluff_private.bluff_clue_lexicon(word text primary key,terms text[] not null);
create table bluff_private.bluff_clue_dictionary(term text primary key);
alter table bluff_private.bluff_clue_lexicon enable row level security;
alter table bluff_private.bluff_clue_dictionary enable row level security;
revoke all on bluff_private.bluff_clue_lexicon,bluff_private.bluff_clue_dictionary from public,anon,authenticated;
insert into bluff_private.bluff_clue_lexicon(word,terms) values
('Piano',array['beethoven','black','blue','chopin','chord','classical','composer','concert','furniture','grand','hammer','harmony','instrument','ivory','jazz','key','keyboard','keyboardist','melody','mozart','music','musical','musician','note','orchestra','pedal','performance','play','practice','produce','recital','rhythm','song','sound','strike','string','upright','white','wood']::text[]),
('Guitar',array['acoustic','amplifier','band','chord','concert','electric','fret','instrument','melody','music','musical','musician','neck','pick','played','pluck','plucking','rhythm','riff','rock','solo','song','sound','string','stringed','strum','strumming','wooden']::text[]),
('Violin',array['bow','classical','concerto','fiddle','high','instrument','melody','music','musical','musician','orchestra','pitch','played','rosin','small','string','stringed','wooden']::text[]),
('Keyboard',array['button','chord','computer','digital','electronic','instrument','key','like','music','musical','note','piano','sound','synthesizer','typing']::text[]),
('Lighthouse',array['beacon','beam','coast','fog','guide','keeper','light','navigation','near','ocean','powerful','rocky','sailor','sea','ship','shore','structure','tower','warning']::text[]),
('Watchtower',array['area','guard','observe','structure','surrounding','tall']::text[]),
('Beacon',array['electronic','guide','object','signal','visible','warn']::text[]),
('Pier',array['extending','land','platform','raised','structure','water']::text[]),
('Compass',array['determine','direction','east','explorer','instrument','magnet','magnetic','navigate','navigation','needle','north','orientation','south','travel','west']::text[]),
('Map',array['drawing','feature','geographical','location','navigation','route','show']::text[]),
('GPS',array['based','determine','earth','location','navigation','satellite','system']::text[]),
('Sundial',array['cast','device','position','shadow','sunlight','tell','time','timekeeping']::text[]),
('Telescope',array['appear','astronomy','distance','distant','focu','instrument','larger','len','magnify','moon','night','object','observation','observatory','optic','planet','scientific','sky','space','star']::text[]),
('Binoculars',array['distant','eye','instrument','joined','object','optical','see','tube','viewing']::text[]),
('Microscope',array['eye','instrument','naked','object','scientific','see','small','too']::text[]),
('Lens',array['bend','curved','focu','image','light','magnify','object','optical','piece','transparent']::text[]),
('Submarine',array['captain','crew','deep','depth','dive','military','naval','ocean','periscope','pressure','sea','silent','travel','underwater','vehicle','vessel','yellow']::text[]),
('Boat',array['small','travel','vehicle','vessel','water']::text[]),
('Ship',array['built','cargo','carry','large','vehicle','vessel','water']::text[]),
('Torpedo',array['move','object','projectile','propelled','self','shaped','underwater','water']::text[]),
('Flamingo',array['animal','balance','beak','bill','bird','curved','feather','flock','lagoon','leg','long','pink','tropical','wading','water']::text[]),
('Pelican',array['animal','bill','bird','catching','fish','large','long','pouch','water']::text[]),
('Heron',array['animal','bird','fish','hunt','legged','long','shallow','water']::text[]),
('Stork',array['animal','bill','bird','large','legged','long','pointed']::text[]),
('Croissant',array['baked','bakery','breakfast','buttery','crescent','dough','flaky','flour','food','france','french','layer','like','pari','pastry','shaped']::text[]),
('Baguette',array['bread','crisp','crust','food','loaf','long','thin']::text[]),
('Danish',array['custard','filled','food','fruit','layered','pastry','sweet']::text[]),
('Brioche',array['bread','butter','egg','food','rich','soft']::text[]),
('Tornado',array['air','column','destruction','dorothy','extending','funnel','ground','kansa','rotating','rotation','shelter','spin','spinning','storm','toward','twister','violently','vortex','weather','wind']::text[]),
('Hurricane',array['heavy','large','powerful','rain','rotating','storm','tropical','weather','wind']::text[]),
('Whirlpool',array['current','form','phenomenon','rotating','spiral','water']::text[]),
('Vortex',array['air','central','flow','fluid','physic','point','rotating']::text[]),
('Hammock',array['beach','bed','camping','end','fabric','hanging','lazy','nap','netting','object','relax','rest','rope','sleep','supported','suspended','swing','tree','tropical']::text[]),
('Swing',array['back','forth','move','object','seat','suspended']::text[]),
('Chair',array['back','furniture','leg','seat']::text[]),
('Bed',array['furniture','piece','sleeping']::text[]),
('Glacier',array['ancient','climate','cold','frozen','geography','ice','land','large','mass','massive','melt','mountain','move','slow','slowly','snow','valley']::text[]),
('Iceberg',array['broken','floating','geography','glacier','ice','large','off','piece','shelf']::text[]),
('Snowfield',array['area','broad','covered','geography','land','lasting','snow','summer']::text[]),
('Tundra',array['cold','ecosystem','growing','low','mostly','plant','region','survive','treeless']::text[]),
('Espresso',array['barista','bean','bitter','caffeine','coffee','concentrated','crema','drink','finely','forcing','ground','hot','italian','italy','morning','roast','shot','small','strong','water']::text[]),
('Cappuccino',array['based','coffee','drink','espresso','foam','milk','steamed','thick','topped']::text[]),
('Lungo',array['coffee','concentrated','drink','espresso','longer','producing','water']::text[]),
('Ristretto',array['concentrated','drink','espresso','flavor','short','water']::text[]),
('Trampoline',array['acrobat','air','backyard','bounce','bouncing','equipment','exercise','fabric','gymnastic','jump','jumping','net','safety','sport','spring','supported','surface']::text[]),
('Springboard',array['board','dive','equipment','flexible','help','higher','jump','sport']::text[]),
('Mattress',array['bed','object','padded','placed','sleeping','surface']::text[]),
('Mat',array['covering','exercise','flat','floor','material','object','piece','protection']::text[]),
('Nostalgia',array['bittersweet','childhood','emotion','experience','homesick','longing','memory','old','past','reminisce','sentimental','time']::text[]),
('Longing',array['absent','away','desire','emotion','far','strong','wish']::text[]),
('Homesickness',array['away','caused','emotion','familiar','home','sadness']::text[]),
('Memory',array['ability','concept','event','experience','information','remember']::text[]),
('Betrayal',array['backstab','breaking','broken','concept','deception','dishonest','disloyal','friend','hurt','lie','loyalty','secret','trust']::text[]),
('Deception',array['act','believe','concept','making','true']::text[]),
('Backstab',array['act','against','betrayal','concept','secret','trust','you']::text[]),
('Disloyalty',array['concept','failure','faithful','remain','support']::text[]),
('Platypus',array['animal','aquatic','australia','australian','beaver','bill','duck','egg','feet','furry','laying','like','mammal','river','venom','webbed']::text[]),
('Beaver',array['animal','broad','build','dam','flat','lodge','rodent','tail']::text[]),
('Otter',array['animal','aquatic','eat','fish','mammal','playful','shellfish','swim','well']::text[]),
('Echidna',array['animal','egg','laying','long','mammal','sharp','snout','spine']::text[]),
('Maze',array['complex','confusing','difficult','exit','finding','labyrinth','lost','navigate','network','path','puzzle','route','turn','wall']::text[]),
('Labyrinth',array['complex','concept','difficult','navigate','passageway','path','winding']::text[]),
('Puzzle',array['activity','game','problem','requiring','solve','thought']::text[]),
('Grid',array['arrangement','horizontal','intersecting','line','pattern','regular','vertical']::text[]),
('Coral Reef',array['colony','colorful','coral','diving','ecosystem','fish','formed','habitat','inhabited','marine','ocean','rock','sea','specy','tropical','underwater']::text[]),
('Seabed',array['floor','geography','ocean','sea']::text[]),
('Kelp Forest',array['called','dense','habitat','kelp','marine','seaweed','tall','underwater']::text[]),
('Tide Pool',array['among','goe','habitat','left','marine','pool','rock','seawater','small','tide']::text[]),
('Firefly',array['animal','beetle','bioluminescence','blinking','glow','glowing','insect','light','luminou','night','produce','seen','summer','wing']::text[]),
('Moth',array['active','animal','attracted','insect','light','night','wing']::text[]),
('Bioluminescence',array['biology','chemical','light','living','naturally','organism','produced','reaction']::text[]),
('Glowworm',array['animal','glow','insect','larva','produce','small','visible']::text[]),
('Tiramisu',array['biscuit','cake','chilled','cocoa','coffee','cream','dessert','food','italian','ladyfinger','layer','mascarpone','soaked','sweet']::text[]),
('Panna Cotta',array['cream','dessert','food','gelatin','italian','set','sweetened']::text[]),
('Mousse',array['airy','dessert','dish','food','ingredient','light','sweet','whipped']::text[]),
('Cheesecake',array['cheese','crumb','crust','dessert','filling','food','rich']::text[]),
('Avalanche',array['buried','danger','disaster','event','falling','ice','mass','mountain','natural','rescue','slide','sliding','slope','snow','sudden']::text[]),
('Landslide',array['debri','earth','event','mass','moving','natural','rock','slope']::text[]),
('Flood',array['dry','event','land','natural','normally','onto','overflowing','water']::text[]),
('Rockfall',array['breaking','cliff','event','falling','loose','natural','rock','slope','steep']::text[]),
('Lion',array['cat','large','male','mane','pride','roar','savanna','social','wild']::text[]),
('Tiger',array['cat','coat','dark','jungle','large','orange','stalk','stripe','wild']::text[]),
('Leopard',array['big','branch','cat','climbing','skilled','spot','spotted','stealth','tree']::text[]),
('Cheetah',array['built','cat','extremely','fast','grassland','run','short','speed','spotted','sprint']::text[]),
('Elephant',array['ear','herd','huge','large','long','mammal','trunk','tusk']::text[]),
('Rhinoceros',array['armor','grass','heavy','horn','land','mammal','nose']::text[]),
('Hippopotamus',array['african','bulky','heavy','mammal','river','spend','time','tusk','water']::text[]),
('Giraffe',array['africa','african','exceptionally','height','herbivore','leave','long','mammal','neck','savanna','spot','spotted','tall','tree']::text[]),
('Wolf',array['canine','forest','howl','hunt','live','pack','wild']::text[]),
('Fox',array['bushy','canine','clever','den','face','pointed','russet','small','tail','wild']::text[]),
('Coyote',array['adaptable','american','canine','desert','habitat','howl','north','varied','wild']::text[]),
('Jackal',array['africa','canine','eurasia','found','grass','medium','pair','scavenger','sized','wild']::text[]),
('Gorilla',array['african','ape','body','family','forest','group','large','powerful','silverback','social','troop']::text[]),
('Chimpanzee',array['african','ape','branch','intelligence','tool','troop']::text[]),
('Orangutan',array['ape','asian','canopy','great','haired','island','orange','reddish','spend','time','tree']::text[]),
('Baboon',array['ground','large','live','long','monkey','muzzle','rock','troop']::text[]),
('Dolphin',array['click','group','intelligent','leap','mammal','marine','pod','traveling']::text[]),
('Whale',array['air','blowhole','breathe','large','mammal','marine','ocean','song']::text[]),
('Seal',array['coast','flipper','mammal','marine','swimming','whisker']::text[]),
('Sea Lion',array['bark','colony','eared','flipper','land','mammal','marine','move']::text[]),
('Octopus',array['animal','arm','bodied','ink','marine','soft','suction']::text[]),
('Squid',array['arm','ink','jet','long','marine','mollusk','tentacle']::text[]),
('Jellyfish',array['animal','bell','drift','gelatinou','sea','sting','tentacle','trailing','transparent']::text[]),
('Starfish',array['arm','center','creature','having','radiating','sea','tide']::text[]),
('Eagle',array['bird','eyesight','keen','large','mountain','powerful','prey','soar','talon']::text[]),
('Owl',array['active','bird','eye','hoot','large','night','prey','silent']::text[]),
('Hawk',array['animal','bird','claw','hunt','perch','prey','sharp','smaller','wing']::text[]),
('Falcon',array['bird','dive','feather','flight','high','prey','speed','swift']::text[]),
('Butterfly',array['caterpillar','change','colorful','insect','nectar','stage','wing']::text[]),
('Dragonfly',array['eye','flying','hover','insect','large','long','pair','pond','wing']::text[]),
('Ladybug',array['beetle','black','garden','red','rounded','small','spot','tiny']::text[]),
('Grasshopper',array['chirp','grass','hind','insect','jump','jumping','leg','strong']::text[]),
('Crocodile',array['aquatic','jaw','large','long','powerful','reptile','river','scale','snout']::text[]),
('Alligator',array['broad','large','live','near','reptile','rounded','snout','swamp','teeth','water']::text[]),
('Lizard',array['having','leg','long','reptile','scale','scaly','sun','tail']::text[]),
('Snake',array['bending','body','coil','legless','long','move','reptile','scale','slither']::text[]),
('Horse',array['domesticated','gallop','hoofed','mammal','riding','saddle','stable']::text[]),
('Donkey',array['bray','distinctive','domesticated','ear','equine','hardy','long','stubborn']::text[]),
('Zebra',array['african','black','equine','herd','savanna','striking','stripe','white']::text[]),
('Camel',array['caravan','desert','hump','mammal','sand']::text[]),
('Pizza',array['baked','cheese','crust','flatbread','oven','sauce','slice','topped']::text[]),
('Burger',array['built','bun','grill','patty','sandwich','split']::text[]),
('Sandwich',array['bread','filling','layer','lunch','meal','piece']::text[]),
('Wrap',array['filling','flatbread','lunch','rolled','thin']::text[]),
('Taco',array['dish','filling','folded','holding','mexican','salsa','shell','tortilla']::text[]),
('Burrito',array['bean','enclosed','filling','flour','rice','rolled','tortilla']::text[]),
('Quesadilla',array['cheese','filled','folded','grill','heated','melt','melted','tortilla','until']::text[]),
('Nachos',array['cheese','chip','salsa','served','share','topping','tortilla']::text[]),
('Sushi',array['centered','chopstick','dish','japanese','rice','seafood','seasoned','seaweed']::text[]),
('Ramen',array['broth','egg','japanese','noodle','served','soup','topping']::text[]),
('Dumpling',array['dough','enclosing','filling','fold','piece','small','steam']::text[]),
('Spring Roll',array['crisp','dipping','filling','roll','rolled','thin','vegetable','wrapper']::text[]),
('Spaghetti',array['italian','long','pasta','sauce','served','strand','thin','twirl']::text[]),
('Lasagna',array['baked','cheese','dish','filling','layer','layered','oven','pasta','sauce']::text[]),
('Ravioli',array['containing','filling','parcel','pasta','sauce','small','stuffed']::text[]),
('Gnocchi',array['dumpling','italian','pillow','potato','potatoe','small','soft']::text[]),
('Pancake',array['batter','breakfast','cake','cooking','flat','hot','round','stack','surface','syrup']::text[]),
('Waffle',array['batter','cake','cooked','crisp','grid','patterned','plate','syrup']::text[]),
('Crepe',array['filling','fold','french','pancake','savory','sweet','thin']::text[]),
('French Toast',array['bread','breakfast','cinnamon','dipped','egg','fried','mixture']::text[]),
('Apple',array['containing','core','crunch','firm','fruit','orchard','round','seed']::text[]),
('Pear',array['base','fruit','juicy','narrower','orchard','shape','stem','sweet']::text[]),
('Peach',array['fruit','fuzz','fuzzy','having','juicy','pit','skin','soft','stone','summer']::text[]),
('Plum',array['flesh','fruit','juicy','orchard','pit','purple','skinned','smooth','stone']::text[]),
('Banana',array['bunch','curved','flesh','fruit','peel','soft','tropical','yellow']::text[]),
('Pineapple',array['crown','fruit','leave','rough','skin','tangy','tropical']::text[]),
('Mango',array['flat','fruit','juicy','large','pit','seed','stone','sweet','tropical']::text[]),
('Papaya',array['dark','flesh','fruit','orange','seed','tropical']::text[]),
('Carrot',array['crisp','crunch','edible','orange','rabbit','root','vegetable']::text[]),
('Potato',array['cooked','dish','fry','mash','soil','starchy','tuber','underground']::text[]),
('Onion',array['bulb','flavor','food','layer','layered','saute','savory','tear','vegetable']::text[]),
('Beetroot',array['deep','earthy','red','root','stain','taste','vegetable']::text[]),
('Ice Cream',array['cold','cone','cream','dessert','frozen','milk','scoop','sweet']::text[]),
('Sorbet',array['dairy','dessert','free','frozen','fruit','sugar','water']::text[]),
('Frozen Yogurt',array['culture','cultured','dessert','frozen','milk','swirl','tart']::text[]),
('Gelato',array['creamy','dairy','dense','dessert','frozen','italian','italy','scoop','style','texture']::text[]),
('Tea',array['drink','kettle','leave','material','plant','steep','steeping','water']::text[]),
('Hot Chocolate',array['chocolate','cocoa','drink','flavored','marshmallow','melted','sweet','warm']::text[]),
('Lemonade',array['drink','ice','juice','lemon','refreshing','sour','summer','sweetener']::text[]),
('Smoothie',array['blend','blended','containing','drink','fruit','thick','yogurt']::text[]),
('Spoon',array['bowl','end','handle','scoop','small','soup','utensil']::text[]),
('Fork',array['eating','pierce','plate','pointed','prong','utensil']::text[]),
('Knife',array['blade','cutting','kitchen','slice','tool']::text[]),
('Chopsticks',array['food','grip','pair','pick','rice','slender','stick','together']::text[]),
('Frying Pan',array['bottomed','cooking','flat','handle','shallow','sizzle','stove','vessel']::text[]),
('Saucepan',array['boil','cooking','deep','handle','handled','liquid','sauce','vessel']::text[]),
('Wok',array['curved','deep','frying','heat','pan','rounded','stir','suited']::text[]),
('Kettle',array['boil','container','heat','spout','steam','water']::text[]),
('Refrigerator',array['appliance','cold','cool','drink','food','grocery','keep','shelve']::text[]),
('Freezer',array['appliance','compartment','frozen','ice','item','keep','storage']::text[]),
('Microwave',array['appliance','electromagnetic','food','heat','leftover','reheat','timer','wave']::text[]),
('Toaster',array['appliance','bread','breakfast','brown','heat','radiant','slot']::text[]),
('Hammer',array['hand','handle','head','heavy','nail','strike','striking','tool']::text[]),
('Screwdriver',array['repair','screw','tool','turn','twist']::text[]),
('Wrench',array['bolt','grip','nut','tighten','tool','turn']::text[]),
('Pliers',array['bending','gripping','hand','hinged','jaw','squeeze','tool','wire']::text[]),
('Scissors',array['blade','cut','material','paper','pivoting','snip']::text[]),
('Stapler',array['bent','device','fasten','metal','office','paper','press','sheet','staple']::text[]),
('Hole Punch',array['binder','circle','hole','paper','sheet','small','tool']::text[]),
('Tape Dispenser',array['adhesive','cutting','edge','holder','office','roll','sticky','tape']::text[]),
('Backpack',array['back','bag','carried','carry','school','shoulder','strap']::text[]),
('Suitcase',array['belonging','case','clothe','hold','luggage','travel','zipper']::text[]),
('Handbag',array['accessory','bag','carried','hand','purse','shoulder','small','strap']::text[]),
('Briefcase',array['carry','case','document','flat','handle','office','relatively','work']::text[]),
('Watch',array['portable','small','strap','time','timepiece','worn','wrist']::text[]),
('Clock',array['day','device','display','hand','hour','time','wall']::text[]),
('Stopwatch',array['device','elapsed','interval','measuring','race','second','start']::text[]),
('Hourglass',array['chamber','device','flow','sand','time','timing']::text[]),
('Umbrella',array['canopy','handle','portable','protection','rain','sun']::text[]),
('Raincoat',array['coat','dry','hood','keep','waterproof','wearer','weather','wet']::text[]),
('Boots',array['above','ankle','extend','footwear','lace','mud']::text[]),
('Gloves',array['covering','finger','group','hand','section','warmth']::text[]),
('Camera',array['device','image','len','photo','record','shutter','still','video']::text[]),
('Projector',array['beam','cast','device','enlarged','image','onto','presentation','screen','surface']::text[]),
('Television',array['broadcast','channel','display','electronic','program','remote','screen','streamed','watch']::text[]),
('Monitor',array['computer','desk','device','display','output','pixel','screen']::text[]),
('Headphones',array['audio','ear','music','small','speaker','worn']::text[]),
('Microphone',array['convert','device','electrical','recording','signal','sound','stage','voice']::text[]),
('Speaker',array['audible','audio','bass','device','signal','sound','turn','volume']::text[]),
('Radio',array['antenna','audio','broadcast','device','frequency','receive','station','transmitted']::text[]),
('Library',array['book','borrow','borrowed','place','quiet','read','resource','shelve']::text[]),
('Bookstore',array['book','buy','item','novel','related','sell','shelve','shop']::text[]),
('Museum',array['cultural','exhibit','history','object','place','preserve','scientific','visitor']::text[]),
('Art Gallery',array['art','devoted','displaying','exhibition','painting','space','visual','wall','work']::text[]),
('Airport',array['aircraft','facility','gate','land','luggage','off','passenger','runway','serve','take']::text[]),
('Train Station',array['board','leave','passenger','place','platform','railway','ticket','track','train']::text[]),
('Bus Terminal',array['begin','buse','connect','end','facility','route','schedule','waiting']::text[]),
('Harbor',array['area','boat','dock','moor','safely','shelter','sheltered','vessel','water']::text[]),
('Hospital',array['care','facility','inpatient','medical','nurse','providing','treatment','ward']::text[]),
('Clinic',array['appointment','care','checkup','doctor','facility','medical','outpatient','receive']::text[]),
('Pharmacy',array['counter','dispensed','medicine','place','prepared','prescription']::text[]),
('Dental Office',array['chair','cleaning','dentist','examine','gum','place','teeth','treat']::text[]),
('Restaurant',array['customer','dinner','establishment','meal','menu','prepare','serve','waiter']::text[]),
('Cafe',array['casual','coffee','drink','establishment','light','meal','pastry','serving','table']::text[]),
('Bakery',array['baked','bread','dough','good','oven','place','sell']::text[]),
('Food Court',array['area','choice','containing','food','mall','seating','shared','tray','vendor']::text[]),
('Cinema',array['audience','film','movie','projected','screen','ticket','venue']::text[]),
('Theater',array['audience','curtain','dramatic','live','performance','stage','staged','venue']::text[]),
('Concert Hall',array['acoustic','musical','orchestra','performance','primarily','stage','venue']::text[]),
('Stadium',array['arena','crowd','field','large','seat','seating','surrounding','venue']::text[]),
('Hotel',array['accommodation','establishment','luggage','offering','paid','reception','room','service']::text[]),
('Hostel',array['accommodation','budget','bunk','facility','featuring','shared','sleeping','traveler']::text[]),
('Motel',array['establishment','lodging','motorist','overnight','parking','road','traditionally']::text[]),
('Resort',array['accommodation','destination','facility','leisure','offering','pool','relaxation','vacation']::text[]),
('School',array['class','education','institution','lesson','organized','receive','student','teacher']::text[]),
('University',array['campu','degree','education','higher','institution','lecture','providing','research']::text[]),
('Daycare',array['children','day','facility','play','supervise','supervision','young']::text[]),
('Training Center',array['dedicated','facility','instruction','practical','practice','professional','skill','teaching']::text[]),
('Park',array['area','bench','grass','outdoor','path','public','recreation','relaxation','reserved']::text[]),
('Playground',array['area','children','equipped','outdoor','play','slide','swing']::text[]),
('Zoo',array['animal','exhibit','facility','house','visitor']::text[]),
('Aquarium',array['animal','aquatic','displaying','facility','fish','plant','tank','underwater']::text[]),
('Castle',array['associated','fortified','knight','medieval','nobility','residence','tower','wall']::text[]),
('Palace',array['associated','grand','hall','ornate','residence','royal','royalty','traditionally']::text[]),
('Fortress',array['attack','defended','defense','resist','stronghold','strongly','structure','wall']::text[]),
('Monastery',array['community','live','monk','nun','prayer','quiet','residence']::text[]),
('Supermarket',array['aisle','checkout','good','grocery','household','self','selling','service','shop']::text[]),
('Market',array['buyer','directly','good','offer','place','produce','stall','trade','vendor']::text[]),
('Shopping Mall',array['business','complex','containing','escalator','shop','shopping','store']::text[]),
('Warehouse',array['before','building','distribution','good','inventory','large','pallet','storage','store']::text[]),
('Mountain',array['above','altitude','climb','elevation','natural','peak','prominent','rising','surrounding']::text[]),
('Hill',array['area','grass','land','lower','mountain','raised','rise','slope']::text[]),
('Valley',array['containing','hill','land','low','mountain','river','slope']::text[]),
('Canyon',array['cliff','deep','erosion','narrow','rocky','side','steep','valley']::text[]),
('River',array['bank','body','channel','current','flow','flowing','moving','natural','water']::text[]),
('Lake',array['body','inland','land','shore','still','substantial','surrounded','water']::text[]),
('Pond',array['body','fresh','frog','relatively','small','still','water']::text[]),
('Waterfall',array['cascade','descending','drop','mist','river','steep','stream','water']::text[]),
('Forest',array['area','covered','densely','large','shade','tree','wildlife']::text[]),
('Jungle',array['dense','humid','thick','tropical','undergrowth','vegetation','vine']::text[]),
('Meadow',array['filled','flower','grass','grassland','open','wildflower']::text[]),
('Savanna',array['dry','grassland','region','scattered','tree','tropical']::text[]),
('Desert',array['dry','dune','little','precipitation','receiving','region','sparse']::text[]),
('Beach',array['covered','material','pebble','sand','shore','similar','wave']::text[]),
('Island',array['area','coast','entirely','isolated','land','surrounded','water']::text[]),
('Peninsula',array['attached','coast','connected','land','landmass','larger','mostly','projection','surrounded','water']::text[]),
('Thunderstorm',array['cloud','containing','flash','heavy','lightning','rain','storm','thunder']::text[]),
('Blizzard',array['poor','severe','snow','snowstorm','strong','visibility','wind']::text[]),
('Hailstorm',array['ball','cloud','fall','ice','lump','pellet','storm']::text[]),
('Heatwave',array['extended','hot','period','summer','sweat','temperature','unusually','weather']::text[]),
('Volcano',array['ash','crust','earth','erupt','eruption','hot','lava','material','opening']::text[]),
('Earthquake',array['caused','earth','fault','ground','movement','shaking','sudden','tremor']::text[]),
('Tsunami',array['caused','coast','displacement','large','ocean','sery','sudden','surge','water','wave']::text[]),
('Geyser',array['eject','eruption','hot','periodically','spring','steam','water']::text[]),
('Bicycle',array['chain','pedal','propelled','vehicle','wheel','wheeled']::text[]),
('Motorcycle',array['engine','helmet','motor','powered','road','vehicle','wheel','wheeled']::text[]),
('Scooter',array['footboard','handlebar','kicking','motor','powered','ride','small','vehicle']::text[]),
('Skateboard',array['board','deck','mounted','riding','small','trick','wheel']::text[]),
('Car',array['carry','few','motor','passenger','road','seat','steering','vehicle']::text[]),
('Van',array['cargo','delivery','enclosed','good','road','sliding','transport','vehicle']::text[]),
('Truck',array['bed','built','cargo','carry','haul','load','motor','substantial','tow','vehicle']::text[]),
('Bus',array['large','passenger','road','route','seat','stop','transport','vehicle']::text[]),
('Airplane',array['aircraft','capable','fixed','flight','pilot','powered','runway','wing']::text[]),
('Helicopter',array['aircraft','blade','hover','lifted','overhead','rotating','rotor']::text[]),
('Glider',array['air','aircraft','continuou','engine','fly','lift','power','soar']::text[]),
('Hot Air Balloon',array['air','aircraft','basket','burner','envelope','float','heated','large','lifted']::text[]),
('Canoe',array['bladed','boat','narrow','open','paddle','propelled','river','single']::text[]),
('Kayak',array['bladed','cockpit','double','narrow','paddle','paddled','watercraft']::text[]),
('Sailboat',array['acting','mainly','mast','propelled','sail','vessel','wind']::text[]),
('Jet Ski',array['motorized','personal','ridden','small','spray','surface','throttle','water','watercraft']::text[]),
('Soccer',array['feet','goal','kick','mainly','pitch','player','score','sport','team','their']::text[]),
('Basketball',array['ball','court','dribble','hoop','player','raised','shoot','sport','team']::text[]),
('Volleyball',array['ball','catching','net','player','send','serve','spike','sport','team']::text[]),
('Handball',array['ball','court','goal','pass','player','sport','team','throw','toward']::text[]),
('Tennis',array['ball','court','hit','net','player','racket','serve','sport']::text[]),
('Badminton',array['hitting','net','played','racket','shuttle','shuttlecock','sport']::text[]),
('Squash',array['against','ball','court','hitting','played','racket','rebound','sport','wall']::text[]),
('Table Tennis',array['ball','game','lightweight','paddle','played','small','spin','table']::text[]),
('Baseball',array['advancing','ball','base','bat','pitch','runner','sport']::text[]),
('Softball',array['ball','base','baseball','bat','game','larger','similar','underhand']::text[]),
('Cricket',array['ball','bat','involving','run','sport','wicket']::text[]),
('Hockey',array['ball','goal','move','puck','rink','sport','stick','toward']::text[]),
('Swimming',array['body','competitive','lane','movement','pool','sport','stroke','water']::text[]),
('Diving',array['controlled','involving','jump','movement','platform','splash','sport','water']::text[]),
('Surfing',array['balance','board','involve','moving','riding','sport','wave']::text[]),
('Water Polo',array['ball','goal','played','pool','sport','team','throwing','water']::text[]),
('Skiing',array['attached','feet','long','narrow','pole','runner','slope','snow','sport','travel']::text[]),
('Snowboarding',array['board','descending','involving','mountain','single','snow','sport','winter']::text[]),
('Ice Skating',array['blade','fitted','footwear','glide','ice','metal','moving']::text[]),
('Sledding',array['board','downhill','hill','low','slide','sliding','snow','vehicle']::text[]),
('Chess',array['board','check','differently','game','king','moving','piece','played','player','strategy']::text[]),
('Checkers',array['board','capture','diagonal','diagonally','game','jump','jumping','king','move','piece']::text[]),
('Dominoes',array['dot','game','marked','match','numerical','rectangular','spot','tile']::text[]),
('Backgammon',array['along','board','dice','game','involving','moving','piece','point','pointed','race','space']::text[]),
('Poker',array['based','bet','bluff','card','chip','combination','family','game','hand']::text[]),
('Blackjack',array['aim','card','dealer','game','near','player','total','twenty']::text[]),
('Solitaire',array['alone','card','game','player','puzzle','stack']::text[]),
('Bridge',array['bidding','card','game','involving','partner','partnership','taking','trick']::text[]),
('Painting',array['applying','brush','canva','color','creating','picture','pigment','surface']::text[]),
('Drawing',array['creating','image','line','mark','pencil','sketch','surface']::text[]),
('Sculpture',array['artwork','assembling','dimensional','material','shape','shaping','stone']::text[]),
('Photography',array['capturing','focu','image','light','making','practice']::text[]),
('Drum',array['beat','body','instrument','membrane','percussion','rhythm','sounded','striking']::text[]),
('Trumpet',array['brass','bright','instrument','jazz','tone','valve','wind']::text[]),
('Saxophone',array['instrument','jazz','key','keyed','reed','single','use','wind']::text[]),
('Flute',array['air','blowing','hole','instrument','note','opening','sounded','wind']::text[]),
('Singing',array['melody','musical','note','producing','sound','voice']::text[]),
('Dancing',array['body','movement','moving','music','rhythm','rhythmically','step']::text[]),
('Acting',array['audience','camera','character','performing','role','scene','script']::text[]),
('Comedy',array['amuse','entertainment','intended','joke','laugh','laughter','punchline']::text[]),
('Doctor',array['condition','diagnose','health','medical','medicine','patient','professional','treat']::text[]),
('Nurse',array['care','coordinate','health','patient','professional','provide','ward']::text[]),
('Dentist',array['checkup','condition','gum','health','oral','professional','teeth','treat']::text[]),
('Veterinarian',array['animal','clinic','diagnose','illness','pet','professional','treat']::text[]),
('Teacher',array['classroom','help','knowledge','learn','lesson','skill','student']::text[]),
('Librarian',array['assist','book','borrow','catalog','library','organiz','professional','reader','resource']::text[]),
('Professor',array['academic','educator','lecture','research','researcher','university']::text[]),
('Tutor',array['group','help','individual','instruction','lesson','practice','provide','small']::text[]),
('Chef',array['cook','kitchen','menu','professional','responsible']::text[]),
('Baker',array['baked','bread','cake','dough','flour','good','oven']::text[]),
('Barista',array['beverage','coffee','counter','foam','prepare','serve','trained']::text[]),
('Waiter',array['customer','order','restaurant','serve','service','table','take']::text[]),
('Carpenter',array['build','measure','repair','saw','skilled','wood','worker']::text[]),
('Plumber',array['drainage','install','leak','pipe','repair','system','tradesperson','water']::text[]),
('Electrician',array['circuit','electrical','install','maintain','outlet','system','tradesperson','wire']::text[]),
('Mechanic',array['engine','machinery','maintain','repair','skilled','tool','vehicle','worker']::text[]),
('Pilot',array['aircraft','cockpit','control','flight','operate','trained']::text[]),
('Flight Attendant',array['cabin','crew','member','passenger','responsible','safety','service']::text[]),
('Train Conductor',array['aboard','duty','operational','passenger','rail','railway','responsible','ticket','train','worker']::text[]),
('Bus Driver',array['bus','operate','passenger','route','steering','stop','transport']::text[]),
('Photographer',array['camera','craft','create','light','photograph','professionally','shoot']::text[]),
('Journalist',array['fact','interest','interview','new','public','report','reporting','research','story']::text[]),
('Author',array['book','chapter','original','story','work','write','writing','written']::text[]),
('Editor',array['draft','material','prepare','publication','publish','revise']::text[]),
('Happiness',array['contentment','feeling','joy','pleasure','satisfaction','smile']::text[]),
('Sadness',array['associated','emotional','loss','low','sorrow','state','tear','unhappiness']::text[]),
('Anger',array['arising','emotion','frustration','heat','outrage','perceived','strong','wrong']::text[]),
('Fear',array['alarm','danger','emotion','perceived','threat','triggered','worry']::text[]),
('Trust',array['belief','confidence','dependable','faith','honest','intention','reliability','reliance']::text[]),
('Respect',array['ability','consideration','dignity','recognition','regard','right','worth']::text[]),
('Loyalty',array['allegiance','cause','commitment','faithful','faithfulness','group','steadfast']::text[]),
('Honesty',array['integrity','quality','sincere','truth','truthful']::text[]),
('Patience',array['ability','calm','difficulty','endurance','excessive','frustration','tolerate','waiting']::text[]),
('Courage',array['brave','danger','difficulty','face','fear','risk','willingness']::text[]),
('Discipline',array['behavior','consistency','control','controlling','follow','goal','practice','reach','routine','rule']::text[]),
('Determination',array['continue','despite','effort','firm','goal','objective','obstacle','persistence','resolve','toward']::text[]),
('Surprise',array['discovery','event','reaction','sudden','unexpected']::text[]),
('Curiosity',array['desire','discover','explore','learn','question','understand','wonder']::text[]),
('Confusion',array['difficulty','mixed','state','uncertain','uncertainty','unclear','understanding']::text[]),
('Suspicion',array['definite','distrust','doubt','evidence','feeling','proof','wrong']::text[]);
insert into bluff_private.bluff_clue_dictionary(term) select distinct unnest(array['ability','aboard','above','absent','academic','accessory','accommodation','acoustic','acrobat','act','acting','active','activity','adaptable','adhesive','advancing','adventure','africa','african','after','again','against','aim','air','aircraft','airy','aisle','alarm','alive','allegiance','alone','along','altitude','alway','american','among','amplifier','amuse','ancient','angry','animal','ankle','antenna','ape','appear','appliance','applying','appointment','aquatic','area','arena','arising','arm','armor','arrangement','art','artificial','artwork','ash','asian','assembling','assist','associated','astronomy','attached','attack','attracted','audible','audience','audio','australia','australian','autumn','away','back','backstab','backyard','bad','bag','baked','bakery','balance','ball','band','bank','barista','bark','base','baseball','based','basket','bass','bat','batter','beach','beacon','beak','beam','bean','beat','beautiful','beaver','bed','beethoven','beetle','before','begin','behavior','belief','believe','bell','belonging','below','bench','bend','bending','bent','bet','betrayal','beverage','bidding','big','bill','binder','biology','bioluminescence','bird','biscuit','bitter','bittersweet','black','blade','bladed','blend','blended','blinking','blowhole','blowing','blue','bluff','blunt','board','boat','bodied','body','boil','bolt','book','boring','borrow','borrowed','bottom','bottomed','bounce','bouncing','bow','bowl','branch','brass','brave','bray','bread','breakfast','breaking','breathe','bright','broad','broadcast','broken','broth','brown','brush','budget','build','building','built','bulb','bulky','bun','bunch','bunk','buried','burner','bus','buse','bushy','business','butter','buttery','button','buy','buyer','cabin','caffeine','cake','called','calm','camera','camping','campu','canine','canopy','canva','capable','captain','capture','capturing','caravan','card','care','cargo','carried','carry','cascade','case','cast','casual','cat','catalog','catching','caterpillar','cause','caused','celebration','center','centered','central','chain','chair','chamber','change','channel','chapter','character','cheap','check','checkout','checkup','cheese','chemical','childhood','children','chilled','chip','chirp','chocolate','choice','chopin','chopstick','chord','cinnamon','circle','circuit','city','class','classic','classical','classroom','claw','clean','cleaning','clear','clever','click','cliff','climate','climb','climbing','clinic','clothe','cloud','cloudy','clue','coast','coat','cockpit','cocoa','coffee','coil','cold','colony','color','colorful','column','combination','comfortable','commitment','common','community','compartment','competition','competitive','complex','complicated','composer','computer','concentrated','concept','concert','concerto','condition','cone','confidence','confusing','connect','connected','consideration','consistency','container','containing','contentment','continue','continuou','control','controlled','controlling','convert','cook','cooked','cooking','cool','coordinate','coral','core','counter','country','court','covered','covering','craft','cream','creamy','create','creating','creature','crema','crescent','crew','crisp','crowd','crown','crumb','crunch','crust','cultural','culture','cultured','current','curtain','curved','custard','customer','cut','cutting','dairy','dam','dance','danger','dark','day','dead','dealer','debri','deception','deck','dedicated','deep','defended','defense','definite','degree','delivery','den','dense','densely','dentist','dependable','depth','descending','desert','desire','desk','despite','dessert','destination','destruction','determine','device','devoted','diagnose','diagonal','diagonally','dice','different','differently','difficult','difficulty','digital','dignity','dimensional','dinner','dipped','dipping','direction','directly','dirty','disaster','discover','discovery','dish','dishonest','disloyal','dispensed','displacement','display','displaying','distance','distant','distinctive','distribution','distrust','dive','diving','dock','doctor','document','domestic','domesticated','dorothy','dot','double','doubt','dough','downhill','draft','drainage','dramatic','drawing','dribble','drift','drink','drop','dry','duck','dull','dumpling','dune','duty','ear','eared','earth','earthy','east','easy','eat','eating','ecosystem','edge','edible','education','educator','effort','egg','eject','elapsed','electric','electrical','electromagnetic','electronic','elevation','emotion','emotional','enclosed','enclosing','end','endurance','energy','engine','enlarged','entertainment','entirely','envelope','equine','equipment','equipped','erosion','erupt','eruption','escalator','espresso','establishment','eurasia','evening','event','everyday','evidence','examine','exceptionally','excessive','exciting','exercise','exhibit','exhibition','exit','expensive','experience','explore','explorer','extend','extended','extending','extremely','eye','eyesight','fabric','face','facility','fact','failure','faith','faithful','faithfulness','fall','falling','familiar','family','famou','far','fast','fasten','fault','favorite','fear','feather','feature','featuring','feeling','feet','festival','few','fiddle','field','filled','filling','film','finding','finely','finger','fire','firm','first','fish','fitted','fixed','flaky','flash','flat','flatbread','flavor','flavored','flesh','flexible','flight','flipper','float','floating','flock','floor','flour','flow','flower','flowing','fluid','fly','flying','foam','focu','fog','fold','folded','follow','food','footboard','footwear','forcing','forest','form','formal','formed','forth','fortified','found','france','free','french','frequency','fresh','fret','fried','friend','frog','front','frozen','fruit','frustration','fry','frying','funnel','funny','furniture','furry','future','fuzz','fuzzy','gallop','game','garden','gas','gate','gelatin','gelatinou','geographical','geography','glacier','glass','glide','glow','glowing','goal','goe','gold','good','grand','grass','grassland','gray','great','green','grey','grid','grill','grip','gripping','grocery','ground','group','growing','guard','guess','guide','gum','gymnastic','habitat','haired','hall','hammer','hand','handle','handlebar','handled','hanging','happy','hard','hardy','harmony','haul','having','head','health','heat','heated','heavy','height','helmet','help','herbivore','herd','hidden','high','higher','hill','hind','hinged','history','hit','hitting','hobby','hold','holder','holding','hole','holiday','home','homesick','honest','hood','hoofed','hoop','hoot','horizontal','horn','hot','hour','house','household','hover','howl','huge','human','humid','hump','hundred','hunt','hurt','ice','iconic','idea','illness','image','important','individual','indoor','information','ingredient','inhabited','ink','inland','inpatient','insect','inside','install','institution','instruction','instrument','integrity','intelligence','intelligent','intended','intention','interest','interesting','intersecting','interval','interview','inventory','invisible','involve','involving','island','isolated','italian','italy','item','ivory','japanese','jaw','jazz','jet','job','joined','joke','journey','joy','juice','juicy','jump','jumping','jungle','kansa','keen','keep','keeper','kelp','kettle','key','keyboard','keyboardist','keyed','kick','kicking','king','kitchen','knight','knowledge','labyrinth','lace','ladyfinger','lagoon','lake','land','landmass','lane','large','larger','larva','last','lasting','laugh','laughter','lava','layer','layered','laying','lazy','leaf','leak','leap','learn','leave','lecture','left','leftover','leg','legged','legless','leisure','lemon','len','lesson','letter','library','lie','lift','lifted','light','lightning','lightweight','like','line','liquid','little','live','living','load','loaf','location','lodge','lodging','long','longer','longing','loose','loss','lost','loud','low','lower','loyalty','luggage','luminou','lump','lunch','luxury','machine','machinery','magnet','magnetic','magnify','mainly','maintain','making','male','mall','mammal','mane','manual','marine','mark','marked','marshmallow','mascarpone','mash','mass','massive','mast','match','material','matte','maybe','meal','measure','measuring','medical','medicine','medieval','medium','melodic','melody','melt','melted','member','membrane','memory','mental','menu','metal','metallic','mexican','middle','military','milk','mist','mixed','mixture','modern','mollusk','money','monk','monkey','moon','moor','morning','mostly','motion','motor','motorist','motorized','mountain','mounted','move','movement','movie','moving','mozart','mud','music','musical','musician','muzzle','mystery','nail','naked','nap','narrow','narrower','natural','naturally','naval','navigate','navigation','near','neck','nectar','needle','net','netting','network','never','new','nice','night','nobility','noisy','noodle','normal','normally','north','nose','note','novel','number','numerical','nun','nurse','nut','object','objective','observation','observatory','observe','obstacle','ocean','off','offer','offering','office','old','onto','open','opening','operate','operational','opposite','optic','optical','oral','orange','orchard','orchestra','order','ordinary','organism','organiz','organized','orientation','original','ornate','outdoor','outlet','outpatient','output','outrage','outside','oven','overflowing','overhead','overnight','pack','padded','paddle','paddled','paid','painting','pair','pallet','pan','pancake','paper','parcel','pari','parking','partner','partnership','party','pass','passageway','passenger','past','pasta','pastry','path','patient','pattern','patterned','patty','peaceful','peak','pebble','pedal','peel','pellet','pencil','perceived','perch','percussion','performance','performing','perhap','period','periodically','periscope','persistence','personal','pet','phenomenon','photo','photograph','physic','physical','piano','pick','picture','piece','pierce','pigment','pillow','pilot','pink','pipe','pit','pitch','pivoting','pixel','place','placed','planet','plant','plastic','plate','platform','play','played','player','playful','pleasure','pluck','plucking','pod','point','pointed','pole','pond','pool','poor','popular','portable','position','potato','potatoe','pouch','power','powered','powerful','practical','practice','prayer','precipitation','prepare','prepared','prescription','presentation','preserve','press','pressure','prey','price','pride','primarily','private','problem','produce','produced','producing','professional','professionally','program','projected','projectile','projection','prominent','prong','proof','propelled','protection','provide','providing','public','publication','publish','puck','punchline','purple','purse','puzzle','quality','question','quick','quiet','rabbit','race','racket','radiant','radiating','rail','railway','rain','raised','rare','rarely','reach','reaction','read','reader','rebound','receive','receiving','reception','recital','recognition','record','recording','recreation','rectangular','red','reddish','reed','refreshing','regard','region','regular','reheat','related','relatively','relax','relaxation','reliability','reliance','remain','remember','reminisce','remote','repair','report','reporting','reptile','requiring','rescue','research','researcher','reserved','residence','resist','resolve','resource','responsible','rest','restaurant','revise','rhythm','rhythmically','rice','rich','ridden','ride','riding','riff','right','rigid','rink','rise','rising','risk','river','road','roar','roast','rock','rocky','rodent','role','roll','rolled','room','root','rope','rosin','rotating','rotation','rotor','rough','round','rounded','route','routine','royal','royalty','rule','run','runner','runway','russet','sad','saddle','sadness','safely','safety','sail','sailor','salsa','salty','sand','sandwich','satellite','satisfaction','sauce','saute','savanna','savory','saw','scale','scaly','scary','scattered','scavenger','scene','schedule','school','science','scientific','scoop','score','screen','screw','script','sea','seafood','season','seasoned','seat','seating','seawater','seaweed','second','secret','section','see','seed','seen','self','sell','selling','send','sentimental','seriou','serve','served','service','serving','sery','set','severe','shade','shadow','shaking','shallow','shape','shaped','shaping','share','shared','sharp','sheet','shelf','shell','shellfish','shelter','sheltered','shelve','shiny','ship','shoot','shop','shopping','shore','short','shot','shoulder','show','shutter','shuttle','shuttlecock','side','signal','silent','silver','silverback','similar','simple','sincere','single','size','sized','sizzle','sketch','skill','skilled','skin','skinned','sky','sleep','sleeping','slender','slice','slide','sliding','slither','slope','slot','slow','slowly','small','smaller','smell','smile','smooth','snip','snout','snow','snowstorm','soaked','soar','social','soft','soil','solid','solo','solve','song','sorrow','sound','sounded','soup','sour','south','space','sparse','speaker','special','specy','speed','spend','spicy','spike','spin','spine','spinning','spiral','splash','split','sport','spot','spotted','spout','spray','spring','sprint','square','squeeze','stable','stack','stage','staged','stain','stalk','stall','staple','star','starchy','start','state','station','stationary','steadfast','stealth','steam','steamed','steep','steeping','steering','stem','step','stick','sticky','still','sting','stir','stone','stop','storage','store','storm','story','stove','straight','strand','strange','strap','strategy','stream','streamed','strike','striking','string','stringed','stripe','striped','stroke','strong','stronghold','strongly','structure','strum','strumming','stubborn','student','stuff','stuffed','style','substantial','suction','sudden','sugar','suited','summer','sun','sunlight','supervise','supervision','support','supported','surface','surge','surrounded','surrounding','survive','suspect','suspended','swamp','sweat','sweet','sweetened','sweetener','swift','swim','swimming','swing','swirl','synthesizer','syrup','system','table','tail','take','taking','tall','talon','tangy','tank','tape','tart','taste','teacher','teaching','team','tear','technology','teeth','television','tell','temperature','tentacle','texture','their','thick','thin','thought','thousand','threat','throttle','throw','throwing','thunder','ticket','tide','tighten','tile','time','timekeeping','timepiece','timer','timing','tiny','together','tolerate','tone','too','tool','top','topped','topping','tortilla','total','tow','toward','tower','track','trade','tradesperson','traditionally','trailing','train','trained','transmitted','transparent','transport','travel','traveler','traveling','tray','treat','treatment','tree','treeless','tremor','trick','triggered','troop','tropical','true','trunk','trust','truth','truthful','tube','tuber','turn','tusk','twenty','twirl','twist','twister','typical','typing','ugly','uncertain','uncertainty','unclear','uncomfortable','underground','undergrowth','underhand','understand','understanding','underwater','unexpected','unhappiness','university','unknown','unlikely','until','unusual','unusually','upright','use','useful','useless','utensil','vacation','valley','valve','varied','vegetable','vegetation','vehicle','vendor','venom','venue','vertical','vessel','video','viewing','vine','violently','visibility','visible','visitor','visual','voice','volume','vortex','vote','wading','waiter','waiting','wall','ward','warm','warmth','warn','warning','watch','water','watercraft','waterproof','wave','weak','wearer','weather','webbed','weird','well','west','wet','wheel','wheeled','whipped','whisker','white','wicket','wide','wild','wildflower','wildlife','willingness','wind','winding','wing','winter','wire','wish','wonder','wood','wooden','work','worker','worn','worry','worth','wrapper','wrist','write','writing','written','wrong','yellow','yes','yogurt','you','young','zipper']::text[]);
create function bluff_private.bluff_clue_tokens(value text) returns text[] language sql immutable set search_path=pg_catalog as $$
 select coalesce(array_agg(distinct case when length(t)>4 and right(t,3)='ies' then left(t,-3)||'y' when length(t)>4 and t ~ '(ches|shes|sses|xes|zes)$' then left(t,-2) when length(t)>3 and right(t,1)='s' and right(t,2)<>'ss' then left(t,-1) else t end),'{}'::text[])
 from regexp_split_to_table(lower(regexp_replace(normalize(coalesce(value,''),NFKD),'[̀-ͯ]','','g')),'[^a-z]+') t
 where length(t)>=2 and t <> all(array['a','an','the','and','or','of','to','in','on','at','is','are','was','were','be','been','being','has','have','had','with','from','by','for','as','it','its','this','that','these','those','which','who','whose','can','could','would','should','may','might','must','will','do','does','did','not','no','but','than','then','so','very','more','most','less','least','such','other','another','some','any','each','every','often','usually','used','using','use','made','make','makes','known','designed','adapted','able','typically','especially','commonly','generally','around','over','under','into','out','up','down','through','across','between','during','without','within','about','where','when','what','why','how','something','someone','things','thing','sometimes','people','person','type','kind','form','part','one','two','three','four','five','six','seven','eight','nine','ten','many','much','several','both','only','also']::text[])
$$;
-- Match all dictionary terms, never query the current secret for censorship.
-- Character-by-character patterns accept separators and common leetspeak.
create function bluff_private.bluff_protected_pattern(value text) returns text language sql immutable set search_path=pg_catalog as $$
 select string_agg(case ch when 'a' then '[a4@]' when 'b' then '[b8]' when 'e' then '[e3]' when 'g' then '[g9]' when 'i' then '[i1!]' when 'l' then '[l1]' when 'o' then '[o0]' when 's' then '[s5$]' when 't' then '[t7]' when 'z' then '[z2]' else ch end,'[^[:alnum:]]*' order by ord)
 from regexp_split_to_table(regexp_replace(lower(regexp_replace(normalize(value,NFKD),'[̀-ͯ]','','g')),'[^a-z0-9]','','g'),'') with ordinality s(ch,ord)
$$;
create function bluff_private.bluff_censor(value text) returns text language plpgsql stable set search_path=pg_catalog,bluff_private as $$
declare result text:=normalize(coalesce(value,''),NFKC); pattern text;
begin
 select string_agg(bluff_protected_pattern(w),'|' order by length(w) desc,w) into pattern
 from (select word as w from bluff_words union select unnest(variants) from bluff_words union select unnest(array['Pianist','Pianoforte'])) p;
 if pattern is null then return result;end if;
 return regexp_replace(result,'(?<![[:alnum:]])(?:'||pattern||')(?:s|es)?(?![[:alnum:]])','████','gi');
end $$;
create function bluff_private.bluff_clue_error(assigned text,role_name text,chaos_name text,objective_name text,clue text,previous text default null) returns text
language plpgsql stable set search_path=pg_catalog,bluff_private as $$
declare tokens text[]; known text[]; cleaned text:=trim(coalesce(clue,'')); 
begin
 if char_length(cleaned) not between 1 and 80 then return 'Enter a word or short phrase (1–80 characters).';end if;
 if cleaned !~ '^[[:alpha:][:space:]''-]+$' then return 'Use words, not numbers, symbols or coded text.';end if;
 if bluff_censor(cleaned)<>normalize(cleaned,NFKC) then return 'That clue contains a protected game word. Choose another.';end if;
 tokens:=bluff_clue_tokens(cleaned);
 if cardinality(tokens)=0 or cardinality(tokens)>8 or exists(select 1 from unnest(tokens) t where not exists(select 1 from bluff_clue_dictionary d where d.term=t)) then return 'Use a recognizable word or short phrase.';end if;
 if previous is not null and tokens=bluff_clue_tokens(previous) then return 'Use a different clue from your first submission.';end if;
 -- The imposter branch never reads their match word or any other assigned word.
 if role_name='imposter' or chaos_name='everyone_lies' or objective_name='Give a misleading clue that points away from the word' then return null;end if;
 select terms into known from bluff_clue_lexicon where word=assigned;
 if known is null or not(tokens && known) then return 'Try a clue more closely related to your assigned word.';end if;
 return null;
end $$;
revoke all on function bluff_private.bluff_clue_tokens(text),bluff_private.bluff_protected_pattern(text),bluff_private.bluff_censor(text),bluff_private.bluff_clue_error(text,text,text,text,text,text) from public,anon,authenticated;
-- Validate inside the existing authorized, room-locked clue insert path.
create or replace function bluff_private.bluff_room_action(action text, room_code text, seat_token text, payload jsonb default '{}'::jsonb) returns jsonb language plpgsql security definer set search_path=pg_catalog,bluff_private as $$
declare rm bluff_rooms%rowtype; pl bluff_players%rowtype; gm bluff_games%rowtype; gp bluff_game_players%rowtype; w bluff_words%rowtype; tok bytea; nick text; av text; spec boolean; uid uuid:=auth.uid(); r uuid; p uuid; target uuid; clue_id uuid; rnd integer; n integer; imp_count integer; i integer:=0; item record; assigned text; role_name text; chaos_name text; objective_name text; code_new text; game_id_new uuid; setting jsonb;
begin
 if seat_token is null or seat_token !~ '^[0-9a-f]{64}$' then raise exception 'Invalid seat credential'; end if;
 tok:=sha256(convert_to(seat_token,'UTF8'));
 if action='create' then
 nick:=left(trim(coalesce(payload->>'name','')),20); av:=coalesce(payload->>'emoji','🎭'); spec:=coalesce(payload->'spectator'='true'::jsonb,false);
 if nick='' or char_length(av)>12 then raise exception 'Invalid nickname or avatar'; end if;
 loop
 code_new:=upper(substr(encode(extensions.gen_random_bytes(5),'hex'),1,8));
 insert into bluff_rooms(code,settings) values(code_new,bluff_settings(payload->'settings')) on conflict(code) do nothing returning id into r;
 exit when r is not null;
 end loop;
 insert into bluff_players(room_id,token_hash,nickname,avatar,spectator,user_id) values(r,tok,nick,av,spec,uid) returning id into p;
 update bluff_rooms set host_id=p where id=r;
 return bluff_snapshot(r,p);
 end if;
 select * into rm from bluff_rooms where code=upper(trim(room_code)) for update;
 if not found then raise exception 'Room not found'; end if;
 r:=rm.id;
 select * into pl from bluff_players where room_id=r and token_hash=tok and not departed;
 if action='join' and pl.id is null then
 if rm.game_id is not null then raise exception 'Match already started; join when the host returns to the lobby'; end if;
 if (select count(*) from bluff_players where room_id=r and not departed)>=10 then raise exception 'Room full'; end if;
 nick:=left(trim(coalesce(payload->>'name','')),20); av:=coalesce(payload->>'emoji','🎭'); spec:=coalesce(payload->'spectator'='true'::jsonb,false);
 if nick='' or char_length(av)>12 then raise exception 'Invalid nickname or avatar'; end if;
 insert into bluff_players(room_id,token_hash,nickname,avatar,spectator,user_id) values(r,tok,nick,av,spec,uid) returning * into pl;
 end if;
 if pl.id is null or (pl.user_id is not null and pl.user_id is distinct from uid) then raise exception 'Seat not authorized'; end if;
 p:=pl.id;
 if rm.game_id is not null then
 perform bluff_tick(rm.game_id);
 select * into gm from bluff_games where id=rm.game_id;
 select * into gp from bluff_game_players where game_id=gm.id and player_id=p;
 end if;
 if action in ('state','join') then return bluff_snapshot(r,p); end if;
 if action='leave' then
 update bluff_players set departed=true where id=p;
 if rm.host_id=p then update bluff_rooms set host_id=(select id from bluff_players where room_id=r and not departed order by joined_at limit 1) where id=r; end if;
 return jsonb_build_object('left',true);
 end if;
 if action in ('settings','start','lobby') and rm.host_id is distinct from p then raise exception 'Host only'; end if;
 if action='settings' then
 if rm.game_id is not null then raise exception 'Settings locked during a match'; end if;
 update bluff_rooms set settings=bluff_settings(payload) where id=r;
 elsif action='lobby' then
 if gm.phase is distinct from 'reveal' then raise exception 'Finish the round first'; end if;
 update bluff_rooms set game_id=null where id=r;
 elsif action='start' then
 if rm.game_id is not null and gm.phase<>'reveal' then raise exception 'Match already running'; end if;
 select count(*) into n from bluff_players where room_id=r and not departed and not spectator;
 if n<4 or n>10 then raise exception 'Need 4–10 active players'; end if;
 setting:=rm.settings;
 select * into w from bluff_words order by random() limit 1;
 imp_count:=case when setting->'roles'='true'::jsonb and n>=7 and random()>.5 then 2 else 1 end;
 if setting->'chaos'='true'::jsonb and random()>.4 then chaos_name:=(array['swap_clues','reveal_first_letter','everyone_lies','double_votes','mute_player','blind_round'])[1+floor(random()*6)::int]; end if;
 insert into bluff_games(room_id,word,settings,phase,deadline,chaos) values(r,w.word,setting,'role',clock_timestamp()+interval '10 seconds',chaos_name) returning id into game_id_new;
 for item in select id from bluff_players where room_id=r and not departed and not spectator order by random() loop
 i:=i+1;role_name:='crewmate';assigned:=w.word;objective_name:=null;
 if i<=imp_count then role_name:='imposter';assigned:=null;
 elsif i=imp_count+1 and setting->'roles'='true'::jsonb and setting->'variants'='true'::jsonb and random()>.6 then role_name:='confused';assigned:=w.variants[1+floor(random()*array_length(w.variants,1))::int];
 elsif i=imp_count+2 and setting->'roles'='true'::jsonb and random()>.7 then role_name:='detective'; end if;
 if setting->'objectives'='true'::jsonb and random()>.5 then objective_name:=(array['Act suspicious without getting voted out','Convince others to vote out the host','Give a misleading clue','Say as little as possible','Be the first person to accuse someone'])[1+floor(random()*5)::int]; end if;
 insert into bluff_game_players(game_id,player_id,role,assigned_word,objective) values(game_id_new,item.id,role_name,assigned,objective_name);
 end loop;
 if chaos_name='mute_player' then update bluff_game_players set muted=true where game_id=game_id_new and player_id=(select player_id from bluff_game_players where game_id=game_id_new order by random() limit 1); end if;
 update bluff_rooms set game_id=game_id_new where id=r;
 else
 if gp.player_id is null then raise exception 'Active player required'; end if;
 -- Bind every mutation to the exact round and phase seen by the client; stale retries cannot hit the next round.
 if payload->>'gameId' is distinct from gm.id::text or payload->>'phase' is distinct from gm.phase then raise exception 'Phase changed; refresh'; end if;
 if action='clue' then
 if gm.phase not in ('clue1','clue2') or gp.muted then raise exception 'Clue unavailable'; end if;
 nick:=trim(coalesce(payload->>'text',''));if char_length(nick) not between 1 and 80 then raise exception 'Clue must be 1–80 characters';end if;
 rnd:=case when gm.phase='clue1' then 1 else 2 end;
 if not exists(select 1 from bluff_clues where game_id=gm.id and player_id=p and round=rnd) then
 select bluff_clue_error(gp.assigned_word,gp.role,gm.chaos,gp.objective,nick,(select clue from bluff_clues where game_id=gm.id and player_id=p and round=1 and rnd=2)) into objective_name;
 if objective_name is not null then raise exception '%',objective_name;end if;
 end if;
 insert into bluff_clues(game_id,player_id,round,clue) values(gm.id,p,rnd,nick) on conflict(game_id,player_id,round) do nothing;
 elsif action='vote' then
 if gm.phase<>'vote' then raise exception 'Voting closed'; end if;
 target:=(payload->>'target')::uuid;
 if target is null or target=p or not exists(select 1 from bluff_game_players where game_id=gm.id and player_id=target) then raise exception 'Invalid target'; end if;
 insert into bluff_votes(game_id,player_id,target_id) values(gm.id,p,target) on conflict do nothing;
 elsif action='peek' then
 if gp.role<>'imposter' or gm.phase not in ('review','review2') or gm.deadline-clock_timestamp()>interval '12 seconds' or gm.deadline<=clock_timestamp() then raise exception 'Reveal unavailable'; end if;
 clue_id:=(payload->>'clue')::uuid; rnd:=case when gm.phase='review' then 1 else 2 end;
 if not exists(select 1 from bluff_clues c where c.id=clue_id and c.game_id=gm.id and c.round=rnd and c.player_id<>p) then raise exception 'Invalid clue'; end if;
 insert into bluff_peeks(game_id,player_id,clue_id,ready_at) values(gm.id,p,clue_id,clock_timestamp()+interval '4 seconds') on conflict do nothing;
 elsif action='guess' then
 if gm.phase<>'guess' or gp.role<>'imposter' then raise exception 'Guess unavailable'; end if;
 nick:=trim(coalesce(payload->>'text',''));if char_length(nick)>80 then raise exception 'Guess too long';end if;
 insert into bluff_guesses(game_id,player_id,guess) values(gm.id,p,nick) on conflict do nothing;
 else raise exception 'Unknown room action';
 end if;
 perform bluff_tick(gm.id);
 end if;
 update bluff_rooms set updated_at=clock_timestamp() where id=r;
 return bluff_snapshot(r,p);
end $$;

-- Apply only to Bluff rows, preserving the shared table and other game adapters.
create function bluff_private.bluff_censor_chat_row() returns trigger language plpgsql security definer set search_path=pg_catalog,bluff_private as $$
begin
 if new.game_key='bluff' then new.body:=bluff_censor(new.body);end if;
 return new;
end $$;
revoke all on function bluff_private.bluff_censor_chat_row() from public,anon,authenticated;
create trigger bluff_censor_chat_row before insert or update of body on playvolt_private.playvolt_messages for each row execute function bluff_private.bluff_censor_chat_row();
-- Sanitize any existing Bluff messages without retaining their raw text.
update playvolt_private.playvolt_messages set body=body where game_key='bluff';
notify pgrst,'reload schema';
