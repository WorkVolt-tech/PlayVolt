// One co-op room: sockets, timing and storage around the shared `Room`, which holds all the rules.
// The server may stop this object at any moment, so whatever must last is written to storage.
import { Room, type Checkpoint } from '../net/room.ts'; import { isNewer, readSave, type Save } from '../sim/save.ts'; import { STYLES } from '../sim/styles.ts'; import { WORLD_SEED } from '../sim/atlas.ts'; import { HZ } from '../sim/player.ts'; import { PROTOCOL, type Down, type Gone } from '../net/protocol.ts';
import type { Opened } from './hero.ts'; import { stub, type Env, type Socket, type State } from './runtime.ts';
const mint = () => crypto.randomUUID(), KEY = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
/** All in seconds. A test may shorten them. */
const TIMES = { /** between checkpoints of a room */ checkpoint: 15, /** between saves of a hero that learned something */ hero: 20, /** before a silent connection is dropped */ silent: 10, /** before a player who does nothing is let go */ idle: 900, /** before a room with nobody connected closes */ empty: 1800, /** to send the first message */ join: 10 };
/** Messages: a burst after a stall is fine, a steady flood is not. An honest client sends 30 a second. */
const BURST = 600, RATE = 60, GUESTS = 12;
/** Everything a hero has or did. Left out: what changes by the second and does not matter in another room. */
const gist = ({ x: _x, y: _y, hp: _h, clock: _c, vigor: _v, fall, ...s }: Save) => JSON.stringify([s, fall > 0]);

export class WildRoom {
  private state: State; private env: Env; private times = TIMES; private room: Room | null = null; private code = ''; /** Everyone plays a ready-made hero, and nothing is written to anyone's own hero. */ private visit = false; private sockets = new Map<number, Socket>();
  private timer: ReturnType<typeof setInterval> | null = null; private last = 0; private owed = 0; private late = 0; private beat = 0; private alarmAt = 0;
  /** Players let in but not seated yet, by hero, and connections that have not joined. */ private coming = new Set<string>(); private waiting = 0;
  /** What each hero's own record last stored, and heroes who left but are not stored yet. */ private stored = new Map<string, string>(); private leaving = new Map<string, { save: Save; name: string }>();
  constructor(state: State, env: Env) {
    this.state = state; this.env = env; if (env.TIMES) this.times = { ...TIMES, ...JSON.parse(env.TIMES) };
    void state.blockConcurrencyWhile(async () => {
      const c = await state.storage.get<Checkpoint & { code: string; visit?: boolean }>('room'); if (!c) return; this.room = Room.restore(c, WORLD_SEED, mint); this.code = c.code; this.visit = c.visit === true;
      if (!this.room) await state.storage.deleteAll();
    });
  }
  async fetch(req: Request): Promise<Response> {
    const url = new URL(req.url);
    if (url.pathname === '/claim') { if (this.room) return new Response(null, { status: 409 }); this.room = new Room(WORLD_SEED, mint); this.code = url.searchParams.get('code')!; this.visit = url.searchParams.get('visit') === '1'; await this.persist(); return new Response(null, { status: 201 }); }
    if (url.pathname === '/look') return Response.json({ visit: Boolean(this.room) && this.visit });
    if (url.pathname === '/evict') return this.evict(await req.text());
    if (req.headers.get('Upgrade') !== 'websocket') {
      if (this.env.STATS !== '1') return new Response('Not found', { status: 404 });
      return Response.json(this.room ? { tick: this.room.sim.tick, seats: this.room.seats.size, held: this.room.gone.size, enemies: this.room.sim.enemies.size, running: Boolean(this.timer), late: this.late } : { room: null });
    }
    if (this.waiting >= GUESTS) return new Response('Busy', { status: 503 });
    const pair = new (globalThis as unknown as { WebSocketPair: new () => Record<string, Socket> }).WebSocketPair(), [client, ws] = Object.values(pair); this.listen(ws);
    return new Response(null, { status: 101, webSocket: client } as unknown as ResponseInit);
  }
  private listen(ws: Socket) {
    ws.accept(); let id = -1, joining = false, open = true, budget = BURST, seen = Date.now(); this.waiting++; let waits = true;
    const settle = () => { if (waits) { waits = false; this.waiting--; clearTimeout(early); } }, early = setTimeout(() => { settle(); if (id < 0) close(1000, 'Nobody joined'); }, this.times.join * 1000);
    const send = (m: Down) => { try { ws.send(JSON.stringify(m)); } catch { /* the close event handles it */ } }, close = (c: number, why: string) => { try { ws.close(c, why); } catch { /* already closed */ } }, gone = (why: Gone) => { send({ t: 'gone', why, v: PROTOCOL }); close(1000, why); };
    const bye = () => { open = false; settle(); if (id >= 0 && this.sockets.get(id) === ws) this.away(id); id = -1; };
    ws.addEventListener('message', e => {
      const now = Date.now(); budget = Math.min(BURST, budget + (now - seen) * RATE / 1000) - 1; seen = now;
      if (typeof e.data !== 'string' || e.data.length > 2000 || budget < 0) { close(1008, 'Invalid message'); return; }
      let m: { t?: unknown; b?: unknown; v?: unknown; cmd?: unknown; name?: unknown; token?: unknown; visit?: unknown }; try { m = JSON.parse(e.data); } catch { return; } if (!m || typeof m !== 'object') return;
      if (m.t === 'join' && id < 0 && !joining) {
        if (m.v !== PROTOCOL) return gone('old'); joining = true;
        this.join(String(m.name ?? ''), typeof m.token === 'string' && KEY.test(m.token) ? m.token : '', typeof m.visit === 'number' && STYLES[m.visit] ? m.visit : -1, send, () => open).then(r => { joining = false; settle(); if (typeof r === 'string') return gone(r); if (!r) return; id = r.id; this.sockets.set(id, ws); this.start(); send({ t: 'seat', ...r, seed: WORLD_SEED }); }, () => { settle(); close(1011, 'Try again'); });
        return;
      }
      if (id < 0 || !this.room || this.sockets.get(id) !== ws) return;
      if (m.t === 'i') this.room.input(id, m.b, m.v); else if (m.t === 'cmd') this.room.command(id, m.cmd);
      else if (m.t === 'leave') { this.sockets.delete(id); this.part(this.room.seats.get(id)!.token); id = -1; close(1000, 'Left'); }
    });
    ws.addEventListener('close', () => { bye(); close(1000, 'Closed'); }); ws.addEventListener('error', bye);
  }
  /** Seats a player: back into their own place, or in with the hero they bring, or as somebody new. */
  private async join(name: string, key: string, visit: number, send: (m: Down) => void, open: () => boolean): Promise<{ id: number; token: string } | Gone | null> {
    let room = this.room; if (!room) return 'missing';
    const back = () => { const live = room!.seatByToken(key); if (live >= 0) this.dismiss(live, 'replaced', true); return room!.gone.has(key) ? room!.join(name, send, { resume: key }) : null; };
    const own = key && back(); if (own) return own;
    if (!this.visit && visit >= 0) return 'missing';                           // the visit is over and its code went to another room
    if (this.visit) { if (visit < 0) return 'visit'; const seat = room.join(name, send, { token: mint(), ready: visit }); if (seat) void this.persist(); return seat ?? 'full'; }
    if (room.full(this.coming.size) || this.coming.has(key)) return 'full';
    const token = key || mint(); this.coming.add(token);
    try {
      let hero: Opened | null = null, use = token; const body = JSON.stringify({ room: this.code, name });
      if (key) { const r = await stub(this.env.HEROES, key).fetch('https://hero/open', { method: 'POST', body, headers: { 'X-Hero': key } }); if (r.ok) hero = await r.json() as Opened; else if (r.status !== 404) throw new Error('hero ' + r.status); }
      if (!hero) { use = mint(); const r = await stub(this.env.HEROES, use).fetch('https://hero/create', { method: 'POST', body }); if (!r.ok) throw new Error('hero ' + r.status); }
      room = this.room; if (!room) return 'missing'; if (isNewer(hero?.save)) return 'newer';                // never start afresh over a hero we cannot read
      const save = readSave(hero?.save) ?? undefined; if (save) this.stored.set(use, gist(save));
      const seat = open() ? room.join(name || hero?.name || '', send, { token: use, save, visit: true }) : null; if (seat) void this.persist(); return seat;
    } finally { this.coming.delete(token); }
  }
  /** The connection is gone but the player may come back: hold the place. */
  private away(id: number) { const s = this.room?.seats.get(id); this.sockets.delete(id); if (!s) return; this.room!.drop(id); void this.keep(s.token); void this.persist(); }
  /** Ends a connection from our side. */
  private dismiss(id: number, why: Gone, hold: boolean) { const ws = this.sockets.get(id), s = this.room?.seats.get(id); this.sockets.delete(id); try { ws?.send(JSON.stringify({ t: 'gone', why } satisfies Down)); ws?.close(1000, why); } catch { /* already closed */ } if (hold && s) { this.room!.drop(id); void this.keep(s.token); } else if (s) this.room!.leave(id); }
  /** The player chose to leave: free the place at once, and store the hero before the room may close. */
  private part(token: string) { const name = this.room!.heroes().find(h => h.token === token)?.p.name ?? '', save = this.room!.release(token); if (!save) return; this.leaving.set(token, { save, name }); void this.keep(token).then(() => this.persist()); }
  /** The hero is wanted in another room. */
  private evict(token: string): Response {
    const left = this.leaving.get(token), id = this.room?.seatByToken(token) ?? -1; if (left) { this.leaving.delete(token); return Response.json(left.save); }
    const save = this.room?.release(token); if (!save) return new Response(null, { status: 404 });
    if (id >= 0) this.dismiss(id, 'replaced', false); this.stored.delete(token); void this.persist(); return Response.json(save);
  }
  /** Writes a hero to their own record, if anything worth keeping changed. */
  private async keep(token: string) {
    if (this.visit) { this.leaving.delete(token); return; }
    const left = this.leaving.get(token), p = this.room?.heroes().find(h => h.token === token)?.p, save = left?.save ?? (p && this.room!.checkpoint().players.find(q => q.token === token)!.save); if (!save) return; const g = gist(save);
    if (this.stored.get(token) !== g) for (let k = 0; k < 3; k++) try {
      const r = await stub(this.env.HEROES, token).fetch('https://hero/store', { method: 'POST', body: JSON.stringify({ room: this.code, save, name: left?.name ?? p?.name }) });
      if (r.ok) this.stored.set(token, g);
      else if (r.status === 409) { const id = this.room?.seatByToken(token) ?? -1; if (id >= 0) this.dismiss(id, 'replaced', false); this.room?.release(token); }    // plays elsewhere now, and that room's copy counts
      break;
    } catch { /* try again */ }
    if (left) { this.leaving.delete(token); this.stored.delete(token); }
  }
  /** Stores the room, or removes it once nobody has a place in it. */
  private async persist() {
    const room = this.room; if (!room) return; const { storage } = this.state;
    if (room.sim.tick && !room.seats.size && !room.gone.size && !this.coming.size && !this.leaving.size) { this.stop(); this.room = null; this.alarmAt = 0; await Promise.all([storage.deleteAlarm(), storage.deleteAll()]); return; }
    void storage.put('room', { ...room.checkpoint(), code: this.code, visit: this.visit });
    if (this.alarmAt < Date.now() + this.times.empty * 1000 * 0.7) { this.alarmAt = Date.now() + this.times.empty * 1000; void storage.setAlarm(this.alarmAt); }
  }
  /** Set ahead of time by `persist`: if it goes off with nobody here, the room is over. */
  async alarm() {
    const room = this.room; this.alarmAt = 0; if (room && (room.seats.size || this.coming.size)) return this.persist();
    if (room) await Promise.all(room.heroes().map(h => this.keep(h.token))); this.stop(); this.room = null; await this.state.storage.deleteAll();
  }
  private stop() { if (this.timer) clearInterval(this.timer); this.timer = null; }
  private start() {
    if (this.timer) return; this.last = Date.now(); this.owed = 0;
    this.timer = setInterval(() => {
      const now = Date.now(), room = this.room; if (!room) { this.stop(); return; } this.owed += (now - this.last) * HZ / 1000; this.last = now;
      if (this.owed > 30) { this.late++; this.owed = 30; }                   // never spiral after a stall
      while (this.owed >= 1) { room.step(); this.owed--; if (++this.beat % HZ === 0) this.second(room); }
      // Nobody is connected: time stands still, nothing is billed, and the places wait in storage.
      if (!room.seats.size) { this.stop(); void this.persist(); }
    }, 16);
  }
  private second(room: Room) {
    const t = room.sim.tick, s = this.beat / HZ;
    for (const q of [...room.seats.values()]) if (t - q.heard > this.times.silent * HZ) { const ws = this.sockets.get(q.id); this.away(q.id); try { ws?.close(1000, 'Silent'); } catch { /* already closed */ } } else if (t - q.moved > this.times.idle * HZ) this.dismiss(q.id, 'idle', true);
    if (s % this.times.hero === 0) for (const q of room.seats.values()) void this.keep(q.token); if (s % this.times.checkpoint === 0) void this.persist();
  }
}
