import test from 'node:test'; import assert from 'node:assert/strict';
import { World, CHUNK, waystoneAt, arrivalAt } from '../src/sim/world.ts'; import { LANDMARKS, ROADS, WORLD_HALF, WORLD_SEED } from '../src/sim/atlas.ts'; import { BTN, MOVE, become, newPlayer, stepPlayer } from '../src/sim/player.ts'; import { CLASSES } from '../src/sim/classes.ts'; import { person } from './builds.ts'; import { Quick, survey } from './survey.ts'; import { route } from './helpers.ts';
const S = WORLD_HALF * 2, at = (x: number, y: number) => (y + WORLD_HALF) * S + x + WORLD_HALF;
// The whole island as levels, plus which tiles have a solid prop near their centre.
const w = new World(WORLD_SEED, 5000), lv = new Uint8Array(S * S), shut = new Uint8Array(S * S);
for (let cy = -32; cy < 32; cy++) for (let cx = -32; cx < 32; cx++) { const c = w.chunk(cx, cy); c.tiles.forEach((t, i) => lv[at(cx * CHUNK + i % CHUNK, cy * CHUNK + (i / CHUNK | 0))] = t.level); }
for (let y = -WORLD_HALF; y < WORLD_HALF; y++) for (let x = -WORLD_HALF; x < WORLD_HALF; x++) if (lv[at(x, y)] && !w.clear(x + .5, y + .5, MOVE.radius)) shut[at(x, y)] = 1;
/** Tiles reachable by walking (one level) and, if hops is set, by hopping down (forward) or up (backward: who can hop to me). */
function flood(sx: number, sy: number, hop: 'none' | 'forward' | 'backward') { const seen = new Uint8Array(S * S), q = [at(sx, sy)]; seen[q[0]] = 1; let n = 0; while (q.length) { const k = q.pop()!; n++; for (const d of [1, -1, S, -S]) { const m = k + d; if (m < 0 || m >= S * S || seen[m] || !lv[m] || shut[m]) continue; const up = lv[m] - lv[k]; if (Math.abs(up) <= 1 || (hop === 'forward' && up <= -2) || (hop === 'backward' && up >= 2)) { seen[m] = 1; q.push(m); } } } return { seen, n }; }
const home = arrivalAt(0), walk = flood(Math.floor(home.x), Math.floor(home.y), 'none');

test('chunks are identical whatever order they are built in', () => { const a = new World(7), b = new World(7); for (let i = 0; i < 40; i++) b.chunk(i, -i); assert.deepEqual(a.chunk(5, -3), b.chunk(5, -3)); assert.notDeepEqual(new World(8).chunk(5, -3).tiles, a.chunk(5, -3).tiles); });
test('the cache stays bounded across the island', () => { const c = new World(7, 256); for (let y = -500; y < 500; y += 50) for (let x = -500; x < 500; x += 8) c.level(x, y); assert.ok(c.cached <= 256); });
test('the island is ringed by sea', () => { for (let k = -WORLD_HALF; k < WORLD_HALF; k++) for (const [x, y] of [[k, -WORLD_HALF], [k, WORLD_HALF - 1], [-WORLD_HALF, k], [WORLD_HALF - 1, k]]) assert.equal(lv[at(x, y)], 0); });
test('every landmark can be reached on foot from Hearthhome, with no hops', () => { const bad = LANDMARKS.filter(l => l.kind !== 'hollow').filter(l => { for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) if (walk.seen[at(l.x + i, l.y + j)]) return false; return true; }); assert.deepEqual(bad.map(l => l.name), []); });
test('waystones have clear arrival spots for four players', () => { LANDMARKS.forEach((l, i) => { if (!l.way) return; for (let s = 0; s < 4; s++) { const a = arrivalAt(i, s); assert.ok(w.open(a.x, a.y, MOVE.radius, w.level(a.x, a.y)), `${l.name} seat ${s}`); assert.ok(Math.hypot(a.x - waystoneAt(i).x, a.y - waystoneAt(i).y) < 2.6); } }); });
test('roads never have a step taller than one level', () => { let path = 0, tall = 0; for (let y = -WORLD_HALF + 1; y < WORLD_HALF; y++) for (let x = -WORLD_HALF + 1; x < WORLD_HALF; x++) { if (!lv[at(x, y)] || !w.chunk(Math.floor(x / CHUNK), Math.floor(y / CHUNK)).tiles[(y - Math.floor(y / CHUNK) * CHUNK) * CHUNK + x - Math.floor(x / CHUNK) * CHUNK].path) continue; path++; for (const [i, j] of [[1, 0], [0, 1]]) if (w.tileAt(x + i, y + j).path && Math.abs(w.level(x + i, y + j) - w.level(x, y)) > 1) tall++; } console.log(`   ${path} road tiles, ${ROADS.length} roads, ${tall} tall steps`); assert.equal(tall, 0); });
test('there is a way back to town from every spot on the island where anyone can stand', () => { const { pits } = survey(new Quick(new World(WORLD_SEED))); assert.deepEqual(pits.map(p => [p.x, p.y, p.size]), []); });
test('without the tracks there were hundreds of holes, so the check can see them', () => { const { pits } = survey(new Quick(new World(WORLD_SEED, 64, false))); assert.ok(pits.length > 400 && pits.filter(p => p.reach).length > 100); });
test('the old holes: a walker dropped in the middle of each big one walks out', () => {
  const { pits } = survey(new Quick(new World(WORLD_SEED, 64, false)));
  for (const p of pits.filter(p => p.size > 30)) { const t = p.whole[p.whole.length >> 1], x = t % 1024 - 511.5, y = Math.floor(t / 1024) - 511.5, q = Object.assign(newPlayer(0, 'A'), { x, y }), l = LANDMARKS.filter(l => l.kind !== 'hollow').sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y))[0], way = route(w, x, y, l.x, l.y + 3); assert.ok(way.length, `${x},${y}`); become(q, person(1, CLASSES[1].weapons[0], 5));
    let n = 0, i = 0; for (; n < way.length && i < 9000; i++) { const [a, b] = way[n], d = Math.hypot(a - q.x, b - q.y); if (d < 0.2) { n++; continue; } stepPlayer(w, q, { seq: i, mx: Math.round((a - q.x) / d * 60), my: Math.round((b - q.y) / d * 60), btn: 0 }); } assert.equal(n, way.length, `stuck at ${q.x},${q.y}`); }
});
test('exploration is open, and hopping down strands nobody', () => {
  let land = 0, maxL = 0; for (const l of lv) { if (l) land++; if (l > maxL) maxL = l; } const f = flood(Math.floor(home.x), Math.floor(home.y), 'forward'), b = flood(Math.floor(home.x), Math.floor(home.y), 'backward'); let stuck = 0; for (let k = 0; k < S * S; k++) if (f.seen[k] && !b.seen[k]) stuck++;
  console.log(`   land ${land} tiles, highest level ${maxL}, walkable from town ${(walk.n / land * 100).toFixed(1)}%, with hops ${(f.n / land * 100).toFixed(1)}%, one-way pockets ${(stuck / land * 100).toFixed(2)}%`);
  assert.ok(land > 350000); assert.ok(f.n / land > .8); assert.ok(stuck / land < .001);   // whole tiles only: too coarse for the narrow places, which the survey covers
});
test('hollows: no way in on foot, but a slide goes under the trunk and a glide goes over the stones', () => {
  for (const l of LANDMARKS.filter(l => l.kind === 'hollow')) {
    // Anyone can walk up to it, so it is a secret and not a dead end.
    let near = false; for (let j = 5; j <= 8; j++) for (let i = -3; i <= 3; i++) near ||= Boolean(walk.seen[at(l.x + i, l.y + j)]); assert.ok(near, l.name + ' can be walked up to');
    for (let a = 0; a < 48; a++) { const p = { x: l.x + Math.cos(a / 48 * 6.283) * 5, y: l.y + Math.sin(a / 48 * 6.283) * 5 }; for (let k = 0; k < 120; k++) { const d = Math.hypot(l.x - p.x, l.y - p.y); w.move(p, (l.x - p.x) / d * .08, (l.y - p.y) / d * .08, MOVE.radius); } assert.ok(Math.hypot(p.x - l.x, p.y - l.y) > 3, `${l.name} from ${a}`); }
    const go = (k: number, x: number, y: number, fx: number, fy: number) => { const p = Object.assign(newPlayer(0, 'A'), { x: l.x + x, y: l.y + y, fx, fy }); become(p, person(k, CLASSES[k].weapons[0], 5)); for (let i = 0; i < 90; i++) stepPlayer(w, p, { seq: i, mx: 0, my: 0, btn: i < 40 ? BTN.dodge : 0 }); return Math.hypot(p.x - l.x, p.y - l.y); };
    assert.ok(go(4, 0, 4.7, 0, -1) < 3, l.name + ' slide in'); assert.ok(go(4, 0, 2.6, 0, 1) > 4, l.name + ' slide out'); assert.ok(go(2, 0, 5, 0, -1) < 3 && go(2, 0, -5, 0, 1) < 3, l.name + ' glide in'); assert.ok(go(1, 0, 4.7, 0, -1) > 3.8, l.name + ' a plain dodge stays out');
  }
});
