// The pictures of one figure, or of one kind of creature, that are in use. There are far too many moments to keep them all, so a fixed number of
// places holds the ones seen most lately. Workers draw ahead, whole frames before the halves between them; until a picture
// arrives, the nearest one stands in.
import type * as THREE from 'three'; import { Cells } from '../sheets.ts'; import { CELL } from './cell.ts'; import { ROUND } from './people.ts'; import { ANIM, type Anim } from '../hero.ts'; import { paint, type Done, type Order } from './worker.ts'; import Artist from './worker.ts?worker&inline';
type Doing = Anim | 'work'; const LONG: Record<Doing, number> = { ...ANIM, work: ROUND }, NAMES = Object.keys(LONG) as Doing[], reels = new Map<string, { take(d: Done): void; lost(): void }>(), asks = new Map<number, [Order, (d: Done) => void]>(); let crew: Worker[] | null | undefined, turn = 0, serial = 0;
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
export class Reel extends Cells {
  readonly id = String(++serial); private of: string | number; private arm: number; /** Pictures to a frame. Villagers move less, and there are many of them. */ private fine: number; private px: number;
  private held: Int32Array; private used: Float64Array; private at = new Map<number, number>(); private wants: number[] = []; private sent = new Set<number>(); /** Drawn, and waiting to go to the graphics card. */ private inbox = new Map<number, Done>(); private shown = -1; private clock = 0; /** Pictures drawn, moments asked for, and how many of those had to make do with another picture. For tests. */ drawn = 0; asked = 0; late = 0;
  /** of: a look from lookOf, or a villager's place in FOLK. */
  constructor(of: string | number, arm = 0) { const folk = typeof of === 'number', px = fineness(), side = folk ? 5 : 8; super(CELL * px, side, side); this.px = px; this.of = of; this.arm = arm; this.fine = folk ? 1 : 2; this.held = new Int32Array(side * side).fill(-1); this.used = new Float64Array(side * side); reels.set(this.id, this); }
  /** A picture as one number: direction, animation, and parts of a frame. */
  private code(a: Doing, t: number, dir: number) { return (dir * NAMES.length + NAMES.indexOf(a)) * 64 + Math.floor(t * this.fine + 0.001); }
  private order(key: number): Order { const rest = Math.floor(key / 64); return { id: this.id, key, of: this.of, a: NAMES[rest % NAMES.length], t: key % 64 / this.fine, yaw: Math.floor(rest / NAMES.length) * Math.PI / 4, arm: this.arm, px: this.px }; }
  private want(key: number) { if (!this.at.has(key) && !this.sent.has(key) && !this.inbox.has(key)) this.wants.push(key); }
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
  take(d: Done) { this.sent.delete(d.key); if (!this.at.has(d.key)) this.inbox.set(d.key, d); this.drawn++; this.pump(); }
  /** Sends what has been drawn to the graphics card, at most so many pictures. Returns how many went. */
  send(r: THREE.WebGLRenderer, most: number) {
    let n = 0; for (const [key, d] of this.inbox) { if (n >= most) break; n++; this.inbox.delete(key); let s = 0; for (let i = 0; i < this.held.length; i++) if (i !== this.shown && (s === this.shown || this.used[i] < this.used[s])) s = i; if (this.held[s] >= 0) this.at.delete(this.held[s]); this.held[s] = key; this.at.set(key, s); this.used[s] = ++this.clock; this.put(r, s, d); } return n;
  }
  readonly ready = false;
  dispose() { super.dispose(); reels.delete(this.id); }
}
/** One kind of creature in one coat. Many may share it, so what each of them needs is asked for together. */
export class Herd extends Cells {
  readonly id = String(++serial); private of: string; private px: number; private frames: readonly (readonly [Order['a'], number, number])[]; /** Where each frame is, or -1, and which frame each place holds. */ private at: Int16Array; private held: Int16Array; private used: Float64Array; private clock = 0; private wants: number[] = []; private sent = new Set<number>(); private inbox = new Map<number, Done>(); /** Pictures drawn, asked for and not there in time. For tests. */ drawn = 0; asked = 0; late = 0;
  /** of: from creatureOf. cell: units to a picture. frames: [what it does, moment, direction]. side: places across and down. */
  constructor(of: string, cell: number, frames: readonly (readonly [Order['a'], number, number])[], side: number, px: number) { super(cell * px, side, side); this.of = of; this.px = px; this.frames = frames; this.at = new Int16Array(frames.length).fill(-1); this.held = new Int16Array(side * side).fill(-1); this.used = new Float64Array(side * side); reels.set(this.id, this); }
  private last = 0; /** Asked for a moment ago, so somebody is waiting for it. */ get fresh() { return performance.now() - this.last < 3000; }
  private order(key: number): Order { const [a, t, d] = this.frames[key]; return { id: this.id, key, of: this.of, a, t, yaw: d * Math.PI / 4, arm: 0, px: this.px }; }
  private want(i: number, now = false) { if (this.at[i] >= 0 || this.sent.has(i) || this.inbox.has(i)) return; const j = this.wants.indexOf(i); if (j >= 0) { if (!now) return; this.wants.splice(j, 1); } if (now) this.wants.unshift(i); else if (this.wants.length < 40) this.wants.push(i); }
  soon() { this.last = performance.now(); this.frames.forEach(([a, k], i) => { if (a === 'idle' && !k) this.want(i); }); this.pump(); }
  /** Where the picture of frame i is, or the nearest there is until it has been drawn. -1: nothing has been yet. */
  show(i: number): number {
    this.asked++; this.last = performance.now(); let s = this.at[i]; if (s < 0) { const [a, k, d] = this.frames[i]; let best = 1e9; this.late++; this.want(i, true); for (let j = 0; j < this.frames.length; j++) { const [b, l, e] = this.frames[j]; if (a === b && d === e) this.want(j); if (this.at[j] < 0) continue; const far = Math.abs(d - e) * 100 + (a === b ? Math.abs(k - l) : b === 'idle' ? 20 + l : 60 + l); if (far < best) { best = far; s = this.at[j]; } } this.pump(); } if (s >= 0) this.used[s] = ++this.clock; return s;
  }
  private pump() { const c = artists(); if (c) while (this.sent.size <= c.length && this.wants.length) { const k = this.wants.shift()!; this.sent.add(k); artist()!.postMessage(this.order(k)); } }
  /** Draws here when there is no worker. */
  work(ms: number) { if (artists()) { this.pump(); return; } const end = performance.now() + ms; do { const k = this.wants.shift(); if (k === undefined) break; this.take(paint(this.order(k))); } while (performance.now() < end); }
  lost() { const l = [...this.sent]; this.sent.clear(); this.wants.unshift(...l); }
  take(d: Done) { this.sent.delete(d.key); if (this.at[d.key] < 0) this.inbox.set(d.key, d); this.drawn++; this.pump(); }
  /** Sends what has been drawn to the graphics card, at most so many pictures. Returns how many went. */
  send(r: THREE.WebGLRenderer, most: number) { let n = 0; for (const [key, d] of this.inbox) { if (n >= most) break; n++; this.inbox.delete(key); let s = 0; for (let i = 1; i < this.held.length; i++) if (this.used[i] < this.used[s]) s = i; if (this.held[s] >= 0) this.at[this.held[s]] = -1; this.held[s] = key; this.at[key] = s; this.used[s] = ++this.clock; this.put(r, s, d); } return n; }
  dispose() { super.dispose(); reels.delete(this.id); }
}
