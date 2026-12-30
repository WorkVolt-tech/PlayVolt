// Player rules: movement, stamina and action timing. stepPlayer() is pure apart from mutating p,
// so solo play, the co-op server and client prediction all call exactly this function.
import type { World } from './world.ts';
import { arrivalAt } from './world.ts';
export const HZ = 60, DT = 1 / HZ;
export const BTN = { attack: 1, block: 2, dodge: 4, use: 8 } as const, BTN_MAX = 15;
export interface Input { seq: number; mx: number; my: number; btn: number }   // mx, my in -100..100
export type Act = 'idle' | 'swing' | 'charge' | 'spin' | 'block' | 'dodge' | 'hop' | 'hurt' | 'down';
export interface Player {
  id: number; name: string; x: number; y: number; fx: number; fy: number;
  gait: 0 | 1 | 2;                        // still, walking, sprinting
  act: Act; t: number; combo: number; queued: boolean; held: number; prev: number;
  lean: number;                           // ticks spent pushing against a ledge
  hop: [number, number, number, number, number] | null;   // from x,y to x,y over n ticks
  winded: boolean;                        // stamina hit zero: no sprint until it recovers
  hp: number; maxHp: number; sta: number; atk: number; def: number; mastery: number; mxp: number;
  safe: number;                           // ticks of mercy after being hurt
  calm: number;                           // ticks since last fighting; health returns slowly after a while
  wake: number; aid: number;              // when down: ticks until waking at a waystone, and a friend's progress helping
  found: number; ways: number; home: number;              // landmark bitmasks and respawn point
  seq: number;
}
export const SWING = [                    // ticks: active window, total; reach; arc; damage; step-in
  { a: 5, b: 9, end: 19, reach: 1.55, arc: 0.25, mul: 1.0, push: 3.2 },
  { a: 4, b: 8, end: 18, reach: 1.55, arc: 0.25, mul: 1.0, push: 3.2 },
  { a: 8, b: 13, end: 30, reach: 1.9, arc: -0.1, mul: 1.6, push: 5.5 },
];
export const SPIN = { a: 4, b: 16, end: 32, reach: 2.4, mul: 2.4 }, CHARGE = 40, PARRY = 9;
export const WAKE = { alone: 180, party: 1200, giveUp: 45 }, AID = 100, CALM = 360;
export const DODGE = { end: 17, i0: 1, i1: 12, speed: 11.5, cost: 24 };
export const MOVE = { walk: 5.2, sprint: 8.2, drain: 14, regen: 22, recover: 30, radius: 0.28, lean: 9 };

export function newPlayer(id: number, name: string): Player {
  const a = arrivalAt(0, id);
  return { id, name, x: a.x, y: a.y, fx: 0, fy: 1, gait: 0, act: 'idle', t: 0, combo: 0, queued: false, held: 0, prev: 0, lean: 0, hop: null, winded: false, hp: 100, maxHp: 100, sta: 100, atk: 12, def: 10, mastery: 1, mxp: 0, safe: 0, calm: 0, wake: WAKE.alone, aid: 0, found: 1, ways: 1, home: 0, seq: -1 };
}
export const invulnerable = (p: Player) => p.safe > 0 || p.act === 'down' || p.act === 'hop' || (p.act === 'dodge' && p.t >= DODGE.i0 && p.t <= DODGE.i1);
export function face(p: Player, x: number, y: number) { const l = Math.hypot(x, y); p.fx = x / l; p.fy = y / l; }
/** Puts a player at a waystone in a clean state. */
export function place(p: Player, way: number) { Object.assign(p, arrivalAt(way, p.id), { act: 'idle', t: 0, queued: false, held: 0, lean: 0, hop: null, gait: 0, fx: 0, fy: 1, aid: 0, safe: 60 }); }

export function stepPlayer(w: World, p: Player, i: Input) {
  const press = i.btn & ~p.prev, on = (b: number) => (i.btn & b) !== 0;
  let mx = i.mx / 100, my = i.my / 100; const raw = Math.hypot(mx, my), len = Math.min(1, raw);
  if (raw > 1) { mx /= raw; my /= raw; }                       // diagonals are not faster
  p.t++; p.seq = i.seq; p.prev = i.btn; p.gait = 0; p.held = on(BTN.attack) ? p.held + 1 : 0;
  if (p.safe > 0) p.safe--; if (p.calm < 6000) p.calm++;
  // Alone you wake soon. With friends near you can wait for help, or hold attack to give up.
  if (p.act === 'down') { if (p.t >= p.wake || (p.t > 60 && p.held > WAKE.giveUp)) { place(p, p.home); p.hp = p.maxHp; p.sta = 100; p.winded = false; } return; }

  if (p.calm > CALM && p.calm % 15 === 0 && p.hp < p.maxHp) p.hp++;
  const go = (a: Act) => { p.act = a; p.t = 0; p.lean = 0; };
  const swing = (n: number) => { if (len > 0.2) face(p, mx, my); p.combo = n; p.queued = false; go('swing'); };
  if (p.act === 'hop') {
    const [x0, y0, x1, y1, n] = p.hop!, k = Math.min(1, p.t / n); p.x = x0 + (x1 - x0) * k; p.y = y0 + (y1 - y0) * k;
    if (k >= 1) { p.hop = null; go('idle'); }
    return;
  }
  if (press & BTN.attack && (p.act === 'swing' || p.act === 'dodge')) p.queued = true;   // buffered press
  // A dodge cancels everything except being hurt: that is what makes the character feel responsive.
  if (press & BTN.dodge && p.act !== 'hurt' && p.act !== 'dodge' && p.sta >= DODGE.cost) { if (len > 0.2) face(p, mx, my); p.sta -= DODGE.cost; p.queued = false; go('dodge'); }

  let vx = 0, vy = 0, sprint = false;
  switch (p.act) {
    case 'idle':
      if (press & BTN.attack) { swing(0); break; }
      if (on(BTN.block) && p.sta > 5) { go('block'); break; }
      if (len > 0.12) {
        face(p, mx, my); sprint = on(BTN.dodge) && !p.winded && len > 0.6; p.gait = sprint ? 2 : 1;   // keep holding dodge to sprint
        const v = sprint ? MOVE.sprint : MOVE.walk; vx = mx * v; vy = my * v;
      }
      break;
    case 'swing': {
      const s = SWING[p.combo]; if (p.t < s.b) { vx = p.fx * s.push * 0.6; vy = p.fy * s.push * 0.6; }
      if (p.queued && p.combo < 2 && p.t >= s.end - 7) swing(p.combo + 1);
      else if (p.t >= s.end) go(p.held > 14 ? 'charge' : 'idle');
      break; }
    case 'charge':
      if (len > 0.12) { face(p, mx, my); p.gait = 1; vx = mx * MOVE.walk * 0.45; vy = my * MOVE.walk * 0.45; }
      if (!on(BTN.attack)) go(p.t >= CHARGE ? 'spin' : 'idle');
      break;
    case 'spin': if (p.t < SPIN.b) { vx = p.fx * 3; vy = p.fy * 3; } if (p.t >= SPIN.end) go('idle'); break;
    case 'block':
      if (len > 0.2) { vx = mx * MOVE.walk * 0.35; vy = my * MOVE.walk * 0.35; p.gait = 1; }
      if (!on(BTN.block) || p.sta <= 0) go('idle');
      break;
    case 'dodge': { const k = DODGE.speed * (1 - 0.6 * p.t / DODGE.end); vx = p.fx * k; vy = p.fy * k; if (p.t >= DODGE.end) { if (p.queued) swing(0); else go('idle'); } break; }
    case 'hurt': if (p.t < 6) { vx = -p.fx * 4; vy = -p.fy * 4; } if (p.t >= 16) go('idle'); break;
  }
  if (sprint) { p.sta = Math.max(0, p.sta - MOVE.drain * DT); if (p.sta <= 0) p.winded = true; }
  else if (p.act !== 'block' && p.act !== 'dodge') p.sta = Math.min(100, p.sta + MOVE.regen * DT);
  if (p.winded && p.sta >= MOVE.recover) p.winded = false;

  if (!vx && !vy) { p.lean = 0; return; }
  const x = p.x, y = p.y; w.move(p, vx * DT, vy * DT, MOVE.radius);
  // Pushing into a ledge for a moment hops down it. The short wait stops accidental falls.
  if (p.act === 'idle' && Math.hypot(p.x - x, p.y - y) < Math.hypot(vx, vy) * DT * 0.35) {
    if (++p.lean >= MOVE.lean) { const l = w.ledge(p.x, p.y, p.fx, p.fy, MOVE.radius); p.lean = 0; if (l) { p.hop = [p.x, p.y, l.x, l.y, 16 + Math.min(8, l.drop) * 2]; p.act = 'hop'; p.t = 0; p.gait = 0; } }
  } else p.lean = 0;
}
