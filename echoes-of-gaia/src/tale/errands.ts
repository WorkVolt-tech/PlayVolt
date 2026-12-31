// Side quests, a lesson for each defensive move, and the jobs on the notice boards. Same order as in sim/quests.ts.
import type { Line, Tale } from './quests.ts'; import { PLACE_JOBS, type Quest } from '../sim/quests.ts'; import { LANDMARKS, type Biome } from '../sim/atlas.ts';
const past = (name: string, text: string): Line => [{ past: name }, text];
export const SIDES: readonly Tale[] = [
  {
    name: 'Slow Hands', about: 'Brannoc thinks that you should not be walking everywhere. He has opinions about how to approach a horse.', after: 'You made friends with an animal to ride. Brannoc cried a little and blamed the hay.', goals: ['Make friends with an animal to ride', 'Show Brannoc Tull'],
    offer: { says: ["You walk everywhere, don't you? I can tell by the boots. That's no life.", "There's horses in the meadow, wild ones. Go slowly, no running, no swinging things about, and hold out a charm. Hettie has the simple sort, and the forge can make them.", 'If it backs off, let it. Then try again, slower. Will you?'] },
    scenes: [null, { says: ["Oh. Oh, look at you. Look at that face. Not you. Well, you too.", "It's the hay. Gets in my eyes. Here, take these. You'll need another charm one day, and I'd rather you had it than wanted it."] }],
  },
  {
    name: 'Something to Sit On', about: 'An animal to ride is only half of it. Oda makes saddles, and complains about it.', after: 'Oda made you a saddle. It is her best work, and she would like you not to mention that.', goals: ['Get a saddle at the forge', 'Talk to Oda Fennick'],
    offer: { says: ["Brannoc says you've got an animal. He's said it four times. He's told the kettle.", "You'll want a saddle. One fits all of them, don't ask how, it's a trade secret and I'm sick of it. Bring the materials to the forge. You doing this, or are you going to hold on by the ears?"] },
    scenes: [null, { says: ["That's a good saddle. Don't tell anyone I said so. They'll all want one, and I hate stitching.", "Here, that's what was left over. I counted it twice."] }],
  },
  {
    name: 'A Coal That Remembers', about: 'Once in a while the fever breaks and a wild creature kneels. Brannoc would like you to be there when it does.', after: 'You have a companion. Brannoc has asked for its favourite food, its birthday, and whether it snores.', goals: ['Win over a kindred with a charm', 'Tell Brannoc Tull'],
    offer: { says: ["There's a thing I've only seen twice. You're fighting one of them, and all at once it's not angry any more. It kneels, and there's a glow in its chest.", "Doesn't happen often, so there's no use hunting for it. Just keep a charm on you. And when it does happen, kneel down too, and stay calm. Will you try?"] },
    scenes: [null, { says: ["It chose you! No, that's how it is, you don't tame them, they decide. What does it eat? When was it born? Does it snore?", "It'll follow you anywhere now. So don't go anywhere stupid. Here, I've been saving this."] }],
  },
  {
    name: 'The Captain of the Guard', about: 'Juno Tull is the whole guard of Hearthhome, and is under strict orders to stay inside the fence.', after: 'You defeated four monsters for the guard. Your rank is Under-Captain, which Juno invented on the spot.', goals: ['Defeat four creatures of the meadow', 'Report to Juno Tull'],
    offer: { says: ["Psst. Guard business. There are monsters PAST the fence, and I'm not allowed past the fence. So it's a tactical problem.", 'You go. You beat four of them. I will be in charge from here. Do you accept the mission?'] },
    scenes: [null, { says: ['Report! Wait, do it standing up straight. Four? FOUR? Did they explode?', "I'm making you Under-Captain. That's a real thing. Here's your pay, it's from my collection. Don't tell Papa where I found it."] }],
  },
  {
    name: 'Bread for a Miller', about: 'Hettie bakes with flour from Old Mill Ford, or did. She worries that nobody is feeding the miller.', after: "Tobiah ate the whole loaf standing up, and shared the crust with a mouse. Hettie pretended not to be pleased.", goals: ['Bring the loaf to Tobiah Reed at Old Mill Ford', 'Tell Hettie Crumb'],
    offer: { says: ["Love, are you going down to the ford at all? It's only that Tobiah's out there on his own with nothing but mice.", "I've got a loaf here with his name on it. Really on it, I did it with the knife. Would you run it over before it goes hard?"] },
    scenes: [{ says: ["Is that Hettie's? It's got my name on it! She's spelt it wrong. She's always spelt it wrong. I never had the heart.", "Oh, that's a proper crust. Tell her... tell her it's a bit dry. She'll know what I mean by it."] },
      { says: ["\"A bit dry,\" did he? The cheek! That man hasn't changed in thirty years.", "He ate all of it, though, didn't he? I can see it on your face. Here, love. For your trouble, and for not saying."] }],
  },
  {
    name: "The Heron's Opinion", about: 'A heron has been standing by the ford, disapproving of everything. Tobiah would like to know what of.', after: 'The heron was guarding the spot where Gaia used to say good night to the river. It still disapproves of you.', goals: ['Listen where the heron stands, after nightfall', 'Defeat the creatures that bother it', 'Tell Tobiah Reed'],
    offer: { says: ["You know my heron? The furious one. It stands north-west of the wheel every evening, same spot, staring at nothing. It's been two years.", "I'm not saying it's hearing something. I'm saying I'm an old man, and I'd like to know what a heron's got to be so cross about. Go and stand there after dark?"] },
    scenes: [{ says: ['The reeds are still. There is a small, worn patch in the mud, just the size of two feet.', ['gaia', 'Good night, mill. Good night, wheel. Good night, long one, standing there on one leg like a sum that will not come out.'], 'Beside you, the heron shifts to its other foot. It does not look at you. It has come here every night to be said good night to.', 'Something rustles in the dark, and the heron looks at you as though this, too, were your doing.'] }, null,
      { says: ["She said good night to it? By name?", "Well, that explains the face. I'd be cross as well.", "I'll do it. Every evening, when I shut the sluice. \"Good night, long one.\" I'll feel a right fool. Here, take this, and don't tell the mice."] }],
  },
  {
    name: 'Thick Skins', about: 'Some creatures wear iron bands, and others glow with what they are made of. Oda wants to know what her work is up against.', after: 'You beat three that resist, and told Oda how. She has written "magic" on the wall next to the anvil, and underlined it crossly.', goals: ['Defeat creatures that glow or wear iron bands', 'Tell Oda Fennick'],
    offer: { says: ["Somebody's blades keep coming back blunt. Yours, too. There's creatures out there with iron grown right round them, and some that are nothing but fire with a face.", "Put down three of that sort and tell me what worked. Steel for most, magic for the iron ones, and whatever beats it for the ones that glow. Up for it?"] },
    scenes: [null, { says: ["So steel does half on the banded ones. Half! My steel.", "Fine. Good to know. I'd rather know. Take this. And carry something with a bit of magic in it, you look daft hitting a wall."] }],
  },
  {
    name: 'Amber on Account', about: 'Orrin has promised eight pieces of amber to someone and cannot recall whom. He would feel better if he had it ready.', after: 'It turned out that the amber was owed to you. Orrin was as surprised as anyone.', goals: ['Bring eight pieces of amber to Cask Orrin'],
    offer: { says: ["I owe somebody eight amber! It says so here. \"Owe eight amber.\" It doesn't say who. That's a man who trusted himself too much.", "If I had it lying ready, then when they came I'd just hand it over, and look terribly reliable. Could you lend me eight? I'll make it worth your while."] },
    scenes: [{ says: ["Six, seven, eight! Wonderful. Now, let me turn the note over, and... ah.", "\"To whoever brings me eight amber.\" It's you! I owed it to you! What are the odds?", "I've gone and mixed it with mine now. Here, have starmetal. And I'll throw in some amber as well, that's only fair."] }],
  },
  {
    name: 'The Night Watch', about: 'The fire at Amberfall is at its hungriest after dark, and so is everything around it.', after: 'You stood the night watch for Amberfall. Nobody gave the fire anything that night. It managed.', goals: ['Defeat creatures around Amberfall at night', 'Go back to Ismere Vay'],
    offer: { says: ['The worst hour is after nightfall. They come to the edge of the light, and my people hear them, and are afraid, and give the fire more than they can spare.', 'If somebody stood out there for one night, they might sleep. If they slept, they might keep a day. Would you stand there?'] },
    scenes: [null, { says: ['Nobody came to the fire last night. They slept. This morning a woman told her son the name of his grandfather. She had been saving it.', 'I had forgotten that it could simply be quiet here. Take this. It was given for the fire. I find that I would rather give it to you.'] }],
  },
  {
    name: 'Rescue Party', about: 'Yrsa found a small wooden sword at the path markers. She does not like where the tracks go.', after: 'The tracks at the Hushed Stones were two winters old, and small. They had gone up, stood for a while, and come safely down again.', goals: ['Follow the tracks to the Hushed Stones', 'Clear the way back down', 'Tell Yrsa Holt'],
    offer: { says: ["Found this at the third marker. Wooden sword. Child-sized. And tracks, going up to the Hushed Stones.", "Hard to say how old, the frost keeps them. I can't leave the lantern. Go up, look, and make sure that the way down is clear. In case somebody needs it. Yes?"] },
    scenes: [null, null, { says: ["Two winters old, and they come down again? You're sure? Both feet?", 'Then somebody small went up there the night after it all went quiet, to see what was wrong, all by themselves. And came home, and never said.', "I know of just one with a wooden sword and that sort of nerve. We could use that here, in ten years. Don't you tell that father, he'd never sleep again. Here. Party's pay."] }],
  },
  {
    name: 'Approved by Frogs', about: 'Nettie wants to see one of her gems at work. The frogs have already given their opinion.', after: 'You set a gem into your gear. Nettie looked at you through a frog, which is not how it is supposed to go.', goals: ['Set a gem into a piece of gear at the forge', 'Show Nettie Sallow'],
    offer: { says: ["People buy a gem and put it in a drawer! A drawer! It's a light, and they put it in a drawer!", "Get a gem and set it in something with a socket. The forge does that. Any gem, I'm not fussy. Then come and stand here and be shiny. Will you? For the frogs?"] },
    scenes: [null, { says: ["Look at it! Turn round! Oh, that's gorgeous. Gerald, look. Gerald's the big one. He's nodding. That's not breathing, that's nodding.", "Here's another. NOT for a drawer."] }],
  },
  {
    name: 'One Misses Toast', about: 'Old Pellam has gone without toast for two years, and bears it with great dignity.', after: 'Pellam cannot eat toast. He can, it turns out, stand near it. He asked for the butter to go right up to the edges.', goals: ['Ask Hettie Crumb for a loaf in Hearthhome', 'Take it to Old Pellam'],
    offer: { says: ['It is nothing, really. It is only that one thinks about it in the evenings. The smell. The little scrape of the knife.', 'I cannot eat it, naturally. But I wonder whether one could be near some. Hettie Crumb in Hearthhome made a splendid loaf. I believe that I still owe her for one. Would it be a dreadful bother?'] },
    scenes: [{ says: ["For Pellam? The ferryman? Love, he's been dead for... And he wants TOAST?", "Oh, bless him. He was always so polite. Take two. Tell him he doesn't owe me a thing. Tell him to have the butter right up to the edges."] },
      { says: ['Oh. Oh, there it is. Would you hold it a little to the left? Just there. In the steam.', 'Right up to the edges. She remembered.', 'You are extremely kind. I found these when I was sunk. I have no pockets, strictly speaking, so please do have them.'] }],
  },
  {
    name: 'Timber, Tar, Rope, Nerve', about: 'Captain Wren Sabel has rope. For a ship, she needs a few other things.', after: "The Captain has a keel. It is short, and there is only the one. Doss has painted a name on it already.", goals: ['Bring forty scraps to Captain Wren Sabel', 'Ask Doss Merrow what a ship needs'],
    offer: { says: ["I've got rope. I've got a great deal of rope. I believe rope is what I buy when I'm frightened.", "What I haven't got is anything to tie it to. Bring me forty scraps, nails, brackets, whatever you've pulled off the wildlife. I'll have a keel down by the end of the week. Are you in?"] },
    scenes: [{ says: ["Forty. Counted. That's a start. That's more of a start than I've had in four years.", "Go and ask Doss what else we need. Doss does the lists. Doss has done the lists every spring, bless that ladle."] },
      { says: ["She's got nails? She's really got NAILS? Hang on, I've got to sit on something. Not the pot.", "What does a ship need. Tar. A sail. A cook. And somebody to come back to. She always forgets that one, so I write it at the top.", "Here, washed up this morning. Don't tell her, she'll want it for a hinge."] }],
  },
  {
    name: "My Uncle's Fish", about: 'Doss Merrow let a fish go because it looked like family. Since then something on the shore road has been calling Doss by name.', after: 'It was the echo of Uncle Perrin, telling a very long story about a fish. Doss has asked for directions, and taken a stool along.', goals: ['Listen on the shore road after nightfall', 'Defeat the creatures nearby', 'Tell Doss Merrow'],
    offer: { says: ["Can I tell you something and you don't laugh? You know the fish with my uncle's face? I let it go. And ever since, at night, just past the last house, there's somebody calling my name.", "I'm not scared. I'm a cook, I've seen things in pots. But would YOU go and see who it is?"] },
    scenes: [{ says: ['Past the last house the road goes quiet, and the sea does all the talking. Then somebody clears his throat.', past('Uncle Perrin', "Doss! Dossie! Come here and look at this fish! It's got your nose!"), past('Uncle Perrin', "Now, I'm not saying it was THIS big. I'm saying it was this big and it was INSULTED. So I said to it, I said..."), 'It goes on for some time. There is a tune underneath, trying very hard not to laugh.', 'Something in the dark has been listening, too, and does not care for the ending.'] }, null,
      { says: ["Uncle Perrin? With the fish story? The LONG one?", "He told me that the night before... He never got to the end. I fell asleep. I've felt bad about that for eleven years.", "Does it get to the end? No, don't tell me. I'll take a stool. Here, take this. You've done me a kindness, and you don't even get soup for it. You do get soup for it. Take the soup."] }],
  },
  {
    name: 'Faster than Papa', about: 'Juno wants to know how fast an animal can go. For science, and for the guard.', after: 'You galloped until your eyes watered. Juno has written "VERY" in the logbook of the guard.', goals: ['Gallop on an animal', 'Report to Juno Tull'],
    offer: { says: ["Papa rides like THIS. Clop. Clop. Clop. He waves at people. It's embarrassing.", "You go FAST. As fast as it goes, for ages, and then come and tell me what it was like. It's for the logbook. Under-Captains have to. Yes or yes?"] },
    scenes: [null, { says: ['Was it like flying? Did your hair go flat? Did you SCREAM?', "I'm writing down \"VERY\". That's the whole report. Very. Here, this is out of the guard's treasure. It's mostly buttons, but that one's shiny."] }],
  },
];
export const OWN: readonly Tale[] = [
  {
    name: 'The Word for Bridge', about: 'Sister Quill has an old word for people like you, and an old way of rolling to go with it. She would like to see both used.', after: 'Roll, turn, strike. Quill says that a bridge is a thing that both sides walk on, and that you will do.', goals: ['Use Wide Berth in the middle of a fight', 'Defeat creatures', 'Go back to Sister Quill'],
    offer: { says: ['Waykeeper. It is the old word for a traveller, and also the word for bridge. A bridge is not the thing that stands still. It is the thing that lets the danger pass under.', 'There was a Waykeeper here when I was a girl. He rolled further than was polite. I drew it, with arrows. Look: shoulder, then hip, and do not stop where you want to stop.', 'Would you try it on somebody who means it? For an old collector?'] },
    scenes: [null, null, { says: ['You went and stood exactly where the blow had been, and then a good deal further. I could hear it from here. It has a rhythm: past you, then through you.', 'He left this with us. "For the next one," he said. He did not say that it would take so long.'] }],
  },
  {
    name: 'Never the Same Line Twice', about: 'Oda has had enough of people who only know how to hit. She is teaching you to wait for the blow and send it back.', after: 'You waited for the blow and turned it. Oda says that this is what tempering is, and that she will not explain it twice.', goals: ['Parry attacks with Iron Answer', 'Defeat creatures', 'Go back to Oda Fennick'],
    offer: { says: ["Any fool can swing. What makes iron worth having is when you take the heat and hold it. The old Emberthanes knew that. The ones with eyebrows.", "Watch. Block late. Later. Not yet. NOW. Feel that? The whole room feels that.", "Do that a few times with something that wants to hurt you, and come back. Well?"] },
    scenes: [null, null, { says: ["Hands steady. No scorch marks past the elbow. Good.", "That's tempering. You did it to yourself, I only shouted. I made this for an Emberthane who never came back for it. It's been waiting. It's better at it than you are."] }],
  },
  {
    name: 'What Expects to Be Hunted', about: 'Brannoc knows one creature that stopped running from the hawk altogether. He has shown you how it did that.', after: 'You let the ground go, and let them run past beneath you. Brannoc held his breath the whole time and had to lie down.', goals: ['Glide with Windborne in the middle of a fight', 'Defeat creatures', 'Go back to Brannoc Tull'],
    offer: { says: ["There used to be a kind of squirrel here, with a cloak. When the hawk came it didn't run, it just let go of the branch. Lovely to see. The hawk always looked so embarrassed.", "It's two big leaves and a bit of nerve, that's all it is. Hold here, and here. Jump, and then don't come down. That's the part folk forget.", "Go on and try it in a real scrap: let go, let them go by underneath, and come down where they aren't looking. Will you?"] },
    scenes: [null, null, { says: ["You hung there! You just HUNG there! I've gone all light-headed.", "My mother had this from hers. It's a Thornstrider's, and none of us ever was one. I kept it oiled. I talk to it a bit. You'll get used to that."] }],
  },
  {
    name: 'The Dough and the Hum', about: "Hettie's bread has not risen properly for two winters. It wants somebody to hum and step in time, and she has shown you the step.", after: 'You stepped through the blows in time and kept humming. The bread rose so high that it touched the shelf.', goals: ['Step back with False Note in the middle of a fight', 'Defeat creatures', 'Go back to Hettie Crumb'],
    offer: { says: ["Now, love, there was a Runesinger who'd sit where you're standing and hum, and the dough came up like a cloud. When somebody bothered her she'd just step back out of herself. Left them shouting at nothing.", "I watched her feet for eleven years. It's back on the off beat, and you leave the note behind. Like this. Mind the flour.", "Would you go and get into a bit of trouble with it? Only a bit. And hum. I'll leave the window open."] },
    scenes: [null, null, { says: ["It touched the SHELF! Look at it! I've had to take the shelf down!", "She left this for the rent. I never could charge her for anything. You have it, love."] }],
  },
  {
    name: 'How to Be Invisible', about: 'Juno has worked out how to be invisible, and has taught you. Somebody big has to test it.', after: 'You slid between them, and they never saw where you had gone. Juno practised all afternoon, and was found because of the giggling.', goals: ['Slide with Underneath in the middle of a fight', 'Defeat creatures', 'Go back to Juno Tull'],
    offer: { says: ["I know how to be invisible. I worked it out. You go UNDER. Nobody ever looks under. That's how I get the biscuits.", "You run, and then you're a plank. Flat! No, FLATTER. Good.", "Now go and slide right under a monster, so it goes HUH? and you're already behind it. I'm not allowed. Then come and tell me. Deal?"] },
    scenes: [null, null, { says: ["And it went HUH? Did it really go HUH?", "Watch me. I'm doing it now. You can't see me. You CAN'T. Fine. I'll practise.", "I found this under the stable floor. It's a Gloamdancer thing, it's got the moon on it. I was going to keep it, but it keeps making shadows at me. You have it."] }],
  },
  {
    name: 'What Armour Is For', about: 'Oda has waited for years for somebody who is willing to be heavy on purpose. She has shown you how to stand.', after: 'You stood still, and it broke on you. Oda watched the dent for a long time, and said that it was a good dent.', goals: ['Bash out of Ice Wall in the middle of a fight', 'Defeat creatures', 'Go back to Oda Fennick'],
    offer: { says: ["Everyone wants to be light. \"Can it be lighter, Oda?\" It can be a shirt. You could wear a shirt.", "Come here. Feet wide. Lower. Now block, and think of the coldest thing you know. There. See it? That's a Rimewarden's wall. It goes round the sides, too.", "Now don't step back. Hit OUT of it, with all of it. Go and show somebody, and bring me the dents. Yes?"] },
    scenes: [null, null, { says: ["Show me. Hm. Hm. That's a good dent. That one's from something that regretted it.", "I made this for the four of us that... for a friend. Never gave it. It's too heavy for anyone sensible. So, here."] }],
  },
];
const KIND: Record<Biome, string> = { meadow: 'Sproutcaps', amber: 'Cinderbacks', frost: 'Rimehares', fen: 'Bogglows' };
const NOTE: Record<Biome, readonly string[]> = {
  meadow: ['They have been at the cabbages again. Signed, everybody.', 'One of them sat on my hat. It was a good hat.', 'They stand by the road and stare. It puts people off.'], amber: ['Two more woodpiles gone. This is getting personal.', 'Whoever rolls them back down the hill gets paid.', 'They nest in the wagons. The wagons are not for nesting.'],
  frost: ['Ate the path markers. All of them. How?', 'Kindly thin them out before the supplies come through.', 'They wait until you have just swept.'], fen: ['They spat on the washing. Twice. On purpose.', 'The good frogs have asked us to do something.', 'Found one in the boat. It would not leave the boat.'],
};
/** The words of a job on a board follow from the job. */
export function jobTale(id: number, q: Quest): Tale {
  const s = q.steps[0], j = PLACE_JOBS(id), pick = <T,>(l: readonly T[]) => l[(id * 7 + 3) % l.length], at = LANDMARKS[j.at].name; let name = '', about = '', goal = '';
  if (s.k === 'beat') { name = s.night ? 'After Dark' : s.rare ? 'The Tough Ones' : `Too Many ${KIND[s.kind!]}`; about = s.night ? 'Something walks around out there at night. Somebody ought to walk around, too.' : s.rare ? 'Blades bounce off some of them. Bring something else, or bring patience.' : pick(NOTE[s.kind!]); goal = s.night ? 'Defeat creatures at night' : s.rare ? 'Defeat creatures that glow or wear iron bands' : `Defeat ${KIND[s.kind!]}`; }
  else if (s.k === 'go') { name = 'Somebody Go and Look'; about = `Nobody has been to ${LANDMARKS[s.at].name} for a while. Go and see that it is still there.`; goal = `Go to ${LANDMARKS[s.at].name}`; }
  else if (s.k === 'do') { name = s.what === 'forge' ? 'Tools Wanted' : s.what === 'improve' ? 'Better Than New' : 'Stretch Their Legs'; about = s.what === 'forge' ? 'Make something, anything, and show the young ones how it is done.' : s.what === 'improve' ? 'A blade that is looked after lasts for two lives. Improve a piece at the forge.' : 'An animal that only ever walks gets ideas. Take it for a proper run.'; goal = s.what === 'forge' ? 'Make something at the forge' : s.what === 'improve' ? 'Improve a piece at the forge' : 'Gallop on an animal'; }
  return { name, about, after: `Done for ${at}.`, goals: [goal], scenes: [null] };
}
