// The party: four looks sharing one skeleton. Poses are plain functions of a phase, so animation can be
// tuned and tested without drawing anything. Sizes are in pixels, 24 to a world tile.
import { CHARGE, DODGE, type Act } from '../../sim/player.ts';
import { ULT, WEAPONS } from '../../sim/weapons.ts'; import { CAST } from '../../sim/skills.ts'; import { drawWeapon } from './weapon.ts';
import { Sculpt, mat, type Mat, type V3 } from './sculpt.ts';
export const HERO = { cell: 72, foot: 58, cols: 28, dirs: 5 };
/** Frames per direction. */
export const ANIM = { idle: 6, walk: 8, run: 8, swing0: 6, swing1: 6, swing2: 7, charge: 4, spin: 8, block: 3, dodge: 8, hop: 4, hurt: 3, down: 5, cast: 4 } as const;
export type Anim = keyof typeof ANIM;
const START = {} as Record<Anim, number>; let count = 0; for (const k of Object.keys(ANIM) as Anim[]) { START[k] = count; count += ANIM[k]; }
export const FRAMES = count;
export const heroCell = (a: Anim, k: number, dir: number) => dir * FRAMES + START[a] + Math.max(0, Math.min(ANIM[a] - 1, k));
const at = (t: number, marks: number[]) => { let i = 0; while (i < marks.length && t >= marks[i]) i++; return i; };
/** Tiles covered by one full walk or run cycle. Legs follow distance, not time, so feet never skate. */
export const STRIDE = { walk: 2, run: 3.4 };
const phase = (d: number, len: number) => Math.floor(d / len * 8) & 7;
/** Which animation frame shows a simulation state. */
export function heroFrame(act: Act, t: number, gait: number, combo: number, now: number, walked: number, w = 0): [Anim, number] {
  switch (act) {
    case 'swing': { const { a, b, end } = WEAPONS[w].steps[combo], n = ANIM[`swing${combo as 0 | 1 | 2}`]; return [`swing${combo as 0 | 1 | 2}`, Math.min(n - 1, at(t, [a * 0.6, a, (a + b) / 2, b, (b + end) / 2, end - 4]))]; }
    case 'charge': return ['charge', t < CHARGE ? Math.min(1, Math.floor(t / 10)) : 2 + (Math.floor(now * 12) & 1)];
    case 'spin': { const { a, b, end } = WEAPONS[w].charged; if (w === 0) return t < (combo === 1 ? ULT.end - 14 : b) ? ['spin', Math.floor(t / 2) & 7] : ['swing0', 5]; if (combo === 1) return w === 1 ? ['cast', Math.min(3, Math.floor(t / 12))] : w === 3 && t > ULT.a && t < ULT.end - 14 ? ['spin', 2 + (Math.floor(t / 5) & 1)] : ['spin', at(t, [6, w === 2 ? 20 : 12, 30, 40, 54])]; return ['spin', at(t, [a * 0.5, a, (a + b) / 2 + 1, b + 3, (b + end) / 2 + 3])]; }
    case 'cast': return ['cast', at(t, [4, CAST.at, CAST.at + 7])];
    case 'block': return ['block', gaitPhase(t, 3, 2)];
    case 'dodge': return ['dodge', Math.min(ANIM.dodge - 1, Math.floor(t / (DODGE.end + 1) * ANIM.dodge))];
    case 'hop': return ['hop', at(t, [4, 12, 20])];
    case 'hurt': return ['hurt', at(t, [3, 10])];
    case 'down': return ['down', at(t, [5, 10, 16, 22])];
    default: return gait === 2 ? ['run', phase(walked, STRIDE.run)] : gait === 1 ? ['walk', phase(walked, STRIDE.walk)] : ['idle', Math.floor(now * 5) % 6];
  }
}
const gaitPhase = (t: number, step: number, max: number) => Math.min(max, Math.floor(t / step));
/** One of five drawn directions plus a mirror. `was` adds stickiness so diagonals do not flicker. */
export function heroDir(fx: number, fy: number, was?: number): { dir: number; flip: boolean; key: number } {
  const a = Math.atan2(fx, fy) / (Math.PI / 4); let k = Math.round(a);
  if (was !== undefined) { let d = a - was; d -= Math.round(d / 8) * 8; if (Math.abs(d) < 0.66) k = was; }
  if (k <= -4) k = 4; return { dir: Math.abs(k), flip: k < 0, key: k };
}

/** Joint positions: [to its right, forward, up]. */
export interface Pose { hip: V3; lean: number; twist: number; nod: number; footR: V3; footL: V3; handR: V3; handL: V3; blade: V3; guard: number; trail: number; lift: number; /** Off-hand knife. */ bladeL?: V3; /** How far a bow is drawn. */ draw?: number; roll?: number; prone?: number }
const REST: Pose = { hip: [0, 0, 12], lean: 0.04, twist: 0, nod: 0, footR: [3.2, 0.4, 1.6], footL: [-3.2, -0.4, 1.6], handR: [8, 1.5, 13], handL: [-8, 1.5, 13], blade: [0.25, -0.86, -0.36], guard: 0, trail: 0, lift: 0 };
const arc = (deg: number, r: number, z: number): V3 => { const a = deg * Math.PI / 180; return [Math.sin(a) * r, Math.cos(a) * r, z]; };   // around the body: 0 ahead, 90 to its right
const swing = (deg: number, twist: number, z: number, tip: number, step: number): Pose => { const d = arc(deg, 1, tip); return { ...REST, hip: [0, step * 0.5, 11.2], lean: 0.16, twist, handR: arc(deg, 10.5, z), handL: arc(deg > 0 ? -120 : -70, 8, 13), blade: d, footR: [3.4, -2 + step * 0.2, 1.6], footL: [-3.4, 2.5 + step, 1.6], trail: -twist * 3 }; };
const grip2 = (q: Pose, k = -5.5): Pose => ({ ...q, handL: [q.handR[0] + q.blade[0] * k - 1.5, q.handR[1] + q.blade[1] * k, q.handR[2] + q.blade[2] * k] });
const thrust = (ext: number, low = 0): Pose => ({ ...REST, hip: [0, ext * 3 - 1, 11.2 - low], lean: 0.1 + ext * 0.22, twist: 0.5 - ext * 0.9, handR: [4.5, ext * 10 - 3, 14 - low], blade: [-0.08, 0.99, 0.02], handL: [-1, 6 + ext * 7, 14.5 - low], footR: [3.6, -3.5, 1.6], footL: [-3.4, 2.5 + ext * 3.5, 1.6], trail: -ext * 4 });
const shoot = (draw: number, kick = 0): Pose => ({ ...REST, twist: 0.7, handL: [-1.5, 10.5 - kick, 17], handR: [2.5, 8.5 - draw * 8, 17], draw, footR: [4, -3, 1.6], footL: [-3, 3, 1.6], lean: 0.02 - kick * 0.05, hip: [0, -kick * 0.4, 11.4] });
const smash = (deg: number, step: number, low: number): Pose => { const r = deg * Math.PI / 180, z = 19 + Math.sin(r) * 10; return { ...REST, hip: [0, step * 0.5, 11.6 - low], lean: deg > 90 ? -0.24 : 0.5, handR: [2.5, step * 0.4 + Math.cos(r) * 9.5, z], handL: [-1, step * 0.4 + Math.cos(r) * 8, z - 1.5], blade: [0, Math.cos(r - 0.1), Math.sin(r - 0.1)], footR: [4, -4, 1.6], footL: [-3.6, step + 1.5, 1.6], trail: deg > 90 ? 2 : -4 }; };
/** Poses for one weapon. Movement is shared; only how the arms carry and use the weapon differs. */
export function pose(a: Anim, k: number, w = 0): Pose {
  const q = swordPose(a, k), pair: V3 = [-(q.blade[0]), q.blade[1], q.blade[2]];
  if (a === 'cast') return q; if (w === 0) return q;
  const swinging = a === 'swing0' || a === 'swing1' || a === 'swing2', step = a === 'swing2' ? 1.25 : 1;
  if (w === 1) {
    if (swinging) return thrust([-0.35, -0.5, 0.5, 1, 0.9, 0.45, 0.1][k] * step, a === 'swing1' ? 2 : 0); if (a === 'charge') return thrust(-0.7 - (k === 3 ? 0.06 : 0), 2); if (a === 'spin') return thrust([-0.8, -0.8, 1.1, 1.15, 1.1, 0.4, 0.4, 0.4][k], 2.5);
    if (a === 'block') return { ...q, guard: 0, handR: [7, 6, 13], handL: [-7, 7, 18], blade: [-0.9, 0.05, 0.36] }; if (a === 'run') return { ...q, blade: [0.1, 0.93, 0.32] }; if (a === 'idle' || a === 'walk') return { ...q, blade: [0.12, 0.16, 0.98], handR: [9, 3, 14 + q.handR[2] - 13] }; return q;
  }
  if (w === 2) {
    if (a === 'swing2') return smash([125, 145, 85, 8, -16, -18, 10][k], [-1, -2, 3, 6, 6.4, 5.8, 2.5][k], k < 2 ? 0 : 2); if (a === 'spin') return smash([140, 155, -18, -20, -18, 30, 30, 30][k], [-1, -2, 5, 5.5, 5, 2, 2, 2][k], k < 2 ? -1 : 3); if (swinging) return grip2(q, -4); if (a === 'charge') return smash(140 + (k === 3 ? 3 : 0), -2, 1.5);
    if (a === 'block') return { ...q, guard: 0, handR: [6, 6.5, 13], handL: [-6, 7, 17], blade: [-0.88, 0.05, 0.45] }; if (a === 'idle' || a === 'walk' || a === 'run') return { ...q, handR: [6.5, 4, 15], blade: [0.12, -0.72, 0.68] }; return q;
  }
  if (w === 3) {
    if (a === 'swing1') { const m = swordPose('swing0', k); return { ...m, twist: -m.twist, handR: [-m.handL[0], m.handL[1], m.handL[2]], handL: [-m.handR[0], m.handR[1], m.handR[2]], blade: [0.3, 0.4, -0.86], bladeL: [-m.blade[0], m.blade[1], m.blade[2]] }; }
    if (a === 'swing2') { const e = [150, 140, 70, 20, 0, 20, 50][k], z = [22, 23, 18, 14, 12, 12, 13][k]; return { ...q, hip: [0, 3, k < 2 ? 12 : 10], handR: arc(e * 0.55, 10, z), handL: arc(-e * 0.55, 10, z), blade: arc(e * 0.3 - 50, 1, k < 2 ? 0.5 : -0.3), bladeL: arc(50 - e * 0.3, 1, k < 2 ? 0.5 : -0.3) }; }
    if (a === 'spin' || a === 'charge') { const out = a === 'spin' && k > 1 && k < 5, j = k & 1; return { ...REST, hip: [0, out ? 2 : -1.5, 8.8 - j * 0.3], lean: 0.55, handR: out ? [9, -5 - j * 2, 14] : [9, 3, 11], handL: out ? [-9, -5 + j * 2, 14] : [-9, 3, 11], blade: out ? [0.5, -0.85, 0.1] : [0.35, 0.8, 0.4], bladeL: out ? [-0.5, -0.85, 0.1] : [-0.35, 0.8, 0.4], footR: [3.6, -6, 1.8], footL: [-3.6, 5, 1.6], trail: out ? -8 : 0 }; }
    if (a === 'block') return { ...q, guard: 0, handR: [2.5, 8, 16], handL: [-2.5, 8, 16], blade: [-0.6, 0.2, 0.78], bladeL: [0.6, 0.2, 0.78] }; return { ...q, blade: swinging ? q.blade : [0.2, 0.55, -0.55], bladeL: swinging ? [-0.3, 0.4, -0.86] : [-0.2, 0.55, -0.55] };
  }
  if (swinging) return shoot([0.4, 0.9, 1, 0, 0, 0, 0][a === 'swing2' ? k : k + 1] ?? 0, k > 1 && k < 5 ? 1 : 0); if (a === 'charge') return shoot(0.5 + Math.min(k, 2) * 0.25 + (k === 3 ? 0.04 : 0)); if (a === 'spin') return shoot(k < 2 ? 1 : 0, k > 1 && k < 5 ? 2 : 0);
  if (a === 'block') return { ...q, guard: 0, handL: [-1, 9, 15], handR: [6, 2, 13] }; return { ...q, bladeL: pair };
}
function swordPose(a: Anim, k: number): Pose {
  const n = ANIM[a], p = k / n * Math.PI * 2, s = Math.sin(p), c = Math.cos(p), up = (v: number) => Math.max(0, v);
  switch (a) {
    case 'idle': { const b = Math.sin(p) * 0.55; return { ...REST, hip: [0, 0, 12 + b * 0.4], handR: [8, 1.5, 13 + b], handL: [-8, 1.5, 13 + b], nod: -b * 0.4, trail: b }; }
    // A foot is planted while it travels backwards, and lifts as it comes forward.
    case 'walk': return { ...REST, hip: [s * 0.5, 0, 11.6 + Math.abs(s) * 1.1], lean: 0.1, twist: c * 0.22, footR: [3, c * 7, 1.6 + up(-s) * 3.4], footL: [-3, -c * 7, 1.6 + up(s) * 3.4], handR: [7.8, -c * 4.6 + 0.5, 13 + Math.abs(c) * 0.8], handL: [-7.8, c * 4.6 + 0.5, 13 + Math.abs(c) * 0.8], blade: [0.25, -0.88, -0.2], trail: -2.5 + s * 0.8 };
    case 'run': return { ...REST, hip: [s * 0.6, 1, 11 + Math.abs(s) * 2.6], lean: 0.36, twist: c * 0.4, nod: -0.16, footR: [2.6, c * 8.6 - 0.8, 1.7 + up(-s) * 6 + up(-c) * 2], footL: [-2.6, -c * 8.6 - 0.8, 1.7 + up(s) * 6 + up(c) * 2], handR: [8, -c * 6.6, 15 + c * -2], handL: [-8, c * 6.6 + 1, 15 + c * 2], blade: [0.3, -0.93, 0.1], trail: -6 + s };
    case 'swing0': return [swing(118, -0.7, 17, 0.35, 0), swing(92, -0.55, 16, 0.2, 1), swing(28, 0.05, 15, 0.02, 3), swing(-48, 0.6, 14, -0.05, 3.4), swing(-84, 0.75, 14, 0.05, 3), swing(-60, 0.35, 13, -0.2, 1.4)][k];
    case 'swing1': return [swing(-98, 0.75, 15, 0.2, 0.5), swing(-80, 0.6, 15, 0.12, 1.2), swing(-10, 0.05, 16, 0.12, 3), swing(62, -0.5, 18, 0.3, 3.4), swing(100, -0.7, 19, 0.45, 3), swing(110, -0.3, 15, 0, 1.2)][k];
    case 'swing2': { // overhead: up and back, then down hard with a long step
      const e = [125, 140, 80, 10, -14, -16, -4][k], r = e * Math.PI / 180, step = [-1, -2, 3, 6, 6.4, 5.8, 2.5][k], z = 21 + Math.sin(r) * 9; return { ...REST, hip: [0, step * 0.55, k < 2 ? 12.6 : k < 5 ? 9.6 : 10.8], lean: [-0.2, -0.28, 0.2, 0.5, 0.52, 0.45, 0.2][k], handR: [2.5, step * 0.4 + Math.cos(r) * 10, z], handL: [-0.5, step * 0.4 + Math.cos(r) * 9, z - 1.5], blade: [0, Math.cos(r - 0.1), Math.sin(r - 0.1)], footR: [3.6, -4, 1.6], footL: [-3.4, step + 1.5, 1.6 + (k === 2 ? 3 : 0)], trail: k < 3 ? 2 : -4 }; }
    case 'charge': { const q = k < 2 ? k * 0.5 : 1, j = k === 3 ? 0.5 : 0; return { ...swing(118 + q * 14, -0.75 - q * 0.2, 14 - q + j, -0.02, -1), hip: [0, -1.5, 10.4 - q], footL: [-4, 4.5, 1.6], footR: [4.2, -4.5, 1.6], lean: 0.3 }; }
    case 'spin': return { ...swing(80, 0, 15, 0.02, 0), hip: [0, 0, 10.4], handL: arc(-95, 9.5, 16), lean: 0.12, footR: [4.6, -1, 1.6], footL: [-4.2, 1.5, 1.6 + (k & 1)], trail: -4 };
    case 'block': return { ...REST, hip: [0, -0.8, 11 - k * 0.25], lean: 0.14, twist: -0.35, handL: [-1.4, 9 + k * 0.5, 16], handR: [8.5, -3, 14], blade: [0.35, -0.55, 0.75], footL: [-3.6, 3.4, 1.6], footR: [4, -3.2, 1.6], guard: 1 };
    case 'dodge': { const q = k / (n - 1); return { ...REST, roll: q * Math.PI * 2, hip: [0, 0, 9 + Math.sin(q * Math.PI) * 4], trail: -4 }; }
    case 'cast': { const e = [0.2, 0.7, 1, 0.5][k]; return { ...REST, hip: [0, e * 1.5, 11.6], lean: 0.02 + e * 0.12, twist: -0.5 * e, handL: [-2, 6 + e * 6, 14 + e * 6], handR: [8.5, -2 * e, 13], blade: [0.35, -0.6, 0.3], footR: [3.4, -2.5 * e, 1.6], footL: [-3.4, 2.5 * e, 1.6], trail: 5 * e, bladeL: [-0.4, 0.3, 0.8] }; }
    case 'hop': return [{ ...REST, hip: [0, 0, 9] as V3, lean: 0.35, handR: [8.5, -5, 12] as V3, handL: [-8.5, -5, 12] as V3 }, { ...REST, lean: 0.1, footR: [3, -3, 5] as V3, footL: [-3, 3, 7] as V3, handR: [10, 1, 21] as V3, handL: [-10, 1, 21] as V3, blade: [0.6, -0.5, 0.5] as V3, trail: 3 }, { ...REST, footR: [3, 2, 3.5] as V3, footL: [-3, 0, 4.5] as V3, handR: [11, 0, 23] as V3, handL: [-11, 0, 23] as V3, blade: [0.6, -0.5, 0.6] as V3, trail: 6 }, { ...REST, hip: [0, 0, 8.6] as V3, lean: 0.3, handR: [9, 1, 11] as V3, handL: [-9, 1, 11] as V3 }][k];
    case 'hurt': { const q = [1, 0.8, 0.35][k]; return { ...REST, hip: [0, -2 * q, 11.4], lean: -0.42 * q, twist: 0.35 * q, nod: 0.35 * q, handR: [9.5, 4 * q, 17], handL: [-9, 5 * q, 18], blade: [0.8, 0.3, -0.3], footR: [3.4, -3 * q, 1.6], footL: [-3.4, 2.5 * q, 1.6], trail: 4 * q }; }
    case 'down': return { ...REST, prone: [0.25, 0.55, 0.85, 1, 1][k], hip: [0, 0, [11, 9, 6, 4.4, 4.4][k]] };
  }
}

export interface Look { hair: Mat; coat: Mat; trim: Mat; legs: Mat; boot: Mat; eye: string; style: 'spiky' | 'tail' | 'bob' | 'hat'; cape: boolean }
const SKIN = mat('#c98468 #f0b48c #fdd2ac #ffe6ca'), STEEL = mat('#5d6f8c #93a8c2 #cfdeec #ffffff'), GRIP = mat('#4a2f35 #6f4640'), GOLD = mat('#8f5a2c #cf9238 #ffcf5e #fff0a8');
export const LOOKS: readonly Look[] = [
  { hair: mat('#6d2430 #a83f30 #dc6a3a #ff9d55 #ffc987'), coat: mat('#163c56 #1f5f7c #2f8ba4 #57bcc4 #9be4dc'), trim: mat('#b0652c #e8a03c #ffd267 #fff0b0'), legs: mat('#33283f #4b3d5a #66567a'), boot: mat('#4a2a2c #70423a #97604a'), eye: '#2c5f86', style: 'spiky', cape: false },
  { hair: mat('#30284f #4c3f7c #7462ad #a18fd6 #cabcf0'), coat: mat('#5a1c3a #8c2c4a #bf4a5e #e87c7c #ffb3a4'), trim: mat('#a88a76 #dcc3a0 #fff0d0 #ffffff'), legs: mat('#3a2434 #57364a #774c60'), boot: mat('#3a2436 #5c3a52 #80566e'), eye: '#7a3f9c', style: 'tail', cape: false },
  { hair: mat('#8a5528 #bf8436 #ecb94e #ffdf7e #fff3b8'), coat: mat('#1f4632 #336a3e #539650 #86c268 #bfe58e'), trim: mat('#7a4a30 #a86c40 #d69a5c #f3cb90'), legs: mat('#40322c #60493a #846650'), boot: mat('#4c3026 #744a34 #9e6c48'), eye: '#3f7a3c', style: 'bob', cape: true },
  { hair: mat('#6b7791 #95a4bb #c2d0df #e8f0f7 #ffffff'), coat: mat('#33245c #4e3a88 #7158b6 #9d86dc #cdbcf6'), trim: mat('#a04c34 #dd7a40 #ffb05c #ffe0a0'), legs: mat('#2c2644 #433a62 #5d5282'), boot: mat('#33284a #4f4070 #6f5c94'), eye: '#a05a2c', style: 'hat', cape: false },
];
const MAGIC = mat('#b8a8ff #dcd4ff #ffffff', { glow: true });
const add = (a: V3, b: V3, k = 1): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const mid = (a: V3, b: V3, push: V3): V3 => [(a[0] + b[0]) / 2 + push[0], (a[1] + b[1]) / 2 + push[1], (a[2] + b[2]) / 2 + push[2]];
/** Builds one frame. */
export function sculptHero(look: Look, a: Anim, k: number, yaw: number, w = 0): Sculpt {
  const q = pose(a, k, w), g = new Sculpt(HERO.cell, HERO.cell, HERO.cell / 2, HERO.foot).face(a === 'spin' && w === 0 ? yaw + k * Math.PI / 4 : yaw), { hair: H, coat: C, trim: T, legs: L, boot: B } = look, hip = q.hip;
  // Everything above the hips turns with the torso: twist about the spine, lean forward, then an optional tumble or fall.
  const turn = (p: V3): V3 => {
    let [s, f, z] = p; if (q.roll !== undefined) { const r = -q.roll, cz = 9, y = f, h = z - cz; f = y * Math.cos(r) - h * Math.sin(r); z = cz + y * Math.sin(r) + h * Math.cos(r) + (1 - Math.cos(q.roll)) * 9.5; }
    if (q.prone) { const r = q.prone * 1.42, y = f, h = z; f = y * Math.cos(r) - h * Math.sin(r) + 14 * q.prone; z = Math.max(3.2, y * Math.sin(r) + h * Math.cos(r) + 4 * q.prone); }
    return [s, f, z];
  };
  const upper = (s: number, f: number, z: number): V3 => { const ct = Math.cos(q.twist), st = Math.sin(q.twist), x = s * ct - f * st, y = s * st + f * ct, cl = Math.cos(q.lean), sl = Math.sin(q.lean); return turn([hip[0] + x, hip[1] + y * cl + z * sl, hip[2] + z * cl - y * sl]); };
  const tuck = q.roll !== undefined, foot = (p: V3): V3 => tuck ? turn([p[0] * 0.8, 5.5, 5]) : turn(p), hand = (p: V3): V3 => tuck ? turn([p[0] * 0.65, 7, 10]) : turn(p);
  const fr = foot(q.footR), fl = foot(q.footL), hr = hand(q.handR), hl = hand(q.handL), headZ = tuck ? 11 : 18.5, headF = tuck ? 4.5 : 0.6 + q.nod * -2;
  for (const [ft, side] of [[fl, -1], [fr, 1]] as const) { const h = turn([hip[0] + side * 2.7, hip[1], hip[2]]); g.next().limb(h, mid(h, ft, [0, 1.6, 0.4]), 2.7, 2.4, L).limb(mid(h, ft, [0, 1.6, 0.4]), add(ft, [0, 0, 1.6]), 2.4, 2.2, L); g.next().limb(add(ft, [0, -0.6, 2.4]), add(ft, [0, -0.4, 0.4]), 2.6, 2.4, B).limb(ft, add(ft, [0, 2.4, -0.1]), 2.3, 1.9, B); }
  if (look.cape) { g.next(); for (let i = -2; i <= 2; i++) g.limb(upper(i * 1.7, -3.2, 10), upper(i * 2.5, -5.4 + q.trail * 0.75, -4 + Math.abs(q.trail) * 0.4), 1.9, 1.7, T); }
  g.next().limb(upper(0, 0, 0), upper(0, 0, 8.6), 5.1, 4.5, C); for (let i = 0; i < 9; i++) { const r = i / 9 * 6.283; g.limb(upper(Math.sin(r) * 3.2, Math.cos(r) * 2.8, 1.5), upper(Math.sin(r) * 5.1, Math.cos(r) * 4.4 + q.trail * 0.12, -2.6), 2, 1.5, C); }
  g.next(); for (let i = 0; i < 14; i++) { const r = i / 14 * 6.283; g.ball(upper(Math.sin(r) * 4.9, Math.cos(r) * 4.6, 1.8), 1.05, GRIP); } g.ball(upper(0, 5.2, 1.8), 1.5, GOLD);
  const shR = upper(5, 0, 8), shL = upper(-5, 0, 8);
  for (const [sh, hd, side] of [[shL, hl, -1], [shR, hr, 1]] as const) { const el = mid(sh, hd, [side * 1.6, -1.6, -1]); g.next().limb(sh, el, 2.6, 2.2, C).limb(el, mid(el, hd, [0, 0, 0]), 2.2, 2, C); g.limb(mid(el, hd, [0, 0, 0]), hd, 1.9, 1.7, B); g.next().ball(hd, 2.1, SKIN); }
  g.next().ball(add(shR, [0, 0, 0.8]), 2.9, T, 2.2); if (look.style !== 'tail') g.ball(add(shL, [0, 0, 0.8]), 2.9, T, 2.2);
  if (!q.prone || q.prone < 0.5) drawWeapon(g, w, q, hr, hl, tuck ? turn([0, 1, 9]) : null);
  if (w === 0 && a !== 'cast') { // round shield, flat against the forearm or raised in front
    const c = q.guard ? add(hl, [0, 1.6, 0]) : add(hl, [-1.6, 0, 1.2]), r = tuck ? 0 : 5.8; if (r) { g.next(); for (let i = -6; i <= 6; i++) for (let j = -6; j <= 6; j++) { const d = Math.hypot(i, j); if (d > r) continue; const m = d > 4.7 ? STEEL : (i === 0 || j === 0) && d < 4 ? T : C, bulge = (1 - d * d / 40) * 1.3; g.ball(q.guard ? add(c, [i, bulge, j]) : add(c, [-bulge, i, j]), 0.95, m); } g.ball(q.guard ? add(c, [0, 1.8, 0]) : add(c, [-1.8, 0, 0]), 1.6, GOLD); } }
  g.next(); for (let i = 0; i < 12; i++) { const r = i / 12 * 6.283; g.ball(upper(Math.sin(r) * 3.6, Math.cos(r) * 3.3, 10.4), 1.7, T); }
  if (!look.cape) g.limb(upper(-1.5, -3.6, 10), upper(-3, -7 + q.trail * 0.8, 6.5 + Math.abs(q.trail) * 0.7), 1.6, 1.3, T).limb(upper(-3, -7 + q.trail * 0.8, 6.5 + Math.abs(q.trail) * 0.7), upper(-3.6, -9.5 + q.trail * 1.3, 3.5 + Math.abs(q.trail) * 1.2), 1.4, 0.9, T);
  if (a === 'cast' && k > 0) { const o = add(hl, [0, 2.4, 1.6]); g.next().ball(o, k === 2 ? 3.4 : 2.4, MAGIC); }
  // head
  const hd = (s: number, f: number, z: number) => upper(s, headF + f, headZ + z); g.next().ball(hd(0, 0, 0), 7.6, SKIN, 7.2); g.ball(hd(7.2, 0, -1), 1.5, SKIN).ball(hd(-7.2, 0, -1), 1.5, SKIN);
  g.next().ball(hd(0, -1.5, 1.4), 8.1, H, 7.7); for (const [s, f, z, r] of [[5.4, 4.2, 4.4, 2.8], [2.4, 5.8, 4.9, 2.7], [-1.2, 6.2, 5.1, 2.7], [-4.6, 4.8, 4.6, 2.9], [6.7, 1.6, 1.4, 2], [-6.7, 1.6, 1.4, 2]]) g.ball(hd(s, f, z), r, H);
  const drag = q.trail * 0.5;
  if (look.style === 'spiky') { g.next(); for (const [s, f, z, ts, tf, tz] of [[0, 1, 7, -1, 1, 13], [4, 0, 6, 7, -1, 11.5], [-4, 0, 6, -8, 0, 10.5], [2, -4, 6, 4, -8, 11], [-3, -5, 5, -6, -9, 8.5], [0, -7, 2, 0, -12.5, 3], [5, -5, 1, 9, -9, 1.5], [-5, -5, 0, -9.5, -9, -1]]) g.limb(hd(s, f, z), hd(ts, tf + drag, tz), 3, 0.7, H); }
  if (look.style === 'tail') { g.next(); g.ball(hd(0, -8.4, 3.5), 2.2, T); g.limb(hd(0, -9, 3.5), hd(0.6, -12.5 + drag, -4), 3.2, 3.4, H).limb(hd(0.6, -12.5 + drag, -4), hd(1.2, -12 + q.trail * 1.1, -13 + Math.abs(q.trail) * 0.6), 3.3, 0.9, H); for (const s of [6.6, -6.6]) g.limb(hd(s, 3, 1), hd(s * 1.05, 2.6 + drag * 0.4, -6), 1.7, 0.8, H); }
  if (look.style === 'bob') { g.next(); for (const [s, f] of [[6.6, 1], [7, -2.5], [5, -6], [1.6, -7.6], [-1.6, -7.6], [-5, -6], [-7, -2.5], [-6.6, 1]]) g.limb(hd(s, f, 2), hd(s * 1.08, f * 1.08 + drag * 0.4, -5), 2.8, 2.3, H); g.next().limb(hd(3.5, 1, 8), hd(5.6, 0, 11), 1.1, 1.9, T); g.ball(hd(6.2, 0.5, 6.2), 1.9, T); g.dot(hd(6.4, 2.2, 6.6), '#fff6d8', 1, 1); }
  if (look.style === 'hat') { g.next().ball(hd(0, -0.8, 5), 12.4, C, 1.5); g.next().ball(hd(0, -1, 6.4), 7.6, T, 1.6); g.next().limb(hd(0, -1, 7), hd(0.5, -2 + drag * 0.5, 13), 6.8, 4, C).limb(hd(0.5, -2 + drag * 0.5, 13), hd(2.5, -7 + drag, 17.5), 3.8, 1, C); g.ball(hd(0, 6.6, 6.8), 1.6, GOLD); for (const s of [6.2, -6.2]) g.limb(hd(s, 1, 0), hd(s, 1.5, -8), 2, 0.9, H); }
  if (!tuck) { const shut = a === 'hurt' || a === 'down' || (a === 'idle' && k === 5); for (const s of [3.1, -3.1]) { const e = hd(s, 6.8, -0.9); if (shut) g.dot(add(e, [0, 0, -0.6]), '#4a2a34', 3, 1); else { g.dot(e, '#33203c', 2, 4); g.dot(add(e, [0, 0, -0.9]), look.eye, 2, 2); g.dot(add(e, [s > 0 ? 0.4 : 0.4, 0.4, 1.2]), '#ffffff', 1, 1); } g.dot(hd(s * 1.5, 5.6, -3.5), '#f09a80', 2, 1); } g.dot(hd(0, 7.4, -4.6), '#9a4a48', a === 'hurt' ? 2 : 2, a === 'swing2' || a === 'hurt' ? 2 : 1); }
  return g;
}
