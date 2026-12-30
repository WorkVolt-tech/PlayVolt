// The six peoples of the island. Each has its own body, home magic, gift and growth, and any of them can use any weapon.
// A people is saved by its place in this list: only append.
/** Might, Finesse, Mind, Fortune, Vigour. Fixed order: it is part of weapons, peoples and the tree. */
export const ATTRS = ['Might', 'Finesse', 'Mind', 'Fortune', 'Vigour'] as const;
export type Five = readonly [number, number, number, number, number];
/** An attribute at this value changes nothing. Above it helps, below it holds you back a little. */
export const EVEN = 7;
export interface Kin { id: string; name: string; blurb: string; /** Attributes at level 1, 35 in all. */ base: Five; /** Gained with every level, 3 in all. */ grow: Five; /** Element that answers from the start. */ el: number; gift: [name: string, text: string]; /** Weapons carried at first, by index. */ start: [number, number]; styles: [string, string, string] }
export const KIN: readonly Kin[] = [
  { id: 'hearthkin', name: 'Hearthkin', blurb: 'Villagers of the meadows. Good at everything they stay with.', base: [7, 7, 7, 7, 7], grow: [0.6, 0.6, 0.6, 0.6, 0.6], el: 0, gift: ['Quick Study', 'Weapon mastery rises 25% faster'], start: [0, 10], styles: ['Swept', 'Long tail', 'Bob'] },
  { id: 'fernfolk', name: 'Fernfolk', blurb: 'Antlered wanderers with leaves for hair. Patient and sharp-eyed.', base: [5, 11, 9, 6, 4], grow: [0.3, 1.2, 0.7, 0.5, 0.3], el: 0, gift: ['Long Eye', 'Everything you shoot flies 20% further'], start: [4, 1], styles: ['Fern crown', 'Willow', 'Thistle'] },
  { id: 'emberkin', name: 'Emberkin', blurb: 'Fox-eared tricksters of the warm woods. Quick, lucky, gone.', base: [5, 10, 6, 10, 4], grow: [0.35, 1, 0.35, 1, 0.3], el: 1, gift: ['Light Paws', 'Dodging costs 25% less stamina'], start: [3, 11], styles: ['Tousled', 'Mane', 'Topknot'] },
  { id: 'gloamling', name: 'Gloamling', blurb: 'Small moth-winged night folk. Magic comes to them like breath.', base: [4, 6, 12, 9, 4], grow: [0.2, 0.5, 1.2, 0.8, 0.3], el: 3, gift: ['Night Cup', 'Mana returns 25% faster'], start: [17, 7], styles: ['Downy', 'Hooded', 'Silk'] },
  { id: 'rimehorn', name: 'Rimehorn', blurb: 'Tall horned herders of the snowfields. Calm, and very hard to move.', base: [8, 4, 9, 4, 10], grow: [0.6, 0.3, 0.9, 0.3, 0.9], el: 2, gift: ['Winter Coat', 'You take 8% less damage'], start: [16, 6], styles: ['Shaggy', 'Braids', 'Cropped'] },
  { id: 'stoneborn', name: 'Stoneborn', blurb: 'Broad folk of living rock and moss. They hit once.', base: [11, 4, 4, 5, 11], grow: [1.2, 0.25, 0.25, 0.3, 1], el: 1, gift: ['Bedrock', 'Blocking costs 30% less stamina'], start: [2, 8], styles: ['Mossy', 'Crystal', 'Bare rock'] },
];
/** Colour sets each people can wear. */
export const TONES = 4, STYLES = 3;
/** People, hair and colours in one small number, for the picture and for other players. -1: not chosen yet. */
export const packLook = (k: number, style: number, tone: number) => k < 0 ? -1 : k * 100 + style * 10 + tone;
export const readLook = (n: number): [kin: number, style: number, tone: number] => [Math.floor(n / 100), Math.floor(n / 10) % 10, n % 10];
