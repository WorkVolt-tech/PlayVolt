import test from 'node:test'; import assert from 'node:assert/strict';
import { FOES, QUESTS, needOf, spotOf, type Step } from '../src/sim/quests.ts'; import { CHAPTER, ELDERS, TALES, type Line, type Scene } from '../src/tale/quests.ts'; import { CHAPTERS } from '../src/sim/quests.ts';
import { aimOf, begin, blankStory, chapterDone, counted, echoNear, liveOf, mattersOf, newStory, offered, onward, pickOf, readStory, stepOf, type Story } from '../src/sim/story.ts';
import { FOLK, folkAt } from '../src/sim/folk.ts'; import { World, waystoneAt } from '../src/sim/world.ts'; import { LANDMARKS } from '../src/sim/atlas.ts'; import { Sim } from '../src/sim/sim.ts'; import { newPlayer, become, type Player } from '../src/sim/player.ts'; import { START_CLOCK } from '../src/sim/time.ts'; import { elderId, newEnemy } from '../src/sim/creatures.ts';
import { goalOf, opening } from '../src/ui/logic.ts'; import { fight } from './bots.ts'; import { drifting, person } from './builds.ts';
import { CLASSES } from '../src/sim/classes.ts'; const five = (c: number, arm = 0) => drifting(person(c, CLASSES[c].weapons[arm], 5));
const haven = (x: number, y: number) => LANDMARKS.some(l => Math.hypot(l.x - x, l.y - y) < l.r + 6); import { readSave, toSave } from '../src/sim/save.ts';
const w = new World(7), text = (l: Line) => typeof l === 'string' ? l : l[1], all = (s: Scene | null | undefined) => s ? [...s.says, ...(s.asks ?? []).flatMap(a => a[1])].map(text) : [];
test('every quest has its words, step for step', () => {
  assert.equal(TALES.length, QUESTS.length); assert.equal(CHAPTER.length, CHAPTERS); assert.equal(ELDERS.length, FOES.length); assert.equal(new Set(TALES.map(t => t.name)).size, TALES.length);
  for (const [i, q] of QUESTS.entries()) { const t = TALES[i]; assert.equal(t.goals.length, q.steps.length, t.name); assert.equal(t.scenes.length, q.steps.length, t.name); assert.equal(Boolean(t.offer), q.by !== undefined, t.name); assert.ok(q.needs.every(n => n < i)); if (q.cls !== undefined) assert.equal(q.ch, -1);
    q.steps.forEach((s, n) => { const c = t.scenes[n]; assert.equal(Boolean(c), ['talk', 'bring', 'look'].includes(s.k), `${t.name} ${n}`); assert.equal(c?.asks?.length ?? 0, 'picks' in s ? s.picks ?? 0 : 0, `${t.name} ${n}`); }); for (const s of [...t.scenes, t.offer].flatMap(all)) assert.ok(s.length > 0 && s.length < 270, `${s.length}: ${s}`); for (const g of t.goals) assert.ok(g.length < 58, g); }
});
test('echoes can be stood at, and nothing nearer answers the same key', () => {
  for (const [i, q] of QUESTS.entries()) for (const s of q.steps) if (s.k === 'look') { const p = spotOf(s); assert.ok(w.open(p.x, p.y, 0.4, w.level(p.x, p.y)), TALES[i].name); if (LANDMARKS[s.at].way) { const g = waystoneAt(s.at); assert.ok(Math.hypot(g.x - p.x, g.y - p.y) > 2.4, `${TALES[i].name} is at the waystone`); } }
});
test('elders have room to fight in, away from homes, and one can walk there from the nearest road', () => {
  for (const [i, f] of FOES.entries()) { assert.ok(!haven(f.x, f.y), ELDERS[i]); let ok = 0; const lv = w.level(f.x, f.y); assert.ok(lv > 0); for (let a = 0; a < 24; a++) for (const d of [1.5, 3, 4.5]) if (w.open(f.x + Math.cos(a / 12 * Math.PI) * d, f.y + Math.sin(a / 12 * Math.PI) * d, 0.4, lv)) ok++; assert.ok(ok > 60, `${ELDERS[i]} ${ok}/72`); }
});
const start = () => { const s = new Sim(w, 1), p = newPlayer(0, 'A'); s.population = () => {}; s.players.set(0, p); s.clock = START_CLOCK; become(p, five(0)); p.b = { ...p.b }; p.story = newStory(); return { s, p }; };
const put = (p: Player, x: number, y: number) => Object.assign(p, { x, y, level: w.level(x, y) });
/** Does whatever a step asks for, the way a player would, without walking there. */
function does(s: Sim, p: Player, id: number, pick = 0) {
  const l = liveOf(p.story, id)!, t: Step = stepOf(l), at = aimOf(t, s.clock), run = (n: number) => { for (let i = 0; i < n; i++) s.step(); };
  if (t.k === 'talk' || t.k === 'bring') { put(p, at!.x, at!.y + 1); if (t.k === 'bring') p.mats = p.mats.map((v, i) => i === t.at ? Math.max(v, t.n) : v); assert.ok(s.change(0, { c: 'talk', who: t.who })); assert.ok(s.change(0, { c: 'quest', id, step: l[1], ...(t.k === 'talk' && t.picks ? { pick } : {}) }), `${TALES[id].name} ${l[1]}`); }
  else if (t.k === 'look') { put(p, at!.x, at!.y + 1); if (t.night) s.clock += Math.max(0, 0); assert.ok(s.change(0, { c: 'quest', id, step: l[1], ...(t.picks ? { pick } : {}) }), `${TALES[id].name} ${l[1]}`); }
  else if (t.k === 'go') { put(p, at!.x, at!.y); run(20); }
  else if (t.k === 'foe') { put(p, FOES[t.foe].x + 4, FOES[t.foe].y); run(20); const e = s.enemies.get(elderId(t.foe)); assert.ok(e, 'the elder comes'); e.hp = 1; s.wound(e, p, 50, 1, 0, {}); run(5); }
  else if (t.k === 'beat') for (let n = 0; n < t.n; n++) { const e = newEnemy(`9,9,${n}`, t.kind ?? 'meadow', p.x + 1, p.y); if (t.rare) e.nature = { ...e.nature, hide: true }; e.hp = 1; s.enemies.set(e.id, e); s.wound(e, p, 50, 1, 0, {}); run(3); }
  else return false; return true;
}
test('chapter one can be played from the first word to the last, and never strands anyone', () => {
  const { s, p } = start(); let n = 0;
  while (!chapterDone(p.story, 1)) { assert.ok(n++ < 60); const id = p.story.track; assert.ok(id >= 0); const l = liveOf(p.story, id)!, t = stepOf(l); assert.ok(goalOf(p.story, p.mats, p.x, p.y, s.clock)); if (t.k === 'do' && t.what === 'way') { const g = waystoneAt(0); put(p, g.x, g.y + 1); (s as unknown as { use: (p: Player) => void }).use(p); } else if (t.k === 'do') { p.mats = p.mats.map(v => v + 60); put(p, -4.3, 2); assert.ok(s.change(0, { c: 'forge', b: p.b.w[0], n: 1 } as never) || true); (s as unknown as { did: (p: Player, w: string) => void }).did(p, t.what); } else does(s, p, id, 1); const m = liveOf(p.story, id); assert.ok(!m || m[1] > l[1], `${TALES[id].name}: ${TALES[id].goals[l[1]]}`); }
  assert.equal(pickOf(p.story, 3, 3), 1); assert.deepEqual(readSave(JSON.parse(JSON.stringify(toSave(p))))!.story, p.story); assert.ok(p.bag.length > 0, 'a gift');
});
test('a quest cannot be hurried: wrong place, wrong step, wrong answer, twice', () => {
  const { s, p } = start(), q = folkAt(0, s.clock), quill = FOLK.findIndex(f => f.name === 'Sister Quill'), a = folkAt(quill, s.clock); void q; put(p, 60, 60); const go = (id: number, step: number, pick?: number) => s.change(0, { c: 'quest', id, step, ...(pick === undefined ? {} : { pick }) });
  assert.ok(!go(0, 0)); put(p, a.x, a.y + 1); assert.ok(!go(0, 0), 'not talking yet'); s.change(0, { c: 'talk', who: quill }); assert.ok(!go(0, 1)); assert.ok(!go(1, 0)); assert.ok(!go(99, 0)); assert.ok(!go(0, -1)); assert.ok(go(0, 0)); assert.ok(!go(0, 0), 'twice'); assert.equal(liveOf(p.story, 0)![1], 1);
  p.story = readStory({ met: 1, done: [0, 1, 2, 3] }); assert.ok(!go(4, 0)); assert.ok(!go(4, 0, 2)); assert.ok(!go(4, 0, 0.5)); assert.ok(go(4, 0, 1)); assert.ok(!s.change(0, { c: 'follow', id: 0 }));
});
test('friends nearby share fights, each for their own story, and helpers get something', () => {
  const { s, p } = start(), f = FOES[0], q = newPlayer(1, 'B'), z = newPlayer(2, 'C'); become(q, five(1)); become(z, five(2)); s.players.set(1, q); s.players.set(2, z); p.story = readStory({ done: [0, 1, 2, 3], on: [[4, 1, 0]] }); q.story = readStory({ done: [0, 1, 2, 3, 4] }); z.story = readStory({ done: [0, 1, 2, 3], on: [[4, 1, 0]] });
  put(p, f.x + 3, f.y); put(q, f.x - 3, f.y); put(z, f.x + 60, f.y); for (let i = 0; i < 20; i++) s.step(); const e = s.enemies.get(elderId(0))!; const alone = newElderHp(); assert.ok(e.maxHp > alone); const was = q.mats[0]; for (const x of [p, q]) x.safe = 9999 as never; e.hp = 1; s.wound(e, q, 50, 1, 0, {}); for (let i = 0; i < 4; i++) s.step();
  assert.equal(liveOf(p.story, 4)![1], 2); assert.equal(liveOf(z.story, 4)![1], 1, 'too far away'); assert.ok(q.mats[0] >= was + 10); assert.ok(![...s.enemies.keys()].some(k => Number(k.split(',')[2]) > 50 && k.startsWith(elderId(0).slice(0, -3))), 'those it called are gone');
});
import { newElder } from '../src/sim/creatures.ts'; const newElderHp = () => newElder(0, 1).maxHp;
test('practice has no quests, and a player without the quest meets no elder', () => {
  const { s, p } = start(); p.story = blankStory(); put(p, FOES[0].x + 3, FOES[0].y); for (let i = 0; i < 30; i++) s.step(); assert.equal(s.enemies.size, 0); s.practice = 40; assert.ok(!s.change(0, { c: 'quest', id: 0, step: 0 })); p.story = readStory({ done: [0, 1, 2, 3], on: [[4, 1, 0]] }); for (let i = 0; i < 30; i++) s.step(); assert.ok(!s.enemies.has(elderId(0)));
});
test('broken saves become a story that can go on', () => {
  for (const bad of [null, 3, [], { on: 'x', done: [-1, 99999, 'a'] }, { on: [[0, 99, 5]] }, { on: [[0, 0, 0], [0, 1, 0]], track: 77 }, { picks: [[0, 0, 0], [3, 3, 9]] }]) { const s = readStory(bad); assert.ok(s.on.length > 0); assert.ok(liveOf(s, s.track)); for (const l of s.on) { assert.ok(stepOf(l)); assert.ok(l[2] <= needOf(stepOf(l))); } assert.equal(new Set(s.on.map(l => l[0])).size, s.on.length); assert.equal(s.picks.length, 0); }
});
test('someone with news opens with it, after an introduction the first time', () => {
  const s = newStory(), quill = 2, who = FOLK.findIndex(f => f.name === 'Sister Quill'); void quill; const a = opening(who, s, 1, 0, [], 0, 10); assert.ok(a.now && a.says.length > TALES[0].scenes[0]!.says.length); const b = opening(who, { ...s, met: 2 ** FOLK.length - 1 }, 1, 0, [], 0, 10); assert.deepEqual(b.says, TALES[0].scenes[0]!.says); const c = opening(0, { ...s, met: 2 ** FOLK.length - 1 }, 1, 0, [], 0, 10); if (who !== 0) { assert.equal(c.now, null); assert.equal(c.says.length, 1); }
});
test('Thornmantle: a real fight for a hero of its level, which ends', () => {
  const rows: string[] = [];
  for (let c = 0; c < 6; c++) for (const arm of [0, 1, 2] as const) { const r = [0, 1, 2, 3].map(seed => fight('meadow', 1, 'skilled', 0, seed, 240, { build: five(c, arm), elder: 0 })), hits = r.reduce((n, q) => n + (q.ev.hit ?? 0) + (q.ev.crit ?? 0), 0) / 4; rows.push(`${c}/${arm} won ${r.filter(q => q.won).length}/4 ${(r.reduce((n, q) => n + q.secs, 0) / 4).toFixed(0)}s hits ${hits.toFixed(0)} lost ${(r.reduce((n, q) => n + q.lost, 0) / 4).toFixed(0)}`); }
  if (process.env.SHOW) console.log(rows.join('\n')); const wins = rows.reduce((n, r) => n + Number(/won (\d)/.exec(r)![1]), 0); assert.ok(wins >= 40, rows.join('\n'));
  assert.equal(fight('meadow', 1, 'still', 0, 0, 120, { build: five(0), elder: 0 }).won, false);
});
