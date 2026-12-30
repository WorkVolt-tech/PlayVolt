// Where the room runs. The game talks to a Host and cannot tell solo from co-op.
import { World } from '../sim/world.ts'; import type { Save } from '../sim/save.ts'; import { WORLD_SEED } from '../sim/atlas.ts';
import { Prediction } from './prediction.ts'; import { Room } from './room.ts'; import type { Command, Down, Up } from './protocol.ts';
export type Status = 'connecting' | 'ready' | 'reconnecting' | 'full' | 'missing' | 'replaced' | 'lost';
export interface Host { readonly world: World; readonly net: Prediction; readonly code: string | null; readonly practice: boolean; readonly status: Status; onStatus: (s: Status) => void; step(): void; command(c: Command): void; save(): Save | null; close(leave: boolean): void }

export class SoloHost implements Host {
  readonly world = new World(WORLD_SEED); readonly net: Prediction; readonly code = null; readonly status = 'ready' as const; onStatus: (s: Status) => void = () => {}; readonly room: Room; readonly practice: boolean; private id: number;
  constructor(save: Save | null, practice = false) {
    this.practice = practice; this.room = new Room(WORLD_SEED, () => 'solo'); this.net = new Prediction(this.world, (b, v) => this.room.input(this.id, b, v));
    this.id = this.room.join('You', s => this.net.receive(s), practice ? { practice } : save ? { save } : {})!.id;
  }
  step() { this.room.step(); }
  command(c: Command) { this.room.command(this.id, c); }
  save() { return this.practice ? null : this.room.save(this.id); }
  close() {}
}

const RETRY = [400, 800, 1500, 3000, 5000, 8000, 8000, 8000];
export class OnlineHost implements Host {
  readonly world = new World(WORLD_SEED); readonly net: Prediction; readonly code: string; readonly practice = false; status: Status = 'connecting'; onStatus: (s: Status) => void = () => {};
  private ws: WebSocket | null = null; private token = ''; private tries = 0; private closed = false; private timer = 0; private url: string; private name: string; private onSeat: (token: string) => void;
  /** token: from an earlier visit to this room. onSeat: called whenever the server confirms our seat. */
  constructor(server: string, code: string, name: string, token: string, onSeat: (token: string) => void) {
    this.token = token; this.onSeat = onSeat;
    this.url = server.replace(/^http/, 'ws').replace(/\/$/, '') + '/room?code=' + code; this.code = code; this.name = name;
    this.net = new Prediction(this.world, (b, v) => this.send({ t: 'i', b, v })); this.open();
    addEventListener('online', this.wake); document.addEventListener('visibilitychange', this.wake);
  }
  private set(s: Status) { this.status = s; this.onStatus(s); }
  private send(m: Up) { if (this.ws?.readyState === 1) this.ws.send(JSON.stringify(m)); }
  private wake = () => { if (this.status === 'reconnecting' && document.visibilityState === 'visible') { clearTimeout(this.timer); this.open(); } };
  private open() {
    const ws = this.ws = new WebSocket(this.url);
    ws.onopen = () => { this.net.reset(); this.send({ t: 'join', name: this.name, ...(this.token ? { token: this.token } : {}) }); };
    ws.onmessage = e => {
      if (ws !== this.ws) return; const m = JSON.parse(e.data as string) as Down;
      if (m.t === 'seat') { this.token = m.token; this.tries = 0; this.onSeat(m.token); this.set('ready'); }
      else if (m.t === 's') this.net.receive(m); else { this.closed = true; this.set(m.why); }
    };
    ws.onclose = () => { if (ws !== this.ws || this.closed) return; if (this.tries >= RETRY.length) { this.set('lost'); return; } this.set(this.token ? 'reconnecting' : 'connecting'); this.timer = window.setTimeout(() => this.open(), RETRY[this.tries++]); };
  }
  step() {}
  command(cmd: Command) { this.send({ t: 'cmd', cmd }); }
  save() { return null; }                                      // co-op journeys are temporary until accounts arrive in step 10
  close(leave: boolean) { this.closed = true; clearTimeout(this.timer); if (leave) this.send({ t: 'leave' }); this.ws?.close(); removeEventListener('online', this.wake); document.removeEventListener('visibilitychange', this.wake); }
}

/** Asks the server for a new room. */
export async function createRoom(server: string): Promise<string> { const r = await fetch(server.replace(/\/$/, '') + '/new', { method: 'POST', signal: AbortSignal.timeout(10000) }); if (!r.ok) throw new Error('create failed'); return ((await r.json()) as { code: string }).code; }
/** Gives up a seat in another room, so a player only ever holds one. Best effort: the seat also expires by itself. */
export function releaseSeat(server: string, code: string, token: string): Promise<void> {
  return new Promise(done => { const ws = new WebSocket(server.replace(/^http/, 'ws').replace(/\/$/, '') + '/room?code=' + code), end = () => { ws.close(); done(); }; setTimeout(end, 3000);
    ws.onopen = () => ws.send(JSON.stringify({ t: 'join', name: '', token } satisfies Up)); ws.onmessage = e => { const m = JSON.parse(e.data as string) as Down; if (m.t === 'seat') ws.send('{"t":"leave"}'); if (m.t !== 's') end(); }; ws.onerror = end; });
}
