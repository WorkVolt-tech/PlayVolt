// What points can be spent on, in pages that are laid out and shown apart: the six attributes around the adventurer, the magic of the nine elements,
// and twelve classes, each a tree of its own. Every class begins with the adventurer and is as near as any other; no attribute and no magic leads into
// one, and none leads anywhere else. What a node does is data here; statsOf() adds it up and Sim carries out the rules.
import { ATTRS, COMBOS, MOVES, STYLES } from './styles.ts'; import { ELEMENTS, SKILLS, CLASS_ART_ANCHORS, CLASS_ART_NAMES, elementTurn, skillAt } from './skills.ts'; import { WEAPONS, weaponAt, type WeaponId } from './weapons.ts';
/** Numbers a node adds. Shares are written as fractions: 0.08 is 8%. w, p, c and x with a weapon's index: damage, speed and critical chance with it, and damage after the defensive move. e with an element's index: its damage. */
export type Fx = Record<string, number>;
/** Effects that change a rule instead of a number. deft and deep improve one move or one combo, each in its own way. */
export type Rule = 'guard' | 'glean' | 'flurry' | 'heavydraw' | 'lastword' | 'wideshell' | 'vigil' | 'overflow' | 'coils' | 'moths' | 'marked' | 'peal' | 'green' | 'kindled' | 'snap' | 'hungry' | 'breath' | 'stone' | 'hearth' | 'cold' | 'unbroken' | 'fresh' | 'through' | 'hex' | 'twin' | 'open' | 'deft' | 'deep' | 'red' | 'prey'
  /* What the paths teach, and the powers they end in. */ | 'quill' | 'gust' | 'gorge' | 'frenzy' | 'reckless' | 'opening' | 'ledger' | 'finish' | 'feast' | 'corner' | 'beside' | 'sap' | 'weather' | 'thorn' | 'vesper' | 'oath' | 'shine' | 'rally'
  | 'venomedge' | 'smokestep' | 'contract' | 'pointblank' | 'cleanexit' | 'execution' | 'risen' | 'warrior' | 'hellfire' | 'soulreap' | 'abysschains' | 'tithe' | 'legion' | 'lament' | 'company' | 'sighted' | 'ricochet' | 'round' | 'powder' | 'longeye' | 'tusks' | 'chase' | 'feral' | 'molt' | 'longskin' | 'inner' | 'supple' | 'mend' | 'flowing' | 'halfstep' | 'snare' | 'turret' | 'springs' | 'pair' | 'works' | 'march' | 'lull' | 'carry' | 'chorus' | 'refill' | Feat
  | 'glass' | 'thinking' | 'blood' | 'rooted' | 'ghost' | 'sure' | 'gambler' | 'well' | 'avalanche' | 'swarm' | 'keeper' | 'shared' | 'pack';
/** The powers at the end of the paths, in the order events count them. */
export const FEATS = ['refrain', 'undying', 'unseen', 'onehunt', 'grove', 'dawn', 'gravecall', 'quarry', 'skyborn', 'hundred', 'clockwork', 'finale', 'hellgate', 'finalcontract', 'transmutation', 'unbreakable'] as const;
export type Feat = typeof FEATS[number];
/** The three ways a weapon fights, in the order links count them. */
export const FIGHTS = ['strike', 'magic', 'shot'] as const;
export const fightOf = (weapon: number) => FIGHTS.indexOf(WEAPONS[weapon].way);
/** A finishing blow in one way of fighting lifts the next hit in another: harder, or surely critical. */
export interface Link { from: number; to: number; gift: 'hard' | 'sure' }
export type NodeKind = 'gate' | 'step' | 'small' | 'notable' | 'key' | 'spell' | 'feat';
export type Specialization = 'undead' | 'underworld' | 'ninja' | 'hitman' | 'artillerist' | 'alchemist' | 'bloodreaver' | 'juggernaut';
export const SPEC_NAMES: Record<Specialization, string> = { undead: 'Undead Commander', underworld: 'Underworld Caster', ninja: 'Ninja', hitman: 'Hitman', artillerist: 'Artillerist', alchemist: 'Alchemist', bloodreaver: 'Blood Reaver', juggernaut: 'Juggernaut' };
export interface TreeNode { id: number; /** Independent class specialization. */ spec?: Specialization; /** Where in REGIONS it lies, or -1 for the circle in the middle: the start and all magic. */ at: number; /** What a gate teaches: a defensive move, a combo, or in the middle both. */ move?: number; combo?: number; /** The move (deft) or combo (deep) this improves. */ of?: number; /** A gift, by the school it came from. */ gift?: number; x: number; y: number; kind: NodeKind; name: string; fx: Fx; /** Said in words, for rules. */ text?: string; rule?: Rule; /** The finishing blow of this weapon carries this element. */ imbue?: [weapon: number, el: number]; /** After the defensive move, hits with this weapon carry this element. */ wake?: [weapon: number, el: number]; link?: Link; links: number[]; /** Weapon or element it is about. */ w?: number; el?: number; /** The spell or lasting skill learned here, in the order of SKILLS. */ skill?: number; /** How many points it takes. */ max: number }
export interface Region { name: string; text: string; /** Degrees, clockwise from the top. A class has a page to itself and lies along it. */ turn: number }
/** The six branches of the attributes, then the classes. A class has a path of its own; nobody has to choose one, and nobody is held to one. */
export const REGIONS: readonly Region[] = [
  { name: 'Magic', text: 'Spells, mana, and the weapons that carry them.', turn: 330 }, { name: 'Might', text: 'Heavy weapons, big swings, and creatures too dazed to answer.', turn: 270 }, { name: 'Agility', text: 'Speed, light weapons, and never being where the blow lands.', turn: 210 },
  { name: 'Finesse', text: 'Everything that shoots, a sure aim and critical hits.', turn: 150 }, { name: 'Survival', text: 'Health, companions, riding, and more from every find.', turn: 90 }, { name: 'Defense', text: 'Blocking, parrying, and armour that holds.', turn: 30 },
  { name: 'Spellblade', text: 'Weapon and spell together, each setting up the other.', turn: 90 }, { name: 'Berserker', text: 'Blood Reaver thrives on risk and life steal; Juggernaut crushes foes with heavy impacts and relentless fortitude.', turn: 90 }, { name: 'Assassin', text: 'Ninja shadow, venom and elemental blade arts, or Hitman firearm techniques and contracts.', turn: 90 },
  { name: 'Beast Hunter', text: 'You and your companion, one hunt.', turn: 90 }, { name: 'Druid', text: 'The caster the wild answers. It heals, shelters and holds.', turn: 90 }, { name: 'Paladin', text: 'Wards, mercy, and a shield for everyone near.', turn: 90 },
  { name: 'Necromancer', text: 'Raise undead creatures and warriors, or unleash hellfire and the powers of the underworld without summons.', turn: 90 }, { name: 'Deadeye', text: 'Pick one, and do not miss. The shot goes on without you.', turn: 90 }, { name: 'Wildskin', text: 'Three other bodies: one that holds, one that runs, one that flies.', turn: 90 },
  { name: 'Monk', text: 'Every hit gathers something. Then you let it go.', turn: 90 }, { name: 'Artificer', text: 'Artillerist machines and heavy ordnance, or Alchemist concoctions, healing elixirs and volatile reactions.', turn: 90 }, { name: 'Chanter', text: 'Songs that strengthen whoever can hear them, you first.', turn: 90 },
];
export const BRANCHES = 6;
export const ASSASSIN = REGIONS.findIndex(r => r.name === 'Assassin');
export const NECROMANCER = REGIONS.findIndex(r => r.name === 'Necromancer');
export const BERSERKER = REGIONS.findIndex(r => r.name === 'Berserker');
export const ARTIFICER = REGIONS.findIndex(r => r.name === 'Artificer');
/** How far the circle in the middle reaches. */
export const RIM = 440;
/** How many classes there are, and where each one's page lies: far from everything else, so nothing on it is ever near something of another page. */
export const CLASS_COUNT = REGIONS.length - BRANCHES;
export const dualClass = (at: number) => at === NECROMANCER || at === ASSASSIN || at === ARTIFICER || at === BERSERKER;
const FAR = 6000;
export const pageAt = (at: number) => at < BRANCHES ? 0 : FAR * (at - BRANCHES + 1);

const A = 8;                                                   // what one step on a path gives
/** Small nodes can be taken three times. The second and third time each add two fifths of the first. */
export const RANKS = 3, rankWorth = (r: number) => r < 1 ? 0 : 1 + (r - 1) * 0.4;
type Part = { fx: Fx; name: string }; type Peak = { name: string; text?: string; fx?: Fx; rule?: Rule; imbue?: [WeaponId, number]; wake?: [WeaponId, number] };
/** Two or three small nodes and what they lead to. */
interface Cluster { el?: number; parts: Part[]; peak: Peak }
interface Arm { w: WeaponId; peak: Peak; lift: Peak }
const small = (name: string, fx: Fx): Part => ({ name, fx });
const lot = (peak: Peak, ...parts: Part[]): Cluster => ({ parts, peak });
const carry = (name: string, id: WeaponId, el: number, what: string): Peak => ({ name, imbue: [id, el], text: `The third blow and the charged attack ${what}` });
/** After the defensive move, a weapon hits harder, or its hits carry an element. */
const lift = (id: WeaponId, name: string, el?: number, text?: string): Peak => ({ name, fx: { ['x' + weaponAt(id)]: el === undefined ? 0.35 : 0.15 }, ...(el === undefined ? {} : { wake: [id, el], text }) });
const arm = (w: WeaponId, peak: Peak, up: Peak): Arm => ({ w, peak, lift: up });
const HOLDS = 'are Verdant, and hold creatures briefly', BURNS = 'are Ember, and set creatures alight', CHILLS = 'are Rime, and slow and chill creatures', DRINKS = 'are Gloam, and return 8% of their damage as health';
interface Branch { /** Attributes its path gives, from the middle outwards. */ way: [number, number, number, number, number]; /** Defensive moves learned beside its first step, each with what makes it better. */ moves: [move: number, deft: Peak][]; /** The combo learned further in, and what makes it better. */ combo?: [combo: number, deep: Peak]; /** Something that always works once taken. */ gift?: [school: number, Peak]; near: Cluster; /** Four corners: left and right of the third step, then of the fourth. */ corners: [Arm | Cluster, Arm | Cluster, Arm | Cluster, Arm | Cluster]; far: Cluster; keys: [Peak, Peak] }
/** The path of a class. Every one has the same shape: four steps, four corners of two small nodes and a notable, two notables of its own, a link, and the power at its end. */
interface Path { /** Attributes its steps give. */ way: [number, number, number, number]; heart: Part; near: [Cluster, Cluster]; far: [Cluster, Cluster]; /** One beside the way, one on it. */ deeds: [Peak, Peak]; tie: [name: string, from: number, to: number, gift: Link['gift']]; ends: [Part, Part]; power: Peak }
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
    keys: [{ name: 'Glass Edge', rule: 'glass', fx: { dmg: 0.35, cdm: 0.1, hp: -0.25 }, text: 'You have chosen to end fights early' }, { name: 'Avalanche', rule: 'avalanche', text: 'Charged attacks do 40% more damage. Ordinary blows do 15% less' }] },
  { way: [1, 1, 3, 1, 3], moves: [[2, { name: 'Warm Air', fx: { dodge: -0.08 }, text: 'Gliding uses half as much stamina' }], [4, { name: 'Loose Laces', fx: { dodge: -0.05 }, text: 'Creatures you slide through are also slowed for 3 seconds, and dazed sooner' }]], combo: [2, { name: 'Rhythm of the Air', fx: { dmg: 0.04 }, text: 'Going from ground to air, or back, brings your spells back half a second sooner' }], gift: [4, { name: 'Light Feet', fx: { dodge: -0.25 } }],
    near: lot({ name: 'Leaf on the Wind', fx: { dodge: -0.15, run: 0.04, sta: 0.1 }, text: 'Hard to catch, harder to corner' }, small('Loose limbs', { sta: 0.1, pace: 0.03 }), small('Quick feet', { dodge: -0.1, dmg: 0.03 })),
    corners: [arm('knives', carry('Duskfang', 'knives', 3, DRINKS), lift('knives', 'From Below')), arm('pistol', carry('Powder Burn', 'pistol', 1, BURNS), lift('pistol', 'Quick Answer')),
      arm('gauntlets', { name: 'Flurry', rule: 'flurry', text: 'Every punch that lands brings your spells back 0.15 seconds sooner' }, lift('gauntlets', 'Hand of the Forge', 1, 'After your defensive move, gauntlet hits also set creatures alight')), arm('whip', { name: 'Long Coils', rule: 'coils', text: 'Finishing blows with the whip drag creatures towards you' }, lift('whip', 'Coil Snare', 0, 'After your defensive move, whip hits also hold creatures briefly'))],
    far: lot({ name: 'Out of Reach', fx: { pace: 0.08, run: 0.03, sta: 0.1 }, text: 'Always one step to the left of trouble' }, small('Light touch', { pace: 0.05 }), small('Lighter coat', { dodge: -0.08, dmg: 0.04 })),
    keys: [{ name: 'Ghost Step', rule: 'ghost', text: 'Nothing can touch you for as long as you are in the air. Blocking costs twice the stamina' }, { name: 'Swarm of Cuts', rule: 'swarm', fx: { pace: 0.18, dmg: -0.15 }, text: 'More, sooner, smaller: your attacks can become quicker than anything else allows' }] },
  { way: [1, 3, 1, 3, 1], moves: [[3, { name: 'Shattered Glass', text: 'Your image bursts when it fades, with the element of your last spell' }]], combo: [4, { name: 'Encore', fx: { cdm: 0.1 }, text: 'While Patter is at its height, hits are critical 12% more often' }], gift: [2, { name: 'Long Eye', fx: { fly: 0.2 } }],
    near: lot({ name: 'Through and Through', rule: 'through', fx: { shot: 0.05 }, text: 'Arrows, bolts and bullets pass through one more creature' }, small('Clean string', { shot: 0.05 }), small('Follow through', { shot: 0.04, crit: 0.01 })),
    corners: [arm('bow', carry('Living Wood', 'bow', 0, HOLDS), lift('bow', 'Hawk Stoop')), arm('crossbow', { name: 'Heavy Draw', rule: 'heavydraw', text: 'Bolts daze creatures 40% faster, and do 20% more to dazed ones' }, lift('crossbow', 'Kneeling Shot')),
      arm('rifle', carry('Cold Barrel', 'rifle', 2, CHILLS), lift('rifle', 'Between Breaths')), arm('revolver', { name: 'Last Word', rule: 'lastword', text: 'Revolver shots do 30% more to creatures below 35% health' }, lift('revolver', 'Shot From the Hip'))],
    far: lot({ name: 'Lucky Streak', fx: { crit: 0.04, cdm: 0.12 }, text: 'It is not luck if it keeps happening' }, small('Keen', { crit: 0.03 }), small('Cruel', { cdm: 0.1 })),
    keys: [{ name: 'Steady Hand', rule: 'sure', text: 'Weapons never strike critically. Every hit carries what your critical hits would have added, and 10% more' }, { name: "Gambler's Edge", rule: 'gambler', fx: { crit: 0.1, cdm: 0.22 }, text: 'Hits that are not critical do 25% less damage' }] },
  { way: [4, 1, 4, 2, 4], moves: [[6, { name: 'Rolling Start', fx: { dodge: -0.06 }, text: 'A blow struck out of a roll gives back the stamina the roll cost' }]], combo: [0, { name: 'Tapestry', fx: { dmg: 0.04 }, text: 'Every change of weapon in the middle of a combo returns 6 mana' }],
    near: lot({ name: 'Hearthblood', rule: 'hearth', fx: { hp: 0.08 }, text: 'Out of a fight, health returns twice as fast and starts sooner' }, small('Sturdy', { hp: 0.05 }), small('Good meals', { heal: 0.12, hp: 0.03 })),
    corners: [arm('spear', carry('Thornpoint', 'spear', 0, HOLDS), lift('spear', 'Falling Star')), arm('scythe', { name: 'Gleaner', rule: 'glean', text: 'Defeating a creature with the scythe returns 12 mana' }, lift('scythe', 'Behind the Curtain')),
      lot({ name: 'One of Us', fx: { pet: 0.18, pdf: -0.12 }, text: 'It would do the same for you' }, small('Shared meals', { pdf: -0.1 }), small('Taught to bite', { pet: 0.12 })), lot({ name: 'The Long Way Round', fx: { ride: 0.1, run: 0.03, tame: 0.05 }, text: 'You know who will carry you, and how far' }, small('Easy in the saddle', { ride: 0.06 }), small('Soft voice', { tame: 0.05 }))],
    far: lot({ name: 'Nothing Wasted', fx: { find: 0.25, luck: 0.15 }, text: 'There is a use for all of it' }, small('Sharp eyes', { find: 0.15 }), small('Deep pockets', { find: 0.1, hp: 0.04 })),
    keys: [{ name: 'Shared Flame', rule: 'shared', fx: { heal: 0.4, dmg: -0.08 }, text: 'Healing you receive also reaches friends within 6 tiles' }, { name: 'First of the Pack', rule: 'pack', fx: { pet: 0.8, pdf: -0.4, dmg: -0.15 }, text: 'Your companion leads and you follow' }] },
  { way: [4, 0, 4, 2, 4], moves: [[1, { name: 'Furnace Door', fx: { def: 0.04 }, text: 'A parry sets everything close to you alight' }]], combo: [5, { name: 'Slow Exhale', fx: { hp: 0.04 }, text: 'Every hit you block gives back 3% of your health' }], gift: [5, { name: 'Bulwark', fx: { block: -0.3, hurt: -0.05 } }],
    near: lot({ name: 'Unbroken', rule: 'unbroken', fx: { block: -0.15 }, text: 'Parrying is easier: the moment for it lasts longer still' }, small('Braced', { block: -0.1 }), small('Plated', { def: 0.1 })),
    corners: [arm('sword', { name: 'Ready Guard', rule: 'guard', text: 'Blocking or parrying makes your next sword hit within 1.5 seconds critical' }, lift('sword', 'Up and Under')), arm('bell', { name: 'Double Peal', rule: 'peal', text: 'The finishing toll rings a second time, at 60% of its strength' }, lift('bell', 'Resonant Frost', 2, 'After your defensive move, battle bell hits also slow and chill creatures')),
      arm('repeater', carry('Red Barrel', 'repeater', 1, BURNS), lift('repeater', 'Behind the Wall')), lot({ name: 'Standing Stone', rule: 'stone', fx: { hp: 0.05 }, text: 'You take 15% less damage while attacking or charging' }, small('Rough hide', { def: 0.09 }), small('Slow pulse', { hp: 0.05 }))],
    far: lot({ name: 'Winter Stores', fx: { hp: 0.1, def: 0.08 }, text: 'Nothing gets in, nothing runs out' }, small('Deep stores', { hp: 0.05 }), small('Heavy plate', { def: 0.09 })),
    keys: [{ name: 'Rooted Stance', rule: 'rooted', fx: { poi: 0.25, def: 0.15 }, text: 'Hits never interrupt you. You can no longer sprint' }, { name: 'Wardkeeper', rule: 'keeper', text: 'A third of the damage you take is paid from mana while you have any. Mana returns 20% slower' }] },
];
const PATHS: readonly Path[] = [
  { way: [2, 0, 2, 0], heart: small('Drill and prayer', { dmg: 0.03, spl: 0.04 }),
    near: [lot({ name: 'Blade and Breath', rule: 'breath', fx: { spl: 0.04 }, text: 'After casting a spell, weapons do 15% more damage for 4 seconds' }, small('Even hand', { dmg: 0.04, spl: 0.02 }), small('Clear voice', { spl: 0.07 })), lot({ name: 'Written in Motion', rule: 'quill', fx: { spl: 0.03 }, text: 'Every weapon hit brings your spells back 0.1 seconds sooner' }, small('Short strokes', { pace: 0.03, dmg: 0.02 }), small('Margin of error', { cd: -0.04 }))],
    far: [lot({ name: 'Ink on Steel', fx: { spl: 0.07, dmg: 0.03, cost: -0.05 }, text: 'Words keep an edge too' }, small('Etched grip', { dmg: 0.03, cost: -0.04 }), small('Long sentence', { spl: 0.05, mp: 8 })), lot({ name: 'Turned Page', rule: 'gust', fx: { sta: 0.1 }, text: 'Casting a spell gives back 15 stamina' }, small('Light reading', { sta: 0.08, spl: 0.03 }), small('Quick study', { pace: 0.03, cd: -0.03 }))],
    deeds: [{ name: 'Well Read', fx: { spl: 0.06, dmg: 0.03 }, text: 'You know how this ends' }, { name: 'Thinking Blade', rule: 'thinking', text: "Mind takes the place of both of a weapon's attributes, for every weapon" }], tie: ['Cut, then Kindle', 0, 1, 'sure'],
    ends: [small('Second draft', { spl: 0.05, dmg: 0.02 }), small('Fair copy', { dmg: 0.02, mp: 8 })], power: { name: 'The Sentence Finished', rule: 'refrain', text: 'A third blow or charged attack casts your last spell again, for nothing. Once every 6 seconds' } },
  { way: [0, 1, 0, 4], heart: small('Rolled sleeves', { dmg: 0.04 }),
    near: [lot({ name: 'Red Weather', rule: 'red', fx: { hp: 0.04 }, text: 'Below half health, weapons do 25% more damage' }, small('Old scars', { hp: 0.05, dmg: 0.02 }), small('No mercy', { cdm: 0.1 })), lot({ name: "Hunter's Change", rule: 'fresh', fx: { dmg: 0.04 }, text: 'After changing weapons, your next hit within 2 seconds does 40% more damage' }, small('Ready straps', { pace: 0.04 }), small('Practised hands', { dmg: 0.05 }))],
    far: [lot({ name: 'Loud Heart', rule: 'frenzy', fx: { hp: 0.03 }, text: 'Every hit adds 3% weapon damage, up to 24%. It fades when you have not hit anything for 3 seconds' }, small('No pause', { pace: 0.04 }), small('Long swing', { dmg: 0.03, area: 0.04 })), lot({ name: 'Taken Back', rule: 'gorge', fx: { hp: 0.04 }, text: 'Defeating a creature returns 5% of your health' }, small('Thick skin', { hp: 0.05 }), small('Rough joy', { dmg: 0.02, heal: 0.06 }))],
    deeds: [{ name: 'Scar Tissue', fx: { hp: 0.06, hurt: -0.03 }, text: 'It has been hit there before' }, { name: 'Never Mind the Blood', rule: 'reckless', fx: { heal: 0.06 }, text: 'Below half health, hitting with a weapon returns 2% of your health' }], tie: ['Stand Clear', 0, 2, 'hard'],
    ends: [small('Head down', { dmg: 0.03, cdm: 0.04 }), small('Still standing', { hp: 0.05, dmg: 0.02 })], power: { name: 'Undying Rage', rule: 'undying', text: 'A blow that would fell you leaves you at 1 health. For the next 6 seconds nothing can fell you, and weapons do 50% more damage. Once every 90 seconds' } },
  { way: [3, 3, 1, 3], heart: small('Quiet boots', { crit: 0.02, run: 0.02 }),
    near: [lot({ name: 'Hexblade', rule: 'hex', fx: { dmg: 0.03 }, text: 'Weapons do 18% more to creatures that burn, or are slowed, held or frozen' }, small('Bad omens', { spl: 0.04, dmg: 0.03 }), small('Evil eye', { crit: 0.03 })), lot({ name: 'First Word', rule: 'opening', fx: { crit: 0.02 }, text: 'Weapons do 50% more to a creature that has not been hurt yet' }, small('Held breath, held still', { crit: 0.02, dmg: 0.02 }), small('Patient hands', { cdm: 0.1 }))],
    far: [lot({ name: 'Soft Landing', fx: { dodge: -0.12, run: 0.04, crit: 0.02 }, text: 'Not a leaf moved' }, small('Ash on the soles', { dodge: -0.08, run: 0.01 }), small('Narrow shoulders', { hurt: -0.03 })), lot({ name: 'Nobody Noticed', rule: 'ledger', fx: { cdm: 0.06 }, text: 'Defeating a creature brings your spells back 2 seconds sooner and returns 20 stamina' }, small('Quick exit', { run: 0.03, pace: 0.02 }), small('Clean cut', { crit: 0.02, cdm: 0.05 }))],
    deeds: [{ name: 'Cold Nerve', fx: { crit: 0.03, cdm: 0.08 }, text: 'The hand does not shake' }, { name: 'Last Light', rule: 'finish', fx: { cdm: 0.05 }, text: 'Weapons do 25% more to creatures below 30% health' }], tie: ['After the Smoke', 2, 0, 'sure'],
    ends: [small('Two doors out', { dmg: 0.02, run: 0.02 }), small('No witnesses', { crit: 0.02, cdm: 0.05 })], power: { name: 'Nobody There', rule: 'unseen', text: 'Defeating a creature hides you for 3 seconds: the others lose sight of you, and your next weapon hit is critical and does double damage. Once every 10 seconds' } },
  { way: [1, 4, 1, 4], heart: small('Reading tracks', { shot: 0.03, pet: 0.05 }),
    near: [lot({ name: 'Same Prey', rule: 'prey', fx: { pet: 0.08 }, text: 'You do 15% more to a creature your companion hit in the last 3 seconds' }, small('Downwind', { dmg: 0.04 }), small('Whistle', { pet: 0.1 })), lot({ name: 'Known to Them', fx: { tame: 0.1, pdf: -0.12, pet: 0.08 }, text: 'They can tell' }, small('Open palm', { tame: 0.05 }), small('Thick fur', { pdf: -0.1 }))],
    far: [lot({ name: 'Both Ends of the Path', rule: 'corner', fx: { pet: 0.05 }, text: 'Your companion does 30% more to the creature you hit last' }, small('Flanking', { pet: 0.08, dmg: 0.02 }), small('Long walk', { run: 0.03, sta: 0.08 })), lot({ name: 'Shared Kill', rule: 'feast', fx: { pdf: -0.05 }, text: 'When either of you defeats a creature, your companion regains 15% health and you 3%' }, small('Hand signals', { pet: 0.1 }), small('Old bandages', { pdf: -0.08, heal: 0.05 }))],
    deeds: [{ name: 'Good Company', fx: { pet: 0.1, hp: 0.04 }, text: 'Neither of you says much' }, { name: 'Between You and It', rule: 'beside', fx: { pet: 0.06 }, text: 'While your companion stands, you take 10% less damage' }], tie: ['Lit Target', 1, 2, 'hard'],
    ends: [small('Fresh trail', { dmg: 0.03, pet: 0.04 }), small('Half a word', { pet: 0.1 })], power: { name: 'One Hunt', rule: 'onehunt', text: 'A third blow or charged attack calls your companion: it leaps at the same creature and strikes three times as hard. Once every 3 seconds' } },
  { way: [4, 2, 4, 2], heart: small('Quiet strength', { def: 0.05, reg: 0.05 }),
    near: [lot({ name: 'Turning Weather', rule: 'weather', fx: { spl: 0.04 }, text: 'A spell does 20% more if your last one was of another element' }, small('Wind shift', { spl: 0.06 }), small('Two skies', { cd: -0.04, spl: 0.02 })), lot({ name: 'Still Water', fx: { mp: 25, reg: 0.25 }, text: 'There is always a little more' }, small('Brimful', { mp: 18 }), small('Night air', { reg: 0.14 }))],
    far: [lot({ name: 'Rising Sap', rule: 'sap', fx: { heal: 0.08 }, text: 'Casting a spell returns 3% of your health' }, small('Rain on leaves', { heal: 0.1, reg: 0.05 }), small('Old seeds', { hp: 0.04, spl: 0.03 })), lot({ name: 'Deep Shade', fx: { hp: 0.08, def: 0.06 }, text: 'Come in out of the sun' }, small('Bark', { def: 0.08 }), small('Shelter', { hp: 0.05 }))],
    deeds: [{ name: 'Fed by Rain', fx: { heal: 0.12, reg: 0.1 }, text: 'It was going to rain anyway' }, { name: 'Leave It Alone', rule: 'thorn', fx: { def: 0.05 }, text: 'A creature that hurts you from close by takes 60% of your attack' }], tie: ['Pinned, then Named', 2, 1, 'sure'],
    ends: [small('Long summer', { spl: 0.05, hp: 0.02 }), small('Deep soil', { hp: 0.04, heal: 0.05 })], power: { name: 'Where You Stand, It Grows', rule: 'grove', text: 'Casting a spell grows a grove around you for 9 seconds. In it you and your friends regain 2% health a second, creatures are slowed, and you do 15% more damage to them. Once every 15 seconds' } },
  { way: [4, 2, 4, 2], heart: small('Clear conscience', { def: 0.04, spl: 0.03 }),
    near: [lot({ name: 'Answering Shell', rule: 'cold', fx: { def: 0.08 }, text: 'Parrying gives you a ward worth 12% of your health' }, small('Good iron', { def: 0.08 }), small('Firm grip', { block: -0.1, def: 0.03 })), lot({ name: 'Bright Edge', rule: 'shine', fx: { spl: 0.04 }, text: 'While a ward holds, weapons do 20% more damage' }, small('Polished', { dmg: 0.03, def: 0.02 }), small('Lasting light', { spl: 0.04, hp: 0.03 }))],
    far: [lot({ name: 'Patient Bell', rule: 'vesper', fx: { block: -0.08 }, text: 'Every hit you block or parry brings your spells back half a second sooner' }, small('Quiet hands', { cd: -0.04 }), small('Steady breath', { block: -0.06, reg: 0.05 })), lot({ name: 'Stand Behind Me', rule: 'oath', fx: { hp: 0.04 }, text: 'You and your friends within 6 tiles take 8% less damage' }, small('Wide stance', { def: 0.08 }), small('Raised voice', { hp: 0.04, spl: 0.02 }))],
    deeds: [{ name: 'Kept Promise', fx: { def: 0.06, heal: 0.1 }, text: 'You said you would' }, { name: 'Last One Standing', rule: 'rally', fx: { def: 0.05 }, text: 'Below 30% health you take 20% less damage' }], tie: ['Numb, then Loud', 1, 0, 'hard'],
    ends: [small('Good example', { def: 0.05, dmg: 0.02 }), small('Evening watch', { hp: 0.04, spl: 0.03 })], power: { name: 'Answer in Light', rule: 'dawn', text: 'Blocking or parrying bursts into light: it strikes everything near for 250% of your attack, and returns 8% health to you and your friends. Once every 5 seconds' } },
  { way: [2, 4, 2, 4], heart: small('Cold hands', { spl: 0.03, dmg: 0.03 }),
    near: [lot({ name: 'Raise the Dead', rule: 'risen', fx: { dmg: 0.02 }, text: 'A creature you defeat rises as a spirit and fights beside you for 12 seconds. Two at a time' }, small('Soft ground', { dmg: 0.03, spl: 0.02 }), small('Names on stones', { mp: 10, spl: 0.02 })), lot({ name: 'Undead Soul Tithe', rule: 'tithe', fx: { heal: 0.05 }, text: 'Every hit by one of your spirits returns 1% of your health' }, small('Little to lose', { hp: 0.04 }), small('Borrowed warmth', { heal: 0.08, hp: 0.02 }))],
    far: [lot({ name: 'Undead Legion', rule: 'legion', fx: { mp: 10 }, text: 'Three spirits can walk with you, and each stays 6 seconds longer' }, small('Long table', { mp: 10, reg: 0.05 }), small('Spare chairs', { dmg: 0.03, hp: 0.02 })), lot({ name: 'Death Burst', rule: 'lament', fx: { area: 0.05 }, text: 'A spirit that fades bursts, for 120% of your attack' }, small('Wide sleeves', { area: 0.05, spl: 0.02 }), small('Last words', { spl: 0.05 }))],
    deeds: [{ name: 'Old Friends', fx: { spl: 0.05, dmg: 0.04 }, text: 'They remember you kindly, mostly' }, { name: 'Deathbound Commander', rule: 'company', fx: { hp: 0.03 }, text: 'While a spirit is with you, everything you do hits 12% harder' }], tie: ['Cut Down, Called Up', 0, 1, 'hard'],
    ends: [small('Lit candle', { spl: 0.04, dmg: 0.02 }), small('No hurry', { hp: 0.05 })], power: { name: 'Army of the Dead', rule: 'gravecall', text: 'A third blow or charged attack in a fight raises three undead sword warriors from the ground for 12 seconds, even without corpses. Once every 20 seconds. Undead Legion extends their duration' } },
  { way: [1, 3, 1, 3], heart: small('Dry powder', { shot: 0.02, crit: 0.005 }),
    near: [lot({ name: 'Same Hole Twice', rule: 'sighted', fx: { dmg: 0.03 }, text: 'Every hit in a row on the same creature does 4% more, up to 24%' }, small('One eye shut', { crit: 0.02, dmg: 0.02 }), small('Steady elbow', { shot: 0.02, sta: 0.06 })), lot({ name: 'Off the Wall', rule: 'ricochet', fx: { fly: 0.05 }, text: 'Every third shot that hits flies on to another creature nearby, for 60% of its damage' }, small('Good angles', { shot: 0.02, fly: 0.05 }), small('Clean barrel', { pace: 0.03, dmg: 0.02 }))],
    far: [lot({ name: 'Next Round', rule: 'round', fx: { pace: 0.03 }, text: 'Defeating a creature loads a counter shot, and your next shot within 3 seconds does double damage' }, small('Quick fingers', { pace: 0.04 }), small('Full belt', { dmg: 0.03, sta: 0.05 })), lot({ name: 'Too Much Powder', rule: 'powder', fx: { area: 0.06 }, text: 'Every sixth shot that hits explodes, for 80% of your attack on everything near' }, small('Short fuse', { area: 0.05, dmg: 0.02 }), small('Long recoil', { poi: 0.1 }))],
    deeds: [{ name: 'No Wasted Lead', fx: { crit: 0.02, cdm: 0.1 }, text: 'It costs money' }, { name: 'Across the Field', rule: 'longeye', fx: { fly: 0.08 }, text: 'Weapons do 20% more to creatures more than 5 tiles away' }], tie: ['Shot, then Steel', 2, 0, 'hard'],
    ends: [small('Cold coffee', { cdm: 0.06, dmg: 0.02 }), small('High ground', { shot: 0.02, hp: 0.03 })], power: { name: 'Nothing Personal', rule: 'quarry', text: 'A third blow or charged attack picks out the creature it hits: for 6 seconds every hit of yours on it is critical. Once every 15 seconds, or as soon as it falls' } },
  { way: [4, 1, 0, 4], heart: small('Rough palms', { dmg: 0.03, run: 0.01 }),
    near: [lot({ name: 'Tusks', rule: 'tusks', fx: { hp: 0.04 }, text: 'A third blow or charged attack in a fight turns you into a heavy beast for 6 seconds: you take 20% less damage, daze creatures half as soon again, and nothing interrupts you. Once every 12 seconds' }, small('Broad back', { hp: 0.05 }), small('Low growl', { poi: 0.1, dmg: 0.02 })), lot({ name: 'Four Good Legs', rule: 'chase', fx: { run: 0.02 }, text: 'Defeating a creature turns you into a swift hunter for 6 seconds: you run 20% faster and weapons do 15% more damage. Once every 10 seconds' }, small('Long stride', { run: 0.02, sta: 0.06 }), small('Sharp teeth', { dmg: 0.05 }))],
    far: [lot({ name: 'Warm Blood', rule: 'feral', fx: { hp: 0.03 }, text: 'In another shape, every hit returns 1% of your health' }, small('Winter coat', { def: 0.06, hp: 0.02 }), small('Big appetite', { heal: 0.1 })), lot({ name: 'Shed Skin', rule: 'molt', fx: { dodge: -0.06 }, text: 'Every change of shape returns 20 stamina and brings your spells back 2 seconds sooner' }, small('Loose fur', { dodge: -0.07 }), small('New leaves', { cd: -0.04 }))],
    deeds: [{ name: 'Good Nose', fx: { crit: 0.02, hp: 0.05 }, text: 'Rain by evening, and something by the river' }, { name: 'Slow to Change Back', rule: 'longskin', fx: { dmg: 0.03 }, text: 'Every shape lasts half as long again' }], tie: ['Bite, then Howl', 0, 1, 'sure'],
    ends: [small('Claw marks', { dmg: 0.03, cdm: 0.04 }), small('Den', { hp: 0.05 })], power: { name: 'Gone Up', rule: 'skyborn', text: 'Your defensive move in a fight lifts you as a great bird for 4 seconds: you fly faster than you run, nothing on the ground can touch you, and landing strikes everything near for 250% of your attack. Once every 20 seconds' } },
  { way: [1, 2, 1, 4], heart: small('Morning practice', { pace: 0.03, sta: 0.03 }),
    near: [lot({ name: 'Open Hand', rule: 'inner', fx: { dmg: 0.02 }, text: 'Every hit gathers a point of energy, up to ten. At ten, your next third blow or charged attack lets it all out: everything near takes 180% of your attack' }, small('Loose shoulders', { pace: 0.03, dmg: 0.02 }), small('Bare feet', { run: 0.02, sta: 0.06 })), lot({ name: 'Bend, Not Break', rule: 'supple', fx: { hp: 0.03 }, text: 'You take 1.5% less damage for every point of energy, which hits gather, up to ten' }, small('Slow breath', { hp: 0.04, sta: 0.04 }), small('Soft knees', { dodge: -0.07 }))],
    far: [lot({ name: 'Breathe Out', rule: 'mend', fx: { heal: 0.06 }, text: 'Letting energy out returns 6% of your health and 20 stamina' }, small('Warm tea', { heal: 0.08, hp: 0.02 }), small('Long stairs', { sta: 0.1 })), lot({ name: 'Everything Moves', rule: 'flowing', fx: { pace: 0.02 }, text: 'Weapons do 2% more damage for every point of energy' }, small('No wasted step', { dodge: -0.05, pace: 0.02 }), small('Short reach', { dmg: 0.05 }))],
    deeds: [{ name: 'Empty Cup', fx: { pace: 0.03, sta: 0.1 }, text: 'There is room in it' }, { name: 'Half a Step', rule: 'halfstep', fx: { dodge: -0.05 }, text: 'Your defensive move in a fight gathers 3 points of energy' }], tie: ['Fist, then Flame', 0, 1, 'hard'],
    ends: [small('Ten thousand times', { dmg: 0.03, pace: 0.02 }), small('Quiet room', { hp: 0.03, reg: 0.06 })], power: { name: 'And Again', rule: 'hundred', text: 'A third blow or charged attack in a fight opens your hands: for 5 seconds every hit lands a second time, at half its strength. Once every 20 seconds' } },
  { way: [3, 2, 3, 2], heart: small('Small screws', { dmg: 0.02, crit: 0.01 }),
    near: [lot({ name: 'Mind the Step', rule: 'snare', fx: { dodge: -0.04 }, text: 'Your defensive move in a fight leaves a trap behind. The first creature to step on it takes 120% of your attack and is held for a second. Three at a time' }, small('Light tools', { dodge: -0.06, dmg: 0.01 }), small('Oiled hinges', { pace: 0.03 })), lot({ name: 'Wind It Up', rule: 'turret', fx: { dmg: 0.02 }, text: 'A third blow or charged attack in a fight sets up a turret for 10 seconds, which shoots at whatever is near for 35% of your attack. Once every 12 seconds' }, small('Good brass', { dmg: 0.03, def: 0.02 }), small('Fine teeth', { crit: 0.02, dmg: 0.02 }))],
    far: [lot({ name: 'Bigger Springs', rule: 'springs', fx: { area: 0.05 }, text: 'Traps burst nearly twice as wide, and slow what they hit for 3 seconds' }, small('Tighter coils', { area: 0.05, poi: 0.04 }), small('More wire', { poi: 0.08, dmg: 0.02 })), lot({ name: 'A Pair of Them', rule: 'pair', fx: { cd: -0.03 }, text: 'Two turrets can stand at once, and the next is ready in 6 seconds' }, small('Second drawing', { cd: -0.04 }), small('Spare parts', { find: 0.06, dmg: 0.03 }))],
    deeds: [{ name: 'Measured Twice', fx: { crit: 0.03, dmg: 0.03 }, text: 'Cut once' }, { name: 'Behind the Works', rule: 'works', fx: { def: 0.05 }, text: 'Within 5 tiles of one of your machines you take 12% less damage' }], tie: ['Hammer, then Trigger', 0, 2, 'sure'],
    ends: [small('Sharper bits', { dmg: 0.03, cdm: 0.04 }), small('Thick apron', { hp: 0.04, def: 0.02 })], power: { name: 'The Little Helper', rule: 'clockwork', text: 'A third blow or charged attack in a fight winds up a flying helper: for 12 seconds it follows you and shoots for 45% of your attack. Once every 24 seconds' } },
  { way: [2, 4, 2, 1], heart: small('Warming up', { reg: 0.05, spl: 0.02 }),
    near: [lot({ name: 'Marching Song', rule: 'march', fx: { dmg: 0.02 }, text: 'A third blow or charged attack in a fight starts a song for 6 seconds: you and your friends within 6 tiles do 10% more damage' }, small('Stamping feet', { dmg: 0.04 }), small('Loud chorus', { dmg: 0.02, sta: 0.06 })), lot({ name: 'Quiet Song', rule: 'lull', fx: { heal: 0.05 }, text: 'Casting a spell starts a song for 6 seconds: you and your friends within 6 tiles regain 1% health a second' }, small('Hummed tune', { heal: 0.08, reg: 0.03 }), small('Soft voice, far off', { hp: 0.04 }))],
    far: [lot({ name: 'Carries Far', rule: 'carry', fx: { mp: 10 }, text: 'Your songs reach 9 tiles and last 9 seconds' }, small('Deep breath', { mp: 10, spl: 0.03 }), small('Open valley', { reg: 0.1 })), lot({ name: 'Arm in Arm', rule: 'chorus', fx: { def: 0.04 }, text: 'Everyone who hears your songs takes 8% less damage' }, small('Linked elbows', { def: 0.06 }), small('Full hall', { hp: 0.04, heal: 0.03 }))],
    deeds: [{ name: 'Full Lungs', fx: { spl: 0.05, hp: 0.04 }, text: 'They heard it across the bay' }, { name: 'Everyone Knows This One', rule: 'refill', fx: { spl: 0.03 }, text: 'Everyone who hears your songs regains 3 mana a second' }], tie: ['Drum, then Choir', 0, 1, 'hard'],
    ends: [small('Second verse, louder', { dmg: 0.03, spl: 0.02 }), small('Good company, good song', { hp: 0.04, reg: 0.04 })], power: { name: 'The Last Note', rule: 'finale', text: 'A third blow or charged attack in a fight ends in one great note: it strikes everything near for 200% of your attack, returns 10% health to you and your friends, and fallen friends within 6 tiles get up again. Once every 30 seconds' } },
];
/** What weapons gain from each element, beside its magic. Nobody has to have a path for it. */
const STUDIES: readonly Peak[] = [
  { name: 'Green Blood', rule: 'green', fx: { heal: 0.25 }, text: 'Weapon hits on creatures held by roots return 1% of your health' }, { name: 'Kindled Blade', rule: 'kindled', text: 'Weapon hits on burning creatures do 15% more damage' },
  { name: 'Cold Snap', rule: 'snap', text: 'Weapon hits on frozen creatures are always critical' }, { name: 'Hungry Hands', rule: 'hungry', text: 'Critical weapon hits bring your spells back 0.4 seconds sooner' },
  { name: 'Windswept', fx: { pace: 0.04, run: 0.03 }, text: 'Faster movement and weapon attacks' }, { name: 'Cragbound', fx: { poi: 0.12, def: 0.05 }, text: 'Stronger staggering and defense' },
  { name: 'Flowing Water', fx: { heal: 0.12, reg: 0.08 }, text: 'Healing and mana recovery' }, { name: 'Light Within', fx: { spl: 0.06, hp: 0.04 }, text: 'Stronger spells and more health' },
  { name: 'Venom Edge', rule: 'venomedge', text: 'Weapon hits on poisoned enemies do 15% more damage' },
];

function build(): TreeNode[] {
  const out: TreeNode[] = []; let at = -1, turn = 0, left = 0;
  /** A spot in the region being laid out: how far from the middle, and how far to the side. */
  const P = (r: number, side = 0): [number, number] => { const a = (turn - 90) * Math.PI / 180; return [Math.round(Math.cos(a) * r - Math.sin(a) * side) + left, Math.round(Math.sin(a) * r + Math.cos(a) * side)]; };
  const join = (a: number, b: number) => { out[a].links.push(b); out[b].links.push(a); };
  const add = ([x, y]: [number, number], n: Partial<TreeNode> & { kind: NodeKind; name: string }, ...to: number[]) => { const id = out.length; out.push({ id, at, x, y, fx: {}, links: [], max: n.kind === 'small' ? RANKS : 1, ...n }); for (const o of to) join(id, o); return id; };
  const step = (p: [number, number], a: number, ...to: number[]) => add(p, { kind: 'step', name: ATTRS[a], fx: { ['a' + a]: A } }, ...to), of = (p?: [WeaponId, number]) => p && [weaponAt(p[0]), p[1]] as [number, number];
  const top = (p: Peak): Partial<TreeNode> & { name: string } => ({ name: p.name, ...(p.text ? { text: p.text } : {}), fx: p.fx ?? {}, ...(p.rule ? { rule: p.rule } : {}), ...(p.imbue ? { imbue: of(p.imbue) } : {}), ...(p.wake ? { wake: of(p.wake) } : {}) });
  /** A corner: where it starts, and which side it leans to. */
  const corner = (c: Arm | Cluster, from: number, r: number, side: number) => {
    const s = Math.sign(side) || 1, m = Math.abs(side), spot = (o: number, d: number) => P(r + o, side === 0 ? 0 : s * (m + d)); let a: number, l: number, q: number, peak: Partial<TreeNode> & { name: string }, tag: Partial<TreeNode> = {};
    if ('w' in c) { const w = weaponAt(c.w), n = WEAPONS[w].name; tag = { w }; a = add(spot(0, 0), { kind: 'small', ...small(`${n} drill`, { ['w' + w]: 0.1 }), ...tag }, from); l = add(spot(52, -34), { kind: 'small', ...small(`${n} tempo`, { ['p' + w]: 0.05, ['c' + w]: 0.03 }), ...tag }, a); q = add(spot(48, 44), { kind: 'notable', ...top(c.lift), ...tag }, a); peak = top({ ...c.peak, fx: { ['w' + w]: 0.16, ...c.peak.fx } }); return add(spot(104, 8), { kind: 'notable', ...peak, ...tag }, l, q); }
    if (c.el !== undefined) tag = { el: c.el }; a = add(spot(0, 0), { kind: 'small', ...c.parts[0], ...tag }, from); l = add(spot(56, 12), { kind: 'small', ...c.parts[1], ...tag }, a); return add(spot(112, 0), { kind: 'notable', ...top(c.peak), ...tag }, l);
  };
  const extra: { at: number; from: number; r: number; side: number; arm: Arm }[] = [];
  const branchRoots: [first: number, third: number][] = [];
  const mid = add([0, 0], { kind: 'gate', move: 0, combo: 0, gift: 0, name: 'Adventurer', fx: { mas: 0.25 } });
  PLANS.forEach((q, i) => {
    at = i; turn = REGIONS[i].turn; const a = step(P(500), q.way[0], mid), b = step(P(640), q.way[1], a), c = step(P(815), q.way[2], b), d = step(P(965), q.way[3], c), e = step(P(1155), q.way[4], d);
    branchRoots.push([a, c]);
    // Moves lie beside the first step; the combo beside the second; the gift where the path goes on.
    q.moves.forEach(([k, better], n) => { const g = add(n ? P(551, -96) : P(615, -64), { kind: 'gate', move: k, name: MOVES[k].name }, a); add(n ? P(607, -152) : P(689, -108), { kind: 'notable', of: k, ...top({ ...better, rule: 'deft' }) }, g); });
    if (q.combo) { const [k, better] = q.combo, g = k ? add(P(705, -34), { kind: 'gate', combo: k, name: COMBOS[k].name }, b) : b; add(k ? P(755, -62) : P(715, -52), { kind: 'notable', of: k, ...top({ ...better, rule: 'deep' }) }, g); }
    if (q.gift) add(q.moves.length ? P(889, -48) : P(615, -64), { kind: 'notable', gift: q.gift[0], ...top(q.gift[1]) }, q.moves.length ? c : a);
    corner(q.near, b, 647, 66); corner(q.corners[0], d, 985, -78); corner(q.corners[1], d, 985, 78); // Keep the legacy utility clusters (and their saved IDs), but make room for identical weapon corners.
    corner(q.corners[2], e, i === 4 ? 1135 : 1180, i === 4 ? -215 : -96);
    corner(q.corners[3], e, i >= 4 ? 1135 : 1180, i >= 4 ? 215 : 96);
    if (i === 4) {
      extra.push({ at: i, from: e, r: 1180, side: -96, arm: arm('trident', { name: 'Hunt’s Reach', fx: { hp: 0.05, pet: 0.06 }, text: 'More health and stronger companion attacks as you master the trident' }, lift('trident', 'Watchful Hunter')) },
        { at: i, from: e, r: 1180, side: 96, arm: arm('quarterstaff', { name: 'Trail Rhythm', fx: { sta: 0.12, run: 0.025 }, text: 'More stamina and movement speed' }, lift('quarterstaff', 'Trail Sweep')) });
    }
    if (i === 5) extra.push({ at: i, from: e, r: 1180, side: 96, arm: arm('warshield', { name: 'Shield Wall', fx: { def: 0.08, block: -0.12 }, text: 'Stronger defense and less stamina spent blocking' }, lift('warshield', 'Counter Bash')) });
    const f = corner(q.far, e, 1240, 0); q.keys.forEach((k, n) => add(P(1410, n ? 58 : -58), { kind: 'key', ...top(k) }, f));
  });
  // The classes: each on a page of its own. It begins with a step that bears its name, and touches nothing but the adventurer.
  const classes = (first: number, upto: number) => PATHS.slice(first, upto).forEach((q, nth) => {
    const i = first + nth; at = BRANCHES + i; turn = REGIONS[at].turn; left = pageAt(at) - 1030; const own = (p: [number, number], k: number, to: number) => { const id = step(p, q.way[k], to); out[id].name = `${REGIONS[at].name} ${['I', 'II', 'III', 'IV'][k]}`; return id; }, a = own(P(620), 0, mid), b = own(P(800), 1, a), h = add(P(925), { kind: 'small', ...q.heart }, b), [name, from, to, gift] = q.tie, say = [['strikes', 'magic', 'shoots'], ['strikes', 'is magic', 'shoots']];
    add(P(918, -62), { kind: 'notable', ...top(q.deeds[0]) }, h); add(P(918, 62), { kind: 'notable', name, fx: { dmg: 0.05 }, link: { from, to, gift }, text: `A third blow or charged attack with a weapon that ${say[1][from]} makes your next hit with one that ${say[1][to]} within 4 seconds ${gift === 'hard' ? 'do 50% more' : 'strike critically'}` }, h);
    corner(q.near[0], h, 1000, -70); corner(q.near[1], h, 1000, 70); const c = own(P(1100), 2, h), d = own(P(1165), 3, c); corner(q.far[0], d, 1205, -80); corner(q.far[1], d, 1205, 80);
    const e = add(P(1240), { kind: 'notable', ...top(q.deeds[1]) }, d), f = add(P(1310), { kind: 'small', ...q.ends[0] }, e), g = add(P(1365), { kind: 'small', ...q.ends[1] }, f); add(P(1440), { kind: 'feat', ...top(q.power) }, g); left = 0;
  });
  classes(0, 6);
  // The magic of the nine elements lies around the start, each in its own quarter: as near to everyone as anything can be, and a way to nothing but itself.
  const magic = (el: number) => {
    at = -1; turn = elementTurn(el); const [s1, last, s2, deep, crown] = SKILLS.flatMap((s, k) => s.el === el ? [k] : []), node = (k: number, p: [number, number], ...to: number[]) => add(p, { kind: SKILLS[k].spell ? 'spell' : 'notable', name: SKILLS[k].name, skill: k, el, max: SKILLS[k].max }, ...to), n = ELEMENTS[el].name;
    const a = node(s1, P(150, -24), mid), b = node(last, P(245, -57), a), c = node(deep, P(245, 3), a), d = node(s2, P(330, -38), b, c); node(crown, P(405, -34), d);
    const e = add(P(150, 32), { kind: 'small', ...small(`${n} study`, { ['e' + el]: 0.12 }), el }, mid), f = add(P(245, 63), { kind: 'small', ...small('Easy breath', { cost: -0.06, mp: 10 }), el }, e), peak = STUDIES[el]; add(P(340, 79), { kind: 'notable', ...top(peak), fx: { ['e' + el]: 0.16, ...peak.fx }, el }, f);
  };
  for (let el=0; el<4; el++) magic(el);
  // Preserve all existing indices, including the six later classes.
  classes(6, PATHS.length);
  for (let el=4; el<8; el++) magic(el);
  for (const q of extra) { at = q.at; turn = REGIONS[at].turn; left = 0; corner(q.arm, q.from, q.r, q.side); }
  // The far utility chain sits on the center line. Complete the two side lanes without
  // inserting into the old list: existing saves retain all node IDs, links and effects.
  const minor = (name: string, fx: Fx) => ({ kind: 'small' as const, name, fx });
  const major = (name: string, fx: Fx) => ({ kind: 'notable' as const, name, fx });
  type ExtraNode = ReturnType<typeof minor> | ReturnType<typeof major>;
  type Lane = [from: 0 | 1, side: -1 | 1, ...nodes: ExtraNode[]];
  const lanes: readonly (readonly Lane[])[] = [
    [
      [0, -1, minor('Mana pool', { mp: 8 }), major('Inner Current', { reg: 0.08, mp: 8 })],
      [0, 1, minor('Spellcraft', { spl: 0.035 }), major('Arcane Control', { cost: -0.05 })],
      [1, -1, minor('Calm focus', { cd: -0.025 }), major('Clear Spirit', { reg: 0.08, cost: -0.03 })],
      [1, 1, minor('Mage ward', { hp: 0.03 }), major('Spell Guard', { def: 0.04, mp: 8 })],
    ],
    [
      [0, -1, minor('Grip', { sta: 0.04 }), minor('Brace', { poi: 0.05 })],
      [0, 1, minor('Heavy breath', { sta: 0.05 }), major('Firm Ground', { hp: 0.035, poi: 0.04 })],
      [1, 1, minor('Measured swing', { chg: -0.035 }), major('Full Force', { area: 0.045, dmg: 0.025 })],
    ],
    [
      [0, 1, minor('Light stride', { run: 0.01 }), minor('Swift turn', { dodge: -0.035 })],
      [1, 1, minor('Quick grip', { pace: 0.02 }), minor('Second wind', { sta: 0.06 })],
    ],
    [
      [0, -1, minor('Patient aim', { crit: 0.012 }), minor('Sightline', { fly: 0.05 })],
      [0, 1, minor('Balanced stance', { sta: 0.05 }), major('Steady Grip', { cdm: 0.05, shot: 0.025 })],
      [1, 1, minor('Exact distance', { fly: 0.05 }), major('Clean Shot', { crit: 0.02, shot: 0.03 })],
    ],
    [
      [1, -1, major('Field Remedy', { heal: 0.06, hp: 0.03 })],
      [1, 1, major('Forager', { find: 0.06, tame: 0.025 })],
    ],
    [
      [0, -1, minor('Iron posture', { def: 0.04 }), minor('Guard breath', { block: -0.04 })],
      [1, 1, major('Stand Fast', { def: 0.05, hp: 0.03 })],
    ],
  ];
  lanes.forEach((paths, i) => {
    at = i; turn = REGIONS[i].turn; left = 0;
    for (const [from, side, ...nodes] of paths) {
      const spots = from === 0 ? [[551, 96], [607, 152]] : nodes.length === 1 ? [[889, 60]] : [[850, 90], [907, 135]];
      let last = branchRoots[i][from];
      nodes.forEach((n, j) => { const [r, s] = spots[j]; last = add(P(r, side * s), n, last); });
    }
  });
  // Two distinct Necromancer specializations. The summoning tree keeps its original IDs
  // and links. The Underworld path begins before any summoning node, so a pure caster
  // can unlock every power without raising a single undead creature.
  at = NECROMANCER; const cx = pageAt(at);
  const nec = out.filter(n => n.at === at), rise = nec.find(n => n.rule === 'risen')!.id;
  const place = (x: number, y: number, n: Partial<TreeNode> & { kind: NodeKind; name: string }, from: number) => add([cx + x, y], n, from);
  place(158, -165, { kind: 'notable', rule: 'warrior', name: 'Raise Undead Warrior', text: 'A third blow or charged attack in combat raises a sword-wielding undead warrior for 12 seconds. Once every 8 seconds. Shares the undead limit; Undead Legion extends its duration' }, rise);
  for (const n of out.filter(n => n.at === at)) { n.spec = 'undead'; if (n.kind === 'step') n.name = n.name.replace('Necromancer', 'Undead Commander'); n.x = cx + Math.round((n.x - cx) * 1.2); n.y = Math.round(n.y * 1.4) - 300; }
  const lower = place(-500, 300, minor('Underworld Attunement', { spl: 0.04, mp: 10 }), mid);
  const a1 = place(-300, 300, minor('Ashes of the Pit', { spl: 0.06 }), lower);
  const a2 = place(-110, 300, { kind: 'notable', name: 'Hellfire Eruption', rule: 'hellfire', text: 'A third blow or charged attack in combat erupts beneath a nearby foe for 155% of your attack as Ember damage. Once every 6 seconds.' }, a1);
  const a3 = place(60, 300, minor('Infernal Focus', { cd: -0.04, spl: 0.04 }), a2);
  const a4 = place(240, 300, minor('Abyssal Force', { area: 0.06, spl: 0.04 }), a3);
  place(500, 300, { kind: 'feat', name: 'Hellgate', rule: 'hellgate', text: 'A third blow or charged attack in combat tears open a gate beneath a nearby foe: three eruptions of 135% of your attack as Gloam damage each, within 3.5 tiles. Once every 18 seconds. No summons.' }, a4);
  const b1 = place(-300, 450, minor('Soul Hunger', { heal: 0.08, spl: 0.03 }), lower);
  const b2 = place(-110, 450, minor('Grave Essence', { reg: 0.06, mp: 8 }), b1);
  const b3 = place(60, 450, { kind: 'notable', name: 'Soul Reaping', rule: 'soulreap', text: 'Defeating a creature consumes its soul to restore 4% of your health and 8 mana. Does not raise it.' }, b2);
  const b4 = place(240, 450, minor('Forbidden Knowledge', { spl: 0.06, cost: -0.04 }), b3);
  const c1 = place(-300, 150, minor('Depths of the Abyss', { area: 0.05, spl: 0.03 }), lower);
  const c2 = place(-110, 150, minor('Iron Will', { hp: 0.04, def: 0.04 }), c1);
  const c3 = place(60, 150, { kind: 'notable', name: 'Abyssal Chains', rule: 'abysschains', text: 'Using a defensive move in combat pulls chains from below, dealing 90% of your attack as Gloam damage and rooting nearby foes for 2 seconds. Once every 8 seconds.' }, c2);
  const c4 = place(240, 150, minor('Sealed Pact', { hp: 0.04, spl: 0.05 }), c3);
  // Ten new caster passives: recovery, spell damage, control and staying power.
  // Eleven three-rank nodes and thirteen single-rank nodes in each specialization.
  const b5 = place(-300, 600, minor('Soul Reservoir', { mp: 8, reg: 0.03 }), b1);
  place(-110, 600, major('Deathless Resolve', { hp: 0.04, heal: 0.04 }), b5);
  const b6 = place(60, 600, major('Soul Siphon', { heal: 0.04, reg: 0.05 }), b3);
  place(240, 600, major('Forbidden Rite', { cost: -0.05, spl: 0.04 }), b6);
  place(420, 450, major('Eternal Hunger', { heal: 0.06, mp: 10 }), b4);
  const c5 = place(-300, 0, major('Pit Ward', { def: 0.05, hp: 0.03 }), c1);
  place(-110, 0, major('Nether Reach', { area: 0.06, spl: 0.03 }), c5);
  const c6 = place(60, 0, major('Grave Pressure', { poi: 0.06, spl: 0.03 }), c3);
  place(240, 0, major('Dread Focus', { cd: -0.05, spl: 0.04 }), c6);
  place(420, 150, major('Abyssal Mastery', { area: 0.06, dmg: 0.03 }), c4);
  for (const n of out.filter(n => n.at === at && !n.spec)) n.spec = 'underworld';
  // Append new nodes only: old Assassin and magic IDs remain intact.
  at = ASSASSIN; const ax = pageAt(at), aplace = (x: number, y: number, n: Partial<TreeNode> & { kind: NodeKind; name: string }, from: number) => add([ax + x, y], n, from);
  const ninja = out.filter(n => n.at === at), soft = ninja.find(n => n.name === 'Soft Landing')!;
  aplace(355, -165, { kind: 'notable', name: 'Smoke Step', rule: 'smokestep', text: 'Your defensive move in combat creates a smoke cloud and hides you for 1.5 seconds, or until your next hit. Once every 8 seconds' }, soft.id);
  for (const n of out.filter(n => n.at === at)) { n.spec = 'ninja'; if (n.kind === 'step') n.name = n.name.replace('Assassin', 'Ninja'); n.x = ax + Math.round((n.x - ax) * 1.2); n.y = Math.round(n.y * 1.4) - 300; }
  const h = aplace(-500, 300, minor('Contract Initiation', { shot: 0.04, crit: 0.01 }), mid);
  const h1 = aplace(-300, 300, minor('Quiet Aim', { crit: 0.02, shot: 0.03 }), h);
  const h2 = aplace(-110, 300, { kind: 'notable', name: 'Marked Contract', rule: 'contract', text: 'A ranged finishing or charged hit marks its target for 6 seconds. Your ranged hits on that target deal 20% more damage. Once every 10 seconds' }, h1);
  const h3 = aplace(60, 300, minor('Steady Trigger', { shot: 0.04, pace: 0.02 }), h2);
  const h4 = aplace(240, 300, minor('Critical Intent', { cdm: 0.06, shot: 0.03 }), h3);
  aplace(500, 300, { kind: 'feat', name: 'Final Contract', rule: 'finalcontract', text: 'A ranged finishing or charged hit on a surviving enemy calls a delayed precision strike for 220% attack, only on that enemy. Once every 18 seconds' }, h4);
  const j1 = aplace(-300, 450, minor('Close Approach', { run: 0.02, dodge: -0.04 }), h);
  const j2 = aplace(-110, 450, minor('Quick Draw', { shot: 0.04, chg: -0.04 }), j1);
  const j3 = aplace(60, 450, { kind: 'notable', name: 'Close Quarters', rule: 'pointblank', text: 'Ranged weapon hits within four tiles deal 25% more damage' }, j2);
  const j4 = aplace(240, 450, minor('Exit Route', { sta: 0.06, run: 0.02 }), j3);
  const k1 = aplace(-300, 150, minor('Target Study', { crit: 0.02, cdm: 0.04 }), h);
  const k2 = aplace(-110, 150, minor('Patient Hands', { pace: 0.025, shot: 0.03 }), k1);
  const k3 = aplace(60, 150, { kind: 'notable', name: 'Execution Window', rule: 'execution', text: 'Ranged hits against your marked contract target below 30% health deal 30% more damage' }, k2);
  const k4 = aplace(240, 150, minor('No Hesitation', { cdm: 0.05, shot: 0.03 }), k3);
  const j5 = aplace(-300, 600, minor('Light Footwork', { dodge: -0.04, run: 0.02 }), j1);
  aplace(-110, 600, major('Escape Artist', { sta: 0.07, dodge: -0.05 }), j5);
  const j6 = aplace(60, 600, { kind: 'notable', name: 'Clean Exit', rule: 'cleanexit', text: 'A ranged kill restores 25 stamina and readies a new marked contract' }, j3);
  aplace(240, 600, major('Calm Under Fire', { def: 0.05, hurt: -0.03 }), j6);
  aplace(420, 450, major('Rapid Follow-up', { pace: 0.04, shot: 0.04 }), j4);
  const k5 = aplace(-300, 0, major('Calculated Risk', { crit: 0.02, cdm: 0.06 }), k1);
  aplace(-110, 0, major('Sightline', { fly: 0.08, shot: 0.04 }), k5);
  const k6 = aplace(60, 0, major('Cold Precision', { crit: 0.025, shot: 0.03 }), k3);
  aplace(240, 0, major('Confirmed Hit', { cdm: 0.09, shot: 0.03 }), k6);
  aplace(420, 150, major('Professional', { shot: 0.06, hp: 0.03 }), k4);
  for (const n of out.filter(n => n.at === at && !n.spec)) n.spec = 'hitman';
  magic(8);
  // Dual-specialization expansion: all legacy Artificer IDs remain the Artillerist.
  // Append only, so neither other classes nor old equipment and quick slots move.
  at = ARTIFICER; const ac = pageAt(at);
  const ap = (x: number, y: number, n: Partial<TreeNode> & { kind: NodeKind; name: string }, from: number) => add([ac + x, y], n, from);
  const artillerist = out.filter(n => n.at === at);
  ap(-230, -110, major('Heavy Ordnance', { shot: 0.06, area: 0.05 }), artillerist.find(n => n.name === 'Artificer II')!.id);
  for (const n of out.filter(n => n.at === at)) { n.spec = 'artillerist'; if (n.kind === 'step') n.name = n.name.replace('Artificer', 'Artillerist'); n.x = ac + Math.round((n.x - ac) * 1.2); n.y = Math.round(n.y * 1.4) - 300; }
  // Same 24-node / 46-point template as the other dual lanes:
  // eleven rank-three nodes, thirteen single-rank nodes, a 30-point signature.
  const al = ap(-500, 300, minor('Apprentice Alchemist', { spl: 0.04, mp: 10 }), mid);
  const al1 = ap(-300, 300, minor('Reactive Reagents', { spl: 0.05, area: 0.03 }), al);
  const al2 = ap(-110, 300, { kind: 'notable', name: 'Corrosive Flask', fx: { spl: 0.03 } }, al1);
  const al3 = ap(60, 300, minor('Catalyst Powder', { spl: 0.04, cd: -0.035 }), al2);
  const al4 = ap(240, 300, minor('Volatile Compound', { area: 0.05, spl: 0.04 }), al3);
  ap(500, 300, { kind: 'feat', name: 'Grand Transmutation', rule: 'transmutation', text: 'Assign this signature to a quick slot to unleash three successive elemental reactions. No machines or summons.' }, al4);
  const ab1 = ap(-300, 450, minor('Herbal Remedies', { heal: 0.05, mp: 8 }), al);
  const ab2 = ap(-110, 450, minor('Pure Extract', { reg: 0.05, cost: -0.03 }), ab1);
  const ab3 = ap(60, 450, { kind: 'notable', name: 'Restorative Elixir', fx: { heal: 0.04 } }, ab2);
  const ab4 = ap(240, 450, minor('Concentrated Tonic', { hp: 0.04, heal: 0.05 }), ab3);
  const af1 = ap(-300, 150, minor('Careful Mixing', { cost: -0.035, spl: 0.03 }), al);
  const af2 = ap(-110, 150, minor('Glass Vials', { mp: 8, cd: -0.035 }), af1);
  const af3 = ap(60, 150, major('Potent Solvent', { area: 0.06, spl: 0.04 }), af2);
  const af4 = ap(240, 150, minor('Refined Formula', { spl: 0.05, cost: -0.03 }), af3);
  const ab5 = ap(-300, 600, minor('Field Supplies', { hp: 0.03, reg: 0.04 }), ab1);
  ap(-110, 600, major('Antidote Practice', { heal: 0.08, def: 0.04 }), ab5);
  const ab6 = ap(60, 600, major('Master Distiller', { heal: 0.05, reg: 0.05 }), ab3);
  ap(240, 600, major('Vital Essence', { hp: 0.05, mp: 8 }), ab6);
  ap(420, 450, major('Panacea', { heal: 0.08, cost: -0.04 }), ab4);
  const af5 = ap(-300, 0, major('Reinforced Flasks', { def: 0.05, hp: 0.03 }), af1);
  ap(-110, 0, major('Precision Mixture', { spl: 0.06, area: 0.03 }), af5);
  const af6 = ap(60, 0, major('Chain Reaction', { cd: -0.04, spl: 0.03 }), af3);
  ap(240, 0, major('Elemental Synthesis', { spl: 0.05, area: 0.05 }), af6);
  ap(420, 150, major('Philosopher’s Stone', { reg: 0.07, mp: 10 }), af4);
  for (const n of out.filter(n => n.at === at && !n.spec)) n.spec = 'alchemist';
  // Berserker: the original path and saved IDs become Blood Reaver, with a separate Juggernaut entrance.
  at = BERSERKER; const bc = pageAt(at);
  const bp = (x: number, y: number, n: Partial<TreeNode> & { kind: NodeKind; name: string }, from: number) => add([bc + x, y], n, from);
  const blood = out.filter(n => n.at === at);
  bp(-230, -110, major('Blood Rush', { heal: 0.06, dmg: 0.04 }), blood.find(n => n.name === 'Berserker II')!.id);
  for (const n of out.filter(n => n.at === at)) { n.spec = 'bloodreaver'; if (n.kind === 'step') n.name = n.name.replace('Berserker', 'Blood Reaver'); n.x = bc + Math.round((n.x - bc) * 1.2); n.y = Math.round(n.y * 1.4) - 300; }
  const jg = bp(-500, 300, minor('Iron Stance', { hp: 0.04, def: 0.04 }), mid);
  const jg1 = bp(-300, 300, minor('Crushing Blows', { dmg: 0.04, poi: 0.05 }), jg);
  const jg2 = bp(-110, 300, major('Seismic Slam', { poi: 0.03 }), jg1);
  const jg3 = bp(60, 300, minor('Solid Footing', { def: 0.04, hurt: -0.025 }), jg2);
  const jg4 = bp(240, 300, minor('Groundbreaker', { area: 0.06, dmg: 0.03 }), jg3);
  bp(500, 300, { kind: 'feat', name: 'Unbreakable', rule: 'unbreakable', text: 'When struck below 60% health or by a heavy attack, take 45% less damage and resist stagger for 6 seconds. Once every 24 seconds. You can still be defeated' }, jg4);
  const jb1 = bp(-300, 450, minor('Weight of Iron', { sta: 0.05, poi: 0.04 }), jg);
  const jb2 = bp(-110, 450, minor('Gathering Momentum', { run: 0.025, dmg: 0.04 }), jb1);
  const jb3 = bp(60, 450, major('Unstoppable Charge', { dmg: 0.03 }), jb2);
  const jb4 = bp(240, 450, minor('Rolling Thunder', { cd: -0.04, poi: 0.05 }), jb3);
  const jt1 = bp(-300, 150, minor('Tempered Will', { hp: 0.04, hurt: -0.025 }), jg);
  const jt2 = bp(-110, 150, minor('Mountain Heart', { def: 0.04, sta: 0.05 }), jt1);
  const jt3 = bp(60, 150, major('Titan’s Fury', { area: 0.04 }), jt2);
  const jt4 = bp(240, 150, minor('Rumbling Earth', { poi: 0.05, cd: -0.035 }), jt3);
  const jb5 = bp(-300, 600, minor('Heavy Footfall', { area: 0.04, sta: 0.04 }), jb1);
  bp(-110, 600, major('Iron Momentum', { dmg: 0.05, poi: 0.05 }), jb5);
  const jb6 = bp(60, 600, major('Siegebreaker', { poi: 0.08, dmg: 0.04 }), jb3);
  bp(240, 600, major('Battle Hardened', { def: 0.05, hp: 0.05 }), jb6);
  bp(420, 450, major('Relentless Advance', { cd: -0.05, run: 0.03 }), jb4);
  const jt5 = bp(-300, 0, major('Living Rampart', { hp: 0.05, hurt: -0.04 }), jt1);
  bp(-110, 0, major('Shockwave Mastery', { area: 0.06, poi: 0.06 }), jt5);
  const jt6 = bp(60, 0, major('Titanic Resolve', { hp: 0.05, cd: -0.04 }), jt3);
  bp(240, 0, major('Earthshaker', { dmg: 0.05, area: 0.05 }), jt6);
  bp(420, 150, major('Forged in Battle', { def: 0.06, sta: 0.07 }), jt4);
  for (const n of out.filter(n => n.at === at && !n.spec)) n.spec = 'juggernaut';
  // Upgrade existing one-point nodes in place: retain passive effects, positions and save IDs.
  for (const [old, id] of [['First Word', 'shadowstrike'], ['Hexblade', 'venomshuriken'], ['Last Light', 'elementaltempest'], ['Escape Artist', 'quickdrawburst'], ['Sightline', 'piercinground'], ['Confirmed Hit', 'executionshot']]) {
    const n = out.find(n => n.at === ASSASSIN && n.name === old)!;
    const i = skillAt(id), skill = SKILLS[i]; n.name = skill.name; n.skill = i; n.kind = 'spell';
  }
  for (const [path, name, id] of CLASS_ART_ANCHORS) {
    const n = out.find(n => n.name === name && (n.spec === path || !n.spec && REGIONS[n.at]?.name === CLASS_ART_NAMES[path]));
    if (!n || n.max !== 1) throw new Error('Invalid class skill anchor: ' + id);
    n.skill = skillAt(id);
    // A signature remains a feat (including its 30-point prerequisite).
    if (path === 'undead' || path === 'underworld' || path === 'artillerist' && (id === 'deploytrap' || id === 'deployturret')) n.text = 'When this active skill is not assigned to a quick slot: ' + n.text;
  }
  return out;
}
/** A node is saved by its place in this list, so new ones go to the end. If older ones move, the save version has to rise, and past.ts says where each went. */
export const TREE: readonly TreeNode[] = build();
export const TREE_R = 1500;
/** The nodes that teach each move and each combo. Weaving and the plain roll are the middle. */
export const MOVE_NODES = MOVES.map((_, i) => TREE.findIndex(n => n.move === i)), COMBO_NODES = COMBOS.map((_, i) => TREE.findIndex(n => n.combo === i));
const GIFT_NODES = STYLES.map((_, i) => TREE.findIndex(n => n.gift === i)), MID = MOVE_NODES[0];
export const regionNodes = (at: number): readonly TreeNode[] => PARTS[at];
const PARTS = REGIONS.map((_, i) => TREE.filter(n => n.at === i));

export const SKILL_NODES = SKILLS.map((_, i) => TREE.findIndex(n => n.skill === i));
// ---- nodes that strengthen others. Each point in `from` makes everything `to` gives stronger by `by`. What a node gets never depends on how
// strong the giver is, only on its points, so nothing can feed on itself.
export interface Feed { from: number; to: number; by: number }
const FOOT = 0.05, TWIN = 0.04, STUDY = 0.05, EDGE = 0.05, BLADE = 0.1;
const SPELLS = SKILLS.filter(s => s.spell && !s.art).map(s => s.name);
/** Far apart in the tree, for those who mix: what a node by this name does for others, by point. */
const BONDS: readonly [from: string, by: number, ...to: string[]][] = [
  ['Deep Study', 0.06, ...SPELLS], ['Kindled Blade', 0.1, 'Cinder Shot', 'Flame Ring', 'Kindling'], ['Cold Snap', 0.12, 'Frost Shards', 'Brittle'], ['Green Blood', 0.12, 'Briar Line', 'Bloom'], ['Hungry Hands', 0.12, 'Seeking Wisps', 'Hungry Dark'],
  ['Hearthblood', 0.2, 'Bloom', 'Deep Roots'], ['Open Season', 0.15, 'Undertow', 'Old Growth'], ['Old Soldier', 0.15, 'Flame Ring', 'Kindling'], ['Winter Stores', 0.15, 'Winter Ward', 'Deep Roots'], ['Lucky Streak', 0.12, 'Seeking Wisps', 'Hungry Hands'],
  ['Kindling', 0.04, 'Old Soldier', 'Open Season'], ['Deep Roots', 0.04, 'Winter Stores', 'Standing Stone'], ['Clear Mind', 0.04, 'Deep Study', 'Twin Flame'], ['Long Dusk', 0.04, 'Deep Cup', 'Deep Study'], ['Wildfire', 0.06, 'Kindled Blade'], ['Brittle', 0.06, 'Cold Snap'], ['Old Growth', 0.06, 'Green Blood'], ['Hungry Dark', 0.06, 'Hungry Hands'],
  ['Known to Them', 0.25, 'One of Us', 'Same Prey'], ['One of Us', 0.2, 'Known to Them'], ['The Long Way Round', 0.2, 'Nothing Wasted', 'Leaf on the Wind'],
  // The paths and magic: whatever a path does for one spell it does for every spell.
  ['Ink on Steel', 0.05, ...SPELLS], ['Turning Weather', 0.05, ...SPELLS], ['Bright Edge', 0.04, ...SPELLS], ['Well Read', 0.15, 'Blade and Breath', 'Ink on Steel'], ['Blood Rush', 0.15, 'Loud Heart', 'Taken Back'], ['Iron Momentum', 0.15, 'Seismic Slam', 'Unstoppable Charge'], ['Shockwave Mastery', 0.15, 'Seismic Slam', 'Titan’s Fury'], ['Earthshaker', 0.15, 'Titan’s Fury'], ['Loud Heart', 0.15, 'Old Soldier', 'Scar Tissue'], ['Taken Back', 0.15, 'Hearthblood'], ['Out of Reach', 0.12, 'Venom Shuriken', 'Lucky Streak'], ['Soft Landing', 0.2, 'Out of Reach'], ['Cold Nerve', 0.15, 'Lucky Streak', 'Shadow Strike'],
  ['Old Friends', 0.15, 'Deathbound Commander', 'Death Burst'], ['No Wasted Lead', 0.15, 'Lucky Streak', 'Same Hole Twice'], ['Good Nose', 0.15, 'Warm Blood', 'Hearthblood'], ['Empty Cup', 0.15, 'Everything Moves', 'Out of Reach'], ['Measured Twice', 0.15, 'Wind It Up', 'Lucky Streak'], ['Heavy Ordnance', 0.15, 'Wind It Up', 'Behind the Works'], ['Potent Solvent', 0.15, 'Corrosive Flask'], ['Master Distiller', 0.15, 'Restorative Elixir'], ['Chain Reaction', 0.15, 'Grand Transmutation'], ['Elemental Synthesis', 0.15, 'Grand Transmutation'], ['Full Lungs', 0.15, 'Marching Song', 'Quiet Song'],
  ['Shared Kill', 0.2, 'One of Us'], ['Good Company', 0.15, 'Same Prey', 'Both Ends of the Path'], ['Still Water', 0.2, 'Deep Cup', 'Fed by Rain'], ['Deep Shade', 0.15, 'Winter Stores'], ['Answering Shell', 0.2, 'Unbroken', 'Stand Behind Me'], ['Kept Promise', 0.15, 'Answering Shell'],
];
export const FEEDS: readonly Feed[] = (() => {
  const out: Feed[] = [], put = (from: number, to: number, by: number) => { const was = out.find(f => f.from === from && f.to === to); if (was) was.by = Math.max(was.by, by); else if (from !== to) out.push({ from, to, by }); }, named = (name: string) => { const n = TREE.filter(q => q.name === name); if (n.length !== 1) throw new Error('bond: ' + name); return n[0].id; }, gives = (n: TreeNode) => Object.keys(n.fx).length > 0;
  for (const n of TREE) {
    // A drill strengthens what it leads to, a tempo what follows the defensive move, and the two small nodes of any other corner its peak.
    if (n.kind === 'small') for (const l of n.links) for (const m of [l, ...(TREE[l].kind === 'small' ? TREE[l].links : [])]) { const q = TREE[m]; if ((q.kind === 'notable' || q.kind === 'spell' && q.spec || q.skill !== undefined && SKILLS[q.skill].art) && q.at === n.at && (q.skill === undefined || SKILLS[q.skill].art) && !q.link && gives(q) && n.w === q.w) put(n.id, m, FOOT); }
    // A weapon that carries an element and that element's first spell make each other stronger.
    const el = n.imbue?.[1] ?? n.wake?.[1]; if (el !== undefined) { const s = SKILL_NODES[SKILLS.findIndex(q => q.el === el)]; put(s, n.id, EDGE); put(n.id, s, BLADE); }
    if (n.kind === 'small' && Object.keys(n.fx).some(k => /^e\d$/.test(k))) for (const [i, s] of SKILLS.entries()) if (s.spell && s.el === n.el) put(n.id, SKILL_NODES[i], STUDY);
  }
  SKILLS.forEach((s, i) => SKILLS.forEach((q, k) => { if (i !== k && s.spell && q.spell && !s.art && !q.art && s.el === q.el) put(SKILL_NODES[i], SKILL_NODES[k], TWIN); }));
  for (const [from, by, ...to] of BONDS) for (const t of to) put(named(from), named(t), by); return out;
})();
const TO = TREE.map(n => FEEDS.filter(f => f.to === n.id)), FROM = TREE.map(n => FEEDS.filter(f => f.from === n.id));
/** What strengthens a node, and what it strengthens. */
export const feedsTo = (id: number): readonly Feed[] => TO[id], feedsFrom = (id: number): readonly Feed[] => FROM[id];
/** How strong a node is, with what the others that are taken add: 1 for plain. points: how often each node is taken. */
export const strengthOf = (points: ReadonlyMap<number, number>, id: number) => TO[id].reduce((s, f) => s + f.by * (points.get(f.from) ?? 0), 1);

const pct = (n: number) => `${n > 0 ? '+' : '−'}${+(Math.abs(n) * 100).toFixed(1)}%`;
const SAY: Record<string, (n: number) => string> = {
  hp: n => `${pct(n)} health`, mp: n => `+${Math.round(n)} mana`, luck: n => `${pct(n)} luck in finding things`, reg: n => `${pct(n)} mana returning`, def: n => `${pct(n)} defence`, dmg: n => `${pct(n)} weapon damage`, shot: n => `${pct(n)} damage with everything that shoots`, crit: n => `${pct(n)} critical chance`, cdm: n => `${pct(n)} critical damage`, pace: n => `${pct(n)} attack speed`,
  pet: n => `${pct(n)} companion damage`, pdf: n => `${pct(n)} damage taken by your companion`, tame: n => `${pct(n)} chance when taming`, ride: n => `${pct(n)} riding speed`, find: n => `${pct(n)} scraps, amber, starmetal and gems from creatures`,
  spl: n => `${pct(n)} spell power`, cd: n => `Spells ready ${+(-n * 100).toFixed(1)}% sooner`, cost: n => `${pct(n)} mana cost`, sta: n => `${pct(n)} stamina returning`, block: n => `${pct(n)} stamina for blocking`, dodge: n => `${pct(n)} stamina for dodging`, run: n => `${pct(n)} running speed`, heal: n => `${pct(n)} healing received`, poi: n => `${pct(n)} dazing power`, area: n => `${pct(n)} reach of charged attacks and bursts`, fly: n => `Everything you shoot flies ${pct(n).slice(1)} further`, hurt: n => `${pct(n)} damage taken`, mas: n => `Weapon mastery rises ${pct(n).slice(1)} faster`, chg: n => `Charged attacks ready ${+(-n * 100).toFixed(1)}% sooner`,
};
/** One effect in words. Every number a player reads comes from the value the rules use. */
export function fxText(k: string, n: number): string { const i = Number(k.slice(1)); if (SAY[k]) return SAY[k](n); if (k[0] === 'a') return `+${n} ${ATTRS[i]}`; if (k[0] === 'e') return `${pct(n)} ${ELEMENTS[i].name} damage`; const w = WEAPONS[i].name.toLowerCase(); return k[0] === 'w' ? `${pct(n)} ${w} damage` : k[0] === 'x' ? `${pct(n)} ${w} damage after your defensive move` : k[0] === 'p' ? `${pct(n)} ${w} speed` : `${pct(n)} ${w} critical chance`; }
/** r: its rank. k: how much other nodes strengthen it, 1 for not at all. */
export const nodeText = (n: TreeNode, r = 1, k = 1): string[] => [...(n.skill !== undefined ? [SKILLS[n.skill].text(r, k)] : []), ...Object.entries(n.fx).map(([q, v]) => fxText(q, v * rankWorth(r) * k)), ...(n.text ? [n.text + '.'] : [])];


// ---- walking the web. `has` is the list of points spent: a node taken to rank 3 is in it three times. `open` are the ones that are ours without a point: the middle for everybody,
// the move, combo and gift of the class a hero had before, and every move somebody has taught us. All of them are places to start from.
/** Keystones and powers a hero can hold, two of each, and what has to lie in a path before its power answers. */
export const KEYS_MOST = 2, FEATS_MOST = 2, FEAT_NEEDS = 30;
/** Two points a level: one for the first, which is there from the start, and two for every other. */
export const treePoints = (lv: number, has: readonly number[]) => 2 * lv - 1 - has.length;
const openMemo = new Map<number, Open>();
/** was: the class from before, 0 for none. taught: moves learned from somebody, one bit each. asleep: elements that have not woken, one bit each. free: an admin has lifted the limits. */
export function openNodes(was: number, taught: number, asleep = 0, free = false): Open {
  const masks = 2 ** ELEMENTS.length, key = (was * 256 + taught) * (masks * 2) + (free ? masks : asleep); let out = openMemo.get(key); if (!out) openMemo.set(key, out = Object.assign([...new Set([MID, MOVE_NODES[was], COMBO_NODES[was], GIFT_NODES[was], ...MOVES.flatMap((_, i) => taught >> i & 1 ? [MOVE_NODES[i]] : [])])], { asleep: free ? 0 : asleep, free })); return out;
}
export type Open = readonly number[] & { readonly asleep?: number; readonly free?: boolean };
export const timesIn = (has: readonly number[], id: number) => has.reduce((n, i) => n + (i === id ? 1 : 0), 0);
/** Points in the magic of one element. */
export const pointsIn = (has: readonly number[], el: number) => has.reduce((n, i) => n + (TREE[i].skill !== undefined && TREE[i].el === el ? 1 : 0), 0);
/** Magic of an element that has not woken cannot be learned, and no way leads through it. */
export const sleeps = (open: Open, id: number) => TREE[id]?.skill !== undefined && TREE[id].el! >= 0 && Boolean((open.asleep ?? 0) >> TREE[id].el! & 1);
/** Points in one region. */
export const pointsAt = (has: readonly number[], at: number) => has.reduce((n, i) => n + (TREE[i].at === at ? 1 : 0), 0);
/** A specialization capstone counts only its own specialization, not the other lane. */
export const pointsInPath = (has: readonly number[], n: TreeNode) => n.spec ? has.reduce((sum, id) => sum + Number(TREE[id].at === n.at && TREE[id].spec === n.spec), 0) : pointsAt(has, n.at);
/** Points still missing in the element, or for a power in its path, before this can be taken. */
export const lacking = (open: Open, has: readonly number[], id: number) => { const n = TREE[id]; if (n?.kind === 'feat') return open.free ? 0 : Math.max(0, FEAT_NEEDS - pointsInPath(has, n)); const need = n?.skill === undefined || open.free ? 0 : SKILLS[n.skill].need; return need ? Math.max(0, need - pointsIn(has, n.el!)) : 0; };
const many = (has: readonly number[], kind: NodeKind) => has.reduce((n, i) => n + (TREE[i].kind === kind ? 1 : 0), 0);
/** Is this a keystone or a power, for someone who has all they can hold? */
export const keysFull = (has: readonly number[], id: number) => { const k = TREE[id]?.kind; return (k === 'key' || k === 'feat') && !has.includes(id) && many(has, k) >= (k === 'key' ? KEYS_MOST : FEATS_MOST); };
/** Can one more point go into this node? */
export function canTake(open: Open, has: readonly number[], id: number): boolean { const n = TREE[id]; return Boolean(n) && !open.includes(id) && timesIn(has, id) < n.max && !sleeps(open, id) && !lacking(open, has, id) && !keysFull(has, id) && (has.includes(id) || n.links.some(l => has.includes(l) || open.includes(l))); }
/** Is everything still connected to the middle, or to a place that is open anyway? */
export function whole(open: Open, has: readonly number[]): boolean { const q = [...open], left = new Set(has); while (q.length) for (const l of TREE[q.pop()!].links) if (left.delete(l)) q.push(l); return ![...left].some(i => !open.includes(i)) && (open.free || !has.some(i => TREE[i].kind === 'feat' ? pointsInPath(has, TREE[i]) - 1 < FEAT_NEEDS : TREE[i].skill !== undefined && SKILLS[TREE[i].skill!].need > pointsIn(has, TREE[i].el!) - 1 && SKILLS[TREE[i].skill!].need > 0)); }
/** For every node that can be reached: the one before it on the shortest way, or -1 for what is already ours. No way leads through a keystone. */
export function ways(open: Open, has: readonly number[]): Map<number, number> {
  const from = new Map<number, number>(); let q = [...new Set([...open, ...has])]; for (const n of q) from.set(n, -1);
  while (q.length) { const next: number[] = []; for (const n of q) if (TREE[n].kind !== 'key' || from.get(n) === -1) for (const l of TREE[n].links) if (!from.has(l) && !sleeps(open, l)) { from.set(l, n); next.push(l); } q = next; } return from;
}
/** The way to a node, in the order to take it. */
export const along = (from: ReadonlyMap<number, number>, id: number): number[] => { const out: number[] = []; for (let n = from.has(id) ? id : -1; n >= 0 && from.get(n)! >= 0; n = from.get(n)!) out.push(n); return out.reverse(); };
/** Shortest way from what is taken to a node, in the order to take it. Empty when there is none. */
export const pathTo = (open: Open, has: readonly number[], id: number): number[] => !TREE[id] || has.includes(id) || keysFull(has, id) ? [] : along(ways(open, has), id);
/** Everything on the way to every move and combo, for practice. */
export const everyArt = (): number[] => [...MOVE_NODES, ...COMBO_NODES].reduce<number[]>((n, id) => [...n, ...pathTo([MID], n, id)], []);
