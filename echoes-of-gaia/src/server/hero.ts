// One co-op hero: the save the server trusts, and which room may play it. A hero is in one room at
// most, because only the room named here may store it. The object's name is the hero's secret key.
import type { Save } from '../sim/save.ts'; import { stub, type Env, type State } from './runtime.ts';
interface Record { save: Save | null; name: string; room: string }
export interface Opened { save: Save | null; name: string }
const DAYS = 90, KEEP = DAYS * 86400e3;
export class WildHero {
  private state: State; private env: Env; private turn: Promise<unknown> = Promise.resolve();
  constructor(state: State, env: Env) { this.state = state; this.env = env; }
  /** One request at a time, so two rooms can never open the same hero together. */
  fetch(req: Request): Promise<Response> { const r = this.turn.then(() => this.answer(req)); this.turn = r.catch(() => {}); return r; }
  private async answer(req: Request): Promise<Response> {
    const path = new URL(req.url).pathname, body = await req.json() as { room: string; name?: string; save?: Save }, { storage } = this.state, h = await storage.get<Record>('hero'), was = h?.save;
    const put = async (n: Record) => { /* The last save of an older version stays beside the new one. */ if (was && n.save && was.v !== n.save.v) await storage.put('hero-v' + was.v, was); await storage.put('hero', n); await storage.setAlarm(Date.now() + KEEP); };
    if (path === '/create') { if (h) return new Response(null, { status: 409 }); await put({ save: null, name: body.name ?? '', room: body.room }); return new Response(null, { status: 201 }); }
    if (!h) return new Response(null, { status: 404 });              // unknown keys leave nothing behind
    if (path === '/open') {
      // Still in another room: that room gives the hero up first and hands over the newest save.
      if (h.room && h.room !== body.room) { const r = await stub(this.env.ROOMS, h.room).fetch('https://room/evict', { method: 'POST', body: req.headers.get('X-Hero') }); if (r.ok) h.save = await r.json() as Save; }
      h.room = body.room; await put(h); return Response.json({ save: h.save, name: h.name } satisfies Opened);
    }
    if (path === '/store') { if (h.room !== body.room) return new Response(null, { status: 409 }); await put({ ...h, save: body.save!, name: body.name ?? h.name }); return new Response(null, { status: 204 }); }
    return new Response(null, { status: 404 });
  }
  async alarm() { await this.state.storage.deleteAll(); }
}
