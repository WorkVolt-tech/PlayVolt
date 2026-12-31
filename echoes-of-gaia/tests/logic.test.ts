import test from 'node:test'; import { guardLabel, loadsText } from '../src/ui/copy.ts'; import { showMana } from '../src/ui/logic.ts'; import { born, newBuild } from '../src/sim/progress.ts'; import assert from 'node:assert/strict';
import { PLACES_TOTAL, countFound, helps, bearing, canTravel, cleanCode, clockText, findNodes, firstPage, markOf, nodeTowards, offer, onMap, helpFrom } from '../src/ui/logic.ts'; import { grow, practiceBuild } from '../src/sim/progress.ts'; import { CLASSES } from '../src/sim/classes.ts'; import { TREE, gateOf, treeOf } from '../src/sim/tree.ts'; import { weaponAt } from '../src/sim/weapons.ts'; import { Explored, GRID } from '../src/client/explored.ts'; import { LANDMARKS } from '../src/sim/atlas.ts';
test('a new journey shows its road neighbours as rumours and hides the rest', () => { const m = LANDMARKS.map((_, i) => markOf(i, 1, 1, 0)); assert.equal(m[0], 'home'); assert.deepEqual(m.map((v, i) => v === 'rumour' ? i : -1).filter(i => i >= 0), [1, 2, 3, 9]); assert.equal(m[7], 'hidden'); });
test('there is always a rumour to follow until everything is found', () => { let found = 1; for (let n = 1; n < PLACES_TOTAL; n++) { const next = LANDMARKS.findIndex((_, i) => markOf(i, found, 1, 0) === 'rumour'); assert.ok(next > 0); found |= 1 << next; } assert.equal(countFound(found), PLACES_TOTAL); assert.equal(countFound(found, true), 0); LANDMARKS.forEach((l, i) => { if (l.kind === 'hollow') { assert.equal(markOf(i, found, 1, 0), 'hidden', 'nothing gives a secret away'); assert.equal(markOf(i, found | 1 << i, 1, 0), 'found'); } }); });
test('travel is offered only from a waystone to another attuned one', () => { assert.equal(canTravel(3, 'attuned', 0), true); assert.equal(canTravel(3, 'attuned', -1), false); assert.equal(canTravel(3, 'found', 0), false); assert.equal(canTravel(0, 'home', 0), false); });
test('small formatters', () => { assert.equal(cleanCode(' ab-1cde'), 'ABCD'); assert.equal(clockText(9.5), '09:30'); assert.equal(clockText(23.99), '23:50'); assert.equal(bearing(0, -5), 'north'); assert.equal(bearing(-5, 5), 'south-west'); assert.deepEqual(onMap(0, 512), [50, 100]); });
test('explored cells survive saving, and damaged data is ignored', () => { const a = new Explored(); assert.ok(a.reveal(0, 0)); assert.ok(!a.reveal(1, 1)); a.reveal(511, -511); const b = new Explored(); b.decode(a.encode()); assert.deepEqual(b.cells, a.cells); for (const bad of [null, 5, 'zz', 'f'.repeat(GRID * GRID / 4 - 1)]) { const c = new Explored(); c.decode(bad); assert.equal(c.cells.reduce((p, q) => p + q, 0), 0); } });
test('the tree offers a whole way to a distant node, and gives back only loose ends', () => {
  const b = { ...practiceBuild(), k: 0 }, far = TREE.find(n => n.name === 'Up and Under')!.id, o = offer(b, far); assert.equal(o.state, 'far'); assert.ok(o.can && o.route.at(-1) === far);
  const c = grow(b, o.route)!; assert.equal(offer(c, far).state, 'taken'); assert.ok(offer(c, far).loose); assert.ok(!offer(c, o.route[0]).loose); assert.equal(offer(b, gateOf(0)).state, 'gate'); assert.equal(firstPage(c), 'tree');
  const poor = { ...b, lv: 2 }; assert.ok(!offer(poor, far).can); assert.ok(offer(poor, o.route[0]).can);
});
test('every node can be reached with arrow keys, and search finds what nodes say', () => {
  for (const g of [0, 1, 2, 3, 4, 5]) { const seen = new Set([gateOf(g)]), q = [gateOf(g)]; while (q.length) { const n = q.pop()!; for (const [x, y] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) { const m = nodeTowards(n, x, y); if (m >= 0 && !seen.has(m)) { seen.add(m); q.push(m); } } } assert.deepEqual([...seen].sort((a, b) => a - b), treeOf(g).map(n => n.id).sort((a, b) => a - b), `from gate ${g}`); for (const w of CLASSES[g].weapons) assert.ok(treeOf(g).filter(n => helps(n, w)).length >= 12, 'a branch to show for each weapon'); }
  assert.equal(findNodes('a').size, 0); assert.ok(findNodes('Overflow', 3).size === 1 && findNodes('crossbow', 0).size >= 4 && !findNodes('Overflow', 0).size);
});
test('attributes help the weapons of a class most', () => { const h = (k: number, w: string) => helpFrom({ ...practiceBuild(), k }, weaponAt(w as never)); assert.ok(h(3, 'staff') > h(0, 'staff') * 1.5 && h(2, 'bow') > h(0, 'bow') * 1.5 && h(0, 'sword') > 0.1); });
import { Lost, sealed } from '../src/ui/logic.ts';
test('someone who pushes and gets nowhere is offered the way home, and nobody else is', () => {
  const run = (f: (t: number) => [number, number, boolean], s = 12) => { const l = new Lost(); let at = -1; for (let i = 0; i < s * 60; i++) { const [x, y, m] = f(i / 60); if (l.look(x, y, m, 1 / 60) && at < 0) at = i / 60; } return at; };
  const wall = run(() => [3, 3, true]); assert.ok(wall > 3.9 && wall < 4.6, String(wall)); assert.ok(run(t => [Math.abs((t * 5) % 2 - 1), 0, true]) < 0, 'pacing in a small place'); assert.ok(run(t => [t * 5, 0, true]) < 0, 'walking'); assert.ok(run(() => [3, 3, false]) < 0, 'standing still');
  const l = new Lost(); for (let i = 0; i < 300; i++) l.look(0, 0, true, 1 / 60); assert.ok(l.look(0, 0, true, 1 / 60)); assert.equal(l.look(30, 0, true, 1 / 60), false, 'gone once we are away');
});
test('a secret place that our class cannot leave offers the way home at once', () => {
  const h = LANDMARKS.find(l => l.kind === 'hollow')!; assert.deepEqual([0, 1, 2, 3, 4, 5].map(k => sealed(h.x, h.y + 1, k)), [true, true, false, true, false, true]); assert.equal(sealed(h.x, h.y + 6, 0), false);
  const well = [2004, 72] as const, beam = [2020, 87] as const, steam = [2015, 36] as const, hall = [2048, 72] as const; assert.deepEqual([0, 1, 2, 3, 4, 5].map(k => [well, beam, steam, hall].map(q => +sealed(...q, k)).join('')), ['1100', '1110', '0110', '1110', '1010', '1110']);
});

test('the block button and the mana bar follow the weapon in hand', () => {
  assert.deepEqual((['strike', 'magic', 'shot'] as const).map(w => guardLabel(1, w)), ['Parry', 'Field', 'Counter']); assert.equal(guardLabel(5, 'strike'), 'Brace'); assert.equal(guardLabel(0, 'strike'), 'Block'); assert.equal(loadsText(2), '2 of 3 counter shots ready');
  const b = born(newBuild(), 0, 0, 0)!; assert.deepEqual([showMana({ ...b, s: [-1, -1, -1] }, 0, true), showMana({ ...b, s: [-1, -1, -1] }, 1, true), showMana({ ...b, s: [-1, -1, -1] }, 0, false)], [false, true, true]);
});
