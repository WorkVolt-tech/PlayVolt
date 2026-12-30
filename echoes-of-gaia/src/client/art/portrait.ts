// Pictures of people for menus: the same drawings the game uses, one frame at a time.
import { ANIM, HERO, sculptHero } from './hero.ts'; import { lookOf } from './classes.ts';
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
