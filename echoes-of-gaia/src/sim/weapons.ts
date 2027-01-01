// Every weapon. Every hero can use them all, and carries three. All timings are in ticks, 60 a second.
// Each is learned by using it: see mastery in progress.ts. A weapon is saved by its place in this list: only append.
export interface Move { /** Dangerous from tick a to tick b, over at end. */ a: number; b: number; end: number; reach: number; /** Cosine of the half-angle that is hit. */ arc: number; mul: number; /** Step forward. */ push: number; knock: number; poise: number }
/** What letting go of a held attack does. speed: tiles a second while a..b lasts. */
export interface Charged { name: string; text: string; a: number; b: number; end: number; reach: number; arc: number; mul: number; speed: number; knock: number; poise: number }
export type WeaponId = 'sword' | 'spear' | 'hammer' | 'knives' | 'bow' | 'greatsword' | 'axe' | 'scythe' | 'gauntlets' | 'whip' | 'crossbow' | 'pistol' | 'revolver' | 'repeater' | 'rifle' | 'cannon' | 'staff' | 'wand' | 'lantern' | 'cards' | 'bell' | 'trident' | 'quarterstaff' | 'warshield';
/** How a weapon that shoots does it. */
export interface Shot { kind: 'arrow' | 'quarrel' | 'bullet' | 'shell' | 'mote' | 'spark' | 'card'; speed: number; /** Creatures it passes through. */ pierce?: number; /** Shots in one attack, this many ticks apart. */ burst?: [n: number, gap: number]; /** Radius of the burst where it lands. */ blast?: number; /** Turns towards creatures. */ seek?: boolean }
export type Family = 'Blades' | 'Heavy' | 'Reach' | 'Bows' | 'Firearms' | 'Channels';
/** strike and shot are physical. magic carries the element of the last spell cast. */
export type Way = 'strike' | 'magic' | 'shot';
/** How heavy a weapon is in the hand. No attack ever costs stamina or is refused for lack of it. */
export type Weight = 0 | 1 | 2;
/** roll: what a dodge costs. breath: how fast stamina returns while attacking. guard: what a blocked blow costs a striking weapon. All multiply. Bots fell to the first elder twice as often when heavy weapons paid more than this. */
export const WEIGHTS: readonly { name: string; roll: number; breath: number; guard: number }[] = [{ name: 'Light', roll: 0.85, breath: 1, guard: 1.1 }, { name: 'Even', roll: 1, breath: 1, guard: 1 }, { name: 'Heavy', roll: 1.05, breath: 0.75, guard: 0.8 }];
const LIGHT: readonly WeaponId[] = ['knives', 'gauntlets', 'whip', 'pistol', 'wand', 'cards'], HEAVY: readonly WeaponId[] = ['hammer', 'greatsword', 'axe', 'crossbow', 'repeater', 'cannon', 'bell', 'warshield'];
export const weightOf = (w: number): Weight => LIGHT.includes(WEAPONS[w].id) ? 0 : HEAVY.includes(WEAPONS[w].id) ? 2 : 1;
export interface Weapon { id: WeaponId; name: string; family: Family; way: Way; blurb: string; /** Attributes that make it stronger: the first counts double. Index in ATTRS. */ fit: [number, number]; /** Fires instead of striking. */ shot: Shot | null; /** Keeps firing while attack is held, and can move meanwhile. */ auto?: boolean; steps: [Move, Move, Move]; charged: Charged; /** Mastery 15, 20 and 30. */ tech: [string, string]; trait: [string, string]; ult: [string, string] }
const m = (a: number, b: number, end: number, reach: number, arc: number, mul: number, push: number, knock: number, poise: number): Move => ({ a, b, end, reach, arc, mul, push, knock, poise });
const twice = (x: Move, y: Move): [Move, Move, Move] => [x, x, y];
const c = (name: string, text: string, a: number, b: number, end: number, reach: number, arc: number, mul: number, speed: number, knock: number, poise: number): Charged => ({ name, text, a, b, end, reach, arc, mul, speed, knock, poise });
const MIG = 0, FIN = 1, MIN = 2, FOR = 3, VIG = 4;
export const WEAPONS: readonly Weapon[] = [
  { id: 'sword', name: 'Sword', family: 'Blades', way: 'strike', fit: [VIG, FIN], blurb: 'Even and quick to answer. Good against anything.', shot: null,
    steps: [m(5, 9, 19, 1.55, 0.25, 1, 3.2, 4, 1), m(4, 8, 18, 1.55, 0.25, 1, 3.2, 4, 1), m(8, 13, 30, 1.9, -0.1, 1.6, 5.5, 9, 2)],
    charged: c('Whirl', 'Spin and strike everything around you', 4, 16, 32, 2.4, -2, 2.4, 3, 9, 4),
    tech: ['Long Arc', 'Whirl also throws a cutting crescent ahead'], trait: ['Answer', 'After a dodge, your next sword hit within 1.5 seconds is critical'], ult: ['Gale of Blades', 'Three whirls in a row, then a crescent in every direction'] },
  { id: 'spear', name: 'Spear', family: 'Reach', way: 'strike', fit: [VIG, FIN], blurb: 'Long, narrow thrusts that keep trouble at a distance.', shot: null,
    steps: twice(m(6, 10, 21, 2.35, 0.86, 0.95, 2.6, 4, 1), m(9, 15, 32, 2.7, 0.8, 1.65, 6.5, 8, 2)),
    charged: c('Lance Rush', 'Charge ahead and strike everything in your path', 5, 22, 36, 1.9, 0.1, 2.5, 13, 6, 4),
    tech: ['Unbroken Line', 'Lance Rush travels 40% further'], trait: ['Full Reach', 'Hits near the tip do 25% more damage'], ult: ['Starfall', 'Spears of light fall on up to eight creatures around you'] },
  { id: 'hammer', name: 'Hammer', family: 'Heavy', way: 'strike', fit: [MIG, VIG], blurb: 'Slow and crushing. Breaks a guard and dazes quickly.', shot: null,
    steps: twice(m(12, 17, 34, 1.75, 0.1, 1.85, 3.4, 9, 2.5), m(17, 22, 46, 2, 0, 2.7, 5, 12, 4)),
    charged: c('Groundbreaker', 'Slam the ground and throw back everything near', 16, 17, 44, 2.5, -2, 3.3, 0, 12, 8),
    tech: ['Aftershock', 'Groundbreaker is followed by a second, wider shock'], trait: ['Unmoved', 'Being hit does not interrupt your hammer swings'], ult: ["Mountain's Fall", 'One enormous slam that dazes everything it touches'] },
  { id: 'knives', name: 'Twin knives', family: 'Blades', way: 'strike', fit: [FOR, FIN], blurb: 'A blur of cuts at close range. Best from behind.', shot: null,
    steps: twice(m(3, 6, 12, 1.3, 0.2, 0.6, 3.6, 2, 0.6), m(4, 9, 19, 1.45, 0, 1.1, 5, 5, 1.2)),
    charged: c('Slipstream', 'Dash through creatures, untouchable, cutting each one', 2, 12, 24, 1.25, -2, 2.1, 24, 2, 3),
    tech: ['Afterimage', 'Everything Slipstream cuts is cut a second time'], trait: ['Unseen', 'Hits from behind do 40% more damage'], ult: ['Hundred Steps', 'Strike up to six creatures nearby, one after another'] },
  { id: 'bow', name: 'Bow', family: 'Bows', way: 'shot', fit: [FIN, FOR], blurb: 'Arrows from a safe distance. Weak when cornered.', shot: { kind: 'arrow', speed: 19 },
    steps: twice(m(8, 9, 24, 8, 0.9, 0.88, 0, 3, 0.8), m(11, 12, 34, 8, 0.9, 1.5, -2, 7, 1.6)),
    charged: c('Piercing Shot', 'One arrow that passes through everything', 5, 6, 26, 11, 0.9, 2.6, -3, 7, 3),
    tech: ['Split Flight', 'Piercing Shot becomes three arrows'], trait: ['Fourth Feather', 'Every fourth arrow is critical'], ult: ['Rain of Arrows', 'Arrows pour onto the ground ahead for over a second'] },
  { id: 'greatsword', name: 'Greatsword', family: 'Heavy', way: 'strike', fit: [MIG, VIG], blurb: 'Sweeps wide enough for a whole pack. Commit to every one.', shot: null,
    steps: twice(m(11, 16, 33, 2.2, -0.1, 1.7, 3, 8, 2), m(15, 21, 44, 2.4, -0.3, 2.45, 4.5, 12, 3)),
    charged: c('Earthsplitter', 'Bring it down and tear a crack through the ground ahead', 16, 17, 44, 1.6, -2, 2.2, 0, 9, 5),
    tech: ['Long Fault', 'The crack runs almost twice as far'], trait: ['First Word', 'Creatures above 70% health take 25% more damage'], ult: ["World's Edge", 'Five cracks fan out across everything ahead'] },
  { id: 'axe', name: 'Axe', family: 'Heavy', way: 'strike', fit: [MIG, FOR], blurb: 'Short, brutal chops that leave a mark.', shot: null,
    steps: twice(m(9, 13, 27, 1.6, 0.15, 1.4, 3, 6, 1.8), m(13, 18, 38, 1.75, 0, 2.25, 4.5, 9, 2.6)),
    charged: c('Timberwheel', 'Spin twice while moving, striking everything each time', 5, 28, 42, 2, -2, 1.45, 5, 5, 2.5),
    tech: ['Third Turn', 'Timberwheel spins and strikes a third time'], trait: ['Open Wound', 'Axe hits leave a wound that bleeds for 3 seconds'], ult: ['The Last Tree', 'One vast cleave. Creatures below half health take double damage'] },
  { id: 'scythe', name: 'Scythe', family: 'Reach', way: 'strike', fit: [VIG, MIN], blurb: 'Wide, sweeping cuts, and something back for every life taken.', shot: null,
    steps: twice(m(10, 15, 30, 2.1, -0.25, 1.35, 2.2, 3, 1.2), m(13, 20, 38, 2.3, -0.6, 2.1, 3, 5, 2)),
    charged: c('Gather In', 'A full turn that drags creatures towards you', 12, 18, 38, 3, -2, 2.3, 0, -9, 3),
    tech: ['Second Reaping', 'Gather In is followed by another cut'], trait: ['Harvest Home', 'Defeating a creature with the scythe returns 4% health'], ult: ['Low Moon', 'Two enormous turns of a blade made of light'] },
  { id: 'gauntlets', name: 'Gauntlet', family: 'Heavy', way: 'magic', fit: [FOR, MIG], blurb: 'No reach at all, and no pause either. The strikes carry the element of your last spell.', shot: null,
    steps: twice(m(3, 6, 11, 1.2, 0.3, 0.62, 3.6, 2, 0.9), m(6, 10, 20, 1.35, 0.2, 1.25, 5, 8, 2)),
    charged: c('Skybreaker', 'A rising blow that dazes most creatures outright', 5, 9, 28, 1.6, 0, 2.7, 7, 11, 9),
    tech: ['Ringing Blow', 'Skybreaker also strikes everything around you'], trait: ['Tenth Bell', 'Every tenth hit sends out a shock'], ult: ['Avalanche of Fists', 'Sixteen blows in a breath, then one that throws everything back'] },
  { id: 'whip', name: 'Whip', family: 'Reach', way: 'magic', fit: [FOR, MIN], blurb: 'Bites from three steps away and keeps a crowd in line. It carries the element of your last spell.', shot: null,
    steps: [m(9, 12, 26, 3.1, 0.88, 1.05, 0, 4, 1), m(7, 11, 24, 3.1, 0.72, 0.98, 0, 3, 1), m(12, 15, 32, 3.5, 0.9, 1.65, 0, 6, 1.8)],
    charged: c('Lashing Ring', 'The whip circles you three times, slowing what it touches', 6, 34, 44, 3, -2, 0.95, 1.5, 2, 1.2),
    tech: ['Grasp', 'Lashing Ring also draws creatures closer'], trait: ['Binding', 'The third lash holds a creature for 0.7 seconds'], ult: ['Coil', 'Drag up to six creatures to your feet and daze them'] },
  { id: 'crossbow', name: 'Crossbow', family: 'Bows', way: 'shot', fit: [FIN, MIG], blurb: 'Slow to wind. Every bolt goes on through the first creature.', shot: { kind: 'quarrel', speed: 24, pierce: 1 },
    steps: twice(m(10, 11, 36, 9, 0.9, 1.22, -1, 5, 1.2), m(12, 13, 42, 9, 0.9, 1.7, -2, 8, 2)),
    charged: c('Three Strings', 'Three bolts at once', 6, 7, 32, 9, 0.9, 1.35, -3, 6, 2),
    tech: ['Heavy Heads', 'Those bolts pass through everything'], trait: ['Bursting Bolts', 'Bolts burst where they hit, hurting creatures close by'], ult: ['Gatebreaker', 'One huge bolt that bursts again and again as it flies'] },
  { id: 'pistol', name: 'Pistol', family: 'Firearms', way: 'shot', fit: [FOR, FIN], blurb: 'Light, quick and polite about it.', shot: { kind: 'bullet', speed: 24 },
    steps: twice(m(4, 5, 13, 6.5, 0.9, 0.44, 0, 1, 0.4), m(5, 6, 19, 6.5, 0.9, 0.66, -1, 3, 0.8)),
    charged: c('Double Tap', 'Two quick shots, both critical', 4, 11, 26, 7.5, 0.9, 0.95, -1, 4, 1.4),
    tech: ['Triple Tap', 'Double Tap becomes three shots'], trait: ['Lucky Six', 'Every sixth shot is critical'], ult: ['Carousel', 'Turn and fire thirty shots. Every other one finds a creature'] },
  { id: 'revolver', name: 'Revolver', family: 'Firearms', way: 'shot', fit: [FIN, MIG], blurb: 'A heavy shot with a long breath after it.', shot: { kind: 'bullet', speed: 26 },
    steps: twice(m(9, 10, 29, 7.5, 0.9, 1.2, -1, 5, 1.2), m(11, 12, 38, 7.5, 0.9, 1.6, -2, 8, 2)),
    charged: c('Empty the Cylinder', 'Six shots as fast as they will go', 5, 26, 42, 7, 0.9, 0.55, 0, 2, 0.7),
    tech: ['Steady Wrist', 'Those six fly straight and pass through a creature'], trait: ['Ghost Round', 'Every third shot passes through everything and does 30% more'], ult: ['Six Names', 'Six critical shots, each finding the nearest creature'] },
  { id: 'repeater', name: 'Repeater', family: 'Firearms', way: 'shot', fit: [VIG, FIN], blurb: 'Hold attack and it does not stop. Neither do you.', shot: { kind: 'bullet', speed: 22 }, auto: true,
    steps: [m(3, 4, 8, 6.5, 0.9, 0.42, 0, 1, 0.35), m(3, 4, 8, 6.5, 0.9, 0.42, 0, 1, 0.35), m(3, 4, 8, 6.5, 0.9, 0.44, 0, 1, 0.35)],
    charged: c('Overrun', 'After 1.5 seconds of fire, letting go empties the drum in a wide spray', 3, 24, 40, 6.5, 0.9, 0.36, -1, 2, 0.6),
    tech: ['Long Belt', 'Overrun fires twice as many shots'], trait: ['Warmed Up', 'After a second of steady fire, shots do 20% more'], ult: ['Iron Rain', 'After 3 seconds of fire, letting go covers the ground ahead'] },
  { id: 'rifle', name: 'Rifle', family: 'Firearms', way: 'shot', fit: [FIN, MIN], blurb: 'Bursts of three, further than anything else reaches.', shot: { kind: 'bullet', speed: 28, burst: [3, 4] },
    steps: twice(m(6, 14, 30, 9.5, 0.9, 0.36, 0, 2, 0.5), m(6, 14, 36, 9.5, 0.9, 0.46, -1, 4, 0.8)),
    charged: c('Marked Shot', 'One aimed shot that passes through five creatures', 8, 9, 34, 13, 0.9, 2.9, -3, 8, 3),
    tech: ['Clean Line', 'Marked Shot does 40% more beyond five tiles'], trait: ['Last Round', 'The third shot of every burst is critical'], ult: ['Five Marks', 'Five marked shots, each at a different creature'] },
  { id: 'cannon', name: 'Hand cannon', family: 'Firearms', way: 'shot', fit: [MIG, VIG], blurb: 'Lobs a shell. Stand somewhere else.', shot: { kind: 'shell', speed: 11, blast: 1.7 },
    steps: twice(m(14, 15, 48, 7, 0.9, 1.6, -2, 8, 2.5), m(16, 17, 56, 7, 0.9, 2.2, -3, 10, 3.5)),
    charged: c('Scattershell', 'A shell that breaks into three more', 10, 11, 46, 6, 0.9, 1.9, -4, 9, 4),
    tech: ['Wide Scatter', 'It breaks into five'], trait: ['Embers', 'Every shell sets creatures alight'], ult: ['Five Suns', 'Five shells fall from the sky ahead of you'] },
  { id: 'staff', name: 'Staff', family: 'Channels', way: 'magic', fit: [MIN, VIG], blurb: 'Slow motes that find their own way. They carry the element of your last spell.', shot: { kind: 'mote', speed: 9, seek: true },
    steps: twice(m(9, 10, 28, 7.5, 0.9, 0.95, 0, 3, 1), m(11, 12, 36, 7.5, 0.9, 1.4, 0, 5, 1.6)),
    charged: c('Set a Lantern', 'Leaves a light that shoots at creatures for 7 seconds', 12, 13, 34, 3, -2, 1.2, 0, 5, 3),
    tech: ['Twin Lanterns', 'Two lights instead of one'], trait: ["Keeper's Word", 'Your spells are 15% stronger while you hold a staff'], ult: ['Procession', 'A long line of lights hunts everything near, and heals you and your friends'] },
  { id: 'wand', name: 'Wand', family: 'Channels', way: 'shot', fit: [MIN, FIN], blurb: 'Shards of crystal that seek. As solid as arrows, and twice as eager.', shot: { kind: 'spark', speed: 14, seek: true },
    steps: twice(m(4, 5, 15, 6.5, 0.9, 0.5, 0, 1, 0.4), m(5, 6, 22, 6.5, 0.9, 0.8, 0, 3, 0.8)),
    charged: c('Handful of Shards', 'Six shards at once', 5, 6, 28, 7, 0.9, 0.52, -1, 2, 0.8),
    tech: ['Nine Shards', 'Three more'], trait: ['Splinters', 'Shards jump on to a second creature'], ult: ['Torrent', 'Crystal pours from the wand for over a second'] },
  { id: 'lantern', name: 'Spirit lantern', family: 'Channels', way: 'magic', fit: [MIN, FIN], blurb: 'Swing it and something inside bites. It carries the element of your last spell.', shot: null,
    steps: twice(m(8, 12, 24, 2.15, 0.1, 0.96, 2.4, 3, 1), m(11, 16, 35, 2.4, -0.2, 1.4, 3.4, 6, 1.7)),
    charged: c('Let Them Out', 'Five spirits leave the lantern and hunt', 8, 9, 32, 3, -2, 1.1, 0, 5, 2),
    tech: ['Full House', 'Eight spirits instead of five'], trait: ['Marked by Light', 'What the lantern hits takes 12% more damage from your other weapons for 4 seconds'], ult: ['All Souls', 'Spirits pour out in every direction and hunt everything near'] },
  { id: 'cards', name: 'Hex cards', family: 'Channels', way: 'magic', fit: [MIN, FOR], blurb: 'Two at a time, then the whole hand. They carry the element of your last spell.', shot: { kind: 'card', speed: 17 },
    steps: twice(m(6, 7, 20, 5.5, 0.9, 0.39, 0, 1, 0.5), m(9, 10, 32, 5.5, 0.9, 0.30, -1, 3, 0.6)),
    charged: c('House of Cards', 'Ten cards fly out all around you', 7, 8, 30, 5, -2, 1.25, 0, 5, 1.6),
    tech: ['Second Deal', 'Ten more follow'], trait: ['Three of a Kind', 'Every third card to hit the same creature bursts'], ult: ['The Whole Deck', 'Fifty-two cards, and each one knows its way'] },
  { id: 'bell', name: 'Battle bell', family: 'Channels', way: 'magic', fit: [VIG, MIN], blurb: 'Slow, wide tolls that push a crowd away. They carry the element of your last spell.', shot: null,
    steps: twice(m(12, 17, 34, 2.1, -0.2, 1.6, 2, 7, 2), m(16, 21, 44, 2.5, -2, 2.3, 0, 11, 3)),
    charged: c('Toll', 'One stroke that rolls over everything around you', 14, 15, 42, 3.3, -2, 2.9, 0, 10, 5),
    tech: ['Second Toll', 'It rings again, wider'], trait: ['Numbing', 'Whatever hears the bell is slowed for 1.5 seconds'], ult: ['Grand Toll', 'Four tolls, each wider than the last. The final one dazes'] },
  { id: 'trident', name: 'Trident', family: 'Reach', way: 'strike', fit: [VIG, FIN], blurb: 'A three-pronged hunting weapon. Control distance and hold foes away from you.', shot: null,
    steps: [m(7, 11, 24, 2.65, 0.75, 0.95, 1.6, 4, 1), m(6, 10, 23, 2.65, 0.75, 0.95, 1.6, 4, 1), m(11, 15, 32, 2.9, 0.6, 1.6, 2.5, 8, 2)],
    charged: c('Tidal Thrust', 'Drive forward, pinning enemies in your path', 7, 21, 36, 2.6, 0.65, 2.2, 7, 5, 3),
    tech: ['Three Prongs', 'Tidal Thrust also sends out a second thrust'], trait: ['Hunter’s Grip', 'Hits at the tip restore 2% health'], ult: ['Hunter’s Circle', 'Three expanding strikes pin enemies around you'] },
  { id: 'quarterstaff', name: 'Quarterstaff', family: 'Reach', way: 'strike', fit: [VIG, FOR], blurb: 'A balanced staff for travelers: quick sweeps, room to breathe and sustained combat.', shot: null,
    steps: [m(5, 9, 19, 1.9, 0.25, 0.83, 1.8, 3, 1), m(5, 9, 19, 1.9, 0.25, 0.85, 1.8, 3, 1), m(9, 14, 28, 2.2, -0.1, 1.45, 2.5, 7, 2)],
    charged: c('Circle Sweep', 'Sweep both ends of the staff around you', 6, 22, 32, 2.3, -2, 1.4, 2, 4, 2),
    tech: ['Second Sweep', 'Circle Sweep strikes a second time'], trait: ['Trail Rhythm', 'Each ordinary hit restores 4 stamina'], ult: ['Wheel of the Road', 'Four sweeping impacts make room around you'] },
  { id: 'warshield', name: 'War shield', family: 'Heavy', way: 'strike', fit: [VIG, MIG], blurb: 'A reinforced shield used as a weapon. Dazes enemies and rewards a strong guard.', shot: null,
    steps: [m(6, 10, 22, 1.45, 0.3, 1.0, 2, 6, 2), m(7, 11, 24, 1.5, 0.3, 1.1, 2, 6, 2), m(11, 15, 32, 1.7, 0.1, 1.7, 3.5, 10, 4)],
    charged: c('Shield Charge', 'Rush behind the shield and stagger enemies', 6, 20, 35, 1.6, 0.25, 2.25, 9, 11, 5),
    tech: ['Iron Wall', 'Shield Charge ends with a second shield impact'], trait: ['Fortress', 'Shield hits restore 5 stamina'], ult: ['Bastion Break', 'Slam a wide shockwave and gain a protective ward'] },
];
export const weaponAt = (id: WeaponId) => WEAPONS.findIndex(w => w.id === id);
/** Ticks held for a charged attack and for the ultimate, and how long the ultimate rests afterwards. */
export const CHARGE = 40, ULT_HOLD = 95, ULT_REST = 1200, ULT = { a: 12, end: 62, safe: 46 };
/** The same two for weapons that fire while held. */
export const AUTO = { charge: 90, ult: 180 };
export const LANTERN = { time: 420, every: 36, reach: 7, mul: 0.62 }, BLEED = { time: 180, mul: 0.16 };
