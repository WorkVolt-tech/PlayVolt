// The people of the island: where each of them is at any hour, and what merchants trade. Where someone is follows
// from the shared clock alone, so it costs no messages and everyone in a room sees the same.
// Villagers are saved by their place in this list: only append.
import { LANDMARKS } from './atlas.ts'; import { hash } from './noise.ts'; import { CHARMS } from './kin.ts'; import { CHARM0, GEM0, HANDS, baseOfWeapon, make, rarity, type Cost, type Dice, type Item } from './items.ts'; import { CLASSES } from './classes.ts'; import { DAY, hourAt } from './time.ts';
/** What someone does while they stay in one place. */
export type Doing = 'idle' | 'work';
/** hour they set off, where to (from the middle of their landmark), where they look in eighths of a turn from south, going east, what they do there, and corners on the way. */
export type Stop = readonly [hour: number, x: number, y: number, face: number, doing: Doing, via?: readonly (readonly [number, number])[]];
export interface Folk { name: string; role: string; /** Landmark they live at. */ at: number; /** Steps a second, in tiles. */ pace: number; day: readonly Stop[]; /** Goods, for those who trade. */ trade?: Trade }
export interface Trade { /** Makes of armour, and whether there are weapons too. */ makes: readonly number[]; arms: number; pieces: number; charms: readonly number[]; gems: readonly number[]; /** Better finds than others have. */ luck: number; star: boolean }
export const ODA = 0, BRANNOC = 1, QUILL = 2, HETTIE = 3, JUNO = 4, TOBIAH = 5, ISMERE = 6, ORRIN = 7, YRSA = 8, PELLAM = 9, NETTIE = 10, WREN = 11, DOSS = 12;
const keeper = (x: number, y: number): readonly Stop[] => [[6, x, y, 0, 'work'], [13, x, y, 0, 'idle'], [15, x, y, 0, 'work'], [20, x, y, 0, 'idle']];
export const FOLK: readonly Folk[] = [
  { name: 'Oda Fennick', role: 'Smith', at: 0, pace: 1.5, day: [[6, -4.3, -0.5, 0, 'work'], [12, -1.1, 1.6, 1, 'idle'], [14, -4.3, -0.5, 0, 'work'], [20, -5.6, -2.7, 0, 'idle']] },
  { name: 'Brannoc Tull', role: 'Stablekeeper', at: 0, pace: 1.4, day: [[6, 1.7, 5.8, 1, 'work'], [12, 2, 1.9, 7, 'idle'], [14, 1.7, 5.8, 1, 'work'], [20, 2.1, 2.1, 7, 'idle']] },
  { name: 'Sister Quill', role: 'Collector of echoes', at: 0, pace: 1.1, day: [[6, -2.4, -5.7, 1, 'work'], [13, 2.7, -1.2, 7, 'idle'], [17, -2.4, -5.7, 1, 'work'], [22, -3.6, -6.4, 2, 'idle']] },
  { name: 'Hettie Crumb', role: 'Baker and trader', at: 0, pace: 1.3, day: keeper(-1.4, 7), trade: { makes: [3, 1], arms: 0, pieces: 3, charms: [0], gems: [0, 1], luck: 0, star: false } },
  { name: 'Juno Tull', role: 'Nine and a half', at: 0, pace: 3, day: [[6, 4.6, 5.2, 7, 'idle'], [8, 0.4, 3.4, 0, 'idle'], [9.5, -2.6, 3.3, 1, 'idle'], [11, 3.1, 3, 6, 'idle'], [12.5, 1.6, -3.6, 0, 'idle', [[3, -0.2]]], [15, -2.6, 3.3, 1, 'idle', [[-1.4, -1.5]]], [17, 0.6, 3.4, 0, 'idle'], [20, 3.2, 1.2, 6, 'idle']] },
  { name: 'Tobiah Reed', role: 'Last miller', at: 1, pace: 0.9, day: [[6, 2.6, 1.4, 6, 'work'], [12, -0.8, 1.6, 1, 'idle'], [15, 2.6, 1.4, 6, 'work'], [20, 1.7, 1.4, 6, 'idle']] },
  { name: 'Ismere Vay', role: 'Keeper of the long fire', at: 3, pace: 1.3, day: [[6, -1, 1.2, 1, 'idle'], [10, 1.2, -1.6, 0, 'work', [[-1, -0.6]]], [16, -1, 1.2, 1, 'idle', [[-1, -0.6]]], [21, 0.5, -0.9, 0, 'work', [[-1, -0.6]]]] },
  { name: 'Cask Orrin', role: 'Amber trader', at: 3, pace: 1, day: keeper(4, 2), trade: { makes: [2], arms: 2, pieces: 1, charms: [1], gems: [0], luck: 0.4, star: true } },
  { name: 'Yrsa Holt', role: 'Warden of the high snow', at: 6, pace: 1.4, day: keeper(3.4, -1.7), trade: { makes: [1, 2], arms: 0, pieces: 3, charms: [1], gems: [4, 1], luck: 0.3, star: false } },
  { name: 'Old Pellam', role: 'Ferryman, retired', at: 9, pace: 0.7, day: [[5, -3.6, 1.5, 6, 'work'], [11, -0.9, 1.5, 1, 'idle'], [17, -3.6, 1.5, 6, 'work']] },
  { name: 'Nettie Sallow', role: 'Lantern maker', at: 9, pace: 1.3, day: keeper(4, 2), trade: { makes: [0], arms: 1, pieces: 2, charms: [1], gems: [2, 3], luck: 0.4, star: false } },
  { name: 'Captain Wren Sabel', role: 'Captain without a ship', at: 12, pace: 1.5, day: [[6, -2.6, 0.9, 6, 'idle'], [11, 0.6, 2, 0, 'work', [[-1, 2]]], [16, -2.6, 0.9, 6, 'idle', [[-1, 2]]], [21, -0.8, 1.2, 1, 'idle']] },
  { name: 'Doss Merrow', role: "Ship's cook", at: 12, pace: 1.1, day: keeper(4, 2), trade: { makes: [3, 1], arms: 1, pieces: 2, charms: [2], gems: [0, 3], luck: 0.5, star: true } },
];
/** A market stall stands just south of everyone who trades. */
export const STALLS = FOLK.flatMap((f, i) => f.trade ? [{ who: i, x: LANDMARKS[f.at].x + f.day[0][1], y: LANDMARKS[f.at].y + f.day[0][2] + 1.05 }] : []);
/** How close one has to be to talk. Those behind a stall can be reached across it. */
export const TALK = 2.2;
export interface Whereabouts { x: number; y: number; fx: number; fy: number; walk: boolean; /** Tiles walked since setting off. */ gone: number; doing: Doing }
const paths = new Map<Stop, { p: (readonly [number, number])[]; len: number }>();
/** The way from the stop before. */
export function wayTo(f: Folk, n: number) { const to = f.day[n]; let w = paths.get(to); if (!w) { const from = f.day[(n + f.day.length - 1) % f.day.length], p = [[from[1], from[2]] as const, ...(to[5] ?? []), [to[1], to[2]] as const]; let len = 0; for (let i = 1; i < p.length; i++) len += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); paths.set(to, w = { p, len }); } return w; }
/** Where someone is at a moment of the shared clock. */
export function folkAt(i: number, clock: number): Whereabouts {
  const f = FOLK[i], l = LANDMARKS[f.at], h = hourAt(clock); let n = f.day.length - 1; for (let k = 0; k < f.day.length; k++) if (f.day[k][0] <= h) n = k; const s = f.day[n], { p, len } = wayTo(f, n), gone = (h - s[0] + 24) % 24 * DAY / 24 * f.pace;
  if (gone < len) { let d = gone; for (let k = 1; k < p.length; k++) { const dx = p[k][0] - p[k - 1][0], dy = p[k][1] - p[k - 1][1], q = Math.hypot(dx, dy); if (d < q) return { x: l.x + p[k - 1][0] + dx * d / q, y: l.y + p[k - 1][1] + dy * d / q, fx: dx / q, fy: dy / q, walk: true, gone, doing: 'idle' }; d -= q; } }
  const a = s[3] * Math.PI / 4; return { x: l.x + s[1], y: l.y + s[2], fx: Math.sin(a), fy: Math.cos(a), walk: false, gone: len, doing: s[4] };
}
/** The nearest villager in reach, or -1, and how far. */
export function folkNear(x: number, y: number, clock: number, reach = TALK): [who: number, far: number] {
  let who = -1, far = reach; for (let i = 0; i < FOLK.length; i++) { const l = LANDMARKS[FOLK[i].at]; if (Math.abs(l.x - x) > 16 || Math.abs(l.y - y) > 16) continue; const q = folkAt(i, clock), d = Math.hypot(q.x - x, q.y - y); if (d < far) { far = d; who = i; } } return [who, far];
}
// ---- trade
/** key: what it is remembered by once bought. 0: there is always more. */
export type Ware = { key: number; cost: Cost } & ({ at: number; n: number } | { item: Item });
const PRICE: readonly Cost[] = [[14, 0, 0], [24, 2, 0], [36, 8, 0], [60, 18, 2], [90, 32, 5], [120, 50, 9]];
/** Swaps of one material for another. Going round in a circle always loses. */
const SWAPS: readonly [at: number, n: number, cost: Cost][] = [[1, 1, [12, 0, 0]], [0, 8, [0, 1, 0]], [2, 1, [0, 16, 0]], [1, 10, [0, 0, 1]]];
/** What a merchant has today. Pieces suit the class and level of whoever asks, and change every day. */
export function waresOf(who: number, day: number, cls: number, lv: number): Ware[] {
  const t = FOLK[who]?.trade; if (!t) return []; const out: Ware[] = []; let k = 0; const d: Dice = () => hash(day * 64 + who, k++, cls * 7 + 3, 71), key = (n: number) => who * 16 + n + 1;
  for (let n = 0; n < t.pieces + t.arms; n++) { k = n * 40; const arm = n >= t.pieces, own = CLASSES[Math.max(0, cls)].weapons, b = arm ? baseOfWeapon(own[(day + n) % 3]) : Math.floor(d() * HANDS) * 4 + t.makes[Math.floor(d() * t.makes.length)], r = Math.min(4, rarity(d, lv, t.luck, 1)), item = { ...make(b, r, lv, d), i: -1 - n }; out.push({ key: key(n), cost: PRICE[r], item }); }
  t.gems.forEach((g, n) => { const fine = lv >= 12 ? 1 : 0; out.push({ key: key(6 + n), cost: fine ? [40, 10, 0] : [16, 3, 0], at: GEM0 + g * 3 + fine, n: 1 }); });
  for (const c of t.charms) { const q = CHARMS[c]; out.push({ key: key(9 + c), cost: q.cost.map(n => Math.ceil(n * 1.25)) as unknown as Cost, at: CHARM0 + c, n: 1 }); }
  for (const [at, n, cost] of SWAPS) if (t.star || (at !== 2 && !cost[2])) out.push({ key: 0, cost, at, n }); return out;
}
