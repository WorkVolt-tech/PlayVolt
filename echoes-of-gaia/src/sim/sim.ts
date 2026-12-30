// Shared encounter state for one room: creatures, combat results, magic, discovery and waystones.
import { LANDMARKS } from './atlas.ts';
import { hash } from './noise.ts';
import { DAZE, FLINCH, ORB, SPEC, STEADY, TRAIL, committed, daze, kindOf, levelAt, newEnemy, notice, packAt, recover, remember, rouse, setMood, stepEnemy, type Enemy, type Mind } from './creatures.ts';
import { AID, BTN, DT, HZ, PARRY, WAKE, become, echoes, invulnerable, knows, moveOf, place, rankOf, stepPlayer, weaponOf, type Input, type Player } from './player.ts';
import { MASTERY, addEcho, addMastery, addXp, awake, equip, growth, killXp, learn, practiceBuild, rank, respec, setSlot, statsOf, xpFrom, type Build } from './progress.ts';
import { BLOOM, CAST, HEAT, HOLD, KINDS, SKILLS, SPRING, WARD_TIME, affinity, bloom, briar, cinder, ring, shard, tow, ward, wisp, wisps } from './skills.ts';
import { ULT, WEAPONS } from './weapons.ts';
import { CHUNK, waystoneAt, type World } from './world.ts';
export type EvKind = 'hit' | 'hurt' | 'block' | 'parry' | 'break' | 'kill' | 'mastery' | 'level' | 'echo' | 'awake' | 'down' | 'up' | 'found' | 'way' | 'alert' | 'daze' | 'freeze' | 'crash' | 'land' | 'pop' | 'cast' | 'blast' | 'heal' | 'ward' | 'spring';
/** n is an amount or an index, by the player who caused it, r a radius, el an element, weak 1 or -1 when a creature minds that element more or less. */
export interface Ev { k: EvKind; x: number; y: number; n: number; by: number; crit?: boolean; r?: number; el?: number; weak?: 1 | -1 }
/** A thrown orb. own is the player who sent it back, or -1. */
export interface Orb { id: number; x: number; y: number; vx: number; vy: number; t: number; atk: number; from: string; own: number }
export type BoltKind = 'arrow' | 'wave' | 'cinder' | 'shard' | 'wisp';
export const BOLTS: readonly BoltKind[] = ['arrow', 'wave', 'cinder', 'shard', 'wisp'];
/** Something a player sent flying. */
export interface Bolt { id: number; kind: BoltKind; own: number; x: number; y: number; vx: number; vy: number; life: number; r: number; power: number; pierce: boolean; done: Set<string>; how: How }
/** Everything about a hit besides its strength. weapon: index of the weapon that learns from it, or -1 for magic. */
export interface How { weapon?: number; el?: number; knock?: number; poise?: number; crit?: boolean; burn?: number; slow?: number; root?: number; chill?: boolean; leech?: number }
/** Somewhere that hurts, during one tick. Kept for a while so that each player is judged by what they saw. */
interface Harm { tick: number; x: number; y: number; r: number; atk: number; heavy: boolean; from: string; key: string; orb: number }
export const LAG_MAX = 24;                 // ticks of delay we will compensate for, about 0.4 s
export const REVIVE_RANGE = 1.7;
/** Looks of an area burst, sent as an index. */
export const BLASTS = ['slam', 'shock', 'fire', 'flame', 'briar', 'ice', 'dark', 'star', 'cut', 'arrows'] as const; export type BlastLook = typeof BLASTS[number];
const DEF_K = 60;                          // DEF / (DEF + 60): defence helps, but nobody becomes immune
const MANA_PER_HIT = 3, SHARE = 20, BURN = 180;
export { type Enemy, type Mood } from './creatures.ts';
export { masteryNext } from './progress.ts';
export const damage = (atk: number, def: number, roll: number) => Math.max(1, Math.round(atk * DEF_K / (DEF_K + def) * (0.9 + roll * 0.2)));
export const USE_RANGE = 2.6;
/** Index of the waystone within reach of x,y, or -1. */
export const waystoneNear = (x: number, y: number) => LANDMARKS.findIndex((l, i) => { if (!l.way) return false; const w = waystoneAt(i); return Math.hypot(w.x - x, w.y - y) < USE_RANGE; });
const haven = (x: number, y: number) => LANDMARKS.some(l => Math.hypot(l.x - x, l.y - y) < l.r + 4);
export type Change = { c: 'learn'; i: number } | { c: 'slot'; slot: number; i: number } | { c: 'equip'; hand: number; weapon: number } | { c: 'respec' };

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
    if (c.c === 'learn') b = learn(p.b, c.i); else if (c.c === 'slot') b = setSlot(p.b, c.slot, c.i); else if (c.c === 'equip') { if (this.fighting(p)) return false; b = equip(p.b, c.hand, c.weapon); } else if (c.c === 'respec' && (this.practice || waystoneNear(p.x, p.y) >= 0)) b = respec(p.b);
    if (!b) return false; become(p, b); if (c.c === 'equip' && p.act !== 'idle') { p.act = 'idle'; p.t = 0; } return true;
  }
  // ---- players hitting creatures
  /** Where this player saw a creature when they acted. */
  private seen(p: Player, e: Enemy): { x: number; y: number } { const lag = this.lag.get(p.id) ?? 0; if (!lag) return e; const k = (this.tick - lag + TRAIL) % TRAIL * 2; return { x: e.trail[k], y: e.trail[k + 1] }; }
  private level(a: { x: number; y: number }, b: { x: number; y: number }) { return Math.abs(this.world.level(a.x, a.y) - this.world.level(b.x, b.y)); }
  private strike(p: Player) {
    if (p.act !== 'swing' && p.act !== 'spin') return; const wp = weaponOf(p), weapon = p.b.w[p.arm], big = p.act === 'spin' || p.combo === 2;
    if (p.act === 'spin' && p.combo === 1) { if (p.t === ULT.a) this.ultimate(p, weapon); return; }
    const s = p.act === 'swing' ? moveOf(p) : wp.charged; if (p.t < s.a || p.t > s.b) return; const how: How = { weapon, knock: s.knock, poise: s.poise };
    if (p.act === 'spin' && p.t === s.a && wp.id === 'sword' && rankOf(p) >= 15) this.bolt(p, 'wave', p.fx, p.fy, 13, 34, 1.6, { weapon, knock: 6, poise: 2 }, true, 0.95);
    if (wp.shot) {
      if (p.t !== s.a) return; const fan = big && p.act === 'spin' && rankOf(p) >= 15 ? [-0.22, 0, 0.22] : [0], a = Math.atan2(p.fy, p.fx);
      for (const f of fan) { const n = (this.shots.get(p.id) ?? 0) + 1; this.shots.set(p.id, n); this.bolt(p, 'arrow', Math.cos(a + f), Math.sin(a + f), 19, Math.round(s.reach / 19 * HZ), s.mul, { ...how, crit: rankOf(p) >= 20 && n % 4 === 0 }, p.act === 'spin', 0.45); } return;
    }
    if (p.act === 'spin' && wp.id === 'hammer') {
      if (p.t !== s.a) return; const at = { x: p.x + p.fx * 1.1, y: p.y + p.fy * 1.1 }; this.blast(p, at, s.reach, s.mul, how, 'slam', true); if (rankOf(p) >= 15) this.after(22, () => this.blast(p, at, 3.6, 1.7, { weapon, knock: 9, poise: 4 }, 'shock')); return;
    }
    const done = this.struck.get(p.id) ?? new Set<string>(), lag = this.lag.get(p.id) ?? 0; this.struck.set(p.id, done);
    const inside = (x: number, y: number, body: number) => { const dx = x - p.x, dy = y - p.y, d = Math.hypot(dx, dy) || 1e-6; return d <= s.reach + body && (d <= 0.6 || (dx * p.fx + dy * p.fy) / d >= s.arc); };
    for (const e of [...this.enemies.values()]) {
      const { x, y } = this.seen(p, e); if (done.has(e.id) || this.level(e, p) > 2 || !inside(x, y, 0.35)) continue;
      done.add(e.id); const dx = x - p.x, dy = y - p.y, d = Math.hypot(dx, dy) || 1, behind = dx * e.dx + dy * e.dy > 0.35 * d, k = knows(p, 'spear', 20) && d > s.reach * 0.68 ? 1.25 : knows(p, 'knives', 20) && behind ? 1.4 : 1;
      this.wound(e, p, s.mul * k, dx / d, dy / d, how);
      if (p.act === 'spin' && wp.id === 'knives' && rankOf(p) >= 15) this.after(16, () => { if (this.enemies.has(e.id)) { this.say('blast', e, BLASTS.indexOf('cut'), p.id, { r: 0.9 }); this.wound(e, p, 1.3, 0, 0, { weapon, poise: 1 }); } });
    }
    for (const o of this.orbs.values()) if (o.own < 0 && inside(o.x - o.vx * DT * lag, o.y - o.vy * DT * lag, 0.4)) this.pop(o);   // a blade can cut an orb out of the air
  }
  /** Creatures around a point, nearest first. */
  private near(p: Player, at: { x: number; y: number }, r: number, max = 99) { return [...this.enemies.values()].map(e => { const q = this.seen(p, e); return { e, d: Math.hypot(q.x - at.x, q.y - at.y) }; }).filter(o => o.d <= r && this.level(o.e, at) <= 2).sort((a, b) => a.d - b.d).slice(0, max).map(o => o.e); }
  private ultimate(p: Player, weapon: number) {
    const id = WEAPONS[weapon].id, blow = (knock: number, poise: number): How => ({ weapon, knock, poise }), here = () => ({ x: p.x, y: p.y });
    if (id === 'sword') { for (const k of [0, 13, 26]) this.after(k + 1, () => this.blast(p, p, 2.7, 2.4, blow(3, 3), 'cut')); this.after(38, () => { for (let k = 0; k < 8; k++) { const a = k / 8 * 6.283; this.bolt(p, 'wave', Math.cos(a), Math.sin(a), 13, 36, 2, blow(8, 3), true, 0.95); } }); }
    if (id === 'spear') { const es = this.near(p, p, 9, 8); for (let k = 0; k < 8; k++) this.after(4 + k * 5, () => { const alive = es.filter(e => this.enemies.has(e.id)), e = alive[k % (alive.length || 1)], a = k * 2.4, at = e ? { x: e.x, y: e.y } : { x: p.x + Math.cos(a) * 3, y: p.y + Math.sin(a) * 3 }; this.blast(p, at, 1.2, 2, blow(4, 3), 'star'); }); }
    if (id === 'hammer') this.after(10, () => { const at = here(); this.blast(p, at, 4.8, 9, blow(14, 99), 'slam'); this.after(10, () => this.say('blast', at, BLASTS.indexOf('shock'), p.id, { r: 5.4 })); });
    if (id === 'knives') { const es = this.near(p, p, 7, 6); for (let k = 0; k < 9 && es.length; k++) this.after(1 + k * 5, () => { const alive = es.filter(e => this.enemies.has(e.id)), e = alive[k % (alive.length || 1)]; if (!e) return; this.say('blast', e, BLASTS.indexOf('cut'), p.id, { r: 1 }); this.wound(e, p, 1.9, 0, 0, blow(0, 2)); }); }
    if (id === 'bow') { const t = this.near(p, { x: p.x + p.fx * 5, y: p.y + p.fy * 5 }, 4, 1)[0], at = t ? { x: t.x, y: t.y } : { x: p.x + p.fx * 5, y: p.y + p.fy * 5 }; for (let k = 0; k < 8; k++) this.after(4 + k * 10, () => this.blast(p, at, 2.8, 1.05, blow(1, 1.5), 'arrows')); }
  }
  private bolt(p: Player, kind: BoltKind, dx: number, dy: number, speed: number, life: number, power: number, how: How, pierce = false, r = 0.5) { const id = this.nextOrb++; this.bolts.set(id, { id, kind, own: p.id, x: p.x + dx * 0.5, y: p.y + dy * 0.5, vx: dx * speed, vy: dy * speed, life, r, power, pierce, done: new Set(), how }); }
  /** Strikes every creature in a circle at once. now: aimed by eye, so it is judged by what the player saw. */
  private blast(p: Player, at: { x: number; y: number }, r: number, power: number, how: How, look: BlastLook, now = false) {
    this.say('blast', at, BLASTS.indexOf(look), p.id, { r, ...(how.el === undefined ? {} : { el: how.el }) }); if (!power) return;
    for (const e of [...this.enemies.values()]) { const q = now ? this.seen(p, e) : e, dx = q.x - at.x, dy = q.y - at.y, d = Math.hypot(dx, dy) || 1; if (d <= r + 0.3 && this.level(e, at) <= 2) this.wound(e, p, power, dx / d, dy / d, how); }
    for (const o of this.orbs.values()) if (o.own < 0 && Math.hypot(o.x - at.x, o.y - at.y) < r) this.pop(o);
  }
  // ---- magic
  private cast(p: Player) {
    const i = p.spell, s = SKILLS[i], twice = echoes(p); p.casts++; p.calm = Math.max(p.calm, 0); this.say('cast', p, i, p.id, { el: s.el }); this.work(p, s.id, p.b.t[i], s.el); if (twice) this.after(16, () => { if (p.act !== 'down') { this.say('cast', p, i, p.id, { el: s.el }); this.work(p, s.id, p.b.t[i], s.el); } });
  }
  private work(p: Player, id: string, r: number, el: number) {
    const fx = p.fx, fy = p.fy, x = p.x, y = p.y, a = Math.atan2(fy, fx);
    if (id === 'briar') { const done = new Set<string>(); for (let k = 1; k <= 6; k++) this.after(k * 3, () => { const at = { x: x + fx * k * 0.95, y: y + fy * k * 0.95 }; if (this.level(at, { x, y }) > 2) return; this.say('blast', at, BLASTS.indexOf('briar'), p.id, { r: 0.8, el }); for (const e of [...this.enemies.values()]) if (!done.has(e.id) && this.level(e, at) <= 2 && Math.hypot(e.x - at.x, e.y - at.y) < 1.15) { done.add(e.id); this.wound(e, p, briar(r), fx, fy, { el, poise: 2, root: HOLD(r) }); } }); }
    if (id === 'bloom') for (let k = 0; k < BLOOM.pulses; k++) this.after(1 + k * BLOOM.every, () => { if (!k) this.say('blast', { x, y }, -1, p.id, { r: BLOOM.r, el }); for (const q of this.players.values()) if (q.act !== 'down' && Math.hypot(q.x - x, q.y - y) < BLOOM.r + 0.3) this.heal(q, q.maxHp * bloom(r) / BLOOM.pulses); });
    if (id === 'cinder') this.bolt(p, 'cinder', fx, fy, 11, 44, cinder(r), { el, knock: 6, poise: 2, burn: this.fire(p) }, false, 0.5);
    if (id === 'ring') this.blast(p, p, 2.9, ring(r), { el, knock: 13, poise: 3, burn: this.fire(p) }, 'flame', true);
    if (id === 'shard') for (const f of [-0.2, 0, 0.2]) this.bolt(p, 'shard', Math.cos(a + f), Math.sin(a + f), 14, 34, shard(r), { el, knock: 2, poise: 0.6, slow: 150, chill: true }, false, 0.45);
    if (id === 'ward') { p.ward = Math.round(p.maxHp * ward(r)); p.wardT = WARD_TIME; this.say('ward', p, 1, p.id); }
    if (id === 'wisp') for (let k = 0; k < wisps(r); k++) { const b = a + (k - (wisps(r) - 1) / 2) * 0.9; this.bolt(p, 'wisp', Math.cos(b), Math.sin(b), 8.5, 90, wisp(r), { el, knock: 2, poise: 1, leech: rank(p.b, 'hunger') ? 0.1 + 0.1 * rank(p.b, 'hunger') : 0 }, false, 0.5); }
    if (id === 'tow') { const t = this.near(p, { x: x + fx * 3.5, y: y + fy * 3.5 }, 3.2, 1)[0], at = t ? { x: t.x, y: t.y } : { x: x + fx * 3.5, y: y + fy * 3.5 }; this.say('blast', at, BLASTS.indexOf('dark'), p.id, { r: 3.6, el });
      for (let k = 1; k <= 30; k++) this.after(k, () => { for (const e of this.enemies.values()) { const dx = at.x - e.x, dy = at.y - e.y, d = Math.hypot(dx, dy); if (d > 3.8 || d < 0.4 || this.level(e, at) > 2 || e.mood === 'lunge') continue; const v = 5 * (SPEC[e.kind].heavy ? 0.5 : 1) * DT; this.world.move(e, dx / d * v, dy / d * v, 0.3); e.slow = Math.max(e.slow, 20); } });
      this.after(34, () => this.blast(p, at, 2.2, tow(r), { el, knock: 0, poise: 3 }, 'dark')); }
  }
  /** Burn damage each half second, before a creature's defence. */
  private fire(p: Player) { return p.atk * 0.28 * (1 + 0.25 * rank(p.b, 'wildfire')); }
  private heal(p: Player, n: number) { if (p.act === 'down' || p.hp >= p.maxHp) return; const was = p.hp; p.hp = Math.min(p.maxHp, p.hp + Math.max(1, Math.round(n))); this.say('heal', p, p.hp - was, p.id); }
  private freeze(e: Enemy, by: number) { if (this.tick < e.thaw) return; this.forget(e.id); daze(e, 75); e.ice = 75; e.chill = 0; e.thaw = this.tick + 360; this.say('freeze', e, 0, by); }

  /** power is a multiple of the player's attack. */
  private wound(e: Enemy, p: Player, power: number, dx: number, dy: number, how: How) {
    if (!this.enemies.has(e.id)) return; const w = how.weapon ?? -1, el = how.el ?? -1, st = statsOf(p.b), dazed = e.mood === 'stun', heavy = SPEC[e.kind].heavy, knock = how.knock ?? 0, bond = affinity(el, e.kind);
    let k = power * p.atk * bond * (w >= 0 ? st.dmg[w] * (p.heat ? 1 + HEAT.dmg : 1) : 1) * (dazed ? 1.5 : 1); if (e.root) k *= 1 + 0.1 * rank(p.b, 'growth'); if (e.slow || e.ice) k *= 1 + 0.08 * rank(p.b, 'brittle');
    const answer = w >= 0 && WEAPONS[w].id === 'sword' && p.answer > 0; if (answer) p.answer = 0; const crit = how.crit || answer || this.random() < (w >= 0 ? st.crit[w] : 0.05), n = damage(k * (crit ? w >= 0 ? st.critMul[w] : 1.5 : 1), e.def, this.random());
    p.calm = 0; e.hit = 8; e.last = this.tick; e.poise -= how.poise ?? 1; e.hp -= n; this.say('hit', e, n, p.id, { ...(crit || dazed ? { crit: true } : {}), ...(el >= 0 ? { el } : {}), ...(bond > 1 ? { weak: 1 } : bond < 1 ? { weak: -1 } : {}) });
    if (w >= 0) { p.mp = Math.min(p.maxMp, p.mp + MANA_PER_HIT); if (!this.practice) this.master(p, w, MASTERY.hit); } if (how.leech) this.heal(p, n * how.leech);
    if (how.burn) { e.burn = BURN; e.burnBy = p.id; e.burnDmg = Math.max(e.burnDmg, how.burn * bond); } if (how.slow) e.slow = Math.max(e.slow, how.slow); if (how.root) e.root = Math.max(e.root, how.root * (heavy ? 0.6 : 1));
    if (e.hp <= 0) { this.defeat(e, p, w); return; }
    if (e.mood === 'idle') { notice(this, e, p.id); rouse(this, e, p.id); } e.foe = p.id; e.home = false;
    if (how.chill && ++e.chill >= 3 && !dazed) this.freeze(e, p.id);
    // A committed attack keeps its promise: only breaking its poise, or a big hit on something light, stops it.
    if (!dazed && e.mood !== 'stun' && e.poise <= 0) { this.forget(e.id); daze(e); this.say('daze', e, 0, p.id); } else if (e.mood !== 'stun' && (knock > 5 ? !heavy || !committed(e) : this.tick >= e.steady && !committed(e)) && e.mood !== 'lunge') { if (this.tick >= e.steady) e.steady = this.tick + STEADY; setMood(e, 'flinch', FLINCH); }
    if (!dazed) e.cd = Math.min(e.cd, 14);                                                    // being hit makes it answer, so mashing is risky
    if (!committed(e) && knock && !e.root) { const v = knock * (heavy ? 0.45 : 1); e.kx = dx * v; e.ky = dy * v; }
  }
  private master(p: Player, w: number, n: number) { const was = p.b.m[w], b = addMastery(p.b, w, n); if (b === p.b) return; become(p, b); if (b.m[w] > was) this.say('mastery', p, w * 100 + b.m[w], p.id); }
  private learnFrom(p: Player, xp: number) { const was = p.b.lv, b = addXp(p.b, xp); if (b === p.b) return; become(p, b); if (b.lv > was) { p.hp = p.maxHp; p.mp = p.maxMp; this.say('level', p, b.lv, p.id); } }
  private defeat(e: Enemy, by: Player, w: number) {
    this.forget(e.id); this.enemies.delete(e.id); this.dead.set(e.id, this.tick + 60 * HZ); this.say('kill', e, KINDS.indexOf(e.kind), by.id);
    if (e.burn && rank(by.b, 'wildfire')) for (const o of this.near(by, e, 3, 2)) { o.burn = BURN; o.burnBy = by.id; o.burnDmg = Math.max(o.burnDmg, e.burnDmg); this.say('blast', o, BLASTS.indexOf('fire'), by.id, { r: 0.8, el: 1 }); }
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
      const p = this.players.get(b.own), end = () => { this.bolts.delete(b.id); if (b.kind === 'cinder' && p) this.blast(p, b, 1.5, b.power, b.how, 'fire'); else this.say('blast', b, b.kind === 'shard' ? BLASTS.indexOf('ice') : -2, b.own, { r: 0.4 }); };
      if (!p) { this.bolts.delete(b.id); continue; }
      if (b.kind === 'wisp') { let t: Enemy | null = null, bd = 7; for (const e of this.enemies.values()) { const d = Math.hypot(e.x - b.x, e.y - b.y); if (d < bd) { bd = d; t = e; } } if (t) { const v = Math.hypot(b.vx, b.vy), a = Math.atan2(b.vy, b.vx); let d = Math.atan2(t.y - b.y, t.x - b.x) - a; d -= Math.round(d / 6.2832) * 6.2832; const n = a + Math.max(-0.13, Math.min(0.13, d)); b.vx = Math.cos(n) * v; b.vy = Math.sin(n) * v; } }
      if (--b.life <= 0 || !this.fly(b)) { end(); continue; } const v = Math.hypot(b.vx, b.vy);
      for (const o of this.orbs.values()) if (o.own < 0 && Math.hypot(o.x - b.x, o.y - b.y) < b.r + 0.3) this.pop(o);
      for (const e of [...this.enemies.values()]) if (!b.done.has(e.id) && Math.hypot(e.x - b.x, e.y - b.y) < b.r + 0.3) { b.done.add(e.id); if (b.kind === 'cinder') { end(); break; } this.wound(e, p, b.power, b.vx / v, b.vy / v, b.how); if (!b.pierce) { end(); break; } }
    }
  }
  private stepBurns() { for (const e of [...this.enemies.values()]) if (e.burn) { e.burn--; if (e.burn % 30) continue; const p = this.players.get(e.burnBy); if (!p) { e.burn = 0; continue; } const n = damage(e.burnDmg, e.def, 0.5); e.hp -= n; this.say('hit', e, n, -1, { el: 1 }); if (e.hp <= 0) this.defeat(e, p, -1); else if (!e.burn) e.burnDmg = 0; } }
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
    if (p.act === 'block' && ax * p.fx + ay * p.fy > -0.1) {
      if (p.t <= PARRY) {
        this.say('parry', p, 0, p.id);
        if (h.orb >= 0) { if (o) { this.harms = this.harms.filter(q => q.orb !== o.id); Object.assign(o, { x: p.x + p.fx * 0.5, y: p.y + p.fy * 0.5, vx: p.fx * ORB.speed * 1.6, vy: p.fy * ORB.speed * 1.6, t: 0, own: p.id }); } }
        else if (e) { this.forget(e.id); daze(e, DAZE); e.kx = ax * 8; e.ky = ay * 8; this.say('daze', e, 0, p.id); } this.winter(p); return;
      }
      p.sta = Math.max(0, p.sta - (h.heavy ? 42 : 26)); stop(4);
      if (p.sta > 0) { const n = Math.max(1, Math.round(p.maxHp * 0.03)); p.hp = Math.max(1, p.hp - n); this.say('block', p, n, p.id); return; }
      this.say('break', p, 0, p.id);                                                          // out of stamina: the guard gives way
    } else if (!h.heavy) stop(0);                                                             // heavy rolls carry on through
    let n = damage(h.atk, p.def, this.random());
    if (p.ward > 0) { const took = Math.min(p.ward, n); p.ward -= took; n -= took; this.say('ward', p, p.ward > 0 ? 2 : 0, p.id); if (p.ward <= 0) { p.wardT = 0; this.winter(p); } if (n <= 0) { p.safe = 20; return; } }
    p.hp -= n; p.safe = 50; this.say('hurt', p, n, p.id);
    if (p.hp <= 0 && rank(p.b, 'spring') && !p.spring) { p.hp = Math.round(p.maxHp * 0.3); p.spring = SPRING; p.safe = 90; this.say('spring', p, 0, p.id); }
    if (p.hp > 0 && knows(p, 'hammer', 20) && (p.act === 'swing' || p.act === 'charge' || p.act === 'spin')) return;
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
