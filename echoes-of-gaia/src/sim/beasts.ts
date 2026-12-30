// Companions in the world: following, fighting, falling and being helped up. Sim owns the state and
// decides who gets hurt; this decides what a companion wants to do.
import { SPEC, clearRun, type Enemy } from './creatures.ts'; import { WAYS, kindOfPet, learned, type Pet } from './kin.ts'; import { MOUNTS } from './mounts.ts'; import { DT, MOVE, type Player } from './player.ts'; import type { World } from './world.ts';
export type BeastMood = 'idle' | 'move' | 'wind' | 'lunge' | 'rest' | 'down';
export interface Beast { own: number; id: number; x: number; y: number; dx: number; dy: number; mood: BeastMood; t: number; /** Creature it is after. */ foe: string | null; cd: number; /** Ticks in which nothing hurts it again. */ safe: number; /** Ticks since it was last hurt or hit something. */ calm: number; stuck: number; /** A friend's progress in helping it up. */ aid: number; /** Where its owner stood a tick ago. */ ox: number; oy: number; /** Creatures this attack has hit. */ done: Set<string>; again: boolean; spores: number; /** How far the current attack goes. */ reach: number }
export interface Pack { world: World; enemies: Map<string, Enemy>; random(): number; safe(p: Player): boolean; /** What the owner hit last, if that was a moment ago. */ prey(p: Player): Enemy | null; bite(b: Beast, q: Pet, p: Player, e: Enemy): void; spit(b: Beast, q: Pet, p: Player): void; spores(b: Beast, q: Pet, p: Player): void }
const R = 0.28, NEAR = 1.5, LOST = 13, REACH_OUT = 8.5;
export const newBeast = (p: Player, id: number): Beast => { const s = stand(p); return { own: p.id, id, x: s.x, y: s.y, dx: p.fx, dy: p.fy, mood: 'idle', t: 0, foe: null, cd: 40, safe: 0, calm: 600, stuck: 0, aid: 0, ox: s.x, oy: s.y, done: new Set(), again: false, spores: 300, reach: 0 }; };
/** Somewhere its owner certainly can stand. */
export const stand = (p: Player) => p.land ? { x: p.land[0], y: p.land[1] } : p.hop ? { x: p.hop[2], y: p.hop[3] } : { x: p.x, y: p.y };
const go = (b: Beast, m: BeastMood) => { b.mood = m; b.t = 0; };
function pick(m: Pack, b: Beast, p: Player): Enemy | null {
  if (p.act === 'down' || p.ride || m.safe(p)) return null; const fit = (e: Enemy | null | undefined): e is Enemy => Boolean(e) && Math.hypot(e!.x - p.x, e!.y - p.y) < REACH_OUT && Math.abs(m.world.level(e!.x, e!.y) - m.world.level(b.x, b.y)) <= 2;
  const mine = m.prey(p); if (fit(mine)) return mine; const now = b.foe ? m.enemies.get(b.foe) : null; if (fit(now) && now.mood !== 'idle') return now;
  // It never starts a fight: only what already hunts its owner counts.
  let best: Enemy | null = null, bd = 99; for (const e of m.enemies.values()) if (e.mood !== 'idle' && e.foe === p.id && fit(e)) { const d = Math.hypot(e.x - b.x, e.y - b.y); if (d < bd) { bd = d; best = e; } } return best;
}
export function stepBeast(m: Pack, b: Beast, q: Pet, p: Player) {
  const w = m.world, kind = kindOfPet(q), s = WAYS[kind], shape = SPEC[kind].shape, home = stand(p); b.t++; if (b.safe) b.safe--; if (b.cd) b.cd--; if (b.calm < 6000) b.calm++; if (b.spores) b.spores--;
  // Its owner went somewhere at once: by waystone, to a friend, or by waking up. It comes along, even when it has fallen.
  if (Math.hypot(home.x - b.ox, home.y - b.oy) > 4) { b.x = home.x; b.y = home.y; w.move(b, p.fy * -0.9, p.fx * 0.9, R); b.foe = null; b.stuck = 0; if (b.mood !== 'down') go(b, 'idle'); } b.ox = home.x; b.oy = home.y;
  if (b.mood === 'down') return; const ox = home.x - b.x, oy = home.y - b.y, far = Math.hypot(ox, oy), top = p.ride ? MOVE.sprint * MOUNTS[p.ride - 1].run * 1.4 : 9.4, aim = (x: number, y: number) => { const l = Math.hypot(x, y); if (l > 1e-6) { b.dx = x / l; b.dy = y / l; } };
  const e = b.foe ? m.enemies.get(b.foe) : undefined, busy = b.mood === 'wind' || b.mood === 'lunge';
  if (far > LOST || (b.stuck > 40 && far > 2.6)) { b.x = home.x; b.y = home.y; b.stuck = 0; b.foe = null; go(b, 'idle'); return; }
  if (!busy && b.t % 8 === 0) b.foe = pick(m, b, p)?.id ?? null;
  if (b.foe && q.k === 0 && learned(q, 1) && !b.spores) { b.spores = 600; m.spores(b, q, p); }
  const walk = (x: number, y: number, v: number) => { const l = Math.hypot(x, y); if (l < 1e-6) return; const px = b.x, py = b.y; w.move(b, x / l * v * DT, y / l * v * DT, R, 0, p.dry !== null || !w.open(b.x, b.y, R, w.level(b.x, b.y))); const made = Math.hypot(b.x - px, b.y - py); if (made < v * DT * 0.3) b.stuck++; else if (b.stuck) b.stuck--; if (b.mood !== 'move') go(b, 'move'); };
  switch (b.mood) {
    case 'wind': if (e) aim(e.x - b.x, e.y - b.y); if (b.t >= s.wind) { b.done.clear(); go(b, 'lunge'); if (shape === 'orb') m.spit(b, q, p); else { b.reach = clearRun(w, b, Math.min(shape === 'run' && kind === 'amber' ? 5.5 : s.from, e ? Math.hypot(e.x - b.x, e.y - b.y) + (kind === 'amber' ? 2 : 0) : s.from), 0.12); } } return;
    case 'lunge':
      if (shape !== 'orb') { const d = b.reach / s.act; w.move(b, b.dx * d, b.dy * d, R); if (shape === 'run' || b.t === s.act) for (const o of [...m.enemies.values()]) if (!b.done.has(o.id) && Math.hypot(o.x - b.x, o.y - b.y) < s.r + 0.3 && Math.abs(w.level(o.x, o.y) - w.level(b.x, b.y)) <= 2) { b.done.add(o.id); m.bite(b, q, p, o); } }
      if (b.t >= s.act) { if (shape === 'orb' && learned(q, 2) && !b.again) { b.again = true; go(b, 'wind'); b.t = s.wind - 8; return; } b.again = false; b.cd = Math.round(s.rest * (kind === 'frost' && learned(q, 2) ? 0.55 : 1) * (0.85 + m.random() * 0.3)); go(b, 'rest'); } return;
    case 'rest': if (b.t < 12) return; break;
  }
  if (e) {
    const x = e.x - b.x, y = e.y - b.y, d = Math.hypot(x, y); if (d <= s.from && !b.cd && clearRun(w, { x: b.x, y: b.y, dx: x / (d || 1), dy: y / (d || 1) }, d - s.r, 0.12) >= d - s.r - 0.13) { aim(x, y); go(b, 'wind'); return; }
    const want = b.cd ? (shape === 'orb' ? 4.6 : 2.4) : s.from - 0.3; aim(x, y); if (d > want) { walk(x, y, 6.2); return; } if (d < want - 1.4) { walk(-x, -y, 3.4); aim(x, y); return; }
    if (b.mood !== 'idle') go(b, 'idle'); return;
  }
  // Follows a step behind and to one side, so it is never underfoot.
  const tx = home.x - p.fx * 1.1 - p.fy * 0.9 - b.x, ty = home.y - p.fy * 1.1 + p.fx * 0.9 - b.y, td = Math.hypot(tx, ty);
  if (far > NEAR + 0.9 || (b.mood === 'move' && td > 0.35 && far > 0.8)) { aim(tx, ty); walk(tx, ty, Math.min(top, far > 4 ? top : 2 + td * (p.ride ? 4.5 : 2.6))); return; }
  if (b.mood !== 'idle') go(b, 'idle'); if (b.stuck) b.stuck--;
}
