// Finds every spot on the island that a walker could get into and never leave, and lays a worn track out of it.
// Run after any change to the terrain, landmarks or plants: node scripts/tracks.ts        (check only: --check)
// It writes src/sim/tracks.ts. A test runs the same check on the finished world.
import { writeFileSync } from 'node:fs'; import { LANDMARKS, WORLD_SEED } from '../src/sim/atlas.ts'; import { World } from '../src/sim/world.ts'; import { TRACKS } from '../src/sim/tracks.ts'; import { Quick, survey, type Pit } from '../tests/survey.ts';
const check = process.argv.includes('--check'), laid = new Map<number, number>(check ? TRACKS.map(([x, y, l]) => [(y + 512) * 1024 + x + 512, l]) : []), w = new Quick(new World(WORLD_SEED, 64, false)); for (const [a, l] of laid) w.lay(a, l);
const fixed = (x: number, y: number) => LANDMARKS.some(l => Math.hypot(l.x - x, l.y - y) < l.r + 1.5);
const built = (x: number, y: number) => LANDMARKS.some(l => Math.hypot(l.x - x, l.y - y) < l.r);
/** Can a walker cross from tile a to its neighbour b as the land is now, with room to spare? A gap one tile wide does not count. */
const free = (a: number, b: number, l: number) => { const x = a % 1024 - 511.5, y = Math.floor(a / 1024) - 511.5, X = b % 1024 - 511.5, Y = Math.floor(b / 1024) - 511.5; return w.lv[a] === l && [-0.25, 0.25].some(o => [0, 0.25, 0.5, 0.75, 1].every(k => w.open(x + (X - x) * k + (Y - y) * o, y + (Y - y) * k + (X - x) * o, 0.28, k < 0.5 ? l : w.lv[b]))); };
/** The cheapest way from a spot to ground that leads home. Walking is cheap, digging dear, bridging dearer. */
function way(from: number, home: (a: number) => boolean, mine: Set<number>): [number, number][] {
  const cost = new Map<number, number>(), back = new Map<number, number>(), heap: [number, number][][] = [], key = (a: number, l: number) => a * 32 + l, put = (c: number, a: number, l: number, b: number) => { const k = key(a, l); if (c < (cost.get(k) ?? 1e9)) { cost.set(k, c); back.set(k, b); (heap[c] ??= []).push([a, l]); } };
  put(0, from, w.lv[from], -1);
  for (let c = 0; c < 400; c++) for (const [a, l] of heap[c] ?? []) {
    if (cost.get(key(a, l)) !== c) continue; if (home(a) && l === w.lv[a]) { const out: [number, number][] = []; for (let k = key(a, l); k !== -1; k = back.get(k)!) out.push([Math.floor(k / 32), k % 32]); return out.reverse(); }
    for (const d of [1, -1, 1024, -1024]) { const b = a + d, x = b % 1024 - 512, y = Math.floor(b / 1024) - 512; if (Math.abs(x) > 508 || Math.abs(y) > 508 || fixed(x, y)) continue; for (const m of [l - 1, l, l + 1]) if (m > 0 && (!w.road[b] || m === w.lv[b])) {   // a track joins a road, it never reshapes one
      const as = m === w.lv[b] && (mine.has(b) || home(b)) && free(a, b, l); put(c + (as ? 1 : w.lv[b] ? 4 + Math.abs(m - w.lv[b]) : 9), b, m, key(a, l)); } }
  }
  return [];
}
let left: Pit[] = [];
for (let round = 0; round < 12; round++) {
  const s = survey(w); left = s.pits; console.log(`round ${round}: ${s.pits.length} closed places, ${s.pits.filter(p => p.reach).length} of them open to a walker, ${laid.size} tiles of track`); if (check || !left.length) break; if (round === 11) throw new Error('some places still have no way out');
  for (const p of left) {
    // A nook between trunks needs no road, only fewer trees.
    if (round % 2 === 0 && (!p.whole.length || (round && p.size < 12))) { for (const t of p.tiles) for (const dy of [-1, 0, 1]) for (const dx of [-1, 0, 1]) { const a = t + dx + dy * 1024; if (!laid.has(a) && w.lv[a] && w.grows(a) && !built(a % 1024 - 512, Math.floor(a / 1024) - 512)) { laid.set(a, -w.lv[a]); w.lay(a, -w.lv[a]); } } continue; }
    // A slit too narrow for a track is filled up to the lowest ground beside it.
    if (round > 2 && p.size < 12) { const low = w.lv[p.tiles[0]], slit = new Set(p.tiles), beside: number[] = []; for (const t of p.tiles) for (const d of [1, -1, 1024, -1024]) if (w.lv[t + d] === low) slit.add(t + d); for (const t of slit) for (const d of [1, -1, 1024, -1024]) if (w.lv[t + d] > low) beside.push(w.lv[t + d]); const top = Math.min(...beside); for (const t of slit) if (!w.road[t] && !fixed(t % 1024 - 512, Math.floor(t / 1024) - 512)) { laid.set(t, top); w.lay(t, top); } continue; }
    const mine = new Set(p.tiles), exits: number[] = [], want = round ? 1 : Math.min(4, 1 + Math.floor(mine.size / 70));
    while (exits.length < want) {
      const far = (a: number) => Math.min(...exits.map(e => Math.hypot(a % 1024 - e % 1024, Math.floor(a / 1024) - Math.floor(e / 1024)))), from = exits.length ? p.whole.reduce((m, a) => far(a) > far(m) ? a : m) : p.whole[0] ?? p.tiles[p.tiles.length >> 1], path = way(from, s.home, mine); if (!path.length) { console.log('no way from', p.x, p.y, p.size); break; }
      let end = from; const keep = path.map(([a, l], i) => i ? l === w.lv[a] && (mine.has(a) || s.home(a)) && free(path[i - 1][0], a, path[i - 1][1]) : w.open(a % 1024 - 511.5, Math.floor(a / 1024) - 511.5, 0.28, l)); path.forEach(([a, l], i) => { if (keep[i]) return; end = a; const d = i ? Math.abs(a - path[i - 1][0]) : 0, side = d === 1 ? 1024 : 1; for (const b of round ? [a, a + side, a - side] : [a, a + side]) if (!w.road[b] && (b === a || (laid.get(b) ?? -1) < 0 && ![1, -1, 1024, -1024].some(q => w.road[b + q] && Math.abs(w.lv[b + q] - l) > 1) && !fixed(b % 1024 - 512, Math.floor(b / 1024) - 512) && !path.some(q => q[0] === b))) { laid.set(b, l); w.lay(b, l); } }); exits.push(end);
    }
  }
}
for (const p of left.slice(0, 20)) console.log('left', p.size, 'tiles at', p.x, p.y); if (check) process.exit(left.length ? 1 : 0);
const rows = [...laid].sort((a, b) => a[0] - b[0]).map(([a, l]) => `[${a % 1024 - 512},${Math.floor(a / 1024) - 512},${l}]`), lines: string[] = []; for (let i = 0; i < rows.length; i += 16) lines.push('  ' + rows.slice(i, i + 16).join(',') + ',');
writeFileSync(new URL('../src/sim/tracks.ts', import.meta.url), `// Worn tracks out of every hollow in the land that had no way up. Made by scripts/tracks.ts for this one island: do not edit by hand.\n/** x, y, level. Drawn as a path, or as a bridge where there was water. Below zero: the land is as it was, but nothing grows there. */\nexport const TRACKS: readonly (readonly [number, number, number])[] = [\n${lines.join('\n')}\n];\n`);
