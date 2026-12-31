// The pictures of one figure that are in use. There are far too many moments to keep them all, so a fixed number of
// places holds the ones seen most lately. A worker draws ahead; until a picture arrives, the last one stays up.
import * as THREE from 'three'; import { CELL } from './cell.ts'; import { ROUND } from './people.ts'; import { ANIM, type Anim } from '../hero.ts'; import { paint, type Done, type Order } from './worker.ts'; import Artist from './worker.ts?worker&inline';
type Doing = Anim | 'work'; const LONG: Record<Doing, number> = { ...ANIM, work: ROUND }, NAMES = Object.keys(LONG) as Doing[], reels = new Map<string, Reel>(), asks = new Map<number, [Order, (d: Done) => void]>(); let worker: Worker | null | undefined, serial = 0;
/** Some pages forbid workers. Then pictures are drawn here, within a small share of each frame. */
const artist = () => { if (worker === undefined) { try { worker = new Artist(); worker.onmessage = (e: MessageEvent<Done>) => { if (e.data.id) reels.get(e.data.id)?.take(e.data); else { asks.get(e.data.key)?.[1](e.data); asks.delete(e.data.key); } }; worker.onerror = () => { worker = null; for (const r of reels.values()) r.lost(); for (const [o, f] of asks.values()) f(paint(o)); asks.clear(); }; } catch { worker = null; } } return worker; };
/** One picture for a menu, drawn away from the page as well. */
export const sketch = (o: Omit<Order, 'id' | 'key'>) => new Promise<Done>(done => { const w = artist(), q: Order = { ...o, id: '', key: ++serial }; if (!w) { setTimeout(() => done(paint(q)), 0); return; } asks.set(q.key, [q, done]); w.postMessage(q); });
/** Pixels to a unit: as fine as the screen can show. */
export const fineness = () => { const tall = Math.min(innerHeight, innerWidth * 1.6) * Math.min(devicePixelRatio, 1.5); return tall / 14 > 58 ? 3 : 2; };
/** What people do over and over. */
const ROUNDS = new Set<string>(['run', 'walk', 'idle', 'work']);
export class Reel {
  readonly cols: number; readonly rows: number; readonly color: THREE.DataTexture; readonly normal: THREE.DataTexture; readonly id = String(++serial); private px = fineness(); private N = CELL * this.px; private of: string | number; private arm: number; /** Pictures to a frame. Villagers move less, and there are many of them. */ private fine: number;
  private held: Int32Array; private used: Float64Array; private fresh: Uint8Array; private at = new Map<number, number>(); private wants: number[] = []; private sent = new Set<number>(); private shown = -1; private clock = 0; /** Pictures drawn, for tests. */ drawn = 0;
  /** of: a look from lookOf, or a villager's place in FOLK. */
  constructor(of: string | number, arm = 0) { const folk = typeof of === 'number'; this.of = of; this.arm = arm; this.fine = folk ? 1 : 2; this.cols = this.rows = folk ? 5 : 8; const n = this.cols * this.rows; this.held = new Int32Array(n).fill(-1); this.used = new Float64Array(n); this.fresh = new Uint8Array(n); const S = this.N * this.cols, make = (n: number, f: THREE.PixelFormat) => { const t = new THREE.DataTexture(new Uint8Array(S * S * n), S, S, f); t.magFilter = t.minFilter = THREE.NearestFilter; return t; }; this.color = make(4, THREE.RGBAFormat); this.color.colorSpace = THREE.SRGBColorSpace; this.normal = make(2, THREE.RGFormat); this.normal.image.data!.fill(128); reels.set(this.id, this); }
  /** A picture as one number: direction, animation, and parts of a frame. */
  private code(a: Doing, t: number, dir: number) { return (dir * NAMES.length + NAMES.indexOf(a)) * 64 + Math.floor(t * this.fine + 0.001); }
  private order(key: number): Order { const rest = Math.floor(key / 64); return { id: this.id, key, of: this.of, a: NAMES[rest % NAMES.length], t: key % 64 / this.fine, yaw: Math.floor(rest / NAMES.length) * Math.PI / 4, arm: this.arm, px: this.px }; }
  private want(key: number, first: boolean) { if (this.at.has(key) || this.sent.has(key)) return; const i = this.wants.indexOf(key); if (i >= 0) { if (!first) return; this.wants.splice(i, 1); } if (first) this.wants.unshift(key); else this.wants.push(key); if (this.wants.length > 40) this.wants.length = 40; }
  /** Where the picture for this moment is, or the best there is until it has been drawn. -1: nothing has been yet. */
  show(a: Doing, t: number, dir: number): number {
    const key = this.code(a, t, dir), first = key - key % 64, h = key % 64, cycle = ROUNDS.has(a), n = LONG[a] * this.fine; this.want(key, true); for (let i = 1; i < (cycle ? Math.min(n, 16) : 14); i++) { const u = cycle ? (h + i) % n : h + i; if (u < n - (cycle ? 0 : 1)) this.want(first + u, false); }
    this.pump(); let s = this.at.get(key); if (s === undefined) for (let i = 1; i < 4 && s === undefined; i++) s = this.at.get(first + Math.max(0, cycle ? (h - i + n) % n : h - i)); if (s === undefined) s = this.shown; if (s < 0) s = this.at.values().next().value ?? -1; this.shown = s; if (s >= 0) this.used[s] = ++this.clock; return s;
  }
  private pump() { const w = artist(); if (w) while (this.sent.size < 2 && this.wants.length) { const k = this.wants.shift()!; this.sent.add(k); w.postMessage(this.order(k)); } }
  /** Draws here when there is no worker. */
  work(ms: number) { if (artist()) { this.pump(); return false; } const end = performance.now() + ms; do { const k = this.wants.shift(); if (k === undefined) break; this.take(paint(this.order(k))); } while (performance.now() < end); return false; }
  lost() { const l = [...this.sent]; this.sent.clear(); for (const k of l) this.want(k, true); }
  take(d: Done) {
    this.sent.delete(d.key); if (this.at.has(d.key)) return; let s = 0; for (let i = 0; i < this.held.length; i++) if (i !== this.shown && (s === this.shown || this.used[i] < this.used[s])) s = i; if (this.held[s] >= 0) this.at.delete(this.held[s]); this.held[s] = d.key; this.at.set(d.key, s); this.used[s] = ++this.clock; this.fresh[s] = 1; this.drawn++;
    const N = this.N, W = N * this.cols, x = s % this.cols * N, y = W - (Math.floor(s / this.cols) + 1) * N, c = this.color.image.data as unknown as Uint8Array, n = this.normal.image.data as unknown as Uint8Array; for (let j = 0; j < N; j++) { const to = (y + N - 1 - j) * W + x; c.set(d.color.subarray(j * N * 4, (j + 1) * N * 4), to * 4); n.set(d.normal.subarray(j * N * 2, (j + 1) * N * 2), to * 2); }
  }
  /** Rows to send to the graphics card before this place is shown, or null if it has them. */
  need(s: number): { start: number; count: number }[] | null { if (!this.fresh[s]) return null; this.fresh[s] = 0; const N = this.N, W = N * this.cols, x = s % this.cols * N, y = W - (Math.floor(s / this.cols) + 1) * N; return Array.from({ length: N }, (_, j) => ({ start: ((y + j) * W + x) * 4, count: N * 4 })); }
  readonly ready = false;
  dispose() { this.color.dispose(); this.normal.dispose(); reels.delete(this.id); }
}
