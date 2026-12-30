// Stand-in players for balance and fairness checks. They only see the world as it was `lag` ticks ago, like a real player online.
import { flat, inp } from './helpers.ts'; import { Sim } from '../src/sim/sim.ts'; import { SPEC, newEnemy, type Enemy, type Mood } from '../src/sim/creatures.ts'; import { BTN, newPlayer, type Player } from '../src/sim/player.ts'; import type { Biome } from '../src/sim/atlas.ts';
interface Seen { x: number; y: number; dx: number; dy: number; mood: Mood; t: number; reach: number; kind: Biome; id: string }
export type Style = 'skilled' | 'masher' | 'still';
export function arena(kind: Biome, count: number, seed = 0) {
  const s = new Sim(flat()); s.tick = seed * 1000; (s as unknown as { population: () => void }).population = () => {}; const p = Object.assign(newPlayer(0, 'Bot'), { x: 60, y: 120 }); s.players.set(0, p);
  for (let n = 0; n < count; n++) { const id = '3,3,' + n; s.enemies.set(id, newEnemy(id, kind, 65 + n % 2, 119 + n * 1.2)); } return { s, p };
}
/** One fight. Returns how long it took and what it cost. */
export function fight(kind: Biome, count: number, style: Style, lag = 0, seed = 0, limit = 90) {
  const { s, p } = arena(kind, count, seed); s.lag.set(0, lag); const past: Seen[][] = []; let t = 0, lost = 0, btn = 0, most = 0; const moods = new Map<string, number>(), ev: Record<string, number> = {};
  for (; t < limit * 60 && s.enemies.size && p.act !== 'down'; t++) {
    past.push([...s.enemies.values()].map(e => ({ x: e.x, y: e.y, dx: e.dx, dy: e.dy, mood: e.mood, t: e.t, reach: e.reach, kind: e.kind, id: e.id }))); if (past.length > lag + 1) past.shift();
    const [mx, my, b] = style === 'still' ? [0, 0, 0] : think(style, p, past[0], btn, t); btn = b; s.stepInput(0, inp(t, Math.round(mx * 100), Math.round(my * 100), b)); const was = new Map([...s.enemies.values()].map(e => [e.id, e.mood])); s.step();
    for (const e of s.enemies.values()) if (was.get(e.id) !== e.mood) moods.set(e.id, (moods.get(e.id) ?? 0) + 1); most = Math.max(most, [...s.enemies.values()].filter((e: Enemy) => e.mood === 'wind' || e.mood === 'lunge').length);
    for (const v of s.events.splice(0)) { ev[v.k] = (ev[v.k] ?? 0) + 1; if (v.k === 'hurt') lost += v.n; }
  }
  return { won: !s.enemies.size, died: p.act === 'down', secs: t / 60, lost, ev, most, flicker: Math.max(0, ...moods.values()) / (t / 60) };
}
function think(style: Style, p: Player, es: Seen[], was: number, t: number): [number, number, number] {
  const e = [...es].sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0]; if (!e) return [0, 0, 0]; const dx = e.x - p.x, dy = e.y - p.y, d = Math.hypot(dx, dy) || 1, tap = was & BTN.attack ? 0 : BTN.attack;
  if (style === 'masher') return [dx / d, dy / d, d < 1.8 ? tap : 0];
  for (const o of es) { const k = SPEC[o.kind], ox = p.x - o.x, oy = p.y - o.y, od = Math.hypot(ox, oy), along = ox * o.dx + oy * o.dy, side = -ox * o.dy + oy * o.dx, danger = k.shape === 'leap' ? Math.hypot(ox - o.dx * o.reach, oy - o.dy * o.reach) < k.r + 0.4 : along > -0.5 && along < o.reach + 1 && Math.abs(side) < k.r + 0.5;
    const soon = o.mood === 'wind' ? k.wind - o.t : o.mood === 'lunge' ? 0 : 99, lead = k.shape === 'leap' ? 8 - k.act : 7;
    if (danger && soon < lead && !(was & BTN.dodge) && p.sta >= 24 && p.act !== 'dodge' && (o.mood === 'wind' || (k.shape === 'leap' && o.t > k.act - 10))) { const q = side >= 0 ? 1 : -1; return k.shape === 'leap' ? [od ? ox / od : 1, od ? oy / od : 0, BTN.dodge] : [-o.dy * q, o.dx * q, BTN.dodge]; } }
  return [dx / d, dy / d, d < 1.75 && t % 3 ? tap : 0];
}
