// The passive tree: one large web shared by everyone. Each class starts at its own gate, and each step must touch one
// already taken. What a node does is data here; statsOf() adds it up and Sim carries out the rules.
import { ATTRS, CLASSES } from './classes.ts'; import { ELEMENTS } from './skills.ts'; import { WEAPONS, weaponAt, type WeaponId } from './weapons.ts';
/** Numbers a node adds. Shares are written as fractions: 0.08 is 8%. w, p and c with a weapon's index: damage, speed and critical chance with it. e with an element's index: its damage. */
export type Fx = Record<string, number>;
/** Effects that change a rule instead of a number. */
export type Rule = 'guard' | 'tail' | 'glean' | 'flurry' | 'deepcut' | 'heavydraw' | 'lastword' | 'farsight' | 'wideshell' | 'vigil' | 'overflow' | 'green' | 'kindled' | 'snap' | 'hungry' | 'breath' | 'stone' | 'hearth' | 'cold' | 'unbroken' | 'fresh' | 'through' | 'hex' | 'twin' | 'open'
  | 'glass' | 'thinking' | 'blood' | 'rooted' | 'ghost' | 'sure' | 'gambler' | 'well' | 'avalanche' | 'swarm' | 'keeper' | 'shared';
export type NodeKind = 'gate' | 'step' | 'small' | 'notable' | 'key';
export interface TreeNode { id: number; x: number; y: number; kind: NodeKind; name: string; fx: Fx; /** Said in words, for rules. */ text?: string; rule?: Rule; /** The finishing blow of this weapon carries this element. */ imbue?: [weapon: number, el: number]; links: number[]; /** Weapon or element it is about. */ w?: number; el?: number; /** Class whose gate this is. */ cls?: number }

const A = 5;                                                   // what one step on a path gives
type Part = { fx: Fx; name: string }; type Peak = { name: string; text: string; fx?: Fx; rule?: Rule; imbue?: [WeaponId, number] };
interface Cluster { w?: WeaponId; el?: number; first: Part; left: Part; right: Part; peak: Peak }
const small = (name: string, fx: Fx): Part => ({ name, fx });
/** A weapon's own corner: damage, then speed or a keener edge, then something that ties it to the rest of the build. */
const arm = (id: WeaponId, peak: Peak): Cluster => { const i = weaponAt(id), n = WEAPONS[i].name; return { w: id, first: small(`${n} drill`, { ['w' + i]: 0.06 }), left: small(`${n} tempo`, { ['p' + i]: 0.05, ['w' + i]: 0.03 }), right: small(`${n} eye`, { ['c' + i]: 0.04, ['w' + i]: 0.03 }), peak: { ...peak, fx: { ['w' + i]: 0.1, ...peak.fx } } }; };
const magic = (el: number, peak: Peak): Cluster => { const n = ELEMENTS[el].name; return { el, first: small(`${n} study`, { ['e' + el]: 0.08 }), left: small(`${n} depth`, { ['e' + el]: 0.1 }), right: small('Easy breath', { cost: -0.06, mp: 10 }), peak: { ...peak, fx: { ['e' + el]: 0.12, ...peak.fx } } }; };
const plain = (first: Part, left: Part, right: Part, peak: Peak): Cluster => ({ first, left, right, peak });
const carry = (id: WeaponId, el: number, what: string) => ({ imbue: [id, el] as [WeaponId, number], text: `The third blow and the charged attack ${what}` });
interface Sector { /** Attributes its paths give. */ at: [number, number]; inner: [Cluster, Cluster]; side: [Cluster, Cluster]; outer: Cluster; keys: [Peak, Peak]; bridge: { a: Part; b: Part; peak: Peak } }
const HOLDS = 'are Verdant, and hold creatures briefly', BURNS = 'are Ember, and set creatures alight', CHILLS = 'are Rime, and slow and chill creatures', DRINKS = 'are Gloam, and return 8% of their damage as health';
// In the order of the classes, round the wheel: each has its own three weapons beside its gate. The bridge lies between a sector and the next one.
const SECTORS: readonly Sector[] = [
  { at: [0, 2], inner: [arm('sword', { name: 'Ready Guard', rule: 'guard', text: 'Blocking or parrying makes your next sword hit within 1.5 seconds critical' }), plain(small('Sturdy', { hp: 0.05 }), small('Sturdier', { hp: 0.06 }), small('Good meals', { heal: 0.08, hp: 0.02 }), { name: 'Hearthblood', rule: 'hearth', fx: { hp: 0.08 }, text: 'Out of a fight, health returns twice as fast and starts sooner' })],
    side: [arm('spear', { name: 'Thornpoint', ...carry('spear', 0, HOLDS) }), plain(small('Drill and prayer', { dmg: 0.04, spl: 0.04 }), small('Even hand', { dmg: 0.06 }), small('Clear voice', { spl: 0.07 }), { name: 'Blade and Breath', rule: 'breath', text: 'After casting a spell, weapons do 15% more damage for 4 seconds' })],
    outer: arm('whip', { name: 'Cold Lash', ...carry('whip', 2, CHILLS) }),
    keys: [{ name: 'Thinking Blade', rule: 'thinking', text: "Mind takes the place of both of a weapon's attributes, for every weapon" }, { name: 'Shared Flame', rule: 'shared', fx: { heal: 0.4, dmg: -0.08 }, text: 'Healing you receive also reaches friends within 6 tiles' }],
    bridge: { a: small('Trail sense', { run: 0.03, sta: 0.08 }), b: small('Long arms', { dmg: 0.05 }), peak: { name: "Hunter's Change", rule: 'fresh', fx: { dmg: 0.04 }, text: 'After swapping weapons, your next hit within 2 seconds does 40% more damage' } } },
  { at: [0, 4], inner: [arm('greatsword', { name: 'Winter Iron', ...carry('greatsword', 2, CHILLS) }), plain(small('Rough hide', { def: 0.07 }), small('Slow pulse', { hp: 0.06 }), small('Settled', { def: 0.05, poi: 0.08 }), { name: 'Standing Stone', rule: 'stone', fx: { hp: 0.04 }, text: 'You take 15% less damage while attacking or charging' })],
    side: [arm('axe', { name: 'Deep Cut', rule: 'deepcut', text: 'Bleeding does 60% more, and all your axe hits cause it' }), plain(small('Braced', { block: -0.08 }), small('Plated', { def: 0.08 }), small('Planted', { block: -0.1 }), { name: 'Unbroken', rule: 'unbroken', fx: { block: -0.15 }, text: 'Parrying is easier: the moment for it lasts a third longer' })],
    outer: arm('gauntlets', { name: 'Flurry', rule: 'flurry', text: 'Every punch that lands brings your spells back 0.15 seconds sooner' }),
    keys: [{ name: 'Glass Edge', rule: 'glass', fx: { dmg: 0.3, hp: -0.25 }, text: 'You have chosen to end fights early' }, { name: 'Avalanche', rule: 'avalanche', text: 'Charged attacks do 40% more damage. Ordinary blows do 15% less' }],
    bridge: { a: small('Weight', { poi: 0.12 }), b: small('Patience', { chg: -0.06 }), peak: { name: 'Open Season', rule: 'open', fx: { poi: 0.1 }, text: 'Dazed creatures take 20% more damage from you' } } },
  { at: [1, 3], inner: [arm('bow', { name: 'Living Wood', ...carry('bow', 0, HOLDS) }), plain(small('Loose limbs', { sta: 0.1 }), small('Quick feet', { dodge: -0.08 }), small('Long stride', { run: 0.03 }), { name: 'Leaf on the Wind', fx: { dodge: -0.15, run: 0.04, sta: 0.1 }, text: 'Hard to catch, harder to corner' })],
    side: [arm('crossbow', { name: 'Heavy Draw', rule: 'heavydraw', text: 'Bolts daze creatures 40% faster, and do 20% more to dazed ones' }), magic(0, { name: 'Green Blood', rule: 'green', fx: { heal: 0.25 }, text: 'Weapon hits on creatures held by roots return 1% of your health' })],
    outer: arm('rifle', { name: 'Far Sight', rule: 'farsight', text: 'Rifle shots do 25% more damage beyond five tiles' }),
    keys: [{ name: 'Ghost Step', rule: 'ghost', text: 'You are untouchable for the whole of a dodge. Blocking costs twice the stamina' }, { name: 'Steady Hand', rule: 'sure', text: 'Weapons do 22% more damage, but never strike critically' }],
    bridge: { a: small('Clean barrel', { shot: 0.06 }), b: small('Follow through', { shot: 0.06 }), peak: { name: 'Through and Through', rule: 'through', fx: { shot: 0.06 }, text: 'Arrows, bolts and bullets pass through one more creature' } } },
  { at: [2, 4], inner: [arm('staff', { name: 'Long Vigil', rule: 'vigil', text: 'Lanterns last 50% longer and shoot faster' }), plain(small('Deep cup', { mp: 12 }), small('Deeper cup', { mp: 14 }), small('Night air', { reg: 0.12 }), { name: 'Still Water', fx: { mp: 20, reg: 0.2 }, text: 'There is always a little more' })],
    side: [arm('wand', { name: 'Overflow', rule: 'overflow', text: 'Every spark that lands returns 2 more mana' }), magic(1, { name: 'Kindled Blade', rule: 'kindled', text: 'Weapon hits on burning creatures do 15% more damage' })],
    outer: arm('scythe', { name: 'Gleaner', rule: 'glean', text: 'Defeating a creature with the scythe returns 12 mana' }),
    keys: [{ name: 'Blood Price', rule: 'blood', fx: { spl: 0.25 }, text: 'Spells cost health instead of mana' }, { name: 'Deep Well', rule: 'well', fx: { mp: 100, reg: -0.4 }, text: 'More to spend, longer to fill' }],
    bridge: { a: small('Second thought', { cd: -0.04, spl: 0.03 }), b: small('Third thought', { cd: -0.05 }), peak: { name: 'Twin Flame', rule: 'twin', fx: { spl: 0.05 }, text: 'A spell costs half as much if your last one was of another element' } } },
  { at: [3, 1], inner: [arm('knives', { name: 'Duskfang', ...carry('knives', 3, DRINKS) }), plain(small('Keen', { crit: 0.02 }), small('Cruel', { cdm: 0.1 }), small('Keener', { crit: 0.03 }), { name: 'Lucky Streak', fx: { crit: 0.03, cdm: 0.15 }, text: 'It is not luck if it keeps happening' })],
    side: [arm('pistol', { name: 'Hexed Rounds', ...carry('pistol', 3, DRINKS) }), magic(3, { name: 'Hungry Hands', rule: 'hungry', text: 'Critical weapon hits bring your spells back 0.4 seconds sooner' })],
    outer: arm('revolver', { name: 'Last Word', rule: 'lastword', text: 'Revolver shots do 30% more to creatures below 35% health' }),
    keys: [{ name: "Gambler's Edge", rule: 'gambler', fx: { crit: 0.15, cdm: 0.3 }, text: 'Hits that are not critical do 20% less damage' }, { name: 'Swarm of Cuts', rule: 'swarm', fx: { pace: 0.18, dmg: -0.1 }, text: 'More, sooner, smaller' }],
    bridge: { a: small('Small curses', { spl: 0.05 }), b: small('Sharp malice', { crit: 0.02, dmg: 0.03 }), peak: { name: 'Hexblade', rule: 'hex', text: 'Weapons do 18% more to creatures that burn, bleed, or are slowed, held or frozen' } } },
  { at: [4, 0], inner: [arm('hammer', { name: 'Forge Heart', ...carry('hammer', 1, BURNS) }), plain(small('Thick skin', { def: 0.08 }), small('Warm blood', { hp: 0.05 }), small('Quiet strength', { def: 0.06, reg: 0.05 }), { name: 'Cold Shell', rule: 'cold', fx: { def: 0.08 }, text: 'Parrying gives you a ward worth 12% of your health' })],
    side: [arm('cannon', { name: 'Wide Shell', rule: 'wideshell', text: 'Shells burst 25% wider' }), magic(2, { name: 'Cold Snap', rule: 'snap', text: 'Weapon hits on frozen creatures are always critical' })],
    outer: arm('repeater', { name: 'Red Barrel', ...carry('repeater', 1, BURNS) }),
    keys: [{ name: 'Rooted Stance', rule: 'rooted', fx: { poi: 0.25, def: 0.15 }, text: 'Hits never interrupt you. You can no longer sprint' }, { name: 'Wardkeeper', rule: 'keeper', text: 'A third of the damage you take is paid from mana while you have any. Mana returns 20% slower' }],
    bridge: { a: small('Wind-up', { chg: -0.08 }), b: small('Big swings', { area: 0.06 }), peak: { name: 'Old Soldier', fx: { chg: -0.12, area: 0.1, dmg: 0.05 }, text: 'You have done this before' } } },
];

function build(): TreeNode[] {
  const out: TreeNode[] = [], P = (deg: number, r: number, along = 0): [number, number] => { const a = (deg - 90) * Math.PI / 180; return [Math.round(Math.cos(a) * r - Math.sin(a) * along), Math.round(Math.sin(a) * r + Math.cos(a) * along)]; };
  const add = (at: [number, number], n: Partial<TreeNode> & { kind: NodeKind; name: string }, ...to: number[]) => { const id = out.length; out.push({ id, x: at[0], y: at[1], fx: {}, links: [], ...n }); for (const o of to) join(id, o); return id; }, join = (a: number, b: number) => { out[a].links.push(b); out[b].links.push(a); };
  const step = (at: [number, number], a: number, ...to: number[]) => add(at, { kind: 'step', name: ATTRS[a], fx: { ['a' + a]: A } }, ...to);
  const top = (p: Peak): Partial<TreeNode> & { name: string } => ({ name: p.name, text: p.text, fx: p.fx ?? {}, ...(p.rule ? { rule: p.rule } : {}), ...(p.imbue ? { imbue: [weaponAt(p.imbue[0]), p.imbue[1]] as [number, number] } : {}) });
  const cluster = (c: Cluster, from: number, at: (out: number, side: number) => [number, number]) => { const tag = { ...(c.w ? { w: weaponAt(c.w) } : {}), ...(c.el === undefined ? {} : { el: c.el }) }, a = add(at(0, 0), { kind: 'small', ...c.first, ...tag }, from), l = add(at(1, -1), { kind: 'small', ...c.left, ...tag }, a), r = add(at(1, 1), { kind: 'small', ...c.right, ...tag }, a); add(at(2, 0), { kind: 'notable', ...top(c.peak), ...tag }, l, r); };
  const gates = SECTORS.map((_, s) => add(P(s * 60, 130), { kind: 'gate', name: CLASSES[s].name, cls: s, fx: {}, text: `Where every ${CLASSES[s].name} begins` }));
  const inner = SECTORS.flatMap((q, s) => [-20, 0, 20].map((d, i) => step(P(s * 60 + d, 235), q.at[i === 1 ? 0 : i ? 1 : 0]))); inner.forEach((n, i) => join(n, inner[(i + 1) % inner.length])); SECTORS.forEach((_, s) => join(gates[s], inner[s * 3 + 1]));
  const spokes = SECTORS.map((q, s) => { const a = step(P(s * 60, 345), q.at[1], inner[s * 3 + 1]); return [a, step(P(s * 60, 490), q.at[0], a)]; });
  const rim = SECTORS.flatMap((q, s) => [-15, 0, 15, 30].map((d, i) => step(P(s * 60 + d, 625), i === 3 ? SECTORS[(s + 1) % 6].at[0] : q.at[i & 1]))); rim.forEach((n, i) => join(n, rim[(i + 1) % rim.length]));
  SECTORS.forEach((q, s) => {
    const d = s * 60, mid = rim[s * 4 + 1]; join(spokes[s][1], mid);
    q.inner.forEach((c, i) => cluster(c, inner[s * 3 + (i ? 2 : 0)], (o, side) => P(d + (i ? 20 : -20), 305 + o * 52, side * 30)));
    q.side.forEach((c, i) => { const k = i ? 1 : -1; cluster(c, spokes[s][1], (o, side) => P(d, 500 + side * 30, k * (52 + o * 46))); });
    cluster(q.outer, mid, (o, side) => P(d, 690 + o * 50, side * 32));
    q.keys.forEach((k, i) => add(P(d + (i ? 15 : -15), 715), { kind: 'key', ...top(k) }, rim[s * 4 + (i ? 2 : 0)]));
    const g = rim[s * 4 + 3], a = add(P(d + 30, 560, -24), { kind: 'small', ...q.bridge.a }, g), b = add(P(d + 30, 560, 24), { kind: 'small', ...q.bridge.b }, g); add(P(d + 30, 500), { kind: 'notable', ...top(q.bridge.peak) }, a, b);
  });
  return out;
}
/** A node is saved by its place in this list. If the web changes shape, readBuild gives back whatever no longer connects. */
export const TREE: readonly TreeNode[] = build();
export const TREE_R = 830;
export const gateOf = (cls: number) => Math.max(0, cls);

const pct = (n: number) => `${n > 0 ? '+' : '−'}${+(Math.abs(n) * 100).toFixed(1)}%`;
const SAY: Record<string, (n: number) => string> = {
  hp: n => `${pct(n)} health`, mp: n => `+${n} mana`, reg: n => `${pct(n)} mana returning`, def: n => `${pct(n)} defence`, dmg: n => `${pct(n)} weapon damage`, shot: n => `${pct(n)} damage with everything that shoots`, crit: n => `${pct(n)} critical chance`, cdm: n => `${pct(n)} critical damage`, pace: n => `${pct(n)} attack speed`,
  spl: n => `${pct(n)} spell power`, cd: n => `Spells ready ${+(-n * 100).toFixed(1)}% sooner`, cost: n => `${pct(n)} mana cost`, sta: n => `${pct(n)} stamina returning`, block: n => `${pct(n)} stamina for blocking`, dodge: n => `${pct(n)} stamina for dodging`, run: n => `${pct(n)} running speed`, heal: n => `${pct(n)} healing received`, poi: n => `${pct(n)} dazing power`, area: n => `${pct(n)} reach of charged attacks and bursts`, chg: n => `Charged attacks ready ${+(-n * 100).toFixed(1)}% sooner`,
};
/** One effect in words. Every number a player reads comes from the value the rules use. */
export function fxText(k: string, n: number): string { const i = Number(k.slice(1)); if (SAY[k]) return SAY[k](n); if (k[0] === 'a') return `+${n} ${ATTRS[i]}`; if (k[0] === 'e') return `${pct(n)} ${ELEMENTS[i].name} damage`; const w = WEAPONS[i].name.toLowerCase(); return k[0] === 'w' ? `${pct(n)} ${w} damage` : k[0] === 'p' ? `${pct(n)} ${w} speed` : `${pct(n)} ${w} critical chance`; }
export const nodeText = (n: TreeNode): string[] => [...Object.entries(n.fx).map(([k, v]) => fxText(k, v)), ...(n.text ? [n.text + '.'] : [])];

// ---- walking the web. `has` is the list of nodes taken; the gate itself is free.
export const treePoints = (lv: number, has: readonly number[]) => lv - 1 - has.length;
export function canTake(cls: number, has: readonly number[], id: number): boolean { const n = TREE[id]; return Boolean(n) && n.kind !== 'gate' && !has.includes(id) && n.links.some(l => l === gateOf(cls) || has.includes(l)); }
/** Is everything still connected to the gate? */
export function whole(cls: number, has: readonly number[]): boolean { const left = new Set(has), q = [gateOf(cls)]; while (q.length) for (const l of TREE[q.pop()!].links) if (left.delete(l)) q.push(l); return !left.size; }
/** Shortest way from what is taken to a node, in the order to take it. Empty when there is none. */
export function pathTo(cls: number, has: readonly number[], id: number): number[] {
  if (!TREE[id] || TREE[id].kind === 'gate' || has.includes(id)) return []; const from = new Map<number, number>(); let q = [gateOf(cls), ...has]; for (const n of q) from.set(n, -1);
  while (q.length && !from.has(id)) { const next: number[] = []; for (const n of q) for (const l of TREE[n].links) if (!from.has(l) && TREE[l].kind !== 'gate') { from.set(l, n); next.push(l); } q = next; }
  const out: number[] = []; for (let n = from.has(id) ? id : -1; n >= 0 && from.get(n)! >= 0; n = from.get(n)!) out.push(n); return out.reverse();
}
