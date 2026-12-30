// A map of where a walker can get to, for the whole island at once: every half tile a body can stand on, joined by
// walking and by hopping off ledges. The same rules as the game, on flat arrays so it takes seconds.
import { World, type Pass, type Prop } from '../src/sim/world.ts'; import { MOVE } from '../src/sim/player.ts'; import { LANDMARKS } from '../src/sim/atlas.ts';
const R = MOVE.radius, H = 512, N = 2048, D = [[1, 0], [-1, 0], [0, 1], [0, -1]], S = Math.SQRT1_2, ROUND = [...D, [S, S], [S, -S], [-S, S], [-S, -S]];
export class Quick extends World {
  readonly lv = new Int8Array(1 << 20); readonly road = new Uint8Array(1 << 20); private near: Prop[][] = Array.from({ length: 65536 }, () => []);
  constructor(w: World) { super(w.seed); for (let cy = -32; cy < 32; cy++) for (let cx = -32; cx < 32; cx++) { const c = w.chunk(cx, cy); c.tiles.forEach((t, k) => { const a = ((cy + 32) * 16 + (k >> 4)) * 1024 + (cx + 32) * 16 + (k & 15); this.lv[a] = t.level; this.road[a] = +t.path; }); for (const p of c.props) if (p.r || p.hx) this.each(p, l => l.push(p)); } }
  private each(p: Prop, f: (l: Prop[]) => void) { const ex = (p.r || p.hx!) + 0.5, ey = (p.r || p.hy!) + 0.5; for (let b = Math.floor((p.y - ey + H) / 4); b <= Math.floor((p.y + ey + H) / 4); b++) for (let a = Math.floor((p.x - ex + H) / 4); a <= Math.floor((p.x + ex + H) / 4); a++) { const l = this.near[b * 256 + a]; if (l) f(l); } }
  /** Turns a tile into track: this level, and nothing growing on it. Below zero: only clears what grows there. */
  lay(a: number, l: number) { this.lv[a] = Math.abs(l); const x = a % 1024 - H, y = Math.floor(a / 1024) - H, c = this.near[Math.floor((y + H) / 4) * 256 + Math.floor((x + H) / 4)]; for (const p of [...c]) if (Math.floor(p.x) === x && Math.floor(p.y) === y) this.each(p, l => { const i = l.indexOf(p); if (i >= 0) l.splice(i, 1); }); }
  /** Does anything solid stand on this tile? */
  grows(a: number) { const x = a % 1024 - H, y = Math.floor(a / 1024) - H; return this.near[Math.floor((y + H) / 4) * 256 + Math.floor((x + H) / 4)].some(p => Math.floor(p.x) === x && Math.floor(p.y) === y); }
  override level(x: number, y: number) { const i = Math.floor(x) + H, j = Math.floor(y) + H; return i < 0 || j < 0 || i > 1023 || j > 1023 ? 0 : this.lv[j * 1024 + i]; }
  override obstacle(x: number, y: number, r: number, pass: Pass = 0): Prop | null { for (const p of this.near[Math.floor((y + H) / 4) * 256 + Math.floor((x + H) / 4)] ?? []) { if (p.low && pass >= p.low) continue; if (p.hx ? Math.abs(x - p.x) < p.hx + r && Math.abs(y - p.y) < p.hy! + r : (x - p.x) ** 2 + (y - p.y) ** 2 < (p.r! + r) ** 2) return p; } return null; }
}
/** tiles: as indexes into a map 1024 wide. reach: a walker can get in, not only someone who jumps or glides. */
export interface Pit { x: number; y: number; size: number; reach: boolean; tiles: number[]; /** The tiles that lie in it altogether. */ whole: number[] }
/** Every place with no way back to town. The ringed springs are left out: only those who slip in can be there, and they can slip out. */
export function survey(w: Quick): { pits: Pit[]; home: (tile: number) => boolean } {
  const X = (i: number) => i / 2 - H + 0.25, part = new Int32Array(N * N).fill(-1), ok = new Uint8Array(N * N), first: number[] = []; for (let j = 8; j < N - 8; j++) for (let i = 8; i < N - 8; i++) { const l = w.level(X(i), X(j)); if (l && w.open(X(i), X(j), R, l)) ok[j * N + i] = 1; }
  for (let s = 0; s < N * N; s++) if (ok[s] && part[s] < 0) { const q = [s]; part[s] = first.length; while (q.length) { const a = q.pop()!, i = a % N, j = a >> 11, l = w.level(X(i), X(j)); for (const [x, y] of D) { const b = a + x + y * N; if (ok[b] && part[b] < 0 && w.open(X(i) + x / 4, X(j) + y / 4, R, l) && w.open(X(i) + x / 2, X(j) + y / 2, R, l)) { part[b] = first.length; q.push(b); } } } first.push(s); }
  const spot = (x: number, y: number) => { const a = Math.floor((y + H) * 2) * N + Math.floor((x + H) * 2); for (const d of [0, 1, -1, N, -N]) if (part[a + d] >= 0) return part[a + d]; return -1; }, down = first.map(() => new Set<number>()), up = first.map(() => new Set<number>());
  for (let a = 0; a < N * N; a++) if (ok[a]) { const x = X(a % N), y = X(a >> 11), l = w.level(x, y); if (![2, -2].some(d => w.level(x + d, y) < l - 1 || w.level(x, y + d) < l - 1 || w.level(x + d, y + d) < l - 1 || w.level(x + d, y - d) < l - 1)) continue; for (const [fx, fy] of ROUND) { const q = w.ledge(x, y, fx, fy, R), to = q ? spot(q.x, q.y) : -1; if (to >= 0 && to !== part[a]) { down[part[a]].add(to); up[to].add(part[a]); } } }
  const walk = (g: Set<number>[]) => { const s = new Set([spot(0, 3)]); for (const c of s) for (const n of g[c]) s.add(n); return s; }, home = walk(up), reach = walk(down), pits = new Map<number, Pit>();
  for (let a = 0; a < N * N; a++) { const c = part[a]; if (c < 0 || home.has(c)) continue; const x = X(a % N), y = X(a >> 11); if (LANDMARKS.some(l => l.kind === 'hollow' && Math.hypot(l.x - x, l.y - y) < 4)) continue; const p = pits.get(c) ?? { x, y, size: 0, reach: reach.has(c), tiles: [], whole: [] }; pits.set(c, p); p.size += 0.25; const t = (a >> 12) * 1024 + ((a % N) >> 1); if (!p.tiles.includes(t)) p.tiles.push(t); }
  const all = (t: number, f: (c: number) => boolean) => { const a = (t >> 10) * 2 * N + (t % 1024) * 2; return [0, 1, N, N + 1].every(d => f(part[a + d])); }; for (const [c, p] of pits) p.whole = p.tiles.filter(t => all(t, q => q === c));
  return { pits: [...pits.values()].sort((a, b) => b.size - a.size), home: t => all(t, c => home.has(c)) };
}
