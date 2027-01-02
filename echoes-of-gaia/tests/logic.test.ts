import test from 'node:test'; import { guardLabel, loadsText } from '../src/ui/copy.ts'; import { showMana, ATTRIBUTES, CARDS, MAGICS, pageNodes, spotOf, NODE_R } from '../src/ui/logic.ts'; import { born, newBuild } from '../src/sim/progress.ts'; import assert from 'node:assert/strict';
import { crowded, PLACES_TOTAL, countFound, helps, bearing, canTravel, cleanCode, clockText, findNodes, firstPage, markOf, nodeTowards, offer, usable, onMap, helpFrom } from '../src/ui/logic.ts'; import { grow, practiceBuild } from '../src/sim/progress.ts'; import { STYLES } from '../src/sim/styles.ts'; import { TREE, MOVE_NODES, BRANCHES, NECROMANCER, ASSASSIN, ARTIFICER, BERSERKER, dualClass, REGIONS } from '../src/sim/tree.ts'; import { WEAPONS, weaponAt } from '../src/sim/weapons.ts'; import { Explored, GRID } from '../src/client/explored.ts'; import { LANDMARKS } from '../src/sim/atlas.ts';
test('a new journey shows its road neighbours as rumours and hides the rest', () => { const m = LANDMARKS.map((_, i) => markOf(i, 1, 1, 0)); assert.equal(m[0], 'home'); assert.deepEqual(m.map((v, i) => v === 'rumour' ? i : -1).filter(i => i >= 0), [1, 2, 3, 9]); assert.equal(m[7], 'hidden'); });
test('there is always a rumour to follow until everything is found', () => { let found = 1; for (let n = 1; n < PLACES_TOTAL; n++) { const next = LANDMARKS.findIndex((_, i) => markOf(i, found, 1, 0) === 'rumour'); assert.ok(next > 0); found |= 1 << next; } assert.equal(countFound(found), PLACES_TOTAL); assert.equal(countFound(found, true), 0); LANDMARKS.forEach((l, i) => { if (l.kind === 'hollow') { assert.equal(markOf(i, found, 1, 0), 'hidden', 'nothing gives a secret away'); assert.equal(markOf(i, found | 1 << i, 1, 0), 'found'); } }); });
test('travel is offered only from a waystone to another attuned one', () => { assert.equal(canTravel(3, 'attuned', 0), true); assert.equal(canTravel(3, 'attuned', -1), false); assert.equal(canTravel(3, 'found', 0), false); assert.equal(canTravel(0, 'home', 0), false); });
test('small formatters', () => { assert.equal(cleanCode(' ab-1cde'), 'ABCD'); assert.equal(clockText(9.5), '09:30'); assert.equal(clockText(23.99), '23:50'); assert.equal(bearing(0, -5), 'north'); assert.equal(bearing(-5, 5), 'south-west'); assert.deepEqual(onMap(0, 512), [50, 100]); });
test('explored cells survive saving, and damaged data is ignored', () => { const a = new Explored(); assert.ok(a.reveal(0, 0)); assert.ok(!a.reveal(1, 1)); a.reveal(511, -511); const b = new Explored(); b.decode(a.encode()); assert.deepEqual(b.cells, a.cells); for (const bad of [null, 5, 'zz', 'f'.repeat(GRID * GRID / 4 - 1)]) { const c = new Explored(); c.decode(bad); assert.equal(c.cells.reduce((p, q) => p + q, 0), 0); } });
test('the tree offers a whole way to a distant node, and gives back only loose ends', () => {
  const b = { ...practiceBuild(), k: 0 }, far = TREE.find(n => n.name === 'Up and Under')!.id, o = offer(b, far); assert.equal(o.state, 'far'); assert.ok(o.can && o.route.at(-1) === far);
  const c = grow(b, o.route)!; assert.equal(offer(c, far).state, 'taken'); assert.ok(offer(c, far).loose); assert.ok(!offer(c, o.route[0]).loose); assert.deepEqual([0, 1].map(k => offer(b, MOVE_NODES[k]).state), ['free', 'far']); assert.equal(offer(b, MOVE_NODES[1]).route.length, 2); assert.deepEqual([usable(offer(b, MOVE_NODES[0])), usable(offer(b, MOVE_NODES[1])), usable(offer(grow(b, offer(b, MOVE_NODES[1]).route)!, MOVE_NODES[1]))], [true, false, true], 'a move is used only once it is learned'); assert.equal(offer(b, TREE.find(n => n.name === 'Overflow')!.id).route.length, 7); const keys = TREE.filter(n => n.kind === 'key').map(n => n.id), two = keys.slice(0, 2).reduce((q, id) => grow(q, offer(q, id).route)!, { ...b, lv: 50 }); assert.equal(offer(two, keys[5]).state, 'full'); assert.equal(offer(two, keys[0]).state, 'taken'); assert.equal(firstPage(c), 'tree');
  const poor = { ...b, lv: 2 }; assert.ok(!offer(poor, far).can); assert.ok(offer(poor, o.route[0]).can);
});
test('every node can be reached with arrow keys, and search finds what nodes say', () => {
  for (const tall of [false, true]) for (const page of [ATTRIBUTES, MAGICS, ...REGIONS.map((_, i) => i).slice(BRANCHES)]) { const all = pageNodes(page), first = page < BRANCHES ? MOVE_NODES[0] : all[0].id, seen = new Set([first]), q = [first]; while (q.length) { const n = q.pop()!; for (const [x, y] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) { const m = nodeTowards(n, x, y, page, tall); if (m >= 0 && !seen.has(m)) { seen.add(m); q.push(m); } } } assert.deepEqual([...seen].sort((a, b) => a - b), all.map(n => n.id), `page ${page}`); } for (const w of WEAPONS.keys()) assert.ok(TREE.filter(n => helps(n, w)).length >= 8, 'something to show for each weapon');
  assert.equal(findNodes('a').size, 0); assert.ok(findNodes('Overflow').size === 1 && findNodes('crossbow').size >= 4 && !findNodes('xyzzy').size);
});
test('attributes help weapons alike with every move, and grow in the tree', () => { const h = (k: number, w: string) => helpFrom({ ...practiceBuild(), k }, weaponAt(w as never)); for (const w of ['staff', 'bow', 'sword', 'hammer']) for (let k = 1; k < 6; k++) assert.equal(h(k, w), h(0, w), 'the same for every move'); const more = grow({ ...practiceBuild(), k: 0, o: 0 }, [TREE.find(n => n.fx.a2 && n.links.includes(MOVE_NODES[0]))!.id])!; assert.ok(helpFrom(more, weaponAt('staff')) > h(0, 'staff'), 'the tree is where they differ'); });
import { Lost, sealed } from '../src/ui/logic.ts';
test('someone who pushes and gets nowhere is offered the way home, and nobody else is', () => {
  const run = (f: (t: number) => [number, number, boolean], s = 12) => { const l = new Lost(); let at = -1; for (let i = 0; i < s * 60; i++) { const [x, y, m] = f(i / 60); if (l.look(x, y, m, 1 / 60) && at < 0) at = i / 60; } return at; };
  const wall = run(() => [3, 3, true]); assert.ok(wall > 3.9 && wall < 4.6, String(wall)); assert.ok(run(t => [Math.abs((t * 5) % 2 - 1), 0, true]) < 0, 'pacing in a small place'); assert.ok(run(t => [t * 5, 0, true]) < 0, 'walking'); assert.ok(run(() => [3, 3, false]) < 0, 'standing still');
  const l = new Lost(); for (let i = 0; i < 300; i++) l.look(0, 0, true, 1 / 60); assert.ok(l.look(0, 0, true, 1 / 60)); assert.equal(l.look(30, 0, true, 1 / 60), false, 'gone once we are away');
});
test('a secret place that our move cannot leave offers the way home at once', () => {
  const h = LANDMARKS.find(l => l.kind === 'hollow')!; assert.deepEqual([0, 1, 2, 3, 4, 5, 6].map(k => sealed(h.x, h.y + 1, k)), [true, true, false, true, false, true, true]); assert.equal(sealed(h.x, h.y + 6, 0), false);
  const well = [2004, 72] as const, beam = [2020, 87] as const, steam = [2015, 36] as const, hall = [2048, 72] as const; assert.deepEqual([0, 1, 2, 3, 4, 5, 6].map(k => [well, beam, steam, hall].map(q => +sealed(...q, k)).join('')), ['1100', '1100', '0110', '1110', '1010', '1100', '1100']);
});

test('the block button and the mana bar follow the weapon in hand', () => {
  assert.deepEqual((['strike', 'magic', 'shot'] as const).map(w => guardLabel(1, w)), ['Parry', 'Field', 'Counter']); assert.equal(guardLabel(5, 'strike'), 'Brace'); assert.equal(guardLabel(0, 'strike'), 'Block'); assert.equal(loadsText(2), '2 of 3 counter shots ready');
  const b = born(newBuild(), 0)!; assert.deepEqual([showMana({ ...b, s: [-1, -1, -1] }, 0, true), showMana({ ...b, s: [-1, -1, -1] }, 1, true), showMana({ ...b, s: [-1, -1, -1] }, 0, false)], [false, true, true]);
});
test('names on the tree do not cover each other', () => { for (const tall of [false, true]) assert.deepEqual(crowded(tall).filter(q => q[1] > 200), []); });
test('classes are built apart: nothing else on the page of a class, and no class on any other page', () => {
  const pages = REGIONS.map((_, i) => i).slice(BRANCHES); assert.equal(pages.length, 12); for (const p of pages) { const on = pageNodes(p); assert.equal(on.length, dualClass(p) ? 48 : 23); assert.ok(on.every(n => n.at === p)); } for (const p of [ATTRIBUTES, MAGICS]) assert.ok(pageNodes(p).every(n => n.at < BRANCHES)); assert.equal(pageNodes(CARDS).length, 0); assert.deepEqual(new Set([ATTRIBUTES, MAGICS, ...pages].flatMap(p => pageNodes(p).map(n => n.id))).size, TREE.length, 'and nothing is left out');
});

test('rendered attribute branches leave clear corridors, including rank rings and the root', () => {
  const nodes = pageNodes(ATTRIBUTES);
  for (const tall of [false, true]) for (const a of nodes) for (const b of nodes) {
    if (a.id >= b.id || a.at === b.at) continue;
    const p = spotOf(a, tall), q = spotOf(b, tall), gap = Math.hypot(p.x-q.x, p.y-q.y)-NODE_R[a.kind]-NODE_R[b.kind]-14;
    assert.ok(gap >= 260, `${a.name} and ${b.name}: ${gap}`);
  }
});

test('the Necromancer, Assassin, Artificer and Berserker lanes are visually separated on landscape and portrait screens', () => {
  for (const [at, first, second] of [[NECROMANCER, 'undead', 'underworld'], [ASSASSIN, 'ninja', 'hitman'], [ARTIFICER, 'artillerist', 'alchemist'], [BERSERKER, 'bloodreaver', 'juggernaut']] as const) {
  const nodes = pageNodes(at);
  for (const tall of [false, true]) {
    assert.deepEqual(crowded(tall).filter(([name]) => nodes.some(n => n.name === name)), []);
    for (const a of nodes.filter(n => n.spec === first)) for (const b of nodes.filter(n => n.spec === second)) {
      const p = spotOf(a, tall), q = spotOf(b, tall);
      assert.ok(Math.hypot(p.x-q.x,p.y-q.y)-NODE_R[a.kind]-NODE_R[b.kind]>=100, a.name+' / '+b.name);
    }
  }
  }
});
