import test from 'node:test'; import assert from 'node:assert/strict';
import { ANIM, HERO, LOOKS, FRAMES, heroCell, heroDir, heroFrame, sculptHero, type Anim } from '../src/client/art/hero.ts';
import { BEAST, BEAST_ANIM, beastCell, sculptBeast, type BeastAnim } from '../src/client/art/creatures.ts';
import { BIOMES, propAtlas } from '../src/client/art/props.ts'; import { pictureOf } from '../src/client/chunk-mesh.ts'; import { World } from '../src/sim/world.ts'; import { LANDMARKS } from '../src/sim/atlas.ts';
import type { Sculpt } from '../src/client/art/sculpt.ts'; import type { Act } from '../src/sim/player.ts'; import { weatherAt } from '../src/sim/weather.ts';
/** Opaque area, whether it touches the cell border, and its lowest row. */
const measure = (g: Sculpt) => { const { color } = g.render(); let area = 0, low = 0, edge = false, sum = 0; for (let y = 0; y < g.h; y++) for (let x = 0; x < g.w; x++) { const k = (y * g.w + x) * 4; if (!color[k + 3]) continue; area++; low = y; sum = (sum * 31 + color[k] + x * 7 + y * 13) % 1000003; if (!x || !y || x === g.w - 1 || y === g.h - 1) edge = true; } return { area, low, edge, sum }; };

test('every hero frame is drawn, inside its cell, with feet on the ground', () => {
  const bad: string[] = [];
  LOOKS.forEach((look, l) => { for (const a of Object.keys(ANIM) as Anim[]) for (let k = 0; k < ANIM[a]; k++) for (let d = 0; d < HERO.dirs; d++) {
    const m = measure(sculptHero(look, a, k, d * Math.PI / 4)), name = `${l} ${a} ${k} dir ${d}`; if (m.area < 350) bad.push(name + ' nearly empty'); if (m.edge) bad.push(name + ' is clipped');
    if (a === 'idle' && Math.abs(m.low - HERO.foot) > 3) bad.push(`${name} stands at row ${m.low}`); if (m.low > HERO.foot + 9) bad.push(`${name} sinks to row ${m.low}`);
  } }); assert.deepEqual(bad, []);
});
test('walking and running show eight different frames in every direction', () => { for (const a of ['walk', 'run'] as const) for (let d = 0; d < 5; d++) assert.equal(new Set(Array.from({ length: 8 }, (_, k) => measure(sculptHero(LOOKS[0], a, k, d * Math.PI / 4)).sum)).size, 8, a + d); });
test('every creature frame is drawn and inside its cell', () => { const bad: string[] = []; for (const b of BIOMES) for (const a of Object.keys(BEAST_ANIM) as BeastAnim[]) for (let k = 0; k < BEAST_ANIM[a]; k++) for (let d = 0; d < BEAST.dirs; d++) { const m = measure(sculptBeast(b, a, k, d * Math.PI / 4)); if (m.area < 200 || m.edge || m.low > BEAST.foot + 8) bad.push(`${b} ${a} ${k} dir ${d}: ${JSON.stringify(m)}`); } assert.deepEqual(bad, []); });
test('every state of a fighter maps to a real frame', () => { for (const act of ['idle', 'swing', 'charge', 'spin', 'block', 'dodge', 'hop', 'hurt', 'down'] as Act[]) for (let t = 0; t < 200; t++) for (const gait of [0, 1, 2]) for (const combo of [0, 1, 2]) { const [a, k] = heroFrame(act, t, gait, combo, t / 60, t / 9); assert.ok(k >= 0 && k < ANIM[a], `${act} ${t} gives ${a} ${k}`); } const used = new Set<number>(); for (let d = 0; d < 5; d++) for (const a of Object.keys(ANIM) as Anim[]) for (let k = 0; k < ANIM[a]; k++) used.add(heroCell(a, k, d)); assert.equal(used.size, FRAMES * 5); const beasts = new Set<number>(); for (let d = 0; d < 5; d++) for (const a of Object.keys(BEAST_ANIM) as BeastAnim[]) for (let k = 0; k < BEAST_ANIM[a]; k++) beasts.add(beastCell(a, k, d)); assert.equal(beasts.size, BEAST.cols * 5); });
test('facing picks the nearest direction and does not flicker near a boundary', () => {
  assert.deepEqual([heroDir(0, 1), heroDir(1, 0), heroDir(0, -1), heroDir(-1, 0)].map(d => [d.dir, d.flip]), [[0, false], [2, false], [4, false], [2, true]]);
  const at = (deg: number, was?: number) => heroDir(Math.sin(deg * Math.PI / 180), Math.cos(deg * Math.PI / 180), was).key; assert.equal(at(24, 0), 0); assert.equal(at(21, 1), 1); assert.equal(at(35, 0), 1); assert.equal(at(-178, 4), 4);
});
test('every prop in the world has a picture', () => { const { box } = propAtlas(), w = new World(7), missing = new Set<string>(); for (const l of LANDMARKS) for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) for (const p of w.chunk(Math.floor(l.x / 16) + i, Math.floor(l.y / 16) + j).props) if (!['house', 'tent', 'tower'].includes(p.kind)) { const k = pictureOf(p, w.tileAt(p.x, p.y).biome); if (!box[k]) missing.add(k); } assert.deepEqual([...missing], []); });
test('weather is the same for everyone, never jumps, starts clear and visits every region', () => {
  for (const b of BIOMES) { let was = weatherAt(0, b), wet = 0; for (let t = 0; t < 7200; t++) { const v = weatherAt(t, b); assert.ok(v >= 0 && v <= 1 && Math.abs(v - was) < 0.08, `${b} ${t}`); assert.equal(v, weatherAt(t, b)); if (t < 450) assert.equal(v, 0); if (v > 0.4) wet++; was = v; } assert.ok(wet > 1200 && wet < 5000, `${b} has weather ${wet} s of 7200`); }
});
