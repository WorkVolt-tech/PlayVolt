// Gear as it is worn. The class decides the outline (a Runesinger's helm still has a point and a brim), the make
// decides the stuff it is made of and its own signs, and the rarity shows in the trim.
import { mat, type Mat, type Sculpt, type V3 } from './sculpt.ts'; import type { Look } from './classes.ts';
type Place = (s: number, f: number, z: number) => V3;
const ring = (n: number, fn: (s: number, f: number, i: number) => void) => { for (let i = 0; i < n; i++) { const a = i / n * 6.2832; fn(Math.sin(a), Math.cos(a), i); } };
/** Trim for each rarity. The last two are lit from within. */
export const TRIM: readonly Mat[] = [mat('#5c4a44 #8c7464 #b8a088 #dcc8ac'), mat('#2c5c34 #4c9448 #84cc68 #c8f4a0'), mat('#24488c #3c80d0 #74b8f8 #d0ecff'), mat('#54288c #8c4cd0 #bc88f8 #ecd4ff'), mat('#f09c28 #ffd05c #fff4b8', { glow: true }), mat('#f0488c #ff94bc #ffe8f4', { glow: true })];
/** The same as flat colours, for menus. */
export const RARITY = ['#cfc6d6', '#93dc78', '#74b8f8', '#c48cff', '#ffc04c', '#ff84b0'] as const;
interface Stuff { main: Mat; dark: Mat; soft: Mat }
/** What each make is made of: its body, its darker parts, and something soft at the edges. */
export const STUFFS: readonly Stuff[] = [
  { main: mat('#28285c #40448c #646cb8 #929ee0 #c8d4fa'), dark: mat('#20204c #343470 #505098 #7474c0'), soft: mat('#8088c8 #b0bcec #dce4fc #ffffff') },
  { main: mat('#3c2420 #64402c #905f3c #bc8854 #e4b880'), dark: mat('#281c1c #44302c #64483c #886454'), soft: mat('#6c5850 #a08c7c #d4c4ac #f4ead4', { leaf: 0.3 }) },
  { main: mat('#3a4260 #606e90 #8f9ebc #bccadc #f2f8ff'), dark: mat('#262c44 #424c6c #65708f #8c98b4'), soft: mat('#4c2c34 #7c4040 #b06454 #dc9878') },
  { main: mat('#3c2a28 #60463a #8a684c #b49468 #dcc494'), dark: mat('#1e3828 #305834 #487c40 #6ca050'), soft: mat('#22482c #35683a #558c44 #86b45c', { leaf: 0.35 }) },
  { main: mat('#1e1a2a #383248 #5a5268 #8a8096 #c4b8c4'), dark: mat('#16121e #2a2436 #443c50 #645a6e'), soft: mat('#5c3018 #a05c24 #dc9c3c #ffd884') },
];
const GLOW = mat('#8cc8ff #d0ecff #ffffff', { glow: true }), BLOOM = mat('#d85c84 #ff98b4 #ffe0e8'), EMBER = mat('#ff7a28 #ffb850 #fff0b0', { glow: true }), BONE = mat('#8c7468 #c4ac94 #ecdcc0 #fff6e4');
export const wears = (l: Look, slot: number) => l.worn[slot]?.make >= 0;
const of = (l: Look, slot: number) => { const { make, r } = l.worn[slot]; return { make, ...STUFFS[make], trim: TRIM[r], fine: r >= 2, rich: r >= 4 }; };

/** Headgear, drawn over the hair. */
export function helm(g: Sculpt, l: Look, hd: Place, drag: number, veil = true) {
  const { make, main, dark, soft, trim, fine, rich } = of(l, 0), hood = l.cls === 2 || (l.cls === 3 && make === 0);
  const dome = (r: number, z: number, h: number, m = main) => g.next().ball(hd(0, -0.9, z), r, m, h), band = (r: number, z: number, w = 1.2, m = trim) => { g.next(); ring(26, (s, f) => g.ball(hd(s * r, f * r - 0.8, z + Math.max(0, f) * 0.4), w, m)); };
  const brim = (r: number, z: number, tilt: number) => { g.next(); for (const q of [1, 0.86, 0.72, 0.58, 0.46].map(k => k * r)) ring(Math.ceil(q * 2.6), (s, f) => g.ball(hd(s * q, f * q - 0.6, z + (q / r) ** 2 * (Math.abs(s) * tilt - f * 0.8)), 1.5, main, 0.95)); g.next(); ring(Math.ceil(r * 3), (s, f) => g.ball(hd(s * r, f * r - 0.6, z + 0.3 + Math.abs(s) * tilt - f * 0.8), 0.8, trim)); };
  switch (l.cls) {
    case 0: dome(8, 4.6, 5.2); band(7.8, 3.4); break;
    case 1: dome(8.2, 2.6, 6.8); band(7.9, 2.6); for (const s of [1, -1]) g.next().limb(hd(s * 6.6, -0.8, 5.2), hd(s * 11.4, -0.8, 7), 2.3, 1.9, make >= 3 ? main : BONE).limb(hd(s * 11.4, -0.8, 7), hd(s * 12.8, 0.4, 13), 1.8, 0.5, make >= 3 ? main : BONE); break;
    case 3: brim(11.8, 3.6, 0.6); g.next().limb(hd(0, -0.8, 5), hd(0.4, -2, 11), 6.6, 3.8, main).limb(hd(0.4, -2, 11), hd(1.8, -5 + drag * 0.5, 16.2), 3.8, 1.8, main).limb(hd(1.8, -5 + drag * 0.5, 16.2), hd(5, -8 + drag, 16.6), 1.7, 0.6, main); band(6.7, 5.4); break;
    case 4: brim(10.8, 3.8, 2); g.next().limb(hd(0, -0.8, 5.2), hd(0, -1.2, 9.2), 6.3, 5.4, main); band(6.6, 5.4); break;
    case 2: break;
    case 5: g.next().ball(hd(0, -3.6, 1.8), 8.2, main, 8); g.next(); ring(26, (s, c) => { if (c > -0.75) g.ball(hd(s * 7.1, 1.9, c * 6.9 + 0.4), 1.35, trim); }); g.next(); for (let i = 0; i < 9; i++) { const a = i / 8 * 2.3 + 0.95; g.ball(hd(0, Math.cos(a) * 9.6 - 1.6 + (i > 5 ? drag * 0.2 * (i - 5) : 0), 2 + Math.sin(a) * 9.6), 1.7 + Math.sin(i / 8 * 3.14) * 1.1, make === 3 ? soft : l.main); } break;
  }
  if (hood && l.cls === 2) { g.next().ball(hd(0, -4, 1.2), 8.4, main, 8.4).limb(hd(0, -5, 4), hd(0, -9.2 + drag, 5.6), 4.6, 1, main); g.next(); ring(24, (s, c) => { if (c > -0.82) g.ball(hd(s * 6.9, 1.8 - Math.abs(c + 0.2) * 0.6, c * 7.2 + 1), 1.35, trim); }); }
  const top = l.cls === 3 ? 15 : l.cls === 4 ? 10 : 9;
  if (make === 0) { // a crescent on the brow and a veil behind
    g.next(); for (let i = 0; i <= 8; i++) { const a = -2.2 + i / 8 * 4.4 + Math.PI; g.ball(hd(Math.sin(a) * 2.6, 7.4 - (l.cls === 3 || l.cls === 4 ? 0.8 : 0), 6.2 + Math.cos(a) * 2.6), 0.5 + Math.sin(i / 8 * 3.14) * 0.5, rich ? trim : GLOW); }
    if (veil && l.cls !== 2) { g.next(); for (let i = -3; i <= 3; i++) g.limb(hd(i * 1.9, -6.6 + Math.abs(i) * 0.7, 2), hd(i * 2.1, -7.4 + Math.abs(i) * 0.7 + drag * 0.7, -7 + Math.abs(i) * 0.7), 1.7, 1.1, soft); }
  } else if (make === 1) { // ears and fur
    for (const s of [1, -1]) { const x = l.cls === 1 ? 3.4 : 4.6; g.next().limb(hd(s * x, -1.4, top - 2.6), hd(s * (x + 1.7), -1.8, top + 3.2), 2.2, 0.5, dark); g.next().limb(hd(s * x, -0.3, top - 2), hd(s * (x + 1.2), -0.9, top + 1.4), 1, 0.3, soft); }
    if (l.cls !== 3 && l.cls !== 4) { g.next(); ring(18, (s, f) => { if (f < 0.55) g.ball(hd(s * 7.3, f * 7.3 - 0.8, 0.6), 1.9, soft, 2.2); }); }
  } else if (make === 2) { // cheek guards, rivets and a ridge
    for (const s of [1, -1]) g.next().limb(hd(s * 6.9, 0.6, 1.4), hd(s * 6, 3, -5.4), 1.9, 1.3, dark); if (l.cls !== 3 && l.cls !== 4 && l.cls !== 5) { g.next(); for (let i = 0; i <= 8; i++) { const a = 0.35 + i / 8 * 2.3; g.ball(hd(0, Math.cos(a) * 8.4 - 0.8, 3.2 + Math.sin(a) * (l.cls === 1 ? 7 : 6.4)), 1.15, trim); } } if (l.cls === 3 || l.cls === 4) { g.next(); ring(16, (s, f) => g.ball(hd(s * 6.7, f * 6.7 - 0.8, 7.6), 1, dark)); }
  } else if (make === 4) { // a ring of iron standing behind the head, and a coal set in the brow
    const R = 10.2, z = l.cls === 3 ? 7 : 5; g.next(); for (let i = 0; i < 44; i++) { const a = i / 44 * 6.2832; g.ball(hd(Math.sin(a) * R, -5.4 + drag * 0.1, z + Math.cos(a) * R), 1.35, main); } g.next(); for (let i = 0; i < 6; i++) { const a = i / 6 * 6.2832; g.ball(hd(Math.sin(a) * R, -4.2 + drag * 0.1, z + Math.cos(a) * R), 1.5, i % 2 ? trim : EMBER); } g.next().ball(hd(0, 7.2, l.cls === 3 || l.cls === 4 ? 5.8 : 4.6), 1.9, soft); g.next().ball(hd(0, 8.4, l.cls === 3 || l.cls === 4 ? 5.8 : 4.6), 1.05, EMBER);
  } else { // leaves, twigs and one flower
    g.next(); ring(13, (s, f, i) => { if (l.cls === 5 && f > 0.4) return; g.limb(hd(s * 7.4, f * 7.2 - 0.8, 4.2), hd(s * 9.2, f * 8.6 - 1, 6.6 + (i & 1) * 1.8), 1.9, 0.6, soft); }); if (l.cls !== 1) for (const s of [1, -1]) { g.next().limb(hd(s * 4, -2, top - 2), hd(s * 7.6, -2.6, top + 4), 1, 0.7, main).limb(hd(s * 7.6, -2.6, top + 4), hd(s * 7, -2.6, top + 6.8), 0.7, 0.4, main).limb(hd(s * 6, -2.4, top + 1.4), hd(s * 9.4, -2.4, top + 2.4), 0.7, 0.4, main); }
    g.next().ball(hd(-4.6, 6, 5.4), 2, BLOOM, 1.8); g.next().ball(hd(-4.6, 7.4, 5.4), 0.9, trim);
  }
  if (fine && make !== 0 && make !== 4) g.next().ball(hd(0, 7.2, l.cls === 3 || l.cls === 4 ? 5.6 : 4.4), rich ? 1.7 : 1.35, trim);
}
/** The chest piece, over the class's own clothes: skirts, sashes and coat tails still show. */
export function vest(g: Sculpt, l: Look, up: Place, tuck: boolean) {
  const { make, main, dark, soft, trim, fine } = of(l, 1), W = l.wide, k = l.cls === 5 || l.cls === 1 ? 1.06 : 1;
  const shell = (m: Mat, waist = 4.15, top = 5.05) => g.next().limb(up(0, 0, 2.6), up(0, 0, 4.4), waist * W * k, waist * W * 1.03 * k, m).limb(up(0, 0, 4.4), up(0, 0.2, 7.7), waist * W * k, top * W * 0.95 * k, m).ball(up(2.6 * W, 0.1, 7.8), 3.4 * k, m).ball(up(-2.6 * W, 0.1, 7.8), 3.4 * k, m), hem = (z: number, r: number, m: Mat, w = 1) => { g.next(); ring(20, (s, f) => g.ball(up(s * r * W * k, f * r * 0.9 * k, z), w, m)); };
  const F = 4.9 * W * k;
  if (make === 0) { shell(main, 4, 4.8); g.next(); for (const s of [1, -1]) for (let i = 0; i <= 7; i++) { const u = i / 7; g.ball(up(s * (3.4 - u * 3.8) * W, F * (0.78 + u * 0.18), 9.6 - u * 6.4), 1.15, soft); } hem(2.2, 4.4, trim); if (!tuck) { g.next(); for (let i = 0; i < 6; i++) g.limb(up(-1.5, 4.8 + i * 0.24, 1 - i * 1.2), up(1.5, 4.8 + i * 0.24, 1 - i * 1.2), 1.1, 1.1, i === 5 ? trim : main); } if (fine) g.next().ball(up(0, F + 0.4, 5.6), 1.5, trim); }
  else if (make === 1) { shell(main); for (const z of [4, 6, 8]) g.next().limb(up(-1.5, F * 0.98, z), up(1.5, F * 0.98, z + 0.9), 0.55, 0.55, z === 6 ? trim : soft); hem(2.2, 4.6, dark, 1.2); g.next(); ring(18, (s, f) => g.ball(up(s * 4.4 * W, f * 3.7, 10), 1.9, soft, 1.6)); g.next().ball(up(4 * W, 3.4, 2), 1.7, dark); g.next().ball(up(4 * W, 4.8, 2.2), 0.8, trim); }
  else if (make === 2) {
    shell(main, 4.3, 5.2); g.next().limb(up(0, F * 0.96, 3), up(0, F * 1.04, 8.4), 0.8, 1, trim); hem(2.6, 4.7, dark, 1.3); if (!tuck) { g.next(); ring(8, (s, f) => { if (l.cls === 3 && Math.abs(f) > 0.8) return; g.limb(up(s * 4.8 * W, f * 4.3, 1.4), up(s * 5.9 * W, f * 5.1, -2.2), 2, 1.7, main); }); }
    for (const s of l.cls === 1 ? [-1] : [1, -1]) { const q = l.cls === 1 ? 4.2 : l.cls === 5 ? 4.6 : 3.5; g.next().ball(up(s * 6 * W, 0, 8.8), q, main, q * 0.82); g.next(); ring(12, (a, b) => g.ball(up(s * 6 * W + a * q * 0.86, b * q * 0.86, 7.8), 0.85, trim)); }
  } else if (make === 4) { // hoops, and the three rings over the heart
    shell(main, 4.25, 5.15); hem(3.2, 4.7, soft, 0.8); hem(7.2, 5, dark, 1.1); for (const [x, z] of [[-1.7, 5.2], [1.7, 5.2], [0, 7.9]]) { g.next(); ring(16, (s, c) => g.ball(up(x + s * 1.9, F * 1.02, z + c * 1.9), 0.62, soft)); } g.next().ball(up(0, F * 1.04, 6.2), 0.9, EMBER);
    for (const s of l.cls === 1 ? [-1] : [1, -1]) { const q = l.cls === 1 ? 4 : l.cls === 5 ? 4.4 : 3.3; for (const [d, r] of [[0, 1], [1.6, 0.74]]) { g.next(); ring(18, (a, b) => g.ball(up(s * (6 + d * 0.3) * W + a * q * r, b * q * r, 8.6 + d), 1.15, d ? soft : main)); } } if (!tuck) { g.next(); ring(8, (s, f, i) => { if (l.cls === 3 && Math.abs(f) > 0.8) return; for (let k = 0; k < 3; k++) g.ball(up(s * (4.8 + k * 0.3) * W, f * (4.3 + k * 0.25), 1.4 - k * 1.7), 1.25, (k + i) & 1 ? soft : main); }); }
  } else { shell(main); g.next(); for (const [s, z] of [[-2.6, 7.4], [0, 5.8], [2.6, 7.4], [-2, 4], [2, 4]]) g.limb(up(s * W, F * 0.72, z + 1.4), up(s * 0.8 * W, F * 0.96, z - 1.2), 1.7, 0.8, dark); if (!tuck) { g.next(); ring(11, (s, f, i) => g.limb(up(s * 4.5 * W, f * 4.1, 2.2), up(s * 6 * W, f * 5.3, -1.6 - (i & 1) * 1.4), 1.9, 0.6, soft)); } g.next().ball(up(-2.8, F * 0.96, 8), 1.9, BLOOM, 1.8); g.next().ball(up(-2.8, F * 0.96 + 1.5, 8), 0.8, trim); }
}
/** The cloak. Its length and cut follow the class; those that wear none get a short one. */
export function drape(g: Sculpt, l: Look, up: Place, trail: number) {
  const { make, main, dark, soft, trim } = of(l, 2), W = l.wide, T = Math.min(0, trail), [long, flare] = ([[4.5, 1], [3, 1.4], [7, 1.5], [9, 1.3], [5.5, 1.2], [8.5, 1.7]] as const)[l.cls], n = 4, body = make === 2 ? l.main : make === 4 ? dark : make === 3 ? dark : main, side = l.cls === 4 ? 0.62 : 1;
  const low = (u: number, d = 0): V3 => up((u * (5.4 + flare * 2) - (1 - side) * 4) * W, -4.9 - d + T * 1.1, -long - T * 0.6 + (make === 1 ? (Math.abs(Math.round(u * 8)) & 1) * 1.8 : 0));
  g.next(); for (let i = -n; i <= n; i++) { const u = i / n, fold = i & 1 ? 0.5 : 0, x = u * side - (1 - side), mid = up(x * (5 + flare) * W, -4.3 - fold + T * 0.35, 2 - long * 0.2); g.limb(up(x * 5.5 * W, -2.7 + Math.abs(u) * 1.6, 9.6), mid, 1.8, 2, body).limb(mid, low(u, fold), 2, 1.6, body); }
  if (make === 1) { g.next(); ring(16, (s, f) => { if (f < 0.5) g.ball(up(s * 5.2 * W, f * 4.2, 10), 2.2, soft, 1.9); }); g.next().ball(up(0, 4.6, 9), 1.2, trim); return; }
  if (make === 3) { for (const [z, d] of [[7, 0.3], [3.4, 0.9], [-0.2, 1.4]] as const) if (z > -long + 2) { g.next(); for (let i = -3; i <= 3; i++) g.limb(up(i * 1.7 * W, -4.6 - d + T * 0.3, z), up(i * 1.95 * W, -5.6 - d + T * 0.55, z - 3.2 + Math.abs(i) * 0.4), 1.7, 0.6, soft); } g.next(); for (let i = -n; i <= n; i++) g.ball(low(i / n, 0.3), 1.2, i & 1 ? trim : soft); return; }
  if (make === 4) { for (let r = 0; r < 4; r++) { const z = 8 - r * 2.7; if (z < -long + 1) continue; for (let i = -3; i <= 3; i++) { if ((i + r) & 1) continue; g.next(); const x = i * (1.35 + r * 0.14) * W * side; for (let k = 0; k < 10; k++) { const a = k / 10 * 6.2832; g.ball(up(x + Math.sin(a) * 1.15, -5.4 - r * 0.45 + T * (0.15 + r * 0.14), z + Math.cos(a) * 1.15), 0.5, r === 0 ? trim : soft); } } } g.next(); for (let i = -n * 2; i <= n * 2; i++) g.ball(low(i / n / 2, 0.1), i % 4 ? 1.2 : 1.4, i % 4 ? main : EMBER); return; }
  g.next(); for (let i = -n * 2; i <= n * 2; i++) g.ball(low(i / n / 2, 0.1), make === 2 ? 1.5 : 1.2, trim);
  if (make === 0) { g.next(); for (const [x, z] of [[-3, 5], [2.4, 6.6], [0.4, 2], [-1.6, 8], [3.8, 1]]) if (z > -long + 1) g.ball(up(x * W, -6.6 + T * 0.4, z), 0.6, GLOW); } else { g.next(); for (const s of [1, -1]) g.ball(up(s * 4.4 * W, 3.2, 9.4), 1.5, trim); g.next().limb(up(-3.6 * W, 4.6, 9), up(3.6 * W, 4.6, 9), 0.7, 0.7, trim); g.next().limb(up(0, -6.8 + T * 0.4, 7), up(0, -7 + T * 0.5, 2), 1.5, 1.5, trim); }
}
/** Between elbow and hand. */
export function cuff(g: Sculpt, l: Look, el: V3, wrist: V3, hand: V3) {
  const { make, main, dark, soft, trim, fine } = of(l, 3), at = (k: number): V3 => [el[0] + (hand[0] - el[0]) * k, el[1] + (hand[1] - el[1]) * k, el[2] + (hand[2] - el[2]) * k], k = Math.sqrt(l.wide), robe = l.cls === 3;
  if (make === 2) { g.next().limb(at(robe ? 0.5 : 0.25), at(0.8), 2.9 * k, 2.4 * k, main); g.next().ball(at(robe ? 0.45 : 0.22), 2.9 * k, trim, 1.6); }
  else if (make === 1) { g.next().ball(at(0.45), 2.9 * k, soft, 2.2); g.next().ball(at(0.72), 2.3 * k, dark); if (fine) g.next().ball(at(0.62), 2.4 * k, trim, 0.9); }
  else if (make === 4) { g.next().limb(at(0.3), at(0.8), 2.5 * k, 2.2 * k, main); for (const q of [0.34, 0.54, 0.74]) g.next().ball(at(q), 2.9 * k - q * 0.6, q > 0.7 ? trim : soft, 0.75); if (fine) g.next().ball([hand[0], hand[1] + 1.4, hand[2]], 0.8, EMBER); }
  else if (make === 3) { g.next().limb(at(0.35), at(0.8), 2.5 * k, 2.1 * k, main); g.next().ball(at(0.42), 2.8 * k, soft, 1.5); if (fine) g.next().ball(at(0.62), 2.6 * k, trim, 0.8); }
  else { g.next().limb(at(0.4), at(0.82), 2.4 * k, 2 * k, main); for (const q of [0.45, 0.66]) g.next().ball(at(q), 2.5 * k, q > 0.6 ? trim : soft, 0.8); }
  void wrist;
}
/** From the knee down. */
export function shin(g: Sculpt, l: Look, knee: V3, foot: V3) {
  const { make, main, soft, trim, fine } = of(l, 4), at = (k: number): V3 => [foot[0] + (knee[0] - foot[0]) * k, foot[1] + (knee[1] - foot[1]) * k - 0.4 * (1 - k), foot[2] + (knee[2] - foot[2]) * k];
  if (make === 2) { g.next().limb(at(0.25), at(0.8), 2.5, 2.7, main); g.next().ball([knee[0], knee[1] + 1.2, knee[2]], 2.3, trim, 1.9); }
  else if (make === 1) { g.next().ball(at(0.75), 2.9, soft, 1.9); if (fine) g.next().ball(at(0.5), 2.6, trim, 0.8); }
  else if (make === 4) { g.next().limb(at(0.25), at(0.75), 2.4, 2.5, main); for (const q of [0.4, 0.78]) g.next().ball(at(q), 2.9, q > 0.5 ? trim : soft, 0.8); }
  else if (make === 3) { g.next().ball(at(0.72), 2.7, soft, 1.5); g.next().ball([foot[0], foot[1] + 3.4, foot[2] + 1.6], 1.2, fine ? trim : BLOOM); }
  else { g.next().ball(at(0.72), 2.6, trim, 0.9); g.next().limb([foot[0], foot[1] + 2.6, foot[2]], [foot[0], foot[1] + 4.6, foot[2] + 2.4], 1.3, 0.5, main); }
}
/** Stuff of gloves and boots, for the parts the body draws itself. */
export const gloveOf = (l: Look) => STUFFS[l.worn[3].make].dark, bootOf = (make: number) => make === 3 ? STUFFS[3].main : STUFFS[make].main;
