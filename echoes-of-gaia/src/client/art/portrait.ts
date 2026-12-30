// Pictures of people for menus: the same drawings the game uses, one frame at a time.
import { ANIM, HERO, sculptHero } from './hero.ts'; import { lookOf } from './people.ts';
/** The part of a drawing that a standing figure fills. */
export const FIGURE = { x: 10, y: 6, w: 52, h: 60 };
const memo = new Map<string, HTMLCanvasElement>(), url = new Map<string, string>();
/** Draws one frame, or returns it from before. dir: eighths of a turn from facing the viewer. */
export function figure(look: number, weapon: number, dir: number, k = 0): HTMLCanvasElement {
  const key = [look, weapon, dir, k].join(); let c = memo.get(key); if (c) return c; const g = sculptHero(lookOf(look), 'idle', k % ANIM.idle, dir * Math.PI / 4, weapon).render().color, all = document.createElement('canvas'); all.width = all.height = HERO.cell; all.getContext('2d')!.putImageData(new ImageData(g, HERO.cell, HERO.cell), 0, 0);
  c = document.createElement('canvas'); c.width = FIGURE.w; c.height = FIGURE.h; c.getContext('2d')!.drawImage(all, -FIGURE.x, -FIGURE.y); if (memo.size > 200) memo.clear(); memo.set(key, c); return c;
}
export function portrait(look: number, weapon: number): string { const key = look + '.' + weapon; let u = url.get(key); if (!u) url.set(key, u = figure(look, weapon, 0).toDataURL()); return u; }
