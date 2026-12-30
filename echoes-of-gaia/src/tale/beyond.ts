// Chapter 6 and on: what happens once the song is settled. Same rules as quests.ts.
import type { Line, Tale } from './quests.ts';
const past = (name: string, text: string): Line => [{ past: name }, text], tell = (text: string): Line => ['tell', text];
export const BEYOND: readonly Tale[] = [
  { // 42
    name: 'The Fourth Ring', about: 'Oda melted three of her rings and kept one. It has started to hum at night, and it is not humming the song you know.', after: 'You went down to the Ringworks and quenched what was living there. The fourth ring is quiet again, but the voice in it was never Gaia\'s.',
    goals: ['Talk to Oda Fennick at the forge', 'Go down the hatch by the forge and find the Ring Hall', 'Defeat the Quenchmother at the bottom of the Ringworks', 'Go back to Oda Fennick'],
    scenes: [
      { says: ['Shut the door. Well, there isn\'t one. Stand closer, then. You remember I kept the fourth ring.', 'It\'s humming. Three nights now. Cold iron doesn\'t hum, that\'s the whole point of it, that\'s why we used it.', 'I forged them under here. There\'s a works down there you could lose a village in. I shut the hatch the day we were done, and I\'ve put my anvil in front of it ever since.', 'Something\'s got the old fires going. I can feel it through my boots.', 'Here\'s the key. Mind the iron ones. What\'s been sleeping by those furnaces wears the scale like a coat, and a blade just skids off it. Do what any smith would. Get it hot, then get it wet.'] },
      { says: [tell('Four round beds are cut in the floor, each as wide as a cartwheel. Three are empty. The iron in the fourth is still warm.'), past('Oda', 'That\'s the last of them. Get it in the water before it changes its mind.'), past('Ismere', 'It is making a sound.'), past('Oda', 'Iron sings when it cools. It\'s nothing.'), past('Maren', 'That is not cooling. That is someone answering.'), past('Quill', 'Then we should stop. Oda. We should stop.'), past('Oda', 'In the water. Now.'), tell('A great hiss, and under it, very far off, one note. It is lower than any of Gaia\'s five.')] },
      null,
      { says: ['You smell like a wet stove. It\'s dead, then. No? Quenched. That\'s better than dead, for iron.', 'She\'ll have been a trough-beast. Harmless. They drink what\'s in front of them, and I gave her four rings\' worth of the worst water on this island.', 'So she swallowed the end of it. Whatever that last note was. She\'s been trying to cough it up ever since.', 'And it wasn\'t hers. Gaia\'s, I mean. I\'d know. I\'ve had her voice in my wall for thirty years.', 'Maren heard it, that night. She said someone was answering, and I told her it was the iron.', 'She sailed the next morning. We all said it was guilt. Go easy on Wren with this. But I think her mother went to see who it was.'] },
    ],
  },
];
