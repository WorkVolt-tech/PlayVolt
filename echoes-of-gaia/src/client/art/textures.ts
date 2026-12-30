// Ground, water and building surfaces. All artwork is original and drawn in code, 24 pixels to a tile.
import * as THREE from 'three';
import type { Biome } from '../../sim/atlas.ts';
import { hash } from '../../sim/noise.ts';
import { BIOMES } from './props.ts';
export { BIOMES };
type C = CanvasRenderingContext2D;
export const canvas = (w: number, h: number): [HTMLCanvasElement, C] => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d', { willReadFrequently: true })!]; };
export function texture(c: HTMLCanvasElement) { const t = new THREE.CanvasTexture(c); t.magFilter = t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; t.colorSpace = THREE.SRGBColorSpace; return t; }
const px = (g: C, c: string, x: number, y: number, w = 1, h = 1) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), w, h); };
const GROUND: Record<Biome, string[]> = {   // base, light, dark, accent, deep
  meadow: ['#73a356', '#82b061', '#649350', '#a4c974', '#4f7c48'], amber: ['#bd8640', '#cd994c', '#a77138', '#e8b862', '#8a5832'],
  frost: ['#c2d2e2', '#d3e0ec', '#aec1d6', '#eef5fb', '#8fa6c2'], fen: ['#4a7668', '#568674', '#3e6659', '#7cb294', '#30524e'] };
const PATH = ['#c6a470', '#d4b480', '#b4905c', '#e6cfa0', '#94744c'], BED = ['#a49e78', '#b3ad86', '#8f8a68', '#cac59c', '#7a7658'];
const CLIFF: Record<Biome, string[]> = {     // face, light, dark, gap
  meadow: ['#8c6849', '#ab8259', '#6f4f3a', '#4c3630'], amber: ['#96553d', '#bb734e', '#773f32', '#522b2c'], frost: ['#808dab', '#a5b3cc', '#667292', '#475272'], fen: ['#5e5670', '#7c7390', '#484159', '#312c42'] };
const T = 24;
export const ROWS = { path: 4, bed: 5, bridge: 6, works: 7, floor: 8, count: 9 };
/** 8 columns by 7 rows of 24 px: columns 0-3 tops, 4-7 cliff sides; rows are biomes, path, sea bed, bridge planks. */
/** Molten metal: dark crust with bright cracks. Tiles in both directions. */
export function slagTexture() { const N = 48, [c, g] = canvas(N, N), pts = Array.from({ length: 11 }, (_, i) => [hash(95, i, 1) * N, hash(95, i, 2) * N]); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const d = pts.map(([a, b]) => { const i = Math.abs(a - x), j = Math.abs(b - y); return Math.hypot(Math.min(i, N - i), Math.min(j, N - j)); }).sort((a, b) => a - b), e = d[1] - d[0]; px(g, e < 1.1 ? '#fff0a0' : e < 2.4 ? '#ffb040' : e < 4.2 ? '#f06a20' : e < 7 ? '#b83418' : '#7c2018', x, y, 1, 1); } const t = texture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; }
export function terrainAtlas() {
  const [c, g] = canvas(T * 8, T * ROWS.count);
  for (let row = 0; row < 6; row++) for (let v = 0; v < 4; v++) {
    const b = BIOMES[Math.min(row, 3)], q = row === 4 ? PATH : row === 5 ? BED : GROUND[b], x = v * T, y = row * T, r = (k: number, n: number) => hash(row + 11, k, v, n), put = (col: string, i: number, j: number, w = 1, h = 1) => { if (i >= 0 && j >= 0 && i + w <= T && j + h <= T) px(g, col, x + i, y + j, w, h); };
    px(g, q[0], x, y, T, T);
    for (let k = 0; k < 5; k++) { const i = Math.floor(r(k, 1) * 20), j = Math.floor(r(k, 2) * 21), w = 3 + Math.floor(r(k, 3) * 5), col = q[1 + (k & 1)]; put(col, i + 1, j, w - 2); put(col, i, j + 1, w); put(col, i + 1, j + 2, w - 2); }   // soft mottling
    if (row === 0 || row === 3) for (let k = 0; k < 9; k++) { const i = 1 + Math.floor(r(k, 4) * 20), j = 2 + Math.floor(r(k, 5) * 19); put(q[4], i + 1, j + 1); put(q[2], i, j, 1, 2); put(q[3], i + 2, j - 1, 1, 2); }            // tufts
    if (row === 3) for (let k = 0; k < 2; k++) { const i = Math.floor(r(k, 6) * 14), j = 2 + Math.floor(r(k, 7) * 16); if (v & 1) { put('#4f8c94', i + 1, j, 6); put('#3f7884', i, j + 1, 8); put('#8cd0c8', i + 2, j + 1, 2); put('#4f8c94', i + 1, j + 2, 6); } }
    if (row === 1) for (let k = 0; k < 8; k++) { const i = 1 + Math.floor(r(k, 4) * 20), j = 1 + Math.floor(r(k, 5) * 20), col = ['#d8602c', '#f0b040', '#a83c2c', '#e88834'][k & 3]; if (k < 5) { put(col, i, j, 2); put(col, i + 1, j + 1); } else { put(q[2], i, j, 1, 2); put(q[3], i + 1, j - 1, 1, 2); } }
    if (row === 2) { for (let k = 0; k < 3; k++) { const i = Math.floor(r(k, 4) * 12), j = 2 + Math.floor(r(k, 5) * 19); put(q[3], i, j, 8); put(q[2], i + 2, j + 1, 8); } for (let k = 0; k < 4; k++) put('#ffffff', Math.floor(r(k, 6) * 23), Math.floor(r(k, 7) * 23)); }
    if (row === 4) for (let k = 0; k < 7; k++) { const i = 1 + Math.floor(r(k, 4) * 19), j = 1 + Math.floor(r(k, 5) * 20), w = 2 + (k & 1); put(q[4], i, j + 1, w + 1, 1); put(k % 3 ? q[3] : '#bcb0a4', i, j, w, 1); if (k > 4) put(q[2], i - 1, j + 3, 5); }
    if (row === 5) for (let k = 0; k < 5; k++) { put(q[3], Math.floor(r(k, 4) * 20), Math.floor(r(k, 5) * 22), 3); put(q[4], Math.floor(r(k, 6) * 20), Math.floor(r(k, 7) * 22), 2); }
    const f = CLIFF[b], X = x + T * 4; px(g, f[3], X, y, T, T);                                                // cliff: uneven courses of stone
    for (let j = 0; j < 4; j++) { let i = -Math.floor(hash(v, j, row, 50) * 6); while (i < T) { const w = 5 + Math.floor(hash(v, j, i + 30, 51 + row) * 6), a = Math.max(0, i), e = Math.min(T, i + w); if (e > a) { px(g, f[0], X + a, y + j * 6, e - a, 5); px(g, f[1], X + a, y + j * 6, e - a, 1); px(g, f[2], X + a, y + j * 6 + 4, e - a, 1); if (i >= 0) px(g, f[1], X + a, y + j * 6, 1, 3); if (hash(v, j, i, 52) > 0.6) px(g, f[2], X + Math.min(T - 2, a + 2), y + j * 6 + 2, 2, 1); } i += w + 1; } }
    if (row < 4) for (let i = 0; i < T; i++) { const d = 3 + Math.floor(hash(row, i >> 1, v, 5) * 4); px(g, q[0], X + i, y, 1, d); px(g, q[3], X + i, y, 1, 1); px(g, q[2], X + i, y + d - 1, 1, 1); px(g, q[4], X + i, y + d, 1, 1); }
  }
  // The Ringworks. Row 7: flagstones, then the brick of its walls. Row 8: grates, basins, dais and the rock overhead, two of each.
  for (let v = 0; v < 8; v++) {
    const x = v * T, y = T * ROWS.works, z = T * ROWS.floor, r = (k: number, n: number) => hash(91, k, v, n);
    if (v < 4) { px(g, '#2c2636', x, y, T, T); const cuts = [[0, 0, 24, 12], [0, 12, 11, 12], [11, 12, 13, 12]], alt = [[0, 0, 12, 24], [12, 0, 12, 13], [12, 13, 12, 11]]; for (const [i, j, w, h] of v & 1 ? alt : cuts) { const c = ['#5c5264', '#645a6a', '#554c60'][Math.floor(r(i + j, 1) * 3)]; px(g, c, x + i, y + j, w - 1, h - 1); px(g, '#7a6e7c', x + i, y + j, w - 1, 1); px(g, '#6e6272', x + i, y + j, 1, h - 1); for (let k = 0; k < 4; k++) px(g, k & 1 ? '#4a4256' : '#6c6072', x + i + 1 + Math.floor(r(k, i + j + 2) * (w - 5)), y + j + 2 + Math.floor(r(k, i + j + 3) * (h - 4)), 3, 1); } if (v === 2) { px(g, '#2c2636', x + 6, y + 3, 1, 5); px(g, '#2c2636', x + 7, y + 7, 4, 1); } }
    else { px(g, '#1e1828', x, y, T, T); for (let j = 0; j < 4; j++) for (let i = -1; i < 3; i++) { const a = Math.max(0, i * 12 + (j & 1) * 6), e = Math.min(T, i * 12 + (j & 1) * 6 + 11); if (e <= a) continue; const c = ['#6a5058', '#745a5e', '#5e4852'][Math.floor(hash(92, i + v * 3, j) * 3)]; px(g, c, x + a, y + j * 6, e - a, 5); px(g, '#94767a', x + a, y + j * 6, e - a, 1); px(g, '#453542', x + a, y + j * 6 + 4, e - a, 1); } if (v === 6) px(g, '#1a1424', x + 8, y + 7, 7, 4); }
    if (v < 2) { px(g, '#0e0a14', x, z, T, T); for (let i = 1; i < T; i += 5) { px(g, '#5e5468', x + i, z, 2, T); px(g, '#8a7e90', x + i, z, 1, T); } for (const j of [3, 14]) { px(g, '#4a4054', x, z + j, T, 3); px(g, '#7a6e80', x, z + j, T, 1); } }
    else if (v < 4) { px(g, '#263448', x, z, T, T); for (let k = 0; k < 12; k++) px(g, k % 3 ? '#1e2a3c' : '#344a60', x + Math.floor(r(k, 7) * 20), z + Math.floor(r(k, 8) * 22), 4, 1); px(g, '#1a2434', x, z + 11, T, 1); px(g, '#1a2434', x + 11, z, 1, T); }
    else if (v < 6) { px(g, '#3c3040', x, z, T, T); px(g, '#8c7068', x, z, T - 1, T - 1); px(g, '#a88a7c', x, z, T - 1, 1); px(g, '#a88a7c', x, z, 1, T - 1); px(g, '#7c6060', x + 3, z + 3, T - 7, T - 7); px(g, '#8c7068', x + 4, z + 4, T - 9, T - 9); if (v === 5) { px(g, '#c89a48', x + 9, z + 9, 5, 1); px(g, '#c89a48', x + 9, z + 13, 5, 1); px(g, '#c89a48', x + 9, z + 9, 1, 5); px(g, '#c89a48', x + 13, z + 9, 1, 5); } }
    else { px(g, '#17121f', x, z, T, T); for (let k = 0; k < 9; k++) { const i = Math.floor(r(k, 9) * 19), j = Math.floor(r(k, 10) * 21); px(g, k & 1 ? '#1f1829' : '#120d18', x + i, z + j, 5, 2); } }
  }
  for (let v = 0; v < 8; v++) { const x = v * T, y = T * 6; for (let j = 0; j < 4; j++) { const col = ['#a87c52', '#95693f', '#b38a5c', '#9e744a'][(j + v) % 4]; px(g, col, x, y + j * 6, T, 5); px(g, '#c89c6c', x, y + j * 6, T, 1); px(g, '#7a5436', x + (j * 7 + v * 5) % 18, y + j * 6 + 2, 5, 1); px(g, '#523824', x, y + j * 6 + 5, T, 1); px(g, '#523824', x + (j * 7 + v * 5) % 23, y + j * 6, 1, 5); px(g, '#e0c090', x + ((j * 7 + v * 5) % 23 + 2) % 24, y + j * 6 + 2); } }
  return texture(c);
}
/** Ragged edges laid over a tile where a neighbour's ground creeps in. Rows are biomes; columns 0-3 edges, 4 a corner. */
export const FRINGE = { size: 10 / T, cols: 5 };
export function fringeTexture() {
  const [c, g] = canvas(T * 5, 40);
  BIOMES.forEach((b, row) => { const q = GROUND[b]; for (let v = 0; v < 4; v++) for (let i = 0; i < T; i++) { const d = Math.max(2, Math.round(4.5 + Math.sin((i / T) * 6.283 * (1 + v % 2) + v) * 1.4 + (hash(row, i >> 1, v, 70) - 0.5) * 5)); px(g, q[0], v * T + i, row * 10, 1, d); if (hash(row, i, v, 71) > 0.6) px(g, q[3], v * T + i, row * 10 + d - 2, 1, 1); px(g, q[4], v * T + i, row * 10 + d, 1, 1); }
    for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) { const d = Math.hypot(i, j) + hash(row, i, j, 72) * 1.6; if (d < 5.6) px(g, d > 4.4 ? q[4] : q[0], T * 4 + i, row * 10 + j); } });
  return texture(c);
}
export function waterTexture() {
  const [c, g] = canvas(96, 96); px(g, '#2a7c9e', 0, 0, 96, 96);
  for (let k = 0; k < 46; k++) { const x = Math.floor(hash(1, k, 0) * 84), y = Math.floor(hash(1, k, 1) * 93), w = 4 + Math.floor(hash(1, k, 2) * 8), col = k % 6 ? '#358cac' : '#64b4c8'; px(g, col, x + 1, y, w - 2); px(g, col, x, y + 1, 2); px(g, col, x + w - 2, y + 1, 2); }
  const t = texture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
export function houseTextures(v: number) {
  const roof = [['#a43e3e', '#c0564a', '#d87860', '#6c2834'], ['#3b6884', '#5088a2', '#74aec0', '#264660'], ['#74548e', '#9070aa', '#b496c8', '#4c3664']][v], W = 100, H = 60;
  const [c, g] = canvas(W, H), e = canvas(W, H), wood = ['#6b4636', '#8a6048', '#4a2f2a']; px(e[1], '#000', 0, 0, W, H); px(g, '#e8d8ba', 0, 0, W, H);
  for (let k = 0; k < 130; k++) px(g, k % 3 ? '#dac8a6' : '#f4e8d0', hash(v, k, 1) * 97, hash(v, k, 2) * 50, 3, 1);
  for (let j = 0; j < 2; j++) for (let i = -1; i < 14; i++) { const x = i * 8 + j * 4; px(g, ['#8c8698', '#9d97a8', '#7d778c'][(i + j * 2 + 3) % 3], x, 50 + j * 5, 7, 4); px(g, '#b8b2c2', x, 50 + j * 5, 7, 1); px(g, '#565066', x + 7, 50 + j * 5, 1, 5); px(g, '#565066', x, 54 + j * 5, 8, 1); }
  const beam = (x: number, y: number, w: number, h: number) => { px(g, wood[0], x, y, w, h); px(g, wood[1], x, y, w > h ? w : 1, w > h ? 1 : h); px(g, wood[2], w > h ? x : x + w - 1, w > h ? y + h - 1 : y, w > h ? w : 1, w > h ? 1 : h); };
  for (let i = 0; i < 18; i++) { px(g, wood[0], 5 + i, 6 + i * 0.7, 3, 2); px(g, wood[0], 92 - i, 6 + i * 0.7, 3, 2); } beam(0, 0, W, 5); beam(0, 19, W, 3); for (const x of [0, 30, 66, 96]) beam(x, 0, 4, 50);
  for (const x of [9, 74]) { px(g, wood[2], x, 25, 17, 18); px(g, '#ffd888', x + 2, 27, 13, 14); px(g, '#fff0c0', x + 2, 27, 5, 5); px(g, wood[2], x + 8, 27, 1, 14); px(g, wood[2], x + 2, 33, 13, 1); for (const [i, j] of [[2, 27], [9, 27], [2, 34], [9, 34]]) px(e[1], '#ffac48', x + i, j, 6, i ? 6 : 7); for (const s of [x - 4, x + 17]) { px(g, roof[1], s, 25, 4, 18); px(g, roof[2], s, 25, 1, 18); for (let j = 0; j < 4; j++) px(g, roof[3], s, 28 + j * 4, 4, 1); }
    px(g, wood[1], x - 1, 43, 19, 4); px(g, wood[2], x - 1, 46, 19, 1); for (let k = 0; k < 7; k++) { px(g, k % 2 ? '#4c8a44' : '#72b052', x + k * 2.5, 41, 3, 3); px(g, ['#ff7c94', '#ffe07c', '#ffffff'][(k + v) % 3], x + k * 2.6, 40 + k % 2, 2, 2); } }
  px(g, wood[2], 39, 24, 22, 36); for (let i = 0; i < 4; i++) { px(g, ['#94633f', '#a8744a', '#8a5a3a', '#a06c44'][i], 41 + i * 4.5, 26, 5, 34); px(g, wood[2], 41 + i * 4.5, 26, 1, 34); } px(g, '#3c3440', 41, 31, 18, 2); px(g, '#3c3440', 41, 50, 18, 2); px(g, '#ffd66e', 55, 42, 2, 3); px(g, '#ffd888', 47, 28, 6, 2); px(e[1], '#ffac48', 47, 28, 6, 2);
  const [r, q] = canvas(96, 72); px(q, roof[3], 0, 0, 96, 72); for (let j = 0; j < 12; j++) for (let i = -1; i < 13; i++) { const x = i * 8 + (j % 2) * 4, n = hash(v, i, j), col = roof[n > 0.75 ? 1 : 0]; px(q, col, x, j * 6, 7, 5); px(q, n > 0.4 ? roof[2] : roof[1], x, j * 6, 7, 1); px(q, roof[1], x, j * 6 + 1, 2, 2); px(q, roof[3], x, j * 6 + 4, 1, 1); px(q, roof[3], x + 6, j * 6 + 4, 1, 1); }
  return { wall: texture(c), glow: texture(e[0]), roof: texture(r) };
}

const patch = (cols: string[], seam: string, seed: number) => { const [c, g] = canvas(32, 32); px(g, cols[0], 0, 0, 32, 32); for (let k = 0; k < 90; k++) px(g, cols[1 + k % 2], hash(seed, k, 1) * 31, hash(seed, k, 2) * 31, 2, 1); for (let j = 0; j < 4; j++) { px(g, seam, 0, j * 8 + 7, 32, 1); for (let i = 0; i < 2; i++) px(g, seam, (i * 16 + (j % 2) * 8) % 32, j * 8, 1, 8); } const t = texture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };
export const stoneTexture = () => patch(['#a39db3', '#b9b3c6', '#8c869f'], '#6d6780', 3);
export function clothTexture(v: number) { const [a, b] = [['#c9574f', '#f0dcb4'], ['#3f86a0', '#f0dcb4']][v % 2], [c, g] = canvas(32, 32); for (let i = 0; i < 4; i++) { px(g, i % 2 ? a : b, i * 8, 0, 8, 32); px(g, 'rgba(40,20,40,.18)', i * 8 + 7, 0, 1, 32); } px(g, 'rgba(40,20,40,.35)', 0, 29, 32, 3); return texture(c); }
