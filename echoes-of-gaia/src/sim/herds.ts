// Wild animals that can be tamed for riding. They live in the same places for everyone in a room,
// graze in peace and bolt from anyone who runs or fights nearby. Walk up to one to charm it.
import type { Biome } from './atlas.ts'; import { MOUNTS, TOAD } from './mounts.ts'; import { hash } from './noise.ts'; import { DT, MOVE, type Act, type Player } from './player.ts'; import type { World } from './world.ts'; import { under } from './ringworks.ts';
export type WildMood = 'graze' | 'walk' | 'flee';
export interface Wild { id: string; m: number; c: number; x: number; y: number; dx: number; dy: number; mood: WildMood; t: number; hold: number; /** Where it belongs, and where it is wandering to. */ ox: number; oy: number; tx: number; ty: number; /** A charm failed: it leaves for good. */ off: boolean }
export interface Spot { id: string; m: number; c: number; x: number; y: number }
/** Side of the squares that may each hold one herd, and the share of them that do. */
export const GRID = 44, ODDS = 0.62;
const R = 0.4, QUIET = new Set<Act>(['idle', 'mount', 'hop', 'block', 'down']);
/** The herd of one square, or nothing. era differs from room to room. */
export function herdAt(w: World, era: number, i: number, j: number): Spot[] {
  const h = (k: number) => hash(w.seed + era, i, j, 400 + k); if (h(0) > ODDS || under((i + 1) * GRID)) return [];
  let x = 0, y = 0, biome: Biome | null = null, m = -1;
  for (let k = 0; k < 8 && m < 0; k++) {
    x = (i + 0.1 + 0.8 * h(10 + k)) * GRID; y = (j + 0.1 + 0.8 * h(30 + k)) * GRID; const l = w.level(x, y); if (!l || !w.open(x, y, R, l)) continue; biome = w.tileAt(x, y).biome;
    const fit = MOUNTS.map(q => q.home[biome!] ?? 0); let at = h(1) * fit.reduce((a, b) => a + b, 0); m = fit.findIndex(n => (at -= n) < 0);
    // Toads stay close to water when their square has any.
    if (m === TOAD && k < 7 && ![[6, 0], [-6, 0], [0, 6], [0, -6]].some(([a, b]) => !w.level(x + a, y + b))) m = -1;
  }
  if (m < 0) return []; const out: Spot[] = [], n = 1 + Math.floor(h(2) * MOUNTS[m].herd);
  for (let k = 0; k < n; k++) { const a = h(50 + k) * 6.283, d = k ? 1.6 + h(60 + k) * 1.8 : 0, sx = x + Math.cos(a) * d, sy = y + Math.sin(a) * d; if (w.open(sx, sy, R, w.level(x, y))) out.push({ id: `${i},${j},${k}`, m, c: Math.floor(h(70 + k) * 3), x: sx, y: sy }); }
  return out;
}
export const newWild = (s: Spot, dice: () => number): Wild => { const a = dice() * 6.283; return { ...s, dx: Math.cos(a), dy: Math.sin(a), mood: 'graze', t: 0, hold: 60 + dice() * 200, ox: s.x, oy: s.y, tx: s.x, ty: s.y, off: false }; };
/** Would this player scare one of these from where they stand? */
const loud = (p: Player) => p.gait === 2 || !QUIET.has(p.act);
export function bolt(b: Wild, from: { x: number; y: number }, dice: () => number) { const a = Math.atan2(b.y - from.y, b.x - from.x) + (dice() - 0.5) * 0.9; b.dx = Math.cos(a); b.dy = Math.sin(a); b.mood = 'flee'; b.t = 0; b.hold = b.off ? 150 : 80 + dice() * 40; }
/** Moves one animal on by a tick. Returns true in the tick in which it takes fright. */
export function stepWild(w: World, b: Wild, players: Iterable<Player>, dice: () => number): boolean {
  b.t++; const swim = b.m === TOAD, M = MOUNTS[b.m]; let near = 99, who: Player | null = null, scare: Player | null = null;
  for (const p of players) { const d = Math.hypot(p.x - b.x, p.y - b.y); if (d < near) { near = d; who = p; } if (d < M.wary && loud(p)) scare = p; }
  const go = (v: number) => { const x = b.x, y = b.y; w.move(b, b.dx * v * DT, b.dy * v * DT, R, 0, swim); return Math.hypot(b.x - x, b.y - y) > v * DT * 0.3; };
  if (scare && (b.mood !== 'flee' || (b.t > 25 && !b.off))) { const fresh = b.mood !== 'flee'; bolt(b, scare, dice); return fresh; }
  if (b.mood === 'flee') { if (!go(MOVE.sprint * M.run * 0.92)) { const a = Math.atan2(b.dy, b.dx) + (b.t & 32 ? 0.8 : -0.8); b.dx = Math.cos(a); b.dy = Math.sin(a); } if (b.t >= b.hold && !b.off) { b.mood = 'graze'; b.t = 0; b.hold = 200 + dice() * 160; } return false; }
  if (b.mood === 'walk') {
    const x = b.tx - b.x, y = b.ty - b.y, d = Math.hypot(x, y); if (d < 0.2 || b.t > b.hold || near < 4) { b.mood = 'graze'; b.t = 0; b.hold = 100 + dice() * 240; return false; }
    b.dx = x / d; b.dy = y / d; if (!go(d > 7 ? 3 : 1.5)) b.t += 8; return false;
  }
  if (near < 4) { if (who && near > 0.1 && b.t % 20 === 0) { b.dx = (who.x - b.x) / near; b.dy = (who.y - b.y) / near; } return false; }   // it watches whoever comes close
  if (b.t >= b.hold) { const a = dice() * 6.283, r = dice() * 3.5; b.tx = b.ox + Math.cos(a) * r; b.ty = b.oy + Math.sin(a) * r; b.mood = 'walk'; b.t = 0; b.hold = 420; } return false;
}
