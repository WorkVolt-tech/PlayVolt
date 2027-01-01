import { readFileSync, readdirSync } from 'node:fs'; import { PLAIN } from '../src/sim/looks.ts'; import test from 'node:test'; import assert from 'node:assert/strict';
import { FOLK, HETTIE, JUNO, STALLS, TALK, folkAt, folkNear, waresOf, wayTo } from '../src/sim/folk.ts'; import { World, waystoneAt } from '../src/sim/world.ts'; import { LANDMARKS } from '../src/sim/atlas.ts'; import { DAY } from '../src/sim/time.ts'; import { MOST } from '../src/sim/items.ts'; import { newStory, readStory } from '../src/sim/story.ts'; import { LINES } from '../src/tale/folk.ts'; import { greeting } from '../src/ui/logic.ts'; import { Sim } from '../src/sim/sim.ts'; import { newPlayer } from '../src/sim/player.ts'; import { Room } from '../src/net/room.ts'; import { readSave, toSave } from '../src/sim/save.ts';
const w = new World(7), hour = (h: number) => h * DAY / 24;
test('every way a villager walks is free of walls, water and cliffs', () => {
  for (const [i, f] of FOLK.entries()) { const l = LANDMARKS[f.at], base = w.level(l.x + f.day[0][1], l.y + f.day[0][2]); for (let n = 0; n < f.day.length; n++) { const { p } = wayTo(f, n); for (let k = 1; k < p.length; k++) for (let q = 0; q <= 40; q++) { const x = l.x + p[k - 1][0] + (p[k][0] - p[k - 1][0]) * q / 40, y = l.y + p[k - 1][1] + (p[k][1] - p[k - 1][1]) * q / 40; assert.ok(w.open(x, y, 0.22, base), `${f.name} to stop ${n} at ${(x - l.x).toFixed(1)}, ${(y - l.y).toFixed(1)}`); assert.equal(w.level(x, y), base, f.name + ' climbs'); } } assert.ok(i >= 0); }
});
test('nobody stops where a waystone would answer first, and everyone arrives before they leave again', () => {
  for (const [i, f] of FOLK.entries()) { const s = waystoneAt(f.at), way = LANDMARKS[f.at].way; for (let n = 0; n < f.day.length; n++) { const next = f.day[(n + 1) % f.day.length][0], span = (next - f.day[n][0] + 24) % 24; assert.ok(wayTo(f, n).len / f.pace < hour(span) - 5, f.name); const q = folkAt(i, hour(next - 0.05 + 24)); assert.ok(!q.walk); if (way) assert.ok(Math.hypot(q.x - s.x, q.y - s.y) > 2.3, `${f.name} is too close to the waystone`); } }
});
test('everyone can be reached at every hour, merchants across their stall too', () => {
  for (const [i, f] of FOLK.entries()) for (const s of f.day) { const l = LANDMARKS[f.at], x = l.x + s[1], y = l.y + s[2]; let ok = false; for (let a = 0; a < 16 && !ok; a++) { const px = x + Math.sin(a / 8 * Math.PI) * 1.6, py = y + Math.cos(a / 8 * Math.PI) * 1.6; ok = w.open(px, py, 0.35, w.level(px, py)) && folkNear(px, py, hour(s[0] + 1.2))[0] === i; } assert.ok(ok, `${f.name} at ${s[0]}`); }
  for (const s of STALLS) assert.ok(w.open(s.x, s.y + 0.9, 0.35, w.level(s.x, s.y + 0.9)) && Math.hypot(0, 0.9 + 1.05) < TALK, FOLK[s.who].name);
});
test('stalls change every day, suit the class, and are the same for everyone who asks', () => {
  const T = FOLK.map((_, i) => i).filter(i => FOLK[i].trade); assert.equal(T.length, 5);
  for (const who of T) { const a = waresOf(who, 3, 12); assert.deepEqual(a, waresOf(who, 3, 12), 'the same for everyone'); assert.notDeepEqual(a, waresOf(who, 4, 12)); const keys = a.map(q => q.key).filter(Boolean); assert.equal(new Set(keys).size, keys.length); for (const q of a) { assert.ok(q.cost.some(n => n > 0)); if ('item' in q) { assert.equal(q.item.lv, 12); } } }
});
test('swapping materials round and round never makes a profit', () => {
  const s = waresOf(7, 1, 5).filter(q => !q.key).map(q => 'at' in q ? q : assert.fail()), amber = s.find(q => q.at === 1 && q.cost[0])!, scraps = s.find(q => q.at === 0)!, star = s.find(q => q.at === 2)!, back = s.find(q => q.at === 1 && q.cost[2])!; assert.ok(scraps.n < amber.cost[0]); assert.ok(back.n < star.cost[1]);
});
const at = (who: number) => { const s = new Sim(w, 1), p = newPlayer(0, 'A'), q = folkAt(who, s.clock); s.players.set(0, p); s.population = () => {}; Object.assign(p, { x: q.x, y: q.y + 1.9 }); return { s, p }; };
test('talking is remembered, and only works nearby', () => {
  const { s, p } = at(HETTIE); assert.ok(!s.change(0, { c: 'talk', who: JUNO })); assert.ok(!s.change(0, { c: 'talk', who: 99 })); assert.equal(p.story.met, 0); assert.ok(s.change(0, { c: 'talk', who: HETTIE })); assert.equal(p.story.met, 1 << HETTIE); assert.equal(greeting(HETTIE, newStory(), 0, 0, 9).length, LINES[HETTIE].first.length); assert.equal(greeting(HETTIE, p.story, 0, 0, 9).length, 1);
});
test('buying: only while talking, only what one can pay, today, and special things once', () => {
  const { s, p } = at(HETTIE), day = 0, list = waresOf(HETTIE, 0, p.b.lv), buy = (n: number, d = day) => s.change(0, { c: 'buy', who: HETTIE, n, day: d }); p.mats = p.mats.map(() => 500);
  assert.ok(!buy(0)); s.change(0, { c: 'talk', who: HETTIE }); assert.ok(!buy(0, 1)); assert.ok(!buy(99)); assert.ok(!buy(0.5)); assert.ok(buy(0)); assert.equal(p.bag.length, 1); assert.equal(p.mats[0], 500 - list[0].cost[0]); assert.ok(!buy(0), 'sold'); const swap = list.findIndex(q => !q.key && 'at' in q && q.at === 1), was = p.mats[1]; assert.ok(buy(swap)); assert.ok(buy(swap)); assert.equal(p.mats[1], was + 2);
  const poor = p.mats; p.mats = p.mats.map(() => 0); assert.ok(!buy(1)); p.mats = poor.map(() => MOST); assert.ok(!buy(swap), 'no room'); p.mats = poor; p.x += 5; assert.ok(!buy(1), 'walked off'); p.x -= 5; s.clock += DAY; assert.ok(buy(0, 1), 'new day, new goods');
});
test('the story is saved, and broken or older saves start it fresh', () => {
  const { p } = at(HETTIE); p.story = { ...p.story, met: 5, sold: [3, 49, 50] }; assert.deepEqual(readSave(JSON.parse(JSON.stringify(toSave(p))))!.story, p.story); const old = JSON.parse(JSON.stringify(toSave(p))); old.v = 8; delete old.story; assert.deepEqual(readSave(old)!.story, newStory());
  for (const bad of [null, 4, [], { met: -1 }, { met: 1e12, sold: 'x' }, { met: 1.5, sold: [-1, 0, 'a'] }]) assert.deepEqual(readStory(bad), newStory());
});
test('everybody has something to say, and the main six have a word for every class', () => {
  assert.equal(LINES.length, FOLK.length); for (const l of LINES) { assert.ok(l.first.length && l.hello.length >= 3 && l.topics.length >= 2 && l.bye); if (l.moves) assert.equal(l.moves.length, 6); for (const t of [...l.first, ...l.hello, l.night, ...(l.moves ?? []), ...l.topics.flatMap(q => q.says)]) assert.ok(t.length < 290, `${t.length}: ${t}`); } assert.equal(LINES.filter(l => l.moves).length, 6); FOLK.forEach((f, i) => assert.equal(Boolean(f.trade), LINES[i].door === 'See the stall'));
});
test('in a room, a villager may walk on while someone still talks and trades', () => {
  let n = 0; const r = new Room(7, () => 'token-' + n++), id = r.join('P', () => {})!.id, p = r.sim.players.get(id)!, who = HETTIE, steps = (k: number) => { for (let i = 0; i < k; i++) r.step(); }; r.command(id, { c: 'born', first: 0, look: PLAIN }); steps(6); const q = folkAt(JUNO, r.clock); Object.assign(p, { x: q.x, y: q.y + 1 }); assert.ok(r.command(id, { c: 'talk', who: JUNO })); assert.equal(p.story.met, 1 << JUNO); steps(6);
  const h = folkAt(who, r.clock); Object.assign(p, { x: h.x, y: h.y + 2 }); p.mats = p.mats.map(() => 99); assert.ok(r.command(id, { c: 'talk', who })); steps(6); r.clock += 5; assert.ok(r.command(id, { c: 'buy', who, n: 0, day: 0 })); for (const bad of [{ c: 'talk' }, { c: 'talk', who: '3' }, { c: 'buy', who, n: 'x', day: 0 }, { c: 'buy' }]) { steps(6); assert.ok(!r.command(id, bad as never)); }
});
test('no name of a class from before is left in the source, so none can be read in the game', () => {
  const all = (d: URL): URL[] => readdirSync(d, { withFileTypes: true }).flatMap(f => f.isDirectory() ? all(new URL(f.name + '/', d)) : [new URL(f.name, d)]);
  for (const f of all(new URL('../src/', import.meta.url))) assert.ok(!/waykeeper|emberthane|thornstrider|runesinger|gloamdancer|rimewarden/i.test(readFileSync(f, 'utf8')), f.pathname);
});
