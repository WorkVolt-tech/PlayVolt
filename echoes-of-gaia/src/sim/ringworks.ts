// The Ringworks: the forge under Hearthhome, drawn by hand on a grid of its own, far out beyond the
// sea. It is part of the same world, so walking, fighting and drawing need no second set of rules.
// Shared state is one number, `gates`: a bit for each thing that has been pulled, lit, broken or beaten.
import type { Biome } from './atlas.ts'; import type { Prop, Tile } from './world.ts';
export const WX = 2000, WY = 0, WIDE = 96, TOP = -32, BOTTOM = 96;
/** Everything this far east lies underground. */
export const under = (x: number) => x > 1500;
export const GROUND = 2, WALL = 6;
/** What the floor is. well: water nobody can wade. slag: molten. pool: shallow, and cold. */
export type Floor = 'wall' | 'floor' | 'dais' | 'pool' | 'grate' | 'slag' | 'well';
const at = (x: number, y: number) => ({ x: WX + x, y: WY + y });
/** Bits of `gates`. */
export const BIT = { bellows: 1, trough: 2, slag: 4, loft: 8, short: 16, lamp: 32, cracked: 64, plates: 128, gong: 256, mother: 512, hall: 1024, rest: 2048, dry: 4096 } as const;   // dry: the first of four, one for each pool
const DRY = BIT.dry * 15; export const dryBit = (pool: number) => BIT.dry << pool;

// ---- the floor plan
type Box = readonly [x0: number, y0: number, x1: number, y1: number, k?: Floor];
const PLAN: readonly Box[] = [
  [40, 84, 55, 93], [46, 80, 49, 83],                                                         // the cold stair, and the way in
  [36, 66, 59, 79], [30, 71, 35, 74], [60, 71, 65, 74], [46, 62, 49, 65],                     // hall of moulds: west, east, and north to the ring hall
  [14, 64, 29, 79], [8, 70, 13, 73, 'well'], [2, 68, 7, 75], [21, 80, 22, 82], [14, 83, 29, 91],   // bellows room, with a room across the water and one behind a beam
  [66, 64, 83, 79], [73, 70, 76, 73, 'pool'], [73, 80, 75, 81], [68, 82, 79, 87],             // the trough, with a room behind a cracked wall
  [36, 44, 59, 61], [43, 49, 52, 56, 'dais'], [46, 40, 49, 43],                               // the ring hall
  [56, 90, 88, 92], [86, 50, 88, 92], [60, 50, 88, 52],                                       // the short way round
  [30, 52, 35, 55], [10, 44, 29, 59, 'slag'], [25, 50, 29, 57], [18, 52, 24, 54], [21, 52, 22, 54, 'grate'], [10, 48, 17, 56], [10, 44, 19, 47], [12, 50, 17, 50, 'grate'], [10, 50, 11, 50, 'grate'], [15, 41, 17, 43], [10, 32, 22, 40],   // the slag walk, with a room behind steam
  [60, 45, 65, 47], [66, 30, 83, 47], [74, 27, 75, 29], [68, 18, 81, 26],                     // the cooling loft, with a room behind a gong
  [36, 20, 59, 39], [36, 33, 59, 34, 'grate'], [45, 28, 50, 30, 'pool'], [36, 24, 59, 25, 'grate'], [46, 16, 49, 19],   // the proving hall
  [40, 6, 55, 15], [33, 12, 39, 14], [34, 10, 35, 11], [26, 3, 37, 9], [46, 2, 49, 5],        // the quiet forge, with a room behind two plates
  [34, -20, 61, 1], [34, -20, 36, -18, 'slag'], [59, -20, 61, -18, 'slag'], [34, -1, 36, 1, 'slag'], [59, -1, 61, 1, 'slag'], [38, -16, 40, -14, 'pool'], [55, -16, 57, -14, 'pool'], [38, -5, 40, -3, 'pool'], [55, -5, 57, -3, 'pool'],   // where she sleeps
];
const GRID: Floor[] = Array(WIDE * (BOTTOM - TOP)).fill('wall');
for (const [x0, y0, x1, y1, k = 'floor'] of PLAN) for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) GRID[(y - TOP) * WIDE + x] = k;
/** What lies at a spot in the world. Rock, wherever nothing was dug. */
export const floorAt = (x: number, y: number): Floor => { const i = Math.floor(x) - WX, j = Math.floor(y) - WY - TOP; return i < 0 || j < 0 || i >= WIDE || j >= BOTTOM - TOP ? 'wall' : GRID[j * WIDE + i]; };
const LEVEL: Record<Floor, number> = { wall: WALL, floor: GROUND, dais: GROUND + 1, pool: GROUND, grate: GROUND, slag: 0, well: 0 };
export function worksTile(x: number, y: number): Tile { const floor = floorAt(x, y); return { level: LEVEL[floor], biome: 'amber', path: floor !== 'wall', bridge: false, floor }; }

// ---- rooms, as people call them
export interface Hall { name: string; x0: number; y0: number; x1: number; y1: number; /** The way of moving that gets in. */ secret?: number }
export const HALLS: readonly Hall[] = [
  { name: 'The Cold Stair', x0: 40, y0: 80, x1: 55, y1: 93 }, { name: 'Hall of Moulds', x0: 36, y0: 66, x1: 59, y1: 79 }, { name: 'The Bellows', x0: 14, y0: 64, x1: 35, y1: 79 }, { name: 'The Trough', x0: 60, y0: 64, x1: 83, y1: 79 },
  { name: 'The Ring Hall', x0: 36, y0: 44, x1: 59, y1: 65 }, { name: 'The Slag Walk', x0: 10, y0: 44, x1: 35, y1: 59 }, { name: 'The Cooling Loft', x0: 60, y0: 30, x1: 83, y1: 47 }, { name: 'The Proving Hall', x0: 36, y0: 20, x1: 59, y1: 43 },
  { name: 'The Quiet Forge', x0: 33, y0: 6, x1: 55, y1: 19 }, { name: 'The Quenching Floor', x0: 34, y0: -20, x1: 61, y1: 5 },
  { name: 'Behind the Steam', x0: 10, y0: 32, x1: 22, y1: 43, secret: 0 }, { name: 'Behind the Gong', x0: 68, y0: 18, x1: 81, y1: 29, secret: 1 }, { name: 'Across the Well', x0: 2, y0: 68, x1: 7, y1: 75, secret: 2 }, { name: 'Between the Plates', x0: 26, y0: 3, x1: 37, y1: 11, secret: 3 }, { name: 'Under the Beam', x0: 14, y0: 80, x1: 29, y1: 91, secret: 4 }, { name: 'Behind the Crack', x0: 68, y0: 80, x1: 79, y1: 87, secret: 5 },
];
/** Which hall a spot belongs to, or -1. Secret rooms come first where they touch another. */
export const hallAt = (x: number, y: number) => { const i = Math.floor(x) - WX, j = Math.floor(y) - WY, inside = (h: Hall) => i >= h.x0 && i <= h.x1 && j >= h.y0 && j <= h.y1, s = HALLS.findIndex(h => h.secret !== undefined && inside(h)); return s >= 0 ? s : HALLS.findIndex(inside); };

// ---- ways in and out
/** The hatch behind the forge in Hearthhome. */
export const HATCH = { x: -10.2, y: 0.2 }, HATCH_OUT = { x: -11.4, y: 1.4 };
export const STAIR = at(48, 91.4), STAIR_IN = at(48, 89.6), LIFT = at(48, -18.6);
/** Two old lamps. Whoever falls wakes beside the furthest one that is lit. */
export const LAMPS = [{ bit: BIT.lamp, ...at(48, 59) }, { bit: BIT.rest, ...at(43, 8.5) }] as const;
export const wakeAt = (gates: number, seat = 0) => { const l = gates & BIT.rest ? LAMPS[1] : gates & BIT.lamp ? LAMPS[0] : STAIR_IN; return { x: l.x + (seat % 4 - 1.5) * 0.8, y: l.y + (l === STAIR_IN ? 0 : 1.5) }; };
/** Is there a lamp to wake by? */ export const lampLit = (gates: number) => Boolean(gates & (BIT.lamp | BIT.rest));
export const arrive = (seat = 0) => ({ x: STAIR_IN.x + (seat % 4 - 1.5) * 0.8, y: STAIR_IN.y });
export const leaveTo = (seat = 0) => ({ x: HATCH_OUT.x + (seat % 4 - 1.5) * 0.6, y: HATCH_OUT.y });

/** The first place to walk to on the way to a spot: the hatch or the stair, when it lies on the other level. */
export const wayTo = <T extends { x: number; y: number }>(from: { x: number }, to: T): T | { x: number; y: number } => under(from.x) === under(to.x) ? to : under(from.x) ? STAIR : HATCH;

// ---- things to use
/** A lever will not move while the packs that keep it stand. */
export interface Lever { bit: number; x: number; y: number; keepers: readonly number[] }
export const LEVERS: readonly Lever[] = [
  { bit: BIT.bellows, ...at(18, 66), keepers: [2, 3, 14] }, { bit: BIT.trough, ...at(80, 66), keepers: [4, 5, 15] }, { bit: BIT.slag, ...at(12, 46), keepers: [6, 7, 16] }, { bit: BIT.loft, ...at(81, 32), keepers: [8, 9, 10] }, { bit: BIT.short, ...at(57, 46), keepers: [] },
];
/** Chests, one opening each for every hero. secret: the move that leads there, by its place in MOVES (0: anything that rolls or dodges), or -1. */
export interface Coffer { x: number; y: number; secret: number }
export const COFFERS: readonly Coffer[] = [
  { ...at(16, 34), secret: 0 }, { ...at(74.5, 20), secret: 1 }, { ...at(4, 70), secret: 2 }, { ...at(31.5, 5), secret: 3 }, { ...at(21.5, 88), secret: 4 }, { ...at(73.5, 85), secret: 5 },
  { ...at(39, 68), secret: -1 }, { ...at(12, 54), secret: -1 }, { ...at(57, 22), secret: -1 },
];
/** Two plates, one back step apart. Both must be held down together. */
export const PLATES = [at(35.8, 13.4), at(38.2, 13.4)] as const, PLATE_R = 0.95;
/** It spits at whoever stands before it. Sent back, the shot rings the gong above. */
export const SPOUT = { ...at(70, 30.6), lane: 1.3, from: 32, to: 41, every: 130 };
export const GONG_R = 1.1;
export const POOLS = [at(39.5, -14.5), at(56.5, -14.5), at(39.5, -3.5), at(56.5, -3.5)] as const;
/** The pool of the quenching floor at a spot, or -1: other pools never run dry. */
export const poolAt = (x: number, y: number) => POOLS.findIndex(q => Math.abs(q.x - x) <= 1.5 && Math.abs(q.y - y) <= 1.5);
/** Is there cold water underfoot? */
export const wetAt = (x: number, y: number, gates: number) => { if (floorAt(x, y) !== 'pool') return false; const p = poolAt(x, y); return p < 0 || !(gates & dryBit(p)); };

// ---- what the use button would do, so the prompt and the rules always agree
export type FixtureKind = 'hatch' | 'stair' | 'lift' | 'lever' | 'coffer' | 'lamp';
export function fixtureAt(x: number, y: number, gates: number, opened: number): [kind: FixtureKind, n: number] | null {
  const near = (q: { x: number; y: number }, r = 2) => Math.hypot(q.x - x, q.y - y) < r; if (near(HATCH, 2.4)) return ['hatch', 0]; if (!under(x)) return null; if (near(STAIR, 2.2)) return ['stair', 0]; if (gates & BIT.mother && near(LIFT, 2.2)) return ['lift', 0];
  const l = LEVERS.findIndex(l => near(l) && !(gates & l.bit)); if (l >= 0) return ['lever', l]; const c = COFFERS.findIndex((c, i) => near(c) && !(opened & 1 << i)); if (c >= 0) return ['coffer', c]; const b = LAMPS.findIndex(b => near(b, 2.2)); return b >= 0 ? ['lamp', b] : null;
}

// ---- fire from below
/** Ticks: a whole turn, when the glow starts, when the fire comes, when it stops. */
export const VENT = { turn: 200, glow: 60, fire: 110, end: 160 };
/** 0: cold. Up to 1: glowing, about to blow. 2: burning. Neighbouring rows take turns. */
export function ventAt(x: number, y: number, tick: number) { const j = Math.floor(y) - WY, i = Math.floor(x) - WX, t = (tick + (j < 40 && j > 30 ? 0 : j <= 30 ? 100 : i > 17 ? 0 : 100)) % VENT.turn; return t < VENT.glow || t >= VENT.end ? 0 : t < VENT.fire ? (t - VENT.glow) / (VENT.fire - VENT.glow) : 2; }

// ---- who lives here
/** clad: wears hot iron, which cold water cracks. after: appears once that pack is beaten. */
export interface Keeper { kind: Biome; x: number; y: number; clad?: boolean }
export interface Pack { lv: number; after?: number; bit?: number; who: readonly Keeper[] }
const k = (kind: Biome, x: number, y: number, clad = false): Keeper => ({ kind, ...at(x, y), clad });
export const PACKS: readonly Pack[] = [
  // hall of moulds
  { lv: 15, who: [k('meadow', 46, 73), k('meadow', 50, 72), k('fen', 48, 69)] },
  { lv: 15, after: 0, who: [k('frost', 39, 76), k('frost', 40, 70), k('meadow', 57, 71), k('fen', 57, 77)] },
  // the bellows
  { lv: 15, who: [k('fen', 20, 68), k('fen', 25, 68), k('meadow', 22, 72)] },
  { lv: 15, after: 2, who: [k('frost', 17, 76), k('frost', 26, 76), k('frost', 21, 74), k('meadow', 21, 67, true)] },
  // the trough: one of the iron ones alone, with water close by
  { lv: 15, who: [k('amber', 80, 72, true)] },
  { lv: 16, after: 4, who: [k('amber', 69, 67, true), k('fen', 80, 77), k('meadow', 78, 67), k('meadow', 70, 76)] },
  // the slag walk
  { lv: 16, who: [k('fen', 14, 53), k('meadow', 15, 55, true), k('meadow', 14, 51)] },
  { lv: 16, who: [k('frost', 13, 45), k('frost', 17, 46), k('fen', 18.5, 45)] },
  // the cooling loft
  { lv: 16, who: [k('meadow', 72, 42), k('meadow', 77, 40, true), k('fen', 75, 36), k('meadow', 69, 38)] },
  { lv: 16, after: 8, who: [k('frost', 70, 36), k('frost', 79, 36), k('fen', 80, 44), k('fen', 69, 45)] },
  { lv: 17, after: 9, who: [k('amber', 75, 35), k('fen', 69, 44), k('meadow', 80, 41), k('amber', 72, 45)] },
  // the proving hall
  { lv: 17, bit: BIT.hall, who: [k('fen', 40, 37), k('fen', 55, 37), k('meadow', 48, 37)] },
  { lv: 17, bit: BIT.hall, who: [k('amber', 42, 29, true), k('amber', 54, 29, true), k('fen', 48, 27)] },
  { lv: 17, bit: BIT.hall, after: 12, who: [k('frost', 44, 22), k('frost', 52, 22), k('meadow', 48, 22, true), k('fen', 39, 22), k('meadow', 50, 30)] },
  // more of the bellows, the slag walk and the trough: they come last
  { lv: 16, after: 3, who: [k('amber', 21, 74), k('fen', 16, 67), k('fen', 27, 67), k('meadow', 26, 74)] },
  { lv: 16, after: 5, who: [k('frost', 70, 68), k('frost', 80, 68), k('amber', 70, 77, true), k('frost', 80, 77)] },
  { lv: 16, after: 7, who: [k('frost', 13, 55), k('meadow', 15, 54, true), k('meadow', 13, 47), k('fen', 18, 45)] },
];
/** Ids look like any other creature's: home chunk east, then the pack, then a number out of the elders' reach. */
export const KEEPER = 1000, keeperId = (pack: number, n: number) => `${WX / 16},${pack},${KEEPER + n}`;
export const keeperOf = (id: string): Keeper | undefined => { const [, p, n] = id.split(',').map(Number); return n >= KEEPER ? PACKS[p]?.who[n - KEEPER] : undefined; };
/** The floor she keeps to. */
export const inDen = (x: number, y: number) => x >= WX + 34 && x < WX + 62 && y >= WY - 20 && y < WY + 2;

// ---- walls and things that do not move
const gate = (x: number, y: number, hx: number, need: number, v = 0): Prop => ({ kind: 'gate', ...at(x, y), v, hx, hy: 0.35, gate: need });
export const GATES: readonly Prop[] = [
  gate(48, 64, 2, BIT.bellows | BIT.trough), gate(48, 42, 2, BIT.slag | BIT.loft), gate(48, 18, 2, BIT.hall), gate(87.5, 88, 1.5, BIT.short), gate(87.5, 55, 1.5, BIT.short),
  gate(74.5, 81, 1.5, BIT.cracked, 1), gate(35, 11, 1, BIT.plates), gate(75, 28.5, 1, BIT.gong),
];
export const STEAM: Prop = { kind: 'steam', ...at(16.5, 42), v: 0, hx: 1.5, hy: 0.3, steam: true }, BEAM: Prop = { kind: 'beam', ...at(22, 81), v: 0, hx: 1, hy: 0.35, low: 1 };
const mould = (x: number, y: number, v = 0): Prop => ({ kind: 'mould', ...at(x, y), v, hx: 0.9, hy: 0.5 }), post = (x: number, y: number, v = 0): Prop => ({ kind: 'pillar', ...at(x, y), v, r: 0.5 }), solid = (kind: Prop['kind'], q: { x: number; y: number }, hx: number, hy: number): Prop => ({ kind, x: q.x, y: q.y, v: 0, hx, hy });
export const FURNITURE: readonly Prop[] = [
  ...GATES, STEAM, BEAM, solid('stair', STAIR, 1.1, 0.6), ...LEVERS.map(l => solid('lever', l, 0.3, 0.2)), ...COFFERS.map(c => solid('coffer', c, 0.55, 0.3)), ...LAMPS.map(l => solid('brazier', l, 0.35, 0.3)), solid('spout', SPOUT, 0.7, 0.4),
  ...[[41, 69, 0], [54, 69, 1], [41, 74, 1], [54, 76, 0]].map(([x, y, v]) => mould(x, y, v)), ...[[69, 41], [80, 38]].map(([x, y]) => mould(x, y)),
  ...[[38.5, 46.5], [38.5, 58.5], [57.5, 58.5], [43, 87], [53, 87]].map(([x, y], v) => post(x, y, v % 4)),
  ...[[17, 71], [27, 71]].map(([x, y]): Prop => solid('bellows', at(x, y), 0.9, 0.6)), solid('greatring', at(48, 51.6), 1.5, 0.4), solid('forge', at(51.5, 8), 1.2, 0.6),
];
export const worksProps = (cx: number, cy: number): Prop[] => FURNITURE.filter(p => Math.floor(p.x / 16) === cx && Math.floor(p.y / 16) === cy);
export { DRY };
