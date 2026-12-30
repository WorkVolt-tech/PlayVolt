// A ready-made hero who already has the key to the Ringworks, for looking at the dungeon in a preview.
// Nothing is kept, and nothing on this device is touched.
import { CLASSES } from './classes.ts'; import { become, newPlayer } from './player.ts'; import { QUESTS } from './quests.ts'; import { focused, geared, person } from './ready.ts'; import { HATCH_OUT } from './ringworks.ts'; import { toSave, type Save } from './save.ts'; import { DAY } from './time.ts'; import { LANDMARKS } from './atlas.ts';
const TRIAL_LEVEL = 16, KEY_QUEST = 42;
export function trialSave(cls: number): Save {
  const p = newPlayer(0, 'You'), w = CLASSES[cls].weapons[0]; become(p, geared(focused(person(cls, w, TRIAL_LEVEL), w), w)); p.hp = p.maxHp; p.mp = p.maxMp; Object.assign(p, HATCH_OUT, { found: 1, ways: 1, home: 0 }); p.found = p.ways = LANDMARKS.reduce((m, l, i) => l.way ? m | 1 << i : m, 0);
  p.story = { ...p.story, met: 8191, done: QUESTS.flatMap((q, i) => q.ch > 0 && i < KEY_QUEST ? [i] : []), on: [[KEY_QUEST, 1, 0]], track: KEY_QUEST }; return toSave(p, DAY * 0.42);
}
