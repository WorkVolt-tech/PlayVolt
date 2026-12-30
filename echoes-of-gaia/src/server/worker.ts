// Cloudflare Worker and Durable Object around the shared Room. Preview only: no accounts, no
// database, no rewards, and rooms are not yet checkpointed (roadmap step 6).
import { Room } from '../net/room.ts'; import { WORLD_SEED } from '../sim/atlas.ts'; import { HOLD_SECONDS, type Down } from '../net/protocol.ts';
interface Stub { fetch(r: Request | string): Promise<Response> }
interface Env { ROOMS: { idFromName(n: string): unknown; get(id: unknown): Stub }; ALLOWED_ORIGINS?: string }
interface Socket { accept(): void; send(s: string): void; close(c?: number, r?: string): void; addEventListener(t: string, f: (e: { data?: unknown }) => void): void }
const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ';                    // no I or O: they read as digits
const newCode = () => Array.from(crypto.getRandomValues(new Uint8Array(4)), b => LETTERS[b % LETTERS.length]).join('');

export default { async fetch(req: Request, env: Env): Promise<Response> {
  const url = new URL(req.url), origin = req.headers.get('Origin'), ok = !env.ALLOWED_ORIGINS || (!!origin && env.ALLOWED_ORIGINS.split(',').includes(origin));
  const cors = { 'Access-Control-Allow-Origin': ok && origin ? origin : 'null', Vary: 'Origin' };
  if (!ok) return new Response('Origin not allowed', { status: 403 });
  if (url.pathname === '/new' && req.method === 'POST') {
    for (let k = 0; k < 6; k++) { const code = newCode(), r = await env.ROOMS.get(env.ROOMS.idFromName(code)).fetch('https://room/claim'); if (r.status === 201) return Response.json({ code }, { headers: cors }); }
    return new Response('Try again', { status: 503, headers: cors });
  }
  const code = url.searchParams.get('code') ?? '';
  if (url.pathname !== '/room' || !/^[A-Z]{4}$/.test(code)) return new Response('Not found', { status: 404, headers: cors });
  return env.ROOMS.get(env.ROOMS.idFromName(code)).fetch(req);
} };

export class WildRoom {
  private room: Room | null = null; private timer: ReturnType<typeof setInterval> | null = null; private last = 0; private owed = 0; private late = 0; private empty = 0; private sockets = new Map<number, Socket>();
  async fetch(req: Request): Promise<Response> {
    const path = new URL(req.url).pathname;
    if (path === '/claim') { if (this.room) return new Response(null, { status: 409 }); this.room = new Room(WORLD_SEED, () => crypto.randomUUID()); this.start(); return new Response(null, { status: 201 }); }
    if (req.headers.get('Upgrade') !== 'websocket') return Response.json(this.room ? { tick: this.room.sim.tick, seats: this.room.seats.size, held: this.room.gone.size, enemies: this.room.sim.enemies.size, cached: this.room.sim.world.cached, late: this.late } : { room: null });
    const pair = new (globalThis as unknown as { WebSocketPair: new () => Record<string, Socket> }).WebSocketPair(), [client, ws] = Object.values(pair);
    ws.accept(); let id = -1;
    const send = (m: Down) => { try { ws.send(JSON.stringify(m)); } catch { /* the close event handles it */ } };
    const bye = () => { if (id >= 0 && this.sockets.get(id) === ws) { this.sockets.delete(id); this.room?.drop(id); } id = -1; };
    ws.addEventListener('message', e => {
      if (typeof e.data !== 'string' || e.data.length > 2000) { ws.close(1008, 'Invalid message'); return; }
      let m: Record<string, unknown>; try { m = JSON.parse(e.data); } catch { return; } if (!m || typeof m !== 'object') return;
      const room = this.room;
      if (m.t === 'join' && id < 0) {
        if (!room) { send({ t: 'gone', why: 'missing' }); ws.close(1000, 'No such room'); return; }
        const token = typeof m.token === 'string' ? m.token : undefined;
        if (token) { const live = room.seatByToken(token); if (live >= 0) { const old = this.sockets.get(live); this.sockets.delete(live); room.drop(live); try { old?.send('{"t":"gone","why":"replaced"}'); old?.close(1000, 'Replaced'); } catch { /* already closed */ } } }
        const seat = room.join(String(m.name ?? ''), send, { resume: token });
        if (!seat) { send({ t: 'gone', why: 'full' }); ws.close(1000, 'Room full'); return; }
        id = seat.id; this.sockets.set(id, ws); this.start(); send({ t: 'seat', ...seat, seed: room.seed });
      } else if (id < 0 || !room || this.sockets.get(id) !== ws) return;
      else if (m.t === 'i') room.input(id, m.b, m.v); else if (m.t === 'cmd') room.command(id, m.cmd);
      else if (m.t === 'leave') { this.sockets.delete(id); room.leave(id); id = -1; ws.close(1000, 'Left'); }
    });
    ws.addEventListener('close', bye); ws.addEventListener('error', bye);
    return new Response(null, { status: 101, webSocket: client } as unknown as ResponseInit);
  }
  private start() {
    if (this.timer) return; this.last = Date.now(); this.owed = 0; this.empty = 0;
    this.timer = setInterval(() => {
      const now = Date.now(), room = this.room!; this.owed += (now - this.last) * 60 / 1000; this.last = now;
      if (this.owed > 30) { this.late++; this.owed = 30; }                                                  // never spiral after a stall
      while (this.owed >= 1) { room.step(); this.owed--; if (room.seats.size) this.empty = 0; else this.empty++; }
      if (this.empty > HOLD_SECONDS * 60) { clearInterval(this.timer!); this.timer = null; this.room = null; }         // everyone's seat has expired: close the room and stop billing
    }, 16);
  }
}
