// Kindred creatures and the companions they become: who can be tamed, with what, what a companion
// knows and how it grows. How one moves and fights at your side is in beasts.ts.
import type { Biome } from './atlas.ts'; import type { Enemy } from './creatures.ts'; import { hash } from './noise.ts'; import { MAX_LEVEL, armour, growth, seasoned, xpNext } from './progress.ts'; import { HIDE, KINDS, type Nature } from './skills.ts'; import type { Cost } from './items.ts';
/** A companion as it is kept and saved. */
export interface Pet { /** Its own number, never 0. */ i: number; /** Index in KINDS. */ k: number; n: string; lv: number; xp: number; /** Index in COATS. */ c: number; /** 1 when it came from a creature that was pure or had a thick hide: a tenth stronger. */ s: 0 | 1 }
/** Colours only companions have. */
export const COATS = ['Rose', 'Ivory', 'Midnight'] as const;
export const STABLE = 5, KEEP = STABLE + 1, NAME_MAX = 12;
/** One creature in this many carries a glowing heart. */
export const KIN_ODDS = 1 / 15;
/** Ticks a beaten kindred kneels, and a fallen companion can still be saved. */
export const KNEEL = 600, FALL = 3600, FLEE = 60, TAME_RANGE = 2;
// ---- charms
export interface Charm { name: string; /** Highest creature level it works on. */ most: number; cost: Cost }
export const CHARMS: readonly Charm[] = [{ name: 'Simple Charm', most: 15, cost: [12, 1, 0] }, { name: 'Fine Charm', most: 32, cost: [25, 5, 0] }, { name: 'Grand Charm', most: 50, cost: [40, 15, 2] }];
/** Index of the plainest charm that works on this level. */
export const charmFor = (lv: number) => CHARMS.findIndex(c => lv <= c.most);
/** Of the charms carried, the one that would be used, or -1. n: how many of each. */
export const charmUsed = (n: readonly number[], lv: number) => { for (let i = charmFor(lv); i < CHARMS.length; i++) if (n[i] > 0) return i; return -1; };
/** A charm better than needed almost never fails. */
export const tameChance = (charm: number, lv: number, rare: boolean) => Math.min(0.95, 0.7 + 0.2 * (charm - charmFor(lv)) - (rare ? 0.15 : 0));
/** The same creature is not kindred for ever, so nobody can wait at one spot. era: changes with every room and every ten minutes. */
export function isKin(seed: number, id: string, era: number) { const [i, j, n] = id.split(',').map(Number); return hash(seed + era, i * 8 + n, j, 97) < KIN_ODDS; }
export const isRare = (n: Nature) => n.pure || n.hide;
// ---- what a companion can do
export interface Talent { lv: number; name: string; text: string }
export const TALENTS: Record<Biome, readonly Talent[]> = {
  meadow: [{ lv: 1, name: 'Headbutt', text: 'Runs at whatever you fight' }, { lv: 5, name: 'Soothing Spores', text: 'Every 10 seconds of a fight, heals you and friends nearby by 5%' }, { lv: 15, name: 'Root Grip', text: 'Its hits hold a creature for a moment' }, { lv: 25, name: 'Old Growth', text: 'Its spores heal 8%, and it is a fifth tougher' }],
  amber: [{ lv: 1, name: 'Roll', text: 'Rolls through everything in its way' }, { lv: 5, name: 'Kindle', text: 'Its hits set creatures alight' }, { lv: 15, name: 'Bristle', text: 'Creatures turn on it more often, and it takes a quarter less damage' }, { lv: 25, name: 'Bowl Over', text: 'Its hits wear down balance three times as fast' }],
  frost: [{ lv: 1, name: 'Leap', text: 'Jumps onto a creature and hits all around it' }, { lv: 5, name: 'Cold Paws', text: 'Its hits slow creatures' }, { lv: 15, name: 'Quick Paws', text: 'Attacks a third more often' }, { lv: 25, name: 'Deep Frost', text: 'Its hits count towards freezing' }],
  fen: [{ lv: 1, name: 'Spit', text: 'Shoots from a distance' }, { lv: 5, name: 'Leech Light', text: 'Its hits heal you by 1%' }, { lv: 15, name: 'Twin Orbs', text: 'Shoots twice in a row' }, { lv: 25, name: 'Wellspring', text: 'Its hits give you 4 mana' }],
};
export const kindOfPet = (q: Pet): Biome => KINDS[q.k];
/** Has it learned its nth talent? */
export const learned = (q: Pet, n: number) => q.lv >= TALENTS[kindOfPet(q)][n].lv;
/** How each kind fights at your side: distance it attacks from, radius of the hit, ticks of warning, attack and rest, and strength of one hit. */
export const WAYS: Record<Biome, { from: number; r: number; wind: number; act: number; rest: number; mul: number; hp: number }> = {
  meadow: { from: 1.7, r: 0.9, wind: 16, act: 12, rest: 50, mul: 0.5, hp: 1.05 }, amber: { from: 3.6, r: 1, wind: 22, act: 26, rest: 74, mul: 0.62, hp: 1.3 },
  frost: { from: 3.4, r: 1.3, wind: 16, act: 20, rest: 52, mul: 0.46, hp: 0.85 }, fen: { from: 5.2, r: 0.5, wind: 20, act: 16, rest: 62, mul: 0.55, hp: 0.9 },
};
const best = (q: Pet) => q.s ? 1.1 : 1;
/** Its numbers keep pace with creatures, as a hero's do with gear. */
export const petHp = (q: Pet) => Math.round(95 * WAYS[kindOfPet(q)].hp * growth(q.lv) * seasoned.hp(q.lv) * best(q) * (q.k === 0 && learned(q, 3) ? 1.2 : 1)), petAtk = (q: Pet) => 12 * growth(q.lv) * seasoned.hp(q.lv) * WAYS[kindOfPet(q)].mul * best(q), petDef = (q: Pet) => 12 + armour(q.lv);
/** What an element does to a creature, for a companion's hits: strikes meet a thick hide, orbs do not. */
export const petBond = (q: Pet, bond: number, n: Nature) => q.k === 3 ? bond : Math.max(n.hide ? HIDE : 1, bond);
/** A companion never outgrows whoever it follows. */
export function raise(q: Pet, xp: number, owner: number): Pet { let { lv, xp: x } = q; if (lv >= Math.min(owner, MAX_LEVEL)) return x ? { ...q, xp: 0 } : q; x += xp; while (lv < Math.min(owner, MAX_LEVEL) && x >= xpNext(lv)) x -= xpNext(lv++); return { ...q, lv, xp: lv >= Math.min(owner, MAX_LEVEL) ? 0 : x }; }
const NAMES = 'Biscuit Bramble Button Clover Comet Conker Dewdrop Dumpling Ember Fable Fennel Fidget Fig Juniper Maple Marble Mochi Moss Muffin Nettle Nimbus Nutmeg Olive Pebble Pepper Pickle Pippin Plum Poppy Pumpkin Quill Rolo Rowan Rumble Sorrel Sprout Teasel Thimble Truffle Tumble Waffle Widget'.split(' ');
export const newPet = (e: Pick<Enemy, 'kind' | 'nature' | 'lv'>, i: number, coat: number, owner: number, d: () => number): Pet => ({ i, k: KINDS.indexOf(e.kind), n: NAMES[Math.floor(d() * NAMES.length)], lv: Math.max(1, Math.min(e.lv, owner)), xp: 0, c: coat, s: isRare(e.nature) ? 1 : 0 });
export const petName = (v: unknown, or: string) => String(v ?? '').replace(/[\p{C}<>]/gu, '').trim().slice(0, NAME_MAX) || or;
/** Untrusted data becomes a companion that the rules could have made, or null. */
export function readPet(raw: unknown): Pet | null {
  if (!raw || typeof raw !== 'object') return null; const { i, k, n, lv, xp, c, s } = raw as Record<string, unknown>, whole = (v: unknown, lo: number, hi: number): v is number => Number.isInteger(v) && (v as number) >= lo && (v as number) <= hi;
  return whole(i, 1, 1e9) && whole(k, 0, KINDS.length - 1) && whole(lv, 1, MAX_LEVEL) && whole(c, 0, COATS.length - 1) ? { i, k, n: petName(n, NAMES[0]), lv, xp: whole(xp, 0, xpNext(lv)) ? xp : 0, c, s: s === 1 ? 1 : 0 } : null;
}
