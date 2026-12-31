// Attributes, and the arts of fighting: seven defensive moves and six ways to build a combo. Each is learned on its own, never
// chosen for good, and a hero uses one move and one combo at a time. Attributes, weapons and looks do not depend on them.
// Moves, combos and styles are saved by their place in these lists: only append.
/** Might, Finesse, Mind, Fortune, Vigour. Fixed order: it is part of weapons, gear and the tree. */
export const ATTRS = ['Might', 'Finesse', 'Mind', 'Fortune', 'Vigour'] as const;
/** An attribute at this value changes nothing. Above it helps, below it holds you back a little. */
export const EVEN = 7;
/** Everyone starts with the same attributes, and gains the same with every level. The rest comes from the tree and from gear. */
export const BASE = 7, GROW = 0.75;
/** What stands in for the ordinary dodge or block. */
export type Special = 'roll' | 'parry' | 'glide' | 'step' | 'slide' | 'brace' | 'long';
export interface Art { name: string; text: string }
export interface Move extends Art { id: Special; /** What it is, in a word or two. */ kind: string }
/** The first is the one everybody can do. */
export const MOVES: readonly Move[] = [
  { id: 'roll', kind: 'Roll', name: 'Turnabout', text: 'Attack out of a roll and you go straight to the finishing blow' },
  { id: 'parry', kind: 'Parry', name: 'Iron Answer', text: 'A longer moment to parry, and the shock staggers everything close to you' },
  { id: 'glide', kind: 'Glide', name: 'Windborne', text: 'Leap over ground attacks. Keep holding to glide, even across water, and attack from the air' },
  { id: 'step', kind: 'Back step', name: 'False Note', text: 'Step back and leave an image of yourself behind. Creatures go for the image' },
  { id: 'slide', kind: 'Slide', name: 'Underneath', text: 'Slide under low branches and right through creatures, tripping them on the way' },
  { id: 'brace', kind: 'Brace', name: 'Ice Wall', text: 'Brace behind a shield of ice that also covers your sides. Attack while bracing to bash' },
  { id: 'long', kind: 'Long roll', name: 'Wide Berth', text: 'Roll half as far again and stay out of reach for longer. Attack out of it and you go straight to the finishing blow' },
];
export const moveIs = (k: number, id: Special) => MOVES[k]?.id === id;
/** Does this move begin with an ordinary roll? The Long roll does everything the plain one does. */
export const rolls = (k: number) => moveIs(k, 'roll') || moveIs(k, 'long');
export interface Combo extends Art { /** How many times it can build, and for how many ticks it is remembered. */ flow: [max: number, time: number]; /** The move it cannot do without. */ needs?: number }
export const COMBOS: readonly Combo[] = [
  { name: 'Weaving', text: 'Change weapons in the middle of a combo and it carries on. Each change adds 8% damage, up to 24%', flow: [3, 240] },
  { name: 'Stoking', text: 'Every blow that lands adds heat. After four, your next finishing blow or charged attack bursts into flame', flow: [4, 300] },
  { name: 'Rise and Fall', text: 'Each time you go from striking on the ground to striking from the air, or back, you do 8% more, up to 24%', flow: [3, 240], needs: 2 },
  { name: 'Rising Verse', text: 'Each weapon hit makes your next spell 8% stronger, up to 40%', flow: [5, 480] },
  { name: 'Patter', text: 'Combos never need to pause. Each hit adds 4% damage, up to 24%, and hits from behind do 20% more', flow: [6, 120] },
  { name: 'Held Breath', text: 'Each hit you block makes your next attack 35% stronger, up to three times', flow: [3, 480] },
];
export const specialOf = (k: number): Special | null => MOVES[k]?.id ?? null;
/** The six classes of before. Move and combo number i were theirs. They live on as the names of six old schools, in saves from that time, and in ready-made heroes. */
export interface Style { name: string; /** Its element. */ el: number; /** The weapons it knew best, by index: one that strikes, one of magic, one that shoots. */ weapons: [number, number, number] }
export const STYLES: readonly Style[] = [
  { name: 'Waykeeper', el: 0, weapons: [0, 9, 10] }, { name: 'Emberthane', el: 1, weapons: [5, 8, 15] }, { name: 'Thornstrider', el: 0, weapons: [1, 18, 4] },
  { name: 'Runesinger', el: 1, weapons: [7, 16, 17] }, { name: 'Gloamdancer', el: 3, weapons: [3, 19, 12] }, { name: 'Rimewarden', el: 2, weapons: [2, 20, 13] },
];
/** The school a move comes from. */
export const schoolOf = (k: number) => rolls(k) ? 0 : Math.max(0, k);
/** The school that knew a weapon best, or -1 for the axe, the pistol and the rifle. */
export const ownerOf = (weapon: number) => STYLES.findIndex(k => k.weapons.includes(weapon));
/** What an adventurer sets out with, one of each kind. An empty hand always goes back to one of these. */
export const STARTERS = [0, 16, 4] as const;
