// What the six classes look like. Everyone is human and shares one skeleton (hero.ts); the class is told by its
// outline: hat, helm, cloak, robe, shoulders. Each class has three kinds of headgear and four sets of colours.
import { readLook } from '../../sim/classes.ts'; import { readWorn } from '../../sim/items.ts'; import { STUFFS, bootOf, drape, helm, vest, wears } from './gear.ts'; import { mat, rgb, type Mat, type RGB, type Sculpt, type V3 } from './sculpt.ts';
export interface Look { cls: number; style: number; /** Overall size, and breadth on top of it. */ size: number; wide: number; skin: Mat; hair: Mat; /** Main and second cloth. */ main: Mat; second: Mat; metal: Mat; leather: Mat; legs: Mat; boot: Mat; /** Upper arm, forearm, hand. */ arm: Mat; fore: Mat; hand: Mat; eye: string; /** Gear worn: head, chest, cloak, hands, feet. make -1: nothing. */ worn: { make: number; r: number }[] }
/** Five shades from one colour: shadows lean to violet, light to warm yellow. soft: how far from the middle they go. */
export const shades = (c: string, soft = 1): Mat => { const b = rgb(c), to = (t: RGB, k: number): RGB => [0, 1, 2].map(i => Math.round(b[i] + (t[i] - b[i]) * k * soft)) as unknown as RGB, d: RGB = [38, 22, 70], l: RGB = [255, 244, 214]; return { ramp: [to(d, 0.6), to(d, 0.32), b, to(l, 0.26), to(l, 0.52)] }; };
export const flesh = (c: string): Mat => { const b = rgb(c), to = (t: RGB, k: number): RGB => [0, 1, 2].map(i => Math.round(b[i] + (t[i] - b[i]) * k)) as unknown as RGB; return { ramp: [to([110, 40, 60], 0.5), to([150, 60, 66], 0.26), b, b, to([255, 240, 220], 0.35)] }; };
export const STEEL = mat('#343c58 #55658a #8194b6 #aec0d8 #e6eef8'), GOLD = mat('#7c4a2c #b87c34 #ecb54a #ffe08a #fff6c8'), BONE = mat('#8c7468 #c4ac94 #ecdcc0 #fff6e4 #ffffff'), WHITE = mat('#8c86a8 #c0bcd4 #ece8f0 #ffffff #ffffff'), DARK = mat('#1c1626 #2a2236 #3c324a #52465e #6c5e78');
type Row = [skin: string, hair: string, main: string, second: string, leather: string, eye: string];
const BODY: { size: number; wide: number; tones: [Row, Row, Row, Row] }[] = [
  { size: 1, wide: 1, tones: [['#f6c49c', '#b8542c', '#3878c0', '#e0483c', '#8c5834', '#2c6cb0'], ['#c88858', '#2e2434', '#3c9468', '#f0b440', '#744830', '#3c7c48'], ['#8c5840', '#2c2028', '#c04848', '#f0e4cc', '#6c4434', '#6c4024'], ['#fcd8bc', '#ecc464', '#7c58b8', '#f08840', '#845034', '#5c4cac']] },
  { size: 1.05, wide: 1.2, tones: [['#f0b088', '#8c2c28', '#b4343c', '#857a80', '#5c4038', '#6c3c24'], ['#f4c4a0', '#e4bc6c', '#34609c', '#d8d0c8', '#745038', '#3474b4'], ['#885440', '#241c26', '#d08430', '#5c4844', '#5c3828', '#7c4820'], ['#c08460', '#e8e4ec', '#4c7c50', '#6c5c78', '#644030', '#4c8c54']] },
  { size: 0.99, wide: 0.92, tones: [['#f4c49c', '#a86c34', '#3c8048', '#d8b45c', '#845430', '#3c8048'], ['#9c6448', '#2c2028', '#34707c', '#e4c888', '#744c34', '#5c4020'], ['#fcd8bc', '#c84c34', '#8c5c34', '#5c9450', '#5c4438', '#3c7c5c'], ['#d89c70', '#3c3040', '#5c5c84', '#c8dce8', '#5c4844', '#486cb0']] },
  { size: 0.98, wide: 0.92, tones: [['#fcd4b4', '#d8d4e8', '#4c48a8', '#f0c058', '#7c5040', '#6c58d0'], ['#a46c4c', '#2c2434', '#a83468', '#f4d8a0', '#6c4438', '#a03c6c'], ['#f4c49c', '#3c3048', '#287c84', '#e8f0dc', '#7c5840', '#289098'], ['#6c4438', '#f0ece4', '#e4dccc', '#c85c38', '#885c40', '#b87c28']] },
  { size: 0.98, wide: 0.94, tones: [['#f4c8a4', '#3c2c3c', '#4c3c5c', '#d03c48', '#905c38', '#a83444'], ['#b87c54', '#241c28', '#2c505c', '#e4a43c', '#844c30', '#3c7470'], ['#fcdcc4', '#e8dcc4', '#6c2c3c', '#e8dcc8', '#6c4030', '#7c5c98'], ['#74483c', '#c86c38', '#5c4c3c', '#50a088', '#8c5430', '#b8842c']] },
  { size: 1.05, wide: 1.12, tones: [['#f4c49c', '#784830', '#3458ac', '#ecb54a', '#6c4838', '#345cac'], ['#8c5840', '#28202c', '#b03440', '#f0e4cc', '#5c3c34', '#744424'], ['#fcd8bc', '#ecc878', '#3c8060', '#ecb54a', '#745038', '#3c8860'], ['#c88c64', '#a8a4b8', '#5c4480', '#d8dce8', '#584048', '#6c50a0']] },
];
const memo = new Map<number, Look>();
/** n: from lookOf in progress.ts. -1, someone still choosing, looks like an adventurer. */
export function lookOf(n: number): Look {
  let l = memo.get(n); if (l) return l; const [k, style, tone] = n < 0 ? [0, 0, 0] : readLook(n), b = BODY[k] ?? BODY[0], r = b.tones[tone] ?? b.tones[0], skin = flesh(r[0]), [hair, main, second, leather] = [r[1], r[2], r[3], r[4]].map(c => shades(c)), cloth = shades('#6c5a54'), worn = readWorn(n < 0 ? 0 : Math.floor(n / 1000)), [glove, sole] = [worn[3].make, worn[4].make]; if (memo.size > 300) memo.clear();
  const arms: [Mat, Mat, Mat] = [[WHITE, leather, skin], [skin, leather, skin], [cloth, leather, leather], [main, main, skin], [main, main, DARK], [STEEL, STEEL, STEEL]][k] as [Mat, Mat, Mat];
  l = { cls: k, style, size: b.size, wide: b.wide, skin, hair, main, second, metal: k === 5 ? STEEL : GOLD, leather, legs: [cloth, main, cloth, main, DARK, STEEL][k], boot: sole >= 0 ? bootOf(sole) : k === 5 ? STEEL : k === 4 ? DARK : leather, arm: arms[0], fore: arms[1], hand: glove >= 0 ? STUFFS[glove][glove ? 'dark' : 'soft'] : arms[2], eye: r[5], worn }; memo.set(n, l); return l;
}
/** Skin, hair and main cloth, for showing a choice of colours. */
export const skinOf = (cls: number, tone: number) => { const r = BODY[cls].tones[tone]; return [r[0], r[1], r[2]] as const; };
/** The colours of a class whose skin comes closest to this one. */
export const toneLike = (cls: number, skin: string) => { const a = rgb(skin), far = BODY[cls].tones.map(r => rgb(r[0]).reduce((n, c, i) => n + (c - a[i]) ** 2, 0)); return far.indexOf(Math.min(...far)); };
export type Place = (s: number, f: number, z: number) => V3;
export const ring = (n: number, fn: (s: number, f: number, i: number) => void) => { for (let i = 0; i < n; i++) { const a = i / n * 6.2832; fn(Math.sin(a), Math.cos(a), i); } };
/** Cloth hanging from the shoulders. long: how far below the hips, flare: how wide there. */
export function cloak(g: Sculpt, up: Place, m: Mat, trail: number, long: number, flare: number, wide: number, edge?: Mat) {
  const T = Math.min(0, trail), n = 4; g.next(); for (let i = -n; i <= n; i++) { const u = i / n, fold = i & 1 ? 0.5 : 0, mid = up(u * (5 + flare) * wide, -4.2 - fold + T * 0.35, 2 - long * 0.2); g.limb(up(u * 5.4 * wide, -2.6 + Math.abs(u) * 1.6, 9.4), mid, 1.7, 1.9, m).limb(mid, up(u * (5.4 + flare * 2) * wide, -4.8 - fold + T * 1.1, -long - T * 0.6), 1.9, 1.5, m); }
  if (edge) { g.next(); for (let i = -n * 2; i <= n * 2; i++) { const u = i / n / 2; g.ball(up(u * (5.4 + flare * 2) * wide, -4.9 + T * 1.1, -long - T * 0.6 - 0.6), 1.35, edge); } }
}
/** Skirts and coat tails round the hips. front: leaves the front open by this share. */
export function skirt(g: Sculpt, up: Place, m: Mat, trail: number, long: number, r0: number, r1: number, wide: number, open = 0, edge?: Mat) {
  const n = 16; g.next(); ring(n, (s, f) => { if (f > 1 - open) return; g.limb(up(s * r0 * 0.7 * wide, f * r0 * 0.6, 2), up(s * r1 * wide, f * r1 * 0.86 + trail * 0.3 * (f < 0 ? 1 : 0.35), -long), 1.9, 1.5, m); });
  if (edge) { g.next(); ring(n * 2, (s, f) => { if (f > 1 - open) return; g.ball(up(s * (r1 + 0.25) * wide, f * (r1 + 0.25) * 0.86 + trail * 0.3 * (f < 0 ? 1 : 0.35), -long - 0.2), 1.25, edge); }); }
}
/** Behind the body. */
export function back(g: Sculpt, l: Look, up: Place, trail: number, tuck: boolean) {
  const W = l.wide; if (tuck) return; const own = !wears(l, 2); if (!own) drape(g, l, up, trail);
  if (l.cls === 2) { if (own) cloak(g, up, l.main, trail, 7, 1.4, W); g.next().limb(up(-3.6, -6.4, 0), up(3.2, -6.8, 10.5), 2.3, 2.6, l.leather); g.next(); for (const [s, z] of [[2.2, 13], [4.4, 13.6], [3.6, 12.2]]) g.limb(up(3.2, -6.8, 10), up(s, -7 + z * 0.02, z), 0.5, 0.5, BONE).ball(up(s, -7, z + 0.8), 1.1, l.second, 1.5); }
  if (l.cls === 3 && own) cloak(g, up, l.main, trail, 9, 1.2, W, l.second);
  if (l.cls === 5 && own) { cloak(g, up, l.main, trail, 8.5, 1.6, W, l.second); }
  if (l.cls === 1 && own) { g.next(); for (let i = -3; i <= 3; i++) g.limb(up(i * 1.7, -3.8, 9.5), up(i * 1.9, -5.4 + trail * 0.5, -2 + Math.abs(i) * 1.1), 2.2, 1.3, l.second); }
  if (l.cls === 0) { if (own) cloak(g, up, l.second, trail * 1.2, 1, 0.6, W); g.next().limb(up(-5.4, -2.4, 0), up(-5.2, -1, -3), 2.5, 2.5, l.leather); }
}
/** Chest, belt and skirts. */
export function torso(g: Sculpt, l: Look, up: Place, trail: number, tuck: boolean) {
  const W = l.wide, belt = (m: Mat, r = 4.3, z = 1.9) => { g.next(); ring(16, (s, f) => g.ball(up(s * r * W, f * r * 0.86, z), 1.05, m)); g.next().ball(up(0, r * 0.86 + 0.7, z), 1.4, GOLD); }, chest = (m: Mat, waist = 3.7, top = 4.7) => g.next().limb(up(0, 0, 0.5), up(0, 0, 4), waist * W, waist * W * 1.02, m).limb(up(0, 0, 4), up(0, 0.1, 7.6), waist * W, top * W * 0.94, m).ball(up(2.6 * W, 0, 7.8), 3.1, m).ball(up(-2.6 * W, 0, 7.8), 3.1, m);
  const strap = (m: Mat, way = 1) => { g.next(); for (let i = 0; i <= 10; i++) { const u = i / 5 - 1; g.ball(up(u * 4.4 * W * way, 4.1 * W * Math.sqrt(1 - u * u * 0.72), 5.6 + u * 3.4), 0.95, m); } };
  switch (l.cls) {
    case 0: chest(l.main); skirt(g, up, l.main, trail, 3.6, 4.4, 5.6, W, 0, tuck ? undefined : GOLD); strap(l.leather); belt(l.leather); break;
    case 1: chest(l.skin, 4, 5); g.next().limb(up(0, 0, 1), up(0, 0, 3.4), 4.3 * W, 4.1 * W, l.leather); skirt(g, up, l.main, trail, 4.6, 4.6, 5.8, W); strap(l.leather); belt(GOLD, 4.7); if (!tuck) g.next().limb(up(0, 5.6, 0.6), up(0, 6.2, -4.4), 2.1, 1.5, l.second); break;
    case 2: chest(l.leather); skirt(g, up, l.leather, trail, 3, 4.3, 5.2, W); strap(DARK, -1); belt(DARK); break;
    case 3: chest(l.main, 3.8, 4.5); skirt(g, up, l.main, trail, tuck ? 3 : 10.6, 4.2, 6.6, W, 0, l.second); if (!tuck) { g.next(); for (let i = 0; i < 8; i++) g.limb(up(0, 4 + i * 0.3, 1 - i * 1.45), up(0, 4.2 + i * 0.3, -0.4 - i * 1.45), 1.35, 1.35, l.second); } belt(l.second); break;
    case 4: chest(WHITE, 3.5, 4.4); g.next(); for (const s of [-1, 1]) g.limb(up(s * 3.2, 1.6, 9), up(s * 3.3, 1.7, 1), 2.5, 2.4, l.main); g.limb(up(0, -1.2, 8.6), up(0, -1.2, 1), 3.9, 3.7, l.main); skirt(g, up, l.main, trail * 1.3, tuck ? 2 : 8, 4.3, 6.4, W, 0.32, tuck ? undefined : l.second); belt(l.leather, 4.4); g.next(); for (let i = 0; i < 6; i++) g.ball(up(-3 + i * 1.2, 4.9, 4.2 + i * 0.7), 0.8, GOLD); break;
    case 5: chest(STEEL, 4.1, 5); g.next().limb(up(0, 2.4, 7.4), up(0, 2.6, 1), 3.2, 2.9, l.main); skirt(g, up, STEEL, trail, 2.6, 4.7, 6, W); if (!tuck) g.next().limb(up(0, 5.2, 0.6), up(0, 6.4, -6.4), 2.6, 2.4, l.main); belt(l.leather, 4.8); g.next().ball(up(0, 5.8, 5.6), 1.5, l.second); break;
  }
  if (wears(l, 1)) vest(g, l, up, tuck);
}
/** Shoulders and collar, over the arms. */
export function mantle(g: Sculpt, l: Look, up: Place, R: V3, L: V3, trail: number) {
  const W = l.wide, on = (p: V3, z: number): V3 => [p[0], p[1], p[2] + z];
  switch (l.cls) {
    case 0: g.next(); ring(14, (s, f) => g.ball(up(s * 4.1, f * 3.5, 10 + (f > 0 ? -0.6 : 0.3)), 1.9, l.second)); g.next().limb(up(-2, -3.8, 10), up(-4, -7.4 + trail * 0.8, 7 - trail * 0.5), 1.7, 1.6, l.second).limb(up(-4, -7.4 + trail * 0.8, 7 - trail * 0.5), up(-5, -9 + trail * 1.5, 1.5 - trail * 1.1), 1.7, 1, l.second); g.next().ball(on(R, 0.4), 2.7, l.leather, 2); break;
    case 1: g.next(); ring(18, (s, f, i) => g.limb(up(s * 4.6 * W, f * 3.4, 10), up(s * 6.7 * W, f * 5, 8.2 - (i & 1) * 1.2), 1.9, 0.9, l.second)); g.next().ball(on(L, 1.2), 3.7, STEEL, 3).limb(on(L, 3), on(up(-9.6, 0, 9), 3.6), 1.1, 0.4, BONE); break;
    case 2: g.next(); ring(16, (s, f) => g.limb(up(s * 3.4, f * 3, 10.6), up(s * 6.6 * W, f * 5, 7.6), 1.9, 1.5, l.main)); g.next().ball(up(0, 4.8, 9), 1.4, GOLD); break;
    case 3: g.next(); ring(18, (s, f) => g.limb(up(s * 3.2, f * 3, 10.4), up(s * 7 * W, f * 5, 7), 1.8, 1.4, l.main)); g.next(); ring(28, (s, f) => g.ball(up(s * 7.3 * W, f * 5.3, 6.5), 1.05, l.second)); g.next().ball(up(0, 5, 8.6), 1.6, mat('#2c7ca8 #54c4dc #b0f4f4 #ffffff', { glow: true })); break;
    case 4: g.next(); ring(14, (s, f) => { if (f < 0.75) g.limb(up(s * 3.6, f * 3.2, 9), up(s * 5, f * 4.2 - 0.5, 12.2), 1.5, 1.1, l.main); }); g.next(); ring(12, (s, f) => g.ball(up(s * 3.3, f * 2.9, 10), 1.6, l.second)); break;
    case 5: for (const p of [L, R]) { g.next().ball(on(p, 1), 4.1, STEEL, 3.3); g.next().ball(on(p, 2.8), 2.2, l.second, 1.2); } g.next(); ring(12, (s, f) => g.ball(up(s * 3.5, f * 3.2, 10), 1.7, STEEL)); break;
  }
}
/** Hair and headgear. hd: a place on the head, relative to its middle. */
export function crown(g: Sculpt, l: Look, hd: Place, trail: number, drag: number) {
  const H = l.hair, S = l.style, at = (p: number[], d = 0) => hd(p[0], p[1] + d, p[2]), lock = (list: number[][], m = H, r0 = 2.5, r1 = 0.6) => { for (const p of list) g.limb(at(p), at(p.slice(3), drag * 0.5), r0, r1, m); };
  const cap = (r = 7.5) => { g.next().ball(hd(0, -1.5, 1.1), r, H, r * 0.98); };
  /** Strands over the brow, parted to one side. */
  const fringe = (hat = false) => { g.next(); lock(hat ? [[2, 5, 3.2, -1.4, 6.9, 1.8], [1, 5, 3.2, -4.4, 5.6, 1], [0, 4.6, 3, -6.4, 3.2, -0.6], [2.6, 5, 3.2, 3, 6.6, 2.2], [4, 4.6, 3, 6.4, 3.2, -0.4]] : [[2, 3.4, 6.2, -1.2, 6.9, 4], [2, 3.4, 6.2, -4, 5.9, 3.4], [1, 3, 6.2, -6.4, 3.4, 1.4], [2.4, 3.4, 6.2, 2.4, 6.8, 4.4], [2.6, 3, 6, 5, 5.2, 3.2], [2.6, 2.4, 5.6, 6.6, 2.6, 0.6]], H, 2.3, 0.8); };
  /** Combed back from the brow, so a head of hair is not one smooth ball. */
  const combed = () => { g.next(); lock([[2, 2.6, 6.6, -5.6, -3, 5], [2, 2.6, 6.6, -3, -6.4, 5], [2, 2.6, 6.6, 1.4, -7, 5.4], [2.6, 2.4, 6.4, 5.4, -4, 4.6], [1.6, 3, 6.4, -6.8, -0.6, 2.6], [3, 2.6, 6, 7, -1, 2.4]], H, 1.9, 1.3); };
  const sides = (z = -3.4) => { for (const s of [1, -1]) g.next().limb(hd(s * 6.7, -1, 1), hd(s * 6.7, -0.4 + drag * 0.2, z), 1.6, 0.7, H); };
  const fall = (long: number, r = 2.5) => { g.next(); for (const [s, f] of [[6, -2.8], [5.4, -4.4], [3.8, -6], [1.2, -7], [-1.2, -7], [-3.8, -6], [-5.4, -4.4], [-6, -2.8]]) g.limb(hd(s, f, 1), hd(s * 1.05, f * 1.02 + drag * (0.3 + long * 0.05), 0.5 - long), r, r * 0.6, H); };
  const hood = (m: Mat, lined: Mat, point = 5) => { g.next().ball(hd(0, -4, 1.2), 8.4, m, 8.4).limb(hd(0, -5, 4), hd(0, -9.4 + drag, 4 + point * 0.3), 4.6, 1, m); g.next(); ring(22, (s, c) => { if (c > -0.82) g.ball(hd(s * 6.9, 1.8 - Math.abs(c + 0.2) * 0.6, c * 7.2 + 1), 1.4, lined); }); };
  const brim = (r: number, z: number, m: Mat, band: Mat, tilt = 0) => { g.next(); for (const q of [1, 0.86, 0.72, 0.58, 0.44].map(k => k * r)) ring(Math.ceil(q * 2.6), (s, f) => g.ball(hd(s * q, f * q - 0.6, z + (q / r) ** 2 * (Math.abs(s) * tilt - f * 0.8)), 1.5, m, 0.95)); g.next(); ring(20, (s, f) => g.ball(hd(s * 6.3, f * 6.3 - 0.8, z + 1.5), 1.25, band)); };
  // Headgear that was found goes on top of the class's own hair, in place of its hat.
  if (wears(l, 0)) { cap(7.2); if (l.cls !== 5) { fringe(l.cls !== 2); sides(l.cls === 3 ? -6 : -4); if (l.cls !== 2) fall(l.cls === 3 ? 8 : l.cls === 1 ? 6 : 3, 2.3); } else fringe(); helm(g, l, hd, drag); return; }
  switch (l.cls) {
    case 0: cap(); fringe(S === 2); sides();
      if (S === 0) { g.next(); lock([[0, 0, 6, -1.5, 0.6, 11], [3.4, -1, 5.6, 6, -2, 10], [-3.4, -1, 5.6, -7.4, -1.6, 8.8], [1, -4, 5.6, 2.4, -7.6, 9.6], [-2.6, -5, 4, -5, -9, 6.4], [4, -5, 2, 7.6, -8, 2.6], [0, -6.4, 1, 0, -10.6, 1], [-4, -5, 0, -7, -8.4, -2], [2.6, -5.4, -1, 4, -8.8, -4]], H, 2.7, 0.6); g.next(); ring(24, (s, f) => { g.ball(hd(s * 7.1, f * 6.9 - 0.8, 3.2 + (f > 0 ? 0 : -1)), 1, l.second); }); g.next(); lock([[1, -7.6, 2, 3, -12, 0], [-0.6, -7.6, 2, -1.4, -12.4, -2.4]], l.second, 1.1, 0.8); }
      if (S === 1) { combed(); g.next().ball(hd(0, -7.6, 4), 2, l.second); g.next().limb(hd(0, -8.4, 4), hd(0.8, -11.8 + drag, -2), 2.6, 3, H).limb(hd(0.8, -11.8 + drag, -2), hd(1.4, -11.4 + trail, -11 - trail * 0.4), 2.9, 0.7, H); }
      if (S === 2) { g.next().ball(hd(0.6, -1.6, 5), 8, l.main, 4.4); g.next(); ring(24, (s, f) => g.ball(hd(s * 7.7, f * 7.7 - 1, 3.6 + (s < 0 ? 1.2 : 0)), 1.25, l.leather)); g.next().limb(hd(6, -1, 6), hd(9.4, -7 + drag, 13), 0.9, 1.9, WHITE).limb(hd(9.4, -7 + drag, 13), hd(8, -11 + drag, 12), 1.8, 0.5, WHITE); fall(3, 2.1); } break;
    case 1: cap(7.4); if (S === 1) fringe();
      if (S === 0) { fall(6, 3); g.next(); lock([[0, 1, 6, 0, -1, 11.4], [3.4, 0, 5.6, 5.4, -3, 10.6], [-3.4, 0, 5.6, -5.4, -3, 10.6], [5, -2, 3, 9, -6, 6], [-5, -2, 3, -9, -6, 6], [5, -3, 0, 8.6, -7, -1], [-5, -3, 0, -8.6, -7, -1], [0, -4, 6, 0, -8.4, 10.6], [3, -5.4, 3, 5, -10, 5], [-3, -5.4, 3, -5, -10, 5], [0, -6, 0, 0, -11, 0]], H, 3, 0.6); }
      if (S === 1) { combed(); for (const s of [1, -1]) { g.next(); for (let i = 0; i < 5; i++) g.ball(hd(s * 6.3, 2.8 + drag * 0.08 * i, -2 - i * 2.5), 1.9 - i * 0.1, H, 1.6); g.next().ball(hd(s * 6.3, 2.8 + drag * 0.4, -13.8), 1.2, GOLD); } fall(3); }
      if (S === 2) { fall(6, 2.8); g.next().ball(hd(0, -0.9, 2.6), 8.1, STEEL, 6.8); g.next(); ring(26, (s, f) => g.ball(hd(s * 7.9, f * 7.9 - 0.9, 2.6), 1.2, GOLD)); g.next().limb(hd(0, 7.2, 3), hd(0, 7.4, -1.6), 1.1, 0.8, GOLD); for (const s of [1, -1]) g.next().limb(hd(s * 6.6, -0.8, 5.4), hd(s * 11.6, -0.8, 7), 2.4, 2, BONE).limb(hd(s * 11.6, -0.8, 7), hd(s * 13, 0, 13), 1.9, 0.5, BONE); } break;
    case 2: if (S === 0) { cap(7.2); fringe(); hood(l.main, l.leather); }
      if (S === 1) { cap(); fringe(true); sides(-5); fall(4, 2.2); g.next().ball(hd(0, -1.4, 5), 7.8, l.main, 5.6).limb(hd(0, 0, 8), hd(0, -7.6, 8.6), 3.4, 1.4, l.main); g.next(); for (let i = -9; i <= 9; i++) { const a = i / 9 * 2.3, r = 8 + Math.max(0, Math.cos(a)) * 3.2; g.limb(hd(Math.sin(a) * 6.4, Math.cos(a) * 6.4 - 1, 3.6), hd(Math.sin(a) * r, Math.cos(a) * r - 1, 3.6 + (Math.cos(a) < 0 ? 1.6 : 0)), 1.1, 1, l.main); } g.next().limb(hd(6.4, 0, 5.6), hd(9, -8 + drag, 13), 0.8, 1.6, l.second).limb(hd(9, -8 + drag, 13), hd(8.4, -12 + drag, 13), 1.5, 0.4, l.second); }
      if (S === 2) { cap(); fringe(); combed(); sides(-5); g.next(); for (let i = 0; i < 7; i++) g.ball(hd(-1.5 - i * 0.9, -7.4 - Math.sin(i / 2) * 1.4 + drag * 0.1 * i, -1 - i * 2.4), 2.3 - i * 0.14, H, 1.9); g.next().ball(hd(-7, -7 + drag * 0.7, -17), 1.3, l.second); g.next(); ring(22, (s, f) => g.ball(hd(s * 7.2, f * 7 - 0.8, 3), 0.7, GOLD)); } break;
    case 3: cap(7.3); fringe(S === 0); if (S !== 1) { sides(-6); fall(S === 2 ? 14 : 8, 2.4); }
      if (S === 0) { brim(12.4, 3.6, l.main, l.second, 0.6); g.next().limb(hd(0, -0.8, 5), hd(0.6, -2, 11), 6.6, 4, l.main).limb(hd(0.6, -2, 11), hd(2.4, -5 + drag * 0.5, 16.4), 4, 2.1, l.main).limb(hd(2.4, -5 + drag * 0.5, 16.4), hd(6.6, -8.6 + drag, 16.4), 2, 0.7, l.main); g.next().ball(hd(0, 6.6, 5.4), 1.5, l.second); }
      if (S === 1) { hood(l.main, l.second, 14); g.next().ball(hd(0, 5.8, 6.6), 1.3, mat('#2c7ca8 #54c4dc #b0f4f4 #ffffff', { glow: true })); }
      if (S === 2) { combed(); g.next(); ring(24, (s, f) => g.ball(hd(s * 7.6, f * 7.5 - 0.8, 3.4 + Math.max(0, f) * 0.8), 0.85, GOLD)); g.next().ball(hd(0, 6.8, 4.4), 1.5, mat('#2c7ca8 #54c4dc #b0f4f4 #ffffff', { glow: true })); } break;
    case 4: cap(7.3); if (S !== 1) sides(-4); if (S === 0) fringe(true);
      if (S === 0) { fall(4, 2.1); brim(11, 3.8, l.main, l.second, 2); g.next().limb(hd(0, -0.8, 5.4), hd(0, -1.2, 9.4), 6.3, 5.3, l.main); g.next().limb(hd(-6, -1, 6), hd(-10, -7 + drag, 11.4), 0.9, 1.9, l.second).limb(hd(-10, -7 + drag, 11.4), hd(-9, -12 + drag, 9), 1.8, 0.5, l.second); }
      if (S === 1) { fringe(); hood(l.main, DARK, 3); }
      if (S === 2) { fall(5, 2.2); g.next().ball(hd(0, -1.2, 3), 7.8, l.second, 6); g.next(); lock([[0, -7.6, 2, 3.4, -13, 1], [0, -7.6, 2, -1, -13, -3]], l.second, 1.6, 0.9); } break;
    case 5: if (S === 2) { cap(7.3); fringe(); sides(-2); g.next(); lock([[0, -1, 6, 0, -2, 9.4], [3.4, -2, 5, 5, -4, 8.4], [-3.4, -2, 5, -5, -4, 8.4], [0, -6, 2, 0, -9.6, 3], [4, -5, 0, 6, -8, -1], [-4, -5, 0, -6, -8, -1]], H, 2.6, 0.8); break; }
      if (S === 0) { cap(6.8); fringe(); g.next().ball(hd(0, -3.8, 1.8), 8.1, STEEL, 7.9); g.next(); ring(26, (s, c) => { if (c > -0.75) g.ball(hd(s * 7, 1.9, c * 6.8 + 0.4), 1.35, STEEL); }); for (const s of [1, -1]) g.next().limb(hd(s * 6.8, 0, -1), hd(s * 6, 2.4, -5.8), 1.8, 1.2, STEEL); }
      else { g.next().limb(hd(0, 0, -3), hd(0, -0.4, 2.4), 7.6, 7.9, STEEL).ball(hd(0, -0.4, 3), 7.9, STEEL, 6.6); g.next().limb(hd(-6, 5.8, 0.2), hd(0, 8.4, 0.2), 0.9, 0.9, DARK).limb(hd(0, 8.4, 0.2), hd(6, 5.8, 0.2), 0.9, 0.9, DARK); g.next().limb(hd(0, 8, 6), hd(0, 8.6, -6), 0.9, 0.9, l.second); g.next(); ring(26, (s, f) => g.ball(hd(s * 8, f * 8 - 0.4, 3.4), 0.9, l.second)); }
      g.next(); for (let i = 0; i < 9; i++) { const a = i / 8 * 2.3 + 0.95; g.ball(hd(0, Math.cos(a) * 9.6 - 1.6 + (i > 5 ? drag * 0.2 * (i - 5) : 0), 2 + Math.sin(a) * 9.6), 1.7 + Math.sin(i / 8 * 3.14) * 1.1, l.main); } break;
  }
}
/** A helm without a face. */
export const masked = (l: Look) => l.cls === 5 && l.style === 1 && !wears(l, 0);
