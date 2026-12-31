// The pictures of one figure that are in use. There are far too many moments to keep them all, so a fixed number of
// places holds the ones seen most lately. A worker draws ahead; until a picture arrives, the last one stays up.
import * as THREE from 'three'; import { CELL, type Persona } from './figure.ts'; import { ANIM, type Anim } from '../hero.ts'; import { paint, type Done, type Order } from './worker.ts'; import Artist from './worker.ts?worker&inline';
const SIDE = 8, SLOTS = SIDE * SIDE, NAMES = Object.keys(ANIM) as Anim[], reels = new Map<string, Reel>(), asks = new Map<number, [Order, (d: Done) => void]>(); let worker: Worker | null | undefined, serial = 0;
/** Some pages forbid workers. Then pictures are drawn here, within a small share of each frame. */
const artist = () => { if (worker === undefined) { try { worker = new Artist(); worker.onmessage = (e: MessageEvent<Done>) => { if (e.data.id) reels.get(e.data.id)?.take(e.data); else { asks.get(e.data.key)?.[1](e.data); asks.delete(e.data.key); } }; worker.onerror = () => { worker = null; for (const r of reels.values()) r.lost(); for (const [o, f] of asks.values()) f(paint(o)); asks.clear(); }; } catch { worker = null; } } return worker; };
/** One picture for a menu, drawn away from the page as well. */
export const sketch = (o: Omit<Order, 'id' | 'key'>) => new Promise<Done>(done => { const w = artist(), q: Order = { ...o, id: '', key: ++serial }; if (!w) { setTimeout(() => done(paint(q)), 0); return; } asks.set(q.key, [q, done]); w.postMessage(q); });
/** A picture as one number: direction, animation, and halves of a frame. */
const code = (a: Anim, t: number, dir: number) => (dir * NAMES.length + NAMES.indexOf(a)) * 64 + Math.round(t * 2);
/** Pixels to a unit: as fine as the screen can show. */
export const fineness = () => { const tall = Math.min(innerHeight, innerWidth * 1.6) * Math.min(devicePixelRatio, 1.5); return tall / 14 > 58 ? 3 : 2; };
export class Reel {
  readonly cols = SIDE; readonly rows = SIDE; readonly color: THREE.DataTexture; readonly normal: THREE.DataTexture; readonly id = String(++serial); private px = fineness(); private N = CELL * this.px; private who: Persona; private arm: number; private cls: number;
  private held = new Int32Array(SLOTS).fill(-1); private used = new Float64Array(SLOTS); private fresh = new Uint8Array(SLOTS); private at = new Map<number, number>(); private wants: number[] = []; private sent = new Set<number>(); private shown = -1; private clock = 0; /** Pictures drawn, for tests. */ drawn = 0;
  constructor(who: Persona, arm: number, cls: number) { this.who = who; this.arm = arm; this.cls = cls; const S = this.N * SIDE, make = (n: number, f: THREE.PixelFormat) => { const t = new THREE.DataTexture(new Uint8Array(S * S * n), S, S, f); t.magFilter = t.minFilter = THREE.NearestFilter; return t; }; this.color = make(4, THREE.RGBAFormat); this.color.colorSpace = THREE.SRGBColorSpace; this.normal = make(2, THREE.RGFormat); this.normal.image.data!.fill(128); reels.set(this.id, this); }
  private order(key: number): Order { const [rest, half] = [Math.floor(key / 64), key % 64]; return { id: this.id, key, who: this.who, a: NAMES[rest % NAMES.length], t: half / 2, yaw: Math.floor(rest / NAMES.length) * Math.PI / 4, arm: this.arm, cls: this.cls, px: this.px }; }
  private want(key: number, first: boolean) { if (this.at.has(key) || this.sent.has(key)) return; const i = this.wants.indexOf(key); if (i >= 0) { if (!first) return; this.wants.splice(i, 1); } if (first) this.wants.unshift(key); else this.wants.push(key); if (this.wants.length > 40) this.wants.length = 40; }
  /** Where the picture for this moment is, or the best there is until it has been drawn. */
  show(a: Anim, t: number, dir: number): number {
    const key = code(a, t, dir), cycle = a === 'run' || a === 'walk' || a === 'idle', n = ANIM[a] * 2, h = Math.round(t * 2); this.want(key, true); for (let i = 1; i < (cycle ? 16 : 14); i++) { const u = cycle ? (h + i) % n : h + i; if (u < n - (cycle ? 0 : 1)) this.want(code(a, u / 2, dir), false); }
    if (this.shown < 0) { this.take(paint(this.order(key))); this.wants = this.wants.filter(k => k !== key); } this.pump(); let s = this.at.get(key); if (s === undefined) for (let i = 1; i < 4 && s === undefined; i++) s = this.at.get(code(a, Math.max(0, cycle ? (h - i + n) % n : h - i) / 2, dir)); if (s === undefined) s = this.shown; this.shown = s; this.used[s] = ++this.clock; return s;
  }
  private pump() { const w = artist(); if (w) while (this.sent.size < 2 && this.wants.length) { const k = this.wants.shift()!; this.sent.add(k); w.postMessage(this.order(k)); } }
  /** Draws here when there is no worker. */
  work(ms: number) { if (artist()) { this.pump(); return false; } const end = performance.now() + ms; do { const k = this.wants.shift(); if (k === undefined) break; this.take(paint(this.order(k))); } while (performance.now() < end); return false; }
  lost() { const l = [...this.sent]; this.sent.clear(); for (const k of l) this.want(k, true); }
  take(d: Done) {
    this.sent.delete(d.key); if (this.at.has(d.key)) return; let s = 0; for (let i = 0; i < SLOTS; i++) if (i !== this.shown && (s === this.shown || this.used[i] < this.used[s])) s = i; if (this.held[s] >= 0) this.at.delete(this.held[s]); this.held[s] = d.key; this.at.set(d.key, s); this.used[s] = ++this.clock; this.fresh[s] = 1; this.drawn++;
    const N = this.N, W = N * SIDE, x = s % SIDE * N, y = W - (Math.floor(s / SIDE) + 1) * N, c = this.color.image.data as unknown as Uint8Array, n = this.normal.image.data as unknown as Uint8Array; for (let j = 0; j < N; j++) { const to = (y + N - 1 - j) * W + x; c.set(d.color.subarray(j * N * 4, (j + 1) * N * 4), to * 4); n.set(d.normal.subarray(j * N * 2, (j + 1) * N * 2), to * 2); }
  }
  /** Rows to send to the graphics card before this place is shown, or null if it has them. */
  need(s: number): { start: number; count: number }[] | null { if (!this.fresh[s]) return null; this.fresh[s] = 0; const N = this.N, W = N * SIDE, x = s % SIDE * N, y = W - (Math.floor(s / SIDE) + 1) * N; return Array.from({ length: N }, (_, j) => ({ start: ((y + j) * W + x) * 4, count: N * 4 })); }
  readonly ready = false;
  dispose() { this.color.dispose(); this.normal.dispose(); reels.delete(this.id); }
}
