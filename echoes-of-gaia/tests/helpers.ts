import { World } from '../src/sim/world.ts'; import { MOVE, newPlayer, stepPlayer, type Input, type Player } from '../src/sim/player.ts';
export const inp = (seq: number, mx = 0, my = 0, btn = 0): Input => ({ seq, mx, my, btn });
/** A world of flat ground, or one shaped by a level function, with no props. */
export function flat(level: (x: number, y: number) => number = () => 2) { const w = new World(7); w.level = level; w.clear = () => true; w.obstacle = () => null; return w; }
export function run(w: World, p: Player, n: number, mx = 0, my = 0, btn = 0) { for (let i = 0; i < n; i++) stepPlayer(w, p, inp(p.seq + 1, mx, my, btn)); return p; }
export const hero = (x = 0.5, y = 0.5) => Object.assign(newPlayer(0, 'A'), { x, y, fx: 1, fy: 0 });
/** Shortest walkable tile route, using the same step rule as the game. */
export function route(w: World, ax: number, ay: number, bx: number, by: number): [number, number][] {
  const key = (x: number, y: number) => (y + 512) * 1024 + x + 512, from = new Map<number, number>(), s = key(Math.floor(ax), Math.floor(ay)), g = key(Math.floor(bx), Math.floor(by)); let q = [s]; from.set(s, -1);
  // Prefer keeping some space from obstacles, as a person would.
  const fit = (x: number, y: number, l: number) => w.level(x + .5, y + .5) > 0 && Math.abs(w.level(x + .5, y + .5) - l) <= 1 && w.open(x + .5, y + .5, MOVE.radius, w.level(x + .5, y + .5));
  while (q.length && !from.has(g)) { const n: number[] = []; for (const k of q) { const x = k % 1024 - 512, y = Math.floor(k / 1024) - 512, l = w.level(x + .5, y + .5); for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const m = key(x + i, y + j); if (!from.has(m) && fit(x + i, y + j, l)) { from.set(m, k); n.push(m); } } } q = n; }
  const out: [number, number][] = []; if (!from.has(g)) return out; for (let k = g; k !== -1; k = from.get(k)!) out.push([k % 1024 - 512 + .5, Math.floor(k / 1024) - 512 + .5]); return out.reverse();
}
