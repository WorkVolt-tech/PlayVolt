// What a journey stores, and how untrusted or older data becomes a valid save.
import { LANDMARKS, WORLD_HALF, WORLD_SEED } from './atlas.ts';
import { placeNow } from './past.ts'; import { readBuild, statsOf, type Build } from './progress.ts';
import { MOVE, become, newPlayer, place, type Player } from './player.ts';
import type { World } from './world.ts'; import { COFFERS, leaveTo, under } from './ringworks.ts'; import { lessons, readStory, taught, type Story } from './story.ts'; import { HERD, readSteed, type Steed } from './mounts.ts'; import { FALL, KEEP, petHp, readPet, type Pet } from './kin.ts'; import { BAG, CHARM0, CHEST, readItem, readStuff, type Item } from './items.ts';
export const SAVE_VERSION = 23;
export interface Save { v: number; seed: number; x: number; y: number; hp: number; found: number; ways: number; home: number; b: Build; arm: 0 | 1 | 2; clock: number; /** Carried, in the town chest, materials, and the number the next item gets. */ bag: Item[]; box: Item[]; mats: number[]; nid: number; /** Companions, which one is at our side, its health and how long a fallen one has left. */ pets: Pet[]; side: number; vigor: number; fall: number; /** Tame animals, and the one we ride. */ steeds: Steed[]; mount: number; story: Story; /** Chests opened in the dungeons. */ coffers: number; /** Version this hero came over from, until the player has read what became of them. */ past: number }
const ALL = (1 << LANDMARKS.length) - 1, WAYS = LANDMARKS.reduce((m, l, i) => l.way ? m | 1 << i : m, 0);
const num = (v: unknown, lo: number, hi: number, or: number) => typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : or;

/** The Ringworks closes up behind whoever leaves, so a journey goes on beside its hatch. */
export const toSave = (p: Player, clock: number): Save => under(p.x) ? { ...saved(p, clock), ...leaveTo(p.id) } : saved(p, clock);
const saved = (p: Player, clock: number): Save => ({ v: SAVE_VERSION, seed: WORLD_SEED, x: p.act === 'hop' ? p.hop![2] : p.land ? p.land[0] : p.dry ? p.dry[0] : p.x, y: p.act === 'hop' ? p.hop![3] : p.land ? p.land[1] : p.dry ? p.dry[1] : p.y, hp: p.hp, found: p.found, ways: p.ways, home: p.home, b: p.b, arm: p.arm, clock, bag: p.bag, box: p.box, mats: p.mats, nid: p.nid, pets: p.pets, side: p.side, vigor: p.vigor, fall: p.fall, steeds: p.steeds, mount: p.mount, story: p.story, coffers: p.coffers, past: p.past });
/** Is this a hero of a newer build? Then it must be left alone. */
export const isNewer = (raw: unknown) => typeof (raw as { v?: unknown } | null)?.v === 'number' && (raw as { v: number }).v > SAVE_VERSION;
/** Returns null when the data is not a save at all. A save from a newer build is refused, never damaged. */
export function readSave(raw: unknown): Save | null {
  if (!raw || typeof raw !== 'object') return null; const s = raw as Record<string, unknown>;
  if (typeof s.v !== 'number' || s.v < 1 || s.v > SAVE_VERSION) return null;
  // Version 1 knew only the sword. Version 2 had five weapons and no tree. Version 3 had peoples, not classes, and another tree:
  // that hero chooses a class, gets every tree point back and keeps the rest. Version 4 carried two weapons and shared one tree:
  // that hero keeps class, level and mastery, carries the class's three weapons, and gets the tree points back. Version 5 had no gear. Version 6 had no companions:
  // that hero is given the first charm. Version 7 had no animals to ride. Version 8 had no villagers. Version 9 had nothing underground. Version 10 kept headgear and a set of colours for a
  // class instead of a look: readBuild finds the closest one there is now, and offers the mirror once. Version 11 had classes for good:
  // that hero knows the class as a style from the start, keeps every tree point where it was, and its plain weapons become real ones. Version 12 had six trees: every tree point comes back, to be spent in the one there is now. Version 13 had styles, each a move, a combo and a gift in one:
  // that hero keeps all three of the one in use without a point, and gets the tree points back. Version 14 had magic apart from the tree, with points of its own:
  // that hero keeps every node and every rank of magic where they were. Version 15 had magic between the branches, and paths that hung on them:
  // that hero keeps every node, wherever it lies now.
  // Version 16 had classes that could be entered from an attribute: that hero keeps every node, and the class's own way comes as a gift.
  const story = readStory(s.story), was = s.b && typeof s.b === 'object' ? s.b as Record<string, unknown> : {};
  let b = readBuild(s.v === 1 ? { m: [s.mastery], mx: [s.mxp] } : s.v < 14 ? { ...was, ...(s.v < 4 ? { k: -1 } : {}), n: [], r: 0, magic: was.t, p: lessons(story), j: taught(story) } : { ...was, ...(s.v < 16 && Array.isArray(was.n) ? { n: was.n.map(placeNow) } : {}), moved: s.v < 17, magic: s.v < 15 ? was.t : undefined, p: lessons(story), j: taught(story) }), full = statsOf(b).hp;
  const ways = (num(s.ways, 0, ALL, 1) | 1) & WAYS, home = Math.floor(num(s.home, 0, LANDMARKS.length - 1, 0)), list = (v: unknown, most: number) => (Array.isArray(v) ? v : []).slice(0, most).map(readItem).filter((q): q is Item => q !== null);
  // Every item needs a number of its own, and the next one has to be higher than all of them.
  const seen = new Set<number>(); let nid = Math.floor(num(s.nid, 1, 1e9, 1)), bag = list(s.bag, BAG), box = list(s.box, CHEST); for (const q of [...b.g, ...bag, ...box]) if (q) nid = Math.max(nid, q.i + 1);
  const own = (q: Item): Item => { const i = q.i > 0 && !seen.has(q.i) ? q.i : nid++; seen.add(i); return i === q.i ? q : { ...q, i }; }; b = { ...b, g: b.g.map(q => q && own(q)) }; bag = bag.map(own); box = box.map(own);
  const met = new Set<number>(), pets = (Array.isArray(s.pets) ? s.pets : []).slice(0, KEEP).map(readPet).filter((q): q is Pet => q !== null && !met.has(q.i) && Boolean(met.add(q.i))), at = pets.find(q => q.i === s.side), fall = at ? Math.round(num(s.fall, 0, FALL, 0)) : 0;
  const had = new Set<number>(), steeds = (Array.isArray(s.steeds) ? s.steeds : []).slice(0, HERD).map(readSteed).filter((q): q is Steed => q !== null && !had.has(q.i) && Boolean(had.add(q.i))), mount = steeds.some(q => q.i === s.mount) ? s.mount as number : steeds[0]?.i ?? 0;
  return { v: SAVE_VERSION, seed: WORLD_SEED, x: num(s.x, -WORLD_HALF, WORLD_HALF, NaN), y: num(s.y, -WORLD_HALF, WORLD_HALF, NaN), hp: Math.round(num(s.hp, 1, full, full)), found: (num(s.found, 0, ALL, 1) | 1 | ways) & ALL, ways, home: ways & 1 << home ? home : 0, b, arm: s.arm === 1 || s.arm === 2 ? s.arm : 0, clock: num(s.clock, 0, 1e9, 0), bag, box, mats: readStuff(s.mats).map((n, i) => i === CHARM0 && (s.v as number) < 7 ? 1 : n), nid, pets, side: at?.i ?? 0, vigor: at && !fall ? Math.round(num(s.vigor, 1, petHp(at), petHp(at))) : 0, fall, steeds, mount, story, coffers: Math.floor(num(s.coffers, 0, 2 ** COFFERS.length - 1, 0)), past: s.v < SAVE_VERSION ? b.k < 0 && s.v > 3 ? 0 : s.v : Math.floor(num(s.past, 0, SAVE_VERSION - 1, 0)) };
}
/** If the world changed and the old spot is now inside a wall or the sea, start at the last waystone. */
export function applySave(w: World, id: number, name: string, s: Save): Player {
  const p = newPlayer(id, name); become(p, s.b); Object.assign(p, { hp: s.hp, mp: p.maxMp, arm: s.arm, found: s.found, ways: s.ways, home: s.home, bag: s.bag, box: s.box, mats: s.mats, nid: s.nid, pets: s.pets, side: s.side, vigor: s.vigor, fall: s.fall, steeds: s.steeds, mount: s.mount, story: s.story, coffers: s.coffers, past: s.past });
  if (Number.isFinite(s.x) && Number.isFinite(s.y) && w.open(s.x, s.y, MOVE.radius, w.level(s.x, s.y))) { p.x = s.x; p.y = s.y; } else place(p, s.home);
  return p;
}
