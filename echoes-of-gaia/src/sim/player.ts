// Player rules: movement, stamina and action timing. stepPlayer() is pure apart from mutating p,
// so solo play, the co-op server and client prediction all call exactly this function.
import type { World } from './world.ts'; import { newBuild, rank, rules, statsOf, fedOf, type Build } from './progress.ts'; import { CAST, HEAT, SKILLS, artWeapon } from './skills.ts'; import { AUTO, CHARGE, ULT, ULT_HOLD, ULT_REST, WEAPONS, WEIGHTS, weightOf, type Move, type Weapon } from './weapons.ts';
import { PASS, arrivalAt } from './world.ts'; import { under, wakeAt } from './ringworks.ts'; import { COMBOS, rolls, specialOf } from './styles.ts'; import { CHARM0, noStuff, type Item } from './items.ts'; import type { Pet } from './kin.ts'; import { newStory, type Story } from './story.ts'; import { HARE, MOUNTS, TOAD, hasSaddle, type Steed } from './mounts.ts';
export const HZ = 60, DT = 1 / HZ;
/** s1, s2 and s3 cast the spell in that quick slot. */
export const BTN = { attack: 1, block: 2, dodge: 4, use: 8, swap: 16, s1: 32, s2: 64, s3: 128, ride: 256 } as const, BTN_MAX = 511;
export interface Input { seq: number; mx: number; my: number; btn: number }   // mx, my in -100..100
export type Act = 'idle' | 'swing' | 'charge' | 'spin' | 'block' | 'cast' | 'dodge' | 'slide' | 'step' | 'glide' | 'bash' | 'hop' | 'hurt' | 'down' | 'mount' | 'tumble';
export interface Player {
  id: number; name: string; x: number; y: number; fx: number; fy: number;
  gait: 0 | 1 | 2;                        // still, walking, sprinting
  /** An admin who cannot be hurt and casts for free. */ god?: boolean;
  act: Act; t: number; /** Step of a combo. During a spin, 1 means the ultimate. */ combo: number; queued: boolean; held: number; prev: number;
  lean: number;                           // ticks spent pushing against a ledge
  hop: [number, number, number, number, number] | null;   // from x,y to x,y over n ticks
  winded: boolean;                        // stamina hit zero: no sprint until it recovers
  hp: number; maxHp: number; sta: number; atk: number; def: number;
  /** Save version this hero came over from, until the player has read what became of them. Otherwise 0. */ past: number;
  b: Build; /** Which of the three carried weapons is in hand. */ arm: 0 | 1 | 2; mp: number; maxMp: number;
  /** Ticks until each skill can be cast again. Replaced, never changed in place, because a prediction may share it. */ cds: number[];
  spell: number; casts: number; /** A spell pressed a moment too early, and for how long it still counts. */ want: number; wantT: number;
  rageT: number; /** Crimson Frenzy duration in ticks. */
  ult: number; spring: number; heat: number; ward: number; wardT: number; answer: number;   // ticks left, except ward: damage it can still take
  /** Element of the last spell, or -1. */ last: number; /** Ticks left of a fresh weapon swap, and of a spell's lift to weapons. */ fresh: number; lift: number;
  /** Ticks left in the air, and the last spot where it could land with the level it left from. Replaced, never changed in place. */ air: number; land: [x: number, y: number, level: number] | null;
  /** Which way a back step goes. Replaced too. */ way: [x: number, y: number];
  /** Ticks until a back step leaves an image again. */ mirror: number;
  /** Ticks left of the lift that follows the defensive move. */ after: number;
  /** How far the combo has built, and for how long it is remembered. */ flow: number; flowT: number;
  /** Step the next combo starts from after changing weapons in the middle of one, and for how long. */ next: number; nextT: number;
  /** Where the last blow was struck from: 0 nowhere yet, 1 the ground, 2 the air. */ foot: 0 | 1 | 2;
  /** The way of fighting whose finishing blow has prepared the next weapon, or -1, and for how long. */ relay: number; relayT: number;
  /** The body worn instead of one's own, an index in SHAPES, and for how long. */ shape: number; shapeT: number;
  /** Counter shots ready, and ticks towards the next. */ loads: number; reload: number; /** Ticks left in which a shot does double damage, after a well-timed counter. */ primed: number;
  safe: number;                           // ticks of mercy after being hurt
  calm: number;                           // ticks since last fighting; health returns slowly after a while
  wake: number; aid: number;              // when down: ticks until waking at a waystone, and a friend's progress helping
  found: number; ways: number; home: number; /** Chests opened in the dungeons, one bit each. */ coffers: number;              // landmark bitmasks and respawn point
  /** What is carried but not worn, what lies in the town chest, materials and gems in the order of STUFF, and the number the next item gets. The lists are replaced, never changed in place. */ bag: Item[]; box: Item[]; mats: number[]; nid: number;
  /** Companions, the one at our side (its number, or 0), its health, and ticks left to save it once it has fallen. The list is replaced, never changed in place. */ pets: Pet[]; side: number; vigor: number; fall: number;
  /** Tame animals, the one we ride (its number, or 0), and while riding its index in MOUNTS plus one. The list is replaced, never changed in place. */ steeds: Steed[]; mount: number; ride: number;
  /** While swimming: the last spot on land. Replaced too. */ dry: [x: number, y: number] | null;
  /** What this hero has lived through. Replaced too. */ story: Story;
  seq: number;
}
export const PARRY = 9;
/** The bodies a Wildskin can wear. run: how fast in it. */
export const SHAPES = [{ name: '', run: 1 }, { name: 'Heavy beast', run: 1 }, { name: 'Swift hunter', run: 1.2 }, { name: 'Great bird', run: 1.35 }] as const, BEAST = 1, HUNTER = 2, BIRD = 3;
/** Blocking with magic. mana: what a hit worth all our health would cost. through: the share that still hurts, and bare: the share without mana. */
export const FIELD = { mana: 105, through: 0.15, bare: 0.6 };
/** Blocking with something that shoots. */
export const COUNTER = { loads: 3, reload: 150, heavy: 2, chip: 0.05, primed: 180 };
export { CHARGE } from './weapons.ts';
export const WAKE = { alone: 180, party: 1200, giveUp: 45 }, AID = 100, CALM = 360;
export const DODGE = { end: 17, i0: 1, i1: 12, speed: 11.5, cost: 24 }, LONG = { end: 23, i1: 17, speed: 13 };
/** The moves that stand in for a dodge or a block. i1: last tick in which nothing can hit. */
export const SLIDE = { end: 24, i1: 16, speed: 11.5, most: 70 }, BACK = { end: 18, i1: 13, speed: 12.5, mirror: 300 }, GLIDE = { rise: 16, air: 28, most: 110, speed: 6.4, leap: 9, drain: 30, swing: 9 }, BASH = { a: 5, b: 9, end: 26, cost: 16, speed: 9 };
/** How long the lift from a defensive move lasts, and one from a link in the tree. */
export const AFTER = 120, RELAY = 240;
/** Riding. up: ticks to get on. calm: ticks without a fight before that is possible. walk: speed without holding dodge. */
export const RIDE = { up: 22, calm: 120, walk: 6.2, lean: 4 };
export const steedOf = (p: Player) => p.steeds.find(s => s.i === p.mount) ?? null;
export const canRide = (p: Player) => !under(p.x) && !p.ride && p.act === 'idle' && !p.air && !p.land && p.calm >= RIDE.calm && steedOf(p) !== null && hasSaddle(p.mats);
/** What others see someone ride: 0 for nothing, else index in MOUNTS plus one, plus ten times the coat. */
export const rideLook = (p: Player) => { const s = p.ride || p.act === 'mount' ? steedOf(p) : null; return s ? s.m + 1 + s.c * 10 : 0; };
export const MOVE = { walk: 5.2, sprint: 8.2, drain: 14, regen: 22, recover: 30, radius: 0.28, lean: 9 };

export function newPlayer(id: number, name: string): Player {
  const a = arrivalAt(0, id);
  return { id, name, x: a.x, y: a.y, fx: 0, fy: 1, gait: 0, act: 'idle', t: 0, combo: 0, queued: false, held: 0, prev: 0, lean: 0, hop: null, winded: false, hp: 100, maxHp: 100, sta: 100, atk: 12, def: 10, b: newBuild(), arm: 0, mp: 100, maxMp: 100, cds: SKILLS.map(() => 0), spell: -1, casts: 0, want: -1, wantT: 0, rageT: 0, ult: 0, spring: 0, heat: 0, ward: 0, wardT: 0, answer: 0, last: -1, fresh: 0, lift: 0, air: 0, land: null, way: [0, 0], mirror: 0, after: 0, flow: 0, flowT: 0, next: 0, nextT: 0, foot: 0, relay: -1, relayT: 0, shape: 0, shapeT: 0, loads: COUNTER.loads, reload: 0, primed: 0, safe: 0, calm: 0, wake: WAKE.alone, aid: 0, past: 0, found: 1, ways: 1, coffers: 0, home: 0, bag: [], box: [], mats: noStuff().map((n, i) => i === CHARM0 ? 1 : n), nid: 1, pets: [], side: 0, vigor: 0, fall: 0, steeds: [], mount: 0, ride: 0, dry: null, story: newStory(), seq: -1 };
}
export const weaponOf = (p: Player): Weapon => WEAPONS[p.b.w[p.arm]], rankOf = (p: Player) => p.b.m[p.b.w[p.arm]];
/** Can we raise a guard now? Striking weapons need stamina, shooting ones a loaded shot. A force field always comes up. */
export const canBlock = (p: Player, least = 0) => { const way = weaponOf(p).way; return way === 'magic' || (way === 'shot' ? p.loads > 0 : p.sta > least); };
/** Has the weapon in hand been learned this far? */
export const knows = (p: Player, id: Weapon['id'], r: number) => weaponOf(p).id === id && rankOf(p) >= r;
export const rageWeapon = (w: Weapon) => w.way === 'strike' || w.id === 'gauntlets';
export function moveOf(p: Player): Move { const m = weaponOf(p).steps[p.combo] ?? weaponOf(p).steps[0], rage = p.rageT > 0 && rageWeapon(weaponOf(p)), k = statsOf(p.b).pace[p.b.w[p.arm]] * (rage ? 0.8 : 1); return k === 1 ? m : { ...m, end: rage ? Math.min(Math.round(m.end * k / 0.8), Math.max(m.b + 1, Math.round(m.end * k))) : Math.round(m.end * k) }; }
/** Takes on a new build. Health keeps its value, so changing skills never heals. */
export function become(p: Player, b: Build) { const s = statsOf(b); p.b = b; if (!rank(b, 'ragecrash')) p.rageT = 0; p.maxHp = s.hp; p.maxMp = s.mp; p.atk = s.atk; p.def = s.def; p.hp = Math.min(p.hp, s.hp); p.mp = Math.min(p.mp, s.mp); }
/** The echo crown makes every fourth spell free. */
export const echoes = (p: Player) => rank(p.b, 'echo') > 0 && p.casts % 4 === 3;
export const costOf = (p: Player, i: number) => SKILLS[i].art ? Math.round(SKILLS[i].spell!.mp * statsOf(p.b).cost) : echoes(p) ? 0 : Math.round(SKILLS[i].spell!.mp * statsOf(p.b).cost * (rules(p.b).has('twin') && p.last >= 0 && p.last !== SKILLS[i].el ? 0.5 : 1) * (p.b.c === 3 && p.flow >= COMBOS[3].flow[0] && rules(p.b).has('deep') ? 0.5 : 1));
/** With Blood Price a point of mana is worth this share of full health. */
const BLOOD = 0.0035;
const pays = (p: Player, i: number) => rules(p.b).has('blood') ? p.hp > costOf(p, i) * BLOOD * p.maxHp + 1 : p.mp >= costOf(p, i);
/** Ticks an attack is held before it is charged, and before it can be the ultimate. */
export const chargeOf = (p: Player): [charged: number, ultimate: number] => { const k = statsOf(p.b).charge, a = weaponOf(p).auto; return [Math.round((a ? AUTO.charge : CHARGE) * k), Math.round((a ? AUTO.ult : ULT_HOLD) * k)]; };
export const canCast = (p: Player, i: number) => i >= 0 && Boolean(SKILLS[i]?.spell) && p.b.t[i] > 0 && artWeapon(SKILLS[i], weaponOf(p)) && (!SKILLS[i].art || !p.shape || SKILLS[i].art === 'wildskin' && p.shape !== BIRD) && !p.cds[i] && pays(p, i);
const EVADE: Partial<Record<Act, [number, number]>> = { dodge: [DODGE.i0, DODGE.i1], tumble: [DODGE.i0, LONG.i1], slide: [1, SLIDE.i1], step: [1, BACK.i1], glide: [1, GLIDE.rise] };
export const evading = (p: Player) => p.act in EVADE;
/** Builds the combo by one. */
export function stir(p: Player, n = 1) { const k = COMBOS[p.b.c]; if (p.b.k < 0) return; p.flow = Math.min(k.flow[0], p.flow + n); p.flowT = k.flow[1]; }
/** Ground attacks pass beneath someone in the air. */
export const aloft = (p: Player) => p.air > 0;
/** Nothing reaches a swimmer either: there is no way to fight back there. */
export const invulnerable = (p: Player) => p.dry !== null || (p.act === 'spin' && (p.combo === 1 ? p.t < ULT.safe : weaponOf(p).id === 'knives' && p.t <= WEAPONS[3].charged.b)) || p.safe > 0 || p.act === 'down' || p.act === 'hop' || (evading(p) && p.t >= EVADE[p.act]![0] && (p.t <= EVADE[p.act]![1] || (aloft(p) && rules(p.b).has('ghost'))));
export function face(p: Player, x: number, y: number) { const l = Math.hypot(x, y); p.fx = x / l; p.fy = y / l; }
/** Puts a player at a waystone in a clean state. */
export const place = (p: Player, way: number) => moveTo(p, arrivalAt(way, p.id));
/** Sets a player down somewhere in a clean state. */
export function moveTo(p: Player, at: { x: number; y: number }) { Object.assign(p, at, { act: 'idle', t: 0, queued: false, held: 0, lean: 0, hop: null, gait: 0, fx: 0, fy: 1, aid: 0, safe: 60, air: 0, land: null, ride: 0, dry: null, shape: 0, shapeT: 0, rageT: 0 }); }

export function stepPlayer(w: World, p: Player, i: Input) {
  let btn = i.btn, press = i.btn & ~p.prev; const on = (b: number) => (btn & b) !== 0;
  let mx = i.mx / 100, my = i.my / 100; const raw = Math.hypot(mx, my), len = Math.min(1, raw);
  if (raw > 1) { mx /= raw; my /= raw; }                       // diagonals are not faster
  const was = p.held; p.t++; p.seq = i.seq; p.prev = i.btn; p.gait = 0; p.held = on(BTN.attack) ? p.held + 1 : 0;
  if (p.safe > 0) p.safe--; if (p.calm < 6000) p.calm++;
  const st = statsOf(p.b); if (p.act !== 'block' || weaponOf(p).way !== 'magic') p.mp = Math.min(p.maxMp, p.mp + st.regen * DT);   // a force field keeps mana from returning
  if (p.primed) p.primed--; if (p.loads < COUNTER.loads && p.act !== 'block' && ++p.reload >= COUNTER.reload * st.block) { p.loads++; p.reload = 0; } if (p.cds.some(Boolean)) p.cds = p.cds.map(n => n && n - 1);
  if (p.rageT > 0) p.rageT--; if (p.act === 'down' || p.ride) p.rageT = 0; if (p.ult) p.ult--; if (p.spring) p.spring--; if (p.heat) p.heat--; if (p.answer) p.answer--; if (p.fresh) p.fresh--; if (p.lift) p.lift--; if (p.wardT && !--p.wardT) p.ward = 0; if (p.wantT) p.wantT--;
  if (p.mirror) p.mirror--; if (p.after) p.after--; if (p.nextT) p.nextT--; if (p.flowT && !--p.flowT) { p.flow = 0; p.foot = 0; } if (p.relayT && !--p.relayT) p.relay = -1; if (p.shapeT && !--p.shapeT || p.act === 'down' || p.ride) p.shape = p.shapeT = 0;
  // Alone you wake soon. With friends near you can wait for help, or hold attack to give up.
  if (p.act === 'down') { if (p.t >= p.wake || (p.t > 60 && p.held > WAKE.giveUp)) { if (under(p.x)) moveTo(p, wakeAt(w.gates, p.id)); else place(p, p.home); p.hp = p.maxHp; p.mp = p.maxMp; p.sta = 100; p.loads = COUNTER.loads; p.winded = false; } return; }

  const hearth = st.rules.has('hearth'), load = WEIGHTS[weightOf(p.b.w[p.arm])], cost = DODGE.cost * st.dodge * load.roll; if (p.calm > (hearth ? CALM / 2 : CALM) && p.calm % 15 === 0 && p.hp < p.maxHp) p.hp = Math.min(p.maxHp, p.hp + Math.round(p.maxHp / (hearth ? 50 : 100)));
  const go = (a: Act) => { p.act = a; p.t = 0; p.lean = 0; };
  const special = specialOf(p.b.k), swing = (n: number) => {
    if (len > 0.2) face(p, mx, my); p.combo = n; p.queued = false; p.nextT = 0; go('swing');
    if (p.b.c === 2) { const foot = p.air ? 2 : 1; if (p.foot && p.foot !== foot) stir(p); p.foot = foot; }
    if (p.air) { p.air = Math.max(p.air, moveOf(p).end + 2); if (p.shape !== BIRD) p.sta = Math.max(0, p.sta - GLIDE.swing); }
  };
  if (p.air) {
    if (w.open(p.x, p.y, MOVE.radius, w.level(p.x, p.y))) p.land = [p.x, p.y, p.land![2]]; if (p.act === 'hurt' && p.air > 6) p.air = 6; p.after = 40;
    if (!--p.air) { if (p.shape === BIRD) p.shape = p.shapeT = 0; const l = p.land!; p.land = null; if (!w.open(p.x, p.y, MOVE.radius, w.level(p.x, p.y))) { p.hop = [p.x, p.y, l[0], l[1], 14]; go('hop'); } else if (p.act === 'glide') go('idle'); }
  } else if (p.land && p.act !== 'slide' && p.act !== 'hop') {   // stopped halfway under something: back out
    const l = p.land; p.land = null; if (!w.open(p.x, p.y, MOVE.radius, w.level(p.x, p.y))) { p.hop = [p.x, p.y, l[0], l[1], 14]; go('hop'); }
  }
  if (p.act === 'hop') {
    const [x0, y0, x1, y1, n] = p.hop!, k = Math.min(1, p.t / n); p.x = x0 + (x1 - x0) * k; p.y = y0 + (y1 - y0) * k;
    if (k >= 1) { p.hop = null; go('idle'); }
    return;
  }
  // Fighting is done on foot: reaching for a weapon or a spell gets you off, and the move goes ahead. In the water neither is possible.
  if (p.ride) {
    if (p.dry) { btn &= BTN.dodge | BTN.use; press &= btn; p.held = 0; }
    else if (press & BTN.ride && p.act === 'idle') { p.ride = 0; press &= ~BTN.ride; } else if (on(BTN.attack | BTN.block) || [0, 1, 2].some(k => press & BTN.s1 << k && canCast(p, p.b.s[k]))) p.ride = 0;
  } else if (press & BTN.ride && canRide(p)) go('mount');
  if (press & BTN.attack && (p.act === 'swing' || p.act === 'dodge' || p.act === 'tumble' || p.act === 'slide' || p.act === 'step' || p.act === 'bash')) p.queued = true;   // buffered press
  // A dodge cancels everything except being hurt: that is what makes the character feel responsive.
  if (press & BTN.dodge && !p.ride && p.act !== 'hurt' && !evading(p) && !p.air && p.sta >= cost) {
    if (special === 'step') { p.way = len > 0.2 ? [mx / len, my / len] : [-p.fx, -p.fy]; p.after = AFTER; if (!p.mirror) p.mirror = BACK.mirror; } else if (len > 0.2) face(p, mx, my);
    if (special === 'slide') { p.after = AFTER; p.land = [p.x, p.y, 0]; } if (special === 'glide') { p.air = GLIDE.air; p.land = [p.x, p.y, w.level(p.x, p.y)]; }
    p.sta -= cost; p.queued = false; go(special === 'step' || special === 'slide' || special === 'glide' ? special : special === 'long' ? 'tumble' : 'dodge');
  }

  for (const k of [0, 1, 2]) if (press & BTN.s1 << k) { p.want = p.b.s[k]; p.wantT = 14; }
  if (p.wantT && !p.air && canCast(p, p.want) && (p.act === 'idle' || p.act === 'block' || p.act === 'charge' || (p.act === 'swing' && p.t >= moveOf(p).b))) { if (len > 0.2) face(p, mx, my); p.spell = p.want; p.wantT = 0; p.queued = false; go('cast'); }
  if (press & BTN.swap && (p.act === 'idle' || p.act === 'block' || p.act === 'charge' || p.act === 'swing')) {
    if (p.b.c === 0 && p.act === 'swing') { p.next = (p.combo + 1) % 3; p.nextT = 60; stir(p); if (st.rules.has('deep')) p.mp = Math.min(p.maxMp, p.mp + 6); }
    p.arm = (p.arm + 1) % 3 as Player['arm']; p.queued = false; p.held = 0; if (st.rules.has('fresh')) p.fresh = 120; go(p.air ? 'glide' : 'idle'); if (p.air) p.t = GLIDE.most; }

  let vx = 0, vy = 0, sprint = false;
  switch (p.act) {
    case 'idle':
      if (press & BTN.attack || (on(BTN.attack) && weaponOf(p).auto)) { swing(p.nextT ? p.next : 0); break; }
      if (on(BTN.block) && canBlock(p, 5)) { go('block'); break; }
      if (p.ride) {                                            // holding dodge gallops; the animal does the work, so it costs no stamina
        if (len > 0.12) { face(p, mx, my); const fast = on(BTN.dodge) && len > 0.6, v = (fast ? MOVE.sprint * MOUNTS[p.ride - 1].run * st.ride : RIDE.walk) * st.run; p.gait = fast ? 2 : 1; vx = mx * v; vy = my * v; }
        break;
      }
      if (len > 0.12) {
        face(p, mx, my); sprint = on(BTN.dodge) && !p.winded && len > 0.6 && !st.rules.has('rooted'); p.gait = sprint ? 2 : 1;   // keep holding dodge to sprint
        const v = (sprint ? MOVE.sprint : MOVE.walk) * st.run * SHAPES[p.shape].run; vx = mx * v; vy = my * v;
      }
      break;
    case 'mount': if (press & BTN.attack) { swing(0); break; } if (on(BTN.block) && canBlock(p)) { go('block'); break; } if (p.t >= RIDE.up) { const s = steedOf(p); p.ride = s ? s.m + 1 : 0; go('idle'); } break;
    case 'swing': {
      const s = moveOf(p);
      if (weaponOf(p).auto) {                                  // fires while held, on the move; letting go after long enough looses the charged attack
        const [c, u] = chargeOf(p); if (len > 0.12) { face(p, mx, my); vx = mx * MOVE.walk * 0.5; vy = my * MOVE.walk * 0.5; p.gait = 1; }
        if (!on(BTN.attack) && was >= c) { p.combo = was >= u && rankOf(p) >= 30 && !p.ult ? 1 : 0; if (p.combo) p.ult = ULT_REST; p.queued = false; go('spin'); } else if (p.t >= s.end) { if (on(BTN.attack) || p.queued) swing((p.combo + 1) % 3); else go('idle'); }
        break;
      }
      if (p.t < s.b) { vx = p.fx * s.push * 0.6; vy = p.fy * s.push * 0.6; }
      if (p.queued && (p.combo < 2 || (p.b.c === 4 && !p.air)) && p.t >= Math.max(s.b, s.end - 7)) swing((p.combo + 1) % 3);
      else if (p.t >= s.end && p.air) { go('glide'); p.t = GLIDE.rise + 1; }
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
      if (p.t === CAST.at) { const i = p.spell; if (!canCast(p, i)) { go('idle'); break; } const c = costOf(p, i); if (st.rules.has('blood')) p.hp = Math.max(1, p.hp - Math.round(c * BLOOD * p.maxHp)); else p.mp -= c; p.cds = p.cds.map((n, k) => k === i ? Math.round(SKILLS[i].spell!.cd * st.cd * (SKILLS[i].id === 'deployturret' && st.rules.has('pair') ? 0.5 : 1)) : n);
        if (SKILLS[i].art) {
          if (SKILLS[i].id === 'ragecrash') p.rageT = Math.round(360 * fedOf(p.b, 'ragecrash'));
          if (SKILLS[i].id === 'shadowstrike' || SKILLS[i].id === 'unstoppablecharge') for (let d = 0; d < (SKILLS[i].id === 'unstoppablecharge' ? 16 : 12); d++) {
            const x = p.x + p.fx * 0.25, y = p.y + p.fy * 0.25;
            if (!w.open(x, y, MOVE.radius, w.level(p.x, p.y))) break;
            p.x = x; p.y = y;
          }
          break;
        }
        p.last = SKILLS[i].el; if (rank(p.b, 'heat')) p.heat = HEAT.time; if (st.rules.has('breath')) p.lift = 240; if (st.rules.has('gust')) p.sta = Math.min(100, p.sta + 15); }
      if (p.t >= CAST.end) go('idle');
      break;
    case 'block':
      if (len > 0.2) { vx = mx * MOVE.walk * 0.35; vy = my * MOVE.walk * 0.35; p.gait = 1; }
      if (special === 'brace' && press & BTN.attack && p.sta >= BASH.cost) { if (len > 0.2) face(p, mx, my); p.sta -= BASH.cost; p.queued = false; go('bash'); break; }
      if (!on(BTN.block) || !canBlock(p)) go('idle');
      break;
    case 'bash': if (p.t < BASH.b) { vx = p.fx * BASH.speed; vy = p.fy * BASH.speed; } if (p.t >= BASH.end) { if (p.queued) swing(0); else go('idle'); } break;
    case 'step': { const k = BACK.speed * (1 - 0.7 * p.t / BACK.end); vx = p.way[0] * k; vy = p.way[1] * k; if (p.t >= BACK.end) { if (p.queued) swing(0); else go('idle'); } break; }
    case 'slide': {                                            // keeps going while there is something overhead
      const k = SLIDE.speed * Math.max(0.45, 1 - 0.55 * p.t / SLIDE.end); vx = p.fx * k; vy = p.fy * k;
      if (p.t >= SLIDE.end && w.open(p.x, p.y, MOVE.radius, w.level(p.x, p.y))) { p.land = null; if (p.queued) swing(0); else go('idle'); vx = vy = 0; } else if (p.t >= SLIDE.most) { const l = p.land!; p.land = null; p.hop = [p.x, p.y, l[0], l[1], 14]; go('hop'); return; }
      break; }
    case 'glide':
      if (press & BTN.attack) { swing(0); break; }
      if (p.t <= GLIDE.rise) { vx = p.fx * GLIDE.leap; vy = p.fy * GLIDE.leap; break; }
      if (p.shape === BIRD) { if (len > 0.12) { face(p, mx, my); const v = MOVE.sprint * SHAPES[BIRD].run * st.run; vx = mx * v; vy = my * v; p.gait = 2; } break; }   // stays up for as long as the shape lasts
      if (len > 0.12) { face(p, mx, my); vx = mx * GLIDE.speed; vy = my * GLIDE.speed; } else { vx = p.fx * 2.2; vy = p.fy * 2.2; }
      if (on(BTN.dodge) && p.t < GLIDE.most && p.sta > 0) { p.air = Math.max(p.air, 9); p.sta = Math.max(0, p.sta - GLIDE.drain * (st.rules.has('deft') ? 0.5 : 1) * DT); } else p.air = Math.min(p.air, 10);
      break;
    case 'dodge': case 'tumble': { const D = p.act === 'tumble' ? LONG : DODGE, turn = rolls(p.b.k), k = D.speed * (1 - 0.6 * p.t / D.end); vx = p.fx * k; vy = p.fy * k; if (p.t >= D.end) { if (knows(p, 'sword', 20)) p.answer = 90; if (turn) { p.after = AFTER; if (p.queued && st.rules.has('deft')) p.sta = Math.min(100, p.sta + cost); } if (p.queued) swing(turn ? 2 : 0); else go('idle'); } break; }
    case 'hurt': if (p.t < 6) { vx = -p.fx * 4; vy = -p.fy * 4; } if (p.t >= 16) go('idle'); break;
  }
  if (sprint) { p.sta = Math.max(0, p.sta - MOVE.drain * DT); if (p.sta <= 0) p.winded = true; }
  else if ((p.act !== 'block' || weaponOf(p).way !== 'strike') && !evading(p) && !p.air) p.sta = Math.min(100, p.sta + MOVE.regen * st.sta * (p.act === 'swing' || p.act === 'charge' || p.act === 'spin' ? load.breath : 1) * DT);
  if (p.winded && p.sta >= MOVE.recover) p.winded = false;

  if (!vx && !vy) { p.lean = 0; return; }
  const x = p.x, y = p.y, parts = Math.ceil(Math.hypot(vx, vy) * DT / 0.21); for (let k = 0; k < parts; k++) if (p.air) w.soar(p, vx * DT / parts, vy * DT / parts, MOVE.radius, p.land![2]); else w.move(p, vx * DT / parts, vy * DT / parts, MOVE.radius, p.act === 'slide' ? PASS.slide : under(p.x) && (p.act === 'dodge' || p.act === 'tumble' || w.steamy(p.x, p.y)) ? PASS.roll : PASS.walk, p.ride === TOAD + 1);
  if (p.ride === TOAD + 1) { const wet = !w.open(p.x, p.y, MOVE.radius, w.level(p.x, p.y)); if (wet && !p.dry) p.dry = [x, y]; else if (!wet) p.dry = null; }
  // Pushing into a ledge for a moment hops down it. The short wait stops accidental falls.
  if (p.act === 'idle' && Math.hypot(p.x - x, p.y - y) < Math.hypot(vx, vy) * DT * 0.35) {
    if (++p.lean >= (p.ride ? RIDE.lean : MOVE.lean)) { const up = p.ride === HARE + 1 ? w.leap(p.x, p.y, p.fx, p.fy, MOVE.radius) : null, l = up ? { ...up, drop: 1 } : w.ledge(p.x, p.y, p.fx, p.fy, MOVE.radius); p.lean = 0; if (l) { p.hop = [p.x, p.y, l.x, l.y, 16 + Math.min(8, l.drop) * 2]; p.act = 'hop'; p.t = 0; p.gait = 0; } }
  } else p.lean = 0;
}
