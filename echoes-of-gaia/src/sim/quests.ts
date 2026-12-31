// What there is to do, step by step. The words are in src/tale/quests.ts, in the same order.
// Quests, their steps and the elders are saved by their place in these lists: only append.
import { LANDMARKS, type Biome } from './atlas.ts'; import { hash } from './noise.ts'; import { BRANNOC, DOSS, HETTIE, ISMERE, JUNO, NETTIE, ODA, ORRIN, PELLAM, QUILL, TOBIAH, WREN, YRSA } from './folk.ts';
/** Something done rather than fought or read. move: the style's own move, during a fight. */
export type Deed = 'way' | 'forge' | 'improve' | 'saddle' | 'steed' | 'pet' | 'hollow' | 'gallop' | 'move' | 'gem';
export type Step =
  | { k: 'talk'; who: number; /** Answers to choose from. */ picks?: number }
  | { k: 'bring'; who: number; /** Place in STUFF, and how many. */ at: number; n: number }
  | { k: 'go'; at: number }
  | { k: 'look'; /** Landmark, and the spot from its middle. */ at: number; x: number; y: number; night?: boolean; picks?: number }
  | { k: 'beat'; n: number; kind?: Biome; night?: boolean; /** Only creatures that resist something. */ rare?: boolean; /** Where the marker points. */ by?: number }
  | { k: 'do'; what: Deed; n: number; by?: number }
  | { k: 'foe'; foe: number };
/** min: worth this many minutes of ordinary play. find: a piece of gear, of this rarity at least. */
export interface Gain { min: number; stuff?: readonly (readonly [at: number, n: number])[]; find?: number }
export interface Quest { /** Chapter, or 0 for a side quest and -1 for a style's own. */ ch: number; lv: number; /** Quests that have to be finished first. */ needs: readonly number[]; /** Who offers it. Main quests begin by themselves. */ by?: number; /** The style it teaches, asked of anyone who knows it. */ cls?: number; steps: readonly Step[]; gain: Gain }
const talk = (who: number, picks?: number): Step => ({ k: 'talk', who, ...(picks ? { picks } : {}) }), go = (at: number): Step => ({ k: 'go', at }), look = (at: number, x: number, y: number, more: { night?: boolean; picks?: number } = {}): Step => ({ k: 'look', at, x, y, ...more });
const beat = (n: number, more: { kind?: Biome; night?: boolean; rare?: boolean; by?: number } = {}): Step => ({ k: 'beat', n, ...more }), act = (what: Deed, n = 1, by?: number): Step => ({ k: 'do', what, n, ...(by === undefined ? {} : { by }) }), foe = (n: number): Step => ({ k: 'foe', foe: n });
export const QUESTS: readonly Quest[] = [
  // ---- chapter 1: The Quiet Morning
  { ch: 1, lv: 1, needs: [], steps: [talk(QUILL), act('way', 1, 0), talk(ODA), beat(3), talk(ODA)], gain: { min: 3, stuff: [[0, 20]] } },
  { ch: 1, lv: 1, needs: [0], steps: [act('forge', 1, 0), talk(ODA), beat(5), talk(BRANNOC)], gain: { min: 4, stuff: [[0, 10], [1, 2]] } },
  { ch: 1, lv: 2, needs: [1], steps: [talk(QUILL), talk(TOBIAH), look(1, 1, 5), beat(6, { by: 1 }), talk(TOBIAH)], gain: { min: 5, stuff: [[0, 12], [1, 3]] } },
  { ch: 1, lv: 3, needs: [2], steps: [talk(QUILL), go(2), look(2, 0, 3), talk(BRANNOC, 2)], gain: { min: 5, stuff: [[18, 1], [1, 3]] } },
  { ch: 1, lv: 4, needs: [3], steps: [talk(QUILL, 2), foe(0), look(2, 12, 10), talk(QUILL)], gain: { min: 8, stuff: [[0, 20], [1, 6], [2, 1]], find: 2 } },
  // ---- chapter 2: What the Fire Kept
  { ch: 2, lv: 6, needs: [4], steps: [go(3), talk(ISMERE), beat(6, { by: 3 }), talk(ORRIN)], gain: { min: 14, stuff: [[0, 16], [1, 6]] } },
  { ch: 2, lv: 7, needs: [5], steps: [talk(ORRIN), look(5, 0, 4), talk(ORRIN, 2)], gain: { min: 14, stuff: [[1, 8], [19, 1]] } },
  { ch: 2, lv: 8, needs: [6], steps: [talk(ISMERE), go(4), look(4, 0, 0), beat(6, { by: 4 }), talk(ISMERE)], gain: { min: 16, stuff: [[0, 20], [1, 8]] } },
  { ch: 2, lv: 9, needs: [7], steps: [foe(1), look(4, -9, -22), talk(ISMERE, 2)], gain: { min: 20, stuff: [[1, 10], [2, 2]], find: 3 } },
  // ---- chapter 3: The Hushed Stones
  { ch: 3, lv: 8, needs: [4], steps: [go(6), talk(YRSA), beat(6, { by: 6 }), talk(YRSA)], gain: { min: 14, stuff: [[0, 16], [1, 6]] } },
  { ch: 3, lv: 9, needs: [9], steps: [go(8), look(8, 2, 2), talk(YRSA)], gain: { min: 14, stuff: [[1, 8], [19, 1]] } },
  { ch: 3, lv: 9, needs: [10], steps: [go(7), look(7, 0, -6), look(7, 5, 0), look(7, -5, 0), talk(QUILL, 2)], gain: { min: 16, stuff: [[0, 20], [1, 8]] } },
  { ch: 3, lv: 10, needs: [11], steps: [talk(YRSA), foe(2), look(7, 24, 19), talk(YRSA)], gain: { min: 20, stuff: [[1, 10], [2, 2]], find: 3 } },
  // ---- chapter 4: Lights Under Water
  { ch: 4, lv: 8, needs: [4], steps: [go(9), talk(PELLAM), beat(6, { by: 9 }), talk(NETTIE)], gain: { min: 14, stuff: [[0, 16], [1, 6]] } },
  { ch: 4, lv: 9, needs: [13], steps: [go(10), look(10, 0, 0, { night: true }), talk(PELLAM)], gain: { min: 14, stuff: [[1, 8], [19, 1]] } },
  { ch: 4, lv: 9, needs: [14], steps: [go(11), look(11, 0, 4), talk(PELLAM, 2)], gain: { min: 16, stuff: [[0, 20], [1, 8]] } },
  { ch: 4, lv: 10, needs: [15], steps: [talk(PELLAM), foe(3), look(10, 29, -9), talk(PELLAM)], gain: { min: 20, stuff: [[1, 10], [2, 2]], find: 3 } },
  // ---- chapter 5: The Last Verse
  { ch: 5, lv: 12, needs: [8, 12, 16], steps: [talk(QUILL), talk(WREN), look(12, 0, 7), talk(WREN)], gain: { min: 16, stuff: [[0, 24], [1, 8]] } },
  { ch: 5, lv: 13, needs: [17], steps: [go(14), look(14, 0, 0), talk(QUILL), talk(ODA)], gain: { min: 20, stuff: [[1, 12], [20, 1]] } },
  { ch: 5, lv: 14, needs: [18], steps: [talk(WREN), foe(4), look(13, 16, -22)], gain: { min: 25, stuff: [[1, 12], [2, 3]], find: 3 } },
  { ch: 5, lv: 14, needs: [19], steps: [look(0, 1.6, -4.7, { picks: 3 }), talk(QUILL), talk(ODA)], gain: { min: 30, stuff: [[1, 20], [2, 5]], find: 4 } },
  // ---- side quests
  { ch: 0, lv: 2, by: BRANNOC, needs: [0], steps: [act('steed'), talk(BRANNOC)], gain: { min: 4, stuff: [[1, 4], [18, 1]] } },
  { ch: 0, lv: 2, by: ODA, needs: [21], steps: [act('saddle'), talk(ODA)], gain: { min: 3, stuff: [[0, 12], [1, 2]] } },
  { ch: 0, lv: 4, by: BRANNOC, needs: [3], steps: [act('pet'), talk(BRANNOC)], gain: { min: 8, stuff: [[19, 1], [1, 5]] } },
  { ch: 0, lv: 1, by: JUNO, needs: [], steps: [beat(4, { kind: 'meadow' }), talk(JUNO)], gain: { min: 2, stuff: [[0, 8]] } },
  { ch: 0, lv: 1, by: HETTIE, needs: [0], steps: [talk(TOBIAH), talk(HETTIE)], gain: { min: 3, stuff: [[0, 10], [1, 1]] } },
  { ch: 0, lv: 3, by: TOBIAH, needs: [2], steps: [look(1, -5, -6, { night: true }), beat(4, { by: 1 }), talk(TOBIAH)], gain: { min: 5, stuff: [[0, 10], [1, 3]] } },
  { ch: 0, lv: 6, by: ODA, needs: [4], steps: [beat(3, { rare: true }), talk(ODA)], gain: { min: 8, stuff: [[0, 24], [1, 4]] } },
  { ch: 0, lv: 6, by: ORRIN, needs: [5], steps: [{ k: 'bring', who: ORRIN, at: 1, n: 8 }], gain: { min: 4, stuff: [[2, 1], [1, 3]] } },
  { ch: 0, lv: 7, by: ISMERE, needs: [5], steps: [beat(5, { night: true, by: 3 }), talk(ISMERE)], gain: { min: 9, stuff: [[1, 6], [0, 12]] } },
  { ch: 0, lv: 8, by: YRSA, needs: [9], steps: [go(7), beat(5, { kind: 'frost', by: 7 }), talk(YRSA)], gain: { min: 9, stuff: [[1, 6], [0, 12]] } },
  { ch: 0, lv: 6, by: NETTIE, needs: [], steps: [act('gem'), talk(NETTIE)], gain: { min: 5, stuff: [[9, 1], [1, 3]] } },
  { ch: 0, lv: 7, by: PELLAM, needs: [13], steps: [talk(HETTIE), talk(PELLAM)], gain: { min: 8, stuff: [[1, 6], [2, 1]] } },
  { ch: 0, lv: 9, by: WREN, needs: [], steps: [{ k: 'bring', who: WREN, at: 0, n: 40 }, talk(DOSS)], gain: { min: 7, stuff: [[2, 2]] } },
  { ch: 0, lv: 10, by: DOSS, needs: [], steps: [look(12, -6, 6, { night: true }), beat(5, { by: 12 }), talk(DOSS)], gain: { min: 9, stuff: [[1, 8], [2, 1]] } },
  { ch: 0, lv: 3, by: JUNO, needs: [22], steps: [act('gallop', 20), talk(JUNO)], gain: { min: 4, stuff: [[3, 1], [0, 8]] } },
  // ---- one for each style
  { ch: -1, lv: 5, cls: 0, by: QUILL, needs: [1], steps: [act('move', 6), beat(5), talk(QUILL)], gain: { min: 8, stuff: [[1, 4]], find: 3 } },
  { ch: -1, lv: 5, cls: 1, by: ODA, needs: [1], steps: [act('move', 4), beat(5), talk(ODA)], gain: { min: 8, stuff: [[1, 4]], find: 3 } },
  { ch: -1, lv: 5, cls: 2, by: BRANNOC, needs: [1], steps: [act('move', 6), beat(5), talk(BRANNOC)], gain: { min: 8, stuff: [[1, 4]], find: 3 } },
  { ch: -1, lv: 5, cls: 3, by: HETTIE, needs: [1], steps: [act('move', 6), beat(5), talk(HETTIE)], gain: { min: 8, stuff: [[1, 4]], find: 3 } },
  { ch: -1, lv: 5, cls: 4, by: JUNO, needs: [1], steps: [act('move', 6), beat(5), talk(JUNO)], gain: { min: 8, stuff: [[1, 4]], find: 3 } },
  { ch: -1, lv: 5, cls: 5, by: ODA, needs: [1], steps: [act('move', 6), beat(5), talk(ODA)], gain: { min: 8, stuff: [[1, 4]], find: 3 } },
  // ---- chapter 6: Something Answered
  { ch: 6, lv: 16, needs: [20], steps: [talk(ODA), look(0, 2048, 54), foe(5), talk(ODA)], gain: { min: 30, stuff: [[0, 40], [1, 12], [2, 3]], find: 3 } },
];
/** The last choice: quest, step, and what comes of it. 0 she sings, 1 she rests, 2 everyone carries the song. */
export const LAST = 20;
export const CHAPTERS = 6;
/** An elder: a creature that has grown old and large around a piece of the song. */
export interface Foe { kind: Biome; x: number; y: number; lv: number; /** Changes its shape as it weakens. */ shifts?: boolean; /** Has a floor, and ways of fighting, of its own. */ boss?: boolean }
export const FOES: readonly Foe[] = [
  { kind: 'meadow', x: -58, y: -74, lv: 5 }, { kind: 'amber', x: 291, y: -152, lv: 9 }, { kind: 'frost', x: -86, y: -296, lv: 10 }, { kind: 'fen', x: -291, y: -34, lv: 10 }, { kind: 'meadow', x: 216, y: 228, lv: 14, shifts: true },
  { kind: 'amber', x: 2048, y: -10, lv: 17, boss: true },
];
/** Elders and those they call have numbers of their own behind their chunk: 50 and up, ten for each. */
export const FOE_ID = 50; export const foeOf = (n: number) => n >= FOE_ID && n < 1000 ? Math.floor((n - FOE_ID) / 10) : -1;
export const needOf = (s: Step) => s.k === 'beat' || s.k === 'do' ? s.n : 1;
/** Where a look step has to be done. */
export const spotOf = (s: Extract<Step, { k: 'look' }>) => ({ x: LANDMARKS[s.at].x + s.x, y: LANDMARKS[s.at].y + s.y });
/** How close one has to stand to an echo to hear it. */
export const HEAR = 2;

// ---- notice boards: three small jobs at each camp, different every day and the same for everyone
export const BOARDS: readonly { at: number; x: number; y: number; lv: number; kind: Biome; near: readonly [number, number] }[] = ([[0, -3.2, 4.6, 1, 'meadow', [1, 2]], [1, -3, 4.4, 3, 'meadow', [0, 2]], [3, -4.4, 3, 8, 'amber', [4, 5]], [6, -5.4, 0.4, 8, 'frost', [7, 8]], [9, -4.4, 4.4, 8, 'fen', [10, 11]], [12, -4.4, 4.4, 10, 'meadow', [13, 14]]] as const).map(([at, x, y, lv, kind, near]) => ({ at, kind, x: LANDMARKS[at].x + x, y: LANDMARKS[at].y + y, lv, near }));
/** Jobs are quests with numbers from here up: the day, the board and the place on it. */
export const JOBS = 1000; const EACH = BOARDS.length * 3;
export const PLACE_JOBS = (id: number) => ({ day: Math.floor((id - JOBS) / EACH), board: Math.floor((id - JOBS) % EACH / 3), slot: (id - JOBS) % 3, at: BOARDS[Math.floor((id - JOBS) % EACH / 3)].at });
export const jobsAt = (board: number, day: number) => [0, 1, 2].map(n => JOBS + day * EACH + board * 3 + n);
const memo = new Map<number, Quest>();
function job(id: number): Quest {
  const { day, board, slot, at } = PLACE_JOBS(id), b = BOARDS[board], kind = b.kind, d = (n: number) => hash(day, board, n, 97), pay = Math.round(8 + b.lv), gain = (min: number, more: Gain['stuff'] = []): Gain => ({ min, stuff: [[0, pay], ...more] });
  const [s, g]: [Step, Gain] = slot === 0 ? [beat(5 + Math.floor(d(1) * 3), { kind, by: at }), gain(1.5, [[1, 1]])] : slot === 1 ? d(2) < 0.36 ? [beat(4, { night: true, by: at }), gain(2.5, [[1, 2]])] : d(2) < 0.6 && b.lv > 1 ? [beat(1, { rare: true, by: at }), gain(2, [[1, 2]])] : d(2) < 0.8 ? [act('improve'), gain(1.5, [[1, 1]])] : [act('forge'), gain(1.5, [[1, 1]])] : d(3) < 0.75 ? [go(b.near[Math.floor(d(4) * 2)]), gain(2, [[1, 2]])] : [act('gallop', 15), gain(1.5, [[1, 2]])];
  return { ch: 0, lv: b.lv, needs: [], steps: [s], gain: g };
}
/** Any quest or job by its number. */
export function questOf(id: number): Quest { if (id < JOBS) return QUESTS[id]; let q = memo.get(id); if (!q) { if (memo.size > 300) memo.clear(); memo.set(id, q = job(id)); } return q; }
