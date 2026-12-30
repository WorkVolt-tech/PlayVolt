// Gentle aim help: an attack or spell turns towards a creature you are clearly going for. It only changes
// the direction sent with the input, so the server's rules stay the same for everyone.
import { BTN, canCast, evading, weaponOf, type Player } from '../sim/player.ts'; import { SKILLS } from '../sim/skills.ts'; import type { Intent } from './input.ts';
export const ASSIST = { range: 2.7, cone: 0.55, spell: 7 };
/** The creature an attack would turn to: near, and roughly where the stick points if it is held. */
export function pickTarget(me: { x: number; y: number; fx: number; fy: number }, mx: number, my: number, foes: Iterable<{ x: number; y: number }>, range = ASSIST.range): { x: number; y: number } | null {
  const l = Math.hypot(mx, my), held = l > 0.2, ax = held ? mx / l : me.fx, ay = held ? my / l : me.fy; let best = null, bs = Infinity;
  for (const f of foes) { const dx = f.x - me.x, dy = f.y - me.y, d = Math.hypot(dx, dy) || 1e-6, dot = (dx * ax + dy * ay) / d; if (d > range || (held && dot < ASSIST.cone)) continue; const score = d / range * ASSIST.range + (1 - dot) * 0.8; if (score < bs) { bs = score; best = f; } }
  return best;
}
export const reachOf = (me: Player) => { const w = weaponOf(me); return w.shot ? Math.min(9.5, w.steps[0].reach + 0.5) : Math.max(ASSIST.range, w.steps[0].reach + 1.1); };
/** Which spell this input would begin, or -1. */
function casting(me: Player, btn: number) { for (const k of [0, 1, 2]) if (btn & ~me.prev & BTN.s1 << k && canCast(me, me.b.s[k])) return me.b.s[k]; return me.wantT && canCast(me, me.want) ? me.want : -1; }
export function assist(me: Player, i: Intent, foes: Iterable<{ x: number; y: number }>): Intent {
  const spell = casting(me, i[2]), press = i[2] & BTN.attack && !(me.prev & BTN.attack), loose = me.act === 'charge' && !(i[2] & BTN.attack), starting = (press && ((me.act === 'idle' && !(i[2] & BTN.dodge)) || me.act === 'glide' || (me.act === 'block' && me.b.k === 5))) || (me.queued && (me.act === 'swing' || me.act === 'bash' || evading(me))) || loose || Boolean(weaponOf(me).auto && i[2] & BTN.attack && (me.act === 'idle' || me.act === 'swing'));
  if (spell < 0 && !starting) return i; const f = pickTarget(me, i[0], i[1], foes, spell >= 0 ? SKILLS[spell].id === 'briar' ? 6 : ASSIST.spell : loose && weaponOf(me).id === 'spear' ? 6 : loose && weaponOf(me).id === 'greatsword' ? 5 : reachOf(me)); if (!f) return i;
  // The stick also moves someone who fires on the move, so then only the direction changes, never how far it is pushed.
  const dx = f.x - me.x, dy = f.y - me.y, d = Math.hypot(dx, dy) || 1, k = spell < 0 && !loose && weaponOf(me).auto ? Math.max(0.13, Math.min(1, Math.hypot(i[0], i[1]))) : 1; return [dx / d * k, dy / d * k, i[2]];
}
