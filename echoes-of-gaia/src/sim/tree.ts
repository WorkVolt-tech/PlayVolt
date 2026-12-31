// The passive tree: one part for each style, centred on its gate. In the middle lie the style's own move, its combo and its
// home magic; around them one branch for each weapon it carries, and between the branches the links that make two weapons
// work together. What a node does is data here; statsOf() adds it up and Sim carries out the rules.
import { ATTRS, STYLES } from './styles.ts'; import { ELEMENTS } from './skills.ts'; import { WEAPONS, weaponAt, type WeaponId } from './weapons.ts';
/** Numbers a node adds. Shares are written as fractions: 0.08 is 8%. w, p, c and x with a weapon's index: damage, speed and critical chance with it, and damage after the style's own move. e with an element's index: its damage. */
export type Fx = Record<string, number>;
/** Effects that change a rule instead of a number. deft and deep improve the style's own move and combo, each in its own way. */
export type Rule = 'guard' | 'glean' | 'flurry' | 'heavydraw' | 'lastword' | 'wideshell' | 'vigil' | 'overflow' | 'coils' | 'moths' | 'marked' | 'peal' | 'green' | 'kindled' | 'snap' | 'hungry' | 'breath' | 'stone' | 'hearth' | 'cold' | 'unbroken' | 'fresh' | 'through' | 'hex' | 'twin' | 'open' | 'deft' | 'deep'
  | 'glass' | 'thinking' | 'blood' | 'rooted' | 'ghost' | 'sure' | 'gambler' | 'well' | 'avalanche' | 'swarm' | 'keeper' | 'shared';
/** A finishing blow with one weapon lifts the next hit with another: harder, surely critical, or carrying an element. */
export interface Link { from: number; to: number; gift: 'hard' | 'sure' | number }
export type NodeKind = 'gate' | 'step' | 'small' | 'notable' | 'key';
export interface TreeNode { id: number; /** Style whose part of the tree this is in. */ cls: number; x: number; y: number; kind: NodeKind; name: string; fx: Fx; /** Said in words, for rules. */ text?: string; rule?: Rule; /** The finishing blow of this weapon carries this element. */ imbue?: [weapon: number, el: number]; /** After the style's own move, hits with this weapon carry this element. */ wake?: [weapon: number, el: number]; link?: Link; links: number[]; /** Weapon or element it is about. */ w?: number; el?: number }

const A = 7;                                                   // what one step on a path gives
type Part = { fx: Fx; name: string }; type Peak = { name: string; text?: string; fx?: Fx; rule?: Rule; imbue?: [WeaponId, number]; wake?: [WeaponId, number] };
interface Cluster { w?: WeaponId; el?: number; first: Part; left: Part; right: Part; peak: Peak }
const small = (name: string, fx: Fx): Part => ({ name, fx });
/** A weapon's own corner: damage, then speed or a keener edge, then something only it can do. */
const arm = (id: WeaponId, peak: Peak): Cluster => { const i = weaponAt(id), n = WEAPONS[i].name; return { w: id, first: small(`${n} drill`, { ['w' + i]: 0.06 }), left: small(`${n} tempo`, { ['p' + i]: 0.05, ['w' + i]: 0.03 }), right: small(`${n} eye`, { ['c' + i]: 0.04, ['w' + i]: 0.03 }), peak: { ...peak, fx: { ['w' + i]: 0.1, ...peak.fx } } }; };
const magic = (el: number, peak: Peak): Cluster => { const n = ELEMENTS[el].name; return { el, first: small(`${n} study`, { ['e' + el]: 0.08 }), left: small(`${n} depth`, { ['e' + el]: 0.08 }), right: small('Easy breath', { cost: -0.06, mp: 10 }), peak: { ...peak, fx: { ['e' + el]: 0.12, ...peak.fx } } }; };
const plain = (first: Part, left: Part, right: Part, peak: Peak): Cluster => ({ first, left, right, peak });
const carry = (id: WeaponId, el: number, what: string) => ({ imbue: [id, el] as [WeaponId, number], text: `The third blow and the charged attack ${what}` });
/** After the style's own move, a weapon hits harder, or its hits carry an element. */
const lift = (id: WeaponId, name: string, el?: number, text?: string): Peak => ({ name, fx: { ['x' + weaponAt(id)]: el === undefined ? 0.35 : 0.15 }, ...(el === undefined ? {} : { wake: [id, el], text }) });
interface Branch { /** Attributes its path gives. */ at: [number, number]; arm: Cluster; /** What the style's move does for this weapon. */ lift: Peak; side: Cluster }
interface Plan { move: Cluster; combo: Cluster; magic: Cluster; /** In the order of the style's weapons. */ arms: [Branch, Branch, Branch]; /** From each weapon to the next one round. */ ties: [[string, Link['gift']], [string, Link['gift']], [string, Link['gift']]]; keys: [Peak, Peak] }
const HOLDS = 'are Verdant, and hold creatures briefly', BURNS = 'are Ember, and set creatures alight', CHILLS = 'are Rime, and slow and chill creatures', DRINKS = 'are Gloam, and return 8% of their damage as health';
const BLADE = plain(small('Drill and prayer', { dmg: 0.03, spl: 0.04 }), small('Even hand', { dmg: 0.04 }), small('Clear voice', { spl: 0.07 }), { name: 'Blade and Breath', rule: 'breath', text: 'After casting a spell, weapons do 15% more damage for 4 seconds' });
// In the order of STYLES.
const PLANS: readonly Plan[] = [
  { move: plain(small('Loose knees', { dodge: -0.08 }), small('Quick to rise', { run: 0.03 }), small('Second breath', { sta: 0.1 }), { name: 'Rolling Start', rule: 'deft', fx: { dodge: -0.06 }, text: 'A blow struck out of a roll gives back the stamina the roll cost' }),
    combo: plain(small('Practised hands', { dmg: 0.03 }), small('Trail sense', { run: 0.02, dmg: 0.02 }), small('Long arms', { dmg: 0.03 }), { name: 'Tapestry', rule: 'deep', fx: { dmg: 0.04 }, text: 'Every change of weapon in the middle of a combo returns 6 mana' }),
    magic: magic(0, { name: 'Green Blood', rule: 'green', fx: { heal: 0.25 }, text: 'Weapon hits on creatures held by roots return 1% of your health' }),
    arms: [
      { at: [0, 1], arm: arm('sword', { name: 'Ready Guard', rule: 'guard', text: 'Blocking or parrying makes your next sword hit within 1.5 seconds critical' }), lift: lift('sword', 'Up and Under'), side: plain(small('Sturdy', { hp: 0.05 }), small('Sturdier', { hp: 0.06 }), small('Good meals', { heal: 0.08, hp: 0.02 }), { name: 'Hearthblood', rule: 'hearth', fx: { hp: 0.08 }, text: 'Out of a fight, health returns twice as fast and starts sooner' }) },
      { at: [2, 3], arm: arm('whip', { name: 'Long Coils', rule: 'coils', text: 'Finishing blows with the vine whip drag creatures towards you' }), lift: lift('whip', 'Trip Vine', 0, 'After your style\'s move, vine whip hits also hold creatures briefly'), side: BLADE },
      { at: [1, 4], arm: arm('crossbow', { name: 'Heavy Draw', rule: 'heavydraw', text: 'Bolts daze creatures 40% faster, and do 20% more to dazed ones' }), lift: lift('crossbow', 'Kneeling Shot'), side: plain(small('Light pack', { sta: 0.1 }), small('Ready straps', { pace: 0.04 }), small('Old maps', { dmg: 0.03 }), { name: "Hunter's Change", rule: 'fresh', fx: { dmg: 0.04 }, text: 'After changing weapons, your next hit within 2 seconds does 40% more damage' }) },
    ], ties: [['Cut to the Vine', 'hard'], ['Hold and Loose', 'sure'], ['Follow the Bolt', 'hard']],
    keys: [{ name: 'Thinking Blade', rule: 'thinking', text: "Mind takes the place of both of a weapon's attributes, for every weapon" }, { name: 'Shared Flame', rule: 'shared', fx: { heal: 0.4, dmg: -0.08 }, text: 'Healing you receive also reaches friends within 6 tiles' }] },
  { move: plain(small('Braced', { block: -0.08 }), small('Plated', { def: 0.08 }), small('Planted', { block: -0.1 }), { name: 'Furnace Door', rule: 'deft', fx: { def: 0.04 }, text: 'A parry sets everything close to you alight' }),
    combo: plain(small('Weight', { poi: 0.12 }), small('Patience', { chg: -0.06 }), small('Bellows', { dmg: 0.03 }), { name: 'White Coals', rule: 'deep', fx: { area: 0.05 }, text: 'The burst of flame is half as wide again and does 50% more' }),
    magic: magic(1, { name: 'Kindled Blade', rule: 'kindled', text: 'Weapon hits on burning creatures do 15% more damage' }),
    arms: [
      { at: [0, 4], arm: arm('greatsword', { name: 'Winter Iron', ...carry('greatsword', 2, CHILLS) }), lift: lift('greatsword', 'The Answer Is Iron'), side: plain(small('Rough hide', { def: 0.07 }), small('Slow pulse', { hp: 0.06 }), small('Settled', { def: 0.05, poi: 0.08 }), { name: 'Standing Stone', rule: 'stone', fx: { hp: 0.04 }, text: 'You take 15% less damage while attacking or charging' }) },
      { at: [0, 1], arm: arm('gauntlets', { name: 'Flurry', rule: 'flurry', text: 'Every punch that lands brings your spells back 0.15 seconds sooner' }), lift: lift('gauntlets', 'Hand of the Forge', 1, 'After your style\'s move, flame gauntlet hits also set creatures alight'), side: plain(small('Open door', { poi: 0.1 }), small('Follow up', { dmg: 0.03 }), small('No mercy', { cdm: 0.12 }), { name: 'Open Season', rule: 'open', fx: { poi: 0.1 }, text: 'Dazed creatures take 20% more damage from you' }) },
      { at: [4, 0], arm: arm('cannon', { name: 'Wide Shell', rule: 'wideshell', text: 'Shells burst 25% wider' }), lift: lift('cannon', 'Point Blank'), side: plain(small('Thick arms', { hp: 0.05 }), small('Steady boots', { block: -0.08 }), small('Eyes open', { def: 0.06 }), { name: 'Unbroken', rule: 'unbroken', fx: { block: -0.15 }, text: 'Parrying is easier: the moment for it lasts longer still' }) },
    ], ties: [['Iron, then Fire', 1], ['Stand Clear', 'hard'], ['After the Smoke', 'sure']],
    keys: [{ name: 'Glass Edge', rule: 'glass', fx: { dmg: 0.3, hp: -0.25 }, text: 'You have chosen to end fights early' }, { name: 'Avalanche', rule: 'avalanche', text: 'Charged attacks do 40% more damage. Ordinary blows do 15% less' }] },
  { move: plain(small('Loose limbs', { sta: 0.1 }), small('Quick feet', { dodge: -0.08 }), small('Long stride', { run: 0.03 }), { name: 'Warm Air', rule: 'deft', fx: { dodge: -0.08 }, text: 'Gliding uses half as much stamina' }),
    combo: plain(small('Keen eye', { crit: 0.02 }), small('Light touch', { pace: 0.04 }), small('Clean strike', { dmg: 0.03 }), { name: 'Rhythm of the Air', rule: 'deep', fx: { dmg: 0.04 }, text: 'Going from ground to air, or back, brings your spells back half a second sooner' }),
    magic: magic(0, { name: 'Green Blood', rule: 'green', fx: { heal: 0.25 }, text: 'Weapon hits on creatures held by roots return 1% of your health' }),
    arms: [
      { at: [1, 4], arm: arm('spear', { name: 'Thornpoint', ...carry('spear', 0, HOLDS) }), lift: lift('spear', 'Falling Star'), side: plain(small('Travel light', { sta: 0.08 }), small('Second wind', { sta: 0.1, hp: 0.02 }), small('Fleet', { run: 0.03, dodge: -0.05 }), { name: 'Leaf on the Wind', fx: { dodge: -0.15, run: 0.04, sta: 0.1 }, text: 'Hard to catch, harder to corner' }) },
      { at: [1, 2], arm: arm('lantern', { name: 'Moths', rule: 'moths', text: 'Every spirit lantern hit lets a spirit loose at another creature nearby' }), lift: lift('lantern', 'Light From Above', 3, 'After your style\'s move, spirit lantern hits also return 8% of their damage as health'), side: BLADE },
      { at: [1, 3], arm: arm('bow', { name: 'Living Wood', ...carry('bow', 0, HOLDS) }), lift: lift('bow', 'Hawk Stoop'), side: plain(small('Clean string', { shot: 0.06 }), small('Follow through', { shot: 0.06 }), small('Keen fletching', { shot: 0.05, crit: 0.01 }), { name: 'Through and Through', rule: 'through', fx: { shot: 0.06 }, text: 'Arrows, bolts and bullets pass through one more creature' }) },
    ], ties: [['Point the Way', 'hard'], ['Lit Target', 'sure'], ['Pinned, then Pierced', 'hard']],
    keys: [{ name: 'Ghost Step', rule: 'ghost', text: 'Nothing can touch you for as long as you are in the air. Blocking costs twice the stamina' }, { name: 'Steady Hand', rule: 'sure', text: 'Weapons do 22% more damage, but never strike critically' }] },
  { move: plain(small('Soft shoes', { dodge: -0.08 }), small('Thin air', { sta: 0.1 }), small('Sleight', { cd: -0.03 }), { name: 'Shattered Glass', rule: 'deft', text: 'Your image bursts when it fades, with the element of your last spell' }),
    combo: plain(small('Second thought', { cd: -0.04, spl: 0.03 }), small('Third thought', { cd: -0.05 }), small('Refrain', { spl: 0.06 }), { name: 'Last Verse', rule: 'deep', fx: { spl: 0.05 }, text: 'A spell cast at full verse costs half as much mana' }),
    magic: magic(1, { name: 'Kindled Blade', rule: 'kindled', text: 'Weapon hits on burning creatures do 15% more damage' }),
    arms: [
      { at: [2, 0], arm: arm('scythe', { name: 'Gleaner', rule: 'glean', text: 'Defeating a creature with the scythe returns 12 mana' }), lift: lift('scythe', 'Behind the Curtain'), side: plain(small('Deep cup', { mp: 12 }), small('Deeper cup', { mp: 14 }), small('Night air', { reg: 0.12 }), { name: 'Still Water', fx: { mp: 20, reg: 0.2 }, text: 'There is always a little more' }) },
      { at: [2, 4], arm: arm('staff', { name: 'Long Vigil', rule: 'vigil', text: 'Lanterns last 50% longer and shoot faster' }), lift: lift('staff', 'Quiet Word', 2, 'After your style\'s move, staff hits also slow and chill creatures'), side: plain(small('Open book', { spl: 0.05 }), small('Marginalia', { cost: -0.05 }), small('Two voices', { spl: 0.06 }), { name: 'Twin Flame', rule: 'twin', fx: { spl: 0.05 }, text: 'A spell costs half as much if your last one was of another element' }) },
      { at: [2, 1], arm: arm('wand', { name: 'Overflow', rule: 'overflow', text: 'Every shard that lands returns 2 more mana' }), lift: lift('wand', 'Parting Gift'), side: plain(small('Clear glass', { shot: 0.06 }), small('Cut glass', { crit: 0.02 }), small('Old glass', { spl: 0.05 }), { name: 'Deep Study', fx: { spl: 0.1, cd: -0.06, mp: 10 }, text: 'You have read ahead' }) },
    ], ties: [['Harvest Song', 'hard'], ['Light the Glass', 'sure'], ['Broken Moon', 'hard']],
    keys: [{ name: 'Blood Price', rule: 'blood', fx: { spl: 0.25 }, text: 'Spells cost health instead of mana' }, { name: 'Deep Well', rule: 'well', fx: { mp: 100, reg: -0.4 }, text: 'More to spend, longer to fill' }] },
  { move: plain(small('Worn soles', { dodge: -0.08 }), small('Low and quick', { run: 0.03 }), small('Easy lungs', { sta: 0.1 }), { name: 'Loose Laces', rule: 'deft', fx: { dodge: -0.05 }, text: 'Creatures you slide through are also slowed for 3 seconds, and dazed sooner' }),
    combo: plain(small('Small curses', { spl: 0.05 }), small('Sharp malice', { crit: 0.02, dmg: 0.02 }), small('Quick wrists', { pace: 0.04 }), { name: 'Encore', rule: 'deep', fx: { cdm: 0.1 }, text: 'While Patter is at its height, hits are critical 12% more often' }),
    magic: magic(3, { name: 'Hungry Hands', rule: 'hungry', text: 'Critical weapon hits bring your spells back 0.4 seconds sooner' }),
    arms: [
      { at: [3, 1], arm: arm('knives', { name: 'Duskfang', ...carry('knives', 3, DRINKS) }), lift: lift('knives', 'From Below'), side: plain(small('Keen', { crit: 0.02 }), small('Cruel', { cdm: 0.1 }), small('Keener', { crit: 0.03 }), { name: 'Lucky Streak', fx: { crit: 0.03, cdm: 0.15 }, text: 'It is not luck if it keeps happening' }) },
      { at: [3, 2], arm: arm('cards', { name: 'Marked Deck', rule: 'marked', text: 'Every card that strikes critically returns 3 mana' }), lift: lift('cards', 'Up the Sleeve', 3, 'After your style\'s move, hex cards also return 8% of their damage as health'), side: plain(small('Bad omens', { spl: 0.04, dmg: 0.02 }), small('Worse omens', { spl: 0.06 }), small('Evil eye', { crit: 0.02 }), { name: 'Hexblade', rule: 'hex', text: 'Weapons do 18% more to creatures that burn, or are slowed, held or frozen' }) },
      { at: [3, 0], arm: arm('revolver', { name: 'Last Word', rule: 'lastword', text: 'Revolver shots do 30% more to creatures below 35% health' }), lift: lift('revolver', 'Shot From the Hip'), side: plain(small('Light coat', { run: 0.03 }), small('Lighter coat', { dodge: -0.08 }), small('Lightest coat', { pace: 0.04 }), { name: 'Out of Reach', fx: { pace: 0.05, run: 0.03, sta: 0.12 }, text: 'Always one step to the left of trouble' }) },
    ], ties: [['Cut the Deck', 'sure'], ['Show Your Hand', 'hard'], ['Closing Time', 'sure']],
    keys: [{ name: "Gambler's Edge", rule: 'gambler', fx: { crit: 0.15, cdm: 0.3 }, text: 'Hits that are not critical do 20% less damage' }, { name: 'Swarm of Cuts', rule: 'swarm', fx: { pace: 0.18, dmg: -0.1 }, text: 'More, sooner, smaller' }] },
  { move: plain(small('Wide stance', { block: -0.08 }), small('Cold iron', { def: 0.07 }), small('Firm grip', { block: -0.1 }), { name: 'Hard Frost', rule: 'deft', text: 'A bash does half as much again, and slows and chills what it hits' }),
    combo: plain(small('Wind-up', { chg: -0.08 }), small('Big swings', { area: 0.06 }), small('Long memory', { dmg: 0.03 }), { name: 'Slow Exhale', rule: 'deep', fx: { hp: 0.04 }, text: 'Every hit you block gives back 3% of your health' }),
    magic: magic(2, { name: 'Cold Snap', rule: 'snap', text: 'Weapon hits on frozen creatures are always critical' }),
    arms: [
      { at: [4, 0], arm: arm('hammer', { name: 'Forge Heart', ...carry('hammer', 1, BURNS) }), lift: lift('hammer', 'Turn the Blow'), side: plain(small('Old habits', { chg: -0.06 }), small('Old scars', { hp: 0.05 }), small('Old tricks', { area: 0.06 }), { name: 'Old Soldier', fx: { chg: -0.12, area: 0.1, dmg: 0.05 }, text: 'You have done this before' }) },
      { at: [4, 2], arm: arm('bell', { name: 'Double Peal', rule: 'peal', text: 'The finishing toll rings a second time, at 60% of its strength' }), lift: lift('bell', 'Ring of Ice', 2, 'After your style\'s move, frost bell hits also slow and chill creatures'), side: plain(small('Thick skin', { def: 0.08 }), small('Warm blood', { hp: 0.05 }), small('Quiet strength', { def: 0.06, reg: 0.05 }), { name: 'Cold Shell', rule: 'cold', fx: { def: 0.08 }, text: 'Parrying gives you a ward worth 12% of your health' }) },
      { at: [4, 3], arm: arm('repeater', { name: 'Red Barrel', ...carry('repeater', 1, BURNS) }), lift: lift('repeater', 'Behind the Wall'), side: plain(small('Deep stores', { hp: 0.05 }), small('Heavy plate', { def: 0.07 }), small('Stubborn', { poi: 0.1, hp: 0.02 }), { name: 'Winter Stores', fx: { hp: 0.1, def: 0.06 }, text: 'Nothing gets in, nothing runs out' }) },
    ], ties: [['Hammer and Bell', 'hard'], ['Numb, then Loud', 'sure'], ['Break the Line', 'hard']],
    keys: [{ name: 'Rooted Stance', rule: 'rooted', fx: { poi: 0.25, def: 0.15 }, text: 'Hits never interrupt you. You can no longer sprint' }, { name: 'Wardkeeper', rule: 'keeper', text: 'A third of the damage you take is paid from mana while you have any. Mana returns 20% slower' }] },
];

function build(): TreeNode[] {
  const out: TreeNode[] = [], P = (deg: number, r: number, along = 0): [number, number] => { const a = (deg - 90) * Math.PI / 180; return [Math.round(Math.cos(a) * r - Math.sin(a) * along), Math.round(Math.sin(a) * r + Math.cos(a) * along)]; };
  const join = (a: number, b: number) => { out[a].links.push(b); out[b].links.push(a); };
  PLANS.forEach((q, cls) => {
    const weapons = STYLES[cls].weapons, add = (at: [number, number], n: Partial<TreeNode> & { kind: NodeKind; name: string }, ...to: number[]) => { const id = out.length; out.push({ id, cls, x: at[0], y: at[1], fx: {}, links: [], ...n }); for (const o of to) join(id, o); return id; };
    const step = (at: [number, number], a: number, ...to: number[]) => add(at, { kind: 'step', name: ATTRS[a], fx: { ['a' + a]: A } }, ...to), at = (p?: [WeaponId, number]) => p && [weaponAt(p[0]), p[1]] as [number, number];
    const top = (p: Peak): Partial<TreeNode> & { name: string } => ({ name: p.name, ...(p.text ? { text: p.text } : {}), fx: p.fx ?? {}, ...(p.rule ? { rule: p.rule } : {}), ...(p.imbue ? { imbue: at(p.imbue) } : {}), ...(p.wake ? { wake: at(p.wake) } : {}) });
    const cluster = (c: Cluster, from: number, spot: (out: number, side: number) => [number, number]) => { const tag = { ...(c.w ? { w: weaponAt(c.w) } : {}), ...(c.el === undefined ? {} : { el: c.el }) }, a = add(spot(0, 0), { kind: 'small', ...c.first, ...tag }, from), l = add(spot(1, -1), { kind: 'small', ...c.left, ...tag }, a), r = add(spot(1, 1), { kind: 'small', ...c.right, ...tag }, a); return add(spot(2, 0), { kind: 'notable', ...top(c.peak), ...tag }, l, r); };
    const gate = add([0, 0], { kind: 'gate', name: STYLES[cls].name, text: `The ${STYLES[cls].name} style` });
    // The ring round the gate, and the style's own three clusters between the branches.
    const lead = q.arms[0].at[0], ring = [0, 60, 120, 180, 240, 300].map((d, i) => step(P(d, 95), i & 1 ? lead : q.arms[i / 2].at[0], ...(i & 1 ? [] : [gate]))); ring.forEach((n, i) => join(n, ring[(i + 1) % 6]));
    [q.move, q.combo, q.magic].forEach((c, i) => { const d = 60 + i * 120, peak = cluster(c, ring[i * 2 + 1], (o, side) => P(d, 160 + o * 52, side * 32)); if (i < 2) add(P(d, 330), { kind: 'key', ...top(q.keys[i]) }, peak); });
    // One branch for each weapon.
    const far = q.arms.map((b, i) => {
      const d = i * 120, w = weapons[i], a = step(P(d, 170), b.at[1], ring[i * 2]), c = step(P(d, 240), b.at[0], a), e = step(P(d, 420), b.at[1]);
      const peak = cluster(b.arm, c, (o, side) => P(d, 295 + o * 38, side * (o === 1 ? 36 : 0))); join(peak, e);
      const n = WEAPONS[w].name; cluster({ w: WEAPONS[w].id, first: small(`${n} form`, { ['w' + w]: 0.05 }), left: small(`${n} flow`, { ['p' + w]: 0.04 }), right: small(`${n} focus`, { ['w' + w]: 0.05 }), peak: b.lift }, e, (o, side) => P(d, 474 + o * 44, side * 32)); cluster(b.side, a, (o, side) => P(d - 24, 210 + o * 50, side * 30)); return e;
    });
    // Between two branches: one node that ties their weapons together.
    q.ties.forEach(([name, gift], i) => { const j = (i + 1) % 3, d = i * 120, from = weapons[i], to = weapons[j], say = gift === 'hard' ? 'do 50% more' : gift === 'sure' ? 'strike critically' : ['hold the creature', 'set the creature alight', 'chill the creature', 'return health'][gift]; const l = add(P(d + 22, 430), { kind: 'small', ...small(`${WEAPONS[from].name} footwork`, { ['w' + from]: 0.05 }), w: from }, far[i]), l2 = add(P(d + 42, 430), { kind: 'small', ...small('Quick change', { dmg: 0.02, sta: 0.05 }) }, l), r = add(P(d + 98, 430), { kind: 'small', ...small(`${WEAPONS[to].name} footwork`, { ['w' + to]: 0.05 }), w: to }, far[j]), r2 = add(P(d + 78, 430), { kind: 'small', ...small('Quick return', { crit: 0.01, dmg: 0.02 }) }, r); add(P(d + 60, 430), { kind: 'notable', name, fx: { dmg: 0.03 }, link: { from, to, gift }, text: `A third blow or charged attack that lands with the ${WEAPONS[from].name.toLowerCase()} makes your next hit with the ${WEAPONS[to].name.toLowerCase()} within 4 seconds ${say}` }, l2, r2); });
  });
  return out;
}
/** A node is saved by its place in this list. If a tree changes shape, readBuild gives back whatever no longer connects. */
export const TREE: readonly TreeNode[] = build();
export const TREE_R = 610;
/** The gate of a style, and everything in its part of the tree. */
export const gateOf = (cls: number) => GATES[Math.max(0, cls)];
const GATES = STYLES.map((_, i) => TREE.findIndex(n => n.kind === 'gate' && n.cls === i)), TREES = STYLES.map((_, i) => TREE.filter(n => n.cls === i));
export const treeOf = (cls: number): readonly TreeNode[] => TREES[Math.max(0, cls)];

const pct = (n: number) => `${n > 0 ? '+' : '−'}${+(Math.abs(n) * 100).toFixed(1)}%`;
const SAY: Record<string, (n: number) => string> = {
  hp: n => `${pct(n)} health`, mp: n => `+${Math.round(n)} mana`, luck: n => `${pct(n)} luck in finding things`, reg: n => `${pct(n)} mana returning`, def: n => `${pct(n)} defence`, dmg: n => `${pct(n)} weapon damage`, shot: n => `${pct(n)} damage with everything that shoots`, crit: n => `${pct(n)} critical chance`, cdm: n => `${pct(n)} critical damage`, pace: n => `${pct(n)} attack speed`,
  spl: n => `${pct(n)} spell power`, cd: n => `Spells ready ${+(-n * 100).toFixed(1)}% sooner`, cost: n => `${pct(n)} mana cost`, sta: n => `${pct(n)} stamina returning`, block: n => `${pct(n)} stamina for blocking`, dodge: n => `${pct(n)} stamina for dodging`, run: n => `${pct(n)} running speed`, heal: n => `${pct(n)} healing received`, poi: n => `${pct(n)} dazing power`, area: n => `${pct(n)} reach of charged attacks and bursts`, chg: n => `Charged attacks ready ${+(-n * 100).toFixed(1)}% sooner`,
};
/** One effect in words. Every number a player reads comes from the value the rules use. */
export function fxText(k: string, n: number): string { const i = Number(k.slice(1)); if (SAY[k]) return SAY[k](n); if (k[0] === 'a') return `+${n} ${ATTRS[i]}`; if (k[0] === 'e') return `${pct(n)} ${ELEMENTS[i].name} damage`; const w = WEAPONS[i].name.toLowerCase(); return k[0] === 'w' ? `${pct(n)} ${w} damage` : k[0] === 'x' ? `${pct(n)} ${w} damage after your style's move` : k[0] === 'p' ? `${pct(n)} ${w} speed` : `${pct(n)} ${w} critical chance`; }
export const nodeText = (n: TreeNode): string[] => [...Object.entries(n.fx).map(([k, v]) => fxText(k, v)), ...(n.text ? [n.text + '.'] : [])];

// ---- walking the web. `has` is the list of nodes taken. A gate teaches its style and costs a point like any node. Two gates are
// free: the first, which everyone has, and `own`, the style a hero already had before styles could be learned.
export const KEYS_MOST = 2;
export const treePoints = (lv: number, has: readonly number[]) => lv - 1 - has.length;
const isFree = (own: number, gate: number) => gate === GATES[0] || gate === gateOf(own);
/** Does someone know this style? */
export const knows = (own: number, has: readonly number[], style: number) => isFree(own, GATES[style]) || has.includes(GATES[style]);
const keysIn = (has: readonly number[]) => has.reduce((n, i) => n + (TREE[i].kind === 'key' ? 1 : 0), 0);
export const keysFull = (has: readonly number[], id: number) => TREE[id]?.kind === 'key' && !has.includes(id) && keysIn(has) >= KEYS_MOST;
export function canTake(own: number, has: readonly number[], id: number): boolean { const n = TREE[id]; if (!n || has.includes(id) || keysFull(has, id)) return false; return n.kind === 'gate' ? !isFree(own, id) : n.links.some(l => has.includes(l) || TREE[l].kind === 'gate' && isFree(own, l)); }
/** Is everything still connected to a gate that is open? */
export function whole(own: number, has: readonly number[]): boolean { const left = new Set(has), q = STYLES.flatMap((_, i) => knows(own, has, i) ? [GATES[i]] : []); for (const g of q) left.delete(g); while (q.length) for (const l of TREE[q.pop()!].links) if (left.delete(l)) q.push(l); return !left.size; }
/** Shortest way from what is taken to a node, in the order to take it, with the gate first when that is still shut. Empty when there is none. */
export function pathTo(own: number, has: readonly number[], id: number): number[] {
  const to = TREE[id]; if (!to || has.includes(id) || keysFull(has, id)) return []; const gate = GATES[to.cls], open = knows(own, has, to.cls); if (id === gate) return open ? [] : [gate];
  const from = new Map<number, number>(); let q = [gate, ...has.filter(n => TREE[n].cls === to.cls && n !== gate)]; for (const n of q) from.set(n, -1);
  while (q.length && !from.has(id)) { const next: number[] = []; for (const n of q) for (const l of TREE[n].links) if (!from.has(l)) { from.set(l, n); next.push(l); } q = next; }
  const out: number[] = []; for (let n = from.has(id) ? id : -1; n >= 0 && from.get(n)! >= 0; n = from.get(n)!) out.push(n); if (!open) out.push(gate); return out.reverse();
}
