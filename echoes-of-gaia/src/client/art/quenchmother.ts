// The Quenchmother: the ladle that poured the first rings, still walking, still hot. A bell of iron on
// two stub feet, a crucible for a head, chains for hair, and hammers where hands would be.
import { Sculpt, mat, type Mat, type V3 } from './sculpt.ts';
export const MOTHER = { cell: 136, foot: 112, cols: 24, dirs: 5 };
export const MOTHER_ANIM = { idle: 6, move: 6, wind: 2, lunge: 4, stun: 2, raise: 2, tip: 2 } as const; export type MotherAnim = keyof typeof MOTHER_ANIM;
const START: Record<MotherAnim, number> = { idle: 0, move: 6, wind: 12, lunge: 14, stun: 18, raise: 20, tip: 22 };
export const motherCell = (a: MotherAnim, k: number, dir: number) => dir * MOTHER.cols + START[a] + k % MOTHER_ANIM[a];
const HOT = [mat('#5c1c1c #a8341c #e86a24 #ffa848'), mat('#3c1820 #74281e #b84a22 #e87c34'), mat('#ff8a30 #ffd070 #fffbe0', { glow: true })], COLD = [mat('#1c1a28 #363246 #565068 #84809a'), mat('#14121e #282434 #423c50 #645e76'), mat('#3c8cb0 #84d4ec #e0fcff', { glow: true })], BRASS = mat('#5c3420 #96602c #d09a40 #f8d47c'), CHAIN = mat('#2c2434 #544a5e #8a8094 #c8bccc'), VOID = mat('#120a14 #201020');
/** clad: still glowing. Otherwise cracked black by the water. */
export function sculptMother(a: MotherAnim, k: number, yaw: number, clad: boolean): Sculpt {
  const g = new Sculpt(MOTHER.cell, MOTHER.cell, MOTHER.cell / 2, MOTHER.foot).face(yaw), [body, deep, lit]: Mat[] = clad ? HOT : COLD, p = k / MOTHER_ANIM[a] * Math.PI * 2, s = Math.sin(p), c = Math.cos(p), step = a === 'move' ? Math.abs(s) * 2.4 : 0, breathe = a === 'idle' ? s * 0.8 : 0;
  const lean = a === 'lunge' ? 9 : a === 'wind' ? -6 : a === 'tip' ? 3 : a === 'stun' ? (k ? 2 : -2) : 0, low = a === 'stun' ? 7 : a === 'wind' ? 3 : a === 'raise' ? -2 : 0, at = (x: number, f: number, z: number): V3 => [x, f + lean * z / 50, z - low * Math.min(1, z / 20) + step + breathe * z / 60], ring = (n: number, fn: (x: number, y: number, i: number) => void) => { for (let i = 0; i < n; i++) { const q = i / n * 6.2832; fn(Math.sin(q), Math.cos(q), i); } };
  for (const q of [1, -1]) g.next().limb([q * 9, a === 'move' ? c * q * 6 : 0, 4 + (a === 'move' ? Math.max(0, -s * q) * 4 : 0)], [q * 9, 6 + (a === 'move' ? c * q * 6 : 0), 4 + (a === 'move' ? Math.max(0, -s * q) * 4 : 0)], 6, 5.4, deep);
  // The bell, with a glowing hem and two iron hoops.
  g.next(); for (const [z, r] of [[9, 25], [13, 24], [17, 22.6], [21, 21], [25, 19.6], [29, 18.2], [33, 17], [37, 16]]) g.ball(at(0, 0, z), r, body, 7); g.next(); ring(60, (x, y) => g.ball(at(x * 24.4, y * 24.4, 7), 2.2, deep)); g.next(); ring(34, (x, y, i) => { if (i % 3) g.ball(at(x * 24, y * 24, 4.4), 1.3, lit); });
  for (const [z, r] of [[18, 22.9], [31, 18.2]]) { g.next(); ring(70, (x, y) => g.ball(at(x * r, y * r, z), 1.7, CHAIN)); g.next(); ring(10, (x, y) => g.ball(at(x * (r + 1.2), y * (r + 1.2), z), 1.8, BRASS)); }
  // An oven door in her front: three rings, and the fire behind them.
  g.next().ball(at(0, 18.4, 24), 7, VOID, 6); for (const [x, z] of [[-3.4, 22.4], [3.4, 22.4], [0, 27]]) { g.next(); ring(18, (u, v) => g.ball(at(x + u * 3.2, 24, z + v * 3.2), 1, lit)); }
  if (!clad) for (const [x, z, h] of [[-13, 27, 9], [12, 20, 11], [-8, 13, 7], [15, 33, 6]]) for (let i = 0; i < h; i++) g.dot(at(x + (i % 3) - 1, Math.sqrt(Math.max(0, 23 * 23 - x * x)) - z * 0.12, z - i), '#0a0810', i % 4 ? 1 : 3, 1);
  // Shoulders, and arms that end in hammers.
  const up = a === 'raise' ? 34 + k * 3 : a === 'lunge' ? -4 : a === 'tip' ? 26 : a === 'wind' ? 6 : a === 'stun' ? -10 : s * 1.5, out = a === 'raise' ? 13 : a === 'tip' ? 10 : 25;
  g.next().ball(at(0, 0, 41), 17, body, 8); for (const q of [1, -1]) { const sh = at(q * 17, 1, 42), el = at(q * (out + 4), a === 'lunge' ? 14 : 3, 35 + up * 0.5), ha = at(q * (out + (a === 'raise' ? -1 : a === 'tip' ? 0 : 3)), a === 'lunge' ? 26 : a === 'wind' ? -8 : 9, 24 + up * 1.15); g.next().ball(sh, 8, body, 7); g.next(); ring(16, (x, y) => g.ball([sh[0] + x * 7.6, sh[1] + y * 7.6, sh[2] - 2], 1.2, BRASS)); g.next().limb(sh, el, 5, 4.4, deep).limb(el, ha, 4.4, 4, deep); g.next().limb([ha[0], ha[1] - 7, ha[2]], [ha[0], ha[1] + 7, ha[2]], 7.4, 7.4, body); g.next().ball([ha[0], ha[1] + 12, ha[2]], 6.6, CHAIN, 6.6); g.next().ball([ha[0], ha[1] - 11, ha[2]], 5, CHAIN); }
  // The crucible: a bowl brimming with metal. It tips forward to pour.
  const tip = a === 'tip' ? 0.5 + k * 0.4 : a === 'lunge' ? 0.22 : a === 'stun' ? (k ? 0.2 : -0.2) : 0, H = (x: number, f: number, z: number): V3 => at(x, f * Math.cos(tip) + z * Math.sin(tip) + 2, 47 + z * Math.cos(tip) - f * Math.sin(tip));
  g.next(); for (const [z, r] of [[2, 9.4], [5, 11.6], [8, 13], [11, 14], [14, 14.6], [17, 15]]) g.ball(H(0, 0, z), r, body, 4.4); g.next(); ring(48, (x, y) => g.ball(H(x * 15, y * 15, 20), 2.2, BRASS)); g.next(); for (let i = 0; i < 40; i++) { const q = i * 2.4, r = Math.sqrt(i / 40) * 12.6; g.ball(H(Math.sin(q) * r, Math.cos(q) * r, 19.6 + Math.sin(p + i) * 0.7), 2.6, lit); }
  g.next().limb(H(-3.6, 15, 20), H(-2, 20, 19), 2, 1.5, BRASS).limb(H(3.6, 15, 20), H(2, 20, 19), 2, 1.5, BRASS); if (a === 'tip') g.next().limb(H(0, 18, 19), H(0, 25, 8), 2.6, 2.2, lit).limb(H(0, 25, 8), H(0, 26, -16), 2.2, 1.4, lit);
  for (const q of [1, -1]) { if (a === 'stun') { g.dot(H(q * 5, 14.6, 9), clad ? '#fff0a0' : '#9ce8f8', 6, 1, true); } else { g.dot(H(q * 5, 14.6, 9), '#120a14', 7, 6); g.dot(H(q * 5, 15.2, 8.6), clad ? '#fff0a0' : '#9ce8f8', 5, a === 'idle' || a === 'move' ? 3 : 4, true); g.dot(H(q * 5.4, 15.4, 12), '#120a14', 7, 2); } }
  for (const [q, n] of [[-1.9, 7], [-1.4, 9], [1.4, 9], [1.9, 7], [2.6, 10], [-2.6, 10], [3.14, 11]] as const) for (let i = 0; i < n; i++) g.next().ball(H(Math.sin(q) * (15.6 + (i % 2) * 0.8), Math.cos(q) * (15.6 + (i % 2) * 0.8) - Math.max(0, lean) * i * 0.12, 18 - i * 3), 1.7, CHAIN);
  return g;
}
