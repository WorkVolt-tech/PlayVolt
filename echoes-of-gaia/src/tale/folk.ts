// What the people of the island say. Only words live here: who they are and where they stand is in sim/folk.ts.
// Same order as FOLK. moves: a remark on the defensive move a hero uses, in the order of MOVES. The first is for those who roll.
export interface Topic { ask: string; says: string[]; /** Needs this many regions healed or chapters finished. */ from?: number }
export interface Lines { first: string[]; hello: string[]; night: string; moves?: string[]; topics: Topic[]; bye: string; /** Opens their stall, forge or stable. */ door?: string }
export const LINES: readonly Lines[] = [
  { // Oda Fennick
    first: ["You're standing in my light.", "Oda Fennick. I make things that hold, and I mend things that didn't. If it is broken, put it on the anvil. If you are broken, sit by the fire like everybody else."],
    hello: ["Back again. Show me what you bent this time.", "Mind the sparks. They don't mind you.", "Good iron today. Doesn't happen often, so be quick."], night: "Forge is cooling. So am I. Say it short.",
    moves: ["An adventurer, hm? Bit of everything. Then your gear needs to be good at a bit of everything too. Awkward work. I like awkward.", "You turn blows back with the heat still in them. Do not lean on anything. You never notice when you are smouldering.", "You spend half of every fight in the air. Light feet, light armour. I know your kind, I like your kind.", "You hum when you step back out of a fight. Stop it. No. Never mind. Don't stop.", "You slide under things. I heard you come in. Nobody else would have. Remember that before you touch the till.", "You stand still and let them break on you. Finally, someone who understands that armour is meant to be heavy."],
    topics: [
      { ask: 'What happened to the island?', says: ["It got quiet. One night everything had a sort of hum to it, the ground, the trees, the kettle. In the morning it didn't.", "Animals went strange first. Then people went careful. That's all I know, and I work with my hands, so don't look at me like that."] },
      { ask: 'Do you miss the song?', says: ["I miss a great many things. I have a list. It's short and it's none of your business.", "Funny thing, though. Hammer still finds the old beat on its own. You'd think an arm would forget."] },
      { ask: 'Any advice on gear?', says: ["Wear what suits you, then what suits the fight. Rarity is only a promise. The numbers are the truth.", "And salvage what you don't wear. A sword in a bag is just luggage."] }],
    bye: "Off you go. Come back with fewer dents.", door: 'Use the forge' },
  { // Brannoc Tull
    first: ["Easy, easy! Oh, it's a person. Sorry. I talk to everyone like that now.", "Brannoc Tull. I look after what eats hay, and what eats people who don't. That small storm with the wooden sword is Juno. She's mine. Mostly."],
    hello: ["There you are! The straw's fresh and nobody has bitten me since breakfast.", "Quiet voice, slow hands. That's the whole trade. The rest is shovelling.", "You smell of road. They love that. Come in, come in."], night: "Shh. They've only just settled. What do you need?",
    moves: ["An adventurer! Good, good. Animals trust folk who can't be put in a box. They can't either.", "You're the one who knocks blows back with sparks on them, is it? Lovely. Could you be lovely a little further from the hay?", "You glide! You'll do well. You already move like something that expects to be hunted.", "They come to you, do they, when you hum? They used to come to the song. Perhaps you have a bit of it left on you.", "You're quick and low, I'll give you that. The goats can see you, you know. Goats always can.", "That ice of yours! You're cold as a trough in January and they'll adore you all summer."],
    topics: [
      { ask: 'How do I tame a creature?', says: ["The wild ones have a madness on them, like a fever. Once in a long while you'll fight one and the fever breaks. It kneels. There's a glow in its chest like a coal that remembers it was a fire.", "That's a kindred. Kneel down too, offer a charm, and take your time. You can keep six, one at your side and five here with me. Look after it. If it falls, get to it quickly."] },
      { ask: 'What can I ride?', says: ["Horses graze right here in Hearthmeadow. There's boars over in the amber, hares the size of a cart up in the snow, and toads in the fen that swim better than they walk. None of them like surprises.", "Come at them slowly with a charm. Then get a saddle from the forge. Oda pretends she hates making them."] },
      { ask: 'Why did the animals change?', says: ["You ever wake because a clock stopped? That's them. All their lives there was a sound under everything, and it told them where they were.", "Now it doesn't. So they're frightened, and frightened things have teeth. I can't hate them for it."] }],
    bye: "Slow hands, remember. Slow hands!", door: 'Visit the stable' },
  { // Sister Quill
    first: ["Please don't step on the page. Thank you. That one is a Tuesday.", "I am Sister Quill. I collect what is left of the song. A creak here, two notes in a well there. I write them down before they fade. Everybody needs an occupation."],
    hello: ["Ah. I had a feeling about you. I have written it down, so it counts.", "Listen. No? Nothing? It was only the wind, then. It often is.", "You are back. The silence is a little less thorough when you are near."], night: "The stones are clearest after dark. Sit, if you can sit quietly.",
    moves: ["A traveller. There is an old word for people who walk between things. It is also the word for bridge.", "You answer a blow with fire. She was very fond of fire, you know. It is the only one of us that never sings the same line twice.", "You wait for the wind before you leap. You listen with your whole back. I have tried to learn it. I only got a cold.", "You fight in time to something. You must hear it worst of all of us. The gap, I mean. The shape where it was.", "You move the way shadows do. Shadows kept some of the old song, I think. They never give anything back unless you ask nicely.", "You carry ice with you. Ice keeps things exactly as they were. I envy it, some evenings."],
    topics: [
      { ask: 'Who was Gaia?', says: ["Is, I hope. She is the island, or the part of it that could speak. The waystones carried her song from shore to shore. It told the rivers where to go and the bees when to get up.", "And then, one night, nothing. In the middle of a verse."] },
      { ask: 'What are the echoes?', says: ["When you shout in a valley, the valley says it back after you have stopped. She sang for a very long time. There are a great many valleys.", "Most people hear nothing. You turned your head just now, when the stone hummed. I did see that."] },
      { ask: 'Who silenced her?', says: ["That is a very sharp question for such a mild afternoon.", "I collect echoes. I don't collect answers. The two are kept on different shelves."] }],
    bye: "Go gently. And if anything sings to you, do write it down." },
  { // Hettie Crumb
    first: ["Oh, look at you, you're all elbows! Sit. Eat. Then we'll do business.", "Hettie Crumb. Bread before noon, everything else after. I take scraps, I take amber, I don't take nonsense."],
    hello: ["Fresh in today, love! Well, some of it. The bread is.", "There's my favourite customer. I say that to everyone, but I look at you when I say it.", "Boots off the display, please. Now then."], night: "Kettle's on and the shutters are half down. Be quick, love.",
    topics: [
      { ask: 'What do you sell?', says: ["Cloaks, boots, the simple sort of charm. Different every day, because the carts come when they come. If it's gone, it's gone till tomorrow."] },
      { ask: 'How is the village?', says: ["Oh, we manage. Oda hammers, Brannoc worries, Sister Quill sits with her ear on a rock. I make sure they all have something in their stomachs.", "People used to sing while they kneaded. You'd be surprised what it does to the dough when they stop."] },
      { ask: 'Heard any gossip?', says: ["I never gossip. But the Captain at Gullrest has bought rope for a ship three times this year, and she hasn't got a ship.", "And the ferryman in the fen hasn't paid for a loaf since the flood. Very polite about it, though."] }],
    bye: "Mind how you go. And eat something!", door: 'See the stall' },
  { // Juno Tull
    first: ["HALT! Who goes there? Oh. You have a real one.", "I'm Juno, I'm nine and a half, and I'm the captain of the guard. There's only me in it. You can join, but you have to be under me."],
    hello: ["I beat four monsters today. They were fence posts. They were MONSTER fence posts.", "Race you to the fire! You were too slow. I won already.", "Papa says I can't have a wolf. Papa says it EVERY day."], night: "I'm not up late. You're up late. I'm on watch.",
    topics: [
      { ask: 'Any danger to report?', says: ["Yes. The north road has frost bunnies. They look nice. THEY ARE NOT NICE.", "Also Hettie burned a pie and gave it to me, so really that was a good danger."] },
      { ask: 'Can you hear the song?', says: ["I was little when it stopped. I was eight.", "I remember it was like when someone's in the next room and they're nice. And then they went out and didn't say."] },
      { ask: 'Teach me a sword move.', says: ["All right. Hold it like THIS. Then you shout. Shouting is half of it.", "The other half is running away, but Papa says to call it stepping back."] }],
    bye: "Dismissed! That means you can go." },
  { // Tobiah Reed
    first: ["Hm? Oh, a visitor. Watch the plank, it's older than both of us together.", "Tobiah Reed. Third miller at this ford, and the last, unless the river changes its mind."],
    hello: ["Still here, me and the wheel. One of us creaks.", "Pull up a sack. Not that sack. That one's got mice, they were here first.", "Nice day for grinding. Nothing to grind, but a very nice day for it."], night: "Can't sleep without the wheel turning. Never could. Sit a while.",
    topics: [
      { ask: 'Why did the mill stop?', says: ["The river used to come down with a bit of a skip in it. In time with her, you see. The wheel was cut to that beat, my grandfather did it with a string and a pocketknife.", "Now the water just comes any old how. Wheel turns twice and sulks."] },
      { ask: 'Do you live here alone?', says: ["Alone? There's the mice. There's a heron that disapproves of me. In spring there's frogs, and you can't get a word in."] },
      { ask: 'What is east of here?', says: ["Amber country. Trees the colour of a good crust. The people at Amberfall keep an enormous fire, and they get touchy if you ask what they put in it.", "So naturally I asked. They've stopped buying my flour."] }],
    bye: "Mind the plank." },
  { // Ismere Vay
    first: ["Come to the warmth, traveller. The nights here have teeth.", "I am Ismere Vay. I keep this fire, and it keeps us. That is the bargain. Every bargain has a price, and we pay ours gladly."],
    hello: ["The fire knew you were coming. It leaned.", "Welcome back to Amberfall. You are thinner than last time. Everyone is.", "Sit with us. You need not say anything. Most of us have run out of things to say."], night: "This is when it is hungriest. Stay close to the light.",
    moves: ["Traveller. You have not chosen one road. I envy you. I chose mine, and then I burned the map.", "You meet a blow with fire. Then you know. You must know. It is never the wood it wants.", "You fly, almost. You will find few birds here. They left the week the fire turned blue.", "You keep time when you fight. If you sing here, sing something you can spare.", "You slip under things like a shadow. Every shadow in this camp belongs to somebody. Please do not take one by mistake.", "Ice, at my fire. How brave of you. Or how tired."],
    topics: [
      { ask: 'What does the fire burn?', says: ["Amber, mostly. The trees weep it. Resin that has been a hundred years in the light.", "And what is amber, but something small, held very still, so it need not be lost? You see. Everything is like that, if you burn it slowly enough."] },
      { ask: 'Your people seem forgetful.', says: ["They are warm. In the first winter after the silence they were not. I buried eleven of them with these hands.", "Ask me again whether it is worth a few old Tuesdays."] },
      { ask: 'What is north of here?', says: ["Cinderbark. It was a town. It is a lesson now. Go in daylight, and do not follow anything that glows."] }],
    bye: "Keep warm. By whatever means." },
  { // Cask Orrin
    first: ["Ho! A buyer! Or a thief. Either way, company!", "Cask Orrin. Amber by the bead, by the fist, by the barrel. I'd tell you my whole life story, but I seem to have mislaid the middle."],
    hello: ["Have we met? We have? Excellent, then you know I'm honest!", "Look at this one. There's a gnat in it. A hundred years old and still looks annoyed.", "Everything has a price! I did have a list."], night: "Late trade is honest trade. Nobody can see the scratches.",
    topics: [
      { ask: 'What do you sell?', says: ["Blades and barrels, good solid makes, and starmetal when the sky's been generous. I swap materials too. My rates are terrible! For you, I mean. I'm quite fond of them."] },
      { ask: 'What did you mislay?', says: ["Hm? Oh! My wife's name. It'll turn up. I had it by the fire one evening, telling a story, and afterwards it wasn't in my pocket any more.", "She laughs like a gate. I do know that. I wrote that one down."] }],
    bye: "Come again! Remind me if I don't know you!", door: 'See the stall' },
  { // Yrsa Holt
    first: ["You're blue. Stand behind the stall, the wind goes round it.", "Yrsa Holt, warden here. Shrine, stall, rescue party. There used to be five of us. The other four had sense."],
    hello: ["Still have all your toes? Count them. I'll wait.", "Snow's hard today. Good for walking, bad for falling.", "Saw your tracks an hour ago. You walk on the outside of your feet. Stop that."], night: "Shouldn't be out in this. But then neither should I.",
    topics: [
      { ask: 'What do you sell?', says: ["Warm things. Cloaks, hoods, a decent charm. No souvenirs. Somebody asked me for a souvenir once."] },
      { ask: 'Tell me about the stones.', says: ["The Hushed Stones? North and west. Old as anything. People went up there to listen, back then.", "There's writing on them. My grandmother told me never to have it read to me. She didn't say it was cursed. She said it was sad."] },
      { ask: 'Why do you stay?', says: ["Somebody has to keep the lantern lit. If it goes out then people get lost, and then I have to go and fetch them. It's really just laziness, planned well."] }],
    bye: "Outside of the feet! I'm watching!", door: 'See the stall' },
  { // Old Pellam
    first: ["Good evening. Or good morning. I do beg your pardon, I have rather lost the knack of telling.", "Pellam, ferryman. I should mention that I have been dead for some time. I do hope that isn't awkward."],
    hello: ["Ah, you again. How kind. So few people call twice on the deceased.", "Forgive me if I do not shake your hand. It goes straight through, and then we are both embarrassed.", "The water is lovely today. It always is. That was rather the trouble with it."], night: "The lights are out on the water. They are not dangerous. They are only looking for someone.",
    moves: ["A traveller. My passengers were always asking the way. I only ever knew the one, there and back.", "You strike sparks when you parry. How delightfully warm. I can nearly remember it.", "You come down among the reeds without snapping one. My compliments, that took me thirty years.", "You step in time, I notice. They sing below, you know, on still nights. Perhaps you might tell me whether they are in tune.", "You and I have something in common, I fancy. Neither of us is quite where people look.", "That ice of yours takes me back. The fen froze over once, in my time. We skated to church. Do forgive me. I ramble when I am happy."],
    topics: [
      { ask: 'What happened to your village?', says: ["It is still there. It is only that the water is there as well. It came up in one night, the night she stopped, quite gently. Like a blanket.", "The bells of the Sunken Arches ring now and then. I choose to believe it is the bell-ringer. He was always very conscientious."] },
      { ask: 'Why are you still here?', says: ["I had one last crossing to make. Somebody was waiting on the far side, and I was late, and then there was no far side.", "One does not like to leave a thing unfinished. Bad manners."] },
      { ask: 'Does being dead hurt?', says: ["Not at all. It is mostly damp. One misses toast."] }],
    bye: "Safe crossing. Do come again. I shall be in." },
  { // Nettie Sallow
    first: ["Don't mind the frogs, they're quality control.", "Nettie Sallow! Lanterns, lamps, glims and glows. If it's dark and you don't want it to be, that's me."],
    hello: ["Pick a light, any light! Not that one, that one's a snail.", "Rain's coming. Rain's always coming. That's why I'm dressed as the solution.", "You look like someone who's been talking to Pellam. Very calm. Slightly damp."], night: "Best time of day! Look at them all lit up. Look at them!",
    topics: [
      { ask: 'What do you sell?', says: ["Light things that go fast, moonthread and such, and clear gems. I test every gem by looking at a frog through it. If the frog looks good, the gem's good."] },
      { ask: 'What are the lights on the water?', says: ["Not mine! I'd love to say they're mine. They come up over the sunken bit after dark, all in rows, like windows.", "I put a lantern out for them every night. One of them put one out for me once. I haven't told anybody. Well. You."] },
      { ask: 'Is Pellam really dead?', says: ["Oh, completely. Best neighbour I ever had. Never borrows anything."] }],
    bye: "Follow the lamps! Not the ones that move!", door: 'See the stall' },
  { // Captain Wren Sabel
    first: ["You're blocking my horizon. Thank you.", "Captain Wren Sabel. Yes, Captain. No, there is no ship. There will be. I intend to be a very long way from here when this island finishes what it is doing."],
    hello: ["Wind's off the land again. The sea wants us gone as badly as I do.", "Still ashore? So am I. We should both be ashamed.", "Count the steps on that jetty. Go on. There were nineteen when I was a girl."], night: "Best stars on the coast, and I'd trade them all for a keel.",
    moves: ["An adventurer. Handy in every way, master of none. That's not an insult, that's exactly what I'd want in a crew.", "Sparks every time you turn a blow. Ships are wood, tar and rope. You'll be swimming alongside.", "You glide. Can you climb? Then you can rig. Think about it.", "You fight to a tune. We used to steer by her song. No sailor alive likes to admit how badly we steer without it.", "You slid in here without a sound. I had a first mate like you. Lovely woman. I never did find out what she stole.", "You don't budge, do you? You'd make a fine anchor. I mean that kindly."],
    topics: [
      { ask: 'Why do you want to leave?', says: ["Because I can count. Nineteen steps on that jetty once. There are eleven now, and nobody took them away.", "Ask anyone here about it and they'll offer you soup."] },
      { ask: "What is Shipwright's Folly?", says: ["A tower with a ship's ribs on top of it. Grandfather's idea. Build it high, he said, and let the water come to us.", "Everybody laughed. I've stopped."] },
      { ask: 'What do you need for a ship?', says: ["Timber, tar, rope, nerve. I have rope."] }],
    bye: "Fair winds. Send some back." },
  { // Doss Merrow
    first: ["Soup! Don't ask what's in it. I'm asking myself as well.", "Doss Merrow, ship's cook. She's got the captain, she's got the cook. All that's missing is the middle."],
    hello: ["Sit, sit! You look like you've been fighting on an empty stomach. Never fight on an empty stomach, it echoes.", "Caught a fish this big. It had the look of my uncle, so I let it go.", "Mind the pot, it's got opinions."], night: "Night stew. Same as day stew, but you can't see it. Improves it.",
    topics: [
      { ask: 'What do you sell?', says: ["Boots that have seen a deck, a hood or two, the good strong charms. And starmetal! Washes up on the beach. Don't tell the Captain, she'll want it for nails."] },
      { ask: 'Will the Captain ever sail?', says: ["Every spring. Four springs now. I pack my pans, I unpack my pans.", "She's not running away, you know. She goes round at night and counts who'd fit. There's a list. It has everyone on it."] },
      { ask: 'What is in the soup?', says: ["Beach."] }],
    bye: "Take a bowl! Bring back the bowl!", door: 'See the stall' },
];
