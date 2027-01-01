// Where the room runs. The game talks to a Host and cannot tell solo from co-op.
import { World } from '../sim/world.ts'; import type { Save } from '../sim/save.ts'; import { WORLD_SEED } from '../sim/atlas.ts';
import { Prediction } from './prediction.ts'; import { Room } from './room.ts'; import { PROTOCOL, type Command, type Down, type Gone, type Up } from './protocol.ts';
export type Status = 'connecting' | 'ready' | 'reconnecting' | 'lost' | /** This page is newer than the server. */ 'behind' | Gone;
export interface Host { /** A visit that leaves no trace on this device. */ readonly fleeting: boolean; readonly world: World; readonly net: Prediction; readonly code: string | null; readonly practice: boolean; /** Lets this player use the editor. Only solo play can grant it on this device. */ allowEditor(): void; readonly editor: boolean; undoable(): number; readonly status: Status; /** Nothing has arrived for a moment. */ readonly weak: boolean; onStatus: (s: Status) => void; step(): void; command(c: Command): void; save(): Save | null; close(leave: boolean): void }

export class SoloHost implements Host {
  readonly world = new World(WORLD_SEED); readonly net: Prediction; readonly code = null; readonly status = 'ready' as const; readonly weak = false; onStatus: (s: Status) => void = () => {}; readonly room: Room; readonly practice: boolean; readonly fleeting: boolean; private id: number;
  constructor(save: Save | null, practice = false, trial = false) {
    this.practice = practice; this.fleeting = practice || trial; this.room = new Room(WORLD_SEED, () => 'solo'); this.net = new Prediction(this.world, (b, v) => this.room.input(this.id, b, v));
    this.id = this.room.join('You', s => this.net.receive(s), practice ? { practice } : save ? { save } : {})!.id;
  }
  get editor() { return this.room.seats.get(this.id)!.admin; } allowEditor() { this.room.seats.get(this.id)!.admin = true; } undoable() { return this.room.sim.undoable(this.id); }
  step() { this.room.step(); }
  command(c: Command) { this.room.command(this.id, c); }
  save() { return this.fleeting ? null : this.room.save(this.id); }
  close() {}
}

const RETRY = [400, 800, 1500, 3000, 5000, 8000, 8000, 8000];
/** ms without a word from the server before we say so, and before we give the connection up as dead. */
const WEAK = 1200, DEAD = 6000;
export class OnlineHost implements Host {
  readonly world = new World(WORLD_SEED); readonly net: Prediction; readonly code: string; readonly practice = false; readonly fleeting: boolean; private visit?: number; status: Status = 'connecting'; onStatus: (s: Status) => void = () => {};
  readonly editor = false; allowEditor() {} undoable() { return 0; }
  private ws: WebSocket | null = null; private token = ''; private tries = 0; private closed = false; private timer = 0; private pulse = 0; private heard = performance.now(); private url: string; private name: string; private onSeat: (token: string) => void;
  /** token: our hero's key, if we have one. onSeat: called with the key whenever the server confirms our seat. visit: 0 to come as the ready-made adventurer, in a room made for a visit. */
  constructor(server: string, code: string, name: string, token: string, onSeat: (token: string) => void, visit?: number) {
    this.visit = visit; this.fleeting = visit !== undefined;
    this.token = token; this.onSeat = onSeat;
    this.url = server.replace(/^http/, 'ws').replace(/\/$/, '') + '/room?code=' + code; this.code = code; this.name = name;
    this.net = new Prediction(this.world, (b, v) => this.send({ t: 'i', b, v })); this.open();
    addEventListener('online', this.wake); document.addEventListener('visibilitychange', this.wake);
    this.pulse = window.setInterval(() => { if (document.visibilityState === 'visible' && this.status === 'ready' && performance.now() - this.heard > DEAD) this.broken(); }, 1000);
  }
  get weak() { return this.status === 'ready' && performance.now() - this.heard > WEAK; }
  private set(s: Status) { this.status = s; this.onStatus(s); }
  private send(m: Up) { if (this.ws?.readyState === 1) this.ws.send(JSON.stringify(m)); }
  /** Back online, or the page is on screen again. */
  private wake = () => {
    if (document.visibilityState !== 'visible' || this.closed) return; this.heard = performance.now();
    if (this.status !== 'ready' && (!this.ws || this.ws.readyState > 1)) { clearTimeout(this.timer); this.tries = 0; this.set(this.net.me || this.token ? 'reconnecting' : 'connecting'); this.open(); }
  };
  private open() {
    const ws = this.ws = new WebSocket(this.url);
    ws.onopen = () => { this.net.reset(); this.send({ t: 'join', v: PROTOCOL, name: this.name, ...(this.token ? { token: this.token } : {}), ...(this.visit !== undefined ? { visit: this.visit } : {}) }); };
    ws.onmessage = e => {
      if (ws !== this.ws) return; const m = JSON.parse(e.data as string) as Down; this.heard = performance.now();
      if (m.t === 'seat') { this.token = m.token; this.tries = 0; this.onSeat(m.token); this.set('ready'); }
      else if (m.t === 's') this.net.receive(m); else { this.closed = true; this.set(m.why === 'old' && (m.v ?? 0) < PROTOCOL ? 'behind' : m.why); }
    };
    ws.onclose = () => { if (ws === this.ws) this.broken(); };
  }
  private broken() {
    const ws = this.ws; this.ws = null; ws?.close(); if (this.closed) return; clearTimeout(this.timer);
    if (this.tries >= RETRY.length) { this.set('lost'); return; } this.set(this.token ? 'reconnecting' : 'connecting');
    // A page nobody is looking at waits: joining from the background would leave the hero standing about undefended. `wake` picks this up.
    if (document.visibilityState === 'visible') this.timer = window.setTimeout(() => this.open(), RETRY[this.tries++] * (1 + Math.random() * 0.4));
  }
  step() {}
  command(cmd: Command) { this.send({ t: 'cmd', cmd }); }
  save() { return null; }                                      // the server keeps co-op heroes
  close(leave: boolean) { this.closed = true; clearTimeout(this.timer); clearInterval(this.pulse); if (leave) this.send({ t: 'leave' }); this.ws?.close(); removeEventListener('online', this.wake); document.removeEventListener('visibilitychange', this.wake); }
}

/** Is this room a visit, where everyone plays a ready-made hero? A room nobody knows is not. */
export async function isVisit(server: string, code: string): Promise<boolean> { const r = await fetch(server.replace(/\/$/, '') + '/look?code=' + code, { signal: AbortSignal.timeout(10000) }); if (r.status === 429) throw new Error('slow down'); return r.ok && ((await r.json()) as { visit: boolean }).visit; }
/** Asks the server for a new room. visit: one for ready-made heroes, where nothing is kept. */
export async function createRoom(server: string, visit = false): Promise<string> { const r = await fetch(server.replace(/\/$/, '') + (visit ? '/new?visit=1' : '/new'), { method: 'POST', signal: AbortSignal.timeout(10000) }); if (r.status === 429) throw new Error('slow down'); if (!r.ok) throw new Error('create failed'); return ((await r.json()) as { code: string }).code; }
