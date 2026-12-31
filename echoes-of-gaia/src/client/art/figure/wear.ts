// What a figure wears, from the skin outwards. Cloth that hangs is laid over the legs beneath it, so it never lets a knee through.
import { mat, type Mat, type V3 } from '../sculpt.ts'; import { type Shape, along, dyed, foot, hand, limb, onTrunk, reach, torsoCut, trunk } from './body.ts'; import type { Limb, Stance } from './motion.ts'; import { LAYER, add, cross, dot3, lerp, sub, unit, type Dab, type Easel, type Skin } from './easel.ts';
export const STEEL: Skin = { ...mat('#20243c #3c4664 #66779c #9aaeca #cddbec #ffffff'), gloss: 1 }, GOLD: Skin = { ...mat('#4c2420 #8c5228 #c88a34 #f0b84c #ffe08c #fffbe0'), gloss: 0.9 }, BRASS: Skin = { ...mat('#3c2420 #6c4830 #a07844 #c8a264 #e8cc94 #fff0cc'), gloss: 0.6 }, SOLE = mat('#1a1218 #2c1e22 #44302e #5c443c'), SUN: Skin = { ...mat('#f08c30 #ffc45c #ffeeb0 #ffffff'), glow: true };
/** Folds that gather where cloth bends and hang where it is loose. */
export const folds = (deep: number, n = 3, slant = 7) => (a: number, t: number): Dab => ({ tone: Math.sin(a * 6.2832 * n + t * slant) * 0.045 * deep + Math.sin(a * 6.2832 * (n + 2) - t * slant * 1.7 + 2) * 0.03 * deep });
export const cloth = (m: Skin, deep = 1, n = 3, slant = 7): Skin => ({ ...m, paint: folds(deep, n, slant) });
/** Colours of an outfit: main cloth, second cloth, leather. */
export interface Dyes { main: Skin; second: Skin; hide: Skin }
/** A ring of cloth hanging from the hips to a height below them. open: how far it parts in front. */
/** The legs as a string of balls, which cloth has to go round. */
const lumps = (b: Shape, s: Stance, o: number, to = 1.65): { c: V3; r: number }[] => { const out: { c: V3; r: number }[] = []; for (const l of [s.legR, s.legL]) for (let t = 0; t <= to; t += 0.11) out.push({ c: along(l, t).c, r: reach(b.legs, t) + o + (t > 0.95 ? 0.6 : 0) + Math.max(0, 0.95 - Math.abs(t - 1) * 2) }); return out; };
export function skirt(g: Easel, b: Shape, s: Stance, m: Skin, top: number, low: number, flare: number, o = 0.4, open = 0, hem?: Mat, cut?: (a: number) => number) {
  if (s.tuck) { low = Math.max(low, top - 4.6); flare = 0.2; open = 0; cut = undefined; } const C = 40, R = 13, around = lumps(b, s, o + 0.55, low < -7 ? 1.95 : 1.65), rows: V3[][] = [], edge: V3[] = [], back = Math.min(0, s.trail), was = new Float64Array(C + 1);
  for (let r = 0; r <= R; r++) { const row: V3[] = []; for (let c = 0; c <= C; c++) {
    const span = Math.PI * 2 - open, a = Math.PI / 2 + open / 2 + c / C * span, x = Math.cos(a), y = Math.sin(a), long = low + (cut ? cut(a) : 0), k = Math.max(0, r - 1) / (R - 1), z = r ? lerp(top, long, k) : top + 1.1, [, w, f, h] = torsoCut(b, Math.max(z, -0.6)), base = Math.hypot(x * (w + o), y * ((y > 0 ? f : h) + o)); let q = base + flare * k * (0.75 + 0.25 * Math.sin(a * 7 + 1)); const at = s.up(0, 0, z), X = s.way([1, 0, 0], Math.max(0, z)), Y = s.way([0, 1, 0], Math.max(0, z)); 
    // Outside whatever leg is there, and what a raised knee holds up hangs down from it.
    /* The first row is tight, and shuts the top. */ if (r) for (const l of around) { const d = sub(l.c, at), u = dot3(d, X) * x + dot3(d, Y) * y, n = l.r * l.r - dot3(d, d) + u * u; if (n > 0) q = Math.max(q, u + Math.sqrt(n)); } if (r) q = Math.max(q, was[c] - (long - top) * -0.045); was[c] = q;
    const p = add(add(at, X, x * q), Y, y * q), drag = back * k * k * (y < 0 ? 0.55 : 0); row.push(add(p, [0, drag, -drag * 0.25])); } rows.push(row); if (r === R) edge.push(...row); }
  g.next().mesh(rows, m, false, (r, c) => [c / C, r / R, 0], true); if (hem) trim(g, edge, hem, 0.36);
}
/** A cord along a line of points. */
export function trim(g: Easel, pts: V3[], m: Skin, r = 0.35) { const seg = 6, rows = pts.map((c, i) => { const d = unit(sub(pts[Math.min(pts.length - 1, i + 1)], pts[Math.max(0, i - 1)])), x = unit(cross(d, Math.abs(d[2]) > 0.9 ? [1, 0, 0] : [0, 0, 1])), y = cross(x, d); return Array.from({ length: seg }, (_, k) => { const a = k / seg * 6.2832; return add(add(c, x, Math.cos(a) * r), y, Math.sin(a) * r); }); }); g.next().mesh(rows, m, true); }
/** Cloth from the shoulders down the back. low: how far below the hips it ends. */
export function cloak(g: Easel, b: Shape, s: Stance, m: Skin, low: number, width: number, hem?: Mat, o = 0.75, /** How much further out it hangs at the hem, over a wide skirt. */ flare = 0) {
  const C = 20, R = 14, rows: V3[][] = [], T = Math.min(0, s.trail), Z = b.shZ + 1.9, around = lumps(b, s, 0.9 + flare * 0.55 + (flare ? 2 : 0), 1.95), was = new Float64Array(C + 1); for (let r = 0; r <= R; r++) { const k = r / R, z = lerp(Z, low, k), row: V3[] = []; for (let c = 0; c <= C; c++) {
    const u = c / C * 2 - 1, w = (b.sh + 1.4) * (1 + width * k), zz = Math.max(z, -1), [, , , h] = torsoCut(b, Math.max(0, z)), fold = Math.sin(u * 11 + 0.6) * 0.55 * k + Math.sin(u * 5.3) * 0.35 * k; let p = s.up(u * w * (r ? 1 : 0.82), -Math.max(h, k < 0.5 ? torsoCut(b, 9)[3] : 0) - o - 0.35 - Math.min(1, k * 2.2) * 0.75 - flare * k + u * u * (1.9 - k * 0.6) + fold, zz); if (z < -1) p = add(p, [0, 0, z + 1]);
    for (const l of around) { const x = p[0] - l.c[0], h = p[2] - l.c[2], n = l.r * l.r - x * x - h * h; if (n > 0) p = [p[0], Math.min(p[1], l.c[1] - Math.sqrt(n)), p[2]]; } if (r) p = [p[0], Math.min(p[1], was[c] + 0.5), p[2]]; if (z < 2) was[c] = p[1];
    row.push([p[0], p[1] + T * k * k * 1.5, p[2] - T * k * k * 0.75 + Math.sin(u * 4 + s.trail) * k * T * -0.06]); } rows.push(row); }
  g.next().mesh(rows, m, false, (r, c) => [c / C, r / R, 0], true); if (hem) { trim(g, rows[R], hem, 0.38); }
}
/** Something soft round the neck. */
export function scarf(g: Easel, b: Shape, s: Stance, m: Skin, tail: boolean) { const r = b.neck + 1.05, rows: V3[][] = [], C = 20; for (let i = 0; i <= 8; i++) { const t = i / 8 * 6.2832; rows.push(Array.from({ length: C }, (_, c) => { const a = c / C * 6.2832, x = Math.cos(a), y = Math.sin(a), R = r + 0.75 * Math.cos(t) + (y > 0 ? 0.5 : 0.2); return s.up(x * R * 1.12, y * R + 0.1, b.shZ + 1.75 + Math.sin(t) * 1.05 - y * 0.7); })); } g.next().mesh(rows, m, true, (i, c) => [c / C, i / 8, 0]);
  if (tail) { const T = Math.min(0, s.trail), strip: V3[][] = []; for (let i = 0; i <= 7; i++) { const k = i / 7, c = s.up(-1.8 - k * 0.9, -b.torso[5][3] - 0.9 - k * 0.6 + T * k * k * 1.7, b.shZ + 1.4 - k * 8.4 - T * k * k * 0.95); strip.push([-1, -0.35, 0.35, 1].map(u => add(c, [u * (1.1 + k * 0.35), Math.sin(u * 2 + k * 5) * 0.25, 0]))); } g.next().mesh(strip, m, false, (i, c) => [c / 3, i / 7, 0], true); } }
export function belt(g: Easel, b: Shape, s: Stance, m: Skin, z: number, o: number, wide = 0.75) { g.next(); trunk(g, b, s, m, z - wide, z + wide, h => o + 0.35 * (1 - ((h - z) / wide) ** 4)); const p = onTrunk(b, s, 1, z, o + 0.4), x = s.way([1, 0, 0], z), y = s.way([0, 1, 0], z), up = s.way([0, 0, 1], z); g.next().egg(p, [1.05, 0.35, 0.95], BRASS, x, y, up, (_, a, t) => [a, t, 0]); }
export function strap(g: Easel, b: Shape, s: Stance, m: Skin, o: number) { const pts: V3[] = []; for (let i = 0; i <= 14; i++) { const k = i / 14; pts.push(onTrunk(b, s, lerp(0.15, 1.95, k), lerp(2.6, b.shZ + 0.4, k), o)); } const rows = pts.map(p => [p, add(p, s.way([0.5, 0, 1.35], 8))]); g.next().mesh(rows, m, false, undefined, true); }
export const pouch = (g: Easel, b: Shape, s: Stance, m: Skin, turn: number, z: number, k = 1) => { const p = onTrunk(b, s, turn, z, 1.35), a = turn * Math.PI / 2, y = s.way([Math.cos(a), Math.sin(a), 0], z), up = s.way([0, 0, 1], z), x = cross(y, up); g.next().egg(p, [1.35 * k, 0.95 * k, 1.5 * k], m, x, y, up); g.next().egg(add(add(p, up, 0.65 * k), y, 0.28), [1.4 * k, 0.85 * k, 0.8 * k], { ...m, ramp: m.ramp.slice(1) }, x, y, up); g.next().egg(add(p, y, 1.05 * k), [0.26, 0.2, 0.26], BRASS, x, y, up); };
/** Boots to somewhere below the knee, with a turned cuff. */
export function boots(g: Easel, b: Shape, s: Stance, m: Skin, top: number, cuff: Skin | null, plate = false) { for (const [l, toe] of [[s.legL, s.toeL], [s.legR, s.toeR]] as const) { foot(g, b, l, toe, m, plate ? 0.55 : 0.45, SOLE); g.next(); limb(g, b.legs, l, { ...m, paint: (a, t) => ({ tone: Math.sin(t * 34 + Math.sin(a * 6.3)) * 0.05 * (t > 1.55 ? 1 : 0.4) }) }, top, 1.98, t => 0.78 + (t < top + 0.1 ? 0.18 : 0)); if (cuff) { g.next(); limb(g, b.legs, l, cuff, top - 0.05, top + 0.13, 1.08); } } }


/** Everything a garment needs to know about who wears it. grips: what the right and the left hand hold. */
export interface Fit { g: Easel; b: Shape; s: Stance; d: Dyes; skin: Skin; grips: [V3 | null, V3 | null]; /** Places taken by gear: head, chest, cloak, hands, feet. */ worn: readonly boolean[] }
/** Both arms: the arm, which side it is on, and what its hand holds. */
export const arms = (f: Fit): [Limb, number, V3 | null][] => [[f.s.armL, -1, f.grips[1]], [f.s.armR, 1, f.grips[0]]];
export const legs = (f: Fit) => [f.s.legL, f.s.legR];
/** The round of a shoulder, in the cloth of the sleeve. */
export const shoulder = ({ g, b, s }: Fit, l: Limb, side: number, m: Skin, o = 0.85) => { const r = reach(b.arm, 0) + o; g.egg(add(l.a, s.way([side * -0.5, 0, 0.1], b.shZ)), [r, r, r], m); };
/** Something flat hanging in front of the legs, or behind them. */
export function panel({ g, b, s }: Fit, m: Skin, wide: number, low: number, o = 1.6, flare = 0.7) { if (s.tuck) return; const rows: V3[][] = [], T = Math.min(0, s.trail) * 0.3, around = lumps(b, s, o + 0.5, 1.95); let was = 0; for (let i = 0; i <= 11; i++) { const k = i / 11, z = 1.8 - k * low; let f = torsoCut(b, 1)[2] + o + k * flare; for (const u of [-1, -0.33, 0.33, 1]) for (const l of around) { const x = s.hip[0] + u * (wide + k * 0.6) - l.c[0], h = s.hip[2] + z - l.c[2], n = l.r * l.r - x * x - h * h; if (n > 0) f = Math.max(f, l.c[1] + Math.sqrt(n) - s.hip[1]); } was = f = Math.max(f, was - 0.45); rows.push([-1, -0.33, 0.33, 1].map(u => add(s.hip, [u * (wide + k * 0.6), f - Math.abs(u) * 0.3 + T * k * 0.5, z]))); } g.next().mesh(rows, m, false, (r, c) => [c / 3, r / 11, 0], true); }
/** A ring of cloth or fur round the neck, over the shoulders. */
export function collar({ g, b, s }: Fit, m: Skin, wide: number, high: number, thick: number, wave = 0) { const C = 26, rows: V3[][] = []; for (let i = 0; i <= 8; i++) { const t = i / 8 * 6.2832; rows.push(Array.from({ length: C }, (_, c) => { const a = c / C * 6.2832, x = Math.cos(a), y = Math.sin(a), k = thick * (1 + Math.sin(a * 13) * wave), R = b.neck + wide + k * Math.cos(t); return s.up(x * R * 1.18, y * R + (y > 0 ? 0.3 : 0), b.shZ + high + Math.sin(t) * k * 0.85 - y * 0.8 - Math.abs(x) * 0.4); })); } g.next().mesh(rows, m, true, (i, c) => [c / C, i / 8, 0]); }

// ---- the clothes someone sets out in. Whatever gear is worn takes the place of the part it covers.
const linen = cloth(dyed('#e6dcc6'), 1.1, 2, 9), HOSE = [cloth(dyed('#5b5560'), 0.8), cloth(dyed('#6d5a48'), 0.8), cloth(dyed('#4a4654'), 0.8)];
export const OUTFITS = 3;
export function clothes(f: Fit, i: number) {
  const { g, b, s, d, skin, worn } = f, hide: Skin = { ...d.hide, gloss: 0.15 }, L = LAYER, [, chest, back, hands, feet] = worn;
  g.layer = L.legs; for (const l of legs(f)) { g.next(); limb(g, b.legs, l, HOSE[i], 0, 1.6, t => 0.35 + (t > 1.1 ? 0.2 : 0)); } trunk(g, b, s, HOSE[i], -2.6, 3, 0.4);
  g.layer = L.feet; if (!feet) boots(g, b, s, hide, i === 1 ? 1.62 : i === 2 ? 1.12 : 1.24, i === 1 ? null : i === 2 ? d.second : dyed('#c9b08a'));
  g.layer = L.chest; if (!chest) [jerkin, tunic, coat][i](f, hide);
  // Forearms and hands, unless gloves cover them.
  g.layer = L.skin; for (const [l, side, grip] of arms(f)) { g.next(); limb(g, b.arm, l, skin, 0.9, hands ? 1.45 : 2, 0); if (hands) continue; g.layer = L.skin; hand(g, b, l, skin, side, grip); g.layer = L.hands; if (i !== 1 || chest) { g.next(); limb(g, b.arm, l, { ...hide, paint: (a, t) => Math.abs((t * 9) % 1 - 0.5) < 0.12 && Math.sin(a * 6.2832) > 0.3 ? { tone: 0.16 } : null }, 1.42, 1.93, 0.34); } else { g.next(); limb(g, b.arm, l, hide, 1.72, 1.9, 0.3); } g.layer = L.skin; }
  if (!back && !chest && !s.tuck && i === 0) { g.layer = L.cloak; shawl(); }
  function shawl() { const m = cloth(d.second, 1.6, 3, 4), T = Math.min(0, s.trail), rows: V3[][] = []; for (let i = 0; i <= 9; i++) { const k = i / 9, row: V3[] = []; for (let c = 0; c <= 12; c++) { const u = c / 12 * 2 - 1, p = s.up(u * (b.sh + 1.9 - k * 1.6), -Math.max(torsoCut(b, 9)[3], torsoCut(b, Math.max(4, b.shZ - k * 8))[3]) - 1.5 + u * u * (2.6 - k * 1.2) + Math.sin(u * 8) * 0.35 * k, b.shZ + 2 - Math.abs(u) ** 3 * 0.9 * (1 - k) - k * (9 - Math.abs(u) * 2.4)); row.push(add(p, [0, T * k * k * 1.1, -T * k * k * 0.7])); } rows.push(row); } g.next().mesh(rows, m, false, (r, c) => [c / 12, r / 9, 0], true); trim(g, rows[9], d.hide, 0.28); }
}
/** Linen shirt, laced leather and a scarf. */
function jerkin(f: Fit, hide: Skin) {
  const { g, b, s, d } = f; trunk(g.next(), b, s, linen, 2, b.shZ + 1.7, 0.3);
  const lace = (a: number, z: number): Dab | null => { const x = Math.cos(a * 6.2832) * 4, front = Math.sin(a * 6.2832) > 0.5; if (front && Math.abs(x) < 0.32 && z > 3) return { tone: -0.3 }; if (front && z > 3.2 && z < b.shZ - 2 && Math.abs(Math.abs(x) - ((z * 1.1) % 1.5 - 0.75)) < 0.17 && Math.abs(x) < 0.95) return { color: [232, 214, 178] }; return { tone: folds(0.6)(a, z * 0.3).tone! + (Math.abs(z - 3) < 0.3 ? -0.06 : 0) }; };
  g.next(); trunk(g, b, s, { ...d.main, paint: lace }, 2, b.shZ + 1.2, 0.8); skirt(g, b, s, cloth(d.main, 1.3, 5, 2), 2.4, -5.6, 1.5, 0.75, 0.42, d.second);
  for (const [l, side] of arms(f)) { sleeve(f, l, linen); g.next(); limb(g, b.arm, l, d.main, 0.02, 0.34, t => 0.95 - t * 0.5); shoulder(f, l, side, d.main); }
  belt(g, b, s, hide, 2.9, 0.95); if (!s.tuck) { pouch(g, b, s, hide, 0.28, 1.6); pouch(g, b, s, dyed('#7b6a52'), 2.75, 1.5, 0.85); } strap(g, b, s, hide, 1.05); if (!f.worn[2]) scarf(g, b, s, cloth(d.second, 1.4, 2, 5), false);
}
/** A shirt sleeve, rolled above the elbow's end. */
export const sleeve = ({ g, b }: Fit, l: Limb, m: Skin, end = 1.22) => { g.next(); limb(g, b.arm, l, m, 0.05, end, t => 0.38 + Math.sin(Math.min(1, t / 1.2) * 3.1) * 0.35); g.next(); limb(g, b.arm, l, m, end - 0.12, end + 0.04, 0.62); };
/** A long tunic with rolled sleeves, a sash, and a satchel at the hip. */
function tunic(f: Fit, hide: Skin) {
  const { g, b, s, d } = f, m = cloth(d.main, 1.4, 3, 6), V = (a: number, z: number) => { const x = Math.cos(a * 6.2832) * 4, y = Math.sin(a * 6.2832); return y > 0.2 ? Math.abs(x) - Math.max(0, z - b.shZ + 3.4) * 0.42 : 9; };
  trunk(g.next(), b, s, linen, 4, b.shZ + 1.7, 0.3); g.next(); trunk(g, b, s, { ...m, hole: (a, z) => V(a, z) < 0, paint: (a, z) => V(a, z) < 0.5 ? { color: d.second.ramp[3] as [number, number, number] } : folds(1)(a, z * 0.25) }, 2, b.shZ + 1.1, 0.7); skirt(g, b, s, m, 2.6, -8.2, 2.1, 0.7, 0, d.second, a => Math.cos(a) * 1.3);
  for (const [l, side] of arms(f)) { g.next(); limb(g, b.arm, l, m, 0.02, 0.92, t => 0.55 + Math.sin(Math.min(1, t) * 3.1) * 0.3); shoulder(f, l, side, m, 0.55); g.next(); limb(g, b.arm, l, linen, 0.84, 1.02, 0.7); }
  g.next(); trunk(g, b, s, cloth(d.second, 1, 1, 14), 1.9, 4.2, 1); if (!s.tuck) { pouch(g, b, s, hide, 3.55, 0.4, 1.25); panel(f, cloth(d.second, 1, 1, 6), 0.8, 7.5, 1.5); } strap(g, b, s, hide, 1);
}
/** A long open coat over a waistcoat, with its collar up. */
function coat(f: Fit, hide: Skin) {
  const { g, b, s, d } = f, m = cloth(d.main, 1.4, 4, 3), gap = (z: number) => 0.55 + Math.max(0, z - 5) * 0.24;
  trunk(g.next(), b, s, linen, 2, b.shZ + 1.7, 0.3); g.next(); trunk(g, b, s, { ...cloth(d.second, 0.8), hole: (a, z) => Math.sin(a * 6.2832) > 0 && Math.abs(Math.cos(a * 6.2832) * 4) < Math.max(0, z - 8) * 0.4, paint: (a, z) => { const x = Math.cos(a * 6.2832) * 4; return Math.sin(a * 6.2832) > 0.5 && Math.abs(x) < 0.2 && (z * 0.62) % 1 < 0.42 ? { color: [240, 204, 120] } : folds(0.6)(a, z * 0.25); } }, 1.4, b.shZ + 0.3, 0.6);
  skirt(g, b, s, m, 2.8, -11.4, 2.8, 0.95, 1.35, d.second); g.next(); trunk(g, b, s, { ...m, hole: (a, z) => Math.sin(a * 6.2832) > 0 && Math.abs(Math.cos(a * 6.2832) * 4) < gap(z), paint: (a, z) => Math.sin(a * 6.2832) > 0 && Math.abs(Math.cos(a * 6.2832) * 4) < gap(z) + 0.42 ? { tone: 0.16 } : folds(1)(a, z * 0.25) }, 2.2, b.shZ + 0.9, 1);
  for (const [l, side] of arms(f)) { const end = f.worn[3] ? 1.2 : 1.66; g.next(); limb(g, b.arm, l, m, 0.02, end, t => 0.6 + Math.max(0, t - 0.8) * 0.45); shoulder(f, l, side, m, 0.7); if (end > 1.5) { g.next(); limb(g, b.arm, l, d.second, 1.42, 1.7, 1.15); } }
  belt(g, b, s, hide, 2.8, 1.1); collar(f, d.second, 1.2, 1.5, 0.75);
}
