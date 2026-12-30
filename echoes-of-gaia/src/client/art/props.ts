// Plants, stones and lights of each region, sculpted at 24 pixels to a tile like the characters.
import type { Biome } from '../../sim/atlas.ts'; import { hash } from '../../sim/noise.ts';
import { Sculpt, mat, type Mat } from './sculpt.ts'; import { texturePair } from './sheets.ts';
export const BIOMES: Biome[] = ['meadow', 'amber', 'frost', 'fen'];
/** x, y, width, height in the atlas, and how many animation frames sit side by side. */
export type Box = [x: number, y: number, w: number, h: number, frames: number];
const bark = mat('#3f2a30 #5d3f38 #80584a #a87a5e'), birch = mat('#6f6672 #a89ea6 #dcd4d2 #fbf6ec'), fenbark = mat('#3a2f52 #57487a #7c6aa4 #a894c8');
const leaf = (c: string, extra = {}) => mat(c, { leaf: 0.55, ...extra });
const snow = mat('#8fa6cc #c0d2ea #eaf3fc #ffffff', { leaf: 0.2 });
const L = {
  meadow: [leaf('#1f4a38 #2f6a3e #4b8f44 #74b44e #aad866'), leaf('#234f34 #3b7438 #629a40 #93c04c #cce870'), leaf('#1c4640 #2b6650 #45895a #6fb06a #a4d688')],
  amber: [leaf('#6e2228 #9c3a28 #cc5c2c #ee8c3c #ffc062'), leaf('#7e3c22 #b06224 #da8f30 #f6bb48 #ffe07c'), leaf('#5a1c30 #8a2c34 #b84638 #de6c48 #f8a068')],
  frost: [leaf('#1f3f5a #2f5c74 #477f90 #6fa6ac', { cap: snow }), leaf('#23445e #38667a #5a8c98 #86b2b4', { cap: snow }), leaf('#1c3852 #2c5270 #42728c #6898a8', { cap: snow })],
  fen: [leaf('#3a2868 #583e94 #7e5cb8 #aa84d6 #dab4f2', { leaf: 0.15 }), leaf('#173f4c #22605f #348676 #56b08c #90dcac'), leaf('#2c2a5c #45408a #6660b0 #9490d2 #c4c0f0')],
};
const glowSpot = mat('#8ff0e0 #c8fff0 #ffffff', { glow: true }), rock = mat('#4c4760 #6e6882 #948ea4 #bcb6c6 #dcd8e2', { leaf: 0.08 }), icy = mat('#4c5f86 #7188ae #a0b6d2 #d0e0ee', { leaf: 0.08, cap: snow });
const fire = [mat('#d8401c #ff6a26', { glow: true }), mat('#ff9a34 #ffc04c', { glow: true }), mat('#ffe890 #fffbe0', { glow: true })];
const R = (s: number, i: number, k = 0) => hash(77 + s, i, k);

function tree(b: Biome, v: number): Sculpt {
  const g = new Sculpt(96, 116, 48, 111), m = L[b][v];
  if (b === 'frost') { // tiers of drooping boughs under snow
    g.limb([0, 0, 0], [0, 0, 30], 4.4, 3, bark); const n = 5 + (v === 1 ? 1 : 0), H = v === 1 ? 104 : 94, W = [29, 24, 33][v];
    for (let t = 0; t < n; t++) { const k = t / n, z = 22 + k * (H - 34), r = W * (1 - k * 0.8); g.next().ball([0, 0, z + r * 0.35], r * 0.72, m, r * 0.5); const c = Math.max(6, Math.round(12 - t * 1.5)); for (let i = 0; i < c; i++) { const a = i / c * 6.283 + t * 0.7, q = r * (0.9 + R(v, i, t) * 0.18); g.limb([Math.sin(a) * r * 0.35, Math.cos(a) * r * 0.35, z + r * 0.42], [Math.sin(a) * q, Math.cos(a) * q, z - 2 - R(v, i, t + 9) * 3], r * 0.27, 2, m); } }
    return g.next().limb([0, 0, H - 16], [0, 0, H], 5, 1, m);
  }
  if (b === 'fen' && v === 0) { // a tree-sized mushroom
    g.limb([0, 0, 0], [3, 0, 28], 7, 5, mat('#6f5f94 #a08fc4 #cfc0ea #f2eafc')).limb([3, 0, 28], [0, 0, 62], 5, 5.4, mat('#6f5f94 #a08fc4 #cfc0ea #f2eafc')); g.next().ball([0, 0, 58], 30, mat('#4a3a78 #6a559e #8e78c0'), 4); g.next().ball([0, 0, 58], 34, m, 27, 58);
    for (let i = 0; i < 13; i++) { const a = R(1, i) * 6.283, e = 0.25 + R(2, i) * 1.1; g.next().ball([Math.sin(a) * Math.cos(e) * 33, Math.cos(a) * Math.cos(e) * 33, 58 + Math.sin(e) * 26], 2 + R(3, i) * 2.4, glowSpot); } for (const s of [1, -1]) { g.next().limb([s * 6, 4, 0], [s * 13, 6, 13], 2, 1.6, fenbark); g.next().ball([s * 13, 6, 12], 6.4, m, 5, 12); } return g;
  }
  const lean = v === 1 ? 5 : v === 2 ? -4 : 0, B = b === 'fen' ? fenbark : b === 'amber' && v === 1 ? birch : bark, top = [62, 72, 56][v];
  g.limb([0, 0, 0], [lean, 0, top - 18], 5.4, 4, B); for (const a of [0.4, 2.3, 4.4]) g.limb([0, 0, 5], [Math.sin(a) * 9, Math.cos(a) * 7, 0.6], 3, 1.4, B); if (B === birch) for (let i = 0; i < 9; i++) g.dot([R(4, i) * 6 - 3 + lean * i / 9, 5, 5 + i * 5], '#5a4c58', 3, 1);
  if (b === 'fen' && v === 1) { // weeping: a crown with hanging strands
    for (let i = 0; i < 7; i++) { const a = i / 7 * 6.283; g.next().ball([Math.sin(a) * 15 + lean, Math.cos(a) * 11, 72 + R(5, i) * 7], 14, m); } g.next().ball([lean, 0, 86], 15, m); for (let i = 0; i < 15; i++) { const a = i / 15 * 6.283, x = Math.sin(a) * 27 + lean, y = Math.cos(a) * 21, z = 34 + R(6, i) * 18; g.next().limb([x * 0.92, y * 0.92, 72], [x, y, z], 3.6, 1.6, m); if (i % 3 === 0) g.ball([x, y, z - 1], 2, glowSpot); } return g; }
  for (const s of [1, -1]) g.next().limb([lean * 0.6, 0, top - 28], [lean + s * 15, 2, top - 6], 2.6, 1.8, B);
  const crown: [number, number, number, number][] = v === 1 ? [[0, 0, 0, 17], [-11, 5, 7, 13], [12, 3, 8, 13], [0, 8, 13, 14], [-6, 0, 25, 13], [7, 2, 24, 12], [0, 0, 33, 10]] : v === 2 ? [[-19, 0, 4, 15], [19, 0, 5, 15], [0, -5, 8, 18], [-9, 10, 6, 14], [11, 10, 7, 14], [0, 4, 21, 17], [-15, 2, 16, 12], [16, 0, 17, 12]] : [[-16, 0, 0, 15], [16, 0, 1, 15], [0, 8, 1, 16], [0, -4, 9, 18], [-11, 4, 16, 14], [12, 3, 17, 14], [0, 2, 28, 15]];
  crown.forEach(([x, y, z, r]) => { g.next().ball([x + lean, y, top + z], r, m); });
  if (b === 'meadow' && v === 2) for (let i = 0; i < 11; i++) { const a = R(7, i) * 2.6 - 1.3, e = R(8, i) * 1.2; g.next().ball([lean + Math.sin(a) * 26 * Math.cos(e), Math.cos(a) * 20 + 4, top + 6 + Math.sin(e) * 22], 2.4, mat('#a8283c #e04a48 #ff9a7c')); }
  return g;
}
function clump(b: Biome, v: number): Sculpt { const g = new Sculpt(48, 40, 24, 36), m = L[b][(v + 1) % 3], c = ({ meadow: '#e05a7a #ff96a8 #ffd8dc', amber: '#f0b030 #ffdc60 #fff4b8', frost: '#4c8fe0 #8cc8ff #e0f6ff', fen: '#8ff0c0 #d0ffe4 #ffffff' })[b]; for (const [x, y, z, r] of v ? [[-9, 0, 6, 8], [6, 2, 7, 9], [-1, 3, 11, 8]] : [[-11, 1, 5, 7], [0, 0, 9, 10], [11, 1, 6, 8]]) g.next().ball([x, y, z], r, m); for (let i = 0; i < 7; i++) g.next().ball([R(20 + v, i) * 30 - 15, 7, 4 + R(21 + v, i) * 12], 1.7, mat(c, { glow: b === 'fen' })); return g; }
function stone(v: number, cold: boolean): Sculpt { const g = new Sculpt(48, 40, 24, 35), m = cold ? icy : rock; for (const [x, y, z, r, h] of [[[-3, 0, 6, 12, 10], [10, 3, 3, 7, 6]], [[-8, 0, 5, 9, 8], [5, -1, 9, 11, 13], [12, 6, 2, 5, 4]], [[0, 0, 5, 16, 8], [-6, 2, 10, 8, 6]], [[-7, 2, 4, 8, 6], [6, 0, 7, 9, 11]]][v]) g.next().ball([x, y, z], r, m, h, 0); if (!cold) for (let i = 0; i < 8; i++) g.dot([R(30 + v, i) * 26 - 13, 9, 2 + R(31 + v, i) * 6], i % 2 ? '#6ba258' : '#4c8048', 3, 1); return g; }
const PETAL: Record<Biome, string[]> = { meadow: ['#e8587c #ff9ab0', '#f0c030 #fff08c'], amber: ['#d84a28 #ff8c40', '#a83c78 #e87cb0'], frost: ['#6c8cf0 #b4d0ff', '#c0d8f4 #ffffff'], fen: ['#50c8a8 #b0ffe0', '#a860e0 #e4b0ff'] };
function flowers(b: Biome, v: number): Sculpt { const g = new Sculpt(30, 28, 15, 26), stem = mat(b === 'frost' ? '#4c7a80 #6c9c98' : b === 'fen' ? '#2c6458 #489078' : '#3c7238 #5c9848'), p = mat(PETAL[b][v], { glow: b === 'fen' }); for (const [x, h] of [[-8, 9], [-1, 14], [6, 10], [10, 6]]) { g.limb([x, 0, 0], [x + 1, 0, h], 0.9, 0.8, stem); g.ball([x + 1, 0, h], v ? 2.2 : 2.6, p, v ? 3 : 2); g.dot([x + 1, 2, h + 0.4], v ? '#fff8d8' : '#ffe070', 1, 1); } return g; }
const BLADE: Record<Biome, string> = { meadow: '#4c8444 #6ea44e #98c860 #c0e480', amber: '#9c6428 #c88a34 #e8b448 #ffdc78', frost: '#8ca8c4 #b4cce0 #dcecf8 #ffffff', fen: '#2c6860 #448a76 #6cb090 #a0dcb4' };
function blades(b: Biome, v: number): Sculpt { const g = new Sculpt(30, 28, 15, 27), m = mat(BLADE[b]); for (let i = 0; i < 9; i++) { const x = i * 2.6 - 10.5 + R(40 + v, i) * 1.5, h = 6 + R(41 + v, i) * (v ? 14 : 9), t = (R(42 + v, i) - 0.5) * 7; g.limb([x, 0, 0], [x + t * 0.4, 0, h * 0.6], 1, 0.9, m).limb([x + t * 0.4, 0, h * 0.6], [x + t, 0, h], 0.9, 0.55, m); } return g; }
/** Small things that belong to one region. Purely visual, so they never block anybody. */
function detail(b: Biome, v: number): Sculpt {
  const g = new Sculpt(40, 40, 20, 36);
  if (b === 'meadow') { if (v === 0) { g.limb([0, 0, 0], [0, 0, 8], 8, 7, bark).ball([0, 0, 8.6], 6.4, mat('#a87850 #d8a878 #f0cc9c'), 1.4); g.next().limb([5, 5, 0], [9, 8, 0.5], 2.6, 1.4, bark); g.next().ball([-7, 5, 5], 3, mat('#b83c40 #e86858 #ffb098'), 2, 5); } else for (const [x, h, r] of v === 1 ? [[-6, 7, 4.6], [3, 11, 6], [10, 5, 3.4]] : [[-9, 4, 3], [0, 6, 4], [8, 8, 5]]) { g.next().limb([x, 0, 0], [x, 0, h], 1.7, 1.4, mat('#c0a890 #ecdcc4 #fffaf0')); g.next().ball([x, 0, h], r, mat(v === 1 ? '#a07040 #cc985c #f0c488' : '#a8303c #dc5450 #ff9880'), r * 0.8, h); } }
  else if (b === 'amber') { if (v === 0) for (let i = 0; i < 26; i++) g.next().ball([R(50, i) * 28 - 14, R(51, i) * 10 - 5, 1 + R(52, i) * 4], 2.4, L.amber[i % 3], 1.3); else if (v === 1) { for (const x of [-4, 0, 4]) g.next().ball([x, Math.abs(x) < 1 ? 2 : 0, 6], 6.2, mat('#a84a20 #dc7828 #f8a840 #ffd078'), 6); g.next().limb([0, 0, 11], [2, 0, 15], 1.4, 1, mat('#4c6830 #789848')); } else for (let i = 0; i < 7; i++) { const a = i / 7 * 6.283; g.next().limb([0, 0, 1], [Math.sin(a) * 9, Math.cos(a) * 6, 11], 1.2, 0.9, mat('#8c3a24 #c05c30')); g.ball([Math.sin(a) * 10, Math.cos(a) * 7, 12], 1.5, mat('#ff9838 #ffd880', { glow: true })); } }
  else if (b === 'frost') { if (v === 0) { const ice = mat('#5cacf0 #98dcff #dcf8ff #ffffff', { glow: true }); for (const [x, y, tx, h, r] of [[0, 0, 1, 25, 3.6], [-5, 2, -10, 16, 2.8], [5, 2, 11, 14, 2.6], [2, 5, 5, 9, 2]]) g.next().limb([x, y, 0], [tx, y, h * 0.7], r, r, ice).limb([tx, y, h * 0.7], [tx * 1.15, y, h], r, 0.4, ice); } else if (v === 1) { g.ball([-3, 0, 0], 13, snow, 7, 0).ball([8, 2, 0], 8, snow, 4, 0); } else { g.limb([0, 0, 0], [-1, 0, 14], 2, 1.4, bark); for (const [x, h] of [[-9, 22], [8, 20], [-3, 27]]) { g.next().limb([-1, 0, 11], [x, 0, h], 1.2, 0.7, bark); g.ball([x, 0, h], 1.4, snow); } } }
  else if (v === 0) for (const [x, y, h, r] of [[-7, 0, 9, 4.4], [2, -2, 16, 5.6], [9, 3, 7, 3.6], [-2, 5, 5, 3]]) { g.next().limb([x, y, 0], [x, y, h], 1.5, 1.1, mat('#6090a0 #a0d0d0 #e0fff8')); g.next().ball([x, y, h], r, mat('#38b8b0 #78f0d8 #d8fff4', { glow: true }), r * 0.75, h); }
  else if (v === 1) for (let i = 0; i < 8; i++) { const x = i * 3.4 - 12, h = 18 + R(60, i) * 12, t = R(61, i) * 5 - 2; g.next().limb([x, 0, 0], [x + t, 0, h], 1, 0.8, mat('#2c6058 #488c74 #74b890')); if (i % 2) g.next().limb([x + t, 0, h - 5], [x + t, 0, h], 1.9, 1.7, mat('#5c3c44 #8c6058 #b88870')); }
  else { for (let i = 0; i < 5; i++) { const a = i / 5 * 6.283 + 0.3; g.next().limb([0, 0, 2], [Math.sin(a) * 12, Math.cos(a) * 9, 7], 2.6, 1, L.fen[2]); } g.next().ball([0, 0, 5], 3.6, mat('#a858e0 #e0a0ff #fff0ff', { glow: true }), 4.4); }
  return g;
}
const slab = mat('#5a566c #807b92 #a8a2b6 #cdc8d6 #ece8f0'), iron = mat('#2f2838 #4b4056 #6e6078'), lampglow = mat('#ffb848 #ffe08c #fffbe0', { glow: true });
const box = (g: Sculpt, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, m: Mat, r = 2) => { for (let z = z0 + r; z <= z1 - r + 0.01; z += r) { g.limb([x0 + r, y1 - r, z], [x1 - r, y1 - r, z], r, r, m); g.limb([x0 + r, y0 + r, z], [x1 - r, y0 + r, z], r, r, m); g.limb([x0 + r, y0 + r, z], [x0 + r, y1 - r, z], r, r, m); g.limb([x1 - r, y0 + r, z], [x1 - r, y1 - r, z], r, r, m); } };
function pillar(v: number): Sculpt {
  const g = new Sculpt(52, 88, 26, 82), H = [68, 40, 56, 24][v]; box(g, -14, 14, -10, 10, 0, 6, slab, 3); g.next(); for (let z = 6; z < H; z += 1.5) g.ball([0, 0, z], 9.4 - (z % 14 < 2 ? 1 : 0), slab, 2.5);
  if (v === 0) { g.next(); box(g, -13, 13, -9, 9, H - 1, H + 6, slab, 3); } else for (let i = 0; i < 6; i++) g.next().ball([R(70 + v, i) * 14 - 7, R(71 + v, i) * 8 - 4, H + R(72 + v, i) * 5], 4, slab, 3.4);
  for (let i = 0; i < 6; i++) { const x = R(73 + v, i) * 16 - 8; g.dot([x, 9, H * (0.25 + R(74 + v, i) * 0.6)], '#6d6782', 1, 4); } for (let i = 0; i < 9; i++) g.next().ball([R(75 + v, i) * 24 - 12, 9, 2 + R(76 + v, i) * 5], 2.6, L.meadow[i % 2], 1.6); for (let i = 0; i < 8; i++) g.ball([6 + Math.sin(i) * 2, 7, 6 + i * 4], 2, L.meadow[0]); return g;
}
function waystone(): Sculpt {
  const m = mat('#2c4468 #45658e #6a8fb6 #9cc0dc #d0ecf8'), rune = mat('#80fff0 #ffffff', { glow: true }), g = new Sculpt(52, 88, 26, 82); box(g, -16, 16, -10, 10, 0, 5, slab, 2.5); g.next(); for (let z = 5; z < 70; z += 1.5) { const w = z < 54 ? 10 - z * 0.03 : 8.4 * Math.sqrt(Math.max(0.03, 1 - ((z - 54) / 17) ** 2)); g.limb([-w + 4, 0, z], [w - 4, 0, z], 4.4, 4.4, m); }
  const line = (pts: [number, number][]) => { for (let i = 0; i + 1 < pts.length; i++) { const [a, b] = [pts[i], pts[i + 1]], n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1])); for (let k = 0; k <= n; k++) g.dot([a[0] + (b[0] - a[0]) * k / n, 4.6, a[1] + (b[1] - a[1]) * k / n], '#b8fff4', 2, 2, true); } };
  line([[0, 60], [5, 52], [0, 44], [-5, 52], [0, 60]]); line([[0, 44], [0, 20]]); line([[-5, 36], [0, 30], [5, 36]]); line([[-4, 18], [4, 18]]); for (const s of [1, -1]) g.next().ball([s * 13, 7, 7], 2.6, rune); return g;
}
function lantern(): Sculpt { const g = new Sculpt(30, 66, 15, 62); g.ball([0, 0, 1.5], 5, iron, 3).limb([0, 0, 1], [0, 0, 40], 1.7, 1.5, iron); g.next().ball([0, 0, 41], 5, iron, 1.6); g.next().limb([0, 0, 44], [0, 0, 49], 4, 4, lampglow); for (const s of [4.4, -4.4]) g.next().limb([s, 1.6, 42], [s, 1.6, 51], 0.8, 0.8, iron); g.next().ball([0, 0, 52], 6, iron, 3, 52).ball([0, 0, 56], 1.4, iron); return g; }
function flame(k: number): Sculpt { const g = new Sculpt(40, 50, 20, 44), a = k / 4 * 6.283; for (let i = 0; i < 9; i++) { const r = i / 9 * 6.283; g.next().ball([Math.sin(r) * 13, Math.cos(r) * 9, 2], 3.6, rock, 2.8); } for (const s of [1, -1]) g.next().limb([-9 * s, 3, 3], [8 * s, -3, 6], 2.4, 2, bark);
  const tongue = (x: number, y: number, h: number, r: number, m: Mat, ph: number) => { for (let i = 0; i <= 8; i++) { const q = i / 8; g.ball([x + Math.sin(a + ph + q * 3) * q * 3.4, y, 5 + q * h], Math.max(0.6, r * Math.sin(0.5 + q * 2.5)), m); } }; g.next(); tongue(0, 0, 27 + Math.sin(a) * 3, 8, fire[0], 0); tongue(-6, 1, 15 + Math.sin(a + 2) * 4, 5, fire[0], 2); tongue(6, 1, 17 + Math.sin(a + 4) * 4, 5, fire[0], 4); g.next(); tongue(0, 6, 17 + Math.sin(a + 1) * 2.4, 5.6, fire[1], 1); g.next(); tongue(0, 9, 9 + Math.sin(a + 3) * 1.6, 3.4, fire[2], 2); return g; }

/** A fallen trunk resting on two stones, with room to slide beneath. */
function log(): Sculpt { const g = new Sculpt(72, 44, 36, 38); for (const x of [-22, 21]) { g.next().ball([x, 1, 3], 7.5, rock, 6, 0); g.next().ball([x + 4, 5, 2], 4, rock, 3.4, 0); } g.next().limb([-29, 0, 14], [29, 0, 15], 6.6, 6, bark); g.next().ball([-29.6, 1.6, 14], 5, mat('#a87850 #d8a878 #f0cc9c'), 5); g.next().ball([-30.4, 3.4, 14], 2.2, bark); g.next().limb([12, 0, 19], [18, -2, 27], 2.4, 1.2, bark); for (let i = 0; i < 12; i++) g.next().ball([R(80, i) * 50 - 25, R(81, i) * 4 - 1, 19 + R(82, i) * 1.6], 3 + R(83, i) * 1.6, L.meadow[i % 2], 1.8); return g; }
/** A pool that glows in a ring of stones. */
function spring(): Sculpt { const g = new Sculpt(64, 56, 32, 42), water = mat('#38b8d8 #7ce8f0 #d8fffc', { glow: true }); g.ball([0, 0, 2.4], 19, water, 1.2); for (let i = 0; i < 14; i++) { const a = i / 14 * 6.283; g.next().ball([Math.sin(a) * 21, Math.cos(a) * 21, 2.5], 4.6 + R(84, i) * 1.4, slab, 3.6 + R(85, i) * 1.6, 0); } g.next().limb([0, -4, 3], [0, -4, 17], 3.4, 2.2, slab).ball([0, -4, 19], 5, slab, 3); g.next().ball([0, -4, 22], 3, water, 3.6); for (const [x, y] of [[-20, 6], [18, 10], [22, -4]]) g.next().ball([x, y, 6.4], 3.2, L.meadow[1], 2); return g; }
/** The town forge: an anvil on a stump, a hammer resting on it, and a bowl of coals. */
function anvil(): Sculpt { const g = new Sculpt(64, 50, 32, 42), steel = mat('#343c58 #55658a #8194b6 #c8d6e8'); g.limb([2, 0, 0], [2, 0, 8], 8, 7, bark); g.next().limb([-4, 0, 11], [8, 0, 11], 4.4, 4.4, steel); g.next().limb([-8, 0, 16], [11, 0, 16], 3.8, 4, steel).limb([-8, 0, 16.4], [-17, 0, 17], 3.4, 0.8, steel); g.next().limb([4, 1, 21], [13, 3, 24], 1, 1, birch); g.next().limb([1, 3, 21], [5, -2, 22], 2.4, 2.4, iron); g.next().ball([-20, 3, 3], 7, rock, 5.5, 0); g.next(); for (const [x, y, r] of [[-22, 3, 2.6], [-18, 5, 2.8], [-20, 1, 2.6], [-17, 1, 2]]) g.ball([x, y, 8], r, fire[1]); g.next().ball([-20, 4, 9.6], 1.6, fire[2]); return g; }
/** The town chest, where things can be left. */
function chest(): Sculpt { const g = new Sculpt(48, 44, 24, 37), wood = mat('#4c2c28 #7c4c34 #a87048 #d09c68'), gold = mat('#9c6428 #dca03c #ffdc78 #fff6c4'); box(g, -14, 14, -8, 8, 0, 11, wood, 2.4); g.next(); for (let x = -12; x <= 12; x += 1.5) g.ball([x, 0, 12], 8, wood, 7, 12); for (const x of [-10, 10]) { g.next(); for (let i = 0; i <= 8; i++) { const a = i / 8 * 1.9; g.ball([x, Math.cos(a) * 8.6, 12 + Math.sin(a) * 7.6], 1.4, gold); } g.limb([x, 8, 1], [x, 8, 11], 1.4, 1.4, gold); } g.next().limb([-12, 8.4, 12], [12, 8.4, 12], 0.9, 0.9, gold); g.next().ball([0, 9.4, 11], 2.8, gold); g.dot([0, 12, 10.6], '#3c2420', 1, 2); return g; }
/** Draws every prop into one atlas. */
export function propAtlas() {
  const W = 1024, H = 448, t = texturePair(W, H), at: Record<string, Box> = {}; let x = 0, y = 0, row = 0;
  const add = (key: string, frames: Sculpt[], outline = true) => { const { w, h } = frames[0]; if (x + w * frames.length > W) { x = 0; y += row; row = 0; } if (y + h > H) throw new Error('prop atlas is full'); at[key] = [x, y, w, h, frames.length]; for (const f of frames) { t.put(f, x, y, outline); x += w; } row = Math.max(row, h); };
  for (const b of BIOMES) for (let v = 0; v < 3; v++) add(`tree-${b}-${v}`, [tree(b, v)]);
  for (let v = 0; v < 4; v++) add('pillar-' + v, [pillar(v)]); add('waystone', [waystone()]); add('log', [log()]); add('spring', [spring()]); add('anvil', [anvil()]); add('chest', [chest()]); add('lantern', [lantern()]); add('fire', [0, 1, 2, 3].map(flame));
  for (let v = 0; v < 4; v++) { add('rock-' + v, [stone(v, false)]); add('ice-' + v, [stone(v, true)]); }
  for (const b of BIOMES) for (let v = 0; v < 2; v++) add(`bush-${b}-${v}`, [clump(b, v)]); for (const b of BIOMES) for (let v = 0; v < 3; v++) add(`detail-${b}-${v}`, [detail(b, v)]);
  for (const b of BIOMES) for (let v = 0; v < 2; v++) { add(`flower-${b}-${v}`, [flowers(b, v)], false); add(`grass-${b}-${v}`, [blades(b, v)], false); }
  t.color.needsUpdate = t.normal.needsUpdate = true; return { map: t.color, normal: t.normal, box: at, w: W, h: H };
}
