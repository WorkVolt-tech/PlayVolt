// Transport-independent authoritative room. The browser runs it in-process for solo play and the
// Durable Object runs the same class for co-op. Clients send intent only, never results.
import { BTN_MAX, HZ, become, newPlayer, rideLook, type Input, type Player } from '../sim/player.ts';
import { MAX_RANK, armOf, lookOf, practiceBuild, type Build } from '../sim/progress.ts'; import { BOLTS, LAG_MAX, Sim, type Change, type Ev } from '../sim/sim.ts';
import { petHp } from '../sim/kin.ts'; import { KINDS } from '../sim/skills.ts'; import { applySave, readSave, toSave, type Save } from '../sim/save.ts';
import { HATCH_OUT, under } from '../sim/ringworks.ts'; import { LANDMARKS } from '../sim/atlas.ts'; import { World } from '../sim/world.ts'; import { blankStory } from '../sim/story.ts';
import { trialSave } from '../sim/trial.ts'; import type { AdminChange } from '../sim/admin.ts'; import { CAPACITY, HOLD_SECONDS, SNAP_EVERY, START_CLOCK, VIEW, type BoltRow, type Command, type DropRow, type EnemyRow, type KneelRow, type MateRow, type Me, type OrbRow, type PeerRow, type Snap, type WildRow } from './protocol.ts';
const r2 = (n: number) => Math.round(n * 100) / 100;
interface Seat { id: number; queue: Input[]; last: Input; credit: number; over: number; send: (s: Snap) => void; token: string; ev: Ev[]; nextCommand: number; /** Our character as this client last received it. */ knows: Partial<Player>; /** Tick of the last message, and of the last one in which the player did something. */ heard: number; moved: number; /** May use the editor. Set by a trusted host only, never from a message. */ admin: boolean }
/** Everything needed to rebuild a room after the server restarts. Creatures are left out: they grow back. */
export interface Checkpoint { v: 1; clock: number; players: { token: string; id: number; name: string; save: Save }[] }
export interface JoinOptions { resume?: string; /** Use this name for the seat instead of making one up. */ token?: string; /** A hero from another room: starts at their own waystone, and the clock here stays as it is. */ visit?: boolean; /** Only a trusted host may pass a save: solo play, or later the server's own database. */ save?: Save; /** Solo only: everything unlocked, nothing kept. */ practice?: boolean; /** Arrive as the adventurer made ready for a visit to the Ringworks. */ ready?: boolean; /** Only a trusted host may say so. */ admin?: boolean }

export class Room {
  readonly seed: number; readonly sim: Sim;
  get clock() { return this.sim.clock; } set clock(n: number) { this.sim.clock = n; }
  readonly seats = new Map<number, Seat>(); readonly gone = new Map<string, { p: Player; until: number }>();
  private makeToken: () => string;
  constructor(seed: number, makeToken: () => string) { this.seed = seed; this.makeToken = makeToken; this.sim = new Sim(new World(seed)); this.sim.era = Math.floor(Math.random() * 1e6); }

  join(name: string, send: (s: Snap) => void, opt: JoinOptions = {}): { id: number; token: string } | null {
    const old = opt.resume ? this.gone.get(opt.resume) : undefined; let id = 0;
    if (old) id = old.p.id; else while (this.seats.has(id) || [...this.gone.values()].some(g => g.p.id === id)) id++;
    if (id >= CAPACITY) return null;
    const label = cleanName(name), token = old ? opt.resume! : opt.token ?? this.makeToken();
    const ready = !old && opt.ready ? { ...trialSave(), /* side by side, all in reach of the hatch */ x: HATCH_OUT.x + id * 0.6 } : null; if (ready && !this.heroes().length) this.clock = ready.clock;
    const p = old?.p ?? (ready ? applySave(this.sim.world, id, label, ready) : opt.save ? applySave(this.sim.world, id, label, opt.visit ? { ...opt.save, x: NaN, y: NaN } : opt.save) : newPlayer(id, label));
    if (opt.practice) { this.sim.practice = 40; p.story = blankStory(); become(p, practiceBuild()); this.sim.stock(p); p.hp = p.maxHp; p.mp = p.maxMp; p.found = p.ways = (1 << LANDMARKS.length) - 1; }
    if (old) this.gone.delete(opt.resume!); else if (opt.save && !opt.visit) this.clock = opt.save.clock;
    p.seq = -1; p.prev = 0; this.sim.players.set(id, p);
    this.seats.set(id, { id, queue: [], last: { seq: -1, mx: 0, my: 0, btn: 0 }, credit: 0, over: 0, send, token, ev: [], nextCommand: 0, knows: {}, heard: this.sim.tick, moved: this.sim.tick, admin: opt.admin === true });
    return { id, token };
  }
  /** Connection lost: hold the seat so the player can come back to it. */
  drop(id: number) { const s = this.seats.get(id), p = this.sim.players.get(id); if (!s || !p) return; this.leave(id); this.gone.set(s.token, { p, until: this.sim.tick + HOLD_SECONDS * HZ }); }
  /** The player chose to leave: the seat is free at once. */
  leave(id: number) { this.sim.forgetEdits(id); this.seats.delete(id); this.sim.lag.delete(id); this.sim.players.delete(id); }
  /** A new connection holding a live seat's token takes that seat over (a second tab, or a reconnect that beat the close event). */
  seatByToken(token: string) { for (const s of this.seats.values()) if (s.token === token) return s.id; return -1; }

  /** Is there no place left? coming: players let in but not seated yet. */
  full(coming = 0) { return this.seats.size + this.gone.size + coming >= CAPACITY; }
  /** Takes a hero out for good, seated or away, and returns them as they were. */
  release(token: string): Save | null { const id = this.seatByToken(token), p = id >= 0 ? this.sim.players.get(id) : this.gone.get(token)?.p; if (!p) return null; const s = toSave(p, this.clock); if (id >= 0) this.leave(id); this.gone.delete(token); return s; }
  /** Everyone who has a place here, seated or away. */
  heroes() { return [...[...this.seats.values()].map(s => ({ token: s.token, p: this.sim.players.get(s.id)! })), ...[...this.gone].map(([token, g]) => ({ token, p: g.p }))]; }
  checkpoint(): Checkpoint { return { v: 1, clock: this.clock, players: this.heroes().map(({ token, p }) => ({ token, id: p.id, name: p.name, save: toSave(p, this.clock) })) }; }
  /** Rebuilds a room with everyone away, so each player gets their own seat back as they reconnect. */
  static restore(raw: unknown, seed: number, makeToken: () => string): Room | null {
    const c = raw as Partial<Checkpoint> | null; if (!c || c.v !== 1 || !Array.isArray(c.players)) return null; const r = new Room(seed, makeToken); r.clock = typeof c.clock === 'number' && Number.isFinite(c.clock) ? c.clock : START_CLOCK;
    for (const q of c.players) { const s = readSave(q.save); if (s && q.id >= 0 && q.id < CAPACITY) r.gone.set(q.token, { p: applySave(r.sim.world, q.id, cleanName(q.name), s), until: HOLD_SECONDS * HZ }); } return r;
  }

  /** seen: the tick this player had on screen. It is clamped, and moves slowly, so it cannot be used to jump about in time. */
  input(id: number, batch: unknown, seen?: unknown) {
    const s = this.seats.get(id); if (!s || !Array.isArray(batch) || batch.length > 12) return; s.heard = this.sim.tick;
    if (Number.isInteger(seen) && (seen as number) > 0) { const lag = Math.min(LAG_MAX, Math.max(0, this.sim.tick - (seen as number))), was = this.sim.lag.get(id); this.sim.lag.set(id, was === undefined ? lag : was + Math.sign(lag - was)); }
    for (const b of batch) {
      if (!Array.isArray(b) || b.length !== 4 || !b.every(Number.isInteger)) return;
      const [seq, mx, my, btn] = b as number[], top = s.queue.length ? s.queue[s.queue.length - 1].seq : s.last.seq;
      if (seq <= top || Math.abs(mx) > 100 || Math.abs(my) > 100 || btn < 0 || btn > BTN_MAX) continue;   // stale, duplicate or malformed
      if (mx || my || btn) s.moved = this.sim.tick;
      if (s.queue.length < 30) s.queue.push({ seq, mx, my, btn });
    }
  }
  command(id: number, cmd: unknown): boolean {
    const s = this.seats.get(id); if (!s || !cmd || typeof cmd !== 'object') return false; if ((cmd as Command).c === 'admin') return s.admin && this.sim.edit(id, cmd as AdminChange);
    if (this.sim.tick < s.nextCommand) return false;
    const c = cmd as Partial<{ c: string; to: number }>, move = c.c === 'travel' || c.c === 'recall' || c.c === 'meet'; s.moved = this.sim.tick; s.nextCommand = this.sim.tick + (move ? 30 : 3);
    return c.c === 'travel' ? this.sim.travel(id, c.to as number) : c.c === 'recall' ? this.sim.recall(id)  : c.c === 'meet' ? this.sim.meet(id, c.to as number) : this.sim.change(id, cmd as Change);
  }
  step() {
    this.sim.works.held = [...this.gone.values()].filter(g => under(g.p.x)).length;
    for (const s of this.seats.values()) {
      // One tick of real time buys one input. Late packets can catch up on ticks they missed (at most
      // 20), but flooding buys nothing, so a modified client cannot move or attack faster.
      s.credit = Math.min(20, s.credit + 1); let n = s.queue.length > 5 ? 3 : 1;
      while (n-- > 0 && s.credit >= 1 && s.queue.length) { s.credit--; s.last = s.queue.shift()!; this.sim.stepInput(s.id, s.last); }
      // A silent client stands still but stays vulnerable. What was held still counts as held, so a stall in
      // the middle of a press is not a second press when the rest of it arrives.
      if (!s.queue.length && s.credit >= 20) { s.credit--; const p = this.sim.players.get(s.id), was = p?.prev ?? 0; this.sim.stepInput(s.id, { ...s.last, mx: 0, my: 0, btn: 0 }); if (p) p.prev = was; }
      // A burst after a stall would otherwise sit in the queue as permanent input lag: after half a second, skip to the newest.
      s.over = s.queue.length > 6 ? s.over + 1 : 0; if (s.over > 30) { s.queue.splice(0, s.queue.length - 3); s.over = 0; }
    }
    this.sim.step(); this.clock += 1 / HZ;
    for (const [k, g] of this.gone) if (g.until <= this.sim.tick) this.gone.delete(k);
    for (const e of this.sim.events) for (const s of this.seats.values()) { const p = this.sim.players.get(s.id)!; if (e.by === s.id || Math.hypot(p.x - e.x, p.y - e.y) < VIEW) s.ev.push({ ...e, x: r2(e.x), y: r2(e.y) }); }
    this.sim.events.length = 0;
    // A client that has gone quiet is probably not reading either: send it one snapshot a second instead of a growing backlog.
    if (this.sim.tick % SNAP_EVERY === 0) for (const s of this.seats.values()) if (this.sim.tick - s.heard < 120 || this.sim.tick % HZ === 0) { s.send(this.snapshot(s)); s.ev = []; }
  }
  save(id: number): Save | null { const p = this.sim.players.get(id); return p ? toSave(p, this.clock) : null; }
  private snapshot(s: Seat): Snap {
    const me = this.sim.players.get(s.id)!, ps: PeerRow[] = [], es: EnemyRow[] = [], os: OrbRow[] = [], bs: BoltRow[] = [], dr: DropRow[] = [], ks: KneelRow[] = [], ms: MateRow[] = [], ws: WildRow[] = [], mine: Me = {}, had = s.knows.b;
    // Connections deliver in order, so the changes since the last snapshot are enough. This is most of the traffic.
    for (const k in me) { const key = k as keyof Player; if (me[key] !== s.knows[key]) (mine as Record<string, unknown>)[k] = me[key]; }
    if (mine.b && had) mine.b = Object.fromEntries((Object.keys(me.b) as (keyof Build)[]).filter(k => me.b[k] !== had[k]).map(k => [k, me.b[k]])) as Partial<Build>; s.knows = { ...me };
    // Party members are always included, however far apart, so the map and direction arrows can show them.
    for (const p of this.sim.players.values()) if (p !== me) ps.push([p.id, p.name, r2(p.x), r2(p.y), r2(p.fx), r2(p.fy), p.gait, p.act, p.t, p.combo, p.hp, p.maxHp, Math.round(p.aid), armOf(p.b, p.arm), p.spell, p.b.lv, (p.ward > 0 ? 1 : 0) | (p.air > 0 ? 2 : 0) | (p.b.m[p.b.w[p.arm]] >= MAX_RANK ? 4 : 0) | p.shape << 3, lookOf(p.b), rideLook(p)]);
    for (const e of this.sim.enemies.values()) if (Math.hypot(e.x - me.x, e.y - me.y) < VIEW) { const row: EnemyRow = [e.id, r2(e.x), r2(e.y), r2(e.dx), r2(e.dy), e.mood, e.t, e.hp, e.hit, r2(e.reach), e.lv, (e.burn ? 1 : 0) | (e.slow ? 2 : 0) | (e.root ? 4 : 0) | (e.ice ? 8 : 0) | (e.cut ? 16 : 0) | (e.mark ? 32 : 0) | (e.kin ? 64 : 0) | (e.foe0 >= 0 ? 128 | (e.stamp ? 256 : 0) | KINDS.indexOf(e.kind) << 9 : 0) | (e.clad ? 2048 : 0) | (e.pour ? 4096 : 0) | (e.poison ? 8192 : 0)]; if (e.foe0 >= 0 || e.x > 1500) row.push(e.maxHp); es.push(row); }
    for (const o of this.sim.bolts.values()) if (Math.hypot(o.x - me.x, o.y - me.y) < VIEW) bs.push([o.id, BOLTS.indexOf(o.kind), r2(o.x), r2(o.y), r2(o.vx), r2(o.vy), o.how.el ?? -1]);
    for (const o of this.sim.orbs.values()) if (Math.hypot(o.x - me.x, o.y - me.y) < VIEW) os.push([o.id, r2(o.x), r2(o.y), r2(o.vx), r2(o.vy), o.own < 0 ? 0 : 1]);
    for (const o of this.sim.drops.values()) if (o.own === me.id && Math.hypot(o.x - me.x, o.y - me.y) < VIEW) dr.push([o.id, r2(o.x), r2(o.y), o.item.b, o.item.r]);
    for (const k of this.sim.kneeling.values()) if (Math.hypot(k.x - me.x, k.y - me.y) < VIEW) ks.push([k.id, KINDS.indexOf(k.kind), k.nature.pure ? 1 : k.nature.hide ? 2 : 0, r2(k.x), r2(k.y), r2(k.dx), r2(k.dy), k.t, k.lv, k.off ? 1 : 0]);
    for (const b of this.sim.beasts.values()) { const p = this.sim.players.get(b.own), q = p?.pets.find(q => q.i === b.id); if (p && q && Math.hypot(b.x - me.x, b.y - me.y) < VIEW) ms.push([b.own, q.k, q.c, r2(b.x), r2(b.y), r2(b.dx), r2(b.dy), b.mood, b.t, p.vigor, petHp(q), q.lv, Math.ceil(p.fall / HZ), Math.round(b.aid), q.n]); }
    for (const b of this.sim.wilds.values()) if (Math.hypot(b.x - me.x, b.y - me.y) < VIEW) ws.push([b.id, b.m, b.c, r2(b.x), r2(b.y), r2(b.dx), r2(b.dy), b.mood]);
    return { t: 's', tick: this.sim.tick, ack: s.last.seq, clock: r2(this.clock), me: mine, ps, es, os, bs, dr, ks, ms, ws, ev: s.ev, g: this.sim.world.gates, aw: [...this.gone.values()].map(g => g.p.name) };
  }
}
export const cleanName = (n: unknown) => String(n ?? '').replace(/[\p{C}<>]/gu, '').trim().slice(0, 16) || 'Guest';
