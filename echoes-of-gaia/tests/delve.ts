// A stand-in player who goes all the way down the Ringworks: finds the way, fights the keepers, times the
// grates and leads the Quenchmother through her own water. Used to measure how long and how hard it is.
import { think, type Seen, type Style } from './bots.ts'; import { inp } from './helpers.ts'; import { assist } from '../src/client/assist.ts'; import type { Build } from '../src/sim/progress.ts';
import { BIT, LAMPS, LEVERS, LIFT, PACKS, POOLS, arrive, floorAt, inDen, ventAt, wetAt } from '../src/sim/ringworks.ts'; import { BTN, become, moveTo, newPlayer, weaponOf, evading, type Player } from '../src/sim/player.ts'; import { Sim } from '../src/sim/sim.ts'; import { World } from '../src/sim/world.ts'; import { MOTHER } from '../src/sim/works.ts'; import { isBoss, type Enemy } from '../src/sim/creatures.ts';
const N = 192, M = 256, X0 = 2000, Y0 = -32, fields = new Map<string, Int32Array>();
/** Steps to a goal from everywhere, on half tiles. */
function field(w: World, g: { x: number; y: number }) {
  const key = `${Math.round(g.x * 2)},${Math.round(g.y * 2)},${w.gates & 4095}`, hit = fields.get(key); if (hit) return hit; const f = new Int32Array(N * M).fill(-1), q: number[] = [];
  for (let j = 0; j < M; j++) for (let i = 0; i < N; i++) { const x = X0 + i / 2, y = Y0 + j / 2; if (Math.hypot(x - g.x, y - g.y) < 1.2 && w.open(x, y, 0.4, w.level(x, y))) { f[j * N + i] = 0; q.push(j * N + i); } }
  for (let h = 0; h < q.length; h++) { const c = q[h], i = c % N, j = (c - i) / N; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const u = i + a, v = j + b, k = v * N + u; if (u < 0 || v < 0 || u >= N || v >= M || f[k] >= 0) continue; const x = X0 + u / 2, y = Y0 + v / 2; if (!w.open(x, y, 0.4, w.level(x, y)) || Math.abs(w.level(x, y) - w.level(X0 + i / 2, Y0 + j / 2)) > 1) continue; f[k] = f[c] + 1; q.push(k); } }
  fields.set(key, f); return f;
}
function walk(s: Sim, p: Player, g: { x: number; y: number }): [number, number, number] {
  const f = field(s.world, g), ci = Math.round((p.x - X0) * 2), cj = Math.round((p.y - Y0) * 2); let best = 1e9, bx = 0, by = 0;
  for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) { const k = (cj + b) * N + ci + a, v = f[k]; if (v === undefined || v < 0) continue; const x = X0 + (ci + a) / 2, y = Y0 + (cj + b) / 2; if (v < best && s.world.open((x + p.x) / 2, (y + p.y) / 2, 0.28, s.world.level(p.x, p.y))) { best = v; bx = x; by = y; } }
  if (best > 1e8) return [0, 0, 0]; const dx = bx - p.x, dy = by - p.y, d = Math.hypot(dx, dy) || 1, on = floorAt(p.x, p.y) === 'grate';
  if (!on) for (const r of [0.5, 0.9]) if (floorAt(p.x + dx / d * r, p.y + dy / d * r) === 'grate') for (const t of [0, 20, 45]) if (ventAt(p.x + dx / d * r, p.y + dy / d * r, s.tick + t) > (t > 20 ? 1 : 0.3)) return [0, 0, 0];
  return d < 0.15 ? [0, 0, 0] : [dx / d, dy / d, 0];
}
export interface Delve { won: boolean; secs: number; boss: number; falls: number; bossFalls: number; quenched: number; log: string[] }
export function delve(build: Build, o: { arm?: 0 | 1 | 2; seed?: number; limit?: number; party?: number; from?: 'stair' | 'mother'; lag?: number; style?: Style; lure?: boolean } = {}): Delve {
  const s = new Sim(new World(7)), n = o.party ?? 1, ps = Array.from({ length: n }, (_, i) => { const p = newPlayer(i, 'Bot' + i); become(p, build); p.hp = p.maxHp; p.mp = p.maxMp; p.arm = o.arm ?? 0; s.players.set(i, p); s.lag.set(i, o.lag ?? 0); moveTo(p, o.from === 'mother' ? { x: LAMPS[1].x + i, y: LAMPS[1].y + 1.5 } : arrive(i)); return p; });
  s.tick = (o.seed ?? 0) * 977; if (o.from === 'mother') { s.world.gates = 4095 & ~BIT.mother; PACKS.forEach((_, k) => s.works.beaten.add(k)); } const btn = ps.map(() => 0), past: Seen[][] = [], log: string[] = [], out: Delve = { won: false, secs: 0, boss: 0, falls: 0, bossFalls: 0, quenched: 0, log }; const marks: { x: number; y: number; t: number }[] = []; let gates = s.world.gates, met = 0, t = 0;
  for (; t < (o.limit ?? 1800) * 60; t++) {
    past.push([...s.enemies.values()].map((e: Enemy) => ({ x: e.x, y: e.y, dx: e.dx, dy: e.dy, mood: e.mood, t: e.t, reach: e.reach, kind: e.kind, id: e.id, old: e.foe0 >= 0, stamp: e.stamp, pour: e.pour, boss: isBoss(e) }))); if (past.length > (o.lag ?? 0) + 1) past.shift();
    for (const p of ps) {
      const mother = [...s.enemies.values()].find(isBoss), foes = past[0].filter(e => e.mood !== 'idle' && Math.hypot(e.x - p.x, e.y - p.y) < 10 && Math.abs(s.world.level(e.x, e.y) - s.world.level(p.x, p.y)) < 3); let a: [number, number, number] = [0, 0, 0];
      if (p.act === 'down') a = [0, 0, 0];
      else if (mother && inDen(p.x, p.y)) a = mothering(s, p, mother, past[0], btn[p.id], t, o.style ?? 'skilled', o.lure ?? true);
      else if (foes.length) { a = think(o.style ?? 'skilled', p, foes, btn[p.id], t) as [number, number, number]; const f = foes.reduce((m, e) => Math.hypot(e.x - p.x, e.y - p.y) < Math.hypot(m.x - p.x, m.y - p.y) ? e : m), e = s.enemies.get(f.id); if (e && !(a[2] & (BTN.attack | BTN.dodge)) && Math.hypot(e.x - p.x, e.y - p.y) > 3) { const g = walk(s, p, e); if (g[0] || g[1]) a = g; } }
      else a = quest(s, p, btn[p.id]);
      for (const m of marks) if (m.t > t && p.act !== 'down' && Math.hypot(m.x - p.x, m.y - p.y) < 2 && !(a[2] & BTN.dodge)) { const x = p.x - m.x || 0.3, y = p.y - m.y || 0.3, h = Math.hypot(x, y); a = [x / h, y / h, 0]; }
      const [mx, my, b] = assist(p, a, past[0]); btn[p.id] = b; s.stepInput(p.id, inp(t, Math.round(mx * 100), Math.round(my * 100), b));
    }
    s.step(); if (!met && [...s.enemies.values()].some(isBoss)) { met = t; log.push(`${(t / 60).toFixed(0)}s mother`); }
    if (s.world.gates & 4095 & ~gates) { log.push(`${(t / 60).toFixed(0)}s ${Object.entries(BIT).filter(([, v]) => v < 4096 && s.world.gates & v & ~gates).map(([k]) => k).join()}`); } gates = s.world.gates;
    for (const v of s.events.splice(0)) { if (v.k === 'mark') marks.push({ x: v.x, y: v.y, t: t + v.n + 2 }); if (v.k === 'down') { out.falls++; if (ps.some(p => p.id === v.by && inDen(p.x, p.y))) out.bossFalls++; } if (v.k === 'quench' && v.n) out.quenched++; }
    if (s.works.has(BIT.mother)) { out.won = true; break; }
  }
  out.secs = t / 60; out.boss = met ? (t - met) / 60 : 0; return out;
}
/** What is next: a pack that keeps a lever, the lever, the lamps, and then her. */
function quest(s: Sim, p: Player, was: number): [number, number, number] {
  const w = s.works, go = (g: { x: number; y: number }) => walk(s, p, g), pack = (k: number) => { const q = PACKS[k].who.map((q, n) => s.enemies.get(`125,${k},${1000 + n}`) ?? q).sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y)); return q.find(e => 'hp' in e) ?? q[0]; };
  for (const l of [0, 1, 2, 3]) if (!w.has(LEVERS[l].bit)) { const k = LEVERS[l].keepers.find(k => !w.beaten.has(k)); if (l === 2 && !w.has(BIT.lamp)) return go(LAMPS[0]); if (k !== undefined) return go(pack(k)); if (Math.hypot(LEVERS[l].x - p.x, LEVERS[l].y - p.y) < 1.6) return [0, 0, was ? 0 : BTN.use]; return go(LEVERS[l]); }
  for (const k of [11, 12, 13]) if (!w.beaten.has(k)) return go(pack(k)); if (!w.has(BIT.rest)) return go(LAMPS[1]); return w.has(BIT.mother) ? go(LIFT) : go({ x: 2048, y: -3 });
}
/** Stands so that wet water lies between, steps aside when she comes, and strikes while her shell is open. */
function mothering(s: Sim, p: Player, e: Enemy, seen: Seen[], was: number, t: number, style: Style, lure: boolean): [number, number, number] {
  const a = think(style, p, seen, was, t) as [number, number, number]; if (a[2] & BTN.dodge || evading(p)) return a; if (!e.clad || !lure) return a; if (e.mood === 'wind' && !e.stamp && !e.pour) return [0, 0, 0];
  const pool = POOLS.map((q, k) => ({ ...q, k })).filter(q => wetAt(q.x, q.y, s.world.gates)).sort((a, b) => Math.hypot(a.x - e.x, a.y - e.y) + Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - e.x, b.y - e.y) - Math.hypot(b.x - p.x, b.y - p.y))[0]; if (!pool) return a;
  const dx = pool.x - e.x, dy = pool.y - e.y, d = Math.hypot(dx, dy) || 1, gx = Math.min(2061, Math.max(2035, pool.x + dx / d * 2.6)), gy = Math.min(1, Math.max(-19, pool.y + dy / d * 2.6)), hx = gx - p.x, hy = gy - p.y, h = Math.hypot(hx, hy); void weaponOf; return h < 0.5 ? [0, 0, 0] : [hx / h, hy / h, 0];
}
