// Key poses of people, and which of them shows a state of the game. Poses are plain functions of a phase, so animation
// can be tuned and tested without drawing anything. Sizes are 24 to a world tile. figure/motion.ts fits them to a body.
import { BACK, BASH, DODGE, LONG, GLIDE, CHARGE, type Act } from '../../sim/player.ts';
import { ULT, WEAPONS } from '../../sim/weapons.ts'; import { ownerOf } from '../../sim/styles.ts'; import { CAST } from '../../sim/skills.ts';
import type { V3 } from './sculpt.ts';
/** Frames per direction. */
export const ANIM = { idle: 6, walk: 8, run: 8, swing0: 6, swing1: 6, swing2: 7, charge: 4, spin: 8, block: 3, dodge: 8, hop: 4, hurt: 3, down: 5, cast: 4, /** The defensive move: a slide, a back step, a glide or a bash. */ move: 4, /** In the saddle: upright, then low over the neck. */ ride: 2 } as const;
export type Anim = keyof typeof ANIM;
const at = (t: number, marks: number[]) => { let i = 0; while (i < marks.length && t >= marks[i]) i++; return i; };
/** Tiles covered by one full walk or run cycle. Legs follow distance, not time, so feet never skate. */
export const STRIDE = { walk: 2, run: 3.4 };
const phase = (d: number, len: number) => Math.floor(d / len * 8) & 7;
const TURNS = new Set(['sword', 'axe', 'scythe']), RAPID = new Set(['crossbow', 'revolver', 'repeater', 'rifle', 'cannon', 'wand', 'cards']);
/** Which animation frame shows a simulation state, and how many eighths of a turn to add while whirling round. */
export function heroFrame(act: Act, t: number, gait: number, combo: number, now: number, walked: number, w = 0): [anim: Anim, k: number, turn: number] {
  switch (act) {
    case 'swing': { const { a, b, end } = WEAPONS[w].steps[combo], n = ANIM[`swing${combo as 0 | 1 | 2}`]; return [`swing${combo as 0 | 1 | 2}`, Math.min(n - 1, at(t, [a * 0.6, a, (a + b) / 2, b, (b + end) / 2, end - 4])), 0]; }
    case 'charge': return ['charge', t < CHARGE ? Math.min(1, Math.floor(t / 10)) : 2 + (Math.floor(now * 12) & 1), 0];
    case 'spin': return combo === 1 ? ultFrame(t, WEAPONS[w].id) : spinFrame(t, w);
    case 'cast': return ['cast', at(t, [4, CAST.at, CAST.at + 7]), 0];
    case 'block': return ['block', gaitPhase(t, 3, 2), 0];
    case 'tumble': return ['dodge', Math.min(ANIM.dodge - 1, Math.floor(t / (LONG.end + 1) * ANIM.dodge)), 0];
    case 'dodge': return ['dodge', Math.min(ANIM.dodge - 1, Math.floor(t / (DODGE.end + 1) * ANIM.dodge)), 0];
    case 'slide': return ['move', t < 3 ? 0 : 1 + (t >> 2 & 1), 0]; case 'step': return ['move', at(t, [3, 11, BACK.end - 3]), 0]; case 'bash': return ['move', at(t, [BASH.a - 1, BASH.b + 2, BASH.end - 8]), 0];
    case 'glide': return ['move', t < 3 ? 0 : t < GLIDE.rise ? 1 : 1 + (t >> 3 & 1), 0];
    case 'hop': return ['hop', at(t, [4, 12, 20]), 0];
    case 'hurt': return ['hurt', at(t, [3, 10]), 0];
    case 'down': return ['down', at(t, [5, 10, 16, 22]), 0];
    default: return [...(gait === 2 ? ['run', phase(walked, STRIDE.run)] : gait === 1 ? ['walk', phase(walked, STRIDE.walk)] : ['idle', Math.floor(now * 5) % 6]) as [Anim, number], 0];
  }
}
function spinFrame(t: number, w: number): [Anim, number, number] {
  const { id, charged: { a, b, end } } = WEAPONS[w];
  if (TURNS.has(id)) return t < a ? ['charge', 1, 0] : t < b + (id === 'scythe' ? 6 : 0) ? ['spin', t >> 1 & 1, -(id === 'scythe' ? Math.floor((t - a) / 1.5) : t >> 1)] : ['swing0', 5, 0];
  if (id === 'whip') return t < b ? ['spin', Math.floor(t / 1.5) & 7, 0] : ['swing0', 5, 0];
  return ['spin', at(t, [a * 0.5, a, (a + b) / 2 + 1, b + 3, (b + end) / 2 + 3]), 0];
}
function ultFrame(t: number, id: string): [Anim, number, number] {
  const late = t >= ULT.end - 14;
  if (id === 'sword' || id === 'scythe') return late ? ['swing0', 5, 0] : ['spin', t >> 1 & 1, -(t >> 1)];
  if (id === 'bell') return ['spin', at(t % 13, [3, 6, 9]), 0];
  if (id === 'spear' || id === 'staff' || id === 'lantern') return ['cast', Math.min(3, Math.floor(t / 12)), 0];
  if (id === 'pistol') return late ? ['swing0', 5, 0] : ['swing0', 1 + (t >> 1 & 1), t >> 1];
  if (id === 'gauntlets') return t < 36 ? [t & 4 ? 'swing1' : 'swing0', t & 2 ? 2 : 1, 0] : ['swing2', at(t, [38, 41, 44, 50, 56]), 0];
  if (id === 'axe') return ['swing2', at(t, [6, 11, 13, 20, 40, 52]), 0];
  if (id === 'whip') return late ? ['swing0', 5, 0] : ['spin', Math.floor(t / 1.5) & 7, 0];
  if (RAPID.has(id)) return late ? ['swing0', 5, 0] : ['swing0', 1 + (t >> 2 & 1), 0];
  if (id === 'knives' && t > ULT.a && !late) return ['spin', 2 + (Math.floor(t / 5) & 1), 0];
  return ['spin', at(t, [6, id === 'hammer' ? 20 : 12, 30, 40, 54]), 0];
}
const gaitPhase = (t: number, step: number, max: number) => Math.min(max, Math.floor(t / step));
/** The nearest of eight directions: 0 looks at the viewer, 2 right, 4 away, -2 left. `was` adds stickiness so diagonals do not flicker. */
export function facing(fx: number, fy: number, was?: number): number {
  const a = Math.atan2(fx, fy) / (Math.PI / 4); let k = Math.round(a);
  if (was !== undefined) { let d = a - was; d -= Math.round(d / 8) * 8; if (Math.abs(d) < 0.66) k = was; }
  return k <= -4 ? 4 : k;
}
/** Creatures are the same on both sides, so theirs are five drawn directions and a mirror. */
export const mirrored = (key: number) => ({ dir: Math.abs(key), flip: key < 0 });
/** Heroes are not: every direction has its own drawings. */
export const heroDir = (key: number, turn = 0) => ((key + turn) % 8 + 8) % 8;

/** Joint positions: [to its right, forward, up]. */
export interface Pose { hip: V3; lean: number; twist: number; nod: number; footR: V3; footL: V3; handR: V3; handL: V3; blade: V3; guard: number; trail: number; lift: number; /** Off-hand knife or fist. */ bladeL?: V3; /** How far a bow is drawn. */ draw?: number; /** Just fired. */ kick?: boolean; /** Which way a scythe's blade points. */ edge?: V3; /** How a whip lies, from the hand. */ lash?: V3[]; /** Which way a hanging lamp swings. */ sway?: V3; /** Hanging from leaves held in both hands, and how far they lift. */ hang?: number; roll?: number; prone?: number }
const REST: Pose = { hip: [0, 0, 12], lean: 0.04, twist: 0, nod: 0, footR: [3.2, 0.4, 1.6], footL: [-3.2, -0.4, 1.6], handR: [8, 1.5, 13], handL: [-8, 1.5, 13], blade: [0.25, -0.86, -0.36], guard: 0, trail: 0, lift: 0 };
const arc = (deg: number, r: number, z: number): V3 => { const a = deg * Math.PI / 180; return [Math.sin(a) * r, Math.cos(a) * r, z]; };   // around the body: 0 ahead, 90 to its right
const swing = (deg: number, twist: number, z: number, tip: number, step: number): Pose => { const d = arc(deg, 1, tip); return { ...REST, hip: [0, step * 0.5, 11.2], lean: 0.16, twist, handR: arc(deg, 10.5, z), handL: arc(deg > 0 ? -120 : -70, 8, 13), blade: d, footR: [3.4, -2 + step * 0.2, 1.6], footL: [-3.4, 2.5 + step, 1.6], trail: -twist * 3 }; };
const grip2 = (q: Pose, k = -5.5): Pose => ({ ...q, handL: [q.handR[0] + q.blade[0] * k - 1.5, q.handR[1] + q.blade[1] * k, q.handR[2] + q.blade[2] * k] });
const thrust = (ext: number, low = 0): Pose => ({ ...REST, hip: [0, ext * 3 - 1, 11.2 - low], lean: 0.1 + ext * 0.22, twist: 0.5 - ext * 0.9, handR: [4.5, ext * 10 - 3, 14 - low], blade: [-0.08, 0.99, 0.02], handL: [-1, 6 + ext * 7, 14.5 - low], footR: [3.6, -3.5, 1.6], footL: [-3.4, 2.5 + ext * 3.5, 1.6], trail: -ext * 4 });
const shoot = (draw: number, kick = 0): Pose => ({ ...REST, twist: 0.7, handL: [-1.5, 10.5 - kick, 17], handR: [2.5, 8.5 - draw * 8, 17], draw, footR: [4, -3, 1.6], footL: [-3, 3, 1.6], lean: 0.02 - kick * 0.05, hip: [0, -kick * 0.4, 11.4] });
const smash = (deg: number, step: number, low: number): Pose => { const r = deg * Math.PI / 180, z = 19 + Math.sin(r) * 10; return { ...REST, hip: [0, step * 0.5, 11.6 - low], lean: deg > 90 ? -0.24 : 0.5, handR: [2.5, step * 0.4 + Math.cos(r) * 9.5, z], handL: [-1, step * 0.4 + Math.cos(r) * 8, z - 1.5], blade: [0, Math.cos(r - 0.1), Math.sin(r - 0.1)], footR: [4, -4, 1.6], footL: [-3.6, step + 1.5, 1.6], trail: deg > 90 ? 2 : -4 }; };
const line = (deg: number, len: number, lag: number, drop: number, sag = 0): V3[] => Array.from({ length: 9 }, (_, i) => { const k = (i + 1) / 9, a = (deg + lag * (1 - k) * k * 2 - lag * k) * Math.PI / 180, r = len * k; return [Math.sin(a) * r, Math.cos(a) * r, -drop * k + Math.sin(k * Math.PI) * sag]; });
const COIL: V3[] = [[0.6, 1, -2.5], [1.8, 2.2, -5.5], [1.4, 3.4, -8.4], [-0.4, 3.2, -9.4], [-1.6, 1.8, -7.6], [-1, 0.6, -5], [0.8, 0.6, -4.4], [1.8, 1.8, -6.8]];
const punch = (e: number, low = 0): Pose => ({ ...REST, hip: [0, e * 2.4, 11.2 - low], lean: 0.12 + e * 0.12, twist: 0.45 - e * 1.05, handR: [5 - e * 3.4, 2 + e * 11, 15 + e], handL: [-5.4, 6 - e * 2, 16], blade: [-0.05, 1, 0.05], bladeL: [0.2, 0.75, 0.6], footR: [3.6, -3, 1.6], footL: [-3.4, 2.5 + e * 2.4, 1.6], trail: -e * 3 });
const other = (m: Pose): Pose => ({ ...m, twist: -m.twist, handR: [-m.handL[0], m.handL[1], m.handL[2]], handL: [-m.handR[0], m.handR[1], m.handR[2]], blade: m.bladeL ? [-m.bladeL[0], m.bladeL[1], m.bladeL[2]] : m.blade, bladeL: [-m.blade[0], m.blade[1], m.blade[2]] });
/** Aiming with one hand, or with both along a long gun. r: how far it has jumped back. */
const aim = (r: number, kick = false): Pose => ({ ...REST, hip: [0, -r * 0.5, 11.4], lean: 0.05 - r * 0.05, twist: -0.35, handR: [2.4, 11.5 - r * 1.6, 17 + r * 0.8], handL: [-7.4, -1, 14], blade: [-0.04, 1, r * 0.16], kick, footR: [3.6, 2.2, 1.6], footL: [-3.4, -3, 1.6], trail: r });
const level = (r: number, kick = false, up = 0): Pose => { const b: V3 = [-0.12, 0.99, r * 0.07 + up], h: V3 = [4.2, 3.4 - r * 1.5, 15.4]; return { ...REST, hip: [0, -r * 0.5, 11], lean: 0.1 - r * 0.06, twist: 0.5, handR: h, handL: [h[0] + b[0] * 7 - 1, h[1] + b[1] * 7, h[2] - 0.6 + b[2] * 7], blade: b, kick, footR: [4, -3.2, 1.6], footL: [-3.4, 3, 1.6], trail: r }; };
type Arms = (a: Anim, k: number, q: Pose, swinging: boolean) => Pose;
const heavy: Arms = (a, k, q, swinging) => {
  if (a === 'swing2') return smash([125, 145, 85, 8, -16, -18, 10][k], [-1, -2, 3, 6, 6.4, 5.8, 2.5][k], k < 2 ? 0 : 2); if (a === 'spin') return smash([140, 155, -18, -20, -18, 30, 30, 30][k], [-1, -2, 5, 5.5, 5, 2, 2, 2][k], k < 2 ? -1 : 3); if (swinging) return grip2(q, -4); if (a === 'charge') return smash(140 + (k === 3 ? 3 : 0), -2, 1.5);
  if (a === 'block') return { ...q, guard: 0, handR: [6, 6.5, 13], handL: [-6, 7, 17], blade: [-0.88, 0.05, 0.45] }; if (a === 'idle' || a === 'walk' || a === 'run') return { ...q, handR: [6.5, 4, 15], blade: [0.12, -0.72, 0.68] }; return q;
};
const upright = (q: Pose): Pose => ({ ...q, blade: [0.12, 0.16, 0.98], handR: [9, 3, 14 + q.handR[2] - 13] }), barred = (q: Pose): Pose => ({ ...q, guard: 0, handR: [7, 6, 13], handL: [-7, 7, 18], blade: [-0.9, 0.05, 0.36] });
const oneHand: Arms = (a, k, q, swinging) => {
  if (swinging) return aim([0.3, 0, 1.6, 1, 0.5, 0.2, 0.1][k], k === 2 || k === 3); if (a === 'charge') return aim(k === 3 ? 0.15 : 0); if (a === 'spin') return aim([0.2, 0, 2, 1.7, 0.6, 0.2, 0, 0][k], k === 2 || k === 3);
  if (a === 'block') return { ...q, guard: 0, handR: [2, 8, 17], handL: [-3, 8, 15], blade: [-0.5, 0.2, 0.84] }; if (a === 'idle' || a === 'walk' || a === 'run') return { ...q, blade: [0.05, 0.72, -0.68] }; return q;
};
const twoHand: Arms = (a, k, q, swinging) => {
  if (swinging) return level([0.3, 0, 2, 1.2, 0.6, 0.2, 0.1][k], k === 2 || k === 3); if (a === 'charge') return level(k === 3 ? 0.15 : 0, false, 0.02); if (a === 'spin') return level([0.2, 0, 2.6, 2.1, 0.8, 0.2, 0, 0][k], k === 2 || k === 3);
  if (a === 'block') return { ...barred(q), handR: [5, 7, 13], blade: [-0.8, 0.1, 0.55] }; if (a === 'cast') return { ...q, handR: [8, 1, 13], blade: [0.15, 0.6, -0.75] };
  if (a === 'idle' || a === 'walk' || a === 'run') { const b: V3 = [-0.74, 0.5, 0.4], h: V3 = [5.6, 4.6 + (q.handR[1] - q.handL[1]) * 0.08, q.handR[2] - 0.6]; return { ...q, handR: h, blade: b, handL: [h[0] + b[0] * 9.5, h[1] + b[1] * 9.5, h[2] + b[2] * 8 - 0.8] }; } return q;
};
const ARMS: Record<string, Arms> = {
  sword: (_, __, q) => q,
  trident: (a,k,q,s) => ARMS.spear(a,k,q,s),
  quarterstaff: (a,k,q,s) => a === 'idle' || a === 'walk' ? upright(q) : a === 'block' ? barred(q) : grip2(q,-6),
  warshield: (a,k,q,s) => { if (s || a === 'charge' || a === 'spin') { const e = a === 'charge' ? -0.45 : [-0.4,-0.5,0.8,1,0.65,0.2,0.1,0][k]; return {...punch(e), handR:[3.5,5+e*7,15.8],blade:[0,1,0],handL:[-6.3,4,15]}; } return {...q,handR:[5.5,7,15.5],blade:[0,1,0],guard:0}; },
 hammer: heavy, greatsword: heavy, pistol: oneHand, revolver: oneHand, crossbow: twoHand, repeater: twoHand, rifle: twoHand, cannon: twoHand,
  axe: (a, k, q, s) => a === 'spin' ? grip2(q, -3) : a === 'charge' ? grip2(q, -4) : heavy(a, k, q, s),
  spear: (a, k, q, s) => {
    if (s) return thrust([-0.35, -0.5, 0.5, 1, 0.9, 0.45, 0.1][k] * (a === 'swing2' ? 1.25 : 1), a === 'swing1' ? 2 : 0); if (a === 'charge') return thrust(-0.7 - (k === 3 ? 0.06 : 0), 2); if (a === 'spin') return thrust([-0.8, -0.8, 1.1, 1.15, 1.1, 0.4, 0.4, 0.4][k], 2.5);
    return a === 'block' ? barred(q) : a === 'run' ? { ...q, blade: [0.1, 0.93, 0.32] } : a === 'idle' || a === 'walk' || a === 'cast' ? upright(q) : q;
  },
  // The blade leads the sweep: towards the left going one way, towards the right coming back.
  scythe: (a, k, q, s) => {
    const flat = (m: Pose, way: number): Pose => { const [x, y] = m.blade, n = Math.hypot(x, y) || 1; return { ...grip2(m, -6), edge: [-way * y / n, way * x / n, 0] }; };
    if (a === 'swing2') return flat(swing([128, 110, 40, -40, -84, -92, -60][k], [-0.7, -0.75, 0, 0.6, 0.85, 0.8, 0.35][k], [19, 20, 16, 13, 13, 13, 14][k], [0.35, 0.3, 0, -0.05, 0, 0, -0.1][k], [0, 1, 3.5, 4.5, 4.5, 4, 2][k]), 1); if (s) return flat(q, a === 'swing0' ? 1 : -1); if (a === 'spin' || a === 'charge') return flat(q, 1);
    return a === 'block' ? { ...barred(q), edge: [0, 0.3, 0.9] } : a === 'hurt' || a === 'hop' ? { ...q, edge: [0, 1, 0.2] } : { ...upright(q), edge: a === 'run' ? [0.8, -0.6, 0] : [0.85, -0.5, 0] };
  },
  knives: (a, k, q, s) => {
    if (a === 'cast') return q; if (a === 'swing1') return { ...other({ ...swordPose('swing0', k), bladeL: [-0.3, 0.4, -0.86] }) };
    if (a === 'swing2') { const e = [150, 140, 70, 20, 0, 20, 50][k], z = [22, 23, 18, 14, 12, 12, 13][k]; return { ...q, hip: [0, 3, k < 2 ? 12 : 10], handR: arc(e * 0.55, 10, z), handL: arc(-e * 0.55, 10, z), blade: arc(e * 0.3 - 50, 1, k < 2 ? 0.5 : -0.3), bladeL: arc(50 - e * 0.3, 1, k < 2 ? 0.5 : -0.3) }; }
    if (a === 'spin' || a === 'charge') { const out = a === 'spin' && k > 1 && k < 5, j = k & 1; return { ...REST, hip: [0, out ? 2 : -1.5, 8.8 - j * 0.3], lean: 0.55, handR: out ? [9, -5 - j * 2, 14] : [9, 3, 11], handL: out ? [-9, -5 + j * 2, 14] : [-9, 3, 11], blade: out ? [0.5, -0.85, 0.1] : [0.35, 0.8, 0.4], bladeL: out ? [-0.5, -0.85, 0.1] : [-0.35, 0.8, 0.4], footR: [3.6, -6, 1.8], footL: [-3.6, 5, 1.6], trail: out ? -8 : 0 }; }
    if (a === 'block') return { ...q, guard: 0, handR: [2.5, 8, 16], handL: [-2.5, 8, 16], blade: [-0.6, 0.2, 0.78], bladeL: [0.6, 0.2, 0.78] }; return { ...q, blade: s ? q.blade : [0.2, 0.55, -0.55], bladeL: s ? [-0.3, 0.4, -0.86] : [-0.2, 0.55, -0.55] };
  },
  bow: (a, k, q, s) => {
    if (a === 'cast') return q; if (s) return shoot([0.4, 0.9, 1, 0, 0, 0, 0][a === 'swing2' ? k : k + 1] ?? 0, k > 1 && k < 5 ? 1 : 0); if (a === 'charge') return shoot(0.5 + Math.min(k, 2) * 0.25 + (k === 3 ? 0.04 : 0)); if (a === 'spin') return shoot(k < 2 ? 1 : 0, k > 1 && k < 5 ? 2 : 0);
    return a === 'block' ? { ...q, guard: 0, handL: [-1, 9, 15], handR: [6, 2, 13] } : { ...q, bladeL: [-(q.blade[0]), q.blade[1], q.blade[2]] };
  },
  gauntlets: (a, k, q) => {
    if (a === 'swing0') return punch([-0.2, 0.2, 1, 0.9, 0.5, 0.15][k]); if (a === 'swing1') return other(punch([-0.2, 0.2, 1, 0.9, 0.5, 0.15][k]));
    if (a === 'swing2') { const e = [-0.5, -0.4, 0.7, 1.2, 1.1, 0.7, 0.2][k], m = punch(e, e > 0.6 ? 1.4 : 0); return { ...m, lean: 0.1 + Math.max(0, e) * 0.3, twist: 0.7 - e * 1.2, hip: [0, Math.max(0, e) * 4, 11 - Math.max(0, e)] }; }
    if (a === 'charge') return { ...punch(-0.6, 2.4), handR: [7.5, -4, 9 + (k === 3 ? 0.5 : 0)], blade: [0, 0.7, -0.7] };
    if (a === 'spin') return k < 2 ? { ...punch(-0.6, 2.8), handR: [6, 0, 8], blade: [0, 0.9, 0.3] } : k < 5 ? { ...punch(0.6), hip: [0, 3, 14.5], lean: -0.12, twist: -0.4, handR: [1, 7, 31], handL: [-7, -1, 13], blade: [0, 0.2, 1], bladeL: [0, 0.3, -0.9], footR: [3, -2, 3.4], footL: [-3, 1, 4.6], trail: 5 } : { ...punch(0.1), handR: [5, 5, 18] };
    if (a === 'block') return { ...q, guard: 0, handR: [2.8, 7.4, 19], handL: [-2.8, 7.4, 19], blade: [-0.15, 0.25, 0.95], bladeL: [0.15, 0.25, 0.95] };
    if (a === 'idle' || a === 'walk') { const b = q.handR[2] - 13; return { ...q, handR: [6.4, 4.4 + q.handR[1] * 0.4, 14.5 + b], handL: [-6.4, 5 + q.handL[1] * 0.4, 14.5 + b], blade: [-0.15, 0.85, 0.5], bladeL: [0.15, 0.85, 0.5] }; } return a === 'cast' ? { ...q, blade: [0.1, 0.6, -0.8], bladeL: [0.05, 0.9, 0.4] } : { ...q, blade: [0.12, 0.6, -0.75], bladeL: [-0.12, 0.6, -0.75] };
  },
  whip: (a, k, q, s) => {
    if (s) {
      const reverse = a === 'swing1', overhead = a === 'swing2', n = overhead ? 7 : 6, phase = k / (n - 1);
      const dir = reverse ? -1 : 1, bend = [-150,-118,12,0,42,125,155][k] * dir;
      const extent = [20,23,27,28,25,19,14][k] * (overhead ? 1.07 : 1);
      const lash = Array.from({length: 14}, (_,i): V3 => { const u=(i+1)/14, theta=(bend+dir*(1-u)*85*Math.sin(phase*Math.PI)-dir*42*Math.sin(u*Math.PI)*(1-phase))*Math.PI/180; return [Math.sin(theta)*extent*u,Math.cos(theta)*extent*u,overhead ? Math.sin(u*Math.PI)*19*(1-phase)-3*u : Math.sin(u*Math.PI)*4-8*u]; });
      const out = k === 2 || k === 3;
      return {...q,hip:[0,out?1.2:0,11.35],handR:[reverse?-3:6,out?10:2,overhead&&k<2?22:16.5],handL:[-6.5,1.6,15.2],blade:[Math.sin(bend*Math.PI/180),Math.cos(bend*Math.PI/180),0.14],lash:k===n-1?COIL:lash};
    }
    if (a === 'charge') return {...q,lash:line(150,24+(k&1),90,10,5)};
    if (a === 'spin') return {...REST,hip:[0,0,11],lean:0.02,handR:[4,2,24],handL:arc(-80,8,13),blade:[0,0.2,0.96],footR:[4,-1,1.6],footL:[-4,1.5,1.6],trail:3,lash:line(-k*45,27,95,9,1)};
    return a==='block'?{...barred(q),blade:[-0.9,0.1,0.2],lash:COIL}:{...q,blade:[0.15,0.8,-0.4],lash:a==='run'?line(170,22,55,7,2):COIL};
  },
  staff: (a, k, q, s) => {
    if (s) { const e = [0, -0.2, 1, 0.9, 0.5, 0.2, 0.1][k]; return { ...REST, hip: [0, e * 2, 11.4], lean: 0.05 + e * 0.12, twist: 0.35 - e * 0.5, handR: [5, 5 + e * 5, 16 + e], blade: [-0.06, 0.25 + e * 0.6, 0.95 - e * 0.45], handL: [-4, 7 + e * 3, 18], footL: [-3.4, 2.5 + e * 2, 1.6], footR: [3.6, -2.5, 1.6], trail: -e * 2 }; }
    if (a === 'charge') return { ...REST, hip: [0, -0.6, 11.2], handR: [3.5, 7.5, 18 + (k === 3 ? 0.4 : 0)], handL: [-2.6, 8, 14], blade: [-0.05, 0.1, 0.99], trail: 2, lean: 0 }; if (a === 'spin') { const d = [3, 5, -3.5, -3.5, -3, 0, 0, 0][k]; return { ...REST, hip: [0, d < 0 ? 1.5 : 0, d < 0 ? 10 : 12.4], lean: d < 0 ? 0.22 : -0.06, handR: [3, 9, 16 + d], handL: [-3, 9, 12.5 + d], blade: [0, 0.05, 1], trail: -d }; }
    return a === 'block' ? barred(q) : a === 'run' ? { ...q, blade: [0.1, 0.93, 0.32] } : a === 'idle' || a === 'walk' || a === 'cast' ? upright(q) : q;
  },
  // The lamp hangs from its crook and trails behind each swing.
  lantern: (a, k, q, s) => {
    if (s) { const m = a === 'swing2' ? { ...q, blade: [0, 0.75, 0.66] as V3 } : { ...q, blade: [q.blade[0] * 0.86, q.blade[1] * 0.86, 0.5] as V3 }, d = a === 'swing1' ? -1 : 1, v = [0, 1, 4, 4, 1.5, 0, 0][k]; return { ...m, sway: a === 'swing2' ? [0, k < 2 ? 2 : v, k < 2 ? 0 : 1] : [d * v, 0, v * 0.3] }; }
    if (a === 'charge' || a === 'spin') { const up = a === 'charge' ? 0 : [0, 2, 4, 4, 3, 1, 0, 0][k]; return { ...REST, hip: [0, 0.4, 11.4], lean: -0.04, handR: [4.5, 6, 21 + up * 0.8 + (k === 3 ? 0.4 : 0)], handL: [-6, 5, 16 + up], blade: [-0.1, 0.62, 0.78], sway: [Math.sin(k * 2) * 1.4, 0, 0], trail: 2 }; }
    if (a === 'block') return { ...q, guard: 0, handR: [3, 7, 15], handL: [-4, 7, 14], blade: [-0.45, 0.25, 0.86] }; if (a === 'idle' || a === 'walk' || a === 'run' || a === 'cast') return { ...q, handR: [7.4, 4.4 + q.handR[1] * 0.3, 15 + (q.handR[2] - 13) * 0.6], blade: [0.1, 0.62, 0.78], sway: a === 'idle' ? [Math.sin(k) * 0.4, 0, 0] : [0, -1.6, 0] }; return { ...q, blade: [0.3, 0.5, 0.8] };
  },
  // Thrown flat from the wrist, across the body.
  cards: (a, k, q, s) => {
    const deal = (e: number, z: number, out: boolean): Pose => ({ ...REST, hip: [0, e * 1.8, 11.4], lean: 0.05 + e * 0.12, twist: -0.5 + e * 1, handR: [-3 + e * 8, 5 + e * 5.5, z], handL: [-6.4, 3, 14], blade: [0.1, 0.5, 0.86], kick: out, footL: [-3.4, 2 + e * 2, 1.6], footR: [3.4, -2, 1.6], trail: -e * 3 });
    if (s) return deal([0, -0.2, 1, 1, 0.7, 0.3, 0.1][k], [17, 17, 17, 17, 16, 15, 14][k], k === 2 || k === 3); if (a === 'charge') return { ...deal(0, 21 + (k === 3 ? 0.4 : 0), false), handR: [2, 7, 21] }; if (a === 'spin') return deal([-0.2, -0.3, 1.1, 1.1, 0.7, 0.2, 0, 0][k], 18, k === 2 || k === 3);
    return a === 'block' ? { ...q, guard: 0, handR: [2, 9, 16], handL: [-3, 8, 14], blade: [-0.3, 0.1, 0.95] } : a === 'idle' || a === 'walk' || a === 'run' || a === 'cast' ? { ...q, handR: [6.4, 4.6 + q.handR[1] * 0.35, 14.4 + (q.handR[2] - 13) * 0.6], blade: [0.15, 0.3, 0.94] } : { ...q, blade: [0.2, 0.4, 0.88] };
  },
  bell: (a, k, q, s) => {
    if (a === 'swing2') return smash([125, 145, 85, 20, -4, -8, 10][k], [-1, -2, 2, 4, 4.4, 4, 2][k], k < 2 ? 0 : 1); if (s) return q; if (a === 'charge') return { ...smash(120 + (k === 3 ? 3 : 0), -1, 0.6), lean: -0.14 };
    if (a === 'spin') { const d = [0.5, -0.5, 0.6, -0.6, 0.3, 0, 0, 0][k]; return { ...REST, hip: [0, 0, 12], lean: -0.05, handR: [4 + d * 3, 3, 28], handL: [-7, 4, 17], blade: [d, 0.2, -0.85], footR: [4, -1, 1.6], footL: [-4, 1.5, 1.6], trail: 3 }; }
    return a === 'idle' || a === 'walk' ? { ...q, handR: [8.6, 3.4 + q.handR[1] * 0.4, 16 + (q.handR[2] - 13)], blade: [0.12, 0.2, -0.97] } : a === 'run' ? { ...q, blade: [0.3, -0.7, -0.6] } : { ...q, blade: [0.4, -0.2, -0.85] };
  },
  wand: (a, k, q, s) => {
    const flick = (e: number, z: number): Pose => ({ ...REST, hip: [0, e * 1.6, 11.6], lean: 0.05 + e * 0.1, twist: 0.3 - e * 0.7, handR: [5.5 - e * 3, 3 + e * 8, z], handL: [-7.6, -1 - e * 2, 14], blade: [0, 0.25 + e * 0.74, 0.96 - e * 0.8], footL: [-3.4, 2 + e * 2, 1.6], footR: [3.4, -2, 1.6], trail: -e * 2 });
    if (s) return flick([0, -0.2, 1, 1, 0.6, 0.2, 0.1][k], [22, 24, 18, 17, 16, 15, 14][k]); if (a === 'charge') return flick(-0.1, 25 + (k === 3 ? 0.5 : 0)); if (a === 'spin') return flick([-0.2, -0.3, 1.1, 1.1, 0.7, 0.2, 0, 0][k], [25, 27, 19, 18, 17, 15, 14, 14][k]);
    return a === 'block' ? { ...q, guard: 0, handR: [2, 9, 16], handL: [-3, 8, 14], blade: [-0.5, 0.1, 0.86] } : a === 'idle' || a === 'walk' || a === 'run' ? { ...q, blade: [0.1, 0.75, 0.3] } : q;
  },
};
/** Poses of a defensive move, whatever it carries. */
function movePose(k: number, cls: number, w: number): Pose {
  if (cls === 4) { const j = k & 1; return k === 0 || k === 3 ? { ...REST, hip: [0, 1, 8.6], lean: -0.2, footR: [3, 6, 2], footL: [-3, 1, 1.6], handR: [8.5, -2, 13], handL: [-8, -4, 11], blade: [0.5, -0.6, 0.5], bladeL: [-0.5, -0.6, 0.5], trail: -4 } : { ...REST, hip: [0, 0, 4.4], lean: -0.86, nod: -0.5, footR: [2.6, 13.5, 2 + j * 0.6], footL: [-3, 8.5, 1.8], handR: [9, -4, 12 + j], handL: [-7.5, -9, 3.4], blade: [0.35, -0.5, 0.8], bladeL: [-0.7, -0.6, 0.35], trail: -9 - j }; }
  if (cls === 3) return [{ ...REST, hip: [0, -1, 9.6] as V3, lean: 0.3, handR: [8, 4, 14] as V3, handL: [-8, 5, 15] as V3 }, { ...REST, hip: [0, -2, 13.4] as V3, lean: 0.36, footR: [3.4, 3, 5.4] as V3, footL: [-3.4, 5.5, 4] as V3, handR: [9, 5, 17] as V3, handL: [-7, 9, 18] as V3, trail: 9 }, { ...REST, hip: [0, -1.6, 9.4] as V3, lean: 0.34, footR: [3.8, -5, 1.6] as V3, footL: [-3.6, 3.4, 1.6] as V3, handR: [9, 1, 13] as V3, handL: [-6, 8, 16] as V3, trail: 6 }, { ...REST, hip: [0, -0.6, 11.2] as V3, lean: 0.14 }].map(q => ({ ...q, blade: [0.25, 0.3, 0.9] as V3, edge: [0.85, -0.5, 0] as V3 }))[k];
  if (cls === 2) return k === 0 ? { ...REST, hip: [0, 0, 8.6], lean: 0.4, handR: [8.5, -5, 12], handL: [-8.5, -5, 12], blade: [0.2, -0.8, 0.5] } : k === 3 ? { ...REST, hip: [0, 0, 9], lean: 0.3, handR: [9, 1, 11], handL: [-9, 1, 11] } : { ...REST, hip: [0, 0, 11.4], lean: 0.42, nod: -0.3, footR: [2.8, -8, 6 + k], footL: [-2.8, -5.5, 4.4 + k * 0.4], handR: [10.5, 1.5, 30], handL: [-10.5, 1.5, 30], blade: [0.3, -0.9, -0.3], hang: k - 1, trail: -7 };
  const e = [-0.35, 1, 0.85, 0.3][k]; return { ...REST, hip: [0, e * 3.4, 10.6 - Math.max(0, e)], lean: 0.14 + Math.max(0, e) * 0.24, twist: -0.3 - e * 0.35, handL: [-0.6, 8.5 + e * 4.5, 16], handR: [8.5, -3 - e * 2, 14], blade: [0.35, -0.55, 0.75], footL: [-3.6, 3 + e * 4, 1.6], footR: [4, -3.6 - e, 1.6], guard: 1, trail: -e * 5, ...(WEAPONS[w].id === 'bell' ? { blade: [0.5, -0.5, -0.7] as V3 } : {}) };
}
/** Legs astride. The left hand holds the reins unless the weapon needs both. */
const BUSY = new Set(['bow', 'knives', 'crossbow', 'repeater', 'rifle', 'cannon']);
function seated(k: number, w: number, cls: number): Pose { const q = pose('idle', 0, w, cls); return { ...q, hip: [0, k ? 0.6 : 0, 12], lean: k ? 0.36 : 0.06, twist: 0, nod: k ? -0.2 : 0, footR: [7.2, k ? 0.6 : 3, 4.4], footL: [-7.2, k ? 0.6 : 3, 4.4], trail: k ? -6 : -1, ...(BUSY.has(WEAPONS[w].id) ? {} : { handL: [-2.6, k ? 9.5 : 7.6, k ? 13 : 13.4] as V3 }) }; }
/** Poses for one weapon. Movement is shared; only how the arms carry and use the weapon differs. */
export const pose = (a: Anim, k: number, w = 0, cls = ownerOf(w)): Pose => a === 'ride' ? seated(k, w, cls) : a === 'move' ? movePose(k, cls, w) : a === 'block' && cls === 5 ? { ...swordPose(a, k), blade: WEAPONS[w].id === 'bell' ? [0.4, -0.5, -0.75] : [0.35, -0.55, 0.75] } : ARMS[WEAPONS[w].id](a, k, swordPose(a, k), a === 'swing0' || a === 'swing1' || a === 'swing2');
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
    case 'move': case 'ride': return REST;
    case 'down': return { ...REST, prone: [0.25, 0.55, 0.85, 1, 1][k], hip: [0, 0, [11, 9, 6, 4.4, 4.4][k]] };
  }
}
