// Gear, materials and crafting. An item is a few small numbers; everything it does follows from the tables here.
// Items are never changed in place. Bases, bonuses, powers and gems are saved by their place in these lists: only append.
import { ELEMENTS } from './skills.ts'; import { WEAPONS } from './weapons.ts'; import type { Fx, Rule } from './tree.ts';
export interface Item {
  /** Unique within one hero. */ i: number; /** Base: place in BASES. */ b: number; /** Rarity. */ r: number; lv: number;
  /** Bonuses, each with how well it rolled, 0 to 100. */ a: [id: number, roll: number][]; /** Sockets: a gem, or -1. */ g: number[]; /** How often it has been improved. */ u: number; /** Power, or -1. */ p: number; /** Kept safe from salvaging. */ k?: 1;
}
export const RARITIES = ['Common', 'Uncommon', 'Rare', 'Epic', 'Legendary', 'Mythic'] as const;
export const WEARS = ['Head', 'Chest', 'Cloak', 'Hands', 'Feet'] as const, HANDS = 5, WORN = 8;
/** Four makes of armour. Heroes wear each of them in its own way. */
export const MAKES = ['Moonthread', 'Stalker', 'Bastion', 'Wildgrown'] as const;
/** Makes that only come out of a dungeon, numbered on from there. They cannot be forged. */
export const FOUND_MAKES = ['Ringwrought'] as const, SETS_AT = [3, 5] as const;
export const BAG = 40, CHEST = 100, BETTER = 5, HIGHEST = 50;
export interface Base { name: string; /** 0 to 4 as in WEARS, or 5 for a weapon. */ slot: number; /** Make of armour, or -1. */ make: number; /** Weapon, or -1. */ weapon: number; /** What it gives at the highest level, before rarity. */ fx: Fx }
const armour = (slot: number, make: number, name: string, fx: Fx): Base => ({ name, slot, make, weapon: -1, fx });
export const BASES: readonly Base[] = [
  armour(0, 0, 'Moonthread Hood', { mp: 18, reg: 0.05 }), armour(0, 1, 'Stalker Cap', { crit: 0.03 }), armour(0, 2, 'Bastion Helm', { def: 0.08, hp: 0.015 }), armour(0, 3, 'Wildgrown Crown', { hp: 0.04, heal: 0.06 }),
  armour(1, 0, 'Moonthread Robe', { spl: 0.06, hp: 0.03 }), armour(1, 1, 'Stalker Jerkin', { hp: 0.045, crit: 0.02 }), armour(1, 2, 'Bastion Cuirass', { hp: 0.05, def: 0.1 }), armour(1, 3, 'Wildgrown Vest', { hp: 0.09 }),
  armour(2, 0, 'Moonthread Mantle', { cost: -0.05, mp: 8 }), armour(2, 1, 'Stalker Pelt', { dodge: -0.06, run: 0.015 }), armour(2, 2, 'Bastion Drape', { def: 0.06, block: -0.07 }), armour(2, 3, 'Wildgrown Cape', { hp: 0.04, heal: 0.06 }),
  armour(3, 0, 'Moonthread Wraps', { spl: 0.05, cd: -0.015 }), armour(3, 1, 'Stalker Grips', { pace: 0.025, crit: 0.012 }), armour(3, 2, 'Bastion Gauntlets', { dmg: 0.03, poi: 0.07 }), armour(3, 3, 'Wildgrown Gloves', { dmg: 0.045 }),
  armour(4, 0, 'Moonthread Slippers', { reg: 0.07, cost: -0.02 }), armour(4, 1, 'Stalker Boots', { run: 0.025, sta: 0.05 }), armour(4, 2, 'Bastion Greaves', { def: 0.05, hp: 0.02 }), armour(4, 3, 'Wildgrown Boots', { sta: 0.08, hp: 0.02 }),
  ...WEAPONS.slice(0, 21).map((w, i): Base => ({ name: w.name, slot: HANDS, make: -1, weapon: i, fx: { ['w' + i]: 0.14, ...(w.way === 'magic' ? { spl: 0.03 } : {}) } })),
  armour(0, 4, 'Ringwrought Visor', { hp: 0.03, crit: 0.015 }), armour(1, 4, 'Ringwrought Coat', { hp: 0.06, def: 0.06 }), armour(2, 4, 'Ringwrought Chain', { cost: -0.03, dodge: -0.04 }), armour(3, 4, 'Ringwrought Grips', { dmg: 0.035, spl: 0.035 }), armour(4, 4, 'Ringwrought Treads', { sta: 0.06, run: 0.02 }),
  ...WEAPONS.slice(21).map((w, i): Base => ({ name: w.name, slot: HANDS, make: -1, weapon: i + 21, fx: { ['w' + (i + 21)]: 0.14 } })),
];
export const ARMOUR = 20, baseOfWeapon = (w: number) => BASES.findIndex(b => b.weapon === w);
/** The Ringwrought piece for a slot. */
export const ringwrought = (slot: number) => ARMOUR + 21 + slot;
/** slots: h head, c chest, k cloak, g hands, f feet, w weapon. top: what the best roll gives at the highest level. A key of 'own' and the like stands for the weapon it is on. */
export interface Bonus { word: string; key: string; top: number; slots: string }
export const BONUSES: readonly Bonus[] = [
  { word: 'Mighty', key: 'a0', top: 9, slots: 'hcgw' }, { word: 'Nimble', key: 'a1', top: 9, slots: 'hkgfw' }, { word: 'Wise', key: 'a2', top: 9, slots: 'hckw' }, { word: 'Lucky', key: 'a3', top: 9, slots: 'hkgf' }, { word: 'Hardy', key: 'a4', top: 9, slots: 'hckf' },
  { word: 'Stout', key: 'hp', top: 0.06, slots: 'hckf' }, { word: 'Brimming', key: 'mp', top: 20, slots: 'hck' }, { word: 'Guarded', key: 'def', top: 0.08, slots: 'hckgf' }, { word: 'Quiet', key: 'reg', top: 0.12, slots: 'hckf' },
  { word: 'Fierce', key: 'dmg', top: 0.06, slots: 'cgk' }, { word: 'Keen', key: 'crit', top: 0.03, slots: 'hg' }, { word: 'Cruel', key: 'cdm', top: 0.14, slots: 'gkw' }, { word: 'Quick', key: 'pace', top: 0.03, slots: 'gf' }, { word: 'Runed', key: 'spl', top: 0.08, slots: 'hckgw' },
  { word: 'Blooming', key: 'e0', top: 0.12, slots: 'hkgw' }, { word: 'Smouldering', key: 'e1', top: 0.12, slots: 'hkgw' }, { word: 'Rimed', key: 'e2', top: 0.12, slots: 'hkgw' }, { word: 'Dusky', key: 'e3', top: 0.12, slots: 'hkgw' },
  { word: 'Ready', key: 'cd', top: -0.035, slots: 'hkw' }, { word: 'Thrifty', key: 'cost', top: -0.05, slots: 'hcf' }, { word: 'Tireless', key: 'sta', top: 0.08, slots: 'ckf' }, { word: 'Steadfast', key: 'block', top: -0.1, slots: 'cg' }, { word: 'Light', key: 'dodge', top: -0.07, slots: 'kf' }, { word: 'Fleet', key: 'run', top: 0.02, slots: 'f' },
  { word: 'Mending', key: 'heal', top: 0.12, slots: 'hck' }, { word: 'Weighty', key: 'poi', top: 0.1, slots: 'gw' }, { word: 'Sweeping', key: 'area', top: 0.06, slots: 'w' }, { word: 'Eager', key: 'chg', top: -0.07, slots: 'gw' }, { word: 'Far-eyed', key: 'shot', top: 0.08, slots: 'hg' }, { word: 'Finder\'s', key: 'luck', top: 0.12, slots: 'hkf' },
  { word: 'Honed', key: 'own', top: 0.12, slots: 'w' }, { word: 'Piercing', key: 'edge', top: 0.05, slots: 'w' }, { word: 'Swift', key: 'tempo', top: 0.04, slots: 'w' },
  { word: 'Windswept', key: 'e4', top: 0.12, slots: 'hkgw' }, { word: 'Stoneforged', key: 'e5', top: 0.12, slots: 'hkgw' }, { word: 'Tidal', key: 'e6', top: 0.12, slots: 'hkgw' }, { word: 'Radiant', key: 'e7', top: 0.12, slots: 'hkgw' }, { word: 'Venomous', key: 'e8', top: 0.12, slots: 'hkgw' },
];
/** What makes a legendary piece one: a rule from the trees, open to everyone. */
export interface Power { of: string; rule: Rule; text: string }
export const POWERS: readonly Power[] = [
  { of: 'the Last Ember', rule: 'kindled', text: 'Weapon hits on burning creatures do 15% more damage' }, { of: 'Ill Weather', rule: 'hex', text: 'Weapons do 18% more to creatures that burn, or are slowed, held or frozen' }, { of: 'the Hungry Edge', rule: 'hungry', text: 'Critical weapon hits bring your spells back 0.4 seconds sooner' },
  { of: 'the Open Hand', rule: 'open', text: 'Dazed creatures take 20% more damage from you' }, { of: 'First Frost', rule: 'snap', text: 'Weapon hits on frozen creatures are always critical' }, { of: 'Deep Roots', rule: 'green', text: 'Weapon hits on creatures held by roots return 1% of your health' },
  { of: 'the Standing Stone', rule: 'stone', text: 'You take 15% less damage while attacking or charging' }, { of: 'the Second Breath', rule: 'breath', text: 'After casting a spell, weapons do 15% more damage for 4 seconds' }, { of: 'the Winter Gate', rule: 'cold', text: 'Parrying gives you a ward worth 12% of your health' },
  { of: 'the Warm Hearth', rule: 'hearth', text: 'Out of a fight, health returns twice as fast and starts sooner' }, { of: 'Changing Hands', rule: 'fresh', text: 'After changing weapons, your next hit within 2 seconds does 40% more damage' }, { of: 'Two Voices', rule: 'twin', text: 'A spell costs half as much if your last one was of another element' },
  { of: 'the Long Road', rule: 'deft', text: 'Makes your defensive move stronger, as the tree does' }, { of: 'the Old Song', rule: 'deep', text: 'Makes your combo stronger, as the tree does' },
];
/** Gems come in three grades. Three of one grade make one of the next. */
export const GEMS: readonly { name: string; key: string; by: [number, number, number] }[] = [
  { name: 'Carnelian', key: 'dmg', by: [0.015, 0.025, 0.045] }, { name: 'Moss Agate', key: 'hp', by: [0.015, 0.025, 0.045] }, { name: 'Moonstone', key: 'spl', by: [0.02, 0.035, 0.06] }, { name: 'Cat\'s Eye', key: 'crit', by: [0.008, 0.014, 0.024] }, { name: 'Slate Opal', key: 'def', by: [0.02, 0.035, 0.06] },
];
export const GRADES = ['Rough', 'Clear', 'Flawless'] as const, gemName = (g: number) => `${GRADES[g % 3]} ${GEMS[Math.floor(g / 3)].name}`;
/** What a hero carries besides items: three materials, every gem in every grade, then the charms for taming. */
export const STUFF = ['Scraps', 'Amber', 'Starmetal', ...GEMS.flatMap((_, k) => [0, 1, 2].map(g => gemName(k * 3 + g))), 'Simple Charm', 'Fine Charm', 'Grand Charm', 'Saddle'] as const;
export const GEM0 = 3, CHARM0 = GEM0 + GEMS.length * 3, SADDLE = CHARM0 + 3, MOST = 9999, noStuff = (): number[] => STUFF.map(() => 0);
/** Three materials, in the order of STUFF. */
export type Cost = readonly [scraps: number, amber: number, starmetal: number];
// ---- what an item is worth
export const POWER_OF = [1, 1.15, 1.35, 1.6, 1.9, 2.3] as const;
const BONUS_COUNT = [0, 1, 2, 3, 3, 4], WEIGHTS = [50, 28, 14, 6, 1.8, 0.35], SLOT_LETTER = 'hckgfw';
/** How much of its best an item of a level gives. */
export const reachOf = (lv: number) => 0.4 + 0.6 * (lv - 1) / (HIGHEST - 1);
export const baseOf = (it: Item) => BASES[it.b], slotOf = (it: Item) => BASES[it.b].slot, weaponIn = (it: Item) => BASES[it.b].weapon;
export const socketsMost = (it: Item) => slotOf(it) === HANDS || slotOf(it) === 1 ? 2 : 1;
const keyOn = (key: string, w: number) => key === 'own' ? 'w' + w : key === 'edge' ? 'c' + w : key === 'tempo' ? 'p' + w : key;
/** One bonus as a number. Attributes are whole. */
export function bonusOf(it: Item, n: number): [key: string, value: number] { const [id, roll] = it.a[n], q = BONUSES[id], v = q.top * (0.6 + 0.4 * roll / 100) * reachOf(it.lv); return [keyOn(q.key, weaponIn(it)), q.key[0] === 'a' && q.top > 1 ? Math.max(1, Math.round(v)) : v]; }
export const baseFx = (it: Item): Fx => Object.fromEntries(Object.entries(baseOf(it).fx).map(([k, v]) => [k, v * reachOf(it.lv) * POWER_OF[it.r] * (1 + 0.08 * it.u)]));
const memo = new WeakMap<Item, Fx>();
/** Everything an item adds up to, in the same terms as the tree. */
export function fxOf(it: Item): Fx { let f = memo.get(it); if (f) return f; f = { ...baseFx(it) }; const add = (k: string, v: number) => { f![k] = (f![k] ?? 0) + v; }; it.a.forEach((_, n) => add(...bonusOf(it, n))); for (const g of it.g) if (g >= 0) { const G = GEMS[Math.floor(g / 3)]; add(G.key, G.by[g % 3]); } memo.set(it, f); return f; }
/** The strongest elemental affix on a weapon; a plain or non-elemental item is neutral. */
export function weaponElement(it: Item | null | undefined): number { if (!it || weaponIn(it) < 0) return -1; const f = fxOf(it); let best = -1, power = 0; for (let i=0; i<ELEMENTS.length; i++) if ((f['e'+i] ?? 0) > power) { best = i; power = f['e'+i]; } return best; }
export const nameOf = (it: Item) => (it.p >= 0 ? `${baseOf(it).name} of ${POWERS[it.p].of}` : it.a.length ? `${BONUSES[it.a[0][0]].word} ${baseOf(it).name}` : baseOf(it).name) + (it.u ? ` +${it.u}` : '');
// ---- making them
export type Dice = () => number;
const pick = (w: readonly number[], d: Dice) => { let n = d() * w.reduce((a, b) => a + b, 0); for (let i = 0; i < w.length; i++) if ((n -= w[i]) < 0) return i; return w.length - 1; };
const roll = (d: Dice) => Math.floor(d() * 101);
function bonuses(b: number, count: number, d: Dice): Item['a'] {
  const letter = SLOT_LETTER[BASES[b].slot], open = BONUSES.map((_, i) => i).filter(i => BONUSES[i].slots.includes(letter) && !(BONUSES[i].key === 'spl' && BASES[b].weapon >= 0 && WEAPONS[BASES[b].weapon].way !== 'magic')), out: Item['a'] = [];
  // Add Poison within the existing elemental share rather than diluting every non-elemental affix.
  const poison = BONUSES.findIndex(q => q.key === 'e8'), place = open.indexOf(poison); let venom = place >= 0; if (venom) open.splice(place, 1);
  while (out.length < count && open.length) { const x = d() * open.length, i = Math.floor(x), id = open[i]; if (venom && /^e\d$/.test(BONUSES[id].key) && x - i < 1 / ELEMENTS.length) { out.push([poison, roll(d)]); venom = false; } else out.push([open.splice(i, 1)[0], roll(d)]); }
  if (venom && out.length < count) out.push([poison, roll(d)]);
  return out;
}
export function make(b: number, r: number, lv: number, d: Dice): Item {
  const it: Item = { i: 0, b, r, lv: Math.min(HIGHEST, Math.max(1, lv)), a: bonuses(b, BONUS_COUNT[r], d), g: [], u: 0, p: r >= 4 ? Math.floor(d() * POWERS.length) : -1 }, most = socketsMost(it);
  return { ...it, g: Array.from({ length: Math.min(most, r === 5 ? most : Math.floor(d() * (r / 2 + 0.6))) }, () => -1) };
}
/** Rarity of something found. luck lifts everything from rare upwards. The best finds wait until a hero has some road behind them. */
export const rarity = (d: Dice, lv: number, luck = 0, least = 0) => pick(WEIGHTS.map((w, r) => r < least || (r === 4 && lv < 8) || (r === 5 && lv < 20) ? 0 : r >= 2 ? w * (1 + luck) : w), d);
/** Something for a hero to use. A weapon is mostly of a kind they carry, and now and then of another, so there is always something new to try. */
export function find(carried: readonly number[], lv: number, d: Dice, luck = 0, least = 0): Item {
  const r = rarity(d, lv, luck, least); if (d() < 0.68) return make(Math.floor(d() * ARMOUR), r, lv, d);
  const from = d() < OTHERS ? WEAPONS.map((_, i) => i).filter(w => !carried.includes(w)) : carried; return make(baseOfWeapon(from[Math.floor(d() * from.length)]), r, lv, d);
}
/** How many of the weapons found are of a kind the hero does not carry. */
export const OTHERS = 0.25;
/** What suits each way of growing, by the keys of BONUSES: an even hero first, then one for each attribute. */
const SUITS: readonly (readonly string[])[] = [['a0', 'a1', 'a2', 'dmg', 'spl', 'hp', 'cd'], ['a0', 'a4', 'poi', 'dmg', 'hp', 'cdm', 'e1'], ['a1', 'crit', 'pace', 'shot', 'dmg', 'dodge', 'sta', 'e0'], ['a2', 'spl', 'cd', 'cost', 'reg', 'mp', 'heal', 'e2'], ['a3', 'crit', 'cdm', 'pace', 'dodge', 'a1', 'e3'], ['a4', 'def', 'hp', 'block', 'a0', 'poi', 'heal']];
/** A piece of the Ringwrought set, always epic or better, with only bonuses that suit how the hero has grown. k: 0 for evenly, else the strongest attribute plus one. */
export function piece(k: number, slot: number, lv: number, d: Dice): Item {
  const it = make(ringwrought(slot), d() < 0.12 ? 4 : 3, lv, d), like = SUITS[Math.max(0, k)], open = BONUSES.map((_, i) => i).filter(i => BONUSES[i].slots.includes(SLOT_LETTER[slot]) && like.includes(BONUSES[i].key)), a: Item['a'] = [];
  while (a.length < it.a.length && open.length) a.push([open.splice(Math.floor(d() * open.length), 1)[0], roll(d)]); return { ...it, a: [...a, ...it.a.filter(q => !a.some(o => o[0] === q[0]))].slice(0, it.a.length) };
}
/** Something good from a chest or a boss. */
export const reward = (carried: readonly number[], lv: number, d: Dice) => find(carried, lv, d, 0.5, 2);
/** How many pieces of a found make someone wears. */
export const wornOf = (g: readonly (Item | null)[], make: number) => g.reduce((n, it) => n + (it && BASES[it.b].make === make ? 1 : 0), 0);
/** How often a defeated creature leaves something. rich: it was of the tougher kinds. */
export const DROP = { item: 0.13, scraps: 0.35, amber: 0.04, starmetal: 0.003, gem: 0.03, rich: 2 };
/** more: how much more often than usual, from the tree. */
export function stuffFrom(d: Dice, rich: boolean, more = 1): [at: number, n: number][] {
  const k = (rich ? DROP.rich : 1) * more, out: [number, number][] = []; if (d() < DROP.scraps * k) out.push([0, 1 + Math.floor(d() * 3)]); if (d() < DROP.amber * k) out.push([1, 1]); if (d() < DROP.starmetal * k) out.push([2, 1]); if (d() < DROP.gem * k) out.push([GEM0 + Math.floor(d() * GEMS.length) * 3, 1]); return out;
}
// ---- crafting
export const SALVAGE: readonly Cost[] = [[2, 0, 0], [4, 0, 0], [6, 1, 0], [8, 3, 0], [10, 6, 1], [14, 10, 3]];
export const FORGE: readonly { name: string; text: string; cost: Cost; odds: number[] }[] = [
  { name: 'Plain', text: 'Up to rare', cost: [20, 0, 0], odds: [40, 45, 15, 0, 0, 0] }, { name: 'Fine', text: 'Rare or better', cost: [40, 6, 0], odds: [0, 0, 76, 22, 2, 0] }, { name: 'Master', text: 'Epic or better', cost: [80, 20, 3], odds: [0, 0, 0, 62, 34, 4] },
];
export const improveCost = (it: Item): Cost => [6 + 4 * it.u + 3 * it.r, it.r >= 2 ? 1 + it.u : 0, it.r >= 4 && it.u >= 3 ? 1 : 0];
/** Brings an older favourite up to a level. */
export const renewCost = (it: Item, lv: number): Cost => [4 + 2 * Math.max(0, lv - it.lv), it.r, 0];
export const rerollCost = (it: Item): Cost => [10, [0, 1, 2, 4, 6, 10][it.r], 0], DRILL: Cost = [20, 5, 0];
export const affords = (m: readonly number[], c: Cost) => c.every((n, i) => m[i] >= n);
export const pay = (m: readonly number[], c: Cost, sign = -1) => m.map((n, i) => i < 3 ? Math.min(MOST, n + sign * c[i]) : n);
export const forge = (b: number, grade: number, lv: number, d: Dice) => make(b, pick(FORGE[grade].odds.map((o, r) => (r === 4 && lv < 8) || (r === 5 && lv < 20) ? 0 : o), d), lv, d);
export const reroll = (it: Item, d: Dice): Item => ({ ...it, a: bonuses(it.b, it.a.length, d) });
/** What salvaging gives back: materials, and any gems that were set. */
export const salvaged = (m: readonly number[], it: Item) => { const n = pay(m, SALVAGE[it.r], 1); for (const g of it.g) if (g >= 0) n[GEM0 + g] = Math.min(MOST, n[GEM0 + g] + 1); return n; };
/** What can be forged: every weapon, and all armour but the found makes. */
export const canForge = (b: unknown): b is number => Number.isInteger(b) && Boolean(BASES[b as number]) && (BASES[b as number].weapon >= 0 || BASES[b as number].make < MAKES.length);
// ---- reading
const whole = (v: unknown, lo: number, hi: number): v is number => Number.isInteger(v) && (v as number) >= lo && (v as number) <= hi;
/** Untrusted data becomes an item that the rules could have made, or null. */
export function readItem(raw: unknown): Item | null {
  if (!raw || typeof raw !== 'object') return null; const { i, b, r, lv, a, g, u, p, k } = raw as Record<string, unknown>; if (!whole(b, 0, BASES.length - 1) || !whole(r, 0, 5) || !whole(lv, 1, HIGHEST)) return null;
  const letter = SLOT_LETTER[BASES[b].slot], seen = new Set<number>(), ok = (Array.isArray(a) ? a : []).filter((q): q is [number, number] => Array.isArray(q) && whole(q[0], 0, BONUSES.length - 1) && whole(q[1], 0, 100) && BONUSES[q[0]].slots.includes(letter) && !seen.has(q[0]) && Boolean(seen.add(q[0]))).slice(0, BONUS_COUNT[r]).map((q): [number, number] => [q[0], q[1]]);
  const it: Item = { i: whole(i, 1, 1e9) ? i : 0, b, r, lv, a: ok, g: [], u: whole(u, 0, BETTER) ? u : 0, p: r >= 4 ? whole(p, 0, POWERS.length - 1) ? p : 0 : -1, ...(k === 1 ? { k } : {}) };
  return { ...it, g: (Array.isArray(g) ? g : []).slice(0, socketsMost(it)).map(v => whole(v, 0, GEMS.length * 3 - 1) ? v : -1) };
}
export const readStuff = (raw: unknown) => STUFF.map((_, i) => { const v = Array.isArray(raw) ? raw[i] : 0; return whole(v, 0, MOST) ? v : 0; });
// ---- how a hero in gear looks, in one number: five pieces, each 0 for nothing or make and rarity
export const PIECES = 31;
export const pieceOf = (it: Item | null) => it ? 1 + BASES[it.b].make * 6 + it.r : 0;
export const packWorn = (g: readonly (Item | null)[], bare: boolean) => { let n = 0; for (let s = 4; s >= 0; s--) n = n * PIECES + (s === 0 && bare ? 0 : pieceOf(g[s] ?? null)); return n; };
export const readWorn = (n: number): { make: number; r: number }[] => Array.from({ length: 5 }, () => { const c = n % PIECES; n = Math.floor(n / PIECES); return c ? { make: Math.floor((c - 1) / 6), r: (c - 1) % 6 } : { make: -1, r: 0 }; });
