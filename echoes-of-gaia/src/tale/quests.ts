// The words of every quest, in the same order as QUESTS in sim/quests.ts. Only words live here.
/** Who speaks: a villager, Gaia, a voice from the past by name, or nobody, when we are told what there is to see and hear. */
export type Voice = number | 'gaia' | 'tell' | { past: string };
/** Without a voice, it is the villager we are talking to, or in an echo what there is to see and hear. */
export type Line = string | readonly [Voice, string];
export interface Scene { says: readonly Line[]; /** Our answers, and what they lead to. */ asks?: readonly (readonly [answer: string, says: readonly Line[]])[] }
export interface Tale { name: string; /** For the journal, while it lasts and afterwards. */ about: string; after: string; /** What to do at each step. */ goals: readonly string[]; /** What is said at each step, or null when nothing is. */ scenes: readonly (Scene | null)[]; /** How it is offered. */ offer?: Scene }
const past = (name: string, text: string): Line => [{ past: name }, text], gaia = (text: string): Line => ['gaia', text];
export const CHAPTER = [
  { name: 'The Quiet Morning', about: 'The island has lost its song, and you can still hear where it was.' },
  { name: 'What the Fire Kept', about: 'In Emberwold, people burn more than wood to stay warm.' },
  { name: 'The Hushed Stones', about: 'Something is written in the snow of Palefrost, and nobody wants to read it.' },
  { name: 'Lights Under Water', about: 'A village sank in the Gloamfen. Its windows are still lit.' },
  { name: 'The Last Verse', about: 'On the south coast, someone has been counting the steps into the sea.' },
  { name: 'Something Answered', about: 'The song is settled. Under the forge, a voice that is not Gaia\'s has begun to hum.' },
];
export const ELDERS = ['Thornmantle', 'Soothorn', 'Hoarlope', 'Murkmaw', 'The Hush', 'Quenchmother'];
import { LATER } from './chapters.ts'; import { BEYOND } from './beyond.ts'; import { OWN, SIDES, jobTale } from './errands.ts'; import { JOBS, questOf } from '../sim/quests.ts';
/** The words of any quest or job by its number. */
export const taleOf = (id: number): Tale => id < JOBS ? TALES[id] : jobTale(id, questOf(id));
export const TALES: readonly Tale[] = [
  { // 0
    name: 'A Note Too Many', about: 'You woke in Hearthhome with four notes in your head and a gap where the fifth should be. Nobody else can hear them.', after: 'You touched the waystone in Hearthhome and it hummed back. Oda saw your face, and gave you work instead of questions.',
    goals: ['Talk to Sister Quill', 'Touch the waystone in Hearthhome', 'Talk to Oda Fennick at the forge', 'Defeat creatures around Hearthhome', 'Go back to Oda Fennick'],
    scenes: [{ says: ['You slept through two bells and a thunderstorm. And you were humming. Four notes, over and over, with a gap where the fifth should be.', 'I have been listening for that gap for a long time. Nobody else on this island can hear it. I have asked. I have been quite tiresome about it.', 'Do something for me. Go to the waystone beside me and put your hand on it. Then tell me I am imagining things.'] }, null,
      { says: ["You felt it, didn't you? The stone. Don't tell me. I saw your face, and I've seen that face before.", "If you're going to walk about hearing things, you'll walk about armed. What's out past the fence isn't itself any more. Put down three of them, then come back, and we'll see what you're made of."] }, null,
      { says: ["Three. And you've still got all your fingers. You'd be surprised how often it's one or the other.", "Here, scraps. Don't thank me, it's rubbish. Rubbish is what everything is made of."] }],
  },
  { // 1
    name: 'Something That Holds', about: 'Oda will not send anyone down the road in borrowed gear.', after: 'You made your first piece at the forge. Brannoc told you about a wild creature that stood at the fence, listening.',
    goals: ['Make something at the forge', 'Show it to Oda Fennick', 'Defeat creatures along the roads', 'Talk to Brannoc Tull at the stable'],
    scenes: [null, { says: ["Let me see. Hm. It's ugly. It'll hold. That's the right way round.", "Hammer found the rhythm by itself just then. Did you notice? No. Nor did I.", "Brannoc has been after somebody with a weapon. Thin the wild ones out along the road first, five or so. Then go and see him."] }, null,
      { says: ["Oda sent you? Then you're either good or she's tired of you.", "Listen. One of the wild ones came right up to the fence last night. Didn't bite. Just stood there with its head on one side, the way they all used to stand when the song was on.", "Then it looked at your window. I thought you'd want to know. I certainly didn't."] }],
  },
  { // 2
    name: "The Miller's Beat", about: 'Quill thinks echoes stay behind where people used to keep time with the song. There is an old mill at the ford.', after: 'At Old Mill Ford you heard the first echo: a wheel, a miller, and Gaia humming along. The wheel turned four times.',
    goals: ['Talk to Sister Quill', 'Find Tobiah Reed at Old Mill Ford', 'Listen to the echo by the mill', 'Defeat the creatures around the ford', 'Go back to Tobiah Reed'],
    scenes: [{ says: ['An animal that listened. I must write that down. Did Brannoc say which way it was facing? He never does.', 'I believe she left echoes behind in the places where people kept time with her. Hammers. Oars. Dough. Mill wheels.', "There is a mill at the ford, south-east along the road. Tobiah still lives in it. Go and listen there. You needn't take notes. I would like it if you did."] },
      { says: ["Listening? Here? Ha! There's only the wheel, and she's sulking.", "My grandfather cut her standing just south of here, a few steps down from the fire. If there's anything left to hear, that's where it'd be. Mind the mice."] },
      { says: ['Water over wood. A wheel turns, and something very large is humming along with it, a little out of tune on purpose.', past("A miller's wife", "Slower, love. He's only on the second verse."), gaia("Round and around and away to the sea. Who's that, who's that, walking with me?"), 'The note stops. For a moment the wheel remembers what it was for.', 'Along the bank, the wild creatures have stopped moving. Then, all at once, they have not.'] }, null,
      { says: ["She turned! Four whole times, on the beat! Did you see? The heron saw. The heron was furious.", "My grandmother used to say that to the wheel. \"He's only on the second verse.\" Every morning. I'd clean forgotten the sound of her.", "I don't know what you are, friend, but you come by whenever you like. Take these. I found them under the floor, looking for mice."] }],
  },
  { // 3
    name: 'What the Watcher Heard', about: "The watchers on the Rise kept the hours by Gaia's song. If she called to anyone on the last night, it was to them.", after: "On Watcher's Rise you heard the last night. Four lights went up to the stones, and the song was cut off in the middle of a word.",
    goals: ['Talk to Sister Quill', "Go to Watcher's Rise", 'Listen to the echo below the tower', 'Tell Brannoc Tull what you heard'],
    scenes: [{ says: ["\"Who's that, walking with me.\" That is from the first verse. There were four, you know. Every child could sing them, and now nobody can finish a line.", 'The old watchers on the Rise kept the hours by her. If she called out to anyone on the last night, it would have been to them. North-west, up the road. Take something warm.'] }, null,
      { says: ['Cold stone, and a lamp being lit. Two people are climbing stairs, and one of them is out of breath.', past('The watcher', 'There are lights going up to the stones. Four of them. Who walks to the stones at this hour?'), past('A second voice', 'People we know. Put out your lamp.'), 'The song comes in from the sea, huge and gentle, and gets as far as a word that sounds like your name.', 'Then nothing. It is not an ending. It is a cut.'] },
      { says: ["You're white as milk. Sit. No, not there, that's where the goat sits. What did you hear?"], asks: [
        ['Someone went to the stones that night.', ["Went to... no. No, people light lamps, that's all. People are always lighting lamps.", "Does Quill know? Don't tell Juno. She'd arrest somebody.", "Here. A charm. If one of the poor things ever kneels to you, you'll want it. Better you do some good with tonight than I lie awake over it."]],
        ["I'm not sure yet.", ["That's all right. That's the honest answer, that is.", "If you ever are sure, sit down before you tell me. I've a feeling I'd want us both sitting down.", "Here. A charm. If one of the poor things ever kneels to you, you'll want it."]]] }],
  },
  { // 4
    name: 'The First Verse', about: "Something old and very large has settled on the slope below Watcher's Rise. Quill believes it is sitting on the first verse like a hen.", after: 'You beat Thornmantle and found the first verse. Gaia is not gone. Three more verses are waiting: in the amber, in the snow and in the fen.',
    goals: ['Talk to Sister Quill', "Defeat Thornmantle, below Watcher's Rise", 'Listen to what it was sitting on', 'Bring the first verse to Sister Quill'],
    scenes: [{ says: ['Four lights. One for every stone that matters. Yes. I see.', 'I had hoped... it does not matter what I had hoped. Something has settled on the slope below the Rise. The other creatures go round it. It is old, and very large, and I believe it is sitting on the first verse like a hen.', 'I am not a brave woman. I am asking you anyway.'], asks: [
      ['You knew about the lights.', ["I know what the time was when they were lit. That isn't the same as knowing.", 'It is also not nothing. Bring me the verse. And ask me again when there are four.']],
      ["I'll bring it back.", ['Thank you. Nobody has said that to me in a long while. Mostly they say, "Are you all right, Sister?"']]] }, null,
      { says: ['Where the old one sat, the grass is getting up again, blade by blade. Something underneath has been waiting to be heard.', gaia('Morning, my small ones, the kettle is on, the river is up and the night-time is gone.'), gaia("Walk where you like to, I'm under your feet. I'll hold up the meadow. You keep up the beat."), 'The verse ends. The voice does not.', gaia('Oh. There you are. You took your time.'), gaia("Don't be cross with them, little walker. They were so very frightened. Find the rest of me, and then be cross, if you still want to.")] },
      { says: ['Say it again. Please. Slowly.', '"You keep up the beat." I had that line down as "You keep up the wheat". Eleven months of notes.', 'Three more, then. One in the amber, east of here, where they keep that fire. One in the snow to the north, by the stones with the writing. One in the fen, to the west, where the lights are. Begin where you like. She was never strict about the order.', 'And come back to me when you have all four. There is something I shall have to tell you. I would rather do it only once.'] }],
  },
  ...LATER, ...SIDES, ...OWN, ...BEYOND,
];
