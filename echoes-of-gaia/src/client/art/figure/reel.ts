// The pictures of one figure that are in use. There are far too many moments to keep them all, so a fixed number of
// places holds the ones seen most lately. Workers draw ahead, whole frames before the halves between them; until a picture
// arrives, the nearest one stands in.
import * as THREE from 'three'; import { CELL } from './cell.ts'; import { ROUND } from './people.ts'; import { ANIM, type Anim } from '../hero.ts'; import { paint, type Done, type Order } from './worker.ts'; import Artist from './worker.ts?worker&inline';
type Doing = Anim | 'work'; const LONG: Record<Doing, number> = { ...ANIM, work: ROUND }, NAMES = Object.keys(LONG) as Doing[], reels = new Map<string, Reel>(), asks = new Map<number, [Order, (d: Done) => void]>(); let crew: Worker[] | null | undefined, turn = 0, serial = 0;
/** Some pages forbid workers. Then pictures are drawn here, within a small share of each frame. */
const artists = () => {
  if (crew === undefined) try {
    const got = (e: MessageEvent<Done>) => { if (e.data.id) reels.get(e.data.id)?.take(e.data); else { asks.get(e.data.key)?.[1](e.data); asks.delete(e.data.key); } }, lost = () => { if (!crew) return; for (const w of crew) w.terminate(); crew = null; for (const r of reels.values()) r.lost(); for (const [o, f] of asks.values()) f(paint(o)); asks.clear(); };
    crew = Array.from({ length: (navigator.hardwareConcurrency ?? 4) >= 6 ? 2 : 1 }, () => { const w = new Artist(); w.onmessage = got; w.onerror = lost; return w; });
  } catch { crew = null; } return crew;
};
/** The workers take turns. */
const artist = () => { const c = artists(); return c && c[turn = (turn + 1) % c.length]; };
/** One picture for a menu, drawn away from the page as well. */
export const sketch = (o: Omit<Order, 'id' | 'key'>) => new Promise<Done>(done => { const w = artist(), q: Order = { ...o, id: '', key: ++serial }; if (!w) { setTimeout(() => done(paint(q)), 0); return; } asks.set(q.key, [q, done]); w.postMessage(q); });
/** Pixels to a unit: as fine as the screen can show. */
export const fineness = () => { const tall = Math.min(innerHeight, innerWidth * 1.6) * Math.min(devicePixelRatio, 1.5); return tall / 14 > 58 ? 3 : 2; };
/** What people do over and over. */
const ROUNDS = new Set<string>(['run', 'walk', 'idle', 'work']);
/** What a hero is likely to do next, drawn while there is nothing else to draw. */
const NEXT: readonly Doing[] = ['run', 'swing0', 'dodge'];
export class Reel {
  readonly cols: number; readonly rows: number; readonly color: THREE.DataTexture; readonly normal: THREE.DataTexture; readonly id = String(++serial); private px = fineness(); private N = CELL * this.px; private of: string | number; private arm: number; /** Pictures to a frame. Villagers move less, and there are many of them. */ private fine: number;
  private held: Int32Array; private used: Float64Array; private fresh: Uint8Array; private at = new Map<number, number>(); private wants: number[] = []; private sent = new Set<number>(); private shown = -1; private clock = 0; /** Pictures drawn, moments asked for, and how many of those had to make do with another picture. For tests. */ drawn = 0; asked = 0; late = 0;
  /** of: a look from lookOf, or a villager's place in FOLK. */
  constructor(of: string | number, arm = 0) { const folk = typeof of === 'number'; this.of = of; this.arm = arm; this.fine = folk ? 1 : 2; this.cols = this.rows = folk ? 5 : 8; const n = this.cols * this.rows; this.held = new Int32Array(n).fill(-1); this.used = new Float64Array(n); this.fresh = new Uint8Array(n); const S = this.N * this.cols, make = (n: number, f: THREE.PixelFormat) => { const t = new THREE.DataTexture(new Uint8Array(S * S * n), S, S, f); t.magFilter = t.minFilter = THREE.NearestFilter; return t; }; this.color = make(4, THREE.RGBAFormat); this.color.colorSpace = THREE.SRGBColorSpace; this.normal = make(2, THREE.RGFormat); this.normal.image.data!.fill(128); reels.set(this.id, this); }
  /** A picture as one number: direction, animation, and parts of a frame. */
  private code(a: Doing, t: number, dir: number) { return (dir * NAMES.length + NAMES.indexOf(a)) * 64 + Math.floor(t * this.fine + 0.001); }
  private order(key: number): Order { const rest = Math.floor(key / 64); return { id: this.id, key, of: this.of, a: NAMES[rest % NAMES.length], t: key % 64 / this.fine, yaw: Math.floor(rest / NAMES.length) * Math.PI / 4, arm: this.arm, px: this.px }; }
  private want(key: number) { if (!this.at.has(key) && !this.sent.has(key)) this.wants.push(key); }
  /** Asks for what comes from place h on: the whole frames first, then what lies between them. */
  private ahead(first: number, h: number, n: number, cycle: boolean) { for (const odd of this.fine > 1 ? [0, 1] : [0]) for (let i = 0; i < n; i++) { const u = cycle ? (h + i) % n : h + i; if (u % this.fine === odd && u < n - (cycle ? 0 : 1)) this.want(first + u); } }
  /** Where the picture for this moment is, or the nearest there is until it has been drawn. -1: nothing has been yet. */
  show(a: Doing, t: number, dir: number): number {
    const key = this.code(a, t, dir), h = key % 64, first = key - h, cycle = ROUNDS.has(a), n = LONG[a] * this.fine; this.wants.length = 0; this.ahead(first, h, n, cycle);
    if (this.fine > 1) { if (!this.wants.length && a === 'run') for (const d of [1, 7]) for (let u = 0; u < n; u += 4) this.want(this.code(a, u / this.fine, (dir + d) % 8)); if (!this.wants.length && cycle) for (const b of NEXT) for (let u = 0; u < LONG[b] * this.fine; u += this.fine) this.want(this.code(b, u / this.fine, dir)); }
    this.pump(); let s = this.at.get(key), off = 0; while (s === undefined && ++off < (cycle ? n / 2 + 1 : n)) s = this.at.get(first + (cycle ? (h - off + n) % n : Math.max(0, h - off))) ?? (cycle || h + off < n ? this.at.get(first + (h + off) % n) : undefined);
    this.asked++; if (s === undefined || off > 1) this.late++; if (s === undefined) s = this.shown; if (s < 0) s = this.at.values().next().value ?? -1; this.shown = s; if (s >= 0) this.used[s] = ++this.clock; return s;
  }
  private pump() { const c = artists(); if (c) while (this.sent.size <= c.length && this.wants.length) { const k = this.wants.shift()!; this.sent.add(k); artist()!.postMessage(this.order(k)); } }
  /** Draws here when there is no worker. */
  work(ms: number) { if (artists()) { this.pump(); return false; } const end = performance.now() + ms; do { const k = this.wants.shift(); if (k === undefined) break; this.take(paint(this.order(k))); } while (performance.now() < end); return false; }
  lost() { const l = [...this.sent]; this.sent.clear(); this.wants.unshift(...l); }
  take(d: Done) {
    this.sent.delete(d.key); if (this.at.has(d.key)) return; let s = 0; for (let i = 0; i < this.held.length; i++) if (i !== this.shown && (s === this.shown || this.used[i] < this.used[s])) s = i; if (this.held[s] >= 0) this.at.delete(this.held[s]); this.held[s] = d.key; this.at.set(d.key, s); this.used[s] = ++this.clock; this.fresh[s] = 1; this.drawn++; this.pump();
    const N = this.N, W = N * this.cols, x = s % this.cols * N, y = W - (Math.floor(s / this.cols) + 1) * N, c = this.color.image.data as unknown as Uint8Array, n = this.normal.image.data as unknown as Uint8Array; for (let j = 0; j < N; j++) { const to = (y + N - 1 - j) * W + x; c.set(d.color.subarray(j * N * 4, (j + 1) * N * 4), to * 4); n.set(d.normal.subarray(j * N * 2, (j + 1) * N * 2), to * 2); }
  }
  /** Rows to send to the graphics card before this place is shown, or null if it has them. */
  need(s: number): { start: number; count: number }[] | null { if (!this.fresh[s]) return null; this.fresh[s] = 0; const N = this.N, W = N * this.cols, x = s % this.cols * N, y = W - (Math.floor(s / this.cols) + 1) * N; return Array.from({ length: N }, (_, j) => ({ start: ((y + j) * W + x) * 4, count: N * 4 })); }
  readonly ready = false;
  dispose() { this.color.dispose(); this.normal.dispose(); reels.delete(this.id); }
}
