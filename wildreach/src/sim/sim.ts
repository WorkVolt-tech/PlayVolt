// Shared encounter state for one room: enemies, combat results, discovery and waystones.
import { LANDMARKS } from './atlas.ts';
import { hash } from './noise.ts';
import { BTN, DT, HZ, PARRY, SPIN, SWING, invulnerable, place, stepPlayer, type Input, type Player } from './player.ts';
import { CHUNK, waystoneAt, type World } from './world.ts';
export type Mood = 'idle' | 'chase' | 'wind' | 'lunge' | 'rest' | 'stun';
export interface Enemy { id: string; x: number; y: number; hx: number; hy: number; dx: number; dy: number; mood: Mood; t: number; hp: number; maxHp: number; atk: number; def: number; hit: number; kx: number; ky: number }
export interface Ev { k: 'hit' | 'hurt' | 'block' | 'parry' | 'kill' | 'mastery' | 'down' | 'found' | 'way'; x: number; y: number; n: number; by: number; crit?: boolean }
const DEF_K = 60;                          // DEF / (DEF + 60): defence helps, but nobody becomes immune
export const damage = (atk: number, def: number, roll: number) => Math.max(1, Math.round(atk * DEF_K / (DEF_K + def) * (0.9 + roll * 0.2)));
export const masteryNext = (l: number) => Math.round(6 * Math.pow(l, 1.55));
export const USE_RANGE = 2.6;
/** Index of the waystone within reach of x,y, or -1. */
export const waystoneNear = (x: number, y: number) => LANDMARKS.findIndex((l, i) => { if (!l.way) return false; const w = waystoneAt(i); return Math.hypot(w.x - x, w.y - y) < USE_RANGE; });
const haven = (x: number, y: number) => LANDMARKS.some(l => Math.hypot(l.x - x, l.y - y) < l.r + 4);

export class Sim {
  readonly world: World; tick = 0; players = new Map<number, Player>(); enemies = new Map<string, Enemy>(); dead = new Map<string, number>(); events: Ev[] = [];
  private struck = new Map<number, Set<string>>(); private roll = 0;
  constructor(world: World) { this.world = world; }
  private rnd() { return hash(this.world.seed, this.tick, ++this.roll & 1023, 77); }

  stepInput(id: number, i: Input) {
    const p = this.players.get(id); if (!p) return;
    const { act, combo, t, prev } = p; stepPlayer(this.world, p, i);
    if (p.act !== act || p.combo !== combo || p.t < t) this.struck.set(id, new Set());
    if (i.btn & ~prev & BTN.use) this.use(p);
    this.strike(p);
  }
  private use(p: Player) {
    if (p.act !== 'idle') return; const w = waystoneNear(p.x, p.y); if (w < 0) return;
    p.ways |= 1 << w; p.home = w; p.hp = p.maxHp; this.events.push({ k: 'way', x: p.x, y: p.y, n: w, by: p.id });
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
  private strike(p: Player) {
    const s = p.act === 'swing' ? SWING[p.combo] : p.act === 'spin' ? SPIN : null; if (!s || p.t < s.a || p.t > s.b) return;
    const done = this.struck.get(p.id) ?? new Set<string>(); this.struck.set(p.id, done);
    for (const e of this.enemies.values()) {
      const dx = e.x - p.x, dy = e.y - p.y, d = Math.hypot(dx, dy) || 1e-6;
      if (done.has(e.id) || d > s.reach + 0.35 || Math.abs(this.world.level(e.x, e.y) - this.world.level(p.x, p.y)) > 2) continue;
      if (p.act === 'swing' && d > 0.6 && (dx * p.fx + dy * p.fy) / d < SWING[p.combo].arc) continue;
      done.add(e.id);
      const crit = this.rnd() < 0.08, n = damage(p.atk * (1 + 0.03 * (p.mastery - 1)) * s.mul * (crit ? 1.6 : 1), e.def, this.rnd());
      e.hp -= n; e.hit = 8; const k = p.combo === 2 || p.act === 'spin' ? 9 : 4; e.kx = dx / d * k; e.ky = dy / d * k;
      if (e.mood !== 'lunge' && (e.mood !== 'wind' || k > 5)) { e.mood = 'stun'; e.t = 0; }
      this.events.push({ k: 'hit', x: e.x, y: e.y, n, by: p.id, crit });
      if (e.hp <= 0) this.defeat(e, p);
    }
  }
  private defeat(e: Enemy, by: Player) {
    this.enemies.delete(e.id); this.dead.set(e.id, this.tick + 60 * HZ); this.events.push({ k: 'kill', x: e.x, y: e.y, n: 0, by: by.id });
    for (const q of this.players.values()) if (Math.hypot(q.x - e.x, q.y - e.y) < 20) {       // nearby allies share the kill
      q.mxp += 3; while (q.mastery < 30 && q.mxp >= masteryNext(q.mastery)) { q.mxp -= masteryNext(q.mastery); q.mastery++; this.events.push({ k: 'mastery', x: q.x, y: q.y, n: q.mastery, by: q.id }); }
    }
  }
  /** World step: discovery, spawning, enemy AI. Call once a tick, after player inputs. */
  step() {
    this.tick++; this.roll = 0;
    if (this.tick % 10 === 0) for (const p of this.players.values()) LANDMARKS.forEach((l, i) => { if (!(p.found & 1 << i) && Math.hypot(l.x - p.x, l.y - p.y) < l.r + 3) { p.found |= 1 << i; this.events.push({ k: 'found', x: p.x, y: p.y, n: i, by: p.id }); } });
    if (this.tick % 15 === 1) this.population();
    for (const e of this.enemies.values()) this.stepEnemy(e);
  }
  private population() {
    for (const [k, t] of this.dead) if (t <= this.tick) this.dead.delete(k);
    const ps = [...this.players.values()], s = this.world.seed;
    for (const e of this.enemies.values()) if (!ps.some(p => Math.hypot(p.x - e.x, p.y - e.y) < 40)) this.enemies.delete(e.id);
    for (const p of ps) { const cx = Math.floor(p.x / CHUNK), cy = Math.floor(p.y / CHUNK);
      for (let j = cy - 1; j <= cy + 1; j++) for (let i = cx - 1; i <= cx + 1; i++) for (let n = 0; n < 2; n++) {
        const id = i + ',' + j + ',' + n; if (this.enemies.has(id) || this.dead.has(id) || hash(s, i, j, 30 + n) < 0.45) continue;
        const x = i * CHUNK + hash(s, i, j, 40 + n) * CHUNK, y = j * CHUNK + hash(s, i, j, 50 + n) * CHUNK;
        if (haven(x, y) || ps.some(q => Math.hypot(q.x - x, q.y - y) < 9) || !this.world.open(x, y, 0.4, this.world.level(x, y))) continue;
        this.enemies.set(id, { id, x, y, hx: x, hy: y, dx: 0, dy: 1, mood: 'idle', t: 0, hp: 32, maxHp: 32, atk: 18, def: 6, hit: 0, kx: 0, ky: 0 });
      } }
  }
  private stepEnemy(e: Enemy) {
    e.t++; if (e.hit) e.hit--;
    if (e.kx || e.ky) { this.world.move(e, e.kx * DT, e.ky * DT, 0.3); e.kx *= 0.86; e.ky *= 0.86; if (Math.abs(e.kx) + Math.abs(e.ky) < 0.2) e.kx = e.ky = 0; }
    let near: Player | null = null, nd = 7.5; const lvl = this.world.level(e.x, e.y);
    for (const p of this.players.values()) { if (p.act === 'down' || haven(p.x, p.y)) continue; const d = Math.hypot(p.x - e.x, p.y - e.y); if (d < nd && Math.abs(this.world.level(p.x, p.y) - lvl) <= 2) { nd = d; near = p; } }
    const aim = (x: number, y: number) => { const l = Math.hypot(x, y) || 1; e.dx = x / l; e.dy = y / l; }, go = (m: Mood) => { e.mood = m; e.t = 0; };
    switch (e.mood) {
      case 'idle':
        if (near) { go('chase'); break; }
        if (e.t % 120 === 0) { const a = this.rnd() * 6.283; if (Math.hypot(e.x - e.hx, e.y - e.hy) > 3) aim(e.hx - e.x, e.hy - e.y); else aim(Math.cos(a), Math.sin(a)); }
        if (e.t % 120 < 40) this.world.move(e, e.dx * DT, e.dy * DT, 0.3);
        break;
      case 'chase':
        if (!near || Math.hypot(e.x - e.hx, e.y - e.hy) > 14) { go('idle'); break; }
        aim(near.x - e.x, near.y - e.y); if (nd < 1.9) { go('wind'); break; }
        this.world.move(e, e.dx * 2.9 * DT, e.dy * 2.9 * DT, 0.3); break;
      case 'wind': if (e.t >= 32) go('lunge'); break;            // about half a second of warning
      case 'lunge':
        this.world.move(e, e.dx * 8.5 * DT, e.dy * 8.5 * DT, 0.3);
        for (const p of this.players.values()) if (e.mood === 'lunge' && !invulnerable(p) && Math.hypot(p.x - e.x, p.y - e.y) < 0.75) this.contact(e, p);
        if (e.mood === 'lunge' && e.t >= 15) go('rest'); break;
      case 'rest': if (e.t >= 50) go('chase'); break;
      case 'stun': if (e.t >= 24) go('chase'); break;
    }
  }
  private contact(e: Enemy, p: Player) {
    const facing = (e.x - p.x) * p.fx + (e.y - p.y) * p.fy > -0.1;
    if (p.act === 'block' && facing) {
      if (p.t <= PARRY) { e.mood = 'stun'; e.t = -50; e.kx = -e.dx * 9; e.ky = -e.dy * 9; this.events.push({ k: 'parry', x: p.x, y: p.y, n: 0, by: p.id }); return; }
      p.sta = Math.max(0, p.sta - 26); p.hp = Math.max(1, p.hp - 3); e.mood = 'rest'; e.t = 0; e.kx = -e.dx * 4; e.ky = -e.dy * 4;
      this.events.push({ k: 'block', x: p.x, y: p.y, n: 3, by: p.id }); return;
    }
    const n = damage(e.atk, p.def, this.rnd()); p.hp -= n; p.act = 'hurt'; p.t = 0; p.queued = false; p.fx = -e.dx; p.fy = -e.dy; e.mood = 'rest'; e.t = 0;
    this.events.push({ k: 'hurt', x: p.x, y: p.y, n, by: p.id });
    if (p.hp <= 0) { p.hp = 0; p.act = 'down'; p.t = 0; this.events.push({ k: 'down', x: p.x, y: p.y, n: 0, by: p.id }); }
  }
}
