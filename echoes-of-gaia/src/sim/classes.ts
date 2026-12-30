// The six classes. Each has its own look, home magic, gift, growth and three weapons.
// A class is saved by its place in this list: only append.
/** Might, Finesse, Mind, Fortune, Vigour. Fixed order: it is part of weapons, classes and the tree. */
export const ATTRS = ['Might', 'Finesse', 'Mind', 'Fortune', 'Vigour'] as const;
export type Five = readonly [number, number, number, number, number];
/** An attribute at this value changes nothing. Above it helps, below it holds you back a little. */
export const EVEN = 7;
export interface Class { id: string; name: string; blurb: string; /** Attributes at level 1, 35 in all. */ base: Five; /** Gained with every level, 3 in all. */ grow: Five; /** Element that answers from the start. */ el: number; gift: [name: string, text: string]; /** The only weapons it can use, by index. The first two are carried at the start. */ weapons: [number, number, number]; /** Three kinds of headgear and hair. */ styles: [string, string, string] }
/** One class with a bit of everything, and one for each attribute, in the order of ATTRS. */
export const CLASSES: readonly Class[] = [
  { id: 'adventurer', name: 'Adventurer', blurb: 'A bit of everything, and quick to learn all of it.', base: [7, 7, 7, 7, 7], grow: [0.6, 0.6, 0.6, 0.6, 0.6], el: 0, gift: ['Quick Study', 'Weapon mastery rises 25% faster'], weapons: [0, 1, 9], styles: ['Headband', 'Ponytail', 'Feathered cap'] },
  { id: 'warrior', name: 'Warrior', blurb: 'Raw strength. Big weapons, big swings, nothing left standing.', base: [13, 6, 3, 5, 8], grow: [1.4, 0.45, 0.2, 0.35, 0.6], el: 1, gift: ['Heavy Hand', 'Creatures are dazed 25% sooner'], weapons: [5, 6, 8], styles: ['Wild mane', 'War braids', 'Horned helm'] },
  { id: 'ranger', name: 'Ranger', blurb: 'A sure eye and a long reach. Most fights end before they arrive.', base: [5, 13, 6, 6, 5], grow: [0.35, 1.4, 0.45, 0.45, 0.35], el: 0, gift: ['Long Eye', 'Everything you shoot flies 20% further'], weapons: [4, 10, 14], styles: ['Hood', 'Feathered hat', 'Long braid'] },
  { id: 'mage', name: 'Mage', blurb: 'The strongest spells and the mana to keep casting them.', base: [4, 6, 13, 6, 6], grow: [0.25, 0.45, 1.4, 0.45, 0.45], el: 1, gift: ['Deep Cup', 'Mana returns 25% faster'], weapons: [16, 17, 7], styles: ['Pointed hat', 'Robe hood', 'Circlet'] },
  { id: 'rogue', name: 'Rogue', blurb: 'Lives by luck and critical hits, and is gone before the answer.', base: [5, 8, 5, 13, 4], grow: [0.35, 0.6, 0.35, 1.4, 0.3], el: 3, gift: ['Light Feet', 'Dodging costs 25% less stamina'], weapons: [3, 11, 12], styles: ['Wide hat', 'Mask and hood', 'Bandana'] },
  { id: 'guardian', name: 'Guardian', blurb: 'Plate, patience and heavy arms. The last one still standing.', base: [7, 5, 4, 6, 13], grow: [0.5, 0.35, 0.3, 0.45, 1.4], el: 2, gift: ['Bulwark', 'Blocking costs 30% less stamina, and you take 5% less damage'], weapons: [2, 15, 13], styles: ['Open helm', 'Great helm', 'Bareheaded'] },
];
/** The class a weapon belongs to. */
export const ownerOf = (weapon: number) => CLASSES.findIndex(k => k.weapons.includes(weapon));
/** Someone who has not chosen yet may hold anything. */
export const canUse = (k: number, weapon: number) => k < 0 || CLASSES[k].weapons.includes(weapon);
/** Colour sets each class can wear. */
export const TONES = 4, STYLES = 3;
/** Class, headgear and colours in one small number, for the picture and for other players. -1: not chosen yet. */
export const packLook = (k: number, style: number, tone: number) => k < 0 ? -1 : k * 100 + style * 10 + tone;
export const readLook = (n: number): [cls: number, style: number, tone: number] => [Math.floor(n / 100), Math.floor(n / 10) % 10, n % 10];
