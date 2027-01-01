// Pictures of people for menus: the same drawings the game uses, one frame at a time.
import { Sculpt, mat as plain } from './sculpt.ts'; import { CELL } from './figure/cell.ts'; import { paint, type Order } from './figure/worker.ts';
const url = new Map<string, string>();
/** A window on a drawing of someone: units from its left edge and its top. */
export interface Crop { x: number; y: number; w: number; h: number }
/** All of a standing figure with whatever they hold, the same closer by, and only head and shoulders. */
export const WHOLE: Crop = { x: 17, y: 5, w: 54, h: 68 }, NEAR: Crop = { x: 24, y: 21, w: 40, h: 52 }, BUST: Crop = { x: 31, y: 23, w: 26, h: 30 };
/** Puts a finished drawing on a canvas of its own, cut to a window. */
export function framed(color: Uint8ClampedArray, px: number, { x, y, w, h }: Crop): HTMLCanvasElement { const N = CELL * px, c = document.createElement('canvas'); c.width = w * px; c.height = h * px; const im = new ImageData(N, N); im.data.set(color); c.getContext('2d')!.putImageData(im, -x * px, -y * px); return c; }
const still = (o: Partial<Order> & Pick<Order, 'of' | 'px'>) => paint({ id: '', key: 0, a: 'idle', t: 0, yaw: 0.35, arm: 0, ...o }).color;
/** Someone's face, as a picture for a button. look: from lookOf in progress.ts. */
export function portrait(look: string): string { const key = 'h' + look; let u = url.get(key); if (!u) { if (url.size > 120) url.clear(); url.set(key, u = framed(still({ of: look, px: 3 }), 3, BUST).toDataURL()); } return u; }
import { BEAST, sculptBeast, type Coat } from './creatures.ts'; import type { Biome } from '../../sim/atlas.ts'; import { MOUNT, sculptMount } from './mounts.ts';
/** A companion for menus. coat: its colours, an index in COATS. */
export function beastFace(kind: Biome, coat: number): string { const key = 'b' + kind + coat; let u = url.get(key); if (u) return u; const N = BEAST.cell * 3, c = document.createElement('canvas'); c.width = c.height = N; c.getContext('2d')!.putImageData(new ImageData(sculptBeast(kind, 'idle', 0, Math.PI / 5, coat + 3 as Coat, 1, 3).render().color, N, N), 0, 0); url.set(key, u = c.toDataURL()); return u; }
/** An animal to ride, for menus, saddled. */
export function steedFace(m: number, coat: number): string { const key = 'r' + m + coat; let u = url.get(key); if (u) return u; const N = MOUNT.cell * 3, c = document.createElement('canvas'); c.width = c.height = 186; c.getContext('2d')!.putImageData(new ImageData(sculptMount(m, 'idle', 0, Math.PI / 3.4, coat, true, 3).render().color, N, N), -51, -54); url.set(key, u = c.toDataURL()); return u; }
/** Someone's face and shoulders, for talking. */
export function folkFace(i: number): string { const key = 'v' + i; let u = url.get(key); if (!u) { const px = 5, c = still({ of: i, px }), N = CELL * px; let top = 0; for (let k = 3; k < c.length; k += 4) if (c[k]) { top = Math.floor(k / 4 / N / px); break; } url.set(key, u = framed(c, px, { x: 28, y: Math.max(top - 1, 8), w: 32, h: 32 }).toDataURL()); } return u; }
/** Who speaks without standing there: Gaia herself, someone from long ago, or the echo itself. */
export function voiceFace(who: 'gaia' | 'past' | 'tell'): string {
  const key = 'w' + who; let u = url.get(key); if (u) return u; const N = 128, g = new Sculpt(N, N, 64, 104, undefined, 2).face(Math.PI / 10), M = (c: string, glow = false) => plain(c, glow ? { glow: true } : {}), R = (n: number) => { const v = Math.sin(n * 127.1) * 43758.5453; return v - Math.floor(v); };
  if (who === 'gaia') {
    const skin = M('#3c7058 #6cac78 #a8d890 #e4f8bc'), leaf = [M('#28603c #4c9848 #8cd058 #dcf894'), M('#1c5048 #349078 #6cd0a4 #ccfce0'), M('#7c8c2c #bcc440 #f0e870 #fffcc8')], light = M('#ffd86c #fff4b4 #ffffff', true);
    for (let i = 0; i < 46; i++) { const a = -2.3 + R(i) * 4.6, r = 11 + R(i + 60) * 5; g.next().limb([Math.sin(a) * r * 0.8, -4 - R(i + 9) * 3, 27 + Math.cos(a) * r * 0.9], [Math.sin(a) * (r + 8), -6, 24 + Math.cos(a) * (r + 6) - 4], 2.4, 0.7, leaf[i % 3]); }
    g.next().limb([0, 0, 2], [0, 0, 14], 9, 4.4, skin); for (const q of [1, -1]) g.next().limb([q * 4, 0, 7], [q * 13, 0, 1], 5, 4, leaf[1]); g.next().ball([0, 1, 26], 11, skin, 12.5); for (let i = 0; i < 13; i++) { const a = -1.5 + i * 0.25; g.next().limb([Math.sin(a) * 10, 5, 31 + Math.cos(a) * 6], [Math.sin(a) * 13, 2, 27 + Math.cos(a) * 12], 2.2, 0.8, leaf[i % 3]); }
    for (const q of [1, -1]) { for (let k = -1; k <= 1; k++) g.dot([q * 4.4 + k * 1.1, 12, 26 - Math.abs(k) * 0.5], '#244038', 2, 2); g.next().ball([q * 6.6, 8.5, 21.6], 1.5, M('#f0a878 #ffd0a4')); } for (let k = -2; k <= 2; k++) g.dot([k * 0.9, 12, 19.4 + Math.abs(k) * 0.4], '#346050', 2, 1); for (const [x, z] of [[0, 41], [-9, 37], [9, 37], [-16, 22], [16, 24]]) g.next().ball([x, 6, z], 1.7, light);
  } else if (who === 'past') {
    const a = M('#1c4c5c #2c7c84 #54b4ac #a4f0d8'), b = M('#183c50 #24606c #3c9090 #7cd0c0'); g.next().limb([0, 0, 0], [0, 0, 12], 14, 6, b); g.next().ball([0, 0, 25], 10, a, 11.5); g.next().ball([0, -1, 28], 11.6, b, 10.6, 27); for (const q of [1, -1]) g.dot([q * 4, 11, 25], '#e8fff4', 3, 2, true);
  } else { const light = M('#5cd8c4 #b4fff0 #ffffff', true), dim = M('#286878 #48a8a8 #98e8dc'); for (const [r, n, s] of [[27, 22, 1.1], [18, 15, 1.7], [9.5, 9, 2.2]]) for (let i = 0; i < n; i++) { const a = i / n * 6.283 + r, w = 1 + Math.sin(a * 3) * 0.05; g.next().ball([Math.sin(a) * r * w, 0, 26 + Math.cos(a) * r * w], s * (0.6 + R(i + r) * 0.8), i % 3 ? dim : light); } g.next().ball([0, 0, 26], 4.4, light); }
  const c = document.createElement('canvas'); c.width = c.height = N; c.getContext('2d')!.putImageData(new ImageData(g.render().color, N, N), 0, 0); url.set(key, u = c.toDataURL()); return u;
}
