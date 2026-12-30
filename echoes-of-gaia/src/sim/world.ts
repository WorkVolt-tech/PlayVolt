// Deterministic world. Any chunk can be built from the seed and atlas alone, in any order, on
// the server or a client. Nothing here knows about rendering.
import { COAST, LANDMARKS, REGIONS, ROADS, WORLD_HALF, WORLD_SEED, type Biome } from './atlas.ts';
import { clamp01, hash, noise, smooth } from './noise.ts'; import { STALLS } from './folk.ts'; import { BOARDS } from './quests.ts'; import { TRACKS } from './tracks.ts'; import { HATCH, STEAM, under, worksProps, worksTile, type Floor } from './ringworks.ts';
export const CHUNK = 16;            // tiles per chunk side; 1 tile = 1 unit
export const STEP = 0.5;            // height of one terrain level
export const WATER = 0.3;           // water surface height
export const TERRACE = 3;           // levels between plateaus: too tall to walk, short enough to hop down
const ROAD_HALF = 1.9;

export type PropKind = 'tree' | 'rock' | 'bush' | 'flower' | 'grass' | 'lantern' | 'fire' | 'house' | 'tent' | 'tower' | 'pillar' | 'waystone' | 'log' | 'spring' | 'anvil' | 'chest' | 'pen' | 'stall' | 'board'
  | 'hatch' | 'stair' | 'gate' | 'steam' | 'beam' | 'mould' | 'lever' | 'coffer' | 'brazier' | 'spout' | 'bellows' | 'greatring' | 'forge';
/** How a body is moving. A slide fits under what is low; the air carries it over everything a person could see across. */
export const PASS = { walk: 0, slide: 1, air: 2, roll: 3 } as const; export type Pass = 0 | 1 | 2 | 3;
/** r: round collider. hx/hy: box collider half extents. Neither: walk-through. low: the least way of moving that gets past it, or none. */
export interface Prop { kind: PropKind; x: number; y: number; v: number; r?: number; hx?: number; hy?: number; low?: 1 | 2; /** A door: gone once all these bits of `World.gates` are set. */ gate?: number; /** Only a roll gets through. */ steam?: true }
export interface Tile { level: number; biome: Biome; path: boolean; bridge: boolean; /** Underground only. */ floor?: Floor }
export interface ChunkData { cx: number; cy: number; tiles: Tile[]; props: Prop[] }

const lantern = (x: number, y: number): Prop => ({ kind: 'lantern', x, y, v: 0, r: 0.2 });
const waystone = (x: number, y: number): Prop => ({ kind: 'waystone', x, y, v: 0, r: 0.6 });
const house = (x: number, y: number, v: number): Prop => ({ kind: 'house', x, y, v, hx: 2.1, hy: 1.6 });
const tent = (x: number, y: number, v: number): Prop => ({ kind: 'tent', x, y, v, hx: 1.2, hy: 1 });
const ring = (n: number, r: number, skip: number[]): Prop[] => Array.from({ length: n }, (_, i) => i).filter(i => !skip.includes(i))
  .map(i => ({ kind: 'pillar' as const, x: Math.cos(i / n * Math.PI * 2) * r, y: Math.sin(i / n * Math.PI * 2) * r, v: i % 4, r: 0.5 }));
/** A fallen trunk resting on its branches: solid to walkers, but there is room beneath. */
const log = (x: number, y: number, v: number, hx = 1.25, hy = 0.4): Prop => ({ kind: 'log', x, y, v, hx, hy, low: 1 });
/** Boulders all the way round, with one low trunk to the south. */
const HOLLOW: Prop[] = [...Array.from({ length: 17 }, (_, i) => { const a = Math.PI / 2 + (i + 1.5) / 19 * Math.PI * 2; return { kind: 'rock' as const, x: Math.cos(a) * 3.6, y: Math.sin(a) * 3.6, v: i % 4, r: 0.62, low: 2 as const }; }), log(0, 3.6, 0, 1.15, 0.42), { kind: 'spring', x: 0, y: -0.6, v: 0 }];
/** The forge, the chest and the stable in town. All work from anywhere inside it. */
export const ANVIL = { x: -4.3, y: 0.9 }, COFFER = { x: 4.9, y: -0.4 }, PEN = { x: 3.6, y: 6.4 };
export const inTown = (x: number, y: number) => Math.hypot(x - LANDMARKS[0].x, y - LANDMARKS[0].y) < LANDMARKS[0].r + 1;
/** Props of each landmark kind, relative to its centre. */
const LAYOUT: Record<string, Prop[]> = {
  town: [{ kind: 'fire', x: 0.5, y: 0.5, v: 0, r: 0.45 }, house(-6, -5, 0), house(6.5, -5.5, 1), house(-8, 5, 2), house(8.5, 5.5, 0), lantern(-2.6, -3.4), lantern(3.4, -3.4), lantern(5, 3), lantern(-4, 6), waystone(0.5, -7.5), { kind: 'anvil', ...ANVIL, v: 0, r: 0.6 }, { kind: 'chest', ...COFFER, v: 0, hx: 0.6, hy: 0.35 }, { kind: 'pen', ...PEN, v: 0, hx: 1.2, hy: 0.5 }],
  camp: [{ kind: 'fire', x: 0.5, y: 0.5, v: 0, r: 0.45 }, tent(-3.5, -2.4, 0), tent(3.6, -2.8, 1), lantern(-1.6, 3.4)],
  shrine: [...ring(8, 5.2, [0, 2, 4, 6]), lantern(-2.4, 1.6), lantern(2.4, 1.6)],
  ruin: ring(12, 6.4, [0, 3, 6, 9]).concat({ kind: 'pillar', x: -2, y: -1.6, v: 3, r: 0.5 }, { kind: 'pillar', x: 2.3, y: 1.4, v: 1, r: 0.5 }),
  hollow: HOLLOW,
  tower: [{ kind: 'tower', x: 0, y: -2.4, v: 0, hx: 1.5, hy: 1.5 }, lantern(-2.4, 0.4), lantern(2.4, 0.4)],
};
/** Where a waystone stands at landmark i. Rules and drawing share this. */
export const waystoneAt = (i: number) => { const l = LANDMARKS[i]; return l.kind === 'town' ? { x: l.x + 0.5, y: l.y - 7.5 } : l.kind === 'camp' ? { x: l.x + 0.2, y: l.y - 4.6 } : { x: l.x, y: l.y - 1 }; };
/** Safe standing spot just south of a waystone. Four seats spread out so players never overlap. */
export const arrivalAt = (i: number, seat = 0) => { const w = waystoneAt(i); return { x: w.x + (seat % 4 - 1.5) * 0.8, y: w.y + 1.7 }; };
const FIXED: Prop[] = [{ kind: 'hatch', ...HATCH, v: 0, hx: 1.1, hy: 0.7 }, ...STALLS.map((s, v): Prop => ({ kind: 'stall', x: s.x, y: s.y, v, hx: 1.1, hy: 0.4 })), ...BOARDS.map((b): Prop => ({ kind: 'board', x: b.x, y: b.y, v: 0, hx: 0.8, hy: 0.15 })), ...LANDMARKS.flatMap((l, i) => [
  ...LAYOUT[l.kind].map(p => ({ ...p, x: p.x + l.x, y: p.y + l.y })),
  ...(l.way && l.kind !== 'town' ? [{ ...waystone(0, 0), ...waystoneAt(i) }] : []),
])];

const spotKey = (x: number, y: number) => (y + 512) * 1024 + x + 512, WORN = new Map(TRACKS.map(([x, y, l]) => [spotKey(x, y), l]));
/** Is this on the map at all: the island and its waters, or underground? */
const inside = (x: number, y: number) => under(x) || (Math.abs(x) < WORLD_HALF - 2 && Math.abs(y) < WORLD_HALF - 2);

export class World {
  readonly seed: number; readonly maxCached: number;
  private cache = new Map<string, ChunkData>();
  private flats: number[]; /** Shared state of the Ringworks: see BIT there. */ gates = 0;
  private worn: boolean;
  /** worn: with the tracks out of the hollows. Only the tool that lays them wants a world without. */
  constructor(seed: number, maxCached = 256, worn = true) {
    this.worn = worn && seed === WORLD_SEED; this.seed = seed; this.maxCached = maxCached;
    this.flats = LANDMARKS.map(l => Math.min(7, Math.max(2, Math.floor(this.raw(l.x, l.y)))) + 0.5);
  }
  get cached() { return this.cache.size; }

  /** Continuous elevation in levels. Its slope stays under one level a tile, so its floor is always walkable. */
  private raw(x: number, y: number) {
    const s = this.seed, d = Math.hypot(x, y) + (noise(s, x / 45, y / 45, 21) - 0.5) * 70;
    const land = smooth(clamp01((COAST - d) / 70));
    return ((noise(s, x / 60, y / 60, 1) * 0.75 + noise(s, x / 24, y / 24, 2) * 0.25) * 13 - 1.7) * land;
  }
  private elevation(x: number, y: number) {
    let h = this.raw(x, y), near = 0;
    for (let i = 0; i < LANDMARKS.length; i++) {
      const l = LANDMARKS[i], dx = x - l.x, dy = y - l.y, R = l.r + 26;
      if (dx > R || dx < -R || dy > R || dy < -R) continue;
      const k = 1 - smooth(clamp01((Math.hypot(dx, dy) - l.r) / 26));
      if (k > near) near = k;
      h += (this.flats[i] - h) * k;
    }
    return { h, near };
  }
  /** Distance to the nearest road centre line. Roads are straight in the atlas and bent by noise here. */
  private road(x: number, y: number) {
    const s = this.seed, wx = x + (noise(s, x / 30, y / 30, 5) - 0.5) * 12, wy = y + (noise(s, x / 30, y / 30, 6) - 0.5) * 12; let best = 99;
    for (const [a, b] of ROADS) {
      const A = LANDMARKS[a], B = LANDMARKS[b];
      if (wx < Math.min(A.x, B.x) - 4 || wx > Math.max(A.x, B.x) + 4 || wy < Math.min(A.y, B.y) - 4 || wy > Math.max(A.y, B.y) + 4) continue;
      const vx = B.x - A.x, vy = B.y - A.y, t = clamp01(((wx - A.x) * vx + (wy - A.y) * vy) / (vx * vx + vy * vy));
      best = Math.min(best, Math.hypot(wx - A.x - vx * t, wy - A.y - vy * t));
    }
    return best;
  }
  region(x: number, y: number) {
    const s = this.seed, wx = x + (noise(s, x / 50, y / 50, 3) - 0.5) * 70, wy = y + (noise(s, x / 50, y / 50, 4) - 0.5) * 70;
    let best = REGIONS[0], d = Infinity;
    for (const r of REGIONS) { const k = (wx - r.x) ** 2 + (wy - r.y) ** 2; if (k < d) { d = k; best = r; } }
    return best;
  }
  /** Generates one tile from scratch. Use tileAt() for cached lookups. */
  makeTile(x: number, y: number): Tile {
    if (under(x)) return worksTile(x, y);
    const track = this.worn ? WORN.get(spotKey(x, y)) : undefined; if (track && track > 0) return { level: track, biome: this.region(x, y).biome, path: true, bridge: this.elevation(x, y).h < 1 };
    const { h, near } = this.elevation(x, y), road = this.road(x, y) < ROAD_HALF, biome = this.region(x, y).biome;
    let plaza = false; for (const l of LANDMARKS) if ((x - l.x) ** 2 + (y - l.y) ** 2 < (l.r * 0.42) ** 2) plaza = true;
    if (road || plaza) return { level: Math.max(1, Math.floor(h)), biome, path: true, bridge: h < 1 };
    if (h < 1) return { level: 0, biome, path: false, bridge: false };
    // Away from roads the land breaks into plateaus with cliffs, except where a gentle slope is allowed.
    const gentle = near > 0.02 || noise(this.seed, x / 38, y / 38, 12) > 0.56;
    return { level: gentle ? Math.floor(h) : 1 + TERRACE * Math.floor((h - 1) / TERRACE), biome, path: false, bridge: false };
  }
  chunk(cx: number, cy: number): ChunkData {
    const key = cx + ',' + cy, hit = this.cache.get(key);
    if (hit) { this.cache.delete(key); this.cache.set(key, hit); return hit; }   // least recently used goes first
    const tiles: Tile[] = [], props: Prop[] = under(cx * CHUNK) ? worksProps(cx, cy) : [], s = this.seed;
    for (let j = 0; j < CHUNK; j++) for (let i = 0; i < CHUNK; i++) {
      const x = cx * CHUNK + i, y = cy * CHUNK + j, t = this.makeTile(x, y); tiles.push(t);
      if (!t.level || t.path || (this.worn && WORN.has(spotKey(x, y))) || t.floor || LANDMARKS.some(l => (x - l.x) ** 2 + (y - l.y) ** 2 < l.r * l.r)) continue;
      const r = hash(s, x, y, 7), v = Math.floor(hash(s, x, y, 8) * 4), px = x + 0.3 + hash(s, x, y, 9) * 0.4, py = y + 0.3 + hash(s, x, y, 10) * 0.4;
      const grove = noise(s, x / 12, y / 12, 11) > 0.58 ? 0.15 : 0.03, shoulder = this.road(x, y) < ROAD_HALF + 1.2;
      if (r < grove && !shoulder) props.push({ kind: 'tree', x: px, y: py, v, r: 0.32 });
      else if (r < grove + 0.018 && !shoulder) props.push(hash(s, x, y, 13) < 0.3 ? log(px, py, v) : { kind: 'rock', x: px, y: py, v, r: 0.42, low: 2 });
      else if (r < grove + 0.045) props.push({ kind: 'bush', x: px, y: py, v });
      else if (r < grove + 0.12) props.push({ kind: 'flower', x: px, y: py, v });
      else if (r < grove + 0.38) props.push({ kind: 'grass', x: px, y: py, v });
    }
    for (const p of FIXED) if (Math.floor(p.x / CHUNK) === cx && Math.floor(p.y / CHUNK) === cy) props.push(p);
    const c = { cx, cy, tiles, props }; this.cache.set(key, c);
    if (this.cache.size > this.maxCached) this.cache.delete(this.cache.keys().next().value!);
    return c;
  }
  tileAt(x: number, y: number): Tile {
    const tx = Math.floor(x), ty = Math.floor(y), cx = Math.floor(tx / CHUNK), cy = Math.floor(ty / CHUNK);
    return this.chunk(cx, cy).tiles[(ty - cy * CHUNK) * CHUNK + tx - cx * CHUNK];
  }
  level(x: number, y: number) { return this.tileAt(x, y).level; }
  height(x: number, y: number) { return this.level(x, y) * STEP; }
  /** Can a body of radius r, standing at level `from`, occupy x,y? One level up or down is a walkable step. */
  open(x: number, y: number, r: number, from: number, pass: Pass = 0, swim = false): boolean {
    if (swim && !inside(x, y)) return false;
    for (const [ox, oy] of [[-r, -r], [r, -r], [-r, r], [r, r]]) { const l = this.level(x + ox, y + oy); if ((l === 0 && !swim) || Math.abs(l - from) > 1) return false; }
    return this.clear(x, y, r, pass);
  }
  /** No prop collider overlaps the body. */
  clear(x: number, y: number, r: number, pass: Pass = 0): boolean { return this.obstacle(x, y, r, pass) === null; }
  /** Standing in the steam already: whoever is inside can walk out. */
  steamy(x: number, y: number) { return under(x) && Math.abs(x - STEAM.x) < STEAM.hx! + 0.27 && Math.abs(y - STEAM.y) < STEAM.hy! + 0.27; }
  /** The first prop whose collider overlaps the body. */
  obstacle(x: number, y: number, r: number, pass: Pass = 0): Prop | null {
    const x0 = Math.floor((x - 3) / CHUNK), x1 = Math.floor((x + 3) / CHUNK), y0 = Math.floor((y - 3) / CHUNK), y1 = Math.floor((y + 3) / CHUNK);
    for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) for (const p of this.chunk(i, j).props) {
      if (p.low && pass < PASS.roll && pass >= p.low) continue; if (p.steam && pass === PASS.roll) continue; if (p.gate && (this.gates & p.gate) === p.gate) continue;
      if (p.hx) { if (Math.abs(x - p.x) < p.hx + r && Math.abs(y - p.y) < p.hy! + r) return p; }
      else if (p.r && (x - p.x) ** 2 + (y - p.y) ** 2 < (p.r + r) ** 2) return p;
    }
    return null;
  }
  /** Bodies slip around trunks and posts, and glide along walls, instead of sticking to them. */
  move(b: { x: number; y: number }, dx: number, dy: number, r: number, pass: Pass = 0, swim = false) {
    const from = this.level(b.x, b.y), tx = b.x + dx, ty = b.y + dy; if (this.open(tx, ty, r, from, pass, swim)) { b.x = tx; b.y = ty; return; }
    const p = this.obstacle(tx, ty, r, pass);
    if (p?.r) {                                               // push the target spot out to the edge of the round collider
      const ox = tx - p.x, oy = ty - p.y, l = Math.hypot(ox, oy) || 1, k = (p.r + r + 1e-4) / l, nx = p.x + ox * k, ny = p.y + oy * k;
      if (this.open(nx, ny, r, from, pass, swim)) { b.x = nx; b.y = ny; return; }
    }
    if (dx && this.open(b.x + dx, b.y, r, this.level(b.x, b.y), pass, swim)) b.x += dx;
    if (dy && this.open(b.x, b.y + dy, r, this.level(b.x, b.y), pass, swim)) b.y += dy;
  }
  /** Moves through the air: over water, drops and anything low, but not up a cliff or into a tree. top: the level it took off from. */
  soar(b: { x: number; y: number }, dx: number, dy: number, r: number, top: number) {
    const ok = (x: number, y: number) => inside(x, y) && [[-r, -r], [r, -r], [-r, r], [r, r]].every(([i, j]) => this.level(x + i, y + j) <= top + 1) && this.clear(x, y, r, PASS.air);
    if (ok(b.x + dx, b.y + dy)) { b.x += dx; b.y += dy; } else if (dx && ok(b.x + dx, b.y)) b.x += dx; else if (dy && ok(b.x, b.y + dy)) b.y += dy;
  }
  /** Landing spot when leaping up a ledge of one terrace at x,y towards fx,fy, or null if there is none. */
  leap(x: number, y: number, fx: number, fy: number, r: number): { x: number; y: number } | null {
    const from = this.level(x, y);
    for (let d = 0.6; d <= 2.2; d += 0.2) { const tx = x + fx * d, ty = y + fy * d, up = this.level(tx, ty) - from; if (up > TERRACE) return null; if (up >= 2 && this.open(tx, ty, r, from + up)) return { x: tx, y: ty }; }
    return null;
  }
  /** Landing spot when stepping off a ledge at x,y towards fx,fy, or null if there is no safe drop. */
  ledge(x: number, y: number, fx: number, fy: number, r: number): { x: number; y: number; drop: number } | null {
    const from = this.level(x, y);
    for (let d = 0.8; d <= 2.2; d += 0.2) {
      const tx = x + fx * d, ty = y + fy * d, l = this.level(tx, ty);
      if (l > from) return null;                              // a wall, not a ledge
      if (l > 0 && from - l >= 2 && this.open(tx, ty, r, l)) return { x: tx, y: ty, drop: from - l };
    }
    return null;
  }
}
