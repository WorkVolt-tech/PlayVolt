// Pictures of people for menus: the same drawings the game uses, one frame at a time.
import { ANIM, HERO, sculptHero } from './hero.ts'; import { Sculpt, mat as plain } from './sculpt.ts'; import { lookOf } from './classes.ts';
/** The part of a drawing that a standing figure fills, and how much finer figures are drawn when they stand alone. */
export const FIGURE = { x: 10, y: 6, w: 52, h: 60, fine: 2 };
const memo = new Map<string, HTMLCanvasElement>(), url = new Map<string, string>();
/** Draws one frame, or returns it from before. dir: eighths of a turn from facing the viewer. */
export function figure(look: number, weapon: number, dir: number, k = 0, fine = 1): HTMLCanvasElement {
  const key = [look, weapon, dir, k, fine].join(); let c = memo.get(key); if (c) return c; const g = sculptHero(lookOf(look), 'idle', k % ANIM.idle, dir * Math.PI / 4, weapon, fine).render().color, N = HERO.cell * fine, all = document.createElement('canvas'); all.width = all.height = N; all.getContext('2d')!.putImageData(new ImageData(g, N, N), 0, 0);
  c = document.createElement('canvas'); c.width = FIGURE.w * fine; c.height = FIGURE.h * fine; c.getContext('2d')!.drawImage(all, -FIGURE.x * fine, -FIGURE.y * fine); if (memo.size > 200) memo.clear(); memo.set(key, c); return c;
}
import { BEAST, sculptBeast, type Coat } from './creatures.ts'; import type { Biome } from '../../sim/atlas.ts'; import { MOUNT, sculptMount } from './mounts.ts';
/** A companion for menus. coat: its colours, an index in COATS. */
export function beastFace(kind: Biome, coat: number): string { const key = 'b' + kind + coat; let u = url.get(key); if (u) return u; const N = BEAST.cell * 2, c = document.createElement('canvas'); c.width = c.height = N; c.getContext('2d')!.putImageData(new ImageData(sculptBeast(kind, 'idle', 0, Math.PI / 5, coat + 3 as Coat, 1, 2).render().color, N, N), 0, 0); url.set(key, u = c.toDataURL()); return u; }
export function portrait(look: number, weapon: number): string { const key = look + '.' + weapon; let u = url.get(key); if (!u) url.set(key, u = figure(look, weapon, 0).toDataURL()); return u; }
/** An animal to ride, for menus, saddled. */
export function steedFace(m: number, coat: number): string { const key = 'r' + m + coat; let u = url.get(key); if (u) return u; const N = MOUNT.cell * 2, c = document.createElement('canvas'); c.width = c.height = 124; c.getContext('2d')!.putImageData(new ImageData(sculptMount(m, 'idle', 0, Math.PI / 3.4, coat, true, 2).render().color, N, N), -34, -36); url.set(key, u = c.toDataURL()); return u; }
import { sculptFolk } from './folk.ts';
/** Someone's face and shoulders, for talking. */
export function folkFace(i: number): string { const key = 'v' + i; let u = url.get(key); if (u) return u; const F = 4, N = HERO.cell * F, all = document.createElement('canvas'), c = document.createElement('canvas'), m = sculptFolk(i, 'idle', 0, Math.PI / 9, F).render().color; all.width = all.height = N; all.getContext('2d')!.putImageData(new ImageData(m, N, N), 0, 0); let top = 0; for (let k = 3; k < m.length; k += 4) if (m[k]) { top = Math.floor(k / 4 / N); break; } c.width = c.height = 160; c.getContext('2d')!.drawImage(all, -(N - 160) / 2, -Math.max(0, top - 4)); url.set(key, u = c.toDataURL()); return u; }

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
