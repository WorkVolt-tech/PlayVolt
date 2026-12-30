// Client half of the netcode: predict our own movement at once, replay unacknowledged inputs on
// every snapshot, and show everyone else slightly in the past so they move smoothly.
import { stepPlayer, type Input, type Player } from '../sim/player.ts';
import type { Ev } from '../sim/sim.ts'; import type { World } from '../sim/world.ts'; import type { InputRow, Snap } from './protocol.ts';
export const DELAY = 6.5;                                     // ticks of interpolation delay, just over two snapshots
export class Prediction {
  me: Player | null = null; prev = { x: 0, y: 0 }; err = { x: 0, y: 0 }; snaps: Snap[] = []; events: Ev[] = []; maxError = 0; /** Tick of the world currently on screen. */ view = 0;
  private world: World; private send: (b: InputRow[], view: number) => void; private pending: Input[] = []; private out: InputRow[] = []; private seq = 0;
  constructor(world: World, send: (b: InputRow[], view: number) => void) { this.world = world; this.send = send; }
  /** After a reconnect the server restarts input numbering, so the client must too. */
  reset() { this.me = null; this.snaps = []; this.pending = []; this.out = []; this.seq = 0; this.view = 0; this.err = { x: 0, y: 0 }; }
  receive(s: Snap) {
    if (this.snaps.length && s.tick <= this.snaps[this.snaps.length - 1].tick) return;                     // arrived out of order
    this.snaps.push(s); if (this.snaps.length > 30) this.snaps.shift(); this.events.push(...s.ev);
    const old = this.me, b = s.me.b ?? old?.b; if (!b) return; const me: Player = { ...s.me, b }; this.pending = this.pending.filter(i => i.seq > s.ack);
    for (const i of this.pending) stepPlayer(this.world, me, i);
    if (old) {
      const dx = old.x - me.x, dy = old.y - me.y, d = Math.hypot(dx, dy);
      if (d > 3) { this.prev = { x: me.x, y: me.y }; this.err = { x: 0, y: 0 }; }                          // travel or respawn: cut, do not glide
      else if (d > 1e-6) { this.maxError = Math.max(this.maxError, d); this.err.x += dx; this.err.y += dy; this.prev.x -= dx; this.prev.y -= dy; }
    } else this.prev = { x: me.x, y: me.y };
    this.me = me;
  }
  tick(mx: number, my: number, btn: number) {
    if (!this.me) return; const i: Input = { seq: this.seq++, mx: Math.round(mx * 100), my: Math.round(my * 100), btn };
    this.prev = { x: this.me.x, y: this.me.y }; if (this.pending.length < 120) this.pending.push(i);
    stepPlayer(this.world, this.me, i); this.err.x *= 0.88; this.err.y *= 0.88;
    this.out.push([i.seq, i.mx, i.my, i.btn]); if (this.out.length >= 2) { this.send(this.out, Math.floor(this.view)); this.out = []; }
  }
  get unacked() { return this.pending.length; }
  /** The two snapshots around a tick and how far between them it lies. */
  around(tick: number): [Snap, Snap, number] | null {
    const s = this.snaps; if (!s.length) return null;
    for (let i = s.length - 1; i > 0; i--) if (s[i - 1].tick <= tick) return [s[i - 1], s[i], Math.min(1.5, (tick - s[i - 1].tick) / (s[i].tick - s[i - 1].tick))];
    return [s[0], s[0], 0];
  }
}
