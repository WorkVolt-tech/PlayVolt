// What heroes are made of. Villagers keep using ../figure alone, so nothing here can change how they look.
import { mat, rgb, type RGB, type V3 } from '../sculpt.ts'; import { Easel, add, cross, lerp, sub, unit, type Ring, type Skin } from '../figure/easel.ts';
import { onTrunk, shapeOf, type Shape } from '../figure/body.ts'; import type { Stance } from '../figure/motion.ts'; import { trim } from '../figure/wear.ts';
export type { RGB, V3 };
const mix = (a: RGB, b: RGB, k: number): RGB => [0, 1, 2].map(i => Math.round(lerp(a[i], b[i], k))) as unknown as RGB;
export const blend = mix;
/** Dyes for heroes: deep, cool shadows and clean, warm lights, further apart than a villager's. */
export const rich = (c: string, extra: Omit<Skin, 'ramp'> = {}): Skin => { const b = rgb(c); return { ramp: [mix(b, [14, 8, 44], 0.8), mix(b, [22, 10, 66], 0.56), mix(b, [44, 16, 84], 0.27), b, mix(b, [255, 226, 160], 0.2), mix(b, [255, 240, 200], 0.44), mix(b, [255, 252, 236], 0.72)], ...extra }; };
export const metal = (c: string, gloss: number): Skin => ({ ...mat(c), gloss });
export const STEEL = metal('#141a38 #2c3a68 #5a74a8 #98b4dc #d0e4fa #ffffff', 1.1), DARK = metal('#0c0c20 #1c2040 #343c68 #5c6898 #98a4cc #e4ecff', 1), GOLD = metal('#48201c #8c4a1c #d08c24 #ffc840 #ffe88c #fffdf0', 1), BRASS = metal('#381c20 #6c4024 #a87434 #dcb058 #f8dc98 #fffbe4', 0.8), SOLE = mat('#120c18 #201828 #3a2c34 #5a4648');
export const LINEN = rich('#f0e6d2'), HOSE = rich('#3a3650'), glow = (c: string): Skin => ({ ...mat(c), glow: true });
export const flat = (m: Skin, i = 3) => m.ramp[Math.min(i, m.ramp.length - 1)] as RGB;
/** The same names people choose from today, in colours for heroes: main cloth, second cloth, leather, and a lining that answers them. */
export const HERO_DYES = [['Forest', '#187a4a', '#f4b83c', '#6a3a26', '#b83a34'], ['River', '#1c58c8', '#f2ead4', '#4c3044', '#e8a030'], ['Ember', '#c8282c', '#f6b440', '#3c2434', '#2c3470'], ['Dusk', '#6434b4', '#f49848', '#3a2640', '#1c9494'], ['Sand', '#e0a040', '#147884', '#5c3428', '#8c2844'], ['Slate', '#26365e', '#e03c40', '#34283c', '#d4d8ec']] as const;
/** How the air moves cloth and hair: 0 to 1 of a gale, and where its waves are. */
export interface Air { wind: number; phase: number; T: number }
/** Everything a garment needs to know about who wears it. */
export interface Hero { g: HeroEasel; b: Shape; s: Stance; skin: Skin; hair: Skin; main: Skin; second: Skin; hide: Skin; lining: Skin; grips: [V3 | null, V3 | null]; air: Air; sex: number; /** The make worn on head, chest, back, hands and feet, or -1. */ on: readonly number[] }

/** Long legs, square shoulders and a narrow waist. Girth still follows the build someone chose. */
const bodies = new Map<number, Shape>();
export function heroShape(sex: number, build: number): Shape { const id = sex * 3 + build; let s = bodies.get(id); if (!s) { const b = shapeOf(sex, build); s = { ...b, hip: b.hip + 1.6, thigh: b.thigh + 0.8, shin: b.shin + 0.8, sh: b.sh + (sex ? 0.25 : 0.45), torso: b.torso.map(([z, x, f, r]) => [z, x * (z > 2.5 && z < 6 ? 0.93 : z > 8.5 && z < 12.5 ? sex ? 1.03 : 1.06 : 1), f * (z > 2.5 && z < 6 ? 0.94 : 1), r] as const) }; bodies.set(id, s); } return s; }

/** Adds what makes heroes stand out in any light: a bright edge towards the sun, a cool one away from it, and a deeper outline. */
export class HeroEasel extends Easel {
  override render(outline = true) {
    const r = super.render(outline), { color, normal } = r, w = Math.round(Math.sqrt(color.length / 4)), h = w, was = color.slice(), empty = (o: number) => was[o * 4 + 3] === 0; const edge = (o: number, d: number) => { const p = o + d; if (p < 0 || p >= w * h) return true; if (empty(p)) return true; return normal[p * 4] === 128 && normal[p * 4 + 1] === 128 && normal[p * 4 + 2] === 255; };
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const o = y * w + x, i = o * 4; if (was[i + 3] !== 255) continue; const line = normal[i] === 128 && normal[i + 1] === 128 && normal[i + 2] === 255; if (line) { color[i] = was[i] * 0.55 + 5; color[i + 1] = was[i + 1] * 0.5 + 3; color[i + 2] = was[i + 2] * 0.62 + 10; continue; }
      const nx = (normal[i] - 128) / 127, ny = (normal[i + 1] - 128) / 127, sun = -nx * 0.62 + ny * 0.78; let k = 0, c: RGB = [255, 244, 206]; if (sun > 0.25 && (edge(o, -1) || edge(o, -w))) k = 0.34 * Math.min(1, sun + 0.2); else if (nx > 0.35 && edge(o, 1)) { k = 0.2; c = [120, 176, 255]; }
      if (k) for (let e = 0; e < 3; e++) color[i + e] = lerp(was[i + e], c[e], k); }
    return r;
  }
}
// ---- shapes that several garments share
export const row = (n: number, f: (k: number, i: number) => V3): V3[] => Array.from({ length: n + 1 }, (_, i) => f(i / n, i));
/** Folds: a few deep ones, not many faint ones, so they still read from the game's distance. */
export const drape = (m: Skin, n = 3, deep = 1, edge?: Skin, at = 0.9): Skin => ({ ...m, paint: (a, t) => { if (edge && t > at) return { color: flat(edge), tone: 0.04 }; const own = m.paint?.(a, t, 0); if (own?.color) return own; const v = Math.sin(a * 6.2832 * n + t * 2); return { tone: (v > 0.55 ? 0.09 : v < -0.5 ? -0.15 : 0) * deep * Math.min(1, 0.35 + t) + (own?.tone ?? 0) }; } });
/** A strip of cloth that streams from a point: a scarf's end, a sash, a ribbon. */
export function ribbon({ g, air }: Hero, from: V3, long: number, wide: number, m: Skin, o: { side?: number; lag?: number; edge?: Skin; fork?: boolean; back?: number } = {}) {
  const N = 11, rows: V3[][] = [], lag = o.lag ?? 0; let p = from; const w = Math.max(0.14, air.wind); for (let i = 0; i <= N; i++) { const k = i / N, wave = Math.sin(air.phase - k * 5.2 + lag), d = unit([(o.side ?? 0) * (0.35 - k * 0.2) + wave * 0.34 * (0.35 + w), -(0.22 * (o.back ?? 1) + w * 1.15) + (w < 0.3 ? k * 0.12 : 0), -(1.02 - w * 0.92) + Math.cos(air.phase - k * 5.2 + lag) * 0.45 * w]); if (i) p = add(p, d, long / N); const across = unit(cross(d, unit([0.25 + wave * 0.3, -0.25, 1]))), W = wide * (0.72 + k * 0.5); rows.push([-1, -0.4, 0.4, 1].map(u => add(add(p, across, u * W), d, o.fork && i === N ? Math.abs(u) * 1.4 - 0.9 : 0))); }
  g.next().mesh(rows, { ...m, paint: (a, t) => o.edge && t > 0.84 && t < 0.94 ? { color: flat(o.edge) } : { tone: Math.sin(t * 13 + lag) * 0.1 + (a > 0.6 ? -0.06 : 0.03) } }, false, (r, c) => [c / 3, r / N, 0], true);
}
/** A cape hung from the shoulders, or from one of them. from, to: across the back, -1 the left shoulder to 1 the right. */
export function cape({ g, b, s, air }: Hero, m: Skin, lining: Skin, o: { from?: number; to?: number; low: number; wide?: number; edge?: Skin; cut?: (u: number) => number; out?: number; high?: number }) {
  const C = 22, R = 15, a0 = o.from ?? -1, a1 = o.to ?? 1, rows: V3[][] = [], T = air.T, lim: V3[] = []; for (const l of [s.legR, s.legL]) for (let i = 0; i <= 14; i++) { const t = i / 14 * 1.95, a = t <= 1 ? add(l.a, sub(l.j, l.a), t) : add(l.j, sub(l.b, l.j), t - 1); lim.push(a); }
  for (let r = 0; r <= R; r++) { const k = r / R, line: V3[] = []; for (let c = 0; c <= C; c++) { const u = lerp(a0, a1, c / C), low = o.low + (o.cut?.(u) ?? 0), z = lerp(b.shZ + (o.high ?? 1.6) - Math.abs(u) ** 3 * 0.5, low, k), w = (b.sh + 1.9) * (1 + (o.wide ?? 0.35) * k), fold = Math.sin(u * 9 + 0.8) * 0.7 * k, back = 3.3 * (1 - k) + Math.max(b.torso[4][3], b.torso[1][3]) * k + 0.9 + (o.out ?? 0) + Math.min(1, k * 2.4) * 0.9;
    let p = s.up(Math.sin(u * 1.45) * w * 1.04, -back + (1 - Math.cos(u * 1.3)) * (4.6 - k * 1.2) + fold, Math.max(z, -1)); if (z < -1) p = add(p, [0, 0, z + 1]); for (const q of lim) if (Math.abs(p[2] - q[2]) < 2.6 && Math.abs(p[0] - q[0]) < 3.2) p = [p[0], Math.min(p[1], q[1] - 2.9), p[2]];
    const wave = Math.sin(air.phase - k * 4.6 + u * 1.7); line.push(add(p, [wave * k * (0.35 + air.wind * 0.9), T * k ** 1.7 * 1.75 + wave * k * air.wind * 1.7, -T * k * k * 0.85 + Math.cos(air.phase - k * 4.6 + u * 1.7) * k * air.wind * 0.9])); } rows.push(line); }
  const inner = rows.map((l, i) => l.map(p => add(p, [0, 0.32 + (i < 2 ? 0.1 : 0), 0]))); g.next().mesh(inner, lining, false, (r, c) => [c / C, r / R, 0], true); g.next().mesh(rows, drape(m, 2.4, 1.25, o.edge, 0.93), false, (r, c) => [c / C, r / R, 0], true); return rows;
}
/** Layered plates over one shoulder. flare: how far the lowest edge stands out, point: a raised crest. */
export function plates({ g, b, s }: Hero, side: number, m: Skin, rim: Skin, o: { size?: number; n?: number; flare?: number; crest?: number } = {}) {
  const l = side > 0 ? s.armR : s.armL, u = unit(sub(l.j, l.a)), up = unit(add(s.way([side * 0.62, 0, 1], b.shZ), u, -0.3)), y = unit(cross(up, s.way([side, 0, 0], b.shZ))), x = cross(y, up), k = (o.size ?? 1) * (b.sh / 5.3 * 0.55 + 0.45), n = o.n ?? 3, at = add(add(l.a, up, 0.3), s.way([side, 0, 0], b.shZ), 0.75 * k); let top = at;
  for (let j = n - 1; j >= 0; j--) { const R = (3 + j * 0.5) * k, rows: V3[][] = []; for (let i = 0; i <= 6; i++) { const e = i / 6, a = e * 1.32, out = R * Math.sin(a) + (o.flare ?? 0.5) * e ** 4 * 1.2; rows.push(Array.from({ length: 22 }, (_, c) => { const w = c / 22 * 6.2832, cx = Math.cos(w) * side; return add(add(add(at, up, Math.cos(a) * R * 0.86 - j * 1.25 * k + (cx > 0 ? cx * e * 0.35 : -cx * e * e * 0.9)), x, Math.cos(w) * out * (cx < 0 ? 0.74 : 1)), y, Math.sin(w) * out * 0.98); })); } g.next().mesh(rows, m, true, (r, c) => [c / 22, r / 6, 0]); trim(g, [...rows[6], rows[6][0]], j === n - 1 || n < 3 ? rim : { ramp: m.ramp.slice(0, 3) }, j === n - 1 ? 0.36 : 0.24); if (!j) top = rows[0][0]; }
  if (o.crest) { const c = o.crest * k, p = (d: number, h: number): V3 => add(add(top, x, side * d), up, h); g.next().loft([[-1.4, 0, 0.5], [0.3, 0.5, 0.7], [2, 1.4, 0.55], [3.4, 3 + c, 0.08]].map(([d, h, w]): Ring => ({ c: p(d * k, h * k - 0.5), x: y, y: up, rx: w * 1.3, rf: w, rb: w })), rim, 3, 8); } return { at, up, x, y, k };
}
/** A belt that may sit askew, with a buckle. */
export function girdle({ g, b, s }: Hero, m: Skin, z: number, o = 1, wide = 1.3, slope = 0, buckle: Skin | null = GOLD) { const N = 30, ring = (h: number, e: number) => row(N, k => { const a = k * 4; return onTrunk(b, s, a, z + h + Math.cos(a * Math.PI / 2) * slope, o + e); }); g.next().mesh([ring(-wide / 2, -0.1), ring(-wide / 2, 0.32), ring(0, 0.45), ring(wide / 2, 0.32), ring(wide / 2, -0.1)], m, false, undefined, true); if (buckle) g.next().egg(onTrunk(b, s, 1, z, o + 0.55), [1.15, 0.45, 1.05], buckle, s.way([1, 0, 0], z), s.way([0, 1, 0], z), s.way([0, 0, 1], z)); }
