// The six fighting styles. A style is a defensive move, a way of building a combo and a gift. It is learned, never chosen for good:
// a hero may know several and uses one at a time. Attributes, weapons and looks do not depend on it.
// A style is saved by its place in this list: only append.
/** Might, Finesse, Mind, Fortune, Vigour. Fixed order: it is part of weapons, gear and the tree. */
export const ATTRS = ['Might', 'Finesse', 'Mind', 'Fortune', 'Vigour'] as const;
/** An attribute at this value changes nothing. Above it helps, below it holds you back a little. */
export const EVEN = 7;
/** Everyone starts with the same attributes, and gains the same with every level. The rest comes from the tree and from gear. */
export const BASE = 7, GROW = 0.75;
/** What stands in for the ordinary dodge or block in a style. */
export type Special = 'roll' | 'parry' | 'glide' | 'step' | 'slide' | 'brace';
export interface Style { id: string; name: string; blurb: string; /** The element its part of the tree is about. */ el: number; gift: [name: string, text: string]; /** The weapons its part of the tree knows best, by index: one that strikes, one of magic, one that shoots. */ weapons: [number, number, number]; 
  special: Special; /** Its own defensive move. */ move: [name: string, text: string]; /** How its blows build on each other. */ combo: [name: string, text: string]; /** When the lift from that move holds, in words. */ after: string; /** How many times the combo can build, and for how many ticks it is remembered. */ flow: [max: number, time: number] }
/** The first is the one every adventurer knows from the start. */
export const STYLES: readonly Style[] = [
  { id: 'waykeeper', name: 'Waykeeper', blurb: 'Knows every road and a little of everything. Never holds one weapon for long.', el: 0, gift: ['Quick Study', 'Weapon mastery rises 25% faster'], weapons: [0, 9, 10],
    special: 'roll', move: ['Turnabout', 'Attack out of a roll and you go straight to the finishing blow'], combo: ['Weaving', 'Change weapons in the middle of a combo and it carries on. Each change adds 8% damage, up to 24%'], after: 'after a roll', flow: [3, 240] },
  { id: 'emberthane', name: 'Emberthane', blurb: 'Raw strength and a slow fire. Big weapons, big swings, nothing left standing.', el: 1, gift: ['Heavy Hand', 'Creatures are dazed 25% sooner'], weapons: [5, 8, 15],
    special: 'parry', move: ['Iron Answer', 'A longer moment to parry, and the shock staggers everything close to you'], combo: ['Stoking', 'Every blow that lands adds heat. After four, your next finishing blow or charged attack bursts into flame'], after: 'after a parry', flow: [4, 300] },
  { id: 'thornstrider', name: 'Thornstrider', blurb: 'A sure eye and a long leap. Most fights are over before they reach the ground.', el: 0, gift: ['Long Eye', 'Everything you shoot flies 20% further'], weapons: [1, 18, 4],
    special: 'glide', move: ['Windborne', 'Leap over ground attacks. Keep holding to glide, even across water, and attack from the air'], combo: ['Rise and Fall', 'Each time you go from striking on the ground to striking from the air, or back, you do 8% more, up to 24%'], after: 'in the air and just after landing', flow: [3, 240] },
  { id: 'runesinger', name: 'Runesinger', blurb: 'The strongest spells, and weapons that feed them.', el: 1, gift: ['Deep Cup', 'Mana returns 25% faster'], weapons: [7, 16, 17],
    special: 'step', move: ['False Note', 'Step back and leave an image of yourself behind. Creatures go for the image'], combo: ['Rising Verse', 'Each weapon hit makes your next spell 8% stronger, up to 40%'], after: 'after a back step', flow: [5, 480] },
  { id: 'gloamdancer', name: 'Gloamdancer', blurb: 'Lives by luck and critical hits, and is behind you before the answer.', el: 3, gift: ['Light Feet', 'Sliding costs 25% less stamina'], weapons: [3, 19, 12],
    special: 'slide', move: ['Underneath', 'Slide under low branches and right through creatures, tripping them on the way'], combo: ['Patter', 'Combos never need to pause. Each hit adds 4% damage, up to 24%, and hits from behind do 20% more'], after: 'after a slide', flow: [6, 120] },
  { id: 'rimewarden', name: 'Rimewarden', blurb: 'Plate, patience and heavy arms. The last one still standing.', el: 2, gift: ['Bulwark', 'Blocking costs 30% less stamina, and you take 5% less damage'], weapons: [2, 20, 13],
    special: 'brace', move: ['Ice Wall', 'Brace behind a shield of ice that also covers your sides. Attack while bracing to bash'], combo: ['Held Breath', 'Each hit you block makes your next attack 35% stronger, up to three times'], after: 'after a blocked hit', flow: [3, 480] },
];
export const specialOf = (k: number): Special | null => STYLES[k]?.special ?? null;
/** The style whose part of the tree is about a weapon, or -1 for the axe, the pistol and the rifle. */
export const ownerOf = (weapon: number) => STYLES.findIndex(k => k.weapons.includes(weapon));
/** What an adventurer sets out with, one of each kind. An empty hand always goes back to one of these. */
export const STARTERS = [0, 16, 4] as const;
