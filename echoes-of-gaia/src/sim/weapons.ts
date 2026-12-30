// The five weapons. Everyone carries two and can swap in a fight. All timings are in ticks, 60 a second.
// Each is learned by using it: see mastery in progress.ts.
export interface Move { /** Dangerous from tick a to tick b, over at end. */ a: number; b: number; end: number; reach: number; /** Cosine of the half-angle that is hit. */ arc: number; mul: number; /** Step forward. */ push: number; knock: number; poise: number }
/** What letting go of a held attack does. speed: tiles a second while a..b lasts. */
export interface Charged { name: string; text: string; a: number; b: number; end: number; reach: number; arc: number; mul: number; speed: number; knock: number; poise: number }
export type WeaponId = 'sword' | 'spear' | 'hammer' | 'knives' | 'bow';
export interface Weapon { id: WeaponId; name: string; blurb: string; /** Fires instead of striking. */ shot: boolean; steps: [Move, Move, Move]; charged: Charged; /** Mastery 15, 20 and 30. */ tech: [string, string]; trait: [string, string]; ult: [string, string] }
const m = (a: number, b: number, end: number, reach: number, arc: number, mul: number, push: number, knock: number, poise: number): Move => ({ a, b, end, reach, arc, mul, push, knock, poise });
export const WEAPONS: readonly Weapon[] = [
  { id: 'sword', name: 'Sword', blurb: 'Even and quick to answer. Good against anything.', shot: false,
    steps: [m(5, 9, 19, 1.55, 0.25, 1, 3.2, 4, 1), m(4, 8, 18, 1.55, 0.25, 1, 3.2, 4, 1), m(8, 13, 30, 1.9, -0.1, 1.6, 5.5, 9, 2)],
    charged: { name: 'Whirl', text: 'Spin and strike everything around you', a: 4, b: 16, end: 32, reach: 2.4, arc: -2, mul: 2.4, speed: 3, knock: 9, poise: 4 },
    tech: ['Long Arc', 'Whirl also throws a cutting crescent ahead'], trait: ['Answer', 'After a dodge, your next sword hit within 1.5 seconds is critical'], ult: ['Gale of Blades', 'Three whirls in a row, then a crescent in every direction'] },
  { id: 'spear', name: 'Spear', blurb: 'Long, narrow thrusts that keep trouble at a distance.', shot: false,
    steps: [m(6, 10, 21, 2.35, 0.86, 0.95, 2.6, 4, 1), m(6, 10, 21, 2.35, 0.86, 0.95, 2.6, 4, 1), m(9, 15, 32, 2.7, 0.8, 1.65, 6.5, 8, 2)],
    charged: { name: 'Lance Rush', text: 'Charge ahead and strike everything in your path', a: 5, b: 22, end: 36, reach: 1.9, arc: 0.1, mul: 2.5, speed: 13, knock: 6, poise: 4 },
    tech: ['Unbroken Line', 'Lance Rush travels 40% further'], trait: ['Full Reach', 'Hits near the tip do 25% more damage'], ult: ['Starfall', 'Spears of light fall on up to eight creatures around you'] },
  { id: 'hammer', name: 'Hammer', blurb: 'Slow and crushing. Breaks a guard and dazes quickly.', shot: false,
    steps: [m(12, 17, 34, 1.75, 0.1, 1.85, 3.4, 9, 2.5), m(12, 17, 34, 1.75, 0.1, 1.85, 3.4, 9, 2.5), m(17, 22, 46, 2, 0, 2.7, 5, 12, 4)],
    charged: { name: 'Groundbreaker', text: 'Slam the ground and throw back everything near', a: 16, b: 17, end: 44, reach: 2.5, arc: -2, mul: 3.3, speed: 0, knock: 12, poise: 8 },
    tech: ['Aftershock', 'Groundbreaker is followed by a second, wider shock'], trait: ['Unmoved', 'Being hit does not interrupt your hammer swings'], ult: ["Mountain's Fall", 'One enormous slam that dazes everything it touches'] },
  { id: 'knives', name: 'Twin knives', blurb: 'A blur of cuts at close range. Best from behind.', shot: false,
    steps: [m(3, 6, 12, 1.3, 0.2, 0.6, 3.6, 2, 0.6), m(3, 6, 12, 1.3, 0.2, 0.6, 3.6, 2, 0.6), m(4, 9, 19, 1.45, 0, 1.1, 5, 5, 1.2)],
    charged: { name: 'Slipstream', text: 'Dash through creatures, untouchable, cutting each one', a: 2, b: 12, end: 24, reach: 1.25, arc: -2, mul: 2.1, speed: 24, knock: 2, poise: 3 },
    tech: ['Afterimage', 'Everything Slipstream cuts is cut a second time'], trait: ['Unseen', 'Hits from behind do 40% more damage'], ult: ['Hundred Steps', 'Strike up to six creatures nearby, one after another'] },
  { id: 'bow', name: 'Bow', blurb: 'Arrows from a safe distance. Weak when cornered.', shot: true,
    steps: [m(8, 9, 24, 8, 0.9, 0.8, 0, 3, 0.8), m(8, 9, 24, 8, 0.9, 0.8, 0, 3, 0.8), m(11, 12, 34, 8, 0.9, 1.35, -2, 7, 1.6)],
    charged: { name: 'Piercing Shot', text: 'One arrow that passes through everything', a: 5, b: 6, end: 26, reach: 11, arc: 0.9, mul: 2.6, speed: -3, knock: 7, poise: 3 },
    tech: ['Split Flight', 'Piercing Shot becomes three arrows'], trait: ['Fourth Feather', 'Every fourth arrow is critical'], ult: ['Rain of Arrows', 'Arrows pour onto the ground ahead for over a second'] },
];
/** Ticks held for a charged attack and for the ultimate, and how long the ultimate rests afterwards. */
export const CHARGE = 40, ULT_HOLD = 95, ULT_REST = 1200, ULT = { a: 12, end: 62, safe: 46 };
