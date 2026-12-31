// A tiny sculptor for pixel art. Figures are built from balls and limbs in 3D, then drawn straight to
// pixels with a few flat shades, dark outlines and per-pixel normals, so every pose and direction of a
// character stays consistent and reacts to the game's lights. Pure arrays: no canvas, so it runs in tests.
import { hash } from '../../sim/noise.ts';
export type RGB = readonly [number, number, number];
export interface Mat { ramp: RGB[]; /** Rough, leafy edges and speckled shading. */ leaf?: number; /** Lit from within; survives darkness. */ glow?: boolean; /** Covers upward faces, such as snow. */ cap?: Mat }
export type V3 = readonly [number, number, number];
export const rgb = (h: string): RGB => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
/** Shades from dark to light. */
export const mat = (colors: string, extra: Omit<Mat, 'ramp'> = {}): Mat => ({ ramp: colors.split(' ').map(rgb), ...extra });
/** Alpha written for glowing pixels. Sprite shaders read anything below 0.95 as light. */
export const GLOW = 200;
const LIGHT: V3 = [-0.46, 0.72, 0.52], INK: RGB = [34, 24, 44];

export class Sculpt {
  readonly w: number; readonly h: number; protected ox: number; protected oy: number; protected st: number; protected ct: number; protected F: [number, number] = [0, 1]; protected part = 0; protected k = 1; protected px: number;
  private depth: Float32Array; private id: Uint8Array; private shade: Float32Array; private nrm: Float32Array; private mats: (Mat | null)[]; private flat = new Map<number, [RGB, boolean]>(); /** Materials that stand in for others while something is drawn. */ swap: Map<Mat, Mat> | null = null;
  /** ox, oy: pixel where the figure's feet stand. tilt: how far the viewer looks down, in radians. px: pixels to a unit. */
  constructor(w: number, h: number, ox: number, oy: number, tilt = 0.36, px = 1) { this.px = this.k = px; this.w = w; this.h = h; this.ox = ox; this.oy = oy; this.st = Math.sin(tilt); this.ct = Math.cos(tilt); const n = w * h; this.depth = new Float32Array(n).fill(-1e9); this.id = new Uint8Array(n); this.shade = new Float32Array(n); this.nrm = new Float32Array(n * 3); this.mats = new Array(n).fill(null); }
  /** Facing: 0 looks at the viewer, a quarter turn looks right. */
  face(yaw: number) { this.F = [Math.sin(yaw), Math.cos(yaw)]; return this; }
  /** Everything placed after this is this much larger, measured from the feet. */
  zoom(k: number) { this.k = k * this.px; return this; }
  /** Starts a new body part. Edges between parts get a dark line. */
  next() { this.part++; return this; }
  /** Figure space (to its right, forward, up) to viewer space (screen right, towards viewer, up). */
  protected place(p: V3): V3 { const [fx, fy] = this.F, k = this.k; return [(-p[0] * fy + p[1] * fx) * k, (p[0] * fx + p[1] * fy) * k, p[2] * k]; }
  ball(p: V3, r: number, m: Mat, rv = r, zmin = -1e9, along?: V3) {
    r *= this.k; rv *= this.k; m = this.swap?.get(m) ?? m;
    const [cx, cy, cz] = this.place(p), { st, ct, w, h } = this, cv = cz * ct - cy * st, R = Math.max(r, rv) + 1, a = 1 / (r * r), b = 1 / (rv * rv), A = ct * ct * a + st * st * b, rough = m.leaf ?? 0;
    for (let y = Math.max(0, Math.floor(this.oy - cv - R)); y <= Math.min(h - 1, Math.ceil(this.oy - cv + R)); y++) for (let x = Math.max(0, Math.floor(this.ox + cx - R)); x <= Math.min(w - 1, Math.ceil(this.ox + cx + R)); x++) {
      const u = x + 0.5 - this.ox - cx, v = this.oy - y - 0.5 - cv, oy = -v * st, oz = v * ct, B = oy * ct * a + oz * st * b, D = B * B - A * (u * u * a + oy * oy * a + oz * oz * b - 1 + rough * hash(3, x, y, this.part)); if (D < 0) continue;
      const t = (-B + Math.sqrt(D)) / A, py = oy + t * ct, pz = oz + t * st; if (cz + pz < zmin) continue;
      const d = t + cy * ct + cz * st, i = y * w + x; if (d <= this.depth[i]) continue;
      let nx = u * a, ny = py * a, nz = pz * b; if (along) { const e = nx * along[0] + ny * along[1] + nz * along[2]; nx -= along[0] * e; ny -= along[1] * e; nz -= along[2] * e; } const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l; const nu = nz * ct - ny * st, nv = ny * ct + nz * st;
      let s = nx * LIGHT[0] + nu * LIGHT[1] + nv * LIGHT[2]; if (rough) s += (hash(7, x >> 1, y >> 1, this.part) - 0.5) * 0.75 * rough;
      this.depth[i] = d; this.id[i] = this.part; this.shade[i] = s; this.nrm[i * 3] = nx; this.nrm[i * 3 + 1] = nu; this.nrm[i * 3 + 2] = nv; this.mats[i] = m.cap && nz + (hash(9, x, y) - 0.5) * 0.4 > 0.5 ? m.cap : m; this.flat.delete(i);
    }
    return this;
  }
  /** A rounded rod. Shaded as one smooth surface, not as the balls it is made of. */
  limb(p: V3, q: V3, r0: number, r1: number, m: Mat) {
    const d: V3 = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], len = Math.hypot(...d), n = Math.max(1, Math.ceil(len / Math.max(0.7, Math.min(r0, r1) * 0.5))), [x, y, z] = this.place(d), l = Math.hypot(x, y, z) || 1, along: V3 = [x / l, y / l, z / l];
    for (let i = 0; i <= n; i++) { const k = i / n; this.ball([p[0] + d[0] * k, p[1] + d[1] * k, p[2] + d[2] * k], r0 + (r1 - r0) * k, m, undefined, undefined, i && i < n ? along : undefined); } return this;
  }
  /** A detail painted on the surface at p, such as an eye. Hidden when that spot faces away. */
  dot(p: V3, c: string, w = 1, h = 1, glow = false) { w *= this.px; h *= this.px; const [x, y, z] = this.place(p), d = y * this.ct + z * this.st, X = Math.round(this.ox + x - w / 2), Y = Math.round(this.oy - (z * this.ct - y * this.st) - h / 2); for (let j = Y; j < Y + h; j++) for (let i = X; i < X + w; i++) { const k = j * this.w + i; if (i >= 0 && j >= 0 && i < this.w && j < this.h && this.mats[k] && this.depth[k] < d + 1.6 * this.px) this.flat.set(k, [rgb(c), glow]); } return this; }
  /** Colour pixels and normal pixels, both RGBA. */
  render(outline = true): { color: Uint8ClampedArray<ArrayBuffer>; normal: Uint8ClampedArray<ArrayBuffer> } {
    const { w, h, mats, depth, id } = this, color = new Uint8ClampedArray(w * h * 4), normal = new Uint8ClampedArray(w * h * 4), put = (i: number, c: RGB, a: number) => color.set([c[0], c[1], c[2], a], i * 4);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x, m = mats[i], near = [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, y > 0 ? i - w : -1, y < h - 1 ? i + w : -1]; normal.set([128, 128, 255, 255], i * 4);
      if (!m) { if (!outline) continue; const k = near.find(k => k >= 0 && mats[k]); if (k !== undefined && k >= 0) { const c = mats[k]!.ramp[0]; put(i, [INK[0] * 0.6 + c[0] * 0.25, INK[1] * 0.6 + c[1] * 0.25, INK[2] * 0.6 + c[2] * 0.25], 255); } continue; }
      const f = this.flat.get(i); normal.set([128 + this.nrm[i * 3] * 127, 128 + this.nrm[i * 3 + 1] * 127, 128 + this.nrm[i * 3 + 2] * 127, 255], i * 4); if (f) { put(i, f[0], f[1] ? GLOW : 255); continue; }
      const n = m.ramp.length; let s = Math.floor((this.shade[i] * 0.62 + 0.42) * n); s = Math.max(0, Math.min(n - 1, s));
      if (outline && !m.glow && near.some(k => k >= 0 && mats[k] && id[k] !== id[i] && depth[k] - depth[i] > 1.6 * this.px)) { const c = m.ramp[0]; put(i, [c[0] * 0.86, c[1] * 0.82, c[2] * 0.9], 255); } else put(i, m.ramp[s], m.glow ? GLOW : 255);
    }
    return { color, normal };
  }
}
