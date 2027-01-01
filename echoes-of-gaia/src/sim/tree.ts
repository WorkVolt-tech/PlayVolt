// The passive tree: one web for everybody. In the middle stands the adventurer; six branches lead outwards, and between each two
// of them lies a region for heroes who mix both. What a node does is data here; statsOf() adds it up and Sim carries out the rules.
import { ATTRS, COMBOS, MOVES, STYLES } from './styles.ts'; import { ELEMENTS } from './skills.ts'; import { WEAPONS, weaponAt, type WeaponId } from './weapons.ts';
/** Numbers a node adds. Shares are written as fractions: 0.08 is 8%. w, p, c and x with a weapon's index: damage, speed and critical chance with it, and damage after the defensive move. e with an element's index: its damage. */
export type Fx = Record<string, number>;
/** Effects that change a rule instead of a number. deft and deep improve one move or one combo, each in its own way. */
export type Rule = 'guard' | 'glean' | 'flurry' | 'heavydraw' | 'lastword' | 'wideshell' | 'vigil' | 'overflow' | 'coils' | 'moths' | 'marked' | 'peal' | 'green' | 'kindled' | 'snap' | 'hungry' | 'breath' | 'stone' | 'hearth' | 'cold' | 'unbroken' | 'fresh' | 'through' | 'hex' | 'twin' | 'open' | 'deft' | 'deep' | 'red' | 'prey'
  | 'glass' | 'thinking' | 'blood' | 'rooted' | 'ghost' | 'sure' | 'gambler' | 'well' | 'avalanche' | 'swarm' | 'keeper' | 'shared' | 'pack';
/** The three ways a weapon fights, in the order links count them. */
export const FIGHTS = ['strike', 'magic', 'shot'] as const;
export const fightOf = (weapon: number) => FIGHTS.indexOf(WEAPONS[weapon].way);
/** A finishing blow in one way of fighting lifts the next hit in another: harder, or surely critical. */
export interface Link { from: number; to: number; gift: 'hard' | 'sure' }
export type NodeKind = 'gate' | 'step' | 'small' | 'notable' | 'key';
export interface TreeNode { id: number; /** Where in REGIONS it lies, or -1 for the middle. */ at: number; /** What a gate teaches: a defensive move, a combo, or in the middle both. */ move?: number; combo?: number; /** The move (deft) or combo (deep) this improves. */ of?: number; /** A gift, by the school it came from. */ gift?: number; x: number; y: number; kind: NodeKind; name: string; fx: Fx; /** Said in words, for rules. */ text?: string; rule?: Rule; /** The finishing blow of this weapon carries this element. */ imbue?: [weapon: number, el: number]; /** After the defensive move, hits with this weapon carry this element. */ wake?: [weapon: number, el: number]; link?: Link; links: number[]; /** Weapon or element it is about. */ w?: number; el?: number }
export interface Region { name: string; text: string; /** Degrees, clockwise from the top. */ turn: number }
/** Six branches, then the six regions between them: region 6 + i lies between branch i and the next. */
export const REGIONS: readonly Region[] = [
  { name: 'Magic', text: 'Spells, mana, and the weapons that carry them.', turn: 0 }, { name: 'Might', text: 'Heavy weapons, big swings, and creatures too dazed to answer.', turn: 60 }, { name: 'Agility', text: 'Speed, light weapons, and never being where the blow lands.', turn: 120 },
  { name: 'Finesse', text: 'Everything that shoots, a sure aim and critical hits.', turn: 180 }, { name: 'Survival', text: 'Health, companions, riding, and more from every find.', turn: 240 }, { name: 'Defense', text: 'Blocking, parrying, and armour that holds.', turn: 300 },
  { name: 'Spellblade', text: 'Between Magic and Might: blades that burn, and spells that sharpen them.', turn: 30 }, { name: 'Berserker', text: 'Between Might and Agility: stronger the closer it gets.', turn: 90 }, { name: 'Assassin', text: 'Between Agility and Finesse: Gloam, curses and critical hits.', turn: 150 },
  { name: 'Beast Hunter', text: 'Between Finesse and Survival: you and your companion, one hunt.', turn: 210 }, { name: 'Druid', text: 'Between Survival and Defense: Verdant roots and deep wells.', turn: 270 }, { name: 'Paladin', text: 'Between Defense and Magic: Rime, wards and steady hands.', turn: 330 },
];
export const BRANCHES = 6;

const A = 8;                                                   // what one step on a path gives
type Part = { fx: Fx; name: string }; type Peak = { name: string; text?: string; fx?: Fx; rule?: Rule; imbue?: [WeaponId, number]; wake?: [WeaponId, number] };
/** Two or three small nodes and what they lead to. */
interface Cluster { el?: number; parts: Part[]; peak: Peak }
interface Arm { w: WeaponId; peak: Peak; lift: Peak }
const small = (name: string, fx: Fx): Part => ({ name, fx });
const lot = (peak: Peak, ...parts: Part[]): Cluster => ({ parts, peak });
const magic = (el: number, peak: Peak): Cluster => { const n = ELEMENTS[el].name; return { el, parts: [small(`${n} study`, { ['e' + el]: 0.12 }), small('Easy breath', { cost: -0.06, mp: 10 })], peak: { ...peak, fx: { ['e' + el]: 0.16, ...peak.fx } } }; };
const carry = (name: string, id: WeaponId, el: number, what: string): Peak => ({ name, imbue: [id, el], text: `The third blow and the charged attack ${what}` });
/** After the defensive move, a weapon hits harder, or its hits carry an element. */
const lift = (id: WeaponId, name: string, el?: number, text?: string): Peak => ({ name, fx: { ['x' + weaponAt(id)]: el === undefined ? 0.35 : 0.15 }, ...(el === undefined ? {} : { wake: [id, el], text }) });
const arm = (w: WeaponId, peak: Peak, up: Peak): Arm => ({ w, peak, lift: up });
const HOLDS = 'are Verdant, and hold creatures briefly', BURNS = 'are Ember, and set creatures alight', CHILLS = 'are Rime, and slow and chill creatures', DRINKS = 'are Gloam, and return 8% of their damage as health';
interface Branch { /** Attributes its path gives, from the middle outwards. */ way: [number, number, number, number, number]; /** Defensive moves learned beside its first step, each with what makes it better. */ moves: [move: number, deft: Peak][]; /** The combo learned further in, and what makes it better. */ combo?: [combo: number, deep: Peak]; /** Something that always works once taken. */ gift?: [school: number, Peak]; near: Cluster; /** Four corners: left and right of the third step, then of the fourth. */ corners: [Arm | Cluster, Arm | Cluster, Arm | Cluster, Arm | Cluster]; far: Cluster; keys: [Peak, Peak] }
interface Bridge { way: [number, number]; heart: Part; left: Cluster; right: Cluster; tie: [name: string, from: number, to: number, gift: Link['gift']]; key?: Peak }
// In the order of REGIONS.
const PLANS: readonly Branch[] = [
  { way: [2, 2, 4, 2, 3], moves: [], combo: [3, { name: 'Last Verse', fx: { spl: 0.05 }, text: 'A spell cast at full verse costs half as much mana' }], gift: [3, { name: 'Deep Cup', fx: { reg: 0.25 } }],
    near: lot({ name: 'Twin Flame', rule: 'twin', fx: { spl: 0.08 }, text: 'A spell costs half as much if your last one was of another element' }, small('Open book', { spl: 0.07 }), small('Marginalia', { cost: -0.06, spl: 0.04 })),
    corners: [arm('staff', { name: 'Long Vigil', rule: 'vigil', text: 'Lanterns last 50% longer and shoot faster' }, lift('staff', 'Quiet Word', 2, 'After your defensive move, staff hits also slow and chill creatures')), arm('wand', { name: 'Overflow', rule: 'overflow', text: 'Every shard that lands returns 2 more mana' }, lift('wand', 'Parting Gift')),
      arm('lantern', { name: 'Moths', rule: 'moths', text: 'Every spirit lantern hit lets a spirit loose at another creature nearby' }, lift('lantern', 'Light From Above', 3, 'After your defensive move, spirit lantern hits also return 8% of their damage as health')), arm('cards', { name: 'Marked Deck', rule: 'marked', text: 'Every card that strikes critically returns 3 mana' }, lift('cards', 'Up the Sleeve', 3, 'After your defensive move, hex cards also return 8% of their damage as health'))],
    far: lot({ name: 'Deep Study', fx: { spl: 0.14, cd: -0.06, mp: 10 }, text: 'You have read ahead' }, small('Second thought', { cd: -0.05, spl: 0.04 }), small('Refrain', { spl: 0.08 })),
    keys: [{ name: 'Blood Price', rule: 'blood', fx: { spl: 0.25 }, text: 'Spells cost health instead of mana' }, { name: 'Deep Well', rule: 'well', fx: { mp: 100, reg: -0.4 }, text: 'More to spend, longer to fill' }] },
  { way: [0, 0, 4, 0, 3], moves: [[5, { name: 'Hard Frost', text: 'A bash does half as much again, and slows and chills what it hits' }]], combo: [1, { name: 'White Coals', fx: { area: 0.05 }, text: 'The burst of flame is half as wide again and does 50% more' }], gift: [1, { name: 'Heavy Hand', fx: { poi: 0.25 } }],
    near: lot({ name: 'Open Season', rule: 'open', fx: { poi: 0.12 }, text: 'Dazed creatures take 20% more damage from you' }, small('Weight', { poi: 0.12, dmg: 0.02 }), small('Follow up', { dmg: 0.05 })),
    corners: [arm('greatsword', carry('Winter Iron', 'greatsword', 2, CHILLS), lift('greatsword', 'The Answer Is Iron')), arm('axe', carry('Red Grain', 'axe', 3, DRINKS), lift('axe', 'Felling Stroke')),
      arm('hammer', carry('Forge Heart', 'hammer', 1, BURNS), lift('hammer', 'Turn the Blow')), arm('cannon', { name: 'Wide Shell', rule: 'wideshell', text: 'Shells burst 25% wider' }, lift('cannon', 'Point Blank'))],
    far: lot({ name: 'Old Soldier', fx: { chg: -0.12, area: 0.1, dmg: 0.06 }, text: 'You have done this before' }, small('Wind-up', { chg: -0.08, dmg: 0.02 }), small('Big swings', { area: 0.08, dmg: 0.03 })),
    keys: [{ name: 'Glass Edge', rule: 'glass', fx: { dmg: 0.3, hp: -0.25 }, text: 'You have chosen to end fights early' }, { name: 'Avalanche', rule: 'avalanche', text: 'Charged attacks do 40% more damage. Ordinary blows do 15% less' }] },
  { way: [1, 1, 3, 1, 3], moves: [[2, { name: 'Warm Air', fx: { dodge: -0.08 }, text: 'Gliding uses half as much stamina' }], [4, { name: 'Loose Laces', fx: { dodge: -0.05 }, text: 'Creatures you slide through are also slowed for 3 seconds, and dazed sooner' }]], combo: [2, { name: 'Rhythm of the Air', fx: { dmg: 0.04 }, text: 'Going from ground to air, or back, brings your spells back half a second sooner' }], gift: [4, { name: 'Light Feet', fx: { dodge: -0.25 } }],
    near: lot({ name: 'Leaf on the Wind', fx: { dodge: -0.15, run: 0.04, sta: 0.1 }, text: 'Hard to catch, harder to corner' }, small('Loose limbs', { sta: 0.1, pace: 0.03 }), small('Quick feet', { dodge: -0.1, dmg: 0.03 })),
    corners: [arm('knives', carry('Duskfang', 'knives', 3, DRINKS), lift('knives', 'From Below')), arm('pistol', carry('Powder Burn', 'pistol', 1, BURNS), lift('pistol', 'Quick Answer')),
      arm('gauntlets', { name: 'Flurry', rule: 'flurry', text: 'Every punch that lands brings your spells back 0.15 seconds sooner' }, lift('gauntlets', 'Hand of the Forge', 1, 'After your defensive move, flame gauntlet hits also set creatures alight')), arm('whip', { name: 'Long Coils', rule: 'coils', text: 'Finishing blows with the vine whip drag creatures towards you' }, lift('whip', 'Trip Vine', 0, 'After your defensive move, vine whip hits also hold creatures briefly'))],
    far: lot({ name: 'Out of Reach', fx: { pace: 0.08, run: 0.03, sta: 0.1 }, text: 'Always one step to the left of trouble' }, small('Light touch', { pace: 0.05 }), small('Lighter coat', { dodge: -0.08, dmg: 0.04 })),
    keys: [{ name: 'Ghost Step', rule: 'ghost', text: 'Nothing can touch you for as long as you are in the air. Blocking costs twice the stamina' }, { name: 'Swarm of Cuts', rule: 'swarm', fx: { pace: 0.18, dmg: -0.15 }, text: 'More, sooner, smaller: your attacks can become quicker than anything else allows' }] },
  { way: [1, 3, 1, 3, 1], moves: [[3, { name: 'Shattered Glass', text: 'Your image bursts when it fades, with the element of your last spell' }]], combo: [4, { name: 'Encore', fx: { cdm: 0.1 }, text: 'While Patter is at its height, hits are critical 12% more often' }], gift: [2, { name: 'Long Eye', fx: { fly: 0.2 } }],
    near: lot({ name: 'Through and Through', rule: 'through', fx: { shot: 0.05 }, text: 'Arrows, bolts and bullets pass through one more creature' }, small('Clean string', { shot: 0.05 }), small('Follow through', { shot: 0.04, crit: 0.01 })),
    corners: [arm('bow', carry('Living Wood', 'bow', 0, HOLDS), lift('bow', 'Hawk Stoop')), arm('crossbow', { name: 'Heavy Draw', rule: 'heavydraw', text: 'Bolts daze creatures 40% faster, and do 20% more to dazed ones' }, lift('crossbow', 'Kneeling Shot')),
      arm('rifle', carry('Cold Barrel', 'rifle', 2, CHILLS), lift('rifle', 'Between Breaths')), arm('revolver', { name: 'Last Word', rule: 'lastword', text: 'Revolver shots do 30% more to creatures below 35% health' }, lift('revolver', 'Shot From the Hip'))],
    far: lot({ name: 'Lucky Streak', fx: { crit: 0.04, cdm: 0.12 }, text: 'It is not luck if it keeps happening' }, small('Keen', { crit: 0.03 }), small('Cruel', { cdm: 0.1 })),
    keys: [{ name: 'Steady Hand', rule: 'sure', text: 'Weapons never strike critically. Every hit carries what your critical hits would have added, and 10% more' }, { name: "Gambler's Edge", rule: 'gambler', fx: { crit: 0.1, cdm: 0.2 }, text: 'Hits that are not critical do 25% less damage' }] },
  { way: [4, 1, 4, 2, 4], moves: [[6, { name: 'Rolling Start', fx: { dodge: -0.06 }, text: 'A blow struck out of a roll gives back the stamina the roll cost' }]], combo: [0, { name: 'Tapestry', fx: { dmg: 0.04 }, text: 'Every change of weapon in the middle of a combo returns 6 mana' }],
    near: lot({ name: 'Hearthblood', rule: 'hearth', fx: { hp: 0.08 }, text: 'Out of a fight, health returns twice as fast and starts sooner' }, small('Sturdy', { hp: 0.05 }), small('Good meals', { heal: 0.12, hp: 0.03 })),
    corners: [arm('spear', carry('Thornpoint', 'spear', 0, HOLDS), lift('spear', 'Falling Star')), arm('scythe', { name: 'Gleaner', rule: 'glean', text: 'Defeating a creature with the scythe returns 12 mana' }, lift('scythe', 'Behind the Curtain')),
      lot({ name: 'One of Us', fx: { pet: 0.18, pdf: -0.12 }, text: 'It would do the same for you' }, small('Shared meals', { pdf: -0.1 }), small('Taught to bite', { pet: 0.12 })), lot({ name: 'The Long Way Round', fx: { ride: 0.1, run: 0.03, tame: 0.05 }, text: 'You know who will carry you, and how far' }, small('Easy in the saddle', { ride: 0.06 }), small('Soft voice', { tame: 0.05 }))],
    far: lot({ name: 'Nothing Wasted', fx: { find: 0.25, luck: 0.15 }, text: 'There is a use for all of it' }, small('Sharp eyes', { find: 0.15 }), small('Deep pockets', { find: 0.1, hp: 0.04 })),
    keys: [{ name: 'Shared Flame', rule: 'shared', fx: { heal: 0.4, dmg: -0.08 }, text: 'Healing you receive also reaches friends within 6 tiles' }, { name: 'First of the Pack', rule: 'pack', fx: { pet: 0.8, pdf: -0.4, dmg: -0.15 }, text: 'Your companion leads and you follow' }] },
  { way: [4, 0, 4, 2, 4], moves: [[1, { name: 'Furnace Door', fx: { def: 0.04 }, text: 'A parry sets everything close to you alight' }]], combo: [5, { name: 'Slow Exhale', fx: { hp: 0.04 }, text: 'Every hit you block gives back 3% of your health' }], gift: [5, { name: 'Bulwark', fx: { block: -0.3, hurt: -0.05 } }],
    near: lot({ name: 'Unbroken', rule: 'unbroken', fx: { block: -0.15 }, text: 'Parrying is easier: the moment for it lasts longer still' }, small('Braced', { block: -0.1 }), small('Plated', { def: 0.1 })),
    corners: [arm('sword', { name: 'Ready Guard', rule: 'guard', text: 'Blocking or parrying makes your next sword hit within 1.5 seconds critical' }, lift('sword', 'Up and Under')), arm('bell', { name: 'Double Peal', rule: 'peal', text: 'The finishing toll rings a second time, at 60% of its strength' }, lift('bell', 'Ring of Ice', 2, 'After your defensive move, frost bell hits also slow and chill creatures')),
      arm('repeater', carry('Red Barrel', 'repeater', 1, BURNS), lift('repeater', 'Behind the Wall')), lot({ name: 'Standing Stone', rule: 'stone', fx: { hp: 0.05 }, text: 'You take 15% less damage while attacking or charging' }, small('Rough hide', { def: 0.09 }), small('Slow pulse', { hp: 0.05 }))],
    far: lot({ name: 'Winter Stores', fx: { hp: 0.1, def: 0.08 }, text: 'Nothing gets in, nothing runs out' }, small('Deep stores', { hp: 0.05 }), small('Heavy plate', { def: 0.09 })),
    keys: [{ name: 'Rooted Stance', rule: 'rooted', fx: { poi: 0.25, def: 0.15 }, text: 'Hits never interrupt you. You can no longer sprint' }, { name: 'Wardkeeper', rule: 'keeper', text: 'A third of the damage you take is paid from mana while you have any. Mana returns 20% slower' }] },
];
const BRIDGES: readonly Bridge[] = [
  { way: [2, 0], heart: small('Drill and prayer', { dmg: 0.03, spl: 0.04 }), left: magic(1, { name: 'Kindled Blade', rule: 'kindled', text: 'Weapon hits on burning creatures do 15% more damage' }), right: lot({ name: 'Blade and Breath', rule: 'breath', text: 'After casting a spell, weapons do 15% more damage for 4 seconds' }, small('Even hand', { dmg: 0.04, spl: 0.02 }), small('Clear voice', { spl: 0.07 })), tie: ['Cut, then Kindle', 0, 1, 'sure'], key: { name: 'Thinking Blade', rule: 'thinking', text: "Mind takes the place of both of a weapon's attributes, for every weapon" } },
  { way: [0, 1], heart: small('Rolled sleeves', { dmg: 0.04 }), left: lot({ name: 'Red Weather', rule: 'red', fx: { hp: 0.04 }, text: 'Below half health, weapons do 25% more damage' }, small('Old scars', { hp: 0.05, dmg: 0.02 }), small('No mercy', { cdm: 0.1 })), right: lot({ name: "Hunter's Change", rule: 'fresh', fx: { dmg: 0.04 }, text: 'After changing weapons, your next hit within 2 seconds does 40% more damage' }, small('Ready straps', { pace: 0.04 }), small('Practised hands', { dmg: 0.05 })), tie: ['Stand Clear', 0, 2, 'hard'] },
  { way: [3, 3], heart: small('Quiet boots', { crit: 0.02, run: 0.02 }), left: magic(3, { name: 'Hungry Hands', rule: 'hungry', text: 'Critical weapon hits bring your spells back 0.4 seconds sooner' }), right: lot({ name: 'Hexblade', rule: 'hex', text: 'Weapons do 18% more to creatures that burn, or are slowed, held or frozen' }, small('Bad omens', { spl: 0.04, dmg: 0.03 }), small('Evil eye', { crit: 0.03 })), tie: ['After the Smoke', 2, 0, 'sure'] },
  { way: [1, 4], heart: small('Reading tracks', { shot: 0.03, pet: 0.05 }), left: lot({ name: 'Same Prey', rule: 'prey', fx: { pet: 0.08 }, text: 'You do 15% more to a creature your companion hit in the last 3 seconds' }, small('Downwind', { dmg: 0.04 }), small('Whistle', { pet: 0.1 })), right: lot({ name: 'Known to Them', fx: { tame: 0.1, pdf: -0.12, pet: 0.08 }, text: 'They can tell' }, small('Open palm', { tame: 0.05 }), small('Thick fur', { pdf: -0.1 })), tie: ['Lit Target', 1, 2, 'hard'] },
  { way: [4, 2], heart: small('Quiet strength', { def: 0.05, reg: 0.05 }), left: magic(0, { name: 'Green Blood', rule: 'green', fx: { heal: 0.25 }, text: 'Weapon hits on creatures held by roots return 1% of your health' }), right: lot({ name: 'Still Water', fx: { mp: 25, reg: 0.25 }, text: 'There is always a little more' }, small('Brimful', { mp: 18 }), small('Night air', { reg: 0.14 })), tie: ['Pinned, then Named', 2, 1, 'sure'] },
  { way: [4, 2], heart: small('Clear conscience', { def: 0.04, spl: 0.03 }), left: lot({ name: 'Cold Shell', rule: 'cold', fx: { def: 0.08 }, text: 'Parrying gives you a ward worth 12% of your health' }, small('Cold iron', { def: 0.08 }), small('Firm grip', { block: -0.1, def: 0.03 })), right: magic(2, { name: 'Cold Snap', rule: 'snap', text: 'Weapon hits on frozen creatures are always critical' }), tie: ['Numb, then Loud', 1, 0, 'hard'] },
];

function build(): TreeNode[] {
  const out: TreeNode[] = []; let at = -1, turn = 0;
  /** A spot in the region being laid out: how far from the middle, and how far to the side. */
  const P = (r: number, side = 0): [number, number] => { const a = (turn - 90) * Math.PI / 180; return [Math.round(Math.cos(a) * r - Math.sin(a) * side), Math.round(Math.sin(a) * r + Math.cos(a) * side)]; };
  const join = (a: number, b: number) => { out[a].links.push(b); out[b].links.push(a); };
  const add = ([x, y]: [number, number], n: Partial<TreeNode> & { kind: NodeKind; name: string }, ...to: number[]) => { const id = out.length; out.push({ id, at, x, y, fx: {}, links: [], ...n }); for (const o of to) join(id, o); return id; };
  const step = (p: [number, number], a: number, ...to: number[]) => add(p, { kind: 'step', name: ATTRS[a], fx: { ['a' + a]: A } }, ...to), of = (p?: [WeaponId, number]) => p && [weaponAt(p[0]), p[1]] as [number, number];
  const top = (p: Peak): Partial<TreeNode> & { name: string } => ({ name: p.name, ...(p.text ? { text: p.text } : {}), fx: p.fx ?? {}, ...(p.rule ? { rule: p.rule } : {}), ...(p.imbue ? { imbue: of(p.imbue) } : {}), ...(p.wake ? { wake: of(p.wake) } : {}) });
  /** A corner: where it starts, and which side it leans to. */
  const corner = (c: Arm | Cluster, from: number, r: number, side: number) => {
    const s = Math.sign(side) || 1, m = Math.abs(side), spot = (o: number, d: number) => P(r + o, s * (m + d)); let a: number, l: number, q: number, peak: Partial<TreeNode> & { name: string }, tag: Partial<TreeNode> = {};
    if ('w' in c) { const w = weaponAt(c.w), n = WEAPONS[w].name; tag = { w }; a = add(spot(0, 0), { kind: 'small', ...small(`${n} drill`, { ['w' + w]: 0.1 }), ...tag }, from); l = add(spot(52, -34), { kind: 'small', ...small(`${n} tempo`, { ['p' + w]: 0.05, ['c' + w]: 0.03 }), ...tag }, a); q = add(spot(48, 44), { kind: 'notable', ...top(c.lift), ...tag }, a); peak = top({ ...c.peak, fx: { ['w' + w]: 0.16, ...c.peak.fx } }); return add(spot(104, 8), { kind: 'notable', ...peak, ...tag }, l, q); }
    if (c.el !== undefined) tag = { el: c.el }; a = add(spot(0, 0), { kind: 'small', ...c.parts[0], ...tag }, from); l = add(spot(56, 12), { kind: 'small', ...c.parts[1], ...tag }, a); return add(spot(112, 0), { kind: 'notable', ...top(c.peak), ...tag }, l);
  };
  const mid = add([0, 0], { kind: 'gate', move: 0, combo: 0, gift: 0, name: 'Adventurer', fx: { mas: 0.25 } }), first: number[] = [], second: number[] = [];
  PLANS.forEach((q, i) => {
    at = i; turn = REGIONS[i].turn; const a = step(P(115), q.way[0], mid), b = step(P(215), q.way[1], a), c = step(P(345), q.way[2], b), d = step(P(500), q.way[3], c), e = step(P(690), q.way[4], d); first.push(a); second.push(c);
    // Moves lie beside the first step, on either side; the combo beside the second; the gift where the path goes on.
    q.moves.forEach(([k, better], n) => { const g = add(n ? P(166, 46) : P(190, -78), { kind: 'gate', move: k, name: MOVES[k].name }, a); add(n ? P(114, 72) : P(246, -164), { kind: 'notable', of: k, ...top({ ...better, rule: 'deft' }) }, g); });
    if (q.combo) { const [k, better] = q.combo, g = k ? add(P(280, -34), { kind: 'gate', combo: k, name: COMBOS[k].name }, b) : b; add(k ? P(330, -62) : P(290, -52), { kind: 'notable', of: k, ...top({ ...better, rule: 'deep' }) }, g); }
    if (q.gift) add(q.moves.length ? P(424, -48) : P(190, -78), { kind: 'notable', gift: q.gift[0], ...top(q.gift[1]) }, q.moves.length ? c : a);
    corner(q.near, b, 222, 66); corner(q.corners[0], d, 520, -78); corner(q.corners[1], d, 520, 78); corner(q.corners[2], e, 715, -96); corner(q.corners[3], e, 715, 96);
    const f = corner(q.far, e, 775, 0); q.keys.forEach((k, n) => add(P(945, n ? 58 : -58), { kind: 'key', ...top(k) }, f));
  });
  first.forEach((n, i) => join(n, first[(i + 1) % BRANCHES]));
  BRIDGES.forEach((q, i) => {
    at = BRANCHES + i; const t = REGIONS[at].turn; turn = t - 14; const a = step(P(418), q.way[0], second[i]); turn = t + 14; const b = step(P(418), q.way[1], second[(i + 1) % BRANCHES]); turn = t; const h = add(P(440), { kind: 'small', ...q.heart }, a, b);
    const l = corner(q.left, h, 520, -62), r = corner(q.right, h, 520, 62), [name, from, to, gift] = q.tie, say = [['strikes', 'magic', 'shoots'], ['strikes', 'is magic', 'shoots']];
    add(P(560), { kind: 'notable', name, fx: { dmg: 0.05 }, link: { from, to, gift }, text: `A third blow or charged attack with a weapon that ${say[1][from]} makes your next hit with one that ${say[1][to]} within 4 seconds ${gift === 'hard' ? 'do 50% more' : 'strike critically'}` }, h); if (q.key) add(P(730), { kind: 'key', ...top(q.key) }, l, r);
  });
  return out;
}
/** A node is saved by its place in this list. If the tree changes shape, the save version has to rise, and every point comes back. */
export const TREE: readonly TreeNode[] = build();
export const TREE_R = 1040;
/** The nodes that teach each move and each combo. Weaving and the plain roll are the middle. */
export const MOVE_NODES = MOVES.map((_, i) => TREE.findIndex(n => n.move === i)), COMBO_NODES = COMBOS.map((_, i) => TREE.findIndex(n => n.combo === i));
const GIFT_NODES = STYLES.map((_, i) => TREE.findIndex(n => n.gift === i)), MID = MOVE_NODES[0];
export const regionNodes = (at: number): readonly TreeNode[] => PARTS[at];
const PARTS = REGIONS.map((_, i) => TREE.filter(n => n.at === i));

const pct = (n: number) => `${n > 0 ? '+' : '−'}${+(Math.abs(n) * 100).toFixed(1)}%`;
const SAY: Record<string, (n: number) => string> = {
  hp: n => `${pct(n)} health`, mp: n => `+${Math.round(n)} mana`, luck: n => `${pct(n)} luck in finding things`, reg: n => `${pct(n)} mana returning`, def: n => `${pct(n)} defence`, dmg: n => `${pct(n)} weapon damage`, shot: n => `${pct(n)} damage with everything that shoots`, crit: n => `${pct(n)} critical chance`, cdm: n => `${pct(n)} critical damage`, pace: n => `${pct(n)} attack speed`,
  pet: n => `${pct(n)} companion damage`, pdf: n => `${pct(n)} damage taken by your companion`, tame: n => `${pct(n)} chance when taming`, ride: n => `${pct(n)} riding speed`, find: n => `${pct(n)} scraps, amber, starmetal and gems from creatures`,
  spl: n => `${pct(n)} spell power`, cd: n => `Spells ready ${+(-n * 100).toFixed(1)}% sooner`, cost: n => `${pct(n)} mana cost`, sta: n => `${pct(n)} stamina returning`, block: n => `${pct(n)} stamina for blocking`, dodge: n => `${pct(n)} stamina for dodging`, run: n => `${pct(n)} running speed`, heal: n => `${pct(n)} healing received`, poi: n => `${pct(n)} dazing power`, area: n => `${pct(n)} reach of charged attacks and bursts`, fly: n => `Everything you shoot flies ${pct(n).slice(1)} further`, hurt: n => `${pct(n)} damage taken`, mas: n => `Weapon mastery rises ${pct(n).slice(1)} faster`, chg: n => `Charged attacks ready ${+(-n * 100).toFixed(1)}% sooner`,
};
/** One effect in words. Every number a player reads comes from the value the rules use. */
export function fxText(k: string, n: number): string { const i = Number(k.slice(1)); if (SAY[k]) return SAY[k](n); if (k[0] === 'a') return `+${n} ${ATTRS[i]}`; if (k[0] === 'e') return `${pct(n)} ${ELEMENTS[i].name} damage`; const w = WEAPONS[i].name.toLowerCase(); return k[0] === 'w' ? `${pct(n)} ${w} damage` : k[0] === 'x' ? `${pct(n)} ${w} damage after your defensive move` : k[0] === 'p' ? `${pct(n)} ${w} speed` : `${pct(n)} ${w} critical chance`; }
export const nodeText = (n: TreeNode): string[] => [...Object.entries(n.fx).map(([k, v]) => fxText(k, v)), ...(n.text ? [n.text + '.'] : [])];

// ---- walking the web. `has` is the list of nodes taken. `open` are the ones that are ours without a point: the middle for everybody,
// the move, combo and gift of the class a hero had before, and every move somebody has taught us. All of them are places to start from.
export const KEYS_MOST = 2;
export const treePoints = (lv: number, has: readonly number[]) => lv - 1 - has.length;
const openMemo = new Map<number, readonly number[]>();
/** was: the class from before, 0 for none. taught: moves learned from somebody, one bit each. */
export function openNodes(was: number, taught: number): readonly number[] {
  const key = was * 256 + taught; let out = openMemo.get(key); if (!out) openMemo.set(key, out = [...new Set([MID, MOVE_NODES[was], COMBO_NODES[was], GIFT_NODES[was], ...MOVES.flatMap((_, i) => taught >> i & 1 ? [MOVE_NODES[i]] : [])])]); return out;
}
type Open = readonly number[];
const keysIn = (has: readonly number[]) => has.reduce((n, i) => n + (TREE[i].kind === 'key' ? 1 : 0), 0);
export const keysFull = (has: readonly number[], id: number) => TREE[id]?.kind === 'key' && !has.includes(id) && keysIn(has) >= KEYS_MOST;
export function canTake(open: Open, has: readonly number[], id: number): boolean { const n = TREE[id]; return Boolean(n) && !has.includes(id) && !open.includes(id) && !keysFull(has, id) && n.links.some(l => has.includes(l) || open.includes(l)); }
/** Is everything still connected to the middle, or to a place that is open anyway? */
export function whole(open: Open, has: readonly number[]): boolean { const q = [...open], left = new Set(has); while (q.length) for (const l of TREE[q.pop()!].links) if (left.delete(l)) q.push(l); return ![...left].some(i => !open.includes(i)); }
/** For every node that can be reached: the one before it on the shortest way, or -1 for what is already ours. No way leads through a keystone. */
export function ways(open: Open, has: readonly number[]): Map<number, number> {
  const from = new Map<number, number>(); let q = [...new Set([...open, ...has])]; for (const n of q) from.set(n, -1);
  while (q.length) { const next: number[] = []; for (const n of q) if (TREE[n].kind !== 'key' || from.get(n) === -1) for (const l of TREE[n].links) if (!from.has(l)) { from.set(l, n); next.push(l); } q = next; } return from;
}
/** The way to a node, in the order to take it. */
export const along = (from: ReadonlyMap<number, number>, id: number): number[] => { const out: number[] = []; for (let n = from.has(id) ? id : -1; n >= 0 && from.get(n)! >= 0; n = from.get(n)!) out.push(n); return out.reverse(); };
/** Shortest way from what is taken to a node, in the order to take it. Empty when there is none. */
export const pathTo = (open: Open, has: readonly number[], id: number): number[] => !TREE[id] || has.includes(id) || keysFull(has, id) ? [] : along(ways(open, has), id);
/** Everything on the way to every move and combo, for practice. */
export const everyArt = (): number[] => [...MOVE_NODES, ...COMBO_NODES].reduce<number[]>((n, id) => [...n, ...pathTo([MID], n, id)], []);
