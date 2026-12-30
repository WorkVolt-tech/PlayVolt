// Player rules: movement, stamina and action timing. stepPlayer() is pure apart from mutating p,
// so solo play, the co-op server and client prediction all call exactly this function.
import type { World } from './world.ts'; import { newBuild, rank, rules, statsOf, type Build } from './progress.ts'; import { CAST, HEAT, SKILLS } from './skills.ts'; import { AUTO, CHARGE, ULT, ULT_HOLD, ULT_REST, WEAPONS, type Move, type Weapon } from './weapons.ts';
import { arrivalAt } from './world.ts';
export const HZ = 60, DT = 1 / HZ;
/** s1, s2 and s3 cast the spell in that quick slot. */
export const BTN = { attack: 1, block: 2, dodge: 4, use: 8, swap: 16, s1: 32, s2: 64, s3: 128 } as const, BTN_MAX = 255;
export interface Input { seq: number; mx: number; my: number; btn: number }   // mx, my in -100..100
export type Act = 'idle' | 'swing' | 'charge' | 'spin' | 'block' | 'cast' | 'dodge' | 'hop' | 'hurt' | 'down';
export interface Player {
  id: number; name: string; x: number; y: number; fx: number; fy: number;
  gait: 0 | 1 | 2;                        // still, walking, sprinting
  act: Act; t: number; /** Step of a combo. During a spin, 1 means the ultimate. */ combo: number; queued: boolean; held: number; prev: number;
  lean: number;                           // ticks spent pushing against a ledge
  hop: [number, number, number, number, number] | null;   // from x,y to x,y over n ticks
  winded: boolean;                        // stamina hit zero: no sprint until it recovers
  hp: number; maxHp: number; sta: number; atk: number; def: number;
  b: Build; /** Which of the two carried weapons is in hand. */ arm: 0 | 1; mp: number; maxMp: number;
  /** Ticks until each skill can be cast again. Replaced, never changed in place, because a prediction may share it. */ cds: number[];
  spell: number; casts: number; /** A spell pressed a moment too early, and for how long it still counts. */ want: number; wantT: number;
  ult: number; spring: number; heat: number; ward: number; wardT: number; answer: number;   // ticks left, except ward: damage it can still take
  /** Element of the last spell, or -1. */ last: number; /** Ticks left of a fresh weapon swap, and of a spell's lift to weapons. */ fresh: number; lift: number;
  safe: number;                           // ticks of mercy after being hurt
  calm: number;                           // ticks since last fighting; health returns slowly after a while
  wake: number; aid: number;              // when down: ticks until waking at a waystone, and a friend's progress helping
  found: number; ways: number; home: number;              // landmark bitmasks and respawn point
  seq: number;
}
export const PARRY = 9;
export { CHARGE } from './weapons.ts';
export const WAKE = { alone: 180, party: 1200, giveUp: 45 }, AID = 100, CALM = 360;
export const DODGE = { end: 17, i0: 1, i1: 12, speed: 11.5, cost: 24 };
export const MOVE = { walk: 5.2, sprint: 8.2, drain: 14, regen: 22, recover: 30, radius: 0.28, lean: 9 };

export function newPlayer(id: number, name: string): Player {
  const a = arrivalAt(0, id);
  return { id, name, x: a.x, y: a.y, fx: 0, fy: 1, gait: 0, act: 'idle', t: 0, combo: 0, queued: false, held: 0, prev: 0, lean: 0, hop: null, winded: false, hp: 100, maxHp: 100, sta: 100, atk: 12, def: 10, b: newBuild(), arm: 0, mp: 100, maxMp: 100, cds: SKILLS.map(() => 0), spell: -1, casts: 0, want: -1, wantT: 0, ult: 0, spring: 0, heat: 0, ward: 0, wardT: 0, answer: 0, last: -1, fresh: 0, lift: 0, safe: 0, calm: 0, wake: WAKE.alone, aid: 0, found: 1, ways: 1, home: 0, seq: -1 };
}
export const weaponOf = (p: Player): Weapon => WEAPONS[p.b.w[p.arm]], rankOf = (p: Player) => p.b.m[p.b.w[p.arm]];
/** Has the weapon in hand been learned this far? */
export const knows = (p: Player, id: Weapon['id'], r: number) => weaponOf(p).id === id && rankOf(p) >= r;
export function moveOf(p: Player): Move { const m = weaponOf(p).steps[p.combo] ?? weaponOf(p).steps[0], k = statsOf(p.b).pace[p.b.w[p.arm]]; return k === 1 ? m : { ...m, end: Math.round(m.end * k) }; }
/** Takes on a new build. Health keeps its value, so changing skills never heals. */
export function become(p: Player, b: Build) { const s = statsOf(b); p.b = b; p.maxHp = s.hp; p.maxMp = s.mp; p.atk = s.atk; p.def = s.def; p.hp = Math.min(p.hp, s.hp); p.mp = Math.min(p.mp, s.mp); }
/** The echo crown makes every fourth spell free. */
export const echoes = (p: Player) => rank(p.b, 'echo') > 0 && p.casts % 4 === 3;
export const costOf = (p: Player, i: number) => echoes(p) ? 0 : Math.round(SKILLS[i].spell!.mp * statsOf(p.b).cost * (rules(p.b).has('twin') && p.last >= 0 && p.last !== SKILLS[i].el ? 0.5 : 1));
/** With Blood Price a point of mana is worth this share of full health. */
const BLOOD = 0.0035;
const pays = (p: Player, i: number) => rules(p.b).has('blood') ? p.hp > costOf(p, i) * BLOOD * p.maxHp + 1 : p.mp >= costOf(p, i);
/** Ticks an attack is held before it is charged, and before it can be the ultimate. */
export const chargeOf = (p: Player): [charged: number, ultimate: number] => { const k = statsOf(p.b).charge, a = weaponOf(p).auto; return [Math.round((a ? AUTO.charge : CHARGE) * k), Math.round((a ? AUTO.ult : ULT_HOLD) * k)]; };
export const canCast = (p: Player, i: number) => i >= 0 && Boolean(SKILLS[i]?.spell) && p.b.t[i] > 0 && !p.cds[i] && pays(p, i);
export const invulnerable = (p: Player) => (p.act === 'spin' && (p.combo === 1 ? p.t < ULT.safe : weaponOf(p).id === 'knives' && p.t <= WEAPONS[3].charged.b)) || p.safe > 0 || p.act === 'down' || p.act === 'hop' || (p.act === 'dodge' && p.t >= DODGE.i0 && p.t <= (rules(p.b).has('ghost') ? DODGE.end : DODGE.i1));
export function face(p: Player, x: number, y: number) { const l = Math.hypot(x, y); p.fx = x / l; p.fy = y / l; }
/** Puts a player at a waystone in a clean state. */
export function place(p: Player, way: number) { Object.assign(p, arrivalAt(way, p.id), { act: 'idle', t: 0, queued: false, held: 0, lean: 0, hop: null, gait: 0, fx: 0, fy: 1, aid: 0, safe: 60 }); }

export function stepPlayer(w: World, p: Player, i: Input) {
  const press = i.btn & ~p.prev, on = (b: number) => (i.btn & b) !== 0;
  let mx = i.mx / 100, my = i.my / 100; const raw = Math.hypot(mx, my), len = Math.min(1, raw);
  if (raw > 1) { mx /= raw; my /= raw; }                       // diagonals are not faster
  const was = p.held; p.t++; p.seq = i.seq; p.prev = i.btn; p.gait = 0; p.held = on(BTN.attack) ? p.held + 1 : 0;
  if (p.safe > 0) p.safe--; if (p.calm < 6000) p.calm++;
  const st = statsOf(p.b); p.mp = Math.min(p.maxMp, p.mp + st.regen * DT); if (p.cds.some(Boolean)) p.cds = p.cds.map(n => n && n - 1);
  if (p.ult) p.ult--; if (p.spring) p.spring--; if (p.heat) p.heat--; if (p.answer) p.answer--; if (p.fresh) p.fresh--; if (p.lift) p.lift--; if (p.wardT && !--p.wardT) p.ward = 0; if (p.wantT) p.wantT--;
  // Alone you wake soon. With friends near you can wait for help, or hold attack to give up.
  if (p.act === 'down') { if (p.t >= p.wake || (p.t > 60 && p.held > WAKE.giveUp)) { place(p, p.home); p.hp = p.maxHp; p.mp = p.maxMp; p.sta = 100; p.winded = false; } return; }

  const hearth = st.rules.has('hearth'), cost = DODGE.cost * st.dodge; if (p.calm > (hearth ? CALM / 2 : CALM) && p.calm % 15 === 0 && p.hp < p.maxHp) p.hp = Math.min(p.maxHp, p.hp + Math.round(p.maxHp / (hearth ? 50 : 100)));
  const go = (a: Act) => { p.act = a; p.t = 0; p.lean = 0; };
  const swing = (n: number) => { if (len > 0.2) face(p, mx, my); p.combo = n; p.queued = false; go('swing'); };
  if (p.act === 'hop') {
    const [x0, y0, x1, y1, n] = p.hop!, k = Math.min(1, p.t / n); p.x = x0 + (x1 - x0) * k; p.y = y0 + (y1 - y0) * k;
    if (k >= 1) { p.hop = null; go('idle'); }
    return;
  }
  if (press & BTN.attack && (p.act === 'swing' || p.act === 'dodge')) p.queued = true;   // buffered press
  // A dodge cancels everything except being hurt: that is what makes the character feel responsive.
  if (press & BTN.dodge && p.act !== 'hurt' && p.act !== 'dodge' && p.sta >= cost) { if (len > 0.2) face(p, mx, my); p.sta -= cost; p.queued = false; go('dodge'); }

  for (const k of [0, 1, 2]) if (press & BTN.s1 << k) { p.want = p.b.s[k]; p.wantT = 14; }
  if (p.wantT && canCast(p, p.want) && (p.act === 'idle' || p.act === 'block' || p.act === 'charge' || (p.act === 'swing' && p.t >= moveOf(p).b))) { if (len > 0.2) face(p, mx, my); p.spell = p.want; p.wantT = 0; p.queued = false; go('cast'); }
  if (press & BTN.swap && (p.act === 'idle' || p.act === 'block' || p.act === 'charge' || p.act === 'swing')) { p.arm = p.arm ? 0 : 1; p.queued = false; p.held = 0; if (st.rules.has('fresh')) p.fresh = 120; go('idle'); }

  let vx = 0, vy = 0, sprint = false;
  switch (p.act) {
    case 'idle':
      if (press & BTN.attack || (on(BTN.attack) && weaponOf(p).auto)) { swing(0); break; }
      if (on(BTN.block) && p.sta > 5) { go('block'); break; }
      if (len > 0.12) {
        face(p, mx, my); sprint = on(BTN.dodge) && !p.winded && len > 0.6 && !st.rules.has('rooted'); p.gait = sprint ? 2 : 1;   // keep holding dodge to sprint
        const v = (sprint ? MOVE.sprint : MOVE.walk) * st.run; vx = mx * v; vy = my * v;
      }
      break;
    case 'swing': {
      const s = moveOf(p);
      if (weaponOf(p).auto) {                                  // fires while held, on the move; letting go after long enough looses the charged attack
        const [c, u] = chargeOf(p); if (len > 0.12) { face(p, mx, my); vx = mx * MOVE.walk * 0.5; vy = my * MOVE.walk * 0.5; p.gait = 1; }
        if (!on(BTN.attack) && was >= c) { p.combo = was >= u && rankOf(p) >= 30 && !p.ult ? 1 : 0; if (p.combo) p.ult = ULT_REST; p.queued = false; go('spin'); } else if (p.t >= s.end) { if (on(BTN.attack) || p.queued) swing((p.combo + 1) % 3); else go('idle'); }
        break;
      }
      if (p.t < s.b) { vx = p.fx * s.push * 0.6; vy = p.fy * s.push * 0.6; }
      if (p.queued && p.combo < 2 && p.t >= Math.max(s.b, s.end - 7)) swing(p.combo + 1);
      else if (p.t >= s.end) go(p.held > Math.min(14, s.end - 3) ? 'charge' : 'idle');
      break; }
    case 'charge':
      if (len > 0.12) { face(p, mx, my); p.gait = 1; vx = mx * MOVE.walk * 0.45; vy = my * MOVE.walk * 0.45; }
      if (!on(BTN.attack)) { const [c, u] = chargeOf(p); if (p.t >= c) { p.combo = p.t >= u && rankOf(p) >= 30 && !p.ult ? 1 : 0; if (p.combo) p.ult = ULT_REST; go('spin'); } else go('idle'); }
      break;
    case 'spin': {
      const c = weaponOf(p).charged; if (p.combo === 1) { if (p.t >= ULT.end) go('idle'); break; }
      if (p.t < c.b && (p.t >= c.a || c.speed < 5)) { const v = c.speed * (knows(p, 'spear', 15) ? 1.4 : 1); vx = p.fx * v; vy = p.fy * v; } if (p.t >= c.end) go('idle');
      break; }
    case 'cast':
      if (p.t === CAST.at) { const i = p.spell; if (!canCast(p, i)) { go('idle'); break; } const c = costOf(p, i); if (st.rules.has('blood')) p.hp = Math.max(1, p.hp - Math.round(c * BLOOD * p.maxHp)); else p.mp -= c; p.last = SKILLS[i].el; p.cds = p.cds.map((n, k) => k === i ? Math.round(SKILLS[i].spell!.cd * st.cd) : n); if (rank(p.b, 'heat')) p.heat = HEAT.time; if (st.rules.has('breath')) p.lift = 240; }
      if (p.t >= CAST.end) go('idle');
      break;
    case 'block':
      if (len > 0.2) { vx = mx * MOVE.walk * 0.35; vy = my * MOVE.walk * 0.35; p.gait = 1; }
      if (!on(BTN.block) || p.sta <= 0) go('idle');
      break;
    case 'dodge': { const k = DODGE.speed * (1 - 0.6 * p.t / DODGE.end); vx = p.fx * k; vy = p.fy * k; if (p.t >= DODGE.end) { if (knows(p, 'sword', 20)) p.answer = 90; if (p.queued) swing(0); else go('idle'); } break; }
    case 'hurt': if (p.t < 6) { vx = -p.fx * 4; vy = -p.fy * 4; } if (p.t >= 16) go('idle'); break;
  }
  if (sprint) { p.sta = Math.max(0, p.sta - MOVE.drain * DT); if (p.sta <= 0) p.winded = true; }
  else if (p.act !== 'block' && p.act !== 'dodge') p.sta = Math.min(100, p.sta + MOVE.regen * st.sta * DT);
  if (p.winded && p.sta >= MOVE.recover) p.winded = false;

  if (!vx && !vy) { p.lean = 0; return; }
  const x = p.x, y = p.y, parts = Math.ceil(Math.hypot(vx, vy) * DT / 0.21); for (let k = 0; k < parts; k++) w.move(p, vx * DT / parts, vy * DT / parts, MOVE.radius);
  // Pushing into a ledge for a moment hops down it. The short wait stops accidental falls.
  if (p.act === 'idle' && Math.hypot(p.x - x, p.y - y) < Math.hypot(vx, vy) * DT * 0.35) {
    if (++p.lean >= MOVE.lean) { const l = w.ledge(p.x, p.y, p.fx, p.fy, MOVE.radius); p.lean = 0; if (l) { p.hop = [p.x, p.y, l.x, l.y, 16 + Math.min(8, l.drop) * 2]; p.act = 'hop'; p.t = 0; p.gait = 0; } }
  } else p.lean = 0;
}
