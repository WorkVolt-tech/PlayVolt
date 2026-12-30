// Shared encounter state for one room: enemies, combat results, discovery and waystones.
import { LANDMARKS } from './atlas.ts';
import { hash } from './noise.ts';
import { DAZE, FLINCH, ORB, SPEC, STEADY, TRAIL, committed, daze, kindOf, newEnemy, notice, packAt, recover, remember, rouse, setMood, stepEnemy, type Enemy, type Mind } from './creatures.ts';
import { AID, BTN, DT, HZ, PARRY, SPIN, SWING, WAKE, invulnerable, place, stepPlayer, type Input, type Player } from './player.ts';
import { CHUNK, waystoneAt, type World } from './world.ts';
export interface Ev { k: 'hit' | 'hurt' | 'block' | 'parry' | 'break' | 'kill' | 'mastery' | 'down' | 'up' | 'found' | 'way' | 'alert' | 'daze' | 'crash' | 'land' | 'pop'; x: number; y: number; n: number; by: number; crit?: boolean }
/** A thrown orb. own is the player who sent it back, or -1. */
export interface Orb { id: number; x: number; y: number; vx: number; vy: number; t: number; atk: number; from: string; own: number }
/** Somewhere that hurts, during one tick. Kept for a while so that each player is judged by what they saw. */
interface Harm { tick: number; x: number; y: number; r: number; atk: number; heavy: boolean; from: string; key: string; orb: number }
export const LAG_MAX = 24;                 // ticks of delay we will compensate for, about 0.4 s
export const REVIVE_RANGE = 1.7;
const DEF_K = 60;                          // DEF / (DEF + 60): defence helps, but nobody becomes immune
export { type Enemy, type Mood } from './creatures.ts';
export const damage = (atk: number, def: number, roll: number) => Math.max(1, Math.round(atk * DEF_K / (DEF_K + def) * (0.9 + roll * 0.2)));
export const masteryNext = (l: number) => Math.round(6 * Math.pow(l, 1.55));
export const USE_RANGE = 2.6;
/** Index of the waystone within reach of x,y, or -1. */
export const waystoneNear = (x: number, y: number) => LANDMARKS.findIndex((l, i) => { if (!l.way) return false; const w = waystoneAt(i); return Math.hypot(w.x - x, w.y - y) < USE_RANGE; });
const haven = (x: number, y: number) => LANDMARKS.some(l => Math.hypot(l.x - x, l.y - y) < l.r + 4);

export class Sim implements Mind {
  readonly world: World; tick = 0; players = new Map<number, Player>(); enemies = new Map<string, Enemy>(); orbs = new Map<number, Orb>(); dead = new Map<string, number>(); events: Ev[] = [];
  /** How far in the past each player sees everyone else, in ticks. Set by the room. */ lag = new Map<number, number>();
  private struck = new Map<number, Set<string>>(); private roll = 0; private harms: Harm[] = []; private taken = new Map<string, number>(); private judged = new Map<number, number>(); private turns = new Map<number, number>(); private nextOrb = 0;
  constructor(world: World) { this.world = world; }
  random() { return hash(this.world.seed, this.tick, ++this.roll & 1023, 77); }
  safe(p: Player) { return haven(p.x, p.y); }

  stepInput(id: number, i: Input) {
    const p = this.players.get(id); if (!p) return;
    const { act, combo, t, prev } = p; stepPlayer(this.world, p, i);
    if (p.act !== act || p.combo !== combo || p.t < t) this.struck.set(id, new Set());
    if (i.btn & ~prev & BTN.use) this.use(p); if (i.btn & BTN.use && p.act === 'idle') this.help(p);
    this.strike(p);
  }
  private use(p: Player) {
    if (p.act !== 'idle') return; const w = waystoneNear(p.x, p.y); if (w < 0) return;
    p.ways |= 1 << w; p.home = w; p.hp = p.maxHp; this.events.push({ k: 'way', x: p.x, y: p.y, n: w, by: p.id });
  }
  /** Holding use beside a fallen friend brings them back. Two helpers are twice as fast. */
  private help(p: Player) {
    for (const q of this.players.values()) if (q.act === 'down' && Math.hypot(q.x - p.x, q.y - p.y) < REVIVE_RANGE) {
      q.aid += 1; if (q.aid < AID) return;
      q.act = 'idle'; q.t = 0; q.aid = 0; q.hp = Math.round(q.maxHp * 0.4); q.safe = 90; this.events.push({ k: 'up', x: q.x, y: q.y, n: q.id, by: p.id }); return;
    }
  }
  /** Fast travel. The player must stand at a waystone and have attuned the target. */
  travel(id: number, to: number): boolean {
    const p = this.players.get(id); if (!p || p.act !== 'idle' || !Number.isInteger(to) || !LANDMARKS[to]?.way || !(p.ways & 1 << to) || waystoneNear(p.x, p.y) < 0) return false;
    place(p, to); p.home = to; return true;
  }
  /** Way out for anyone who is stuck: back to the last waystone, but never as an escape from a fight. */
  recall(id: number): boolean {
    const p = this.players.get(id); if (!p || p.act !== 'idle') return false;
    for (const e of this.enemies.values()) if (e.mood !== 'idle' && Math.hypot(e.x - p.x, e.y - p.y) < 10) return false;
    place(p, p.home); return true;
  }
  // ---- players hitting creatures
  private strike(p: Player) {
    const s = p.act === 'swing' ? SWING[p.combo] : p.act === 'spin' ? SPIN : null; if (!s || p.t < s.a || p.t > s.b) return;
    const done = this.struck.get(p.id) ?? new Set<string>(), lag = this.lag.get(p.id) ?? 0, lvl = this.world.level(p.x, p.y); this.struck.set(p.id, done);
    const inside = (x: number, y: number, body: number) => { const dx = x - p.x, dy = y - p.y, d = Math.hypot(dx, dy) || 1e-6; return d <= s.reach + body && (p.act !== 'swing' || d <= 0.6 || (dx * p.fx + dy * p.fy) / d >= SWING[p.combo].arc); };
    for (const e of [...this.enemies.values()]) {
      const k = (this.tick - lag + TRAIL) % TRAIL * 2, x = lag ? e.trail[k] : e.x, y = lag ? e.trail[k + 1] : e.y;   // where this player saw it
      if (done.has(e.id) || Math.abs(this.world.level(e.x, e.y) - lvl) > 2 || !inside(x, y, 0.35)) continue;
      done.add(e.id); const big = p.act === 'spin' || p.combo === 2, dx = x - p.x, dy = y - p.y, d = Math.hypot(dx, dy) || 1;
      this.wound(e, p, p.atk * (1 + 0.03 * (p.mastery - 1)) * s.mul, big ? 9 : 4, dx / d, dy / d, p.act === 'spin' ? 4 : big ? 2 : 1);
    }
    for (const o of this.orbs.values()) if (o.own < 0 && inside(o.x - o.vx * DT * lag, o.y - o.vy * DT * lag, 0.4)) this.pop(o);   // a blade can cut an orb out of the air
  }
  private wound(e: Enemy, p: Player, power: number, knock: number, dx: number, dy: number, poise: number) {
    const crit = this.random() < 0.08, dazed = e.mood === 'stun', heavy = SPEC[e.kind].heavy, n = damage(power * (crit ? 1.6 : 1) * (dazed ? 1.5 : 1), e.def, this.random());
    e.hp -= n; e.hit = 8; e.last = this.tick; e.poise -= poise; p.calm = 0; this.events.push({ k: 'hit', x: e.x, y: e.y, n, by: p.id, crit: crit || dazed });
    if (e.hp <= 0) { this.defeat(e, p); return; }
    if (e.mood === 'idle') { notice(this, e, p.id); rouse(this, e, p.id); } e.foe = p.id; e.home = false;
    // A committed attack keeps its promise: only breaking its poise, or a big hit on something light, stops it.
    if (!dazed && e.poise <= 0) { this.forget(e.id); daze(e); this.events.push({ k: 'daze', x: e.x, y: e.y, n: 0, by: p.id }); } else if (!dazed && (knock > 5 ? !heavy || !committed(e) : this.tick >= e.steady && !committed(e)) && e.mood !== 'lunge') { if (this.tick >= e.steady) e.steady = this.tick + STEADY; setMood(e, 'flinch', FLINCH); }
    if (!dazed) e.cd = Math.min(e.cd, 14);                                                    // being hit makes it answer, so mashing is risky
    if (!committed(e)) { const k = knock * (heavy ? 0.45 : 1); e.kx = dx * k; e.ky = dy * k; }
  }
  private defeat(e: Enemy, by: Player) {
    this.forget(e.id); this.enemies.delete(e.id); this.dead.set(e.id, this.tick + 60 * HZ); this.events.push({ k: 'kill', x: e.x, y: e.y, n: 0, by: by.id });
    for (const q of this.players.values()) if (Math.hypot(q.x - e.x, q.y - e.y) < 20) {       // nearby allies share the kill
      q.mxp += 3; while (q.mastery < 30 && q.mxp >= masteryNext(q.mastery)) { q.mxp -= masteryNext(q.mastery); q.mastery++; this.events.push({ k: 'mastery', x: q.x, y: q.y, n: q.mastery, by: q.id }); }
    }
  }
  // ---- creatures hitting players
  /** A player is never swarmed: at most two attackers at once, and never two starting together. */
  turn(e: Enemy) {
    let busy = 0; for (const o of this.enemies.values()) if (o.foe === e.foe && committed(o)) busy++;
    if (busy >= 2 || this.tick - (this.turns.get(e.foe) ?? -99) < 34) return false; this.turns.set(e.foe, this.tick); return true;
  }
  harm(e: Enemy, r: number) { this.harms.push({ tick: this.tick, x: e.x, y: e.y, r, atk: e.atk, heavy: SPEC[e.kind].heavy, from: e.id, key: e.id + '#' + e.n, orb: -1 }); }
  tell(k: 'alert' | 'crash' | 'land', e: Enemy) { this.events.push({ k, x: e.x, y: e.y, n: 0, by: -1 }); }
  orb(e: Enemy) { const id = this.nextOrb++; this.orbs.set(id, { id, x: e.x + e.dx * 0.6, y: e.y + e.dy * 0.6, vx: e.dx * ORB.speed, vy: e.dy * ORB.speed, t: 0, atk: e.atk, from: e.id, own: -1 }); }
  private pop(o: Orb) { this.orbs.delete(o.id); this.harms = this.harms.filter(h => h.orb !== o.id); this.events.push({ k: 'pop', x: o.x, y: o.y, n: 0, by: o.own }); }
  /** Cancels an attack that was stopped, including parts a delayed player has not seen yet. */
  private forget(id: string) { this.harms = this.harms.filter(h => h.from !== id || h.orb >= 0); }
  private stepOrbs() {
    for (const o of [...this.orbs.values()]) {
      const lvl = this.world.level(o.x, o.y), x = o.x + o.vx * DT, y = o.y + o.vy * DT, next = this.world.level(x, y); o.t++;
      if (o.t > ORB.life || next - lvl >= 2 || !this.world.clear(x, y, 0.1)) { this.orbs.delete(o.id); this.events.push({ k: 'pop', x: o.x, y: o.y, n: 0, by: -1 }); continue; } o.x = x; o.y = y;
      if (o.own < 0) { this.harms.push({ tick: this.tick, x, y, r: SPEC.fen.r + 0.15, atk: o.atk, heavy: false, from: o.from, key: 'o' + o.id, orb: o.id }); continue; }
      const p = this.players.get(o.own), v = Math.hypot(o.vx, o.vy); for (const e of this.enemies.values()) if (Math.hypot(e.x - x, e.y - y) < 0.8) { if (p) this.wound(e, p, o.atk * 1.6, 9, o.vx / v, o.vy / v, 4); this.pop(o); break; }
    }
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
  private contact(h: Harm, p: Player) {
    const e = this.enemies.get(h.from), o = this.orbs.get(h.orb), dx = h.x - p.x, dy = h.y - p.y, l = Math.hypot(dx, dy) || 1, ax = o ? -o.vx / ORB.speed : dx / l, ay = o ? -o.vy / ORB.speed : dy / l; p.calm = 0;
    const stop = (k: number) => { if (h.orb >= 0) { if (o) this.pop(o); } else if (e && e.mood !== 'stun') { this.forget(e.id); recover(this, e); e.kx = ax * k; e.ky = ay * k; } };
    if (p.act === 'block' && ax * p.fx + ay * p.fy > -0.1) {
      if (p.t <= PARRY) {
        this.events.push({ k: 'parry', x: p.x, y: p.y, n: 0, by: p.id });
        if (h.orb >= 0) { if (o) { this.harms = this.harms.filter(q => q.orb !== o.id); Object.assign(o, { x: p.x + p.fx * 0.5, y: p.y + p.fy * 0.5, vx: p.fx * ORB.speed * 1.6, vy: p.fy * ORB.speed * 1.6, t: 0, own: p.id }); } }
        else if (e) { this.forget(e.id); daze(e, DAZE); e.kx = ax * 8; e.ky = ay * 8; this.events.push({ k: 'daze', x: e.x, y: e.y, n: 0, by: p.id }); } return;
      }
      p.sta = Math.max(0, p.sta - (h.heavy ? 42 : 26)); stop(4);
      if (p.sta > 0) { p.hp = Math.max(1, p.hp - 3); this.events.push({ k: 'block', x: p.x, y: p.y, n: 3, by: p.id }); return; }
      this.events.push({ k: 'break', x: p.x, y: p.y, n: 0, by: p.id });                       // out of stamina: the guard gives way
    } else if (!h.heavy) stop(0);                                                             // heavy rolls carry on through
    const n = damage(h.atk, p.def, this.random()); p.hp -= n; p.act = 'hurt'; p.t = 0; p.queued = false; p.fx = ax; p.fy = ay; p.safe = 50;
    this.events.push({ k: 'hurt', x: p.x, y: p.y, n, by: p.id });
    if (p.hp <= 0) { p.hp = 0; p.act = 'down'; p.t = 0; p.aid = 0; p.wake = this.friend(p) ? WAKE.party : WAKE.alone; this.events.push({ k: 'down', x: p.x, y: p.y, n: 0, by: p.id }); }
  }
  /** Is anyone still standing who could come and help? */
  private friend(p: Player) { for (const q of this.players.values()) if (q !== p && q.act !== 'down' && Math.hypot(q.x - p.x, q.y - p.y) < 30) return true; return false; }
  /** World step: discovery, spawning, creatures, damage. Call once a tick, after player inputs. */
  step() {
    this.tick++; this.roll = 0;
    if (this.tick % 10 === 0) for (const p of this.players.values()) {
      LANDMARKS.forEach((l, i) => { if (!(p.found & 1 << i) && Math.hypot(l.x - p.x, l.y - p.y) < l.r + 3) { p.found |= 1 << i; this.events.push({ k: 'found', x: p.x, y: p.y, n: i, by: p.id }); } });
      if (p.act === 'down') { if (!this.friend(p)) p.wake = Math.min(p.wake, Math.max(WAKE.alone, p.t + 60)); p.aid = Math.max(0, p.aid - 2); }
    }
    if (this.tick % 15 === 1) this.population();
    for (const e of this.enemies.values()) { stepEnemy(this, e); remember(e, this.tick); }
    this.stepOrbs(); this.judge();
  }
  private population() {
    for (const [k, t] of this.dead) if (t <= this.tick) this.dead.delete(k);
    const ps = [...this.players.values()], s = this.world.seed;
    for (const e of this.enemies.values()) if (!ps.some(p => Math.hypot(p.x - e.x, p.y - e.y) < 40)) this.enemies.delete(e.id);
    for (const p of ps) { const cx = Math.floor(p.x / CHUNK), cy = Math.floor(p.y / CHUNK), party = ps.filter(q => Math.hypot(q.x - p.x, q.y - p.y) < 30).length;
      for (let j = cy - 1; j <= cy + 1; j++) for (let i = cx - 1; i <= cx + 1; i++) packAt(s, i, j, party).forEach(({ x, y }, n) => {
        const id = i + ',' + j + ',' + n; if (this.enemies.has(id) || this.dead.has(id) || haven(x, y) || ps.some(q => Math.hypot(q.x - x, q.y - y) < 11) || !this.world.open(x, y, 0.4, this.world.level(x, y))) return;
        const e = newEnemy(id, kindOf(this.world, id), x, y); this.enemies.set(id, e);
      }); }
  }
}
