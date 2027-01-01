// What all cartoon creatures share: eyes that show a mood, and shapes that curve.
import type { Mat, RGB, V3 } from './sculpt.ts'; import { add, cross, dot3, sub, unit, type Dab, type Easel, type Ring, type Skin } from './figure/easel.ts';
export const INK: RGB = [38, 18, 46], WHITE: RGB = [255, 255, 255];
export type Mood = 'calm' | 'shut' | 'cross' | 'dizzy';
/** A pair of eyes on the front of something. x, z: where the middle of one is; w, h: half its breadth and height; glint: colour of the light from below. */
export interface Eyes { x: number; z: number; w: number; h: number; glint: RGB; mood: Mood; /** Colour round the pupil. Without it the eye is all dark. */ iris?: RGB }
/** What the eyes paint at a spot, or nothing where they are not. */
export function gaze(e: Eyes, x: number, z: number): Dab | null {
  const u = (Math.abs(x) - e.x) / e.w, v = (z - e.z) / e.h; if (Math.abs(u) > 1.5 || Math.abs(v) > 1.5) return null;
  if (e.mood === 'dizzy') return Math.abs(Math.abs(u) - Math.abs(v)) < 0.34 && Math.abs(u) < 1.15 && Math.abs(v) < 1 ? { color: INK } : null; if (e.mood === 'shut') return Math.abs(u) < 1.1 && Math.abs(v + 0.15 - u * u * 0.3) < 0.19 ? { color: INK } : null;
  const d = Math.hypot(u, v), lid = 0.36 + u * 0.42; if (e.mood === 'cross') { if (d < 1.3 && Math.abs(v - lid) < 0.2) return { color: INK }; if (v > lid) return null; } if (d >= 1) return null;
  const s = (x - Math.sign(x) * e.x) / e.w; if (Math.hypot((s + 0.36) / 0.42, (v - 0.34) / 0.3) < 1) return { color: WHITE }; if (Math.hypot((s - 0.34) / 0.3, (v + 0.52) / 0.2) < 1) return { color: e.glint };
  return { color: e.iris && d < 0.86 && Math.hypot(u / 0.5, v / 0.62) > 1 ? e.iris : INK };
}
/** A curved shape along points, thick as told at each. A pair gives breadth and depth. side: which way its breadth lies. */
export function tube(g: Easel, pts: readonly V3[], r: readonly (number | readonly [number, number])[], m: Skin | Mat, side: V3 = [1, 0, 0], fine = 3, seg = 9) {
  let x = side; return g.next().loft(pts.map((c, i): Ring => { const d = unit(sub(pts[Math.min(pts.length - 1, i + 1)], pts[Math.max(0, i - 1)])); x = add(x, d, -dot3(x, d)); x = Math.hypot(...x) < 0.05 ? unit(cross(d, Math.abs(d[2]) > 0.8 ? [0, 1, 0] : [0, 0, 1])) : unit(x); const q = r[i], [a, b] = typeof q === 'number' ? [q, q] : q; return { c, x, y: cross(d, x), rx: a, rf: b, rb: b }; }), m as Skin, fine, seg);
}
/** A thorn from a to b, bent towards `bend`, in one or two stuffs: its tip may be another. */
export function thorn(g: Easel, a: V3, b: V3, r: number, m: Skin | Mat, tip?: Skin | Mat, bend: V3 = [0, 0, 0]) { const at = (k: number): V3 => add(add(a, sub(b, a), k), bend, k * (1 - k) * 2), w = (k: number) => Math.max(0.05, r * (1 - k) ** 0.8), cut = tip ? 0.62 : 1; tube(g, [0, 0.35, 0.7, 1].map(k => at(k * cut)), [0, 0.35, 0.7, 1].map(k => w(k * cut)), m, [1, 0, 0], 1, 7); if (tip) tube(g, [0, 0.5, 1].map(k => at(cut - 0.03 + k * (1.03 - cut))), [0, 0.5, 1].map(k => w(cut + k * (1 - cut)) * (k ? 1 : 1.12)), tip, [1, 0, 0], 1, 7); }
/** A flat round mark lying on a surface at p, looking along n. */
export function patch(g: Easel, p: V3, n: V3, r: number, m: Skin | Mat, thick = 0.7) { const z = unit(n), x = unit(cross(z, Math.abs(z[2]) > 0.9 ? [0, 1, 0] : [0, 0, 1])); return g.next().egg(p, [r, r * 0.9, thick], m as Skin, x, cross(z, x), z); }
/** Something turned on a lathe: [height, radius] from one end to the other. at: where a point belongs. Painters get [angle from the front, height, 0]. */
export function lathe(g: Easel, shape: readonly (readonly [number, number])[], m: Skin | Mat, at: (x: number, y: number, z: number) => V3, both = false) { const C = 32; return g.next().mesh(shape.map(([z, r]) => Array.from({ length: C }, (_, c) => { const a = (c / C - 0.5) * 6.2832; return at(Math.sin(a) * r, Math.cos(a) * r, z); })), m as Skin, true, (i, c) => [(c / C - 0.5) * 6.2832, shape[i][0], 0], both); }
/** An eye on the side of a long head: dark, with a light in it. n: where it looks. */
export function eye(g: Easel, p: V3, n: V3, r: number, shut = false) { const z = unit(n), x = unit(cross([0, 0, 1], z)), y = cross(z, x); if (shut) return tube(g, [-1, 0, 1].map(k => add(add(add(p, z, 0.2), x, k * r), y, -0.2 - (1 - Math.abs(k)) * 0.5)), [0.15, 0.32, 0.15], DOT, x, 2, 6); g.next().egg(p, [r, r * 1.35, 0.55], DOT, x, y, z); g.next().egg(add(add(add(p, z, 0.45), x, -r * 0.25), y, r * 0.5), [r * 0.42, r * 0.46, 0.35], SHINE, x, y, z); return g; }
const DOT: Skin = { ramp: [INK, INK] }, SHINE: Skin = { ramp: [WHITE, WHITE] };
