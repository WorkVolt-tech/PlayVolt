// How strong whole builds are against each other. Bots fight, so this compares builds; it does not say how hard the game feels.
//   node scripts/balance.ts builds <level>     twelve kinds of hero against packs of three, all four kinds of creature
//   node scripts/balance.ts elders <part 0-3>  the same heroes against the four elders and the Quenchmother (one fight of each in four parts)
//   node scripts/balance.ts best <level>       the tree that does most damage for each weapon, and which keystones and notables it always takes
import { fight, type Kit } from '../tests/bots.ts'; import { delve } from '../tests/delve.ts'; import { FOES } from '../src/sim/quests.ts'; import { MAX_RANK, grow, growing, learn, newBuild, openOf, setSlot, statsOf, type Build } from '../src/sim/progress.ts'; import { WEAPONS, weaponAt, type WeaponId } from '../src/sim/weapons.ts'; import { TREE, along, canTake, keysFull, ways } from '../src/sim/tree.ts'; import { drifting, focused, geared, masteryAt } from '../src/sim/ready.ts'; import { skillAt, KINDS, SKILLS } from '../src/sim/skills.ts';
/** What a player with this idea would do: weapon, nodes wanted in order, magic in order, move, combo, a companion or not, and whether they fight with spells. */
export interface Plan { name: string; w: WeaponId; want: string[]; magic: string[]; k?: number; c?: number; pet?: 0 | 1 | 2 | 3; cast?: boolean }
export const PLANS: Plan[] = [
  { name: 'Spellblade', w: 'sword', want: ['Blade and Breath', 'Kindled Blade', 'Thinking Blade', 'Ink on Steel', 'Rising Verse', 'Ready Guard'], magic: ['cinder', 'kindling', 'ring', 'wildfire', 'heat'], c: 3, cast: true },
  { name: 'Berserker', w: 'axe', want: ['Red Weather', 'Red Grain', 'Stoking', 'Glass Edge', 'Open Season'], magic: ['kindling'], c: 1 },
  { name: 'Paladin', w: 'bell', want: ['Answering Shell', 'Cold Snap', 'Iron Answer', 'Double Peal', 'Winter Stores', 'Wardkeeper'], magic: ['shard', 'mind', 'ward', 'brittle', 'winter'], k: 1, cast: true },
  { name: 'Druid', w: 'whip', want: ['Green Blood', 'Still Water', 'Long Coils', 'Hearthblood'], magic: ['briar', 'roots', 'bloom', 'growth', 'spring'], cast: true },
  { name: 'Assassin', w: 'knives', want: ['Hexblade', 'Hungry Hands', 'Patter', 'Duskfang', 'Lucky Streak', "Gambler's Edge"], magic: ['wisp', 'dusk', 'tow', 'hunger', 'echo'], c: 4, cast: true },
  { name: 'Beast Hunter', w: 'bow', want: ['Same Prey', 'Known to Them', 'One of Us', 'Living Wood', 'First of the Pack'], magic: ['roots'], pet: 0 },
  { name: 'Necromancer', w: 'scythe', want: ['They Get Up', 'Thin Hands', 'Not Alone', 'Everyone, Up', 'Room for One More', 'Parting Breath'], magic: ['wisp', 'dusk', 'hunger'], cast: true },
  { name: 'Deadeye', w: 'revolver', want: ['Same Hole Twice', 'Off the Wall', 'Across the Field', 'Nothing Personal', 'Next Round', 'Too Much Powder'], magic: ['kindling'] },
  { name: 'Wildskin', w: 'axe', want: ['Tusks', 'Four Good Legs', 'Slow to Change Back', 'Gone Up', 'Warm Blood', 'Shed Skin'], magic: ['roots'] },
  { name: 'Monk', w: 'knives', want: ['Open Hand', 'Bend, Not Break', 'Half a Step', 'And Again', 'Breathe Out', 'Everything Moves'], magic: ['kindling'], c: 4 },
  { name: 'Artificer', w: 'crossbow', want: ['Mind the Step', 'Wind It Up', 'Behind the Works', 'The Little Helper', 'Bigger Springs', 'A Pair of Them'], magic: ['kindling'] },
  { name: 'Chanter', w: 'bell', want: ['Marching Song', 'Quiet Song', 'Everyone Knows This One', 'The Last Note', 'Carries Far', 'Arm in Arm'], magic: ['shard', 'mind', 'ward', 'brittle'], cast: true },
  { name: 'Mage', w: 'staff', want: ['Twin Flame', 'Deep Study', 'Rising Verse', 'Long Vigil', 'Blood Price'], magic: ['cinder', 'shard', 'kindling', 'wildfire', 'ring', 'mind', 'brittle', 'heat'], c: 3, cast: true },
  { name: 'Guardian', w: 'hammer', want: ['Unbroken', 'Bulwark', 'Winter Stores', 'Standing Stone', 'Rooted Stance', 'Forge Heart'], magic: ['roots', 'kindling'] },
  { name: 'Sharpshooter', w: 'rifle', want: ['Through and Through', 'Lucky Streak', 'Cold Barrel', 'Steady Hand'], magic: ['kindling'] },
  { name: 'Duelist', w: 'pistol', want: ['Out of Reach', 'Powder Burn', 'Leaf on the Wind', 'Swarm of Cuts'], magic: ['kindling'] },
  { name: 'Gatherer', w: 'spear', want: ['Nothing Wasted', 'The Long Way Round', 'Hearthblood', 'Thornpoint', 'One of Us'], magic: ['roots'], pet: 2 },
  { name: 'Wanderer', w: 'sword', want: [], magic: ['briar', 'cinder', 'roots', 'kindling'], cast: true },
];
const plain = (w: number, lv: number, fine = false): Build => ({ ...newBuild(), k: 0, lv, p: lv >= 40 ? 6 : lv >= 25 ? 4 : lv >= 12 ? 2 : lv >= 8 ? 1 : 0, e: KINDS.map(() => 3), w: [w, ...[0, 16, 4].filter(x => x !== w)].slice(0, 3) as Build['w'], m: WEAPONS.map(() => fine ? MAX_RANK : masteryAt(lv)) });
export function heroOf(q: Plan, lv: number, fine = false): Build {
  const w = weaponAt(q.w); let b = plain(w, lv, fine); for (const name of q.want) { const n = TREE.find(t => t.name === name); if (!n) throw new Error(name); const p = along(ways(openOf(b), b.n), n.id); if (p.length && p.length <= growing(b) && !keysFull(b.n, n.id)) b = grow(b, p) ?? b; }
  /* As many points as levels for magic at most, the rest for the weapon. */ const most = q.cast ? lv : Math.ceil(lv / 2), room = () => b.t.reduce((x, y) => x + y, 0) < most; for (let again = true; again;) { again = false; for (const id of q.magic) for (let n; room() && (n = learn(b, skillAt(id)));) { b = n; again = true; if (b.t[skillAt(id)] >= 2 && q.magic.some(o => b.t[skillAt(o)] < 1 && learn(b, skillAt(o)))) break; } }
  b = q.want.length ? focused(b, w) : drifting(b, 7);
  let at = 0; for (const id of q.magic) if (SKILLS[skillAt(id)].spell && b.t[skillAt(id)] && at < 3) b = setSlot(b, at++, skillAt(id)) ?? b;
  b = { ...b, k: q.k ?? 0, c: q.c ?? 0 }; return lv > 3 ? geared(b, w, fine) : b;
}
const mean = (a: number[]) => a.reduce((x, y) => x + y, 0) / a.length;
export function measure(q: Plan, lv: number, seeds = 6, fine = false) {
  const b = heroOf(q, lv, fine), kit: Kit = { build: b, lv, ...(q.pet === undefined || lv < 5 ? {} : { pet: { i: 1, k: q.pet, n: 'P', lv: Math.max(1, lv - 1), xp: 0, c: 0, s: 0 } }) }, hp = statsOf(b).hp;
  const f = KINDS.flatMap(k => Array.from({ length: seeds }, (_, s) => fight(k, 3, q.cast ? 'caster' : 'skilled', 7, s, 90, kit))); return { name: q.name, lv, won: f.filter(x => x.won).length, of: f.length, secs: +mean(f.map(x => x.secs)).toFixed(1), lost: Math.round(mean(f.map(x => x.lost)) / hp * 100), worst: Math.round(Math.max(...f.map(x => x.lost)) / hp * 100), hp, spent: b.n.length };
}
/** Damage a second that the numbers promise, rules left out. */
export const rate = (b: Build, w: number) => { const s = statsOf(b); return s.dmg[w] * (1 + s.crit[w] * (s.critMul[w] - 1)) / s.pace[w] * (s.rules.has('gambler') ? .75 + .25 * s.crit[w] * s.critMul[w] / (1 + s.crit[w] * (s.critMul[w] - 1)) : 1); };
/** Always takes the path that adds most damage for each point, counting what it really adds. */
export function strongest(w: number, lv: number, fine = true, no: readonly string[] = [], first: readonly string[] = []): Build {
  let b = geared(plain(w, lv, fine), w, fine); for (const name of first) { const p = along(ways(openOf(b), b.n), TREE.find(t => t.name === name)!.id); b = grow(b, p) ?? b; } while (growing(b) > 0) { const from = ways(openOf(b), b.n), was = rate(b, w), more = b.n.filter((id, i) => b.n.indexOf(id) === i && canTake(openOf(b), b.n, id)); let best: Build | null = null, top = 0; for (const id of more) { const c = grow(b, [id]); if (c && rate(c, w) - was > top) { top = rate(c, w) - was; best = c; } } for (const n of TREE) { if (from.get(n.id) === -1 || keysFull(b.n, n.id) || n.kind === 'key' && no[0] === '*' || no.includes(n.name)) continue; const p = along(from, n.id); if (!p.length || p.length > growing(b)) continue; const c = grow(b, p); if (!c) continue; const g = (rate(c, w) - was) / p.length; if (g > top) { top = g; best = c; } } if (!best) break; b = best; } return b;
}
if (process.argv[1]?.endsWith('balance.ts')) {
  const what = process.argv[2], lv = Number(process.argv[3] ?? 25);
  if (what === 'builds') console.table(PLANS.map(q => measure(q, lv, Number(process.argv[4] ?? 6), process.argv[5] === 'fine')));
  if (what === 'elders') { const part = Number(process.argv[3] ?? 0), pet = (q: Plan, l: number) => q.pet === undefined ? {} : { pet: { i: 1, k: q.pet, n: 'P', lv: l - 1, xp: 0, c: 0, s: 0 } as Kit['pet'] }; PLANS.filter((_, i) => i % 4 === part).forEach(q => { const won = [1, 2, 3, 4].map(f => { const l = FOES[f].lv + 1, b = heroOf(q, l); return Array.from({ length: 8 }, (_, s) => fight(FOES[f].kind, 1, q.cast ? 'caster' : 'skilled', 4, s, 240, { build: b, elder: f, ...pet(q, l) })).filter(r => r.won).length; }), m = [1, 8, 20].map(seed => delve(heroOf(q, 17), { from: 'mother', limit: 300, seed, style: q.cast ? 'caster' : 'skilled' })); console.log(q.name.padEnd(14), 'elders', won.join(' '), 'of 8 each; Quenchmother', m.filter(r => r.won).length, 'of 3,', m.map(r => r.boss.toFixed(0) + 's ' + r.falls + ' falls').join(', ')); }); }
  if (what === 'best') { const keys = ["Gambler's Edge", 'Glass Edge', 'Swarm of Cuts', 'Steady Hand'], took = new Map<string, number>(); console.table(WEAPONS.map((q, w) => { const fine = process.argv[4] !== 'plain', walk = drifting(geared(plain(w, lv, fine), w, fine), 7), base = rate(walk, w), b = strongest(w, lv, fine), of = (x: Build) => +(rate(x, w) / base).toFixed(2); for (const id of b.n) if (TREE[id].kind === 'key' || TREE[id].kind === 'notable') took.set(TREE[id].name, (took.get(TREE[id].name) ?? 0) + 1);
    return { weapon: q.name, best: of(b), keys: b.n.filter(i => TREE[i].kind === 'key').map(i => TREE[i].name.slice(0, 7)).join(), crit: +statsOf(b).crit[w].toFixed(2), none: of(strongest(w, lv, fine, ['*'])), ...Object.fromEntries(keys.map(k => [k.split(' ')[0], of(strongest(w, lv, fine, keys.filter(o => o !== k), [k]))])), sense: of(focused(geared(plain(w, lv, fine), w, fine), w)) }; })); console.log([...took].sort((a, b) => b[1] - a[1]).slice(0, 14).map(q => q.join(' ')).join(', ')); }
}
