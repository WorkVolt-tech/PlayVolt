// The six classes. Each has its own look, home magic, gift, growth, three weapons, defensive move and way of building a combo.
// A class is saved by its place in this list: only append.
/** Might, Finesse, Mind, Fortune, Vigour. Fixed order: it is part of weapons, classes and the tree. */
export const ATTRS = ['Might', 'Finesse', 'Mind', 'Fortune', 'Vigour'] as const;
export type Five = readonly [number, number, number, number, number];
/** An attribute at this value changes nothing. Above it helps, below it holds you back a little. */
export const EVEN = 7;
/** What stands in for the ordinary dodge or block of a class. */
export type Special = 'roll' | 'parry' | 'glide' | 'step' | 'slide' | 'brace';
export interface Class { id: string; name: string; blurb: string; /** Attributes at level 1, 35 in all. */ base: Five; /** Gained with every level, 3 in all. */ grow: Five; /** Element that answers from the start. */ el: number; gift: [name: string, text: string]; /** The weapons it carries, by index: one that strikes, one of magic, one that shoots. */ weapons: [number, number, number]; /** Three kinds of headgear and hair. */ styles: [string, string, string];
  special: Special; /** Its own defensive move. */ move: [name: string, text: string]; /** How its blows build on each other. */ combo: [name: string, text: string]; /** When the lift from that move holds, in words. */ after: string; /** How many times the combo can build, and for how many ticks it is remembered. */ flow: [max: number, time: number] }
/** One class with a bit of everything, and one for each attribute, in the order of ATTRS. */
export const CLASSES: readonly Class[] = [
  { id: 'waykeeper', name: 'Waykeeper', blurb: 'Knows every road and a little of everything. Never holds one weapon for long.', base: [7, 7, 7, 7, 7], grow: [0.6, 0.6, 0.6, 0.6, 0.6], el: 0, gift: ['Quick Study', 'Weapon mastery rises 25% faster'], weapons: [0, 9, 10], styles: ['Headband', 'Ponytail', 'Feathered cap'],
    special: 'roll', move: ['Turnabout', 'Attack out of a roll and you go straight to the finishing blow'], combo: ['Weaving', 'Change weapons in the middle of a combo and it carries on. Each change adds 8% damage, up to 24%'], after: 'after a roll', flow: [3, 240] },
  { id: 'emberthane', name: 'Emberthane', blurb: 'Raw strength and a slow fire. Big weapons, big swings, nothing left standing.', base: [13, 6, 3, 5, 8], grow: [1.4, 0.45, 0.2, 0.35, 0.6], el: 1, gift: ['Heavy Hand', 'Creatures are dazed 25% sooner'], weapons: [5, 8, 15], styles: ['Wild mane', 'War braids', 'Horned helm'],
    special: 'parry', move: ['Iron Answer', 'A longer moment to parry, and the shock staggers everything close to you'], combo: ['Stoking', 'Every blow that lands adds heat. After four, your next finishing blow or charged attack bursts into flame'], after: 'after a parry', flow: [4, 300] },
  { id: 'thornstrider', name: 'Thornstrider', blurb: 'A sure eye and a long leap. Most fights are over before they reach the ground.', base: [5, 13, 6, 6, 5], grow: [0.35, 1.4, 0.45, 0.45, 0.35], el: 0, gift: ['Long Eye', 'Everything you shoot flies 20% further'], weapons: [1, 18, 4], styles: ['Hood', 'Feathered hat', 'Long braid'],
    special: 'glide', move: ['Windborne', 'Leap over ground attacks. Keep holding to glide, even across water, and attack from the air'], combo: ['Rise and Fall', 'Each time you go from striking on the ground to striking from the air, or back, you do 8% more, up to 24%'], after: 'in the air and just after landing', flow: [3, 240] },
  { id: 'runesinger', name: 'Runesinger', blurb: 'The strongest spells, and weapons that feed them.', base: [4, 6, 13, 6, 6], grow: [0.25, 0.45, 1.4, 0.45, 0.45], el: 1, gift: ['Deep Cup', 'Mana returns 25% faster'], weapons: [7, 16, 17], styles: ['Pointed hat', 'Robe hood', 'Circlet'],
    special: 'step', move: ['False Note', 'Step back and leave an image of yourself behind. Creatures go for the image'], combo: ['Rising Verse', 'Each weapon hit makes your next spell 8% stronger, up to 40%'], after: 'after a back step', flow: [5, 480] },
  { id: 'gloamdancer', name: 'Gloamdancer', blurb: 'Lives by luck and critical hits, and is behind you before the answer.', base: [5, 8, 5, 13, 4], grow: [0.35, 0.6, 0.35, 1.4, 0.3], el: 3, gift: ['Light Feet', 'Sliding costs 25% less stamina'], weapons: [3, 19, 12], styles: ['Wide hat', 'Mask and hood', 'Bandana'],
    special: 'slide', move: ['Underneath', 'Slide under low branches and right through creatures, tripping them on the way'], combo: ['Patter', 'Combos never need to pause. Each hit adds 4% damage, up to 24%, and hits from behind do 20% more'], after: 'after a slide', flow: [6, 120] },
  { id: 'rimewarden', name: 'Rimewarden', blurb: 'Plate, patience and heavy arms. The last one still standing.', base: [7, 5, 4, 6, 13], grow: [0.5, 0.35, 0.3, 0.45, 1.4], el: 2, gift: ['Bulwark', 'Blocking costs 30% less stamina, and you take 5% less damage'], weapons: [2, 20, 13], styles: ['Open helm', 'Great helm', 'Bareheaded'],
    special: 'brace', move: ['Ice Wall', 'Brace behind a shield of ice that also covers your sides. Attack while bracing to bash'], combo: ['Held Breath', 'Each hit you block makes your next attack 35% stronger, up to three times'], after: 'after a blocked hit', flow: [3, 480] },
];
export const specialOf = (k: number): Special | null => CLASSES[k]?.special ?? null;
/** The class a weapon belongs to, or -1 for a stray: a rare find, for the classes in SUITS. */
export const ownerOf = (weapon: number) => CLASSES.findIndex(k => k.weapons.includes(weapon));
/** Which classes come across each stray, by its place in WEAPONS: the axe, the pistol and the rifle. */
const SUITS: Record<number, readonly number[]> = { 6: [1, 0], 11: [4, 0], 14: [2, 5] };
export const straysOf = (k: number) => Object.keys(SUITS).map(Number).filter(w => SUITS[w].includes(k));
/** Everyone can use the weapons of their class, and a stray they already have. Someone who has not chosen yet may hold anything. */
export const canUse = (k: number, weapon: number) => k < 0 || CLASSES[k].weapons.includes(weapon) || ownerOf(weapon) < 0;
/** Colour sets each class can wear. */
export const TONES = 4, STYLES = 3;
/** Class, headgear and colours in one small number, for the picture and for other players. -1: not chosen yet. Thousands and up are the gear on top, from packWorn. */
export const packLook = (k: number, style: number, tone: number) => k < 0 ? -1 : k * 100 + style * 10 + tone;
export const readLook = (n: number): [cls: number, style: number, tone: number] => [Math.floor(n % 1000 / 100), Math.floor(n / 10) % 10, n % 10];
