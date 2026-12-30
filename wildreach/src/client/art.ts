// All artwork is original and drawn in code at 16 pixels per world unit.
import * as THREE from 'three';
import type { Biome } from '../sim/atlas.ts';
import { hash } from '../sim/noise.ts';
type C = CanvasRenderingContext2D;
export const canvas = (w: number, h: number): [HTMLCanvasElement, C] => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d', { willReadFrequently: true })!]; };
export function texture(c: HTMLCanvasElement) { const t = new THREE.CanvasTexture(c); t.magFilter = t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; t.colorSpace = THREE.SRGBColorSpace; return t; }
const px = (g: C, c: string, x: number, y: number, w = 1, h = 1) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), w, h); };
/** Dark one-pixel outline around whatever is drawn in the cell. */
function outline(g: C, x: number, y: number, w: number, h: number, col = [38, 26, 48]) {
  const d = g.getImageData(x, y, w, h), s = new Uint8ClampedArray(d.data), on = (i: number, j: number) => i >= 0 && j >= 0 && i < w && j < h && s[(j * w + i) * 4 + 3] > 0;
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (!on(i, j) && (on(i - 1, j) || on(i + 1, j) || on(i, j - 1) || on(i, j + 1))) { const k = (j * w + i) * 4; d.data.set([col[0], col[1], col[2], 255], k); }
  g.putImageData(d, x, y);
}
export const BIOMES: Biome[] = ['meadow', 'amber', 'frost', 'fen'];
const GROUND: Record<Biome, string[]> = {
  meadow: ['#76a45a', '#84b064', '#668f50', '#a3c67c'], amber: ['#c08a3e', '#d09a48', '#a87434', '#e3b45c'],
  frost: ['#bccddd', '#cbdae7', '#a9bdd0', '#dce8f2'], fen: ['#4d7a6a', '#588a75', '#406858', '#74a98a'] };
const CLIFF: Record<Biome, string[]> = {
  meadow: ['#8a6547', '#735139', '#a37b57'], amber: ['#94553d', '#7a4231', '#b36d4c'], frost: ['#7e8ba6', '#67738f', '#9aa8c0'], fen: ['#5b5468', '#484255', '#716983'] };

export const ROWS = { path: 4, bed: 5, bridge: 6, count: 7 };
/** 8 columns by 7 rows of 16 px: columns 0-3 tops, 4-7 cliff sides; rows are biomes, path, sea bed, bridge planks. */
export function terrainAtlas() {
  const [c, g] = canvas(128, 112);
  for (let row = 0; row < 6; row++) for (let v = 0; v < 4; v++) {
    const b = BIOMES[Math.min(row, 3)], pal = row === 4 ? ['#c9a873', '#d6b782', '#b8955f', '#e4cb9a'] : row === 5 ? ['#a8a27a', '#b5af86', '#969069', '#c4bf98'] : GROUND[b], x = v * 16, y = row * 16;
    px(g, pal[0], x, y, 16, 16);
    for (let k = 0; k < 26; k++) { const i = Math.floor(hash(row, k, v, 1) * 15), j = Math.floor(hash(row, k, v, 2) * 15), s = hash(row, k, v, 3);
      if (row < 4 && row !== 2 && s > 0.45) { px(g, pal[s > 0.8 ? 3 : 2], x + i, y + j, 1, 2); px(g, pal[1], x + i + 1, y + j + 1); } else px(g, pal[1 + Math.floor(s * 2.4)], x + i, y + j, s > 0.4 ? 2 : 1, 1); }
    const q = CLIFF[b], X = x + 64; px(g, q[0], X, y, 16, 16);
    for (let j = 0; j < 4; j++) { const off = (j % 2) * 4 + v * 2; for (let i = -1; i < 3; i++) { px(g, q[1], X + Math.max(0, (i * 8 + off) % 16), y + j * 4, 1, 4); px(g, q[2], X + ((i * 8 + off + 9) % 15), y + j * 4 + 1, 2, 1); } px(g, q[1], X, y + j * 4 + 3, 16, 1); }
    if (row < 4) for (let i = 0; i < 16; i++) { const d = 2 + Math.floor(hash(row, i, v, 5) * 3); px(g, pal[0], X + i, y, 1, d); px(g, pal[2], X + i, y + d, 1, 1); }
  }
  for (let v = 0; v < 8; v++) { const x = v * 16, y = 96; px(g, '#9a7049', x, y, 16, 16); for (let j = 0; j < 4; j++) { px(g, ['#a87c52', '#91683f', '#b0865a', '#9b7148'][(j + v) % 4], x, y + j * 4, 16, 3); px(g, '#5f422c', x, y + j * 4 + 3, 16, 1); px(g, '#5f422c', x + (j * 5 + v * 3) % 15, y + j * 4, 1, 3); } if (v > 3) { px(g, '#5f422c', x, y, 2, 16); px(g, '#6f4e34', x + 2, y, 1, 16); } }
  return texture(c);
}
export function waterTexture() { const [c, g] = canvas(64, 64); px(g, '#2f86a8', 0, 0, 64, 64); for (let k = 0; k < 60; k++) { const x = hash(1, k, 0) * 60, y = hash(1, k, 1) * 63, w = 2 + hash(1, k, 2) * 6; px(g, k % 5 ? '#3b98b8' : '#8ed6e0', x, y, Math.ceil(w), 1); } const t = texture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; }

/** Prop atlas: 512x256. Returns uv boxes in pixels: [x, y, w, h]. */
export type Box = [number, number, number, number];
export function propAtlas() {
  const [c, g] = canvas(512, 256), box: Record<string, Box> = {};
  const blob = (cx: number, cy: number, r: number, p: string[], s: number) => { for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { const d = Math.hypot(i, j * 1.12) + hash(s, cx + i, cy + j) * 1.6; if (d > r) continue; const l = (i * 0.55 + j) / r + hash(s, i, j, 2) * 0.35; px(g, l < -0.45 ? p[3] : l < 0.05 ? p[2] : l < 0.6 ? p[1] : p[0], cx + i, cy + j); } };
  const leaf: Record<Biome, string[][]> = { meadow: [['#2d6040', '#3d7f45', '#57a04b', '#8ccb5a'], ['#2f5a3c', '#467a3c', '#6d9e44', '#a9cf5e']], amber: [['#8a3322', '#b94f28', '#dd7a33', '#f6b04f'], ['#96502a', '#c2752e', '#e6a33d', '#fbd46b']], frost: [['#33566b', '#4a7a8c', '#94b8cc', '#d3e3ee'], ['#2f4f66', '#457083', '#8aafc6', '#c9dce9']], fen: [['#3b2f5e', '#58458a', '#8562b5', '#c79ae0'], ['#254f52', '#317370', '#4ba08d', '#8bd9ae']] };
  BIOMES.forEach((b, row) => [0, 1].forEach(v => {
    const x = row * 112 + v * 56, p = leaf[b][v], cx = x + 28; box[`tree-${b}-${v}`] = [x, 0, 56, 72];
    px(g, '#5a3d33', cx - 3, 44, 6, 26); px(g, '#7b5643', cx - 3, 44, 2, 26); px(g, '#5a3d33', cx - 5, 67, 10, 3);
    if (b === 'frost') for (let t = 0; t < 4; t++) for (let j = 0; j < 19; j++) { const w = Math.floor(3 + j * 0.62 + t * 2.7); for (let i = -w; i <= w; i++) { const n = hash(v, i, j + t * 20); if (Math.abs(i) > w - 1 && n > 0.5) continue; px(g, j < 5 + n * 3 ? p[3] : j < 9 ? p[2] : i < w * 0.2 ? p[1] : p[0], cx + i, 4 + t * 12 + j); } }
    else if (b === 'fen' && !v) { for (let j = 0; j < 18; j++) { const w = Math.floor(Math.sqrt(1 - ((17 - j) / 18) ** 2) * 24); for (let i = -w; i <= w; i++) px(g, j < 5 ? p[3] : i < -w * 0.3 ? p[2] : j > 14 ? p[0] : p[1], cx + i, 24 + j); } for (const [i, j, r] of [[-11, 30, 3], [3, 28, 4], [13, 35, 2]]) blob(cx + i, j, r, ['#e4c2f2', '#f2dcfb', '#f2dcfb', '#fff'], 4); px(g, '#b9a5d6', cx - 4, 42, 8, 28); px(g, '#d9caec', cx - 4, 42, 3, 28); }
    else for (const [i, j, r] of [[-12, 34, 11], [12, 35, 11], [0, 39, 12], [-8, 22, 12], [9, 21, 11], [0, 14, 11]]) blob(cx + i, j, r, p, v + row * 7);
    outline(g, x, 0, 56, 72, [36, 30, 48]);
  }));
  for (let v = 0; v < 4; v++) { const x = v * 32, y = 80, sn = v === 2; box['rock-' + v] = [x, y, 32, 24]; blob(x + 14, y + 14, 8 + v % 2, sn ? ['#5e6c88', '#7d8ca8', '#b8c8da', '#fff'] : ['#565166', '#77718a', '#9a95a8', '#c4c0c8'], v); blob(x + 21, y + 17, 5, ['#4c475c', '#6b6680', '#8f8a9e', '#b5b1bb'], v + 9); outline(g, x, y, 32, 24); }
  BIOMES.forEach((b, i) => { const x = 128 + i * 32, y = 80, p = leaf[b][0]; box['bush-' + b] = [x, y, 32, 24]; blob(x + 11, y + 15, 7, p, i); blob(x + 20, y + 16, 6, p, i + 5); for (let k = 0; k < 5; k++) px(g, ['#ff7a8a', '#ffe08a', '#9fe0ff', '#ffb0f0'][i], x + 6 + hash(i, k, 0) * 18, y + 10 + hash(i, k, 1) * 9, 2, 2); outline(g, x, y, 32, 24); });
  const petals = ['#ff8fa8', '#ffd766', '#b9a4ff', '#ffffff'];
  for (let v = 0; v < 4; v++) { const x = 256 + v * 16, y = 80; box['flower-' + v] = [x, y, 16, 16]; for (const [i, h] of [[3, 8], [8, 10], [12, 6]]) { px(g, '#3f7a3f', x + i, y + 16 - h, 1, h); px(g, petals[v], x + i - 1, y + 15 - h, 3, 2); px(g, petals[v], x + i, y + 14 - h, 1, 4); px(g, '#ffe9a0', x + i, y + 15 - h); } }
  BIOMES.forEach((b, i) => { const x = 320 + i * 16, y = 80, p = GROUND[b]; box['grass-' + b] = [x, y, 16, 16]; for (let k = 0; k < 9; k++) { const h = 4 + hash(i, k, 3) * 8; px(g, p[k % 3 === 0 ? 3 : k % 3], x + 1 + k * 1.6, y + 16 - h, 1, 16); } });
  { const x = 400, y = 76; box.lantern = [x, y, 16, 40]; px(g, '#4a3b4c', x + 7, y + 12, 2, 28); px(g, '#6b566a', x + 5, y + 37, 6, 3); px(g, '#4a3b4c', x + 4, y + 2, 8, 2); px(g, '#ffd978', x + 5, y + 4, 6, 7); px(g, '#fff6cf', x + 7, y + 5, 2, 4); px(g, '#4a3b4c', x + 4, y + 11, 8, 2); outline(g, x, y, 16, 40); }
  { const x = 420, y = 80; box.fire = [x, y, 24, 28]; px(g, '#6b4532', x + 3, y + 23, 18, 3); px(g, '#8a5c40', x + 6, y + 21, 12, 3); for (let j = 0; j < 18; j++) { const w = Math.round(Math.sin(j / 18 * 2.6 + .35) * 7); px(g, '#ff7a2e', x + 12 - w, y + 4 + j, w * 2, 1); if (j > 5) px(g, '#ffc14d', x + 12 - w * .6, y + 4 + j, Math.round(w * 1.2), 1); if (j > 10) px(g, '#fff3b8', x + 12 - w * .3, y + 4 + j, Math.round(w * .6), 1); } }
  for (let v = 0; v < 4; v++) { // standing stones, each broken at a different height
    const x = v * 32, y = 112, top = [4, 16, 10, 26][v]; box['pillar-' + v] = [x, y, 32, 56];
    for (let j = top; j < 54; j++) for (let i = 8; i < 24; i++) { const n = hash(v, i, j, 40), edge = j < top + 4 && hash(v, i, 9, 41) * 5 > j - top; if (edge) continue; px(g, i < 11 ? '#c9c4d2' : i > 19 ? '#6d6780' : n > .86 ? '#7f7993' : n < .1 ? '#b4aec2' : '#9d97ad', x + i, y + j); }
    for (const j of [22, 38]) if (j > top + 3) px(g, '#6d6780', x + 8, y + j, 16, 1); px(g, '#857f98', x + 5, y + 50, 22, 5); px(g, '#c9c4d2', x + 5, y + 50, 22, 1); for (let k = 0; k < 9; k++) px(g, k % 2 ? '#5f8f55' : '#78ab62', x + 7 + hash(v, k, 42) * 15, y + 44 + hash(v, k, 43) * 8, 2, 1); outline(g, x, y, 32, 56); }
  { const x = 136, y = 112; box.waystone = [x, y, 32, 56]; for (let j = 4; j < 54; j++) { const w = j < 12 ? 2 + (j - 4) * .7 : 8; for (let i = -w; i < w; i++) px(g, i < -w * .5 ? '#7fa0c4' : i > w * .55 ? '#38507a' : hash(6, Math.floor(i), j) > .88 ? '#6c8cb4' : '#56749e', x + 16 + i, y + j); }
    for (const [i, j, w, h] of [[-1, 14, 2, 12], [-5, 18, 10, 2], [-4, 28, 2, 8], [2, 28, 2, 8], [-4, 34, 8, 2], [-1, 40, 2, 5]]) px(g, '#c8fff4', x + 16 + i, y + j, w, h); px(g, '#4a5d7d', x + 5, y + 50, 22, 5); px(g, '#8aa5c8', x + 5, y + 50, 22, 1); outline(g, x, y, 32, 56); }
  return { map: texture(c), box, w: 512, h: 256 };
}

export const CELL = 32, POSES = 16;
export const PALETTES = [
  { hair: ['#8c3b2e', '#c25a38', '#ec8a4c'], coat: ['#1f5f78', '#2d8aa0', '#5cc0c4'], trim: '#ffd66e' }, { hair: ['#3c3560', '#5b4f92', '#8d7fcb'], coat: ['#8a2f4d', '#c04a62', '#ee7f83'], trim: '#ffe9b8' },
  { hair: ['#b98a3c', '#e3b850', '#ffe28a'], coat: ['#3f6b35', '#5f9a45', '#98cc62'], trim: '#fff2c9' }, { hair: ['#7d8ba0', '#b4c2d2', '#eef5fb'], coat: ['#54407f', '#7a5fb3', '#ab90dd'], trim: '#ffb469' }];
/** Rows: facing down, up, right. Columns: 0-1 idle, 2-5 walk, 6-8 swing, 9 block, 10-13 roll, 14 hurt, 15 down. */
export function heroSheet(pal: typeof PALETTES[0]) {
  const [c, g] = canvas(CELL * POSES, CELL * 3), H = pal.hair, K = pal.coat, skin = ['#d99a78', '#f6c6a0'], boot = '#5b3a38', steel = ['#8fa2b8', '#e9f4ff'];
  for (let dir = 0; dir < 3; dir++) for (let f = 0; f < POSES; f++) {
    const ox = f * CELL, oy = dir * CELL, P = (col: string, x: number, y: number, w = 1, h = 1) => px(g, col, ox + x, oy + y, w, h), side = dir === 2, up = dir === 1;
    if (f >= 10 && f <= 13) { // roll: a tucked ball whose hair and trim spin
      const a = (f - 10) * Math.PI / 2; for (let j = -7; j <= 7; j++) for (let i = -7; i <= 7; i++) { const d = Math.hypot(i, j); if (d > 7.2) continue; const t = Math.atan2(j, i) - a, q = Math.cos(t); P(q > 0.45 ? H[d > 5 ? 1 : 2] : q < -0.7 ? boot : d > 5 ? K[0] : K[1], 16 + i, 22 + j); } outline(g, ox, oy, CELL, CELL); continue; }
    if (f === 15) { P(K[1], 8, 25, 13, 4); P(K[0], 8, 28, 13, 2); P(skin[1], 21, 24, 5, 5); P(H[1], 22, 22, 6, 4); P(boot, 5, 26, 3, 3); outline(g, ox, oy, CELL, CELL); continue; }
    const walk = f >= 2 && f <= 5 ? f - 2 : -1, bob = f === 1 || walk === 1 || walk === 3 ? 1 : 0, sw = f >= 6 && f <= 8 ? f - 6 : -1, lean = side ? (sw === 1 ? 2 : sw === 0 ? -1 : f === 14 ? -2 : walk >= 0 ? 1 : 0) : 0, y = 4 + bob, x = 16 + lean;
    const st = walk === 0 ? 2 : walk === 2 ? -2 : 0;                                                       // legs
    if (side) { P(boot, 13 + st, 27, 4, 3); P(K[0], 13 + st, 24, 3, 3); P(boot, 16 - st, 27, 4, 3); P('#3d3550', 16 - st, 24, 3, 3); if (sw >= 1) P(boot, 20, 27, 4, 3); }
    else { P('#3d3550', 12, 24, 3, 3 - Math.max(0, st)); P('#3d3550', 17, 24, 3, 3 - Math.max(0, -st)); P(boot, 12, 27 - Math.max(0, st), 3, 3); P(boot, 17, 27 - Math.max(0, -st), 3, 3); }
    const sword = (hx: number, hy: number, dx: number, dy: number) => { for (let k = 0; k < 11; k++) { P(steel[k % 3 ? 1 : 0], hx + dx * k, hy + dy * k, 2, 2); } P(pal.trim, hx - 1, hy, 3, 2); };
    const back = up || sw === 0; if (back) { if (sw === 0) sword(side ? x - 5 : 23, y + 13, side ? -.7 : .6, -.8); else if (sw < 0 && f !== 9) sword(10, y + 20, .8, -.8); }
    P(K[1], x - 5, y + 12, 10, 9); P(K[0], x - 5, y + 19, 10, 3); P(K[0], side ? x - 5 : x + 3, y + 12, 2, 9); P(K[2], side ? x + 1 : x - 4, y + 13, 2, 5); P(pal.trim, x - 5, y + 17, 10, 1);        // coat
    if (up) { P(K[2], x - 5, y + 11, 10, 2); P(K[0], x - 1, y + 13, 2, 8); } else { P(pal.trim, x - 3, y + 11, 7, 2); if (side) P(pal.trim, x - 7 - (walk >= 0 ? 2 : 0), y + 12 + (walk & 1), 4, 2); }   // scarf
    const arm = (ax: number, ay: number) => { P(K[1], ax, ay, 3, 4); P(skin[1], ax, ay + 4, 3, 2); };
    if (sw < 0 && f !== 9) { if (side) arm(x - 1 - st, y + 14); else { arm(x - 8, y + 13 - (st > 0 ? 1 : 0)); arm(x + 5, y + 13 - (st < 0 ? 1 : 0)); } }
    P(skin[1], x - 5, y + 3, 10, 8); P(skin[0], x - 5, y + 10, 10, 1);                                       // head and hair
    P(H[1], x - 6, y - 1, 12, 5); P(H[2], x - 4, y - 1, 6, 2); P(H[1], x - 3, y - 3, 7, 2); P(H[2], x - 1, y - 3, 3, 1); P(H[0], x - 7, y + 2, 2, 6);
    if (up) { P(H[1], x - 6, y + 2, 12, 8); P(H[0], x - 5, y + 8, 10, 3); P(H[2], x - 3, y + 2, 5, 2); }
    else if (side) { P(H[1], x - 6, y + 3, 5, 7); P(H[0], x - 6, y + 8, 4, 3); P('#33243f', x + 2, y + 5, 2, 3); P('#fff', x + 2, y + 5); P(H[1], x + 2, y + 2, 4, 2); }
    else { P(H[0], x + 5, y + 2, 2, 6); P('#33243f', x - 3, y + 5, 2, 3); P('#33243f', x + 2, y + 5, 2, 3); P('#fff', x - 3, y + 5); P('#fff', x + 2, y + 5); P(H[1], x - 5, y + 3, 3, 2); P(H[2], x, y + 3, 4, 1); P('#e98f86', x - 4, y + 8, 2, 1); P('#e98f86', x + 3, y + 8, 2, 1); }
    if (f === 14 && !up) { P('#33243f', x - 1, y + 9, 3, 1); }
    if (sw === 1) { if (side) { sword(x + 5, y + 15, .95, .1); arm(x + 3, y + 13); } else if (up) { sword(16, y + 3, .3, -.6); } else { sword(14, y + 17, .1, .9); arm(x - 3, y + 14); } }
    if (sw === 2) { if (side) { sword(x + 2, y + 18, .5, .6); arm(x + 1, y + 14); } else { sword(9, y + 16, -.7, .5); arm(x - 7, y + 14); } }
    if (f === 9) { const sx = side ? x + 3 : up ? 0 : x - 5; if (!up) { P('#4a5d78', sx, y + 10, side ? 5 : 10, 12); P('#7d97b5', sx + 1, y + 11, side ? 3 : 8, 9); P(pal.trim, sx + (side ? 2 : 4), y + 12, 2, 8); if (!side) P(pal.trim, sx + 2, y + 15, 6, 2); } else { P('#4a5d78', 5, y + 11, 3, 9); P('#4a5d78', 24, y + 11, 3, 9); } }
    outline(g, ox, oy, CELL, CELL);
  }
  return texture(c);
}
/** Sproutcap, an original walking mushroom. 0-1 idle, 2-3 hop, 4 wind-up, 5 lunge, 6 stunned. */
export function sproutSheet() {
  const [c, g] = canvas(CELL * 8, CELL);
  for (let f = 0; f < 7; f++) { const ox = f * CELL, P = (col: string, x: number, y: number, w = 1, h = 1) => px(g, col, ox + x, y, w, h), sq = f === 4 ? 4 : f === 1 ? 1 : 0, up = f === 3 ? 3 : f === 2 ? 1 : f === 5 ? 2 : 0, lean = f === 5 ? 4 : f === 4 ? -2 : 0, wide = f === 4 ? 2 : f === 5 ? -1 : 0, y = 6 + sq - up;
    P('#7a5148', 11 + lean / 2, 27 - up, 4, 3); P('#7a5148', 17 + lean / 2, 27 - up, 4, 3); P('#ecd9b8', 10, y + 12, 12, 10 - sq); P('#cdb48f', 18, y + 12, 4, 10 - sq);
    for (let j = 0; j < 13; j++) { const w = Math.round(Math.sqrt(1 - ((12 - j) / 13) ** 2) * (11 + wide)), cx = 16 + lean * (1 - j / 13); P('#c8425a', cx - w, y + j, w * 2, 1); P('#ec6f72', cx - w + 1, y + j, Math.max(1, Math.round(w * .8)), 1); if (j > 10) P('#93304f', cx - w, y + j, w * 2, 1); }
    for (const [i, j, r] of [[-5, 5, 3], [3, 3, 3], [6, 8, 2], [-9, 9, 2]]) P('#fff0d8', 16 + lean * .5 + i, y + j, r, r);
    if (f === 6) { P('#4a3040', 13, y + 15, 3, 1); P('#4a3040', 18, y + 15, 3, 1); } else { const m = f === 4 || f === 5; P('#4a3040', 14 + lean / 2, y + 14, 2, m ? 2 : 3); P('#4a3040', 19 + lean / 2, y + 14, 2, m ? 2 : 3); if (m) { P('#4a3040', 13 + lean / 2, y + 13, 2, 1); P('#4a3040', 20 + lean / 2, y + 13, 2, 1); } }
    outline(g, ox, 0, CELL, CELL); }
  return texture(c);
}
export function houseTextures(v: number) {
  const roof = [['#a8433f', '#c95d4c', '#8a3338'], ['#3f6f8a', '#5790a6', '#325a74'], ['#7c5a94', '#9874b0', '#62467a']][v];
  const [c, g] = canvas(64, 40); px(g, '#eadcc0', 0, 0, 64, 40); for (let k = 0; k < 70; k++) px(g, '#dccba9', hash(v, k, 1) * 63, hash(v, k, 2) * 40, 2, 1);
  px(g, '#8d8798', 0, 34, 64, 6); for (let i = 0; i < 64; i += 8) px(g, '#6f697c', i + (i % 16 ? 2 : 0), 34, 1, 6); for (const x of [0, 20, 41, 61]) px(g, '#75503d', x, 0, 3, 34); px(g, '#75503d', 0, 0, 64, 3); px(g, '#75503d', 0, 16, 64, 2);
  const e = canvas(64, 40); px(e[1], '#000', 0, 0, 64, 40); for (const x of [7, 48]) { px(g, '#5a3d33', x, 19, 10, 12); px(g, '#ffd98a', x + 1, 20, 8, 10); px(g, '#5a3d33', x + 4, 20, 2, 10); px(e[1], '#ffb54d', x + 1, 20, 3, 10); px(e[1], '#ffb54d', x + 6, 20, 3, 10); }
  px(g, '#5a3d33', 26, 19, 12, 21); px(g, '#8a5c40', 27, 20, 10, 20); px(g, '#ffd66e', 35, 30, 1, 2);
  const [r, q] = canvas(64, 48); for (let j = 0; j < 12; j++) for (let i = -1; i < 11; i++) { const X = i * 6 + (j % 2) * 3; px(q, roof[Math.floor(hash(v, i, j) * 2)], X, j * 4, 6, 4); px(q, roof[2], X, j * 4 + 3, 6, 1); px(q, roof[2], X, j * 4, 1, 4); }
  return { wall: texture(c), glow: texture(e[0]), roof: texture(r) };
}

const patch = (cols: string[], seam: string, seed: number) => { const [c, g] = canvas(32, 32); px(g, cols[0], 0, 0, 32, 32); for (let k = 0; k < 90; k++) px(g, cols[1 + k % 2], hash(seed, k, 1) * 31, hash(seed, k, 2) * 31, 2, 1); for (let j = 0; j < 4; j++) { px(g, seam, 0, j * 8 + 7, 32, 1); for (let i = 0; i < 2; i++) px(g, seam, (i * 16 + (j % 2) * 8) % 32, j * 8, 1, 8); } const t = texture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };
export const stoneTexture = () => patch(['#a39db3', '#b9b3c6', '#8c869f'], '#6d6780', 3);
export function clothTexture(v: number) { const [a, b] = [['#c9574f', '#f0dcb4'], ['#3f86a0', '#f0dcb4']][v % 2], [c, g] = canvas(32, 32); for (let i = 0; i < 4; i++) { px(g, i % 2 ? a : b, i * 8, 0, 8, 32); px(g, 'rgba(40,20,40,.18)', i * 8 + 7, 0, 1, 32); } px(g, 'rgba(40,20,40,.35)', 0, 29, 32, 3); return texture(c); }
