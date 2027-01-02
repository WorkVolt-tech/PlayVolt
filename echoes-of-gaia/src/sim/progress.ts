// What a character has become: level, weapon mastery, magic, and the numbers that follow from them.
// A Build is never changed in place. Every change makes a new one, so it can be shared, sent and compared.
import { ECHOES, ELEMENTS, SKILLS, skillAt } from './skills.ts'; import { WEAPONS } from './weapons.ts'; import { HANDS, WORN, baseOfWeapon, make, fxOf, packWorn, readItem, slotOf, weaponIn, POWERS, SETS_AT, wornOf, type Item } from './items.ts'; import { ATTRS, BASE, COMBOS, EVEN, GROW, MOVES, STARTERS, STYLES, rolls } from './styles.ts'; import { PLAIN, oldLook, packLook, sentLook, storedLook } from './looks.ts'; import { COMBO_NODES, MOVE_NODES, SKILL_NODES, TREE, canTake, openNodes, pathTo, rankWorth, strengthOf, timesIn, treePoints, whole, type Fx, type Link, type Open, type Rule } from './tree.ts';
export interface Build {
  lv: number; xp: number; /** The three weapons carried, in the order they come to hand. */ w: [number, number, number]; /** Mastery rank and progress for each weapon. */ m: number[]; mx: number[];
  /** Rank of each spell and lasting skill, in SKILLS order. Always counted from n, never set or trusted on its own. */ t: number[]; /** Skill in each quick slot, or -1. */ s: [number, number, number]; /** Echoes gathered for each element, up to what it needs. */ e: number[];
  /** The defensive move in use, or -1 for a hero who has not been made yet. */ k: number; /** The combo in use. */ c: number; /** The class of a hero from before, whose move, combo and gift need no point. 0 for everyone else. */ o: number; /** Moves somebody has taught us, one bit each. Always counted again from the journal, never trusted from a save. */ j: number; /** How they look, in the order of KEYS in looks.ts. */ l: readonly number[]; /** 1 when an older look was translated and the owner has not been to the mirror yet: that visit is free anywhere. */ y: 0 | 1; /** Points spent in the tree, in order: the node each went into. A node at rank 3 is in it three times. */ n: number[];
  /** Gear worn: head, chest, cloak, hands, feet, then one for each weapon in w. A weapon without an item is a plain starter. */ g: (Item | null)[]; /** 1 when the headgear is worn but not shown. */ h: 0 | 1;
  /** Given by an admin: unused, extra points, and 1 when nodes need no points or order. */ x: [number, number, 0 | 1];
  /** Tree points the story has given. Always counted again from the journal, never trusted from a save. */ p: number; /** 1 once the free fresh start in the tree has been used. */ r: 0 | 1;
}
export const EXTRA_MOST = 300, MAX_LEVEL = 50, MAX_RANK = 30, SLOTS = 3;
export const newBuild = (): Build => ({ lv: 1, xp: 0, w: [...STARTERS], m: WEAPONS.map(() => 1), mx: WEAPONS.map(() => 0), t: SKILLS.map(() => 0), s: [-1, -1, -1], e: ELEMENTS.map((_, i) => i === 0 ? ECHOES : 0), k: -1, c: 0, o: 0, j: 0, l: PLAIN, y: 0, n: [], g: Array(WORN).fill(null), h: 0, x: [0, 0, 0], p: 0, r: 0 });
export const lookOf = (b: Build) => packLook(b.k, b.l, packWorn(b.g, b.h === 1));
/** The weapon in a hand as others see it: which one, and hundreds for its rarity. */
export const armOf = (b: Build, arm: number) => b.w[arm] + 100 * (b.g[HANDS + arm]?.r ?? 0);
/** Shared growth: creatures and players scale alike, so equal levels always feel the same. */
export const growth = (l: number) => 1 + (l - 1) * 0.055, armour = (l: number) => (l - 1) * 0.25;
/** What an ordinary choice of attributes, tree nodes and gear is worth at a level. Creatures keep up with it, so a tree is felt as a style and not as a ladder. */
export const seasoned = { hp: (l: number) => 1 + (l - 1) * 0.024, atk: (l: number) => 1 + (l - 1) * 0.0165 };
// ---- pace. Targets: about 4 minutes a level at first, about an hour near the end, 24 hours in all.
export const PER_MINUTE = 3;                                  // creatures defeated in a minute of ordinary play, walking included
export const minutesFor = (l: number) => l <= 5 ? 4 : 4 + 56 * (l - 5) / 44;
export const killXp = (l: number) => 10 + 2 * l;
export const xpNext = (l: number) => Math.round(minutesFor(l) * PER_MINUTE * killXp(l));
/** Creatures far below you teach less; ones above you a little more. */
export const xpFrom = (creature: number, you: number) => Math.max(1, Math.round(killXp(creature) * Math.min(1.4, Math.max(0.15, 1 + (creature - you) * 0.08))));
export const masteryNext = (l: number) => Math.round(6 * Math.pow(l, 1.55));
export const MASTERY = { hit: 1, kill: 3 };
// ---- magic
export const awake = (b: Build, el: number) => b.e[el] >= ECHOES;
export const spentIn = (b: Build, el: number) => SKILLS.reduce((n, s, i) => s.el === el ? n + b.t[i] : n, 0);
/** A build with these points spent: ranks of magic follow, new spells go to a free quick slot, and lost ones leave theirs. */
export function spend(b: Build, n: number[]): Build {
  const t = SKILL_NODES.map(id => timesIn(n, id)), s = b.s.map(i => i >= 0 && t[i] ? i : -1) as Build['s']; SKILLS.forEach((q, i) => { if (q.spell && t[i] && !b.t[i] && !s.includes(i)) { const free = s.indexOf(-1); if (free >= 0) s[free] = i; } }); return { ...b, n, t, s };
}
/** Puts a point into a spell or lasting skill, and into whatever has to be taken on the way to it. */
export function learn(b: Build, i: number): Build | null {
  const id = SKILL_NODES[i]; return id === undefined || b.k < 0 && !b.x[2] ? null : grow(b, b.t[i] ? [id] : pathTo(openOf(b), b.n, id));
}
// ---- moves, combos and tree
const whole01 = (v: unknown, n: number): v is number => Number.isInteger(v) && (v as number) >= 0 && (v as number) < n;
const isStarter = (w: number) => (STARTERS as readonly number[]).includes(w);
/** Makes the adventurer: a look, and the weapon that comes to hand first. Someone who has already travelled keeps everything they learned. */
export function born(b: Build, first: number, look: unknown = PLAIN): Build | null {
  const l = sentLook(look); if (b.k >= 0 || !isStarter(first) || !l) return null;
  return { ...b, k: 0, c: 0, o: 0, l, y: 0, e: b.e.map((n, i) => i ? n : ECHOES), w: [first, ...STARTERS.filter(w => w !== first)] as Build['w'], g: b.g.map((it, i) => i < HANDS ? it : null) };
}
export const dress = (b: Build, look: unknown): Build | null => { const l = sentLook(look); return b.k < 0 || !l ? null : { ...b, l, y: 0 }; };
/** Nodes that are ours without a point, and which magic still sleeps. */
export const openOf = (b: Build): Open => openNodes(b.o, b.j, ELEMENTS.reduce((m, _, i) => (b.e[i] ?? 0) >= ECHOES ? m : m | 1 << i, 0), b.x[2] === 1);
const arts = (b: Build, nodes: readonly number[]) => b.k < 0 ? [] : nodes.flatMap((n, i) => openOf(b).includes(n) || b.n.includes(n) ? [i] : []);
/** The moves and the combos a hero knows. */
export const movesOf = (b: Build): number[] => arts(b, MOVE_NODES), combosOf = (b: Build): number[] => arts(b, COMBO_NODES);
export const useMove = (b: Build, k: unknown): Build | null => whole01(k, MOVES.length) && k !== b.k && movesOf(b).includes(k) ? { ...b, k } : null;
export const useCombo = (b: Build, c: unknown): Build | null => whole01(c, COMBOS.length) && c !== b.c && combosOf(b).includes(c) ? { ...b, c } : null;
/** Whoever no longer knows what they are using goes on with the first. */
export const steady = (b: Build): Build => { const k = b.k > 0 && !movesOf(b).includes(b.k) ? 0 : b.k, c = b.c > 0 && !combosOf(b).includes(b.c) ? 0 : b.c; return k === b.k && c === b.c ? b : { ...b, k, c }; };
/** Points from the story: the end of each chapter, and the first dungeon. */
export const POINTS_MOST = 6;
/** Points not spent yet: two a level, and what the story and an admin have given. */
const left = (b: Build, n: readonly number[] = b.n) => treePoints(b.lv, n) + b.x[1] + b.p;
export const growing = (b: Build) => b.k < 0 ? 0 : b.x[2] ? Math.max(0, left(b)) : left(b);
/** What a fresh start in the tree costs, in Scraps. Free below level 10, and once more after that. Giving back a single node costs a little. */
export const FREE_BELOW = 10, resetCost = (b: Build) => b.x[2] || b.lv < FREE_BELOW || !b.r ? 0 : b.lv * 5, pruneCost = (b: Build) => b.x[2] || b.lv < FREE_BELOW ? 0 : Math.ceil(b.lv / 5);
/** Spends points one after another, in new nodes or in higher ranks. All of them, or nothing. */
export function grow(b: Build, path: unknown): Build | null {
  if (b.k < 0 || !Array.isArray(path) || !path.length || path.length > 30) return null; const n = [...b.n]; for (const id of path) { if (!Number.isInteger(id) || !b.x[2] && left(b, n) < 1 || !canTake(openOf(b), n, id)) return null; n.push(id); } return spend(b, n);
}
/** Gives one point back, if nothing beyond it hangs in the air. */
export function prune(b: Build, id: unknown): Build | null { const at = b.n.lastIndexOf(id as number), n = b.n.filter((_, i) => i !== at); return at >= 0 && (b.x[2] || whole(openOf(b), n)) ? steady(spend(b, n)) : null; }
export const uproot = (b: Build): Build => steady({ ...spend(b, []), r: b.lv < FREE_BELOW || b.x[2] ? b.r : 1 });
/** Puts a learned spell in a quick slot, or empties it. A spell that is already in another slot changes places. */
export function setSlot(b: Build, slot: number, i: number): Build | null {
  if (![0, 1, 2].includes(slot) || !Number.isInteger(i) || (i !== -1 && (!SKILLS[i]?.spell || !b.t[i]))) return null; const s = [...b.s] as Build['s'], was = i < 0 ? -1 : s.indexOf(i); if (was >= 0) s[was] = s[slot]; s[slot] = i; return { ...b, s };
}
/** Puts a carried weapon in another place. The one that was there takes its old place. */
export function equip(b: Build, hand: number, weapon: number): Build | null {
  if (![0, 1, 2].includes(hand) || !Number.isInteger(weapon)) return null; const w = [...b.w] as Build['w'], g = [...b.g], was = w.indexOf(weapon); if (was < 0 || was === hand) return null; [w[was], w[hand]] = [w[hand], w[was]]; [g[HANDS + was], g[HANDS + hand]] = [g[HANDS + hand], g[HANDS + was]]; return { ...b, w, g };
}
/** Where a piece would go. A weapon takes the place of its own kind, else of one that fights in the same way, else of any, unless a hand is named. Where there is a choice, a plain weapon goes first, then the least mastered. */
export function placeFor(b: Build, it: Item, hand?: number): number { const t = weaponIn(it); if (t < 0) return slotOf(it); const was = b.w.indexOf(t); if (was >= 0) return HANDS + was; if (hand === 0 || hand === 1 || hand === 2) return HANDS + hand;
  const same = [0, 1, 2].filter(h => WEAPONS[b.w[h]].way === WEAPONS[t].way), worth = (h: number) => (b.g[HANDS + h] ? 100 : 0) + b.m[b.w[h]]; return HANDS + (same.length ? same : [0, 1, 2]).reduce((a, h) => worth(h) <= worth(a) ? h : a); }
/** Puts a piece on. What was there before comes back in off. */
export function wear(b: Build, it: Item, hand?: number): { b: Build; off: Item | null } {
  const at = placeFor(b, it, hand), g = [...b.g], w = [...b.w] as Build['w'], off = g[at]; g[at] = it; if (at >= HANDS) w[at - HANDS] = weaponIn(it); return { b: { ...b, g, w }, off };
}
/** Takes a piece off. An empty hand goes back to a plain starter that is not in another hand. */
export function strip(b: Build, at: unknown): { b: Build; off: Item } | null {
  if (!Number.isInteger(at) || !b.g[at as number]) return null; const n = at as number, g = [...b.g], w = [...b.w] as Build['w'], off = g[n]!; g[n] = null; if (n >= HANDS && !isStarter(w[n - HANDS])) w[n - HANDS] = STARTERS.find(q => !w.includes(q))!; return { b: { ...b, g, w }, off };
}
export function addXp(b: Build, n: number): Build { let { lv, xp } = b; if (lv >= MAX_LEVEL) return b; xp += n; while (lv < MAX_LEVEL && xp >= xpNext(lv)) xp -= xpNext(lv++); return { ...b, lv, xp: lv >= MAX_LEVEL ? 0 : xp }; }
export function addMastery(b: Build, w: number, n: number): Build { let r = b.m[w], x = b.mx[w] + n; if (r >= MAX_RANK) return b; while (r < MAX_RANK && x >= masteryNext(r)) x -= masteryNext(r++); const m = [...b.m], mx = [...b.mx]; m[w] = r; mx[w] = r >= MAX_RANK ? 0 : x; return { ...b, m, mx }; }
/** How much faster a weapon is learned while it lags behind: up to three times when it is ten ranks behind the best weapon, and once more behind the best of its own family. */
export function practice(b: Build, w: number): number {
  const r = b.m[w], kin = Math.max(...b.m.filter((_, i) => WEAPONS[i].family === WEAPONS[w].family)); return 1 + Math.min(2, Math.max(0, Math.max(...b.m) - r) * 0.2) + Math.min(1, Math.max(0, kin - r) * 0.1);
}
export function addEcho(b: Build, el: number): Build { if (!Number.isInteger(el) || el < 0 || el >= ELEMENTS.length || (b.e[el] ?? 0) >= ECHOES) return b; const e = [...b.e]; e[el] = (e[el] ?? 0) + 1; return { ...b, e }; }
// ---- what it adds up to
export interface Stats {
  hp: number; mp: number; atk: number; def: number; /** Mana a second. */ regen: number; /** Might to Vigour. */ at: number[];
  /** For each weapon: damage, critical chance, critical damage, and swing length. */ dmg: number[]; crit: number[]; critMul: number[]; pace: number[];
  /** Multipliers. */ spell: number; el: number[]; cd: number; cost: number; sta: number; block: number; dodge: number; run: number; heal: number; poise: number; area: number; charge: number; hurt: number; mastery: number; fly: number; /** How much more often good things turn up. */ luck: number;
  /** For the companion: damage done and taken. For animals: chance when taming, and riding speed. And how much creatures leave behind. */ pet: number; petHurt: number; tame: number; ride: number; find: number;
  rules: ReadonlySet<Rule>; /** Element each weapon's finishing blows carry, or -1. */ imbue: number[];
  /** After the defensive move: extra damage with each weapon, and the element its hits carry, or -1. */ after: number[]; wake: number[]; /** What a finishing blow of one weapon does for the next hit of another. */ links: readonly Link[];
  /** For each weapon: what the tree adds to its damage, before the part beyond PLENTY is halved. */ grown: number[];
  /** How strong each spell and lasting skill is, with what other nodes add to it. */ fed: number[];
}
const memo = new WeakMap<Build, Stats>();
export const rank = (b: Build, id: string) => b.t[skillAt(id)];
export const rules = (b: Build) => statsOf(b).rules;
/** Attributes from level, tree and gear. */
export function attributes(b: Build): number[] { const at = ATTRS.map(() => BASE + GROW * (b.lv - 1)); const taken = pointsOf(b); for (const [id, r] of taken) for (const i of [0, 1, 2, 3, 4]) { const v = TREE[id].fx['a' + i]; if (v) at[i] += v * rankWorth(r) * strengthOf(taken, id); } for (const it of b.g) if (it) { const f = fxOf(it); for (const i of [0, 1, 2, 3, 4]) at[i] += f['a' + i] ?? 0; } return at.map(n => Math.floor(n + 1e-6)); }
/** Attacks never get shorter than this share of their plain length. */
export const QUICKEST = 0.68, SWARM_QUICKEST = 0.6;
/** What Steady Hand adds on top of what critical hits would have brought. */
export const STEADY_HAND = 1.1;
/** How a hero has grown: 0 for evenly, else the strongest attribute plus one. */
export const leaning = (b: Build) => { const at = attributes(b), top = Math.max(...at); return top - Math.min(...at) < 10 ? 0 : 1 + at.indexOf(top); };
/** Share of extra damage a weapon gets from attributes. */
export const FIT = 0.004;
export const fitOf = (at: number[], w: number, thinking = false) => { const [p, s] = WEAPONS[w].fit; return thinking ? (at[2] - EVEN) * FIT * 1.5 : (at[p] - EVEN) * FIT + (at[s] - EVEN) * FIT / 2; };
/** How often each node is taken. What is ours anyway counts once. */
export function pointsOf(b: Build): ReadonlyMap<number, number> { const m = new Map<number, number>(); if (b.k >= 0) for (const id of openOf(b)) m.set(id, 1); for (const id of b.n) m.set(id, (m.get(id) ?? 0) + 1); return m; }
/** What one spell or lasting skill is worth now: its strength from other nodes. */
export const fedOf = (b: Build, id: string) => statsOf(b).fed[skillAt(id)];
/** Beyond this, what the tree adds to a weapon's damage counts half, so that there is always something better to do with points than more of the same. */
export const PLENTY = 1, eased = (n: number) => n > PLENTY ? PLENTY + (n - PLENTY) / 2 : n;
const treeDamage = (sum: Fx, kindling: number) => WEAPONS.map((w, i) => 0.03 * kindling + (sum.dmg ?? 0) + (sum['w' + i] ?? 0) + (w.way === 'shot' ? sum.shot ?? 0 : 0));
export function statsOf(b: Build): Stats {
  let s = memo.get(b); if (s) return s; const g = growth(b.lv), at = attributes(b), up = at.map(n => n - EVEN), sum: Fx = {}, rules = new Set<Rule>(), imbue = WEAPONS.map(() => -1), wake = WEAPONS.map(() => -1), links: Link[] = [], taken = pointsOf(b), fed = SKILL_NODES.map(id => strengthOf(taken, id)), skill = (id: string) => { const i = skillAt(id); return (b.t[i] ?? 0) * (fed[i] ?? 1); };
  for (const [id, r] of taken) { const n = TREE[id], k0 = rankWorth(r) * strengthOf(taken, id); for (const k in n.fx) sum[k] = (sum[k] ?? 0) + n.fx[k] * k0; if (n.rule && (n.rule === 'deft' ? n.of === b.k || rolls(n.of!) && rolls(b.k) : n.rule !== 'deep' || n.of === b.c)) rules.add(n.rule); if (n.imbue) imbue[n.imbue[0]] = n.imbue[1]; if (n.wake) wake[n.wake[0]] = n.wake[1]; if (n.link) links.push(n.link); } const grown = treeDamage(sum, skill('kindling')); for (const it of b.g) if (it) { const fx = fxOf(it); for (const k in fx) sum[k] = (sum[k] ?? 0) + fx[k]; if (it.p >= 0) rules.add(POWERS[it.p].rule); } const set = wornOf(b.g, 4); if (set >= SETS_AT[0]) rules.add('deft'); if (set >= SETS_AT[1]) rules.add('deep'); const f = (k: string) => sum[k] ?? 0, has = (r: Rule) => rules.has(r);
  const crit = b.m.map((r, i) => Math.min(0.75, 0.08 + (r >= 25 ? 0.05 : 0) + 0.0008 * up[1] + f('crit') + f('c' + i))), critMul = b.m.map(r => (r >= 10 ? 1.75 : 1.6) + 0.004 * up[3] + f('cdm'));
  s = {
    at, rules, imbue, wake, links, grown, fed, after: WEAPONS.map((_, i) => f('x' + i)), hp: Math.round(100 * g * (1 + 0.04 * skill('roots') + 0.003 * up[4] + f('hp'))), mp: Math.round(100 + 8 * skill('mind') + 0.6 * Math.max(0, up[2]) + f('mp')), atk: 12 * g, def: (10 + armour(b.lv)) * (1 + 0.003 * up[4] + f('def') + 0.03 * skill('bedrock')), regen: 4 * Math.max(0.3, 1 + 0.15 * skill('dusk') + 0.06 * skill('daybreak') + f('reg') - (has('keeper') ? 0.2 : 0)),
    dmg: b.m.map((r, i) => Math.max(0.3, 1 + 0.01 * (r - 1) + (r >= 25 ? 0.1 : 0) + eased(grown[i]) - grown[i] + 0.03 * skill('kindling') + fitOf(at, i, has('thinking')) + f('dmg') + f('w' + i) + (WEAPONS[i].way === 'shot' ? f('shot') : 0)) * (has('sure') ? (1 + crit[i] * (critMul[i] - 1)) * STEADY_HAND : 1)),
    crit: has('sure') ? crit.map(() => 0) : crit, critMul, pace: b.m.map((r, i) => Math.max(has('swarm') ? SWARM_QUICKEST : QUICKEST, 1 - (r >= 5 ? 0.08 : 0) - f('pace') - f('p' + i))),
    spell: Math.max(0.5, 1 + 0.004 * up[2] + f('spl')), el: ELEMENTS.map((_, i) => 1 + f('e' + i) + (i === 8 ? 0.06 * skill('toxicity') : 0)), cd: Math.max(0.5, 1 + f('cd') - 0.001 * Math.max(0, up[3])), cost: Math.max(0.4, 1 + f('cost')), sta: 1 + f('sta'), block: Math.max(0.3, (1 + f('block')) * (has('ghost') ? 2 : 1)), dodge: Math.max(0.4, 1 + f('dodge')), run: 1 + f('run') + 0.02 * skill('tailwind'),
    heal: 1 + f('heal') + 0.03 * skill('renewal'), poise: 1 + 0.003 * Math.max(0, up[0]) + f('poi'), area: 1 + f('area'), charge: Math.max(0.6, 1 + f('chg')), hurt: 1 + f('hurt'), mastery: 1 + f('mas'), fly: 1 + f('fly'), luck: f('luck'), pet: Math.max(0.3, 1 + f('pet')), petHurt: Math.max(0.3, 1 + f('pdf')), tame: f('tame'), ride: 1 + f('ride'), find: f('find'),
  };
  memo.set(b, s); return s;
}
/** Where a weapon's damage comes from, as shares of its plain strength. What the tree and the magic skills add is the rest. */
export function partsOf(b: Build, w: number) { const st = statsOf(b), r = b.m[w], mastery = 0.01 * (r - 1) + (r >= 25 ? 0.1 : 0), at = fitOf(st.at, w, st.rules.has('thinking')); let gear = 0; for (const it of b.g) if (it) { const f = fxOf(it); gear += (f.dmg ?? 0) + (f['w' + w] ?? 0) + (WEAPONS[w].way === 'shot' ? f.shot ?? 0 : 0); } return { mastery, at, gear, tree: st.dmg[w] - 1 - mastery - at - gear, all: st.dmg[w] }; }
export const TIERS: readonly [rank: number, name: (w: number) => string, text: (w: number) => string][] = [
  [1, w => WEAPONS[w].charged.name, w => `${WEAPONS[w].auto ? '' : 'Hold attack, then let go. '}${WEAPONS[w].charged.text}.`], [5, () => 'Quick Hands', () => 'Swings finish 8% sooner.'], [10, () => 'Honed', () => 'Critical hits do more damage.'],
  [15, w => WEAPONS[w].tech[0], w => WEAPONS[w].tech[1] + '.'], [20, w => WEAPONS[w].trait[0], w => WEAPONS[w].trait[1] + '.'], [25, () => 'Mastery', () => '+10% damage and +5% critical chance.'], [30, w => WEAPONS[w].ult[0], w => `${WEAPONS[w].auto ? '' : 'Hold attack longer. '}${WEAPONS[w].ult[1]}. Ready again after 20 seconds.`],
];
/** Turns unknown data into a build that the rules could really have produced. */
export function readBuild(raw: unknown): Build {
  const b = newBuild(), r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>, int = (v: unknown, lo: number, hi: number, or: number) => typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, Math.floor(v))) : or, list = (v: unknown, i: number) => Array.isArray(v) ? v[i] : undefined;
  b.lv = int(r.lv, 1, MAX_LEVEL, 1); b.xp = b.lv >= MAX_LEVEL ? 0 : int(r.xp, 0, xpNext(b.lv) - 1, 0); b.m = b.m.map((_, i) => int(list(r.m, i), 1, MAX_RANK, 1)); b.mx = b.mx.map((_, i) => b.m[i] >= MAX_RANK ? 0 : int(list(r.mx, i), 0, masteryNext(b.m[i]) - 1, 0));
  /* At first k was a class for good and no o was written. Then it was a style: move, combo and gift in one, and no c was written. Whoever comes from then keeps all three of the class they had, or else of the style they were using. */
  const past = r.o === undefined, one = r.c === undefined; b.k = int(r.k, -1, (one ? STYLES : MOVES).length - 1, -1); b.c = b.k < 0 ? 0 : one ? b.k : int(r.c, 0, COMBOS.length - 1, 0); b.o = b.k < 0 ? 0 : past ? b.k : int(r.o, 0, STYLES.length - 1, 0) || (one ? b.k : 0); b.j = int(r.j, 0, 2 ** MOVES.length - 1, 0);
   if (b.k >= 0 && Array.isArray(r.l) && r.l.length === 2) { b.l = oldLook(b.k, int(r.l[0], 0, 2, 0), int(r.l[1], 0, 3, 0)); b.y = 1; } else { b.l = storedLook(r.l); b.y = b.k >= 0 && r.y === 1 ? 1 : 0; } if (b.k >= 0) b.e = ELEMENTS.map((_, i) => i === 0 || past && i === STYLES[b.k].el ? ECHOES : 0);
  b.h = r.h === 1 ? 1 : 0; for (let i = 0; i < HANDS; i++) { const it = readItem(list(r.g, i)); if (it && slotOf(it) === i) b.g[i] = it; }
  // A weapon counts when its item is of that kind, or when it is a plain starter. The plain weapons of a class become real ones, so nobody loses theirs.
  const held: number[] = [], arms: (Item | null)[] = [], old: readonly number[] = past && b.k >= 0 ? STYLES[b.k].weapons : [];
  for (const i of [0, 1, 2]) { const w = int(list(r.w, i), -1, WEAPONS.length - 1, -1), it = readItem(list(r.g, HANDS + i)), mine = it && slotOf(it) === HANDS && weaponIn(it) === w ? it : old.includes(w) && !isStarter(w) ? make(baseOfWeapon(w), 0, b.lv, () => 0) : null; if (w >= 0 && !held.includes(w) && (mine || isStarter(w))) { held.push(w); arms.push(mine); } }
  for (const w of old) if (held.length < 3 && !held.includes(w)) { held.push(w); arms.push(isStarter(w) ? null : make(baseOfWeapon(w), 0, b.lv, () => 0)); }
  for (const w of STARTERS) if (held.length < 3 && !held.includes(w)) { held.push(w); arms.push(null); } b.w = held as Build['w']; b.g = [...b.g.slice(0, HANDS), ...arms]; b.e = b.e.map((n, i) => Math.max(n, int(list(r.e, i), 0, ECHOES, 0)));
  b.x = [0, Math.min(EXTRA_MOST, int(list(r.x, 0), 0, EXTRA_MOST, 0) + int(list(r.x, 1), 0, EXTRA_MOST, 0)), list(r.x, 2) === 1 ? 1 : 0]; b.p = int(r.p, 0, POINTS_MOST, 0); b.r = r.r === 1 ? 1 : 0;
  // Points are spent again one at a time, so whatever no longer connects, or nobody could afford, is given back.
  // A hero who has not set out yet, from before looks were chosen, may have magic too.
  let out: Build = { ...b, k: Math.max(0, b.k) }; const want = Array.isArray(r.n) ? (r.n as unknown[]).slice(0, TREE.length * 5) : [];
  if (b.x[2]) { const n: number[] = []; for (const id of want) if (whole01(id, TREE.length) && timesIn(n, id) < TREE[id].max) n.push(id); out = spend(out, n); } else for (const id of want) out = grow(out, [id]) ?? out;
  // Before version 15 magic lay outside the tree and had points of its own. Every rank is kept: the ways to it are taken too, and where that costs more than it did, the points are a gift.
  if (Array.isArray(r.magic)) { for (let again = true; again;) { again = false; SKILLS.forEach((s, i) => { if (s.art || out.t[i] >= int(list(r.magic, i), 0, s.max, 0)) return; const q = learn({ ...out, x: [0, 1e4, out.x[2]] }, i); if (q) { out = { ...q, x: out.x }; again = true; } }); } const short = -left(out); if (short > 0 && !out.x[2]) out = { ...out, x: [0, Math.min(EXTRA_MOST, out.x[1] + short), 0] }; }
  // Before version 17 the classes hung on the attributes, and before 16 magic stood in between. Every node is kept: where the way to it goes another way now, that way is a gift.
  const ids = [...new Set(want)].filter((i): i is number => whole01(i, TREE.length)), lost = () => ids.reduce((n, i) => n + Math.max(0, timesIn(want as number[], i) - timesIn(out.n, i)), 0), before = lost() + out.n.length;
  if (r.moved === true && !out.x[2]) for (const id of want) { const now = timesIn(out.n, id as number); if (!whole01(id, TREE.length) || now >= timesIn(want as number[], id as number)) continue; const q = grow({ ...out, x: [0, 1e4, 0] }, now ? [id] : pathTo(openOf(out), out.n, id as number)); if (!q) continue; out = { ...q, x: out.x }; }
  if (r.moved === true && !out.x[2]) { /* Nobody pays for the new way out of points they still had. */ const more = Math.max(lost() + out.n.length - before, -left(out)); if (more > 0) out = { ...out, x: [0, Math.min(EXTRA_MOST, out.x[1] + more), 0] }; }
  out = { ...out, s: [-1, -1, -1] }; for (const k of [0, 1, 2]) { const i = int(list(r.s, k), -1, SKILLS.length - 1, -1); if (i >= 0 && !out.s.includes(i)) out = setSlot(out, k, i) ?? out; }
  return steady({ ...out, k: b.k });
}
/** Everything open, for trying weapons and magic out. Never saved. */
export const practiceBuild = (): Build => ({ ...newBuild(), lv: 40, m: WEAPONS.map(() => MAX_RANK), e: ELEMENTS.map(() => ECHOES) });
