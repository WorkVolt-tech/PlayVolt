// Gentle aim help: an attack turns towards a creature you are clearly going for. It only changes the
// direction sent with the input, so the server's rules stay the same for everyone.
import { BTN, type Player } from '../sim/player.ts'; import type { Intent } from './input.ts';
export const ASSIST = { range: 2.7, cone: 0.55 };
/** The creature an attack would turn to: near, and roughly where the stick points if it is held. */
export function pickTarget(me: { x: number; y: number; fx: number; fy: number }, mx: number, my: number, foes: Iterable<{ x: number; y: number }>): { x: number; y: number } | null {
  const l = Math.hypot(mx, my), held = l > 0.2, ax = held ? mx / l : me.fx, ay = held ? my / l : me.fy; let best = null, bs = Infinity;
  for (const f of foes) { const dx = f.x - me.x, dy = f.y - me.y, d = Math.hypot(dx, dy) || 1e-6, dot = (dx * ax + dy * ay) / d; if (d > ASSIST.range || (held && dot < ASSIST.cone)) continue; const score = d + (1 - dot) * 0.8; if (score < bs) { bs = score; best = f; } }
  return best;
}
export function assist(me: Player, i: Intent, foes: Iterable<{ x: number; y: number }>): Intent {
  const press = i[2] & BTN.attack && !(me.prev & BTN.attack), starting = (press && me.act === 'idle' && !(i[2] & BTN.dodge)) || (me.queued && (me.act === 'swing' || me.act === 'dodge')); if (!starting) return i;
  const f = pickTarget(me, i[0], i[1], foes); if (!f) return i; const dx = f.x - me.x, dy = f.y - me.y, d = Math.hypot(dx, dy) || 1; return [dx / d, dy / d, i[2]];
}
