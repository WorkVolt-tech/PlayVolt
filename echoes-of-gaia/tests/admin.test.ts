import { PLAIN } from '../src/sim/looks.ts'; import { test } from 'node:test'; import assert from 'node:assert/strict';
import { Room } from '../src/net/room.ts'; import { WORLD_SEED } from '../src/sim/atlas.ts'; import { MOVES } from '../src/sim/styles.ts'; import { BASES, STUFF } from '../src/sim/items.ts'; import { growing, readBuild } from '../src/sim/progress.ts'; import { QUESTS } from '../src/sim/quests.ts'; import { readSave } from '../src/sim/save.ts'; import { SKILLS } from '../src/sim/skills.ts'; import { TREE, MOVE_NODES, SKILL_NODES, openNodes, pathTo } from '../src/sim/tree.ts'; import { hasKey } from '../src/sim/works.ts'; import type { Edit } from '../src/sim/admin.ts';
const start = (admin = true) => { const r = new Room(WORLD_SEED, () => 't'); const id = r.join('You', () => {}, { admin })!.id, p = r.sim.players.get(id)!; r.sim.population = () => {}; assert.ok(r.command(id, { c: 'born', first: 0, look: PLAIN })); return { r, id, p, go: (e: Edit) => r.command(id, { c: 'admin', ...e }), back: () => readSave(JSON.parse(JSON.stringify(r.save(id))))! }; };
const OPEN = openNodes(0, 0);
test('only an admin seat may edit, whatever a client sends', () => {
  const { r, id, p, go } = start(false); assert.equal(go({ do: 'level', n: 50 }), false); assert.equal(r.command(id, { c: 'admin', do: 'level', n: 50, admin: true }), false); assert.equal(p.b.lv, 1);
});
test('every move and combo at every level, and the save keeps it', () => {
  const { p, go, back } = start(); go({ do: 'level', n: 30 }); go({ do: 'skill', i: 0, n: 2 });
  for (let k = MOVES.length - 1; k >= 0; k--) { assert.ok(go({ do: 'move', n: k }), MOVES[k].name); if (k < 6 && p.b.c !== k) assert.ok(go({ do: 'combo', n: k })); assert.deepEqual([p.b.k, p.b.lv, p.b.t[0], p.b.w], [k, 30, 2, [0, 16, 4]]); assert.deepEqual(back().b, p.b); }
});
test('changing the move leaves weapons, gear and tree alone', () => {
  const { r, id, p, go } = start(); go({ do: 'item', base: 20 + 7, rarity: 3, lv: 1 }); const it = p.bag[0]; assert.ok(r.sim.change(id, { c: 'wear', id: it.i, hand: 2 })); assert.deepEqual([p.bag.length, p.b.w[2]], [0, 7]); go({ do: 'level', n: 9 }); const n = pathTo(OPEN, [], MOVE_NODES[1]); for (const id of n) assert.ok(go({ do: 'node', id, n: 1 })); go({ do: 'free', on: false }); assert.deepEqual(p.b.n, n, 'a move is a node like any other'); const was = [p.b.w, p.b.g, p.b.n]; assert.ok(go({ do: 'move', n: 1 })); assert.equal(p.b.o, 0, 'already learned'); assert.ok(go({ do: 'move', n: 3 })); assert.deepEqual([p.b.k, p.b.o], [3, 0]); assert.deepEqual([p.b.w, p.b.g, p.b.n], [was[0], was[1], [...n, ...pathTo(OPEN, n, MOVE_NODES[3])]], 'learned beside what was there'); assert.deepEqual(readBuild(JSON.parse(JSON.stringify(p.b))), p.b);
});
test('extra points are spent by the ordinary rules and survive a load', () => {
  const { r, id, p, go, back } = start(); go({ do: 'points', n: 12 }); assert.equal(growing(p.b), 13);
  for (let i = 0; i < 3; i++) assert.ok(r.sim.change(id, { c: 'grow', path: [SKILL_NODES[0]] })); assert.equal(growing(p.b), 10); assert.equal(p.b.t[0], 3); assert.equal(p.b.x[2], 0); assert.deepEqual(back().b, p.b);
});
test('skills and nodes in any order are kept, and lifting the switch tidies them', () => {
  const { p, go, back } = start(); assert.ok(go({ do: 'skills', all: true })); assert.ok(p.b.t.every((n, i) => n === SKILLS[i].max)); const far = TREE.filter(n => n.at === 0 && n.kind === 'key').map(n => n.id); for (const id of far) assert.ok(go({ do: 'node', id, n: 1 })); const small = TREE.find(n => n.kind === 'small')!.id; assert.ok(go({ do: 'node', id: small, n: 3 })); assert.equal(p.b.n.filter(i => i === small).length, 3); assert.ok(go({ do: 'node', id: small, n: 1 })); assert.equal(p.b.n.filter(i => i === small).length, 1); assert.equal(p.b.x[2], 1); assert.deepEqual(back().b, p.b);
  go({ do: 'node', id: far[0], n: 0 }); assert.ok(!p.b.n.includes(far[0])); go({ do: 'free', on: false }); assert.equal(p.b.x[2], 0); assert.ok(growing(p.b) >= 0); assert.deepEqual(readBuild(p.b), p.b); go({ do: 'skills', all: false }); assert.ok(p.b.t.every(n => n === 0) && p.b.s.every(n => n === -1));
});
test('a removed skill leaves its quick slot', () => { const { p, go } = start(), i = SKILLS.findIndex(s => s.spell); go({ do: 'skill', i, n: 1 }); assert.ok(p.b.s.includes(i)); go({ do: 'skill', i, n: 0 }); assert.ok(!p.b.s.includes(i)); });
test('items, materials, animals', () => {
  const { p, go, back } = start(); BASES.forEach((_, base) => assert.ok(go({ do: 'item', base, rarity: base % 6, lv: 50 }) || p.bag.length === 40)); assert.ok(go({ do: 'stuff', i: 0, n: 5000 })); assert.ok(go({ do: 'pet', k: 2, coat: 1 })); assert.ok(go({ do: 'petlevel', id: p.pets[0].i, n: 33 })); assert.ok(go({ do: 'steed', k: 1, coat: 2 })); assert.equal(p.mats[STUFF.indexOf('Saddle')], 1);
  const s = back(); assert.deepEqual([s.bag, s.mats, s.pets, s.steeds], [p.bag, p.mats, p.pets, p.steeds]); go({ do: 'drop', id: p.bag[0].i }); assert.equal(p.bag.length, s.bag.length - 1); go({ do: 'emptybag' }); assert.equal(p.bag.length, 0);
});
test('quests bring what they need, and taking one back takes back what followed', () => {
  const { p, go, back } = start(); go({ do: 'story', done: true }); assert.ok(QUESTS.every((q, i) => q.ch <= 0 || p.story.done.includes(i))); assert.ok(hasKey(p)); assert.deepEqual(back().story, p.story); go({ do: 'quest', id: 1, done: false }); assert.ok(p.story.done.every(i => i === 0 || !QUESTS[i].needs.includes(1))); go({ do: 'story', done: false }); assert.deepEqual(p.story.done, []); assert.ok(p.story.on.length > 0);
});
test('undo takes edits back one at a time', () => {
  const { p, go } = start(), was = JSON.stringify([p.b, p.bag, p.story]); go({ do: 'level', n: 40 }); go({ do: 'item', base: 0, rarity: 5, lv: 9 }); go({ do: 'story', done: true }); go({ do: 'move', n: 4 }); for (let i = 0; i < 4; i++) assert.ok(go({ do: 'undo' })); assert.equal(go({ do: 'undo' }), false); assert.equal(JSON.stringify([p.b, p.bag, p.story]), was);
});
test('safe from harm means no harm', () => { const { r, p, go } = start(), hit = () => { p.safe = 0; (r.sim as any).contact({ from: '', orb: -1, x: p.x + 1, y: p.y, atk: 40, heavy: true }, p); r.step(); }; hit(); assert.ok(p.hp < p.maxHp, 'the blow is real'); go({ do: 'god', on: true }); for (let i = 0; i < 30; i++) hit(); assert.equal(p.hp, p.maxHp); assert.notEqual(p.act, 'down'); });
test('nonsense changes nothing', () => {
  const { r, id, p } = start(), was = JSON.stringify(p); for (const bad of [{}, { do: 'level' }, { do: 'level', n: 51 }, { do: 'level', n: '9' }, { do: 'skill', i: -1, n: 1 }, { do: 'skill', i: 0, n: 99 }, { do: 'node', id: 1e9, n: 1 }, { do: 'node', id: 3, n: 9 }, { do: 'node', id: 3 }, { do: 'item', base: 999, rarity: 0, lv: 1 }, { do: 'stuff', i: 0, n: -1 }, { do: 'quest', id: 'x', done: true }, { do: 'go', to: 99 }, { do: 'hour', n: NaN }, { do: 'move', n: 0 }, { do: 'move', n: 7 }, { do: 'combo', n: 6 }, { do: 'undo' }]) assert.equal(r.command(id, { c: 'admin', ...bad }), false, JSON.stringify(bad)); assert.equal(JSON.stringify(p), was);
});
