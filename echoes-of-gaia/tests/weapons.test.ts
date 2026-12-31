// Weapon freedom: weight, learning, the three hands, and where strength comes from.
import test from 'node:test'; import assert from 'node:assert/strict';
import { WEAPONS, WEIGHTS, weightOf } from '../src/sim/weapons.ts'; import { MAX_RANK, addMastery, born, masteryNext, newBuild, partsOf, placeFor, practice, statsOf, wear, type Build } from '../src/sim/progress.ts';
import { BTN, DODGE, become } from '../src/sim/player.ts'; import { HANDS, baseOfWeapon, make } from '../src/sim/items.ts'; import { Sim } from '../src/sim/sim.ts'; import { newEnemy } from '../src/sim/creatures.ts'; import { newPlayer } from '../src/sim/player.ts'; import { focused, geared, person } from '../src/sim/ready.ts'; import { mentor, paceOf } from '../src/ui/logic.ts'; import { flat, hero, inp, run } from './helpers.ts'; import { Room } from '../src/net/room.ts'; import type { Snap } from '../src/net/protocol.ts';
const at = (id: string) => WEAPONS.findIndex(w => w.id === id), holding = (id: string, more: Partial<Build> = {}): Build => ({ ...born(newBuild(), 0)!, w: [at(id), ...[0, 16, 4].filter(q => q !== at(id))].slice(0, 3) as Build['w'], ...more }), ranks = (o: Record<string, number>) => WEAPONS.map(w => o[w.id] ?? 1);
const thing = (id: string) => ({ ...make(baseOfWeapon(at(id)), 2, 1, () => .5), i: 9 });

test('weight: each kind fights in more than one way, and slow weapons are not light', () => {
  for (const w of [0, 1, 2]) assert.ok(new Set(WEAPONS.filter((_, i) => weightOf(i) === w).map(q => q.way)).size > 1 && WEAPONS.filter((_, i) => weightOf(i) === w).length >= 5, WEIGHTS[w].name);
  for (const [i, w] of WEAPONS.entries()) if (w.steps[0].end >= 33) assert.equal(weightOf(i), 2, w.name);
});
test('a roll costs less with a light weapon and more with a heavy one, and the weapon in hand decides', () => {
  const spent = (id: string) => { const p = hero(); become(p, holding(id)); run(flat(), p, 1, 0, 0, BTN.dodge); return 100 - p.sta; };
  assert.ok(Math.abs(spent('sword') - DODGE.cost) < 1e-6); assert.ok(spent('knives') < spent('sword') && spent('sword') < spent('hammer')); assert.ok(100 / spent('hammer') >= 3, 'three rolls in a row, whatever the weapon');
});
test('an attack never costs stamina and never waits for it; it only returns more slowly with a heavy weapon', () => {
  const back = (id: string) => { const p = hero(), w = flat(); become(p, holding(id)); p.sta = 0; run(w, p, 1, 0, 0, BTN.attack); assert.equal(p.act, 'swing', id + ' strikes with nothing left'); const s = p.sta; run(w, p, 6); assert.equal(p.act, 'swing'); return p.sta - s; };
  assert.ok(back('knives') === back('sword') && back('sword') > back('hammer') && back('hammer') > 0);
});
test('a weapon that lags behind is learned faster, more so within its family, and never slower', () => {
  assert.equal(practice(holding('sword'), 0), 1); const b = holding('sword', { m: ranks({ sword: 20 }) }); assert.equal(practice(b, at('sword')), 1); assert.equal(practice(b, at('bow')), 3); assert.equal(practice(b, at('knives')), 4, 'also a blade'); assert.ok(practice({ ...b, m: ranks({ sword: 20, bow: 18 }) }, at('bow')) < 1.5);
  assert.equal(mentor(b, at('bow')), at('sword')); assert.equal(mentor(b, at('sword')), -1); assert.equal(mentor(holding('sword', { m: ranks({ sword: 20, knives: 20, bow: 3 }) }), at('greatsword')) >= 0, true);
  // It catches up, and stops there: the best weapon still sets the pace.
  let c = b, hits = 0; while (c.m[at('bow')] < 15) { c = addMastery(c, at('bow'), Math.floor(practice(c, at('bow')))); hits++; } let plain = 0; for (let r = 1; r < 15; r++) plain += masteryNext(r); assert.ok(hits < plain / 2 && hits > plain / 4, `${hits} hits instead of ${plain}`);
});
test('the server counts the faster learning, for real hits', () => {
  const learned = (m: number[]) => { const s = new Sim(flat()); (s as unknown as { population: () => void }).population = () => {}; const p = Object.assign(newPlayer(0, 'A'), { x: 60, y: 120, fx: 1, fy: 0 }); become(p, holding('bow', { m })); s.players.set(0, p); let hits = 0; for (let t = 0; t < 900; t++) { if (!s.enemies.size) s.enemies.set('e', { ...newEnemy('e', 'meadow', 64, 120, 30) }); p.hp = p.maxHp; p.x = 60; p.y = 120; p.fx = 1; p.fy = 0; const e = s.enemies.get('e'); if (e) { e.x = 64; e.y = 120; e.hp = 9999; } s.stepInput(0, inp(t, 0, 0, t % 3 ? BTN.attack : 0)); s.step(); hits += s.events.splice(0).filter(v => v.k === 'hit').length; } let n = p.b.mx[at('bow')]; for (let r = 1; r < p.b.m[at('bow')]; r++) n += masteryNext(r); return n / hits; };
  const slow = learned(ranks({})), fast = learned(ranks({ sword: 25 })); assert.ok(slow > 1.15 && slow < 1.35, 'one and a quarter for each hit of a Waykeeper: ' + slow); assert.ok(fast / slow > 2.8 && fast / slow < 3.2, 'three times that: ' + fast / slow);
});
test('a found weapon never pushes out the main weapon when another hand will do', () => {
  const spears = holding('sword', { w: [at('sword'), at('spear'), at('hammer')], m: ranks({ sword: 20, spear: 4, hammer: 9 }) }); assert.equal(placeFor(spears, thing('bow')), HANDS + 1, 'the least mastered'); assert.equal(placeFor(spears, thing('axe')), HANDS + 1, 'also among three that strike');
  assert.equal(placeFor(spears, thing('hammer')), HANDS + 2, 'its own kind first'); assert.equal(placeFor(spears, thing('bow'), 0), HANDS, 'unless a hand is named'); const kept = wear(spears, { ...thing('spear'), i: 7 }).b; assert.equal(placeFor(kept, thing('bow')), HANDS + 2, 'a plain weapon before a found one');
  const mixed = holding('sword'); assert.equal(placeFor(mixed, thing('crossbow')), HANDS + mixed.w.indexOf(4), 'shooting for shooting');
});
test('the parts of a weapon\'s strength add up to what a fight uses, and each of them counts', () => {
  for (const [i, w] of WEAPONS.entries()) { const b = geared(focused(person(0, i, 40), i), i, true), p = partsOf(b, i); assert.ok(Math.abs(1 + p.at + p.mastery + p.tree + p.gear - statsOf(b).dmg[i]) < 1e-9, w.name); for (const [k, v] of Object.entries(p)) assert.ok(v > .05, `${w.name} ${k} ${v}`); assert.ok(paceOf(b, i) > .9 && paceOf(b, i) < 12, w.name + paceOf(b, i)); }
});
test('friends see a master: a mark in what is sent to them, only for the weapon in hand and only at the highest rank', () => {
  let n = 0; const r = new Room(7, () => 't' + n++), seen: Snap[] = []; (r.sim as unknown as { population: () => void }).population = () => {}; const a = r.join('A', () => {}) as { id: number }, b = r.join('B', (s: Snap) => { seen.push(s); }) as { id: number }, A = r.sim.players.get(a.id)!; assert.ok(b.id !== a.id);
  const mark = (rank: number, arm: 0 | 1) => { become(A, holding('sword', { m: ranks({ sword: rank }) })); A.arm = arm; for (let i = 0; i < 9; i++) r.step(); return seen.at(-1)!.ps.find(p => p[0] === a.id)![16] & 4; };
  assert.equal(mark(MAX_RANK, 0), 4); assert.equal(mark(MAX_RANK, 1), 0, 'another weapon in hand'); assert.equal(mark(MAX_RANK - 1, 0), 0, 'not yet');
});
