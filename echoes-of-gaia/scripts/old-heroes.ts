// Makes heroes with an OLDER build's own code, for tests/fixtures/old-heroes.json. Not part of the game.
//   node scripts/old-heroes.ts <folder with that build's source> > heroes.json
// The older build builds, reads and writes them itself, so they are saves it really could have written.
import { existsSync, readFileSync } from 'node:fs'; import { join, resolve } from 'node:path';
const root = resolve(process.argv[2]), at = (p: string) => join(root, p), load = async (p: string) => existsSync(at(p)) ? await import(at(p)) : null;
const { toSave, readSave, SAVE_VERSION: V } = await load('src/sim/save.ts'), P = await load('src/sim/progress.ts'), { newPlayer } = await load('src/sim/player.ts'), { SKILLS } = await load('src/sim/skills.ts'), { WEAPONS } = await load('src/sim/weapons.ts'), { LANDMARKS } = await load('src/sim/atlas.ts'), R = await load('src/sim/ready.ts') ?? await load('tests/builds.ts'), I = await load('src/sim/items.ts'), K = V >= 7 ? await load('src/sim/kin.ts') : null, M = await load('src/sim/mounts.ts'), Q = await load('src/sim/quests.ts');
const version = JSON.parse(readFileSync(at('package.json'), 'utf8')).version, out = [];
for (const [n, k] of (V === 10 ? [0, 1, 2, 3, 4, 5, 0, 3] : V < 3 ? [0, 0] : V < 6 ? [1, 4] : [2, 5]).entries()) {
  const lv = V === 10 ? [27, 31, 18, 44, 9, 23, 2, 50][n] : [12, 34][n], c = P.CLASSES ?? (await load('src/sim/classes.ts'))?.CLASSES ?? (await load('src/sim/styles.ts'))?.STYLES; let b = P.newBuild();
  if (V >= 3 && V < 5) b = { ...b, k }; else if (V >= 5) { const w = c[k].weapons[n % 3]; b = R.person(k, w, lv); if (R.focused) b = R.focused({ ...b, lv: Math.max(1, lv - 2) }, w); if (R.geared) b = R.geared(b, w, lv > 40); }
  const more: Record<string, unknown> = { lv, xp: lv < 50 ? 17 : 0, m: WEAPONS.map((_: unknown, i: number) => Math.min(30, 1 + (i * 7 + lv) % (lv + 1))), e: [3, lv > 10 ? 3 : 1, lv > 20 ? 3 : 0, lv > 30 ? 2 : 0] }; more.mx = (more.m as number[]).map((r, i) => r < 30 ? i % 5 : 0); if (b.x) more.x = [n % 2, n % 3, 0]; if (b.h !== undefined) more.h = n % 2; b = { ...b, ...more };
  for (let again = true, left = P.pointsLeft?.(b) ?? lv; again && left > 1;) { again = false; for (let i = 0; i < SKILLS.length && left > 1; i++) { const q = P.learn(b, i); if (q) { b = q; left--; again = true; } } }
  for (let i = 0, s = 0; i < SKILLS.length && s < 3; i++) { const q = b.t[i] ? P.setSlot(b, s, i) : null; if (q) { b = q; s++; } }
  const p = newPlayer(0, 'Old'), ways = LANDMARKS.reduce((m: number, l: { way?: boolean }, i: number) => l.way && i <= lv / 3 ? m | 1 << i : m, 1); p.b = b; Object.assign(p, { ways, found: ways | 6, home: lv > 10 ? 3 : 0, hp: 40 + n, arm: V >= 5 ? n % 3 : n % 2 });
  if (I) { let d = lv; const roll = () => (d = d * 48271 % 2147483647) / 2147483647, thing = (i: number, j: number) => ({ ...I.make((i * 5 + n) % I.BASES.length, i % 4, Math.max(1, lv - i), roll), i: 900 + j }); p.bag = [0, 1, 2, 3].map(i => thing(i, i)); p.box = [4, 5, 6].map(i => thing(i, i)); p.nid = 950; p.mats = I.STUFF.map((_: unknown, i: number) => 3 + (i * 11 + lv) % 60); }
  if (K) { p.pets = [0, 1].map(i => ({ i: i + 5, k: i, n: i ? 'Bramble' : 'Moss', lv: Math.max(1, lv - 3), xp: 4, c: i, s: i })); p.side = 6; p.vigor = 33; } if (M) { p.steeds = [0, 1].map(i => ({ i: i + 40, m: i, n: i ? 'Ash' : 'Clover', c: i })); p.mount = 41; }
  if (Q) { const main = Q.QUESTS.flatMap((q: { ch: number }, i: number) => q.ch > 0 && q.ch <= lv / 8 ? [i] : []), own = Q.QUESTS.flatMap((q: { ch: number }, i: number) => q.ch < 0 ? [i] : [])[k], lesson = lv >= 5 && !(n % 3 === 1) ? own : -1; if (lv >= 5 && n % 3 === 1) main.push(own); p.story = { ...p.story, met: 1023, done: main, on: lesson >= 0 ? [[lesson, 0, 0]] : [], picks: [], track: lesson }; if (V >= 10) p.coffers = 3; }
  const read = (x: unknown) => readSave(JSON.parse(JSON.stringify(x))), one = read(toSave(p, 777)), two = read(one); if (!one || JSON.stringify(one) !== JSON.stringify(two)) throw new Error(`version ${V} does not read its own hero ${n} back`);
  out.push({ v: V, from: version, cls: V >= 3 ? k : -1, save: one });
}
console.log(JSON.stringify(out));
