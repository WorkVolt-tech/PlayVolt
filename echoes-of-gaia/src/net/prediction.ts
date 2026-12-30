// Client half of the netcode: predict our own movement at once, replay unacknowledged inputs on
// every snapshot, and show everyone else slightly in the past so they move smoothly.
import { stepPlayer, type Input, type Player } from '../sim/player.ts';
import type { Ev } from '../sim/sim.ts'; import type { World } from '../sim/world.ts'; import type { InputRow, Snap } from './protocol.ts';
export const DELAY = 6.5;                                     // ticks of interpolation delay, just over two snapshots
/** A snapshot with our own character filled in completely. */
export type Full = Omit<Snap, 'me'> & { me: Player };
export const DELAY_MAX = 14;
export class Prediction {
  me: Player | null = null; prev = { x: 0, y: 0 }; err = { x: 0, y: 0 }; snaps: Full[] = []; events: Ev[] = []; maxError = 0; /** Tick of the world currently on screen. */ view = 0;
  /** Smoothed time in ms from sending an input to seeing its result. */ ping = 0; /** Ticks other figures are shown in the past. Grows on an uneven connection so they keep moving smoothly. */ delay = DELAY;
  private world: World; private base: Player | null = null; private stamp: [seq: number, at: number][] = []; private uneven = 0; private lead = NaN; private send: (b: InputRow[], view: number) => void; private pending: Input[] = []; private out: InputRow[] = []; private seq = 0;
  constructor(world: World, send: (b: InputRow[], view: number) => void) { this.world = world; this.send = send; }
  /** After a reconnect the server restarts input numbering, so the client must too. */
  reset() { this.me = this.base = null; this.stamp = []; this.lead = NaN; this.snaps = []; this.pending = []; this.out = []; this.seq = 0; this.view = 0; this.err = { x: 0, y: 0 }; }
  receive(got: Snap, now = performance.now()) {
    if (!this.base && !got.me.b) return; const base = this.base = { ...this.base, ...got.me, b: got.me.b ? { ...this.base?.b, ...got.me.b } : this.base!.b } as Player, s: Full = { ...got, me: base }; this.watch(s, now);
    if (this.snaps.length && s.tick <= this.snaps[this.snaps.length - 1].tick) return;                     // arrived out of order
    this.snaps.push(s); if (this.snaps.length > 30) this.snaps.shift(); this.events.push(...s.ev);
    this.world.gates = s.g; const old = this.me, me: Player = { ...base }; this.pending = this.pending.filter(i => i.seq > s.ack);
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
    this.out.push([i.seq, i.mx, i.my, i.btn]); if (this.out.length >= 2) { this.stamp.push([i.seq, performance.now()]); if (this.stamp.length > 90) this.stamp.shift(); this.send(this.out, Math.floor(this.view)); this.out = []; }
  }
  /** Learns how long a round trip takes and how evenly snapshots arrive. */
  private watch(s: Full, now: number) {
    let at = 0; while (this.stamp.length && this.stamp[0][0] <= s.ack) at = this.stamp.shift()![1]; if (at) this.ping += (now - at - this.ping) * (this.ping ? 0.1 : 1);
    // lead: how far this snapshot is ahead of the clock. An even connection keeps it constant.
    const lead = s.tick - now * 0.06; if (Number.isNaN(this.lead) || Math.abs(lead - this.lead) > 60) { this.lead = lead; this.uneven = 0; }
    const late = Math.max(0, this.lead - lead); this.lead += (lead - this.lead) * (lead > this.lead ? 0.2 : 0.02); this.uneven = Math.max(late, this.uneven * 0.995); this.delay = Math.min(DELAY_MAX, Math.max(DELAY, this.uneven + 4));
  }
  get unacked() { return this.pending.length; }
  /** The two snapshots around a tick and how far between them it lies. */
  around(tick: number): [Full, Full, number] | null {
    const s = this.snaps; if (!s.length) return null;
    for (let i = s.length - 1; i > 0; i--) if (s[i - 1].tick <= tick) return [s[i - 1], s[i], Math.min(1.5, (tick - s[i - 1].tick) / (s[i].tick - s[i - 1].tick))];
    return [s[0], s[0], 0];
  }
}
