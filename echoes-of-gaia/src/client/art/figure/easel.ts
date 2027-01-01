// Draws smooth bodies, cloth and hair as pixel art. Shapes are meshes, so limbs bend like limbs and cloth hangs like
// cloth; the picture is then put together from flat tones, soft shadows of its own and a coloured outline.
// It speaks the same language as Sculpt (ball, limb, dot), so every weapon drawn for that works here too.
import { GLOW, Sculpt, rgb, type Mat, type RGB, type V3 } from '../sculpt.ts';
/** What a painter may do to one spot: lighten or darken it, or cover it with a colour. */
export interface Dab { tone?: number; color?: RGB; cover?: number }
export interface Skin extends Mat { /** 0 dull to 1 polished. */ gloss?: number; /** Called with the spot's own coordinates on the shape. */ paint?: (a: number, b: number, c: number) => Dab | null; /** Where there is no cloth at all, so what is beneath shows. */ hole?: (a: number, b: number, c: number) => boolean }
/** One slice through a shape: its middle, two axes across it, and how far it reaches along each. */
export interface Ring { c: V3; x: V3; y: V3; rx: number; /** Forward and backward reach. */ rf: number; rb: number; /** 1 is an ellipse, lower is boxier. */ round?: number; /** Extra reach by angle, 0 to its right, a quarter turn ahead. */ bulge?: (a: number) => number }
export const add = (a: V3, b: V3, k = 1): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
export const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const dot3 = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const unit = (a: V3): V3 => { const n = Math.sqrt(a[0] * a[0] + a[1] * a[1] + a[2] * a[2]) || 1; return [a[0] / n, a[1] / n, a[2] / n]; };
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
export const lerp3 = (a: V3, b: V3, k: number): V3 => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
const LIGHT = unit([-0.5, 0.7, 0.55]), HALF = unit([LIGHT[0], LIGHT[1], LIGHT[2] + 1]), SS = 2, INK: RGB = [26, 18, 38], LEVELS = 11;
/** The five tones of a cartoon. */
const step = (v: number) => v < 0.3 ? 0.28 : v < 0.5 ? 0.42 : v < 0.86 ? 0.56 : v < 1.02 ? 0.7 : 0.86;
const spline = (a: number, b: number, c: number, d: number, t: number) => b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));

/** What a figure is made of, for drawing one thing alone and for finding out what hides what. */
export const LAYER = { skin: 0, legs: 1, feet: 2, chest: 3, hands: 4, cloak: 5, hair: 6, head: 7, weapon: 8, extra: 9 } as const;
export class Easel extends Sculpt {
  private W: number; private H: number; private z: Float32Array; private who: Int16Array; private of: Uint8Array; private n: Float32Array; private uv: Float32Array; private kinds: Skin[] = []; private spots: [V3, RGB, number, number, boolean][] = [];
  /** What is being drawn now, from LAYER, and what each part belongs to. */ layer = 0; private layers: number[] = []; /** Draws one layer and leaves the rest out. */ only: number | null = null;
  private box = [1e9, 1e9, -1e9, -1e9]; private U: number;
  /** Bends all space, for a tumble or a fall. */ warp: ((p: V3) => V3) | null = null;
  /** Thins rods and balls, but not their length. Weapons were drawn for stouter hands. */ slim = 1;
  /** Cartoon shading: five flat tones with clean steps, and softer painted folds. Heroes and creatures have it, villagers do not. */ toon = false;
  constructor(w: number, h: number, ox: number, oy: number, tilt = 0.36, px = 1) { super(1, 1, ox, oy, tilt, px); (this as { w: number }).w = w; (this as { h: number }).h = h; this.U = px * SS; this.W = w * SS; this.H = h * SS; const n = this.W * this.H; this.z = new Float32Array(n).fill(-1e9); this.who = new Int16Array(n).fill(-1); this.of = new Uint8Array(n); this.n = new Float32Array(n * 3); this.uv = new Float32Array(n * 3); }
  private kind(m: Mat) { m = this.swap?.get(m) ?? m; let i = this.kinds.indexOf(m as Skin); if (i < 0) i = this.kinds.push(m as Skin) - 1; return i; }
  /** A surface given as rows of points. wrap: each row closes on itself. marks: the painter's coordinates. */
  mesh(rows: V3[][], m: Skin, wrap: boolean, marks?: (r: number, c: number) => V3, both = false) {
    if (this.only !== null && this.layer !== this.only) return this; this.layers[this.part] = this.layer; const R = rows.length, C = rows[0].length, n = R * C, V = new Float32Array(n * 9), at = new Float64Array(n * 3), { st, ct } = this, kind = this.kind(m); let q = 0;
    for (const row of rows) for (const p of row) { const v = this.place(this.warp ? this.warp(p) : p); at[q++] = v[0]; at[q++] = v[1]; at[q++] = v[2]; }
    let out = 0; for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) {
      const p = (r * C + c) * 3, l = (r * C + (wrap ? (c + C - 1) % C : Math.max(0, c - 1))) * 3, h = (r * C + (wrap ? (c + 1) % C : Math.min(C - 1, c + 1))) * 3, u = (Math.max(0, r - 1) * C + c) * 3, d = (Math.min(R - 1, r + 1) * C + c) * 3;
      const x = at[p], y = at[p + 1], z = at[p + 2], ax = at[h] - at[l], ay = at[h + 1] - at[l + 1], az = at[h + 2] - at[l + 2], bx = at[d] - at[u], by = at[d + 1] - at[u + 1], bz = at[d + 2] - at[u + 2]; let nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx;
      if (nx * nx + ny * ny + nz * nz < 1e-12) { /* A point where a row has shrunk to nothing: away from the row's middle, or from the next row. */ let mx = 0, my = 0, mz = 0; for (let e = r * C * 3; e < (r * C + C) * 3; e += 3) { mx += at[e] * (1 / C); my += at[e + 1] * (1 / C); mz += at[e + 2] * (1 / C); } nx = x - mx; ny = y - my; nz = z - mz; if (Math.sqrt(nx * nx + ny * ny + nz * nz) < 1e-6) { const o = (r ? (r - 1) * C + c : C + c) * 3; nx = x - at[o]; ny = y - at[o + 1]; nz = z - at[o + 2]; } }
      const f = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1; nx /= f; ny /= f; nz /= f; const k = marks ? marks(r, c) : null, o = p * 3; V[o] = (this.ox + x) * SS; V[o + 1] = (this.oy - (z * ct - y * st)) * SS; V[o + 2] = y * ct + z * st; V[o + 3] = nx; V[o + 4] = nz * ct - ny * st; V[o + 5] = ny * ct + nz * st; V[o + 6] = k ? k[0] : c / C; V[o + 7] = k ? k[1] : r / (R - 1); V[o + 8] = k ? k[2] : 0; if (wrap) { const q = (r * C + (c + (C >> 1)) % C) * 3; out += (x - at[q]) * nx + (y - at[q + 1]) * ny + (z - at[q + 2]) * nz; }
    }
    if (out < 0) for (let i = 0; i < n; i++) { const o = i * 9; V[o + 3] *= -1; V[o + 4] *= -1; V[o + 5] *= -1; }
    for (let r = 0; r < R - 1; r++) for (let c = 0; c < (wrap ? C : C - 1); c++) { const a = r * C + c, b = r * C + (c + 1) % C; this.tri(V, a, b, a + C, kind, both); this.tri(V, b, b + C, a + C, kind, both); }
    return this;
  }
  private tri(V: Float32Array, a: number, b: number, c: number, kind: number, both: boolean) {
    a *= 9; b *= 9; c *= 9; const { W, H, z, who, of, n, uv, part, box } = this, ax = V[a], ay = V[a + 1], bx = V[b], by = V[b + 1], cx = V[c], cy = V[c + 1], area = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax); if (Math.abs(area) < 1e-7) return;
    const x0 = Math.max(0, Math.ceil(Math.min(ax, bx, cx) - 0.5)), x1 = Math.min(W - 1, Math.floor(Math.max(ax, bx, cx) - 0.5)), y0 = Math.max(0, Math.ceil(Math.min(ay, by, cy) - 0.5)), y1 = Math.min(H - 1, Math.floor(Math.max(ay, by, cy) - 0.5)); if (x0 > x1 || y0 > y1) return;
    box[0] = Math.min(box[0], x0); box[1] = Math.min(box[1], y0); box[2] = Math.max(box[2], x1); box[3] = Math.max(box[3], y1);
    const hole = this.kinds[kind].hole, k = 1 / area, da = (by - cy) * k, db = (cy - ay) * k, az = V[a + 2], bz = V[b + 2], cz = V[c + 2];
    for (let y = y0; y <= y1; y++) { const Y = y + 0.5; let inside = false, wa = ((bx - x0 - 0.5) * (cy - Y) - (by - Y) * (cx - x0 - 0.5)) * k, wb = ((cx - x0 - 0.5) * (ay - Y) - (cy - Y) * (ax - x0 - 0.5)) * k;
      for (let x = x0; x <= x1; x++, wa += da, wb += db) { const wc = 1 - wa - wb; if (wa < -1e-5 || wb < -1e-5 || wc < -1e-5) { if (inside) break; continue; } inside = true; const i = y * W + x, d = wa * az + wb * bz + wc * cz; if (d <= z[i]) continue; const l0 = wa * V[a + 6] + wb * V[b + 6] + wc * V[c + 6], l1 = wa * V[a + 7] + wb * V[b + 7] + wc * V[c + 7], l2 = wa * V[a + 8] + wb * V[b + 8] + wc * V[c + 8]; if (hole && hole(l0, l1, l2)) continue;
        z[i] = d; who[i] = part; of[i] = kind; const j = i * 3; let nx = wa * V[a + 3] + wb * V[b + 3] + wc * V[c + 3], ny = wa * V[a + 4] + wb * V[b + 4] + wc * V[c + 4], nz = wa * V[a + 5] + wb * V[b + 5] + wc * V[c + 5]; if (nz < 0) { if (both) { nx = -nx; ny = -ny; } nz = -nz; } n[j] = nx; n[j + 1] = ny; n[j + 2] = nz; uv[j] = l0; uv[j + 1] = l1; uv[j + 2] = l2; } }
  }
  /** A smooth skin drawn over slices. fine: slices added between each two. Painters get [angle in turns, length 0 to 1, 0] unless told otherwise. */
  loft(rings: Ring[], m: Skin, fine = 3, seg = 16, marks?: (p: V3, a: number, t: number) => V3) {
    const n = rings.length, rows: V3[][] = [], info: number[] = [], one = (r: Ring, a: number): V3 => { let x = Math.cos(a), y = Math.sin(a); if (r.round && r.round !== 1) { const e = r.round; x = Math.sign(x) * Math.abs(x) ** e; y = Math.sign(y) * Math.abs(y) ** e; } const b = r.bulge ? 1 + r.bulge(a) : 1, X = x * r.rx * b, Y = y * (y > 0 ? r.rf : r.rb) * b; return [r.c[0] + r.x[0] * X + r.y[0] * Y, r.c[1] + r.x[1] * X + r.y[1] * Y, r.c[2] + r.x[2] * X + r.y[2] * Y]; };
    const pts = rings.map(r => Array.from({ length: seg }, (_, c) => one(r, c / seg * Math.PI * 2)));
    for (let i = 0; i < n - 1; i++) for (let f = 0; f < fine; f++) { const t = f / fine, A = pts[Math.max(0, i - 1)], B = pts[i], C = pts[i + 1], D = pts[Math.min(n - 1, i + 2)]; rows.push(B.map((b, c): V3 => { const a = A[c], q = C[c], d = D[c]; return [spline(a[0], b[0], q[0], d[0], t), spline(a[1], b[1], q[1], d[1], t), spline(a[2], b[2], q[2], d[2], t)]; })); info.push((i + t) / (n - 1)); }
    rows.push(pts[n - 1]); info.push(1); const cap = (r: V3[]) => { const mid = r.reduce((a, b) => add(a, b, 1 / seg), [0, 0, 0] as V3); return r.map(() => mid); }; rows.unshift(cap(rows[0])); info.unshift(info[0]); rows.push(cap(rows[rows.length - 1])); info.push(1);
    return this.mesh(rows, m, true, (r, c) => marks ? marks(rows[r][c], c / seg, info[r]) : [c / seg, info[r], 0]);
  }
  /** An egg with its own axes. */
  egg(c: V3, r: V3, m: Skin, x: V3 = [1, 0, 0], y: V3 = [0, 1, 0], z: V3 = [0, 0, 1], marks?: (p: V3, a: number, t: number) => V3) { const N = 7, seg = 14, rows: V3[][] = []; for (let i = 0; i <= N; i++) { const a = i / N * Math.PI, s = Math.sin(a), h = -Math.cos(a) * r[2]; rows.push(Array.from({ length: seg }, (_, k) => { const b = k / seg * Math.PI * 2; return add(add(add(c, x, Math.cos(b) * s * r[0]), y, Math.sin(b) * s * r[1]), z, h); })); } return this.mesh(rows, m, true, marks && ((i, k) => marks(rows[i][k], k / seg, i / N))); }
  override ball(p: V3, r: number, m: Mat, rv = r, zmin = -1e9) { const q = this.slim; return this.egg(zmin > -1e8 ? [p[0], p[1], Math.max(p[2], zmin)] : p, [r * q, r * q, rv * q], m); }
  override limb(p: V3, q: V3, r0: number, r1: number, m: Mat) {
    r0 *= this.slim; r1 *= this.slim; const d = unit(sub(q, p)), x = unit(cross(d, Math.abs(d[2]) > 0.8 ? [0, 1, 0] : [0, 0, 1])), y = cross(x, d), seg = 10, rows: V3[][] = []; if (Math.hypot(...sub(q, p)) < 1e-6) return this.egg(p, [r0, r0, r0], m);
    const ring = (c: V3, r: number) => rows.push(Array.from({ length: seg }, (_, k) => { const a = k / seg * Math.PI * 2; return add(add(c, x, Math.cos(a) * r), y, Math.sin(a) * r); })); for (const e of [1.5, 0.9, 0.45, 0]) ring(add(p, d, -Math.sin(e) * r0), Math.max(1e-3, Math.cos(e) * r0)); for (const e of [0, 0.45, 0.9, 1.5]) ring(add(q, d, Math.sin(e) * r1), Math.max(1e-3, Math.cos(e) * r1)); return this.mesh(rows, m, true);
  }
  override dot(p: V3, c: string, w = 1, h = 1, glow = false) { if (this.only !== null && this.layer !== this.only) return this; this.spots.push([this.warp ? this.warp(p) : p, rgb(c), w, h, glow]); return this; }
  /** The layer in front at every point of the drawing, twice as fine as the picture, or -1, and how near it is. For tests of what shows through what. */
  front(): { w: number; h: number; layer: Int8Array; /** How near to the eye, in units. */ near: Float32Array } { return { w: this.W, h: this.H, near: this.z.map(v => v / this.px), layer: Int8Array.from(this.who, q => q < 0 ? -1 : this.layers[q]) }; }
  override render(outline = true) {
    const { w, h, W, H, z, who, of, n, uv, kinds, U, box } = this, color = new Uint8ClampedArray(w * h * 4), normal = new Uint8ClampedArray(w * h * 4), deep = new Float32Array(w * h).fill(-1e9), own = new Int16Array(w * h).fill(-1), kind = new Uint8Array(w * h); for (let i = 0; i < normal.length; i += 4) { normal[i] = normal[i + 1] = 128; normal[i + 2] = normal[i + 3] = 255; }
    const X0 = Math.max(0, (box[0] >> 1) - 1), Y0 = Math.max(0, (box[1] >> 1) - 1), X1 = Math.min(w - 1, (box[2] >> 1) + 1), Y1 = Math.min(h - 1, (box[3] >> 1) + 1), tone = new Float32Array(w * h), tint = new Float32Array(w * h * 4);
    /** 0 lit to 1 in the shadow of something nearer to the light. */
    const pix = this.px, far = [1.1, 2.1, 3.4, 5, 7.2], sx = far.map(t => Math.round(LIGHT[0] * t * U)), sy = far.map(t => Math.round(LIGHT[1] * t * U)), sz = far.map(t => LIGHT[2] * t * pix), dim = far.map(t => 1 - t / 11), aox = [3, -3, 0, 2, -2], aoy = [0, 0, -3, 2, 2], near = [0, 0, 0, 0];
    const shade = (x: number, y: number, d: number) => { for (let q = 0; q < 5; q++) { const i = x + sx[q], j = y - sy[q]; if (i < 0 || j < 0 || i >= W || j >= H) break; const e = z[j * W + i] - d - sz[q]; if (e > 0.5 * pix && e < 9 * pix) return dim[q]; } return 0; };
    for (let y = Y0; y <= Y1; y++) for (let x = X0; x <= X1; x++) {
      const o = y * w + x, o4 = o * 4; near[0] = y * 2 * W + x * 2; near[1] = near[0] + 1; near[2] = near[0] + W; near[3] = near[2] + 1; let hit = 0, top = -1; for (const i of near) if (who[i] >= 0) { hit++; if (top < 0 || z[i] > z[top]) top = i; } if (hit < 2) continue;
      let part = who[top], same = 0; for (const i of near) if (who[i] === part) same++; if (same === 1 && hit > 2) { for (const i of near) if (who[i] >= 0 && who[i] !== part) { part = who[i]; top = i; break; } }
      const K = kinds[of[top]]; let nx = 0, ny = 0, nz = 0, t = 0, cr = 0, cg = 0, cb = 0, cv = 0, m = 0;
      for (const i of near) { if (who[i] !== part) continue; m++; const j = i * 3; nx += n[j]; ny += n[j + 1]; nz += n[j + 2]; if (K.paint) { const p = K.paint(uv[j], uv[j + 1], uv[j + 2]); if (p) { t += p.tone ?? 0; if (p.color) { const v = p.cover ?? 1; cr += p.color[0] * v; cg += p.color[1] * v; cb += p.color[2] * v; cv += v; } } } }
      const l = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1; nx /= l; ny /= l; nz /= l; const lit = nx * LIGHT[0] + ny * LIGHT[1] + nz * LIGHT[2], cast = K.glow ? 0 : shade(x * 2, y * 2, z[top]); let ao = 0; for (let q = 0; q < 5; q++) { const i = x * 2 + aox[q] * pix | 0, j = y * 2 + aoy[q] * pix | 0; if (i < 0 || j < 0 || i >= W || j >= H) continue; const e = z[j * W + i] - z[top]; if (e > 0.5 * pix && e < 8 * pix) ao++; }
      let s = 0.44 + lit * 0.42 + t / m * (this.toon ? 0.7 : 1) - cast * 0.2 * Math.max(0.35, lit + 0.4) - (this.toon ? 0 : ao * 0.035) + Math.max(0, 0.55 - nz) * Math.max(0, ny) * 0.22; if (K.gloss) { const g = Math.max(0, nx * HALF[0] + ny * HALF[1] + nz * HALF[2]); s += K.gloss * (Math.pow(g, 22) * 0.55 * (1 - cast) - 0.1 + Math.max(0, -ny) * Math.max(0, 0.6 - nz) * 0.3); }
      tone[o] = s; own[o] = part; kind[o] = of[top]; deep[o] = z[top]; if (cv) { const v = Math.max(cv, 1e-6); tint[o4] = cr / v; tint[o4 + 1] = cg / v; tint[o4 + 2] = cb / v; tint[o4 + 3] = cv / m; } normal[o4] = 128 + nx * 127; normal[o4 + 1] = 128 + ny * 127; normal[o4 + 2] = 128 + nz * 127;
    }
    const over = (o: number, k: number) => k >= 0 && own[k] >= 0 && own[k] !== own[o] && deep[k] - deep[o] > 0.8 * pix;
    for (let y = Y0; y <= Y1; y++) for (let x = X0; x <= X1; x++) {
      const o = y * w + x, i = o * 4, L = x > 0 ? o - 1 : -1, R = x < w - 1 ? o + 1 : -1, T = y > 0 ? o - w : -1, B = y < h - 1 ? o + w : -1;
      if (own[o] < 0) { if (!outline) continue; const k = L >= 0 && own[L] >= 0 ? L : R >= 0 && own[R] >= 0 ? R : T >= 0 && own[T] >= 0 ? T : B >= 0 && own[B] >= 0 ? B : -1; if (k < 0) continue; const c = kinds[kind[k]].ramp[0]; for (let e = 0; e < 3; e++) color[i + e] = this.toon ? INK[e] * 0.5 + c[e] * 0.34 : INK[e] * 0.6 + c[e] * 0.32; color[i + 3] = 255; continue; }
      const K = kinds[kind[o]]; let s = this.toon ? step(tone[o] + 0.03) : Math.floor(tone[o] * LEVELS + 0.5) / LEVELS; if (!K.glow && (over(o, L) || over(o, R) || over(o, T) || over(o, B))) s -= 0.3;
      const ramp = K.ramp, at = Math.max(0, Math.min(0.999, s)) * (ramp.length - 1), q = Math.floor(at), a = ramp[q], b = ramp[q + 1] ?? a, v = tint[i + 3], g = 0.62 + Math.max(0, Math.min(1, s)) * 0.55; for (let e = 0; e < 3; e++) color[i + e] = lerp(lerp(a[e], b[e], at - q), tint[i + e] * g, v); color[i + 3] = K.glow ? GLOW : 255;
    }
    for (const [p, c, a, b, glow] of this.spots) { const [px, py, pz] = this.place(p), d = py * this.ct + pz * this.st, X = Math.round(this.ox + px - a * this.px / 2), Y = Math.round(this.oy - (pz * this.ct - py * this.st) - b * this.px / 2); for (let j = Y; j < Y + b * this.px; j++) for (let i = X; i < X + a * this.px; i++) if (i >= 0 && j >= 0 && i < w && j < h && own[j * w + i] >= 0 && deep[j * w + i] < d + 1.6 * this.px) color.set([...c, glow ? GLOW : 255], (j * w + i) * 4); }
    return { color, normal };
  }
}
/** An easel for cartoons. */
export class Toon extends Easel { override toon = true; }
