// The six later classes: spirits that rise, marks and stray shots, other bodies, energy, machines and songs. Each does what its node says, and nothing without it.
import test from 'node:test'; import assert from 'node:assert/strict'; import { having, more, ruled, stage } from './stage.ts'; import { BLASTS, BOLTS, FEAT, SERVE, SHAPE, UNDEAD_WARRIOR, type BoltKind } from '../src/sim/sim.ts'; import { BEAST, BIRD, BTN, GLIDE, HUNTER, SHAPES, become, canCast, moveOf, newPlayer, type Player } from '../src/sim/player.ts'; import { TREE, SKILL_NODES, FEAT_NEEDS, lacking, whole, MOVE_NODES, pointsInPath, pathTo, canTake, type Rule } from '../src/sim/tree.ts'; import { weaponAt, type WeaponId } from '../src/sim/weapons.ts'; import { grow, newBuild, openOf, readBuild, statsOf, setSlot, prune } from '../src/sim/progress.ts'; import { newEnemy } from '../src/sim/creatures.ts'; import { ELEMENTS, POISON, SKILLS, CLASS_ART_NAMES, skillAt } from '../src/sim/skills.ts'; import { Room } from '../src/net/room.ts'; import { flat, inp } from './helpers.ts'; import { HANDS, make, baseOfWeapon } from '../src/sim/items.ts';
type Stage = ReturnType<typeof stage>; const of = (q: Stage, kind: BoltKind) => [...q.s.bolts.values()].filter(b => b.kind === kind), with1 = (...r: Rule[]) => stage(r.map(ruled)), big = (q: Stage) => { q.go(90, BTN.attack); q.go(60); }, fells = (q: Stage, e = q.es[0]) => { e.hp = 1; q.hit(e); };
const gun = (q: Stage, id: WeaponId = 'pistol') => { const w = weaponAt(id); become(q.p, { ...q.p.b, w: [w, 1, 2] }); return { weapon: w }; }, friend = (q: Stage, x = 62) => { const f = Object.assign(newPlayer(1, 'B'), { x, y: 120 }); become(f, having([])); f.hp = f.maxHp; q.s.players.set(1, f); return f; };
test('Necromancer: what falls rises, fights, and fades', () => {
  const q = stage([ruled('risen')], [1.2, 3]), none = stage([], [1.2, 3]); fells(q); fells(none); assert.equal(of(q, 'shade').length, 1); assert.equal(of(none, 'shade').length, 0); const was = q.es[1].hp; q.go(240); assert.ok(q.es[1].hp < was, 'it strikes what is left'); q.go(SERVE.shade.time); assert.equal(of(q, 'shade').length, 0, 'not for ever');
  const many = (r: Rule[]) => { const s = stage(r.map(ruled), [1, 1.2, 1.4, 1.6, 1.8]); s.es.slice(0, 4).forEach(e => fells(s, e)); return of(s, 'shade').length; }; assert.equal(many(['risen']), 2); assert.equal(many(['risen', 'legion']), 3);
  const thin = stage([ruled('risen'), ruled('tithe')], [1.2, 2]); fells(thin); thin.p.hp = 50; thin.go(200); assert.ok(thin.p.hp > 50);
  const last = (r: Rule[]) => { const s = stage(r.map(ruled), [1.2, 1.3]); fells(s); const b = of(s, 'shade')[0]; b.pierce = 999; b.life = 2; const at = s.es[1].hp; s.go(4); return at - s.es[1].hp; }; assert.equal(last(['risen']), 0); assert.ok(last(['risen', 'lament']) > 0);
  const near = (r: Rule[]) => { const s = stage(r.map(ruled), [1.2, 3]); fells(s); return s.hit(s.es[1]); }; assert.ok(near(['risen', 'company']) > near(['risen']) * 1.08);
});
test('Everyone, Up: three spirits though nothing has fallen, once every twenty seconds, and only in a fight', () => {
  const q = with1('gravecall'); big(q); assert.equal(of(q, 'shade').length, 3); assert.equal(q.said('gravecall'), 1); big(q); assert.equal(q.said('gravecall'), 1); const calm = with1('gravecall'); calm.s.enemies.clear(); big(calm); assert.equal(calm.said('gravecall'), 0);
});
test('Deadeye: a row of hits, shots that fly on, shots that explode, and a far aim', () => {
  const q = with1('sighted'), first = q.hit(); let last = 0; for (let i = 0; i < 9; i++) { q.go(6); last = q.hit(); } assert.ok(last > first * 1.15 && last < first * 1.3, `${first} ${last}`);
  const two = stage([ruled('sighted')], [1, 1.5]); for (let i = 0; i < 6; i++) { two.go(6); two.hit(); } two.go(6); two.hit(two.es[1]); two.go(6); assert.ok(two.hit() < last * 1.02 / 1.1, 'another creature breaks the row');
  const jump = (r: Rule[], id: WeaponId = 'pistol') => { const s = stage(r.map(ruled), [1, 3.5]), w = gun(s, id), was = s.es[1].hp; for (let i = 0; i < 3; i++) { s.hit(s.es[0], w); s.go(25); } return was - s.es[1].hp; }; assert.ok(jump(['ricochet']) > 0); assert.equal(jump([]), 0); assert.equal(jump(['ricochet'], 'sword'), 0, 'only what shoots');
  const boom = (n: number) => { const s = with1('powder'), w = gun(s); for (let i = 0; i < n; i++) s.hit(s.es[0], w); s.go(3); return s.s.events.filter(e => e.k === 'blast' && e.r! > 1.5).length; }; assert.equal(boom(5), 0); assert.equal(boom(6), 1); assert.equal(boom(7), 1);
  const gap = (g: number) => { const [a, b] = [[], [ruled('longeye')]].map(n => stage(n, [g]).hit()); return b / a; }; assert.ok(gap(6) > 1.1); assert.ok(gap(2) < 1.05);
  const r = with1('round'), w = gun(r); r.p.loads = 1; fells(r); assert.equal(r.p.loads, 2); assert.ok(r.p.primed > 0); const s = stage([ruled('round')], [1, 1.2]); gun(s); const plain = s.hit(s.es[1], w); fells(s); assert.ok(s.hit(s.es[1], w) > plain * 1.8);
});
test('Nothing Personal: one creature, every hit critical, ready again when it falls', () => {
  const q = stage([ruled('quarry')], [1.2, 1.4]), crits = () => q.s.events.filter(e => e.k === 'hit' && e.crit).length; q.hit(); assert.equal(crits(), 0); q.hit(q.es[0], { fin: true }); assert.equal(q.said('quarry'), 1); q.hit(); assert.equal(crits(), 1); q.hit(q.es[1]); assert.equal(crits(), 1, 'nobody else'); q.hit(q.es[1], { fin: true }); assert.equal(q.said('quarry'), 1); fells(q); q.hit(q.es[1], { fin: true }); assert.equal(q.said('quarry'), 2);
  const late = with1('quarry'); late.hit(late.es[0], { fin: true }); late.go(FEAT.last[7] + 5); late.s.events.length = 0; late.hit(); assert.equal(late.s.events.filter(e => e.crit).length, 0);
});
test('Wildskin: a heavy beast that holds, and a hunter that runs', () => {
  const q = with1('tusks'), none = stage([]); big(q); big(none); assert.equal(q.p.shape, BEAST); assert.equal(none.p.shape, 0); q.p.act = none.p.act = 'idle'; q.p.hp = none.p.hp = q.p.maxHp; const a = none.hurt(20), b = q.hurt(20); assert.ok(b < a * .88, `${a} ${b}`); assert.notEqual(q.p.act, 'hurt', 'nothing interrupts it'); q.go(SHAPE.time); assert.equal(q.p.shape, 0);
  const run = (shape: number) => { const s = stage([], [9], false); s.p.shape = shape; s.p.shapeT = shape ? 300 : 0; const x = s.p.y; for (let i = 0; i < 60; i++) { s.s.stepInput(0, inp(i, 0, 100, 0)); s.s.step(); } return s.p.y - x; }; assert.ok(Math.abs(run(HUNTER) / run(0) - SHAPES[HUNTER].run) < .03);
  const c = stage([ruled('chase')], [1, 1.2]); fells(c); assert.equal(c.p.shape, HUNTER); assert.ok(c.hit(c.es[1]) > stage([]).hit() * 1.08); const warm = with1('feral'); warm.p.hp = 50; warm.hit(); assert.equal(warm.p.hp, 50); warm.p.shape = BEAST; warm.p.shapeT = 99; warm.go(6); warm.hit(); assert.ok(warm.p.hp > 50);
  const shed = with1('tusks', 'molt', 'longskin'); shed.p.cds = shed.p.cds.map(() => 900); shed.go(80, BTN.attack); shed.p.sta = 10; shed.go(20); assert.equal(shed.p.shape, BEAST); assert.ok(shed.p.cds[0] < 900 - 100 - 110); assert.ok(shed.p.sta >= 30); assert.ok(shed.p.shapeT > SHAPE.time);
});
test('Gone Up: a defensive move in a fight lifts a great bird, which lands hard and always on solid ground', () => {
  const q = stage([ruled('skyborn')], [1.5], false); q.go(1, BTN.dodge); assert.equal(q.p.shape, BIRD); assert.ok(q.p.air > 200); const was = q.es[0].hp, low = { x: q.p.x, y: q.p.y, r: 2, atk: 60, heavy: false, low: true, key: 'k', from: q.es[0].id, orb: -1, tick: q.s.tick }; assert.ok(low.low); q.go(FEAT.last[8] + 2); assert.equal(q.p.shape, 0); assert.equal(q.p.air, 0); assert.ok(q.es[0].hp < was, 'the landing strikes'); assert.ok(!['glide', 'down'].includes(q.p.act));
  const far = stage([ruled('skyborn')], [1.5], false); far.go(1, BTN.dodge); const y = far.p.y; for (let i = 0; i < 60; i++) { far.s.stepInput(0, inp(1000 + i, 0, 100, 0)); far.s.step(); } assert.ok(far.p.y - y > GLIDE.speed * 1.3, 'faster than running'); assert.equal(far.p.sta > 60, true, 'and costs no breath'); const calm = stage([ruled('skyborn')], [1.5], false); calm.s.enemies.clear(); calm.go(1, BTN.dodge); assert.equal(calm.p.shape, 0);
});
test('Monk: hits gather energy, ten let it out, and it fades', () => {
  const ten = (q: Stage, n = 10) => { for (let i = 0; i < n; i++) { q.hit(); q.go(6); } }, out = (q: Stage) => q.s.events.filter(e => e.k === 'blast' && e.r! > 2.5).length; const q = with1('inner', 'mend'); ten(q, 8); big(q); assert.equal(out(q), 0, 'not yet'); const r = with1('inner', 'mend'); ten(r); r.p.hp = 50; r.p.sta = 5; big(r); assert.equal(out(r), 1); assert.ok(r.p.hp > 52);
  const flow = with1('flowing'), first = flow.hit(); ten(flow); assert.ok(flow.hit() > first * 1.1); flow.go(300); assert.ok(flow.hit() < first * 1.04, 'it fades'); const soft = with1('supple'), before = soft.hurt(40); soft.p.act = 'idle'; ten(soft); soft.p.hp = soft.p.maxHp; assert.ok(soft.hurt(40) < before * .9); const step = with1('halfstep', 'supple'); step.go(1, BTN.dodge); step.go(30); step.p.hp = step.p.maxHp; const some = step.hurt(400); assert.ok(some < stage([]).hurt(400) * .97);
});
test('And Again: for five seconds every hit lands twice', () => {
  const q = with1('hundred'), hits = (s: Stage) => { s.s.events.length = 0; s.hit(); s.go(8); return s.s.events.filter(e => e.k === 'hit').length; }; assert.equal(hits(q), 1); big(q); assert.equal(q.said('hundred') + 1, 2); assert.equal(hits(q), 2); q.go(FEAT.last[9]); assert.equal(hits(q), 1);
});
test('Artificer: traps, turrets and the helper', () => {
  const q = stage([ruled('snare')], [1.2], false); q.go(1, BTN.dodge); assert.equal(of(q, 'trap').length, 1); const e = q.es[0], was = e.hp; q.go(30); const b = of(q, 'trap')[0]; assert.ok(b, 'waits'); e.x = b.x; e.y = b.y; q.go(2); assert.equal(of(q, 'trap').length, 0); assert.ok(e.hp < was); assert.ok(e.root > 0); const four = with1('snare'); for (let i = 0; i < 4; i++) { four.p.sta = 100; four.go(1, BTN.dodge); four.go(40); } assert.ok(of(four, 'trap').length <= SERVE.trap.most);
  const t = stage([ruled('turret')], [3]); big(t); assert.equal(of(t, 'turret').length, 1); const at = t.es[0].hp; t.go(60); assert.ok(t.es[0].hp < at, 'it shoots'); t.go(SERVE.turret.time); assert.equal(of(t, 'turret').length, 0); const pair = stage([ruled('turret'), ruled('pair')], [3]); big(pair); pair.go(230); big(pair); assert.equal(of(pair, 'turret').length, 2);
  const safe = stage([ruled('turret'), ruled('works')], [3]), bare = stage([ruled('turret')], [3]); big(safe); big(bare); assert.ok(safe.hurt(30) < bare.hurt(30)); const h = stage([ruled('clockwork')], [3]); big(h); assert.equal(of(h, 'helper').length, 1); const hp = h.es[0].hp; h.go(80); assert.ok(h.es[0].hp < hp); h.go(FEAT.last[10]); assert.equal(of(h, 'helper').length, 0);
});
test('Chanter: songs reach friends who are near, and the last note lifts the fallen', () => {
  const q = with1('march', 'chorus', 'refill'), f = friend(q), hit = () => { const e = q.es[0], was = e.hp; q.I.wound(e, f, 4, 1, 0, { weapon: 0 }); return was - e.hp; }, before = hit(); big(q); const sung = hit(); assert.ok(sung > before * 1.08, `${before} ${sung}`); f.x = 80; assert.ok(hit() < before * 1.02, 'out of earshot'); f.x = 62; f.mp = 10; q.go(60); assert.ok(f.mp >= 12); q.go(400); assert.ok(hit() < before * 1.02, 'until it ends');
  const lull = stage([ruled('lull')], [8]); lull.p.hp = 50; lull.spell(0); lull.go(120); assert.ok(lull.p.hp > 51); const far = (r: Rule[]) => { const s = stage(r.map(ruled)), o = friend(s, 68); o.hp = 50; s.spell(0); s.go(120); return o.hp; }; assert.equal(far(['lull']), 50); assert.ok(far(['lull', 'carry']) > 50);
  const end = with1('finale'), down = friend(end) as Player; down.hp = 0; down.act = 'down'; down.wake = 9999; end.p.hp = 50; const was = end.es[0].hp; big(end); assert.equal(end.said('finale'), 1); assert.notEqual(down.act, 'down'); assert.ok(down.hp > 0); assert.ok(end.p.hp > 50); assert.ok(end.es[0].hp < was);
});
test('others in the room see the body someone wears, and what fights for them', () => {
  const r = new Room(7, () => 't'), got: { ps?: unknown[][]; bs?: unknown[][] }[] = [[], []].map(() => ({})); [0, 1].forEach(i => r.join('P' + i, m => { if (m.t === 's') got[i] = m as never; })); const [a, b] = [...r.sim.players.values()]; b.x = a.x; b.y = a.y; become(a, having([ruled('warrior')])); a.shape = HUNTER; a.shapeT = 60; const id = 900; r.sim.bolts.set(id, { id, kind: 'turret', own: a.id, x: a.x, y: a.y, vx: 1, vy: 0, life: 60, r: 0, power: 0, pierce: 0, done: new Set(), how: {} }); const s = r.sim.bolts.get(id)!; r.sim.bolts.set(id+1, { ...s, id: id+1, kind: 'shade', how: { el: UNDEAD_WARRIOR }, done: new Set() }); for (let i = 0; i < 3; i++) r.step();
  const row = got[1].ps!.find(p => p[0] === a.id)!; assert.equal(Number(row[16]) >> 3, HUNTER); assert.ok(got[1].bs!.some(q => q[1] === BOLTS.indexOf('turret'))); assert.ok(got[1].bs!.some(q => q[1] === BOLTS.indexOf('shade') && q[6] === UNDEAD_WARRIOR), 'the other client sees a sword warrior, not a beast');
});
test('a class is nobody\'s alone: none of its nodes names an attribute, an element or a weapon to keep to', () => { assert.ok(TREE.filter(n => n.at >= 6).every(n => n.el === undefined && n.w === undefined)); });

test('a legal Underworld build unlocks all attacks and Hellgate without a summoning node', () => {
  let b = { ...newBuild(), k: 0, lv: 50 };
  const nodes = TREE.filter(n => n.spec === 'underworld'), feat = nodes.find(n => n.rule === 'hellgate')!;
  for (const n of nodes.filter(n => n.kind !== 'feat')) {
    b = grow(b, pathTo(openOf(b), b.n, n.id))!;
    assert.ok(b, n.name);
    while (b.n.filter(id => id === n.id).length < n.max) b = grow(b, [n.id])!;
  }
  b = grow(b, [feat.id])!;
  assert.ok(b);
  assert.ok(b.n.every(id => TREE[id].spec === 'underworld'));
  const rules = statsOf(b).rules;
  for (const r of ['hellfire', 'soulreap', 'abysschains', 'hellgate'] as const) assert.ok(rules.has(r));
  for (const r of ['risen', 'warrior', 'gravecall'] as const) assert.ok(!rules.has(r));
  assert.deepEqual(readBuild(JSON.parse(JSON.stringify(b))).n, b.n);
});
test('Raise Undead Warrior produces a sword warrior that follows, fights, and expires', () => {
  const q = stage([ruled('warrior')], [3]);
  big(q); const warrior = of(q, 'shade')[0]; assert.ok(warrior); assert.equal(warrior.how.el, UNDEAD_WARRIOR);
  const was = q.es[0].hp; q.go(120); assert.ok(q.es[0].hp < was);
  big(q); assert.equal(of(q, 'shade').length, 1, 'cooldown');
  q.go(SERVE.shade.time); assert.equal(of(q, 'shade').length, 0);
  const army = with1('gravecall'); big(army); assert.equal(of(army, 'shade').filter(b => b.how.el === UNDEAD_WARRIOR).length, 3);
});
test('Underworld attacks damage, bind and reap enemies without creating servants', () => {
  const q = stage([ruled('hellfire'), ruled('hellgate')], [2, 3]);
  const hits = (look: string) => q.s.events.filter(e => e.k === 'blast' && BLASTS[e.n] === look).length;
  const before = q.es[1].hp; big(q); q.go(60); assert.equal(hits('hellfire'), 1); assert.equal(hits('hellgate'), 3); assert.ok(q.es[1].hp < before); big(q);
  assert.equal(hits('hellfire'), 1); assert.equal(hits('hellgate'), 3); assert.equal(of(q, 'shade').length, 0);
  const c = stage([ruled('abysschains')], [1.5], false); const hp = c.es[0].hp; c.go(1, BTN.dodge); assert.ok(c.es[0].root > 0); assert.ok(c.es[0].hp < hp); assert.equal(of(c, 'shade').length, 0);
  const reaper = with1('soulreap'); reaper.p.hp = 50; reaper.p.mp = 10; fells(reaper); assert.ok(reaper.p.hp > 50); assert.ok(reaper.p.mp >= 18); assert.equal(of(reaper, 'shade').length, 0);
});

test('Necromancer and Assassin lanes have equal counts, independent entrances and capstone budgets', () => {
  const fresh = { ...newBuild(), k: 0, lv: 50 };
  for (const spec of ['undead', 'underworld', 'ninja', 'hitman'] as const) {
    const nodes = TREE.filter(n => n.spec === spec), power = nodes.find(n => n.kind === 'feat')!;
    assert.equal(nodes.length, 24);
    assert.equal(nodes.reduce((n, q) => n + q.max, 0), 46);
    assert.equal(nodes.filter(n => n.links.includes(MOVE_NODES[0])).length, 1);
    for (const n of nodes) {
      assert.ok(n.links.every(id => id === MOVE_NODES[0] || TREE[id].spec === spec), n.name);
      assert.ok(pathTo(openOf(fresh), [], n.id).every(id => TREE[id].spec === spec), n.name);
    }
    const other = TREE.filter(n => n.at === power.at && n.spec !== spec && n.kind !== 'feat').flatMap(n => Array(n.max).fill(n.id));
    assert.equal(lacking(openOf(fresh), other, power.id), FEAT_NEEDS);
    let b = fresh;
    for (const n of nodes.filter(n => n.kind !== 'feat')) {
      const way = pathTo(openOf(b), b.n, n.id);
      if (way.length) b = grow(b, way)!;
      while (b.n.filter(id => id === n.id).length < n.max) b = grow(b, [n.id])!;
    }
    assert.equal(pointsInPath(b.n, power), 45);
    b = grow(b, [power.id])!;
    assert.ok(b && whole(openOf(b), b.n));
    assert.equal(b.n.length, 46);
    assert.deepEqual(readBuild(JSON.parse(JSON.stringify(b))).n, b.n);
  }
});

test('Ninja Smoke Step hides during combat, ends on a hit and obeys its cooldown', () => {
  const q = with1('smokestep'); q.go(1, BTN.dodge); assert.ok(q.s.hidden(q.p)); q.hit(); assert.ok(!q.s.hidden(q.p));
  q.go(60); q.p.sta = 100; q.go(1, BTN.dodge); assert.ok(!q.s.hidden(q.p)); q.go(480); q.p.sta = 100; q.go(1, BTN.dodge); assert.ok(q.s.hidden(q.p)); q.go(91); assert.ok(!q.s.hidden(q.p));
  const calm = with1('smokestep'); calm.s.enemies.clear(); calm.go(1, BTN.dodge); assert.ok(!calm.s.hidden(calm.p));
});
test('Hitman marks one target, executes wounded contracts, and earns a clean exit', () => {
  const q = stage(['contract','execution','pointblank','cleanexit'].map(r => ruled(r as Rule)), [2, 2.5]); const shot = gun(q);
  const first = q.hit(q.es[0], { ...shot, fin: true }); assert.ok(q.hit(q.es[0], shot) > first); assert.equal(q.hit(q.es[1], shot), first);
  q.es[0].hp = q.es[0].maxHp * .2; assert.ok(q.hit(q.es[0], shot) > first * 1.25);
  q.p.sta = 30; q.es[0].hp = 1; q.hit(q.es[0], shot); assert.ok(q.p.sta >= 55);
  const before = q.hit(q.es[1], {...shot,fin:true}); assert.ok(q.hit(q.es[1], shot) > before);
  const far = stage([ruled('pointblank')], [5]), near = with1('pointblank'); assert.ok(near.hit(near.es[0],gun(near)) > far.hit(far.es[0],gun(far)));
});
test('Final Contract is delayed, single-target, and cannot repeat during cooldown', () => {
  const q = stage([ruled('finalcontract')], [2, 3]), shot = gun(q), other = q.es[1].hp;
  q.hit(q.es[0], { ...shot, fin: true }); const hp = q.es[0].hp; assert.equal(q.said('finalcontract'), 1);
  q.go(17); assert.equal(q.es[0].hp,hp); q.go(2); assert.ok(q.es[0].hp < hp); assert.equal(q.es[1].hp,other);
  q.hit(q.es[0], { ...shot, fin: true }); assert.equal(q.said('finalcontract'),1);
  const melee = with1('finalcontract'); melee.hit(melee.es[0],{fin:true}); assert.equal(melee.said('finalcontract'),0);
});
test('Poison spells deal delayed damage, refresh without stacking, and spread on defeat', () => {
  const q = stage([], [2, 3]); const t = [...q.p.b.t]; t[skillAt('contagion')] = 1; t[skillAt('virulence')] = 2;
  become(q.p, {...q.p.b,t,s:[skillAt('venom'),skillAt('miasma'),-1],e:ELEMENTS.map(()=>3)});
  q.spell(0); assert.ok(q.es[0].poison > 0); const hp = q.es[0].hp; q.go(32); assert.ok(q.es[0].hp < hp);
  const hp2 = q.es[1].hp; q.es[0].hp=1; q.hit(); assert.ok(q.es[1].poison>0); q.go(32); assert.ok(q.es[1].hp<hp2);
  q.p.act = 'idle'; q.spell(1); q.go(180); assert.ok(q.s.events.filter(e=>e.k==='blast' && BLASTS[e.n]==='miasma' && e.r!>2).length>=6);
  q.go(361); assert.equal(q.es[1].poison,0);
  const edge=with1('venomedge'); const normal=edge.hit(); edge.es[0].poison=100; assert.ok(edge.hit()>normal);
});

test('room snapshots show poison to both nearby clients', () => {
  const r = new Room(7, () => 't'), got: { es?: unknown[][] }[] = [{},{}];
  [0,1].forEach(i=>r.join('P'+i,m=>{if(m.t==='s') got[i]=m as never;}));
  const [a,b]=[...r.sim.players.values()]; b.x=a.x; b.y=a.y;
  const e=newEnemy('9,9,0','meadow',a.x+1,a.y,10); e.poison=360; e.poisonNext=r.sim.tick+30; e.poisonBy=a.id; e.poisonDmg=5; r.sim.enemies.set(e.id,e);
  for(let i=0;i<3;i++)r.step(); for(const snap of got)assert.ok(Number(snap.es!.find(row=>row[0]===e.id)![11]) & 8192);
});

const artBuild = (id: string, weapon: WeaponId) => {
  const i = skillAt(id), w = weaponAt(weapon), start = { ...newBuild(), k: 0, lv: 40, w: [w, ...[0,16,4].filter(n=>n!==w).slice(0,2)] as [number, number, number] };
  start.g[HANDS] = make(baseOfWeapon(w),0,40,()=>0.5);
  const route = pathTo(openOf(start), [], SKILL_NODES[i]), b = grow(start, route)!;
  assert.ok(b, id); assert.equal(b.t[i], 1); assert.ok(b.s.includes(i)); assert.deepEqual(route.map(n => TREE[n].spec), route.map(() => SKILLS[i].art));
  assert.ok(b.e.slice(1).every(n => n === 0), 'no elemental echoes required');
  return { i, b: setSlot(b, 0, i)! };
};
test('each Assassin path unlocks exactly three active skills, saves them, and keeps the original point budget', () => {
  for (const sk of SKILLS.filter(s => s.art === 'ninja' || s.art === 'hitman')) {
    const { i, b } = artBuild(sk.id, sk.art === 'ninja' ? 'knives' : 'pistol');
    assert.equal(TREE[SKILL_NODES[i]].spec, sk.art);
    assert.deepEqual(readBuild(JSON.parse(JSON.stringify(b))), b);
    const legacy = readBuild({ ...b, t: b.t.slice(0, 45), s: [-1, -1, -1] });
    assert.deepEqual(legacy.n, b.n); assert.equal(legacy.t[i], 1, 'existing purchased node learns the new art');
    const less = prune(b, SKILL_NODES[i])!; assert.ok(less); assert.equal(less.t[i], 0); assert.ok(!less.s.includes(i));
  }
  for (const spec of ['ninja', 'hitman']) assert.equal(SKILLS.filter(s => s.art === spec).length, 3);
});
test('all six Assassin skills cause damage, require their weapon, spend mana, and respect cooldowns', () => {
  for (const sk of SKILLS.filter(s => s.art === 'ninja' || s.art === 'hitman')) {
    const { i, b } = artBuild(sk.id, sk.art === 'ninja' ? 'knives' : 'pistol'), q = stage([], sk.id === 'shadowstrike' ? [1.1, 2.4] : [2, 3, 4], false);
    become(q.p, b); q.p.mp = q.p.maxMp; const start = q.p.mp, hp = q.es.reduce((n,e) => n+e.hp,0);
    assert.equal(canCast(q.p, i), true);
    q.go(1, BTN.s1); q.go(9); assert.ok(q.p.cds[i] > 0, sk.name); assert.ok(q.p.mp < start, sk.name); assert.equal(canCast(q.p, i), false);
    q.go(48); assert.ok(q.es.reduce((n,e)=>n+e.hp,0)<hp, sk.name);
    assert.equal(q.s.events.filter(e=>e.k==='cast' && e.n===i).length, 1);
    if (sk.id === 'shadowstrike') { assert.ok(q.p.x >= 62.9); assert.equal(q.s.events.filter(e=>e.k==='hit').length,2,'each target once'); }
    if (sk.id === 'venomshuriken') assert.ok(q.es.some(e => e.poison > 0));
    if (sk.id === 'piercinground') assert.ok(q.es.every(e => e.hp<e.maxHp));
    q.go(1, BTN.s1); q.go(25); assert.equal(q.s.events.filter(e=>e.k==='cast'&&e.n===i).length,1);
    const wrong = stage([]); become(wrong.p,{...b, w: [weaponAt(sk.art === 'ninja' ? 'pistol' : 'sword'),1,2]}); wrong.p.mp = wrong.p.maxMp; assert.equal(canCast(wrong.p,i),false); wrong.go(1,BTN.s1); wrong.go(25); assert.equal(wrong.s.events.filter(e=>e.k==='cast').length,0);
    const broke = stage([]); become(broke.p,b); broke.p.mp = 0; assert.equal(canCast(broke.p,i),false);
  }
});
test('Shadow Strike stops at blocked terrain and Execution Shot rewards wounded targets', () => {
  const { b } = artBuild('shadowstrike','sword'), q = stage([], [3], false); become(q.p,b); q.p.mp=q.p.maxMp; const open=q.s.world.open.bind(q.s.world); q.s.world.open = (x,y,...args) => x<61 && open(x,y,...args);
  q.go(1,BTN.s1); q.go(25); assert.ok(q.p.x<61); assert.equal(q.es[0].hp,q.es[0].maxHp);
  const shot = artBuild('executionshot','rifle');
  const hit = (hurt: boolean) => { const q=stage([], [3]); become(q.p,shot.b); q.p.mp=q.p.maxMp; if(hurt)q.es[0].hp *= .4; const hp=q.es[0].hp; q.go(1,BTN.s1);q.go(40);return hp-q.es[0].hp; };
  assert.ok(hit(true) > hit(false)*1.8);
});
test('the authoritative room sends a class cast and projectile to both players, not just the attacker', () => {
  const {i,b}=artBuild('quickdrawburst','pistol'), r=new Room(7,()=> 't'), got=[[],[]] as import('../src/net/protocol.ts').Snap[][];
  [0,1].forEach(k=>r.join('P'+k,m=>got[k].push(JSON.parse(JSON.stringify(m)))));
  const [a,c]=[...r.sim.players.values()]; c.x=a.x; c.y=a.y; become(a,b); a.mp=a.maxMp;
  for(let t=0;t<35;t++){ r.input(0,[[t,0,0,t===0?BTN.s1:0]]); r.input(1,[[t,0,0,0]]); r.step(); }
  for(const snaps of got){ assert.ok(snaps.some(m=>m.ev.some(e=>e.k==='cast'&&e.n===i&&e.by===a.id))); assert.ok(snaps.some(m=>m.bs.some(b=>b[1]===BOLTS.indexOf('bullet')))); }
  assert.ok(a.cds[i]>0);
});

// All manual arts are earned through the same real class tree. Each existing signature
// still requires 30 points, and saved legacy builds gain exactly their purchased arts.
const fullArtBuild = (id: string) => {
  const i=skillAt(id), sk=SKILLS[i], n=TREE[SKILL_NODES[i]], w=weaponAt(sk.art==='hitman'||sk.art==='deadeye'?'pistol':'sword');
  let b={...newBuild(), k:0, lv:40, w:[w,...[0,16,4].filter(x=>x!==w).slice(0,2)] as [number,number,number]};
  b.g[HANDS]=make(baseOfWeapon(w),0,40,()=>.5);
  if (n.kind==='feat') {
    while (pointsInPath(b.n,n)<FEAT_NEEDS) {
      const more=TREE.find(x=>x.at===n.at && x.spec===n.spec && x.kind!=='feat' && canTake(openOf(b),b.n,x.id));
      assert.ok(more,sk.name); b=grow(b,[more.id])!;
    }
  }
  const route=pathTo(openOf(b),b.n,n.id);
  b=grow(b,route)!; assert.ok(b,sk.name); assert.equal(b.t[i],1);
  assert.ok(b.n.every(j=>TREE[j].at===n.at && TREE[j].spec===n.spec),sk.name+' independent path');
  return {i,b:{...setSlot(b,0,i)!,s:[i,-1,-1] as [number,number,number]}};
};
test('three active skills in each class or specialization, preserving prior node and skill indices', () => {
  assert.equal(SKILLS.filter(s=>s.art).length,48);
  assert.equal(TREE.length,689);
  for(const [key,name] of Object.entries(CLASS_ART_NAMES)){
    const arts=SKILLS.filter(s=>s.art===key); assert.equal(arts.length,3,name);
    for(const sk of arts){
      const {i,b}=fullArtBuild(sk.id);
      assert.equal(TREE[SKILL_NODES[i]].skill,i);
      assert.equal(readBuild(JSON.parse(JSON.stringify(b))).t[i],1);
      const old=readBuild({...b,t:b.t.slice(0,51),s:[-1,-1,-1]});
      assert.equal(old.t[i],1,sk.name);
      assert.equal(prune(b,SKILL_NODES[i])!.t[i],0,sk.name);
    }
  }
});
test('every new skill is manually cast and produces its advertised combat, summon, protection or recovery effect', () => {
  for(const sk of SKILLS.filter(s=>s.art && !['ninja','hitman'].includes(s.art))){
    const {i,b}=fullArtBuild(sk.id), q=stage([],sk.id==='raisedead'?[1,2.2,3]:[1.3,2.1,3],true);
    become(q.p,b); q.p.hp=Math.round(q.p.maxHp*.4); q.p.mp=q.p.maxMp;
    if(sk.art==='hunter') {q.pet(); q.p.vigor=20;}
    if(sk.id==='raisedead'){fells(q);q.go(1);assert.equal(of(q,'shade').length,0,'slotted resurrection waits for cast');}
    const hp=q.es.reduce((n,e)=>n+e.hp,0), self=q.p.hp, vigor=q.p.vigor, mp=q.p.mp;
    const ally=friend(q); ally.hp=Math.round(ally.maxHp*.4);
    assert.equal(canCast(q.p,i),true,sk.name);q.go(1,BTN.s1);q.go(10);
    assert.ok(q.p.cds[i]>0,sk.name+' cooldown');assert.ok(q.p.mp<mp,sk.name+' mana');
    assert.equal(canCast(q.p,i),false,sk.name);q.go(100);
    assert.equal(q.s.events.filter(e=>e.k==='cast'&&e.n===i).length,1,sk.name);
    if(sk.id==='raisedead'||sk.id==='raisewarrior'||sk.id==='armydead'){
      assert.equal(of(q,'shade').length,sk.id==='armydead'?3:1,sk.name);
      assert.ok(q.es.reduce((n,e)=>n+e.hp,0)<hp || of(q,'shade').length>0,sk.name);
      if(sk.id!=='raisedead')assert.ok(of(q,'shade').every(x=>x.how.el===UNDEAD_WARRIOR));
    }else if(sk.id==='beastform'||sk.id==='hunterform') assert.equal(q.p.shape,sk.id==='beastform'?BEAST:HUNTER,sk.name);
    else if(sk.id==='holyward')assert.ok(ally.ward>0&&q.p.ward>0,sk.name);
    else if(['wildrenewal','mercywave','healingchorus','centerbreath','restorativeelixir'].includes(sk.id)) assert.ok(q.p.hp>self,sk.name);
    else if(sk.id==='rallybeast')assert.ok(q.p.vigor>vigor&&q.p.hp>self,sk.name);
    else if(sk.id==='ragecrash')assert.ok(q.p.rageT>0,sk.name);
    else if(sk.id==='battleanthem')assert.ok(q.s.events.some(e=>e.k==='feat'&&e.n===11),sk.name);
    else if(sk.id==='deploytrap')assert.ok(of(q,'trap').length>0||q.es.reduce((n,e)=>n+e.hp,0)<hp,sk.name);
    else if(sk.id==='deployturret')assert.ok(of(q,'turret').length===1&&q.es.reduce((n,e)=>n+e.hp,0)<hp,sk.name);
    else assert.ok(q.es.reduce((n,e)=>n+e.hp,0)<hp,sk.name);
    if(sk.art==='underworld')assert.equal(of(q,'shade').length,0,sk.name);
  }
});
test('every class cast is serialized by the authoritative room to two independent clients', () => {
  for (const sk of SKILLS.filter(s=>s.art)){
    const {i,b}=fullArtBuild(sk.id),r=new Room(7,()=> 't'),got=[[],[]] as import('../src/net/protocol.ts').Snap[][];
    [0,1].forEach(k=>r.join('P'+k,m=>got[k].push(JSON.parse(JSON.stringify(m)))));
    const [a,c]=[...r.sim.players.values()];c.x=a.x;c.y=a.y;become(a,b);a.mp=a.maxMp;
    for(let t=0;t<35;t++){r.input(0,[[t,0,0,t===0?BTN.s1:0]]);r.input(1,[[t,0,0,0]]);r.step();}
    for(const snaps of got)assert.ok(snaps.some(m=>m.ev.some(e=>e.k==='cast'&&e.n===i&&e.by===a.id)),sk.name);
    assert.ok(a.cds[i]>0,sk.name);
  }
});

test('Artificer dual-specialization expansion has two equal independent lanes, and legacy artillery investments survive', () => {
  const old = [462,463,464,465,466,467,468,469,470,471,472,473,474,475,476,477,478,479,480,481,482,483,484];
  assert.ok(old.every(id=>TREE[id].spec==='artillerist'));
  for (const spec of ['artillerist','alchemist'] as const) {
    const lane=TREE.filter(n=>n.spec===spec), end=lane.find(n=>n.kind==='feat')!;
    assert.equal(lane.length,24);assert.equal(lane.reduce((sum,n)=>sum+n.max,0),46);
    assert.equal(lane.filter(n=>n.max===3).length,11);
    assert.equal(lane.filter(n=>n.skill!==undefined).length,3);
    assert.equal(lane.filter(n=>n.links.includes(MOVE_NODES[0])).length,1);
    assert.ok(lane.every(n=>n.links.every(k=>TREE[k].spec===spec||k===MOVE_NODES[0])));
    let b={...newBuild(),k:0,lv:50}; const opposite=TREE.filter(n=>n.spec===(spec==='alchemist'?'artillerist':'alchemist')).filter(n=>n.kind!=='feat').flatMap(n=>Array(n.max).fill(n.id));
    assert.equal(lacking(openOf(b),opposite,end.id),FEAT_NEEDS);
    for(const n of lane.filter(n=>n.kind!=='feat')) { if(!b.n.includes(n.id)) b=grow(b,pathTo(openOf(b),b.n,n.id))!; while(b.n.filter(i=>i===n.id).length<n.max)b=grow(b,[n.id])!; }
    b=grow(b,[end.id])!; assert.ok(b);assert.equal(b.n.length,46);assert.ok(b.n.every(i=>TREE[i].spec===spec));
    assert.deepEqual(readBuild(JSON.parse(JSON.stringify(b))).n,b.n);
  }
  const i=skillAt('deployturret'), {b}=fullArtBuild('deployturret'), loaded=readBuild({...b,t:b.t.slice(0,87)});
  assert.ok(loaded.n.every(id=>old.includes(id)));assert.deepEqual(loaded.n,b.n);assert.equal(loaded.s[0],i);assert.equal(loaded.t[i],1);
});
test('alchemist flask and transmutation apply real status effects without summoning machines', () => {
  for(const id of ['corrosiveflask','grandtransmutation']) {
    const {b}=fullArtBuild(id),q=stage([], [2,2.5],true);become(q.p,b);q.p.mp=q.p.maxMp;
    q.go(1,BTN.s1);q.go(85);
    assert.ok(q.es.every(e=>e.poison>0),id+' poisons both foes');
    if(id==='grandtransmutation') {assert.ok(q.es.every(e=>e.slow>0&&e.burn>0));assert.ok(q.s.events.some(e=>e.k==='blast'&&e.n===BLASTS.indexOf('ice')));assert.ok(q.s.events.some(e=>e.k==='blast'&&e.n===BLASTS.indexOf('fire')));}
    assert.equal(of(q,'turret').length+of(q,'helper').length+of(q,'trap').length,0);
  }
  const {b}=fullArtBuild('restorativeelixir'),q=stage([], [2]);become(q.p,b);q.p.hp=q.p.maxHp/2;q.p.mp=q.p.maxMp;q.p.sta=30;
  const a=friend(q),far=friend(q,90);far.id=2;q.s.players.set(1,a);q.s.players.set(2,far);a.hp=a.maxHp/2;a.sta=30;far.hp=far.maxHp/2;
  const old=a.hp,remote=far.hp;q.go(1,BTN.s1);q.go(12);assert.ok(a.hp>old&&a.sta>=45);assert.equal(far.hp,remote);
});
test('Artillerist quick-slot trap and turret suppress duplicate automatic triggers; upgraded turrets can coexist', () => {
  const trap=fullArtBuild('deploytrap'), q=stage([], [3]);become(q.p,trap.b);q.p.mp=q.p.maxMp;
  q.go(1,BTN.dodge);q.go(35);assert.equal(of(q,'trap').length,0);
  q.go(1,BTN.s1);q.go(12);assert.equal(of(q,'trap').length,1);
  const turret=fullArtBuild('deployturret'), t=stage([], [3]);let b=turret.b;const pair=ruled('pair');
  b=grow(b,pathTo(openOf(b),b.n,pair))!;become(t.p,b);t.p.mp=t.p.maxMp;
  big(t);assert.equal(of(t,'turret').length,0,'assigned turret waits for manual cast');
  t.go(1,BTN.s1);t.go(22);assert.equal(of(t,'turret').length,1);
  assert.ok(t.p.cds[turret.i]>0&&t.p.cds[turret.i]<=360);
  t.go(t.p.cds[turret.i]+1);t.p.mp=t.p.maxMp;t.go(1,BTN.s1);t.go(12);
  assert.equal(of(t,'turret').length,2);
});

test('Berserker dual-specialization expansion preserves every old Blood Reaver node and quick slot', () => {
  const old = Array.from({length:23}, (_,i)=>223+i);
  assert.ok(old.every(id=>TREE[id].spec==='bloodreaver'));
  for (const spec of ['bloodreaver','juggernaut'] as const) {
    const lane=TREE.filter(n=>n.spec===spec), end=lane.find(n=>n.kind==='feat')!;
    assert.equal(lane.length,24);assert.equal(lane.reduce((sum,n)=>sum+n.max,0),46);
    assert.equal(lane.filter(n=>n.max===3).length,11);
    assert.equal(lane.filter(n=>n.skill!==undefined).length,3);
    assert.equal(lane.filter(n=>n.links.includes(MOVE_NODES[0])).length,1);
    assert.ok(lane.every(n=>n.links.every(k=>TREE[k].spec===spec||k===MOVE_NODES[0])));
    let b={...newBuild(),k:0,lv:50}; const opposite=TREE.filter(n=>n.spec===(spec==='bloodreaver'?'juggernaut':'bloodreaver')).filter(n=>n.kind!=='feat').flatMap(n=>Array(n.max).fill(n.id));
    assert.equal(lacking(openOf(b),opposite,end.id),FEAT_NEEDS);
    for(const n of lane.filter(n=>n.kind!=='feat')) { if(!b.n.includes(n.id)) b=grow(b,pathTo(openOf(b),b.n,n.id))!; while(b.n.filter(i=>i===n.id).length<n.max)b=grow(b,[n.id])!; }
    b=grow(b,[end.id])!; assert.ok(b);assert.equal(b.n.length,46);assert.ok(b.n.every(i=>TREE[i].spec===spec));
    assert.deepEqual(readBuild(JSON.parse(JSON.stringify(b))).n,b.n);
  }
  const {i,b}=fullArtBuild('ragecrash'), loaded=readBuild({...b,t:b.t.slice(0,90)});
  assert.equal(SKILLS[i].name,'Crimson Frenzy');assert.ok(loaded.n.every(id=>old.includes(id)));assert.deepEqual(loaded.n,b.n);assert.equal(loaded.s[0],i);assert.equal(loaded.t[i],1);
});
test('Crimson Frenzy increases melee damage, heals and accelerates recovery only while active', () => {
  const {b}=fullArtBuild('ragecrash'), q=stage([],[1.3]);become(q.p,b);q.p.hp=q.p.maxHp*.7;q.p.mp=q.p.maxMp;
  const recovery=moveOf(q.p).end, before=q.hit();
  q.go(1,BTN.s1);q.go(22);assert.ok(q.p.rageT>0);
  q.p.hp=q.p.maxHp*.7;const hp=q.p.hp, during=q.hit();
  assert.ok(during>=before*1.2, String([before,during]));assert.ok(q.p.hp>hp);assert.ok(moveOf(q.p).end<recovery);
  const ranged=weaponAt('pistol'), withRage=q.hit(q.es[0],{weapon:ranged}), boosted=q.p.rageT;
  q.p.rageT=0;assert.equal(q.hit(q.es[0],{weapon:ranged}),withRage);
  q.p.rageT=boosted;q.go(q.p.rageT+1);assert.equal(q.p.rageT,0);assert.equal(moveOf(q.p).end,recovery);
  q.p.hp=q.p.maxHp*.7;assert.equal(q.hit(),before);assert.equal(q.p.hp,q.p.maxHp*.7);
});
test('Unstoppable Charge moves along the shared collision path and hits each enemy once; Titan’s Fury has three pulses', () => {
  const {b}=fullArtBuild('unstoppablecharge'), q=stage([],[1,3,5],false);become(q.p,b);q.p.mp=q.p.maxMp;
  const was=q.p.x, open=q.s.world.open.bind(q.s.world);q.s.world.open=(x,y,r,from,pass,swim)=>x<was+2&&open(x,y,r,from,pass,swim);
  q.go(1,BTN.s1);q.go(22);
  assert.ok(q.p.x>was+1&&q.p.x<was+2);
  assert.ok(q.es[0].hp<q.es[0].maxHp);assert.equal(q.es[2].hp,q.es[2].maxHp);
  const hits=q.s.events.filter(e=>e.k==='hit');
  assert.ok(hits.length>=1&&hits.length<=2);assert.equal(q.s.events.filter(e=>e.k==='cast').length,1);
  const fury=fullArtBuild('titansfury'), t=stage([],[1.5]);become(t.p,fury.b);t.p.mp=t.p.maxMp;t.go(1,BTN.s1);t.go(80);
  assert.equal(t.s.events.filter(e=>e.k==='hit').length,3);
});
test('Unbreakable reduces incoming damage and prevents stagger, expires and has a cooldown; it is not immortality', () => {
  const normal=stage([]), q=stage([ruled('unbreakable')]);normal.p.hp=normal.p.maxHp*.5;q.p.hp=q.p.maxHp*.5;
  const a=normal.hurt(60), b=q.hurt(60);assert.ok(b<a*.65,String([a,b]));assert.equal(q.said('unbreakable'),1);assert.notEqual(q.p.act,'hurt');
  q.go(370);q.p.hp=q.p.maxHp*.5;assert.ok(q.hurt(60)>=b*1.5);assert.equal(q.said('unbreakable'),1);assert.equal(q.p.act,'hurt');
  q.go(1450);q.p.hp=q.p.maxHp*.5;q.p.act='idle';q.hurt(60);assert.equal(q.said('unbreakable'),2);
  q.p.hp=1;q.hurt(4000);assert.equal(q.p.act,'down');
});
