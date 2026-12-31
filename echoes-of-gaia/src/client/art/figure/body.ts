// The two bodies everyone starts from. A garment is the same body a little larger, so whatever is worn fits both,
// follows every bend, and cannot show skin through cloth.
import { rgb, type Mat, type RGB, type V3 } from '../sculpt.ts'; import { add, cross, dot3, lerp, lerp3, sub, unit, type Dab, type Easel, type Ring, type Skin } from './easel.ts'; import type { Frame, Limb, Stance } from './motion.ts';
/** A slice of a body part: where along it, then reach to the side, ahead and behind. */
type Cut = readonly [at: number, side: number, ahead: number, behind: number];
export interface Shape extends Frame { torso: readonly Cut[]; arm: readonly Cut[]; legs: readonly Cut[]; neck: number; skull: readonly (readonly [z: number, side: number, ahead: number, behind: number])[]; hand: number; foot: number; size: number }
const MALE: Shape = {
  hip: 21.3, thigh: 9.9, shin: 9.5, upper: 7.7, fore: 7.2, sh: 5.1, shZ: 12.1, leg: 2.05, head: 18.9, neck: 1.75, hand: 1, foot: 1, size: 1,
  torso: [[-2.4, 3, 2, 2.2], [-0.4, 4.2, 2.7, 3.3], [2.2, 4.1, 2.6, 2.7], [4.8, 3.75, 2.45, 2.2], [7.6, 4.5, 3, 2.7], [10.1, 5.15, 3.35, 3.1], [12, 5.1, 2.7, 3], [13.4, 3.5, 1.9, 2.4], [14.4, 2, 1.6, 1.8]],
  arm: [[0, 2.1, 2.1, 2.1], [0.28, 2.05, 1.95, 2.1], [0.6, 1.6, 1.75, 1.6], [0.95, 1.35, 1.3, 1.35], [1.25, 1.6, 1.5, 1.5], [1.6, 1.25, 1.2, 1.2], [2, 0.95, 0.8, 0.8]],
  legs: [[0, 2.6, 2.7, 2.9], [0.35, 2.6, 2.75, 2.5], [0.75, 2, 2.1, 1.9], [1, 1.75, 1.95, 1.6], [1.32, 1.85, 1.55, 2.25], [1.7, 1.35, 1.25, 1.4], [2, 1.15, 1.1, 1.2]],
  skull: [[-3.7, 0.7, 2.1, 0.4], [-3.35, 1.45, 2.75, 0.2], [-2.6, 1.95, 2.85, 0.9], [-1.6, 2.25, 2.8, 1.8], [-0.5, 2.42, 2.75, 2.6], [0.5, 2.5, 2.6, 3.05], [1.4, 2.6, 2.85, 3.2], [2.3, 2.5, 2.45, 3.05], [3.05, 1.95, 1.7, 2.35], [3.5, 1, 0.7, 1.3]],
};
const FEMALE: Shape = {
  hip: 20.5, thigh: 9.6, shin: 9.1, upper: 7.1, fore: 6.7, sh: 4.1, shZ: 11.7, leg: 2.1, head: 18.2, neck: 1.3, hand: 0.86, foot: 0.9, size: 1,
  torso: [[-2.4, 3.1, 2, 2.3], [-0.4, 4.35, 2.5, 3.4], [2, 3.95, 2.4, 2.7], [4.7, 2.95, 2.1, 1.9], [7.2, 3.45, 2.6, 2.2], [9.1, 3.95, 3.5, 2.5], [10.6, 3.95, 2.8, 2.6], [11.8, 3.85, 2.1, 2.5], [13, 2.6, 1.6, 2], [14, 1.5, 1.25, 1.4]],
  arm: [[0, 1.65, 1.6, 1.65], [0.28, 1.5, 1.45, 1.55], [0.6, 1.25, 1.3, 1.2], [0.95, 1.05, 1.05, 1.05], [1.25, 1.25, 1.2, 1.15], [1.6, 1, 0.95, 0.95], [2, 0.76, 0.66, 0.66]],
  legs: [[0, 2.65, 2.6, 2.9], [0.35, 2.5, 2.6, 2.4], [0.75, 1.8, 1.9, 1.75], [1, 1.5, 1.65, 1.4], [1.32, 1.6, 1.35, 1.95], [1.7, 1.15, 1.05, 1.2], [2, 0.98, 0.92, 1]],
  skull: [[-3.55, 0.55, 2.1, 0.4], [-3.2, 1.2, 2.6, 0.2], [-2.5, 1.7, 2.7, 0.9], [-1.6, 2.1, 2.65, 1.8], [-0.5, 2.36, 2.6, 2.6], [0.5, 2.46, 2.5, 3], [1.4, 2.5, 2.7, 3.15], [2.3, 2.42, 2.4, 3], [3.05, 1.9, 1.7, 2.3], [3.5, 1, 0.7, 1.3]],
};
/** Three builds. Muscle and girth change, height and reach do not, so nobody gains anything by it. */
const GIRTH = [0.92, 1, 1.12] as const;
const shapes = new Map<number, Shape>();
export function shapeOf(sex: number, build: number): Shape { const id = sex * 3 + build; let s = shapes.get(id); if (!s) { const b = sex ? FEMALE : MALE, g = GIRTH[build] ?? 1, w = (c: readonly Cut[], k: number) => c.map(([a, x, f, r]): Cut => [a, x * k, f * k, r * k]); s = { ...b, torso: w(b.torso, 1 + (g - 1) * 0.75), arm: w(b.arm, g), legs: w(b.legs, 1 + (g - 1) * 0.8), neck: b.neck * g, sh: b.sh * (1 + (g - 1) * 0.6) }; shapes.set(id, s); } return s; }
/** Heads are drawn a touch larger than life, so faces can be read. */
export const HEAD = 1.12;
const cut = (list: readonly Cut[], at: number): Cut => { let i = 0; while (i < list.length - 2 && at > list[i + 1][0]) i++; const a = list[i], b = list[i + 1], k = Math.max(0, Math.min(1, (at - a[0]) / (b[0] - a[0]))), e = k * k * (3 - 2 * k); return [at, lerp(a[1], b[1], e), lerp(a[2], b[2], e), lerp(a[3], b[3], e)]; };
export const torsoCut = (b: Shape, z: number) => cut(b.torso, z);
/** The trunk between two heights. o: how much larger, or how much by height. */
export function trunk(g: Easel, b: Shape, s: Stance, m: Skin, z0: number, z1: number, o: number | ((z: number) => number) = 0, bulge?: (a: number, z: number) => number, seg = 22) {
  const n = Math.max(3, Math.ceil((z1 - z0) / 1.3)), rings: Ring[] = []; for (let i = 0; i <= n; i++) { const z = lerp(z0, z1, i / n), [, x, f, r] = cut(b.torso, z), e = typeof o === 'number' ? o : o(z); rings.push({ c: s.up(0, 0, z), x: s.way([1, 0, 0], z), y: s.way([0, 1, 0], z), rx: x + e, rf: f + e, rb: r + e, round: 0.88, bulge: bulge && (a => bulge(a, z)) }); }
  return g.loft(rings, m, 2, seg, (_, a, t) => [a, lerp(z0, z1, t), 0]);
}
/** A place on the surface of the trunk. turn: quarter turns from its right, 1 is straight ahead. */
export const onTrunk = (b: Shape, s: Stance, turn: number, z: number, o = 0): V3 => { const [, x, f, r] = cut(b.torso, z), a = turn * Math.PI / 2, c = Math.cos(a), n = Math.sin(a), e = 0.88; return s.up(Math.sign(c) * Math.abs(c) ** e * (x + o), Math.sign(n) * Math.abs(n) ** e * ((n > 0 ? f : r) + o), z); };
/** Middle and direction of an arm or leg. t: 0 to 1 down to the joint, 1 to 2 beyond it. */
export function along(l: Limb, t: number): { c: V3; d: V3 } { const e = 0.24, u = unit(sub(l.j, l.a)), v = unit(sub(l.b, l.j)); if (t <= 1 - e) return { c: lerp3(l.a, l.j, t), d: u }; if (t >= 1 + e) return { c: lerp3(l.j, l.b, t - 1), d: v }; const k = (t - 1 + e) / (2 * e), p = lerp3(l.a, l.j, 1 - e), q = lerp3(l.j, l.b, e), a = lerp3(p, l.j, k), b = lerp3(l.j, q, k); return { c: lerp3(a, b, k), d: unit(add(lerp3(u, v, k), [0, 0, 0])) }; }
/** Arm or leg from t0 to t1. o: how much larger. */
export function limb(g: Easel, cuts: readonly Cut[], l: Limb, m: Skin, t0 = 0, t1 = 2, o: number | ((t: number) => number) = 0, seg = 14) {
  const n = Math.max(2, Math.ceil((t1 - t0) * 7)), rings: Ring[] = [], hinge = unit(cross(unit(sub(l.b, l.a)), l.pole)); for (let i = 0; i <= n; i++) { const t = lerp(t0, t1, i / n), { c, d } = along(l, t), [, x, f, r] = cut(cuts, t), e = typeof o === 'number' ? o : o(t), y = unit(cross(hinge, d)); rings.push({ c, x: hinge, y: dot3(y, l.pole) < 0 ? [-y[0], -y[1], -y[2]] : y, rx: x + e, rf: f + e, rb: r + e }); }
  return g.loft(rings, m, 2, seg, (_, a, t) => [a, lerp(t0, t1, t), 0]);
}
export const reach = (cuts: readonly Cut[], t: number) => { const c = cut(cuts, t); return Math.max(c[1], c[2], c[3]); };

const mix = (a: RGB, b: RGB, k: number): RGB => [0, 1, 2].map(i => Math.round(lerp(a[i], b[i], k))) as unknown as RGB;
/** Skin: warm shadows, soft light. */
export const skinMat = (c: string): Skin => { const b = rgb(c); return { ramp: [mix(b, [84, 24, 52], 0.62), mix(b, [140, 46, 58], 0.36), mix(b, [190, 90, 80], 0.12), b, mix(b, [255, 240, 214], 0.3), mix(b, [255, 246, 226], 0.5)] }; };
/** Cloth, hair and leather: shadows lean to violet, light to warm yellow. */
export const dyed = (c: string, extra: Omit<Skin, 'ramp'> = {}, soft = 1): Skin => { const b = rgb(c); return { ramp: [mix(b, [22, 12, 52], 0.72 * soft), mix(b, [34, 18, 66], 0.46 * soft), mix(b, [60, 30, 80], 0.18 * soft), mix(b, [255, 240, 200], 0.06), mix(b, [255, 242, 208], 0.27 * soft), mix(b, [255, 248, 226], 0.5 * soft)], ...extra }; };
export interface Face { eye: string; brow: string; lash: boolean; /** 0 plain, 1 freckles, 2 scar, 3 painted mark. */ mark: number; paint: string; beard: number; hair: Skin; shut: boolean; cry: boolean; /** Lines beside the mouth and under the eyes. */ old?: boolean }
/** The head, with its face painted on. Coordinates are the head's own: to its right, ahead, up. */
export function head(g: Easel, b: Shape, s: Stance, skin: Skin, f: Face) {
  const H = HEAD, eye = rgb(f.eye), dark: RGB = [38, 22, 34], white: RGB = [246, 240, 236], brow = f.hair.ramp[1], lip = mix(skin.ramp[2], [176, 52, 62], f.lash ? 0.55 : 0.28), blush = mix(skin.ramp[3], [226, 104, 92], 0.4), tint = rgb(f.paint), wide = f.lash ? 0.8 : 0.72, tall = f.lash ? 0.6 : 0.48;
  const paint = (x: number, y: number, z: number): Dab | null => {
    if (y < 0.7) return z < -2 && y < 0.2 ? { tone: -0.1 } : null; const m = Math.abs(x), e = (m - 1.16) / wide, v = z - 0.16 - Math.max(0, m - 1.1) * 0.16;
    if (f.shut) { if (Math.abs(e) < 1 && Math.abs(v + 0.25 - e * e * 0.18) < 0.16) return { color: dark }; } else if (Math.abs(e) < 1.12) {
      const top = tall * (1 - Math.max(0, e * e - 0.2) * 0.75), low = -tall * 0.92 * (1 - e * e * 0.75); if (v > top - 0.06 && v < top + (f.lash ? 0.34 : 0.24)) return { color: dark }; if (f.lash && e > 0.8 && v > 0.1 && v < top + 0.45) return { color: dark };
      if (Math.abs(e) < 1 && v <= top && v >= low) { const i = Math.hypot((m - 1.08) / 0.46, (v - 0.02) / 0.62); if (v > 0.12 && v < 0.42 && x - Math.sign(x) * 1.08 > -0.36 && x - Math.sign(x) * 1.08 < -0.02) return { color: [255, 255, 255] }; if (i < 0.45) return { color: dark }; if (i < 1) return { color: v > 0.15 ? mix(eye, dark, 0.45) : eye }; return { color: white }; }
      if (v < low && v > low - 0.2) return { tone: -0.1 };
    }
    const bz = 1.16 + (m - 0.5) * 0.16 - Math.max(0, m - 1.5) * 0.45 - (f.cry ? Math.max(0, 1.2 - m) * 0.35 : 0); if (m > 0.42 && m < 2.05 && Math.abs(z - bz) < (f.lash ? 0.15 : 0.23)) return { color: brow, cover: 0.85 };
    if (m < 0.34 && z > -1.15 && z < -0.9) return { tone: -0.26 }; if (m < 0.75 - (z + 1.9) ** 2 && Math.abs(z + 1.92) < (f.cry ? 0.34 : 0.13)) return { color: f.cry ? [92, 26, 38] : mix(lip, dark, 0.35) }; if (m < 0.6 && z < -2.03 && z > -2.36) return { color: lip, cover: f.lash ? 0.8 : 0.5, tone: 0.05 };
    if (f.beard && z < -1.1) { const line = f.beard === 1 ? m < 0.95 && z < -2.35 || (m < 0.95 && z > -1.6 && z < -1.25) : z < -0.9 - (m < 1.1 ? 0.35 : 0) + Math.max(0, m - 1.4) * 0.9; if (line && !(m < 0.72 && z > -2.45 && z < -1.62)) return { color: f.hair.ramp[2], cover: f.beard === 1 ? 0.75 : 0.85, tone: Math.sin(x * 9 + z * 3) * 0.05 }; }
    if (f.mark === 3 && ((Math.abs(m - 1.5) < 0.24 && z < -0.55 && z > -1.75) || (Math.abs(m - 0.95) < 0.2 && z < -0.75 && z > -1.35))) return { color: tint, cover: 0.9 }; if (f.mark === 2 && Math.abs(x - 1.15 - (z + 0.2) * 0.16) < 0.14 && z > -1.5 && z < 1.9) return { color: mix(skin.ramp[4], [255, 206, 196], 0.5) }; if (f.mark === 1 && m < 1.9 && z < -0.35 && z > -1.25 && Math.sin(x * 11.3) * Math.sin(z * 12.7 + x * 3) > 0.45) return { color: skin.ramp[1], cover: 0.55 };
    if (f.old && (Math.abs(m - 0.95 - (-0.9 - z) * 0.28) < 0.1 && z < -0.95 && z > -2.1 || Math.abs(z + 0.75 + (m - 1.2) ** 2 * -0.4) < 0.09 && m > 0.7 && m < 1.8)) return { tone: -0.17 }; const c = Math.hypot(m - 1.55, (z + 0.95) * 1.2); if (c < 0.85) return { color: blush, cover: (f.lash ? 0.42 : 0.24) * (1 - c / 0.85) }; return null;
  };
  const face: Skin = { ...skin, paint }, x = unit(sub(s.head(1, 0, 0), s.head(0, 0, 0))), y = unit(sub(s.head(0, 1, 0), s.head(0, 0, 0))), rings = b.skull.map(([z, w, a, r]): Ring => ({ c: s.head(0, 0, z * H), x, y, rx: w * H, rf: a * H, rb: r * H, round: 0.92 }));
  g.next().loft(rings, face, 3, 26, (p, _, __) => { const o = sub(p, s.head(0, 0, 0)), up = unit(sub(s.head(0, 0, 1), s.head(0, 0, 0))); return [dot3(o, x) / H, dot3(o, y) / H, dot3(o, up) / H]; });
  const h = (u: number, v: number, w: number) => s.head(u * H, v * H, w * H), nose = (z: number, w: number, a: number): Ring => ({ c: h(0, 2.35, z), x, y, rx: w * H, rf: a * H, rb: 0.2 }); g.loft([nose(0.75, 0.24, 0.42), nose(0, 0.3, 0.66), nose(-0.6, 0.5, f.lash ? 0.98 : 1.12), nose(-0.95, 0.5, 0.6)], skin, 2, 8);
  for (const q of [1, -1]) g.next().egg(h(q * 2.55, -0.35, -0.2), [0.42 * H, 0.62 * H, 0.95 * H], skin, x, y);
}
export function neck(g: Easel, b: Shape, s: Stance, m: Skin) { const a = s.up(0, -0.1, b.shZ + 0.9), z = s.head(0, -0.7, -1.8), x = s.way([1, 0, 0], b.shZ), y = s.way([0, 1, 0], b.shZ), r = b.neck; g.next().loft([{ c: a, x, y, rx: r * 1.35, rf: r * 1.1, rb: r * 1.25 }, { c: lerp3(a, z, 0.4), x, y, rx: r, rf: r, rb: r * 1.05 }, { c: z, x, y, rx: r * 1.02, rf: r, rb: r }], m, 3, 12); }
/** A hand round a grip, or open and at ease. grip: which way the shaft runs. */
export function hand(g: Easel, b: Shape, l: Limb, m: Skin, side: number, grip: V3 | null) {
  const k = b.hand, d = unit(sub(l.b, l.j)); if (grip) { const u = unit(grip), out = unit(sub(d, [u[0] * dot3(d, u), u[1] * dot3(d, u), u[2] * dot3(d, u)])), n = cross(u, out); g.next().egg(add(l.b, out, 0.15), [1.3 * k, 1.12 * k, 1.35 * k], m, out, n, u, (_, __, t) => [t, 0, 0]); g.egg(add(add(l.b, n, 0.85 * k), u, 0.7 * k), [0.55 * k, 0.5 * k, 0.8 * k], m, out, n, u); return; }
  const x = unit(cross(d, l.pole)), y = cross(x, d); g.next().egg(add(l.b, d, 0.9 * k), [0.72 * k, 1.1 * k, 1.7 * k], m, x, y, d); g.egg(add(add(l.b, d, 0.6 * k), y, 1 * k), [0.42 * k, 0.45 * k, 0.95 * k], m, x, y, unit(add(d, y, 0.35))); void side;
}
/** Shoe or bare foot. o: how much larger than the foot. */
export function foot(g: Easel, b: Shape, l: Limb, toe: V3, m: Skin, o = 0.35, sole?: Mat) {
  const k = b.foot, down = unit(sub(l.b, l.j)), side = unit(cross(toe, [0, 0, 1])), up = unit(cross(side, toe)), base = add(l.b, up, -2.3 + 0.95); void down; const r = (f: number, w: number, a: number, u: number): Ring => ({ c: add(add(base, toe, f * k), up, a), x: side, y: up, rx: (w + o) * k, rf: (u + o) * k, rb: 0.95 + a });
  g.next().loft([r(-1.9, 0.8, 0.1, 0.9), r(-1.2, 1.15, 0.05, 1.9), r(0.2, 1.2, 0, 1.9), r(1.6, 1.35, -0.1, 0.95), r(3.1, 1.3, -0.2, 0.45), r(4.1, 0.75, -0.25, 0.2)], m, 2, 12); if (sole) { const q = (f: number, w: number): Ring => ({ c: add(add(base, toe, f * k), up, -0.7), x: side, y: up, rx: (w + o + 0.16) * k, rf: 0.3, rb: 0.36 }); g.loft([q(-2.05, 0.8), q(-1.2, 1.15), q(0.2, 1.1), q(1.6, 1.35), q(3.1, 1.3), q(4.25, 0.75)], sole, 2, 10); }
}
