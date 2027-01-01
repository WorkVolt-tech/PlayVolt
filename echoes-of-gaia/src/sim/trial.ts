// A level 16 adventurer who already has the key to the Ringworks, for looking at the dungeon in a preview. One and the same hero for everybody:
// every weapon is in the bag and every skill point is free, so the tree and the weapon picked up decide what they become. Nothing is kept, and nothing on this device is touched.
import { STARTERS } from './styles.ts'; import { become, newPlayer } from './player.ts'; import { QUESTS } from './quests.ts'; import { masteryAt } from './ready.ts'; import { HATCH_OUT } from './ringworks.ts'; import { toSave, type Save } from './save.ts'; import { DAY } from './time.ts'; import { LANDMARKS } from './atlas.ts';
import { born, newBuild, wear } from './progress.ts'; import { baseOfWeapon, make } from './items.ts'; import { WEAPONS } from './weapons.ts'; import { ECHOES, ELEMENTS } from './skills.ts'; import { anyLook } from './looks.ts'; import { lessons } from './story.ts';
const TRIAL_LEVEL = 16, KEY_QUEST = 42;
export function trialSave(d: () => number = Math.random): Save {
  const p = newPlayer(0, 'You'), piece = (base: number) => ({ ...make(base, base % 3 ? 1 : 2, TRIAL_LEVEL - 2, d), i: p.nid++ });
  p.story = { ...p.story, met: 8191, done: QUESTS.flatMap((q, i) => q.ch > 0 && i < KEY_QUEST ? [i] : []), on: [[KEY_QUEST, 1, 0]], track: KEY_QUEST };
  let b = { ...born(newBuild(), STARTERS[0], anyLook(d))!, lv: TRIAL_LEVEL, m: WEAPONS.map(() => masteryAt(TRIAL_LEVEL)), e: ELEMENTS.map(() => ECHOES), p: lessons(p.story) };
  for (let s = 0; s < 5; s++) b = { ...b, ...wear(b, piece(s * 4 + (s === 1 || s === 4 ? 3 : 1))).b }; for (const w of b.w) b = { ...b, ...wear(b, piece(baseOfWeapon(w))).b };
  p.bag = [...WEAPONS.flatMap((_, w) => b.w.includes(w) ? [] : [piece(baseOfWeapon(w))]), ...[0, 2].flatMap(kind => [0, 2, 3].map(s => piece(s * 4 + kind)))]; p.mats = p.mats.map((n, i) => i === 0 ? 300 : n);
  become(p, b); p.hp = p.maxHp; p.mp = p.maxMp; Object.assign(p, HATCH_OUT, { found: 1, ways: 1, home: 0 }); p.found = p.ways = LANDMARKS.reduce((m, l, i) => l.way ? m | 1 << i : m, 0); return toSave(p, DAY * 0.42);
}
