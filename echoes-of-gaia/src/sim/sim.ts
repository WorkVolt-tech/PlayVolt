// Shared encounter state for one room: creatures, combat results, magic, discovery and waystones.
import { LANDMARKS } from './atlas.ts';
import { hash } from './noise.ts';
import { DAZE, FLINCH, ORB, SPEC, STEADY, TRAIL, committed, daze, kindOf, levelAt, newEnemy, notice, packAt, recover, remember, rouse, setMood, stepEnemy, type Enemy, type Mind } from './creatures.ts';
import { AID, BTN, DT, HZ, PARRY, WAKE, become, echoes, invulnerable, knows, moveOf, place, rankOf, stepPlayer, weaponOf, type Input, type Player } from './player.ts';
import { MASTERY, addEcho, addMastery, addXp, awake, born, dress, equip, grow, growth, killXp, learn, practiceBuild, prune, rank, respec, setSlot, statsOf, uproot, xpFrom, type Build } from './progress.ts';
import { BLOOM, CAST, HEAT, HOLD, KINDS, SKILLS, SPRING, WARD_TIME, affinity, bloom, briar, cinder, ring, shard, tow, ward, wisp, wisps } from './skills.ts';
import { BLEED, LANTERN, ULT, WEAPONS, weaponAt, type Charged, type Move, type Weapon } from './weapons.ts'; import type { Rule } from './tree.ts'; import { KIN } from './kin.ts';
import { CHUNK, waystoneAt, type World } from './world.ts';
export type EvKind = 'hit' | 'hurt' | 'block' | 'parry' | 'break' | 'kill' | 'mastery' | 'level' | 'echo' | 'awake' | 'down' | 'up' | 'found' | 'way' | 'alert' | 'daze' | 'freeze' | 'crash' | 'land' | 'pop' | 'cast' | 'blast' | 'heal' | 'ward' | 'spring';
/** n is an amount or an index, by the player who caused it, r a radius, el an element, weak 1 or -1 when a creature minds that element more or less. */
export interface Ev { k: EvKind; x: number; y: number; n: number; by: number; crit?: boolean; r?: number; el?: number; weak?: 1 | -1 }
/** A thrown orb. own is the player who sent it back, or -1. */
export interface Orb { id: number; x: number; y: number; vx: number; vy: number; t: number; atk: number; from: string; own: number }
export type BoltKind = 'arrow' | 'wave' | 'cinder' | 'shard' | 'wisp' | 'quarrel' | 'bullet' | 'shell' | 'mote' | 'spark' | 'lantern';
export const BOLTS: readonly BoltKind[] = ['arrow', 'wave', 'cinder', 'shard', 'wisp', 'quarrel', 'bullet', 'shell', 'mote', 'spark', 'lantern'];
/** How sharply each kind that seeks can turn in a tick. */
const SEEK: Partial<Record<BoltKind, number>> = { wisp: 0.13, mote: 0.1, spark: 0.08 };
/** Something a player sent flying. */
export interface Bolt { id: number; kind: BoltKind; own: number; x: number; y: number; vx: number; vy: number; life: number; r: number; power: number; /** Creatures it still passes through. */ pierce: number; done: Set<string>; how: How }
/** Everything about a hit besides its strength. weapon: index of the weapon that learns from it, or -1 for magic. */
export interface How { weapon?: number; el?: number; knock?: number; poise?: number; crit?: boolean; burn?: number; slow?: number; root?: number; chill?: boolean; leech?: number; /** Charged attack or ultimate. */ big?: boolean; /** A shell: how wide it bursts, and into how many more. */ burst?: number; split?: number; /** Damage beyond five tiles. */ far?: number; /** Doubled against the badly hurt. */ fell?: boolean; /** Radius of the bursts it leaves as it flies. */ wake?: number }
/** Somewhere that hurts, during one tick. Kept for a while so that each player is judged by what they saw. */
interface Harm { tick: number; x: number; y: number; r: number; atk: number; heavy: boolean; from: string; key: string; orb: number }
export const LAG_MAX = 24;                 // ticks of delay we will compensate for, about 0.4 s
export const REVIVE_RANGE = 1.7;
/** Looks of an area burst, sent as an index. */
export const BLASTS = ['slam', 'shock', 'fire', 'flame', 'briar', 'ice', 'dark', 'star', 'cut', 'arrows', 'crack', 'moon', 'fist', 'coil', 'lead', 'sun', 'spark'] as const; export type BlastLook = typeof BLASTS[number];
const DEF_K = 60;                          // DEF / (DEF + 60): defence helps, but nobody becomes immune
const MANA_PER_HIT = 3, SHARE = 20, BURN = 180;
export { type Enemy, type Mood } from './creatures.ts';
export { masteryNext } from './progress.ts';
export const damage = (atk: number, def: number, roll: number) => Math.max(1, Math.round(atk * DEF_K / (DEF_K + def) * (0.9 + roll * 0.2)));
export const USE_RANGE = 2.6;
/** Index of the waystone within reach of x,y, or -1. */
export const waystoneNear = (x: number, y: number) => LANDMARKS.findIndex((l, i) => { if (!l.way) return false; const w = waystoneAt(i); return Math.hypot(w.x - x, w.y - y) < USE_RANGE; });
const haven = (x: number, y: number) => LANDMARKS.some(l => Math.hypot(l.x - x, l.y - y) < l.r + 4);
export type Change = { c: 'learn'; i: number } | { c: 'slot'; slot: number; i: number } | { c: 'equip'; hand: number; weapon: number } | { c: 'respec' } | { c: 'born'; kin: number; style: number; tone: number } | { c: 'dress'; style: number; tone: number } | { c: 'grow'; path: number[] } | { c: 'prune'; id: number } | { c: 'uproot' };

export class Sim implements Mind {
  readonly world: World; tick = 0; players = new Map<number, Player>(); enemies = new Map<string, Enemy>(); orbs = new Map<number, Orb>(); bolts = new Map<number, Bolt>(); dead = new Map<string, number>(); events: Ev[] = [];
  /** How far in the past each player sees everyone else, in ticks. Set by the room. */ lag = new Map<number, number>();
  /** Practice: every creature has this level, and nothing is earned. */ practice = 0;
  private struck = new Map<number, Set<string>>(); private roll = 0; private harms: Harm[] = []; private taken = new Map<string, number>(); private judged = new Map<number, number>(); private turns = new Map<number, number>(); private nextOrb = 0; private later: { at: number; f: () => void }[] = []; private shots = new Map<number, number>();
  constructor(world: World) { this.world = world; }
  random() { return hash(this.world.seed, this.tick, ++this.roll & 1023, 77); }
  safe(p: Player) { return haven(p.x, p.y); }
  private say(k: EvKind, at: { x: number; y: number }, n = 0, by = -1, more: Partial<Ev> = {}) { this.events.push({ k, x: at.x, y: at.y, n, by, ...more }); }
  private after(ticks: number, f: () => void) { this.later.push({ at: this.tick + ticks, f }); }

  stepInput(id: number, i: Input) {
    const p = this.players.get(id); if (!p) return;
    const { act, combo, t, prev } = p; stepPlayer(this.world, p, i);
    if (p.act !== act || p.combo !== combo || p.t < t) this.struck.set(id, new Set());
    if (i.btn & ~prev & BTN.use) this.use(p); if (i.btn & BTN.use && p.act === 'idle') this.help(p);
    if (p.act === 'cast' && p.t === CAST.at) this.cast(p); this.strike(p);
  }
  private use(p: Player) {
    if (p.act !== 'idle') return; const w = waystoneNear(p.x, p.y); if (w < 0) return;
    p.ways |= 1 << w; p.home = w; p.hp = p.maxHp; p.mp = p.maxMp; this.say('way', p, w, p.id);
  }
  /** Holding use beside a fallen friend brings them back. Two helpers are twice as fast. */
  private help(p: Player) {
    for (const q of this.players.values()) if (q.act === 'down' && Math.hypot(q.x - p.x, q.y - p.y) < REVIVE_RANGE) {
      q.aid += 1; if (q.aid < AID) return;
      q.act = 'idle'; q.t = 0; q.aid = 0; q.hp = Math.round(q.maxHp * 0.4); q.safe = 90; this.say('up', q, q.id, p.id); return;
    }
  }
  /** Fast travel. The player must stand at a waystone and have attuned the target. */
  travel(id: number, to: number): boolean {
    const p = this.players.get(id); if (!p || p.act !== 'idle' || !Number.isInteger(to) || !LANDMARKS[to]?.way || !(p.ways & 1 << to) || waystoneNear(p.x, p.y) < 0) return false;
    place(p, to); p.home = to; return true;
  }
  /** Is something hunting nearby? */
  fighting(p: Player) { for (const e of this.enemies.values()) if (e.mood !== 'idle' && Math.hypot(e.x - p.x, e.y - p.y) < 10) return true; return false; }
  /** Way out for anyone who is stuck: back to the last waystone, but never as an escape from a fight. */
  recall(id: number): boolean { const p = this.players.get(id); if (!p || p.act !== 'idle' || this.fighting(p)) return false; place(p, p.home); return true; }
  /** Join a friend anywhere on the island. Not out of or into a fight, so it is no escape and no ambush. */
  meet(id: number, to: number): boolean {
    const p = this.players.get(id), q = this.players.get(to); if (!p || !q || p === q || p.act !== 'idle' || q.act === 'down' || q.act === 'hop' || this.fighting(p) || this.fighting(q)) return false;
    place(p, p.home); p.x = q.x; p.y = q.y; p.fx = q.fx; p.fy = q.fy; return true;
  }
  /** Learning, quick slots, weapons and starting the skills over. Every request is checked against the rules here. */
  change(id: number, c: Change): boolean {
    const p = this.players.get(id); if (!p || p.act === 'down') return false; let b: Build | null = null;
    if (c.c === 'learn') b = learn(p.b, c.i); else if (c.c === 'slot') b = setSlot(p.b, c.slot, c.i); else if (c.c === 'equip') { if (this.fighting(p)) return false; b = equip(p.b, c.hand, c.weapon); } else if (c.c === 'grow') b = grow(p.b, c.path);
    else if (c.c === 'born') { const first = p.b.k < 0; b = born(this.practice ? { ...p.b, k: -1, n: [] } : p.b, c.kin, c.style, c.tone); if (b && this.practice && first) b = { ...b, w: [...KIN[c.kin].start] }; if (b) { become(p, b); p.hp = p.maxHp; p.mp = p.maxMp; } }
    else if (this.practice || waystoneNear(p.x, p.y) >= 0) b = c.c === 'respec' ? respec(p.b) : c.c === 'uproot' ? uproot(p.b) : c.c === 'prune' ? prune(p.b, c.id) : c.c === 'dress' ? dress(p.b, c.style, c.tone) : null;
    if (!b) return false; become(p, b); if (c.c === 'equip' && p.act !== 'idle') { p.act = 'idle'; p.t = 0; } return true;
  }
  // ---- players hitting creatures
  /** Where this player saw a creature when they acted. */
  private seen(p: Player, e: Enemy): { x: number; y: number } { const lag = this.lag.get(p.id) ?? 0; if (!lag) return e; const k = (this.tick - lag + TRAIL) % TRAIL * 2; return { x: e.trail[k], y: e.trail[k + 1] }; }
  private level(a: { x: number; y: number }, b: { x: number; y: number }) { return Math.abs(this.world.level(a.x, a.y) - this.world.level(b.x, b.y)); }
  /** What a blow with this weapon carries besides damage. big: the third blow, a charged attack or an ultimate. */
  private edge(p: Player, weapon: number, knock: number, poise: number, big: boolean): How {
    const st = statsOf(p.b), el = WEAPONS[weapon].family === 'Channels' ? p.last : big ? st.imbue[weapon] : -1, how: How = { weapon, knock, poise, big: p.act === 'spin' }; if (el < 0) return how;
    return WEAPONS[weapon].family === 'Channels' ? { ...how, el, ...(big ? this.gift(p, el) : {}) } : { ...how, el, ...this.gift(p, el) };
  }
  private gift(p: Player, el: number): Partial<How> { return el === 0 ? { root: 40 } : el === 1 ? { burn: this.fire(p) } : el === 2 ? { slow: 120, chill: true } : { leech: 0.08 }; }
  private strike(p: Player) {
    if (p.act !== 'swing' && p.act !== 'spin') return; const wp = weaponOf(p), weapon = p.b.w[p.arm], spin = p.act === 'spin', big = spin || (p.combo === 2 && !wp.auto) || (Boolean(wp.auto) && p.held > 60 && p.combo === 2), st = statsOf(p.b);
    if (spin && p.combo === 1) { if (p.t === ULT.a) this.ultimate(p, weapon); return; }
    const s = spin ? wp.charged : moveOf(p), t = p.t; if (t < s.a || t > s.b) return; const how = this.edge(p, weapon, s.knock, s.poise, big), at = { x: p.x + p.fx * 1.1, y: p.y + p.fy * 1.1 }, r15 = rankOf(p) >= 15, first = t === s.a;
    if (wp.shot) { this.shoot(p, wp, s, how, spin, t - s.a); return; }
    if (spin && first) {
      if (wp.id === 'sword' && r15) this.bolt(p, 'wave', p.fx, p.fy, 13, 34, 1.6, { ...how, knock: 6, poise: 2 }, 99, 0.95);
      if (wp.id === 'hammer') { this.blast(p, at, s.reach, s.mul, how, 'slam', true); if (r15) this.after(22, () => this.blast(p, at, 3.6, 1.7, { ...how, knock: 9, poise: 4 }, 'shock')); return; }
      if (wp.id === 'greatsword') { this.blast(p, at, s.reach, s.mul, how, 'slam', true); this.crack(p, Math.atan2(p.fy, p.fx), r15 ? 9 : 5, 1.5, how); return; }
      if (wp.id === 'scythe' && r15) this.after(20, () => { if (p.act !== 'down') this.blast(p, p, s.reach, 1.4, { ...how, knock: 4 }, 'moon'); });
      if (wp.id === 'gauntlets' && r15) this.after(3, () => this.blast(p, p, 2.4, 1.2, { ...how, knock: 9, poise: 3 }, 'shock'));
    } else if (spin && (wp.id === 'hammer' || wp.id === 'greatsword')) return;
    const turns = !spin ? 1 : wp.id === 'whip' || (wp.id === 'axe' && r15) ? 3 : wp.id === 'axe' ? 2 : 1, lap = Math.floor((s.b - s.a + 1) / turns); if (turns > 1 && (t - s.a) % lap === 0 && (t - s.a) / lap < turns) this.struck.set(p.id, new Set());
    if (wp.id === 'whip') { if (spin) { how.slow = 90; if (r15) how.knock = -5; } else if (p.combo === 2 && rankOf(p) >= 20) how.root = Math.max(how.root ?? 0, 42); }
    const done = this.struck.get(p.id) ?? new Set<string>(), lag = this.lag.get(p.id) ?? 0, reach = s.reach * (spin ? st.area : 1); this.struck.set(p.id, done);
    const inside = (x: number, y: number, body: number) => { const dx = x - p.x, dy = y - p.y, d = Math.hypot(dx, dy) || 1e-6; return d <= reach + body && (d <= 0.6 || (dx * p.fx + dy * p.fy) / d >= s.arc); };
    for (const e of [...this.enemies.values()]) {
      const { x, y } = this.seen(p, e); if (done.has(e.id) || this.level(e, p) > 2 || !inside(x, y, 0.35)) continue;
      done.add(e.id); const dx = x - p.x, dy = y - p.y, d = Math.hypot(dx, dy) || 1, behind = dx * e.dx + dy * e.dy > 0.35 * d, k = knows(p, 'spear', 20) && d > s.reach * 0.68 ? 1.25 : knows(p, 'knives', 20) && behind ? 1.4 : 1;
      this.wound(e, p, s.mul * k, dx / d, dy / d, how);
      if (wp.id === 'gauntlets') { if (st.rules.has('flurry')) this.hasten(p, 9); if (rankOf(p) >= 20 && this.count(p) % 10 === 0) this.after(1, () => this.blast(p, p, 2.1, 0.9, { weapon, knock: 7, poise: 3 }, 'shock')); }
      if (spin && wp.id === 'knives' && r15) this.after(16, () => { if (this.enemies.has(e.id)) { this.say('blast', e, BLASTS.indexOf('cut'), p.id, { r: 0.9 }); this.wound(e, p, 1.3, 0, 0, { weapon, poise: 1, big: true }); } });
    }
    for (const o of this.orbs.values()) if (o.own < 0 && inside(o.x - o.vx * DT * lag, o.y - o.vy * DT * lag, 0.4)) this.pop(o);   // a blade can cut an orb out of the air
  }
  /** Counts a player's shots or punches, for whatever happens every so many of them. */
  private count(p: Player) { const n = (this.shots.get(p.id) ?? 0) + 1; this.shots.set(p.id, n); return n; }
  private hasten(p: Player, ticks: number) { if (p.cds.some(Boolean)) p.cds = p.cds.map(n => Math.max(0, n - ticks)); }
  /** Everything that fires. k counts ticks since the first shot of this attack. */
  private shoot(p: Player, wp: Weapon, s: Move | Charged, how: How, spin: boolean, k: number) {
    const st = statsOf(p.b), shot = wp.shot!, r = rankOf(p), tech = r >= 15, trait = r >= 20, face = Math.atan2(p.fy, p.fx), speed = shot.speed, life = Math.round(s.reach * st.fly / speed * HZ), base = (shot.pierce ?? 0) + (st.rules.has('through') && ['arrow', 'quarrel', 'bullet'].includes(shot.kind) ? 1 : 0), size = shot.kind === 'shell' ? 0.35 : shot.kind === 'mote' ? 0.5 : 0.45;
    const fire = (turn: number, more: Partial<How> = {}, pierce = base, mul = s.mul) => this.bolt(p, shot.kind, Math.cos(face + turn), Math.sin(face + turn), speed, life, mul, { ...how, ...more }, pierce, size);
    if (!spin) {
      const [n, gap] = shot.burst ?? [1, 1]; if (k % gap || k / gap >= n) return; const c = this.count(p);
      if (wp.id === 'bow') fire(0, { crit: trait && c % 4 === 0 }); else if (wp.id === 'pistol') fire(0, { crit: trait && c % 6 === 0 }); else if (wp.id === 'revolver') { const ghost = trait && c % 3 === 0; fire(0, {}, ghost ? 99 : base, s.mul * (ghost ? 1.3 : 1)); }
      else if (wp.id === 'repeater') fire((this.random() - 0.5) * 0.12, {}, base, s.mul * (trait && p.held > 60 ? 1.2 : 1)); else if (wp.id === 'rifle') fire(0, { crit: trait && k / gap === n - 1 }); else if (wp.id === 'cannon') fire(0, { burst: shot.blast, ...(trait ? { burn: this.fire(p) } : {}) }); else fire(0);
      return;
    }
    if (wp.id === 'pistol') { if (k === 0 || k === 7) fire(0, { crit: true }); if (k === 7 && tech) this.after(7, () => fire(0, { crit: true })); return; }
    if (wp.id === 'revolver') { if (k % 4 === 0 && k / 4 < 6) fire(tech ? 0 : (k / 4 % 2 ? 1 : -1) * 0.07, {}, base + (tech ? 1 : 0)); return; }
    if (wp.id === 'repeater') { if (tech || k % 2 === 0) fire((this.random() - 0.5) * 0.6); return; }
    if (k) return;
    if (wp.id === 'bow') for (const f of tech ? [-0.22, 0, 0.22] : [0]) fire(f, {}, 99);
    if (wp.id === 'crossbow') for (const f of [-0.14, 0, 0.14]) fire(f, {}, tech ? 99 : base);
    if (wp.id === 'rifle') fire(0, { far: tech ? 1.4 : 1 }, 4 + base);
    if (wp.id === 'cannon') fire(0, { burst: shot.blast, split: tech ? 5 : 3, ...(trait ? { burn: this.fire(p) } : {}) });
    if (wp.id === 'wand') { const n = tech ? 9 : 6; for (let i = 0; i < n; i++) fire((i - (n - 1) / 2) * 0.24); }
    if (wp.id === 'staff') {
      for (const b of this.bolts.values()) if (b.kind === 'lantern' && b.own === p.id) b.life = Math.min(b.life, 2); this.blast(p, p, 1.6, s.mul, how, 'spark');
      for (const side of tech ? [-0.8, 0.8] : [0]) { const id = this.nextOrb++, x = p.x + p.fx * 1.1 - p.fy * side, y = p.y + p.fy * 1.1 + p.fx * side; this.bolts.set(id, { id, kind: 'lantern', own: p.id, x, y, vx: 0, vy: 0, life: Math.round(LANTERN.time * (st.rules.has('vigil') ? 1.5 : 1)), r: 0, power: LANTERN.mul, pierce: 0, done: new Set(), how: { ...how, knock: 1, poise: 0.6, big: false } }); }
    }
  }
  /** A crack that runs along the ground and strikes each creature once. */
  private crack(p: Player, a: number, n: number, power: number, how: How) {
    const x = p.x, y = p.y, dx = Math.cos(a), dy = Math.sin(a), done = new Set<string>(); let open = true;
    for (let k = 2; k <= n + 1; k++) this.after(k * 2, () => { const at = { x: x + dx * k * 0.95, y: y + dy * k * 0.95 }; if (!open || this.level(at, { x, y }) > 2) { open = false; return; } this.say('blast', at, BLASTS.indexOf('crack'), p.id, { r: 0.9, ...(how.el === undefined ? {} : { el: how.el }) }); for (const e of [...this.enemies.values()]) if (!done.has(e.id) && this.level(e, at) <= 2 && Math.hypot(e.x - at.x, e.y - at.y) < 1.15 * statsOf(p.b).area) { done.add(e.id); this.wound(e, p, power, dx, dy, how); } });
  }
  /** Creatures around a point, nearest first. */
  private near(p: Player, at: { x: number; y: number }, r: number, max = 99) { return [...this.enemies.values()].map(e => { const q = this.seen(p, e); return { e, d: Math.hypot(q.x - at.x, q.y - at.y) }; }).filter(o => o.d <= r && this.level(o.e, at) <= 2).sort((a, b) => a.d - b.d).slice(0, max).map(o => o.e); }
  private ultimate(p: Player, weapon: number) {
    const id = WEAPONS[weapon].id, blow = (knock: number, poise: number): How => this.edge(p, weapon, knock, poise, true), up = () => p.act !== 'down' && this.players.has(p.id), ahead = (d: number) => ({ x: p.x + p.fx * d, y: p.y + p.fy * d }), here = () => ({ x: p.x, y: p.y });
    if (id === 'sword') { for (const k of [0, 13, 26]) this.after(k + 1, () => this.blast(p, p, 2.7, 2.4, blow(3, 3), 'cut')); this.after(38, () => { for (let k = 0; k < 8; k++) { const a = k / 8 * 6.283; this.bolt(p, 'wave', Math.cos(a), Math.sin(a), 13, 36, 2, blow(8, 3), 99, 0.95); } }); }
    if (id === 'spear') { const es = this.near(p, p, 9, 8); for (let k = 0; k < 8; k++) this.after(4 + k * 5, () => { const alive = es.filter(e => this.enemies.has(e.id)), e = alive[k % (alive.length || 1)], a = k * 2.4, at = e ? { x: e.x, y: e.y } : { x: p.x + Math.cos(a) * 3, y: p.y + Math.sin(a) * 3 }; this.blast(p, at, 1.2, 2, blow(4, 3), 'star'); }); }
    if (id === 'hammer') this.after(10, () => { const at = here(); this.blast(p, at, 4.8, 13, blow(14, 99), 'slam'); this.after(10, () => this.say('blast', at, BLASTS.indexOf('shock'), p.id, { r: 5.4 })); });
    if (id === 'knives') { const es = this.near(p, p, 7, 6); for (let k = 0; k < 9 && es.length; k++) this.after(1 + k * 5, () => { const alive = es.filter(e => this.enemies.has(e.id)), e = alive[k % (alive.length || 1)]; if (!e) return; this.say('blast', e, BLASTS.indexOf('cut'), p.id, { r: 1 }); this.wound(e, p, 1.9, 0, 0, blow(0, 2)); }); }
    if (id === 'bow') { const at = this.spot(p); for (let k = 0; k < 8; k++) this.after(4 + k * 10, () => this.blast(p, at, 2.8, 1.05, blow(1, 1.5), 'arrows')); }
    if (id === 'greatsword') { const a = Math.atan2(p.fy, p.fx); this.after(6, () => { this.blast(p, ahead(1), 2.4, 3.6, blow(12, 6), 'slam'); for (const f of [-0.7, -0.35, 0, 0.35, 0.7]) this.crack(p, a + f, 8, 2.8, blow(8, 4)); }); }
    if (id === 'axe') this.after(12, () => { const at = ahead(1.4); this.blast(p, at, 3.4, 9.2, { ...blow(13, 8), fell: true }, 'slam'); });
    if (id === 'scythe') for (const k of [4, 24]) this.after(k, () => { if (up()) this.blast(p, p, 4.4, 3.6, blow(k > 9 ? 9 : -7, 4), 'moon'); });
    if (id === 'gauntlets') { for (let k = 0; k < 16; k++) this.after(1 + k * 2, () => { if (up()) this.blast(p, ahead(1), 1.6, 0.42, blow(0, 0.6), 'fist'); }); this.after(38, () => { if (up()) this.blast(p, ahead(0.8), 2.6, 3, blow(15, 8), 'slam'); }); }
    if (id === 'whip') { const es = this.near(p, p, 7.5, 6); for (let k = 1; k <= 22; k++) this.after(k, () => { for (const e of es) { const dx = p.x - e.x, dy = p.y - e.y, d = Math.hypot(dx, dy); if (d > 1.1 && this.enemies.has(e.id)) this.world.move(e, dx / d * 0.24, dy / d * 0.24, 0.3); } }); this.say('blast', p, BLASTS.indexOf('coil'), p.id, { r: 5 }); this.after(26, () => this.blast(p, p, 2.6, 8.4, blow(2, 99), 'coil')); }
    if (id === 'crossbow') this.after(4, () => { if (up()) this.bolt(p, 'quarrel', p.fx, p.fy, 13, 54, 3.4, { ...blow(9, 4), wake: 1.9 }, 99, 0.9); });
    if (id === 'pistol') { const a = Math.atan2(p.fy, p.fx); for (let k = 0; k < 30; k++) this.after(1 + Math.floor(k * 1.5), () => { if (!up()) return; const es = k & 1 ? this.near(p, p, 7, 4) : [], e = es[(k >> 1) % (es.length || 1)], b = e ? Math.atan2(e.y - p.y, e.x - p.x) : a + k / 30 * 12.566; this.bolt(p, 'bullet', Math.cos(b), Math.sin(b), 24, 20, 0.8, blow(2, 0.8), 1, 0.6); }); }
    if (id === 'revolver' || id === 'rifle') { const n = id === 'rifle' ? 5 : 6; for (let k = 0; k < n; k++) this.after(2 + k * 7, () => { if (!up()) return; const es = this.near(p, p, id === 'rifle' ? 13 : 9, id === 'rifle' ? 5 : 1), e = es[k % (es.length || 1)], dx = e ? e.x - p.x : p.fx, dy = e ? e.y - p.y : p.fy, d = Math.hypot(dx, dy) || 1; this.bolt(p, 'bullet', dx / d, dy / d, 28, 28, id === 'rifle' ? 2.3 : 1.5, { ...blow(6, 2), crit: id === 'revolver' }, id === 'rifle' ? 5 : 1, 0.5); }); }
    if (id === 'repeater') { const at = this.spot(p); for (let k = 0; k < 14; k++) this.after(3 + k * 4, () => this.blast(p, at, 2.8, 0.72, blow(1, 0.9), 'lead')); }
    if (id === 'cannon') { const at = this.spot(p), a = Math.atan2(p.fy, p.fx); [[0, 0], [1.6, 0.8], [1.6, -0.8], [-1.4, 1.2], [-1.4, -1.2]].forEach(([f, s], k) => this.after(4 + k * 8, () => this.blast(p, { x: at.x + Math.cos(a) * f - Math.sin(a) * s, y: at.y + Math.sin(a) * f + Math.cos(a) * s }, 2.3, 2.3, { ...blow(8, 4), burn: this.fire(p) }, 'sun'))); }
    if (id === 'staff') { const a = Math.atan2(p.fy, p.fx); for (let k = 0; k < 14; k++) this.after(1 + k * 4, () => { const b = a + k * 2.4; if (up()) this.bolt(p, 'mote', Math.cos(b), Math.sin(b), 9, 100, 1.1, blow(3, 1.2), 0, 0.5); }); for (let k = 0; k < 4; k++) this.after(2 + k * 14, () => { for (const q of this.players.values()) if (Math.hypot(q.x - p.x, q.y - p.y) < 8) this.heal(q, q.maxHp * 0.05); }); }
    if (id === 'wand') { for (let k = 0; k < 32; k++) this.after(1 + Math.floor(k * 1.8), () => { const b = Math.atan2(p.fy, p.fx) + Math.sin(k * 1.7) * 0.5; if (up()) this.bolt(p, 'spark', Math.cos(b), Math.sin(b), 14, 40, 0.42, blow(1, 0.5), 0, 0.5); }); }
  }
  /** Where something falling from the sky should land: the nearest creature ahead, or the ground there. */
  private spot(p: Player) { const at = { x: p.x + p.fx * 5, y: p.y + p.fy * 5 }, t = this.near(p, at, 4, 1)[0]; return t ? { x: t.x, y: t.y } : at; }
  private bolt(p: Player, kind: BoltKind, dx: number, dy: number, speed: number, life: number, power: number, how: How, pierce = 0, r = 0.5) { const id = this.nextOrb++; this.bolts.set(id, { id, kind, own: p.id, x: p.x + dx * 0.5, y: p.y + dy * 0.5, vx: dx * speed, vy: dy * speed, life, r, power, pierce, done: new Set(), how }); }
  /** Strikes every creature in a circle at once. now: aimed by eye, so it is judged by what the player saw. */
  private blast(p: Player, at: { x: number; y: number }, r: number, power: number, how: How, look: BlastLook, now = false, skip?: Enemy) {
    r *= statsOf(p.b).area;
    this.say('blast', at, BLASTS.indexOf(look), p.id, { r, ...(how.el === undefined ? {} : { el: how.el }) }); if (!power) return;
    for (const e of [...this.enemies.values()]) { if (e === skip) continue; const q = now ? this.seen(p, e) : e, dx = q.x - at.x, dy = q.y - at.y, d = Math.hypot(dx, dy) || 1; if (d <= r + 0.3 && this.level(e, at) <= 2) this.wound(e, p, power, dx / d, dy / d, how); }
    for (const o of this.orbs.values()) if (o.own < 0 && Math.hypot(o.x - at.x, o.y - at.y) < r) this.pop(o);
  }
  // ---- magic
  private cast(p: Player) {
    const i = p.spell, s = SKILLS[i], twice = echoes(p); p.casts++; p.calm = Math.max(p.calm, 0); this.say('cast', p, i, p.id, { el: s.el }); this.work(p, s.id, p.b.t[i], s.el); if (twice) this.after(16, () => { if (p.act !== 'down') { this.say('cast', p, i, p.id, { el: s.el }); this.work(p, s.id, p.b.t[i], s.el); } });
  }
  private work(p: Player, id: string, r: number, el: number) {
    const fx = p.fx, fy = p.fy, x = p.x, y = p.y, a = Math.atan2(fy, fx);
    if (id === 'briar') { const done = new Set<string>(); for (let k = 1; k <= 6; k++) this.after(k * 3, () => { const at = { x: x + fx * k * 0.95, y: y + fy * k * 0.95 }; if (this.level(at, { x, y }) > 2) return; this.say('blast', at, BLASTS.indexOf('briar'), p.id, { r: 0.8, el }); for (const e of [...this.enemies.values()]) if (!done.has(e.id) && this.level(e, at) <= 2 && Math.hypot(e.x - at.x, e.y - at.y) < 1.15) { done.add(e.id); this.wound(e, p, briar(r), fx, fy, { el, poise: 2, root: HOLD(r) }); } }); }
    if (id === 'bloom') for (let k = 0; k < BLOOM.pulses; k++) this.after(1 + k * BLOOM.every, () => { if (!k) this.say('blast', { x, y }, -1, p.id, { r: BLOOM.r, el }); for (const q of this.players.values()) if (q.act !== 'down' && Math.hypot(q.x - x, q.y - y) < BLOOM.r + 0.3) this.heal(q, q.maxHp * bloom(r) * statsOf(p.b).spell / BLOOM.pulses); });
    if (id === 'cinder') this.bolt(p, 'cinder', fx, fy, 11, 44, cinder(r), { el, knock: 6, poise: 2, burn: this.fire(p) }, 0, 0.5);
    if (id === 'ring') this.blast(p, p, 2.9, ring(r), { el, knock: 13, poise: 3, burn: this.fire(p) }, 'flame', true);
    if (id === 'shard') for (const f of [-0.2, 0, 0.2]) this.bolt(p, 'shard', Math.cos(a + f), Math.sin(a + f), 14, 34, shard(r), { el, knock: 2, poise: 0.6, slow: 150, chill: true }, 0, 0.45);
    if (id === 'ward') { p.ward = Math.round(p.maxHp * ward(r) * statsOf(p.b).spell); p.wardT = WARD_TIME; this.say('ward', p, 1, p.id); }
    if (id === 'wisp') for (let k = 0; k < wisps(r); k++) { const b = a + (k - (wisps(r) - 1) / 2) * 0.9; this.bolt(p, 'wisp', Math.cos(b), Math.sin(b), 8.5, 90, wisp(r), { el, knock: 2, poise: 1, leech: rank(p.b, 'hunger') ? 0.1 + 0.1 * rank(p.b, 'hunger') : 0 }, 0, 0.5); }
    if (id === 'tow') { const t = this.near(p, { x: x + fx * 3.5, y: y + fy * 3.5 }, 3.2, 1)[0], at = t ? { x: t.x, y: t.y } : { x: x + fx * 3.5, y: y + fy * 3.5 }; this.say('blast', at, BLASTS.indexOf('dark'), p.id, { r: 3.6, el });
      for (let k = 1; k <= 30; k++) this.after(k, () => { for (const e of this.enemies.values()) { const dx = at.x - e.x, dy = at.y - e.y, d = Math.hypot(dx, dy); if (d > 3.8 || d < 0.4 || this.level(e, at) > 2 || e.mood === 'lunge') continue; const v = 5 * (SPEC[e.kind].heavy ? 0.5 : 1) * DT; this.world.move(e, dx / d * v, dy / d * v, 0.3); e.slow = Math.max(e.slow, 20); } });
      this.after(34, () => this.blast(p, at, 2.2, tow(r), { el, knock: 0, poise: 3 }, 'dark')); }
  }
  /** Burn damage each half second, before a creature's defence. */
  private fire(p: Player) { const st = statsOf(p.b); return p.atk * 0.28 * st.spell * st.el[1] * (1 + 0.25 * rank(p.b, 'wildfire')); }
  private heal(p: Player, n: number, passed = false) { if (p.act === 'down') return; const st = statsOf(p.b); if (!passed) { n *= st.heal; if (st.rules.has('shared')) for (const q of this.players.values()) if (q !== p && Math.hypot(q.x - p.x, q.y - p.y) < 6) this.heal(q, n, true); } if (p.hp >= p.maxHp) return; const was = p.hp; p.hp = Math.min(p.maxHp, p.hp + Math.max(1, Math.round(n))); this.say('heal', p, p.hp - was, p.id); }
  private freeze(e: Enemy, by: number) { if (this.tick < e.thaw) return; this.forget(e.id); daze(e, 75); e.ice = 75; e.chill = 0; e.thaw = this.tick + 360; this.say('freeze', e, 0, by); }

  /** power is a multiple of the player's attack. */
  private wound(e: Enemy, p: Player, power: number, dx: number, dy: number, how: How) {
    if (!this.enemies.has(e.id)) return; const w = how.weapon ?? -1, id = w < 0 ? '' : WEAPONS[w].id, el = how.el ?? -1, st = statsOf(p.b), rule = (r: Rule) => st.rules.has(r), dazed = e.mood === 'stun', heavy = SPEC[e.kind].heavy, knock = how.knock ?? 0, life = e.hp / e.maxHp, gap = Math.hypot(e.x - p.x, e.y - p.y);
    const bond = Math.max(w < 0 ? 0 : 1, affinity(el, e.kind));                                // a weapon that carries an element is never shrugged off
    let k = power * p.atk * bond * (el < 0 ? 1 : st.el[el]) * (dazed ? 1.5 * (rule('open') ? 1.2 : 1) : 1); if (e.root) k *= 1 + 0.1 * rank(p.b, 'growth'); if (e.slow || e.ice) k *= 1 + 0.08 * rank(p.b, 'brittle');
    if (w < 0) k *= st.spell * (knows(p, 'staff', 20) ? 1.15 : 1);
    else {
      let more = st.dmg[w] + (p.heat ? HEAT.dmg : 0) + (p.lift ? 0.15 : 0); if (p.fresh) { more += 0.4; p.fresh = 0; } if (rule('kindled') && e.burn) more += 0.15; if (rule('hex') && (e.burn || e.cut || e.slow || e.root || e.ice)) more += 0.18;
      if (id === 'greatsword' && p.b.m[w] >= 20 && life > 0.7) more += 0.25; if (id === 'revolver' && rule('lastword') && life < 0.35) more += 0.3; if (id === 'rifle' && rule('farsight') && gap > 5) more += 0.25; if (id === 'crossbow' && rule('heavydraw') && dazed) more += 0.2;
      k *= more * (rule('avalanche') ? how.big ? 1.4 : 0.85 : 1) * (how.far && gap > 5 ? how.far : 1) * (how.fell && life < 0.5 ? 2 : 1);
    }
    const answer = id === 'sword' && p.answer > 0; if (answer) p.answer = 0; const crit = !(w >= 0 && rule('sure')) && (how.crit || answer || (w >= 0 && e.ice > 0 && rule('snap')) || this.random() < (w >= 0 ? st.crit[w] : 0.05)); if (!crit && rule('gambler')) k *= 0.8;
    const n = damage(k * (crit ? w >= 0 ? st.critMul[w] : 1.5 : 1), e.def, this.random());
    p.calm = 0; e.hit = 8; e.last = this.tick; e.poise -= (how.poise ?? 1) * st.poise * (id === 'crossbow' && rule('heavydraw') ? 1.4 : 1); e.hp -= n; this.say('hit', e, n, p.id, { ...(crit || dazed ? { crit: true } : {}), ...(el >= 0 ? { el } : {}), ...(bond > 1 ? { weak: 1 } : bond < 1 ? { weak: -1 } : {}) });
    if (w >= 0) { p.mp = Math.min(p.maxMp, p.mp + MANA_PER_HIT + (id === 'wand' && rule('overflow') ? 2 : 0)); if (!this.practice) this.master(p, w, MASTERY.hit); if (crit && rule('hungry')) this.hasten(p, 24); if (e.root && rule('green')) this.heal(p, p.maxHp * 0.01); } if (how.leech) this.heal(p, n * how.leech);
    if (how.burn) { e.burn = BURN; e.burnBy = p.id; e.burnDmg = Math.max(e.burnDmg, how.burn * bond); } if (how.slow) e.slow = Math.max(e.slow, how.slow); if (how.root) e.root = Math.max(e.root, how.root * (heavy ? 0.6 : 1));
    if (id === 'axe' && (p.b.m[w] >= 20 || rule('deepcut'))) { e.cut = BLEED.time; e.cutBy = p.id; e.cutDmg = Math.max(e.cutDmg, p.atk * st.dmg[w] * BLEED.mul * (rule('deepcut') ? 1.6 : 1)); }
    if (e.hp <= 0) { this.defeat(e, p, w); return; }
    if (e.mood === 'idle') { notice(this, e, p.id); rouse(this, e, p.id); } e.foe = p.id; e.home = false;
    if (how.chill && ++e.chill >= 3 && !dazed) this.freeze(e, p.id);
    // A committed attack keeps its promise: only breaking its poise, or a big hit on something light, stops it.
    if (!dazed && e.mood !== 'stun' && e.poise <= 0) { this.forget(e.id); daze(e); this.say('daze', e, 0, p.id); } else if (e.mood !== 'stun' && (knock > 5 ? !heavy || !committed(e) : this.tick >= e.steady && !committed(e)) && e.mood !== 'lunge') { if (this.tick >= e.steady) e.steady = this.tick + STEADY; setMood(e, 'flinch', FLINCH); }
    if (!dazed) e.cd = Math.min(e.cd, 14);                                                    // being hit makes it answer, so mashing is risky
    if (!committed(e) && knock && !e.root) { const v = knock * (heavy ? 0.45 : 1); e.kx = dx * v; e.ky = dy * v; }
  }
  private master(p: Player, w: number, n: number) { const was = p.b.m[w], b = addMastery(p.b, w, Math.floor(n * statsOf(p.b).mastery + this.random() * (statsOf(p.b).mastery > 1 ? 1 : 0))); if (b === p.b) return; become(p, b); if (b.m[w] > was) this.say('mastery', p, w * 100 + b.m[w], p.id); }
  private learnFrom(p: Player, xp: number) { const was = p.b.lv, b = addXp(p.b, xp); if (b === p.b) return; become(p, b); if (b.lv > was) { p.hp = p.maxHp; p.mp = p.maxMp; this.say('level', p, b.lv, p.id); } }
  private defeat(e: Enemy, by: Player, w: number) {
    this.forget(e.id); this.enemies.delete(e.id); this.dead.set(e.id, this.tick + 60 * HZ); this.say('kill', e, KINDS.indexOf(e.kind), by.id);
    if (e.burn && rank(by.b, 'wildfire')) for (const o of this.near(by, e, 3, 2)) { o.burn = BURN; o.burnBy = by.id; o.burnDmg = Math.max(o.burnDmg, e.burnDmg); this.say('blast', o, BLASTS.indexOf('fire'), by.id, { r: 0.8, el: 1 }); }
    if (w === weaponAt('scythe')) { if (by.b.m[w] >= 20) this.heal(by, by.maxHp * 0.04); if (statsOf(by.b).rules.has('glean')) by.mp = Math.min(by.maxMp, by.mp + 12); }
    if (this.practice) return;
    for (const q of this.players.values()) if (Math.hypot(q.x - e.x, q.y - e.y) < SHARE) {     // nearby friends learn from it too
      if (q !== by || w >= 0) this.master(q, q === by ? w : q.b.w[q.arm], MASTERY.kill); this.learnFrom(q, xpFrom(e.lv, q.b.lv));
      const el = KINDS.indexOf(e.kind), b = addEcho(q.b, el); if (b !== q.b) { become(q, b); this.say(awake(b, el) ? 'awake' : 'echo', q, b.e[el], q.id, { el }); }
    }
  }
  // ---- creatures hitting players
  /** A player is never swarmed: at most two attackers at once, and never two starting together. */
  turn(e: Enemy) {
    let busy = 0; for (const o of this.enemies.values()) if (o.foe === e.foe && committed(o)) busy++;
    if (busy >= 2 || this.tick - (this.turns.get(e.foe) ?? -99) < 34) return false; this.turns.set(e.foe, this.tick); return true;
  }
  harm(e: Enemy, r: number) { this.harms.push({ tick: this.tick, x: e.x, y: e.y, r, atk: e.atk, heavy: SPEC[e.kind].heavy, from: e.id, key: e.id + '#' + e.n, orb: -1 }); }
  tell(k: 'alert' | 'crash' | 'land', e: Enemy) { this.say(k, e); }
  orb(e: Enemy) { const id = this.nextOrb++; this.orbs.set(id, { id, x: e.x + e.dx * 0.6, y: e.y + e.dy * 0.6, vx: e.dx * ORB.speed, vy: e.dy * ORB.speed, t: 0, atk: e.atk, from: e.id, own: -1 }); }
  private pop(o: Orb) { this.orbs.delete(o.id); this.harms = this.harms.filter(h => h.orb !== o.id); this.say('pop', o, 0, o.own); }
  /** Cancels an attack that was stopped, including parts a delayed player has not seen yet. */
  private forget(id: string) { this.harms = this.harms.filter(h => h.from !== id || h.orb >= 0); }
  /** Moves something through the air. False when it hits a wall. */
  private fly(o: { x: number; y: number; vx: number; vy: number }) { const lvl = this.world.level(o.x, o.y), x = o.x + o.vx * DT, y = o.y + o.vy * DT; if (this.world.level(x, y) - lvl >= 2 || !this.world.clear(x, y, 0.1)) return false; o.x = x; o.y = y; return true; }
  private stepOrbs() {
    for (const o of [...this.orbs.values()]) {
      if (++o.t > ORB.life || !this.fly(o)) { this.orbs.delete(o.id); this.say('pop', o); continue; } const { x, y } = o;
      if (o.own < 0) { this.harms.push({ tick: this.tick, x, y, r: SPEC.fen.r + 0.15, atk: o.atk, heavy: false, from: o.from, key: 'o' + o.id, orb: o.id }); continue; }
      const p = this.players.get(o.own), v = Math.hypot(o.vx, o.vy); for (const e of this.enemies.values()) if (Math.hypot(e.x - x, e.y - y) < 0.8) { if (p) this.wound(e, p, o.atk * 1.6 / p.atk, o.vx / v, o.vy / v, { knock: 9, poise: 4 }); this.pop(o); break; }
    }
  }
  private stepBolts() {
    for (const b of [...this.bolts.values()]) {
      const p = this.players.get(b.own); if (!p) { this.bolts.delete(b.id); continue; } const v = Math.hypot(b.vx, b.vy);
      if (b.kind === 'lantern') { if (--b.life <= 0 || p.act === 'down') { this.bolts.delete(b.id); this.say('blast', b, -2, b.own, { r: 0.4 }); continue; } if (b.life % (statsOf(p.b).rules.has('vigil') ? 26 : LANTERN.every) === 0) { const e = [...this.enemies.values()].filter(e => this.level(e, b) <= 2).map(e => ({ e, d: Math.hypot(e.x - b.x, e.y - b.y) })).filter(o => o.d < LANTERN.reach).sort((a, c) => a.d - c.d)[0]; if (e) { const id = this.nextOrb++, dx = (e.e.x - b.x) / (e.d || 1), dy = (e.e.y - b.y) / (e.d || 1); this.bolts.set(id, { id, kind: 'mote', own: b.own, x: b.x, y: b.y, vx: dx * 9, vy: dy * 9, life: 60, r: 0.5, power: b.power, pierce: 0, done: new Set(), how: { ...b.how, ...(p.last >= 0 ? { el: p.last } : {}) } }); } } continue; }
      const end = () => {
        this.bolts.delete(b.id); const { burst, split, ...rest } = b.how;
        if (b.kind === 'cinder') this.blast(p, b, 1.5, b.power, b.how, 'fire');
        else if (burst) { this.blast(p, b, burst * (statsOf(p.b).rules.has('wideshell') ? 1.25 : 1), b.power, rest, 'fire'); if (split) for (let k = 0; k < split; k++) { const a = Math.atan2(b.vy, b.vx) + k / split * 6.283; this.after(9 + k * 2, () => this.blast(p, { x: b.x + Math.cos(a) * 1.5, y: b.y + Math.sin(a) * 1.5 }, burst * 0.8, b.power * 0.45, { ...rest, knock: 4, poise: 1.5 }, 'fire')); } }
        else this.say('blast', b, b.kind === 'shard' ? BLASTS.indexOf('ice') : -2, b.own, { r: 0.4 });
      };
      const turn = SEEK[b.kind]; if (turn) { let t: Enemy | null = null, bd = 7; for (const e of this.enemies.values()) { const d = Math.hypot(e.x - b.x, e.y - b.y); if (d < bd && !b.done.has(e.id)) { bd = d; t = e; } } if (t) { const a = Math.atan2(b.vy, b.vx); let d = Math.atan2(t.y - b.y, t.x - b.x) - a; d -= Math.round(d / 6.2832) * 6.2832; const n = a + Math.max(-turn, Math.min(turn, d)); b.vx = Math.cos(n) * v; b.vy = Math.sin(n) * v; } }
      if (--b.life <= 0 || !this.fly(b)) { end(); continue; }
      if (b.how.wake && b.life % 6 === 0) this.blast(p, b, b.how.wake, 1.3, { weapon: b.how.weapon, knock: 5, poise: 2, big: true }, 'shock');
      for (const o of this.orbs.values()) if (o.own < 0 && Math.hypot(o.x - b.x, o.y - b.y) < b.r + 0.3) this.pop(o);
      for (const e of [...this.enemies.values()]) if (!b.done.has(e.id) && Math.hypot(e.x - b.x, e.y - b.y) < b.r + 0.3) {
        b.done.add(e.id); if (b.kind === 'cinder' || b.how.burst) { end(); break; } this.wound(e, p, b.power, b.vx / v, b.vy / v, b.how); const w = b.how.weapon ?? -1, trait = w >= 0 && p.b.m[w] >= 20;
        if (b.kind === 'quarrel' && trait && !b.how.wake) this.blast(p, e, 1.4, b.power * 0.35, { weapon: w, knock: 3, poise: 1 }, 'spark', false, e);
        if (b.kind === 'spark' && trait) { const o = this.near(p, e, 3.6, 3).find(q => !b.done.has(q.id)); if (o) { this.say('blast', o, BLASTS.indexOf('spark'), p.id, { r: 0.6, ...(b.how.el === undefined ? {} : { el: b.how.el }) }); this.wound(o, p, b.power * 0.6, 0, 0, b.how); } }
        if (b.pierce-- <= 0) { end(); break; }
      }
    }
  }
  private stepBurns() {
    for (const e of [...this.enemies.values()]) if (e.cut) { e.cut--; if (e.cut % 30) continue; const p = this.players.get(e.cutBy); if (!p) { e.cut = 0; continue; } const n = damage(e.cutDmg, e.def, 0.5); e.hp -= n; this.say('hit', e, n, -1); if (e.hp <= 0) this.defeat(e, p, weaponAt('axe')); else if (!e.cut) e.cutDmg = 0; }
    for (const e of [...this.enemies.values()]) if (e.burn) { e.burn--; if (e.burn % 30) continue; const p = this.players.get(e.burnBy); if (!p) { e.burn = 0; continue; } const n = damage(e.burnDmg, e.def, 0.5); e.hp -= n; this.say('hit', e, n, -1, { el: 1 }); if (e.hp <= 0) this.defeat(e, p, -1); else if (!e.burn) e.burnDmg = 0; }
  }
  /** Each player is tested against what was dangerous at the moment they were looking at. */
  private judge() {
    const oldest = this.tick - LAG_MAX - 4; if (this.harms.length && this.harms[0].tick < oldest) this.harms = this.harms.filter(h => h.tick >= oldest);
    for (const p of this.players.values()) {
      const upto = this.tick - (this.lag.get(p.id) ?? 0), from = Math.max(this.judged.get(p.id) ?? upto - 1, upto - 6); if (upto <= from) continue; this.judged.set(p.id, upto);
      if (invulnerable(p) || haven(p.x, p.y)) continue;
      for (const h of [...this.harms]) {
        if (h.tick <= from || h.tick > upto || Math.hypot(p.x - h.x, p.y - h.y) >= h.r || Math.abs(this.world.level(p.x, p.y) - this.world.level(h.x, h.y)) > 2) continue;
        const key = h.key + '/' + p.id; if (this.taken.has(key) || !this.harms.includes(h)) continue; this.taken.set(key, this.tick); this.contact(h, p); break;
      }
    }
    if (this.tick % 120 === 0) for (const [k, t] of this.taken) if (this.tick - t > 180) this.taken.delete(k);
  }
  /** Deep Winter: ice bursts from the player. */
  private winter(p: Player) { if (!rank(p.b, 'winter')) return; this.say('blast', p, BLASTS.indexOf('ice'), p.id, { r: 2.6, el: 2 }); for (const e of this.near(p, p, 2.8)) this.freeze(e, p.id); }
  private contact(h: Harm, p: Player) {
    const e = this.enemies.get(h.from), o = this.orbs.get(h.orb), dx = h.x - p.x, dy = h.y - p.y, l = Math.hypot(dx, dy) || 1, ax = o ? -o.vx / ORB.speed : dx / l, ay = o ? -o.vy / ORB.speed : dy / l; p.calm = 0;
    const stop = (k: number) => { if (h.orb >= 0) { if (o) this.pop(o); } else if (e && e.mood !== 'stun') { this.forget(e.id); recover(this, e); e.kx = ax * k; e.ky = ay * k; } };
    const st = statsOf(p.b), rule = (r: Rule) => st.rules.has(r), busy = p.act === 'swing' || p.act === 'charge' || p.act === 'spin';
    if (p.act === 'block' && ax * p.fx + ay * p.fy > -0.1) {
      if (rule('guard')) p.answer = 90;
      if (p.t <= PARRY + (rule('unbroken') ? 3 : 0)) {
        this.say('parry', p, 0, p.id); if (rule('cold') && p.ward < p.maxHp * 0.12) { p.ward = Math.round(p.maxHp * 0.12); p.wardT = WARD_TIME; this.say('ward', p, 1, p.id); }
        if (h.orb >= 0) { if (o) { this.harms = this.harms.filter(q => q.orb !== o.id); Object.assign(o, { x: p.x + p.fx * 0.5, y: p.y + p.fy * 0.5, vx: p.fx * ORB.speed * 1.6, vy: p.fy * ORB.speed * 1.6, t: 0, own: p.id }); } }
        else if (e) { this.forget(e.id); daze(e, DAZE); e.kx = ax * 8; e.ky = ay * 8; this.say('daze', e, 0, p.id); } this.winter(p); return;
      }
      p.sta = Math.max(0, p.sta - (h.heavy ? 42 : 26) * st.block); stop(4);
      if (p.sta > 0) { const n = Math.max(1, Math.round(p.maxHp * 0.03)); p.hp = Math.max(1, p.hp - n); this.say('block', p, n, p.id); return; }
      this.say('break', p, 0, p.id);                                                          // out of stamina: the guard gives way
    } else if (!h.heavy) stop(0);                                                             // heavy rolls carry on through
    let n = Math.max(1, Math.round(damage(h.atk, p.def, this.random()) * st.hurt * (busy && rule('stone') ? 0.85 : 1)));
    if (rule('keeper')) { const took = Math.min(Math.floor(p.mp), Math.round(n / 3)); p.mp -= took; n -= took; }
    if (p.ward > 0) { const took = Math.min(p.ward, n); p.ward -= took; n -= took; this.say('ward', p, p.ward > 0 ? 2 : 0, p.id); if (p.ward <= 0) { p.wardT = 0; this.winter(p); } if (n <= 0) { p.safe = 20; return; } }
    p.hp -= n; p.safe = 50; this.say('hurt', p, n, p.id);
    if (p.hp <= 0 && rank(p.b, 'spring') && !p.spring) { p.hp = Math.round(p.maxHp * 0.3); p.spring = SPRING; p.safe = 90; this.say('spring', p, 0, p.id); }
    if (p.hp > 0 && (rule('rooted') || (busy && knows(p, 'hammer', 20)))) return;
    p.act = 'hurt'; p.t = 0; p.queued = false; p.fx = ax; p.fy = ay;
    if (p.hp <= 0) { p.hp = 0; p.act = 'down'; p.t = 0; p.aid = 0; p.wake = this.friend(p) ? WAKE.party : WAKE.alone; this.say('down', p, 0, p.id); }
  }
  /** Is anyone still standing who could come and help? */
  private friend(p: Player) { for (const q of this.players.values()) if (q !== p && q.act !== 'down' && Math.hypot(q.x - p.x, q.y - p.y) < 30) return true; return false; }
  /** World step: discovery, spawning, creatures, damage. Call once a tick, after player inputs. */
  step() {
    this.tick++; this.roll = 0;
    if (this.tick % 10 === 0) for (const p of this.players.values()) {
      LANDMARKS.forEach((l, i) => { if (!(p.found & 1 << i) && Math.hypot(l.x - p.x, l.y - p.y) < l.r + 3) { p.found |= 1 << i; this.say('found', p, i, p.id); if (!this.practice) this.learnFrom(p, killXp(levelAt(l.x, l.y)) * 3); } });
      if (p.act === 'down') { if (!this.friend(p)) p.wake = Math.min(p.wake, Math.max(WAKE.alone, p.t + 60)); p.aid = Math.max(0, p.aid - 2); }
    }
    if (this.tick % 15 === 1) this.population();
    if (this.later.length) { const due = this.later.filter(l => l.at <= this.tick); if (due.length) { this.later = this.later.filter(l => l.at > this.tick); for (const l of due) l.f(); } }
    for (const e of [...this.enemies.values()]) { stepEnemy(this, e); remember(e, this.tick); }
    this.stepBurns(); this.stepBolts(); this.stepOrbs(); this.judge();
  }
  private population() {
    for (const [k, t] of this.dead) if (t <= this.tick) this.dead.delete(k);
    const ps = [...this.players.values()], s = this.world.seed;
    for (const e of this.enemies.values()) if (!ps.some(p => Math.hypot(p.x - e.x, p.y - e.y) < 40)) this.enemies.delete(e.id);
    for (const p of ps) { const cx = Math.floor(p.x / CHUNK), cy = Math.floor(p.y / CHUNK), party = ps.filter(q => Math.hypot(q.x - p.x, q.y - p.y) < 30).length;
      for (let j = cy - 1; j <= cy + 1; j++) for (let i = cx - 1; i <= cx + 1; i++) packAt(s, i, j, party).forEach(({ x, y }, n) => {
        const id = i + ',' + j + ',' + n; if (this.enemies.has(id) || this.dead.has(id) || haven(x, y) || ps.some(q => Math.hypot(q.x - x, q.y - y) < 11) || !this.world.open(x, y, 0.4, this.world.level(x, y))) return;
        this.enemies.set(id, newEnemy(id, kindOf(this.world, id), x, y, this.practice || levelAt(x, y)));
      }); }
  }
}
export { practiceBuild, growth };
