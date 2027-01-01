import { delve } from './delve.ts'; import { focused, geared, person } from './builds.ts'; import { STYLES } from '../src/sim/styles.ts'; import test from 'node:test'; import assert from 'node:assert/strict';
import { BIT, COFFERS, HALLS, HATCH, KEEPER, LAMPS, LEVERS, LIFT, PACKS, PLATES, POOLS, SPOUT, STAIR, STAIR_IN, STEAM, BEAM, VENT, arrive, dryBit, floorAt, hallAt, inDen, keeperId, under, ventAt, wetAt } from '../src/sim/ringworks.ts';
import { Room } from '../src/net/room.ts'; import { Prediction } from '../src/net/prediction.ts'; import { fixtureAt, lampLit } from '../src/sim/ringworks.ts'; import { trialSave } from '../src/sim/trial.ts'; import { setOf } from '../src/ui/logic.ts'; import { HOLD_SECONDS, type Snap } from '../src/net/protocol.ts'; import { World } from '../src/sim/world.ts'; import { Sim } from '../src/sim/sim.ts'; import { BTN, moveTo, newPlayer, become, type Player } from '../src/sim/player.ts'; import { KEY_QUEST, MOTHER } from '../src/sim/works.ts'; import { elderId } from '../src/sim/creatures.ts';
import { WEAPONS } from '../src/sim/weapons.ts'; import { readStory } from '../src/sim/story.ts'; import { growing, newBuild, statsOf } from '../src/sim/progress.ts'; import { readSave, toSave } from '../src/sim/save.ts'; import { BAG, BASES, weaponIn, canForge, find, piece, pieceOf, readItem, wornOf } from '../src/sim/items.ts';
const w = new World(7), R = 0.3, ALL = 0xffff & ~(dryBit(0) * 15);
/** Everywhere a walker can get to from the stair with these gates open, on a grid of half tiles. */
function walk(gates: number, from = STAIR_IN) { w.gates = gates; const seen = new Set<string>(), list: [number, number][] = [[Math.round(from.x * 2) / 2, Math.round(from.y * 2) / 2]]; while (list.length) { const [x, y] = list.pop()!, k = x + ',' + y; if (seen.has(k)) continue; seen.add(k); for (const [a, b] of [[0.5, 0], [-0.5, 0], [0, 0.5], [0, -0.5]]) if (w.open(x + a, y + b, R, w.level(x, y)) && w.open(x + a / 2, y + b / 2, R, w.level(x, y))) list.push([x + a, y + b]); } w.gates = 0; return { near: (q: { x: number; y: number }, r = 1.8) => [...seen].some(k => { const [x, y] = k.split(',').map(Number); return Math.hypot(x - q.x, y - q.y) < r; }), seen }; }
const NEEDED = BIT.bellows | BIT.trough | BIT.slag | BIT.loft | BIT.hall;
const start = (cls = 0, at = arrive()) => { const s = new Sim(new World(7)), p = newPlayer(0, 'A'); become(p, { ...newBuild(), k: cls, lv: 16 }); p.hp = p.maxHp; p.story = readStory({ done: Array.from({ length: 21 }, (_, i) => i), on: [[KEY_QUEST, 1, 0]] }); s.players.set(0, p); moveTo(p, at); p.safe = 0; return { s, p }; };
const step = (s: Sim, p: Player, btn = 0, mx = 0, my = 0, n = 1) => { for (let i = 0; i < n; i++) { s.stepInput(p.id, { seq: 0, mx, my, btn }); s.step(); } };
const press = (s: Sim, p: Player) => { step(s, p, BTN.use); step(s, p); };

test('the way through opens step by step, and never needs a class move', () => {
  let r = walk(0); for (const l of [0, 1]) assert.ok(r.near(LEVERS[l]), 'lever ' + l); assert.ok(!r.near(LAMPS[0], 1.5)); for (const l of [2, 3]) assert.ok(!r.near(LEVERS[l]));
  assert.ok(!walk(BIT.bellows).near(LAMPS[0])); r = walk(BIT.bellows | BIT.trough); assert.ok(r.near(LAMPS[0])); for (const l of [2, 3, 4]) assert.ok(r.near(LEVERS[l]), 'lever ' + l);
  assert.ok(!r.near({ x: 2048, y: 30 })); r = walk(NEEDED & ~BIT.hall); assert.ok(r.near({ x: 2048, y: 30 })); assert.ok(!r.near(LAMPS[1])); r = walk(NEEDED); assert.ok(r.near(LAMPS[1])); assert.ok(r.near(LIFT)); for (const c of COFFERS) assert.equal(r.near(c), c.secret < 0, 'chest ' + c.secret);
  assert.ok(walk(NEEDED | BIT.short).near({ x: 2087.5, y: 60 })); for (const p of PACKS) for (const q of p.who) assert.ok(r.near(q, 0.8), `${q.kind} at ${q.x},${q.y}`);
});
test('each secret room has one way in, and the way back works too', () => {
  const free = walk(ALL); for (const c of COFFERS) assert.equal(free.near(c), ![0, 2, 4].includes(c.secret), 'gates alone ' + c.secret);
  for (const c of COFFERS.filter(c => c.secret >= 0)) assert.equal(HALLS[hallAt(c.x, c.y)].secret, c.secret);
  // Every spot inside can be left again by the same move, so nobody is shut in: the doors stay open and the gaps are the same from both sides.
  assert.equal(walk(0, { x: 2016, y: 38 }).near({ x: 2016.5, y: 46 }), false);
});
test('a roll gets through the steam both ways, and nothing else does', () => {
  for (const [y, my] of [[43.6, -100], [40.6, 100]]) for (let cls = 0; cls < 7; cls++) { const { s, p } = start(cls, { x: 2016.5, y }); step(s, p, 0, 0, my, 10); const from = Math.sign(p.y - STEAM.y); step(s, p, BTN.dodge, 0, my, 2); step(s, p, 0, 0, my, 60); assert.equal(Math.sign(p.y - STEAM.y) !== from, [0, 1, 5, 6].includes(cls), `class ${cls}`); }
});
test('a slide gets under the beam both ways', () => { for (const [y, my] of [[78, 100], [84.5, -100]]) for (const cls of [0, 1, 3, 4, 5]) { const { s, p } = start(cls, { x: 2022, y }); step(s, p, 0, 0, my, 30); const from = Math.sign(p.y - BEAM.y); step(s, p, BTN.dodge, 0, my, 2); step(s, p, 0, 0, my, 80); assert.equal(Math.sign(p.y - BEAM.y) !== from, cls === 4, `class ${cls}`); } });
test('a glide carries across the well both ways', () => { for (const [x, mx] of [[2015, -100], [2007, 100]]) for (const cls of [2, 0]) { const { s, p } = start(cls, { x, y: 72 }); step(s, p, BTN.dodge, mx, 0, 100); step(s, p, 0, mx, 0, 40); const over = mx < 0 ? p.x < 2008.2 : p.x > 2013.8; assert.equal(over, cls === 2, `class ${cls} ${p.x.toFixed(1)}`); } });
test('a back step holds both plates; standing on one does not', () => {
  const { s, p } = start(3, { ...PLATES[0] }); step(s, p, 0, 0, 0, 5); assert.ok(!s.works.has(BIT.plates)); step(s, p, 0, -100, 0, 1); moveTo(p, PLATES[0]); p.safe = 0; p.fx = -1; p.fy = 0; step(s, p, BTN.dodge); step(s, p, 0, 0, 0, 25); assert.ok(s.works.has(BIT.plates), `${p.x}`);
  const b = start(0, { ...PLATES[0] }), q = newPlayer(1, 'B'); b.s.players.set(1, q); moveTo(q, PLATES[1]); step(b.s, b.p); assert.ok(b.s.works.has(BIT.plates), 'or two friends');
});
test('a bash breaks the cracked wall', () => { for (const cls of [5, 0]) { const { s, p } = start(cls, { x: 2074.5, y: 79.8 }); p.fx = 0; p.fy = 1; step(s, p, BTN.block, 0, 0, 5); step(s, p, BTN.block | BTN.attack); step(s, p, 0, 0, 0, 40); assert.equal(s.works.has(BIT.cracked), cls === 5, 'class ' + cls); } });
test('a shot sent back rings the gong', () => {
  const { s, p } = start(1, { x: SPOUT.x, y: 36 }); for (const k of LEVERS[3].keepers) s.works.beaten.add(k); p.fx = 0; p.fy = -1; let open = false;
  for (let i = 0; i < 900 && !open; i++) { p.hp = p.maxHp; const o = [...s.orbs.values()].find(o => o.own < 0); step(s, p, o && Math.hypot(o.x - p.x, o.y - p.y) < 1.1 ? BTN.block : 0); open = s.works.has(BIT.gong); } assert.ok(open);
});
test('the hatch wants a key, a friend with one will do, and the stair leads back', () => {
  const { s, p } = start(0, { x: HATCH.x, y: HATCH.y + 1.4 }), q = newPlayer(1, 'B'); q.story = readStory({}); s.players.set(1, q); moveTo(q, { x: HATCH.x - 1, y: HATCH.y + 1.4 }); press(s, q); assert.ok(!under(q.x)); press(s, p); assert.ok(under(p.x)); press(s, q); assert.ok(under(q.x)); press(s, p); assert.ok(!under(p.x) && Math.hypot(p.x - HATCH.x, p.y - HATCH.y) < 4); assert.ok(s.world.open(p.x, p.y, R, s.world.level(p.x, p.y)));
});
test('levers wait for their keepers; everything closes up once nobody is left', () => {
  const { s, p } = start(0, { x: LEVERS[0].x, y: LEVERS[0].y + 1 }); press(s, p); assert.ok(!s.works.has(BIT.bellows)); for (const k of LEVERS[0].keepers) s.works.beaten.add(k); press(s, p); assert.ok(s.works.has(BIT.bellows));
  moveTo(p, { x: 0, y: 3 }); step(s, p, 0, 0, 0, 200); assert.ok(s.works.has(BIT.bellows)); step(s, p, 0, 0, 0, 150); assert.equal(s.world.gates, 0); assert.ok(![...s.enemies.values()].some(e => under(e.x)));
});
test('beating the last pack brings the next one, and beaten ones stay away', () => {
  const { s, p } = start(0, { x: 2021, y: 76 }); p.safe = 1e9; step(s, p, 0, 0, 0, 30); const first = PACKS[2].who.map((_, n) => keeperId(2, n)); for (const id of first) assert.ok(s.enemies.has(id)); assert.ok(!s.enemies.has(keeperId(3, 0)));
  for (const id of first) { const e = s.enemies.get(id)!; e.hp = 1; (s as never as { wound: (...a: unknown[]) => void }).wound(e, p, 50, 1, 0, {}); } step(s, p, 0, 0, 0, 120); assert.ok(s.works.beaten.has(2)); assert.ok(s.enemies.has(keeperId(3, 0))); assert.ok(!s.enemies.has(first[0])); assert.ok(s.enemies.get(keeperId(3, 3))!.clad);
});
test('hot iron turns most of a blow until cold water cracks it', () => {
  const { s, p } = start(0, { x: 2078, y: 74 }); p.safe = 1e9; step(s, p, 0, 0, 0, 30); const e = s.enemies.get(keeperId(4, 0))!, hit = () => { const was = e.hp; (s as never as { wound: (...a: unknown[]) => void }).wound(e, p, 1, 1, 0, { crit: false }); return was - e.hp; }; assert.ok(e.clad); const hard = hit(); e.x = 2075; e.y = 72; step(s, p); assert.ok(!e.clad); assert.equal(e.mood, 'stun'); assert.ok(hit() > hard * 3);
});
test('the Quenchmother: water cracks her, pools run dry, she sets again, and she stays beaten', () => {
  const { s, p } = start(0, { x: 2048, y: -2 }); p.safe = 1e9; step(s, p, 0, 0, 0, 5); const id = elderId(MOTHER), e = s.enemies.get(id)!; assert.ok(e && e.clad); e.x = POOLS[2].x; e.y = POOLS[2].y; step(s, p); assert.ok(!e.clad); assert.equal(e.mood, 'stun'); assert.ok(!wetAt(POOLS[2].x, POOLS[2].y, s.world.gates)); assert.ok(wetAt(POOLS[1].x, POOLS[1].y, s.world.gates));
  p.x = 2048; p.y = -10; e.hp -= 50; e.foe = 0; let set = 0; for (let i = 0; i < 60 * 14; i++) { step(s, p); if (s.events.splice(0).some(v => v.k === 'reheat')) set = i; } assert.ok(set > 600 && set < 60 * 13, `set again ${set}`); step(s, p, 0, 0, 0, 60 * 5); assert.ok(wetAt(POOLS[2].x, POOLS[2].y, s.world.gates), 'the pool fills');
  // Nobody can hurt her from the passage, and without anyone on her floor she calms down and heals.
  e.hp = e.maxHp - 50; const was = e.hp; moveTo(p, { x: 2048, y: 4 }); p.safe = 1e9; (s as never as { wound: (...a: unknown[]) => void }).wound(e, p, 5, 1, 0, {}); assert.equal(e.hp, was); step(s, p, 0, 0, 0, 60 * 12); assert.equal(e.hp, e.maxHp);
  moveTo(p, { x: 2048, y: -5 }); step(s, p, 0, 0, 0, 5); e.clad = false; e.hp = 1; (s as never as { wound: (...a: unknown[]) => void }).wound(e, p, 50, 1, 0, {}); step(s, p, 0, 0, 0, 90); assert.ok(s.works.has(BIT.mother)); assert.ok(!s.enemies.has(id)); assert.ok([...s.drops.values()].some(d => BASES[d.item.b].make === 4) || p.bag.some(i => BASES[i.b].make === 4)); step(s, p, 0, 0, 0, 60 * 25); assert.ok(!s.enemies.has(id));
});
test('after a lost fight she starts over with all her water', () => { const { s, p } = start(0, { x: 2048, y: -5 }); p.safe = 1e9; step(s, p, 0, 0, 0, 5); const e = s.enemies.get(elderId(MOTHER))!; e.hp = Math.round(e.maxHp * 0.3); e.called = 2; s.works.worsen(e); moveTo(p, { x: 2048, y: 8 }); step(s, p, 0, 0, 0, 60 * 12); assert.equal(e.hp, e.maxHp); assert.equal(e.called, 0); assert.ok(e.clad); assert.equal(POOLS.filter(q => wetAt(q.x, q.y, s.world.gates)).length, 4); });
test('she cannot be fought without the water in any phase: two pools always stay', () => { const { s, p } = start(0, { x: 2048, y: -5 }); p.safe = 1e9; step(s, p, 0, 0, 0, 5); const e = s.enemies.get(elderId(MOTHER))!; e.called = 2; e.hp = Math.round(e.maxHp * 0.3); e.foe = 0; s.works.worsen(e); step(s, p, 0, 0, 0, 60 * 30); assert.equal(POOLS.filter(q => wetAt(q.x, q.y, s.world.gates)).length, 2); });
test('grates give fair warning and leave time to cross', () => { for (const [x, y] of [[2021, 53], [2040, 33], [2040, 24], [2014, 50]]) { assert.equal(floorAt(x, y), 'grate'); let safe = 0, best = 0; for (let t = 0; t < VENT.turn * 2; t++) { const v = ventAt(x, y, t); if (v === 2) { if (safe) best = Math.max(best, safe); safe = 0; } else safe++; if (v === 2 && ventAt(x, y, t - 1) !== 2) for (let b = 2; b < 45; b++) assert.ok(ventAt(x, y, t - b) > 0); } assert.ok(best >= 140); }
  const { s, p } = start(0, { x: 2040, y: 33.5 }); const hp = p.hp; step(s, p, 0, 0, 0, 200); assert.ok(p.hp < hp); const lost = hp - p.hp; assert.ok(lost < p.maxHp * 0.5, `${lost}/${p.maxHp}`); });
test('whoever falls wakes at the furthest lamp, and a save leads back to the hatch', () => {
  const { s, p } = start(0, { x: 2048, y: 60 }); step(s, p, 0, 0, 0, 3); assert.ok(s.works.has(BIT.lamp)); moveTo(p, { x: 2048, y: 30 }); p.safe = 0; p.act = 'down'; p.t = 0; p.hp = 0; p.wake = 60; step(s, p, 0, 0, 0, 80); assert.equal(p.act, 'idle'); assert.ok(Math.hypot(p.x - LAMPS[0].x, p.y - LAMPS[0].y) < 3);
  p.coffers = 5; const v = readSave(JSON.parse(JSON.stringify(toSave(p, 0))))!; assert.ok(Math.hypot(v.x - HATCH.x, v.y - HATCH.y) < 4); assert.equal(v.coffers, 5); assert.equal(readSave({ ...v, v: 9, coffers: undefined })!.coffers, 0);
});
test('every chest opens once for each hero', () => { const { s, p } = start(0, { x: COFFERS[6].x, y: COFFERS[6].y + 1 }); p.safe = 1e9; press(s, p); const m = p.mats[0]; assert.ok(m > 0); assert.equal(p.coffers, 1 << 6); press(s, p); assert.equal(p.mats[0], m); });
test('Ringwrought gear comes from below only, suits the style in use, and five pieces wake its rules', () => {
  let n = 0; const d = () => { n = (n * 16807 + 11) % 2147483647; return n / 2147483647; }; for (let i = 0; i < 3000; i++) assert.ok(BASES[find([0, 4, 16], 20, d, 0.5).b].make !== 4); for (let k = 0; k < 6; k++) for (let t = 0; t < 5; t++) { const it = { ...piece(k, t, 17, d), i: 1 }; assert.ok(!canForge(it.b)); assert.ok(it.r >= 3 && it.a.length >= 3); assert.deepEqual(readItem(it), it); assert.equal(pieceOf(it), 25 + it.r); }
  const b = newBuild(); b.k = 0; b.g = b.g.map((_, i) => i < 5 ? piece(0, i, 17, d) : null); assert.equal(wornOf(b.g, 4), 5); assert.ok(statsOf(b).rules.has('deft') && statsOf(b).rules.has('deep')); assert.ok(!statsOf({ ...b, g: b.g.map((q, i) => i < 2 ? q : null) }).rules.has('deft'));
});
test('ids and floors agree', () => { assert.ok(inDen(2048, -10)); assert.ok(!under(0)); for (const [i, p] of PACKS.entries()) p.who.forEach((_, n) => assert.ok(Number(keeperId(i, n).split(',')[2]) >= KEEPER)); assert.ok(Math.hypot(STAIR.x - STAIR_IN.x, STAIR.y - STAIR_IN.y) < 2.2); });
test('every class can beat her with the water, nobody can by standing still, and four together take about as long', () => {
  const hero = (c: number, arm = 0) => { const w = STYLES[c].weapons[arm]; return geared(focused(person(c, w, 16), w), w); }; let won = 0; const rows: string[] = [];
  for (let c = 0; c < 6; c++) for (const arm of [0, 1, 2]) { const r = delve(hero(c, arm), { from: 'mother', limit: 300, seed: c + arm }); won += Number(r.won); rows.push(`${c}/${arm} ${r.won} ${r.boss.toFixed(0)}s falls ${r.falls} water ${r.quenched}`); } if (process.env.SHOW) console.log(rows.join('\n')); assert.ok(won >= 17, rows.join('\n'));
  assert.equal(delve(hero(0), { from: 'mother', limit: 120, style: 'still', lure: false }).won, false); const four = delve(hero(0, 1), { from: 'mother', limit: 300, party: 4 }); assert.ok(four.won && four.boss > 45, `${four.boss}`);
});
test('a hero of the right level gets all the way down, alone or online with delay', () => { const w = STYLES[4].weapons[0], b = geared(focused(person(4, w, 16), w), w); for (const lag of [0, 9]) { const r = delve(b, { limit: 900, lag }); assert.ok(r.won, r.log.join(' | ')); assert.ok(r.falls <= 4, `falls ${r.falls}`); assert.ok(r.secs > 200, `${r.secs}`); } });

test('what the use button would do is the same question for the screen and the rules', () => {
  assert.deepEqual(fixtureAt(HATCH.x, HATCH.y + 1, 0, 0), ['hatch', 0]); assert.equal(fixtureAt(0, 0, 0, 0), null); assert.deepEqual(fixtureAt(STAIR.x, STAIR.y - 1, 0, 0), ['stair', 0]);
  assert.equal(fixtureAt(LIFT.x, LIFT.y + 1, 0, 0), null); assert.deepEqual(fixtureAt(LIFT.x, LIFT.y + 1, BIT.mother, 0), ['lift', 0]); LEVERS.forEach((l, i) => { assert.deepEqual(fixtureAt(l.x, l.y + 1, 0, 0), ['lever', i]); assert.notEqual(fixtureAt(l.x, l.y + 1, l.bit, 0)?.[0], 'lever'); });
  COFFERS.forEach((c, i) => { assert.deepEqual(fixtureAt(c.x, c.y + 1, 0, 0), ['coffer', i]); assert.equal(fixtureAt(c.x, c.y + 1, 0, 1 << i), null); }); assert.ok(!lampLit(BIT.hall)); assert.ok(lampLit(BIT.rest));
});
test('two friends share one Ringworks: gates agree on every screen, a lost line keeps it, and forged asks do nothing', () => {
  let n = 0; const r = new Room(7, () => 'token-' + n++), c = [0, 1].map(() => new Prediction(new World(7), () => {})), wire = (i: number) => (s: Snap) => c[i].receive(JSON.parse(JSON.stringify(s))); (r.sim as unknown as { population: () => void }).population = () => {};
  const seats = [0, 1].map(i => r.join('P' + i, wire(i))!), p = r.sim.players.get(0)!, q = r.sim.players.get(1)!; for (const x of [p, q]) { become(x, { ...newBuild(), k: 0, lv: 16 }); x.hp = x.maxHp; } let seq = 0; const run = (k: number, btn = 0) => { for (let i = 0; i < k; i++) { r.input(0, [[seq++, 0, 0, btn]]); r.step(); } };
  moveTo(q, { x: HATCH.x, y: HATCH.y + 1.5 }); r.input(1, [[0, 0, 0, BTN.use]]); run(6); assert.ok(!under(q.x), 'no key, no way in');
  p.story = readStory({ done: Array.from({ length: 21 }, (_, i) => i), on: [[KEY_QUEST, 1, 0]] }); moveTo(p, { x: HATCH.x, y: HATCH.y + 1.5 }); run(2); run(2, BTN.use); run(4); assert.ok(under(p.x), 'the key opens it'); r.input(1, [[1, 0, 0, 0], [2, 0, 0, BTN.use]]); run(6); assert.ok(under(q.x), 'a friend inside holds it open');
  moveTo(p, { x: LEVERS[4].x, y: LEVERS[4].y + 1 }); p.safe = q.safe = 1e9; run(2); run(2, BTN.use); run(8); assert.ok(r.sim.world.gates & BIT.short); for (const k of c) assert.equal(k['world'].gates, r.sim.world.gates, 'both screens know the gate');
  for (const bad of [{ c: 'gate', id: 3 }, { c: 'travel', to: 0 }, { c: 'lever', n: 1 }]) assert.equal(r.command(1, bad), false); assert.ok(under(q.x)); assert.equal(r.sim.world.gates, r.sim.works.gates);
  const open = r.sim.works.gates; r.drop(0); r.drop(1); run(60 * 20); assert.equal(r.sim.works.gates, open, 'both phones locked: it waits'); assert.ok(r.join('P0', wire(0), { resume: seats[0].token })); assert.ok(under(r.sim.players.get(0)!.x)); r.drop(0); run((HOLD_SECONDS + 8) * 60); assert.equal(r.sim.works.gates, 0, 'and closes up once they are gone for good');
});
test('the visitor is one adventurer with every weapon and every skill point free, and the ordinary save rules accept them', () => {
  for (let i = 0; i < 20; i++) { const made = trialSave(), s = readSave(JSON.parse(JSON.stringify(made)))!; assert.deepEqual(s.b, made.b); assert.deepEqual(s.bag, made.bag); assert.ok(s.x < 0 && !under(s.x)); assert.deepEqual([s.b.lv, s.b.k, s.b.c, s.b.o, s.b.n.length], [16, 0, 0, 0, 0]); assert.ok(growing(s.b) >= 15, 'points to spend: ' + growing(s.b));
    assert.deepEqual([...s.b.w, ...s.bag.map(weaponIn).filter(w => w >= 0)].sort((a, b) => a - b), WEAPONS.map((_, w) => w), 'each weapon once'); assert.equal(new Set(s.b.m).size, 1, 'and equally good with all of them'); assert.ok(s.bag.length <= BAG - 12, 'room for what is found'); const ids = [...s.bag, ...s.b.g.filter(g => g !== null)].map(q => q!.i); assert.equal(new Set(ids).size, ids.length); assert.ok(Math.max(...ids) < s.nid); }
});
test('the page for a found piece says what the set gives', () => { const it = { i: 1, b: BASES.findIndex(b => b.make === 4), r: 3, lv: 16, u: 0, a: [], p: -1, g: [], k: 0 } as never as Parameters<typeof setOf>[0]; const l = setOf(it, { k: 0, c: 0 }, [it, it, it, null, null]); assert.deepEqual(l.map(q => q.on), [true, false]); for (const q of l) assert.match(q.text, /^[35] of Ringwrought \([35] worn\): .{12}/); assert.deepEqual(setOf({ ...it, b: 0 }, { k: 0, c: 0 }, []), []); });
