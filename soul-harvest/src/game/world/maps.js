// The world: regions made of maps joined by portals. Only one map is loaded (simulated and drawn) at a time.

//
// Map fields
//   w, h, floor   size in game units; floor = y of the lowest ground (maps taller than 390 scroll vertically)
//   lvl, foe      enemy level (scales HP / XP) and damage multiplier
//   ground        solid pieces [x, y, w, h] — ground, cliffs, walls, ceilings
//   plats         one-way ledges [x, y, w]
//   portals       { id, x, y, to, at, label } — stand in it and press Up; y = the surface it stands on
//   waystone      { id, x, y, name } — checkpoint, heal and fast travel
//   npcs          { kind, x, y, name } — Haven merchants
//   spawns        { t, x, y, elite?, respawn? } — y = surface the enemy stands on (flyers: their height)
//   boss          { t, x, y, name, hp, flag, drop: [slot, id] } — unique drop on the first kill only
//   chests        { id, x, y, gear: [slot, id], gold } — opened once per save
//   breakables    { id, x, y, w, h, hp } — cracked walls hiding secrets; break them with your weapon
//   spirit        { id, x, y, w, h } — spirit barriers: only passable while Wraith Form is active
export const REGIONS = {
  haven: { name: 'Haven', lvl: 'Town' },
  road: { name: 'Forgotten Road', lvl: 'Lv. 1–5' },
  keep: { name: 'Crimson Keep', lvl: 'Lv. 5–10' },
  trial: { name: 'Trial of Waves', lvl: 'Survival' },
};

export const MAPS = {
  haven: {
    name: 'Haven', region: 'haven', theme: 'haven', w: 1600, h: 390, floor: 350, lvl: 1, foe: 1, safe: true,
    ground: [[0, 350, 1600, 40]],
    plats: [[540, 272, 120], [930, 262, 110]],
    portals: [
      { id: 'trial', x: 1330, y: 350, to: 'trial', at: 'start', label: 'Trial of Waves' },
      { id: 'east', x: 1560, y: 350, to: 'road1', at: 'west', label: 'Forgotten Road' },
    ],
    waystone: { id: 'haven', x: 1080, y: 350, name: 'Haven' },
    npcs: [
      { kind: 'potions', x: 360, y: 350, name: 'Mira · Potions' },
      { kind: 'smith', x: 720, y: 350, name: 'Gorran · Blacksmith' },
    ],
  },

  road1: {
    name: 'Crossroads', region: 'road', theme: 'road', w: 2200, h: 390, floor: 350, lvl: 1, foe: .7,
    ground: [[0, 350, 2200, 40]],
    plats: [[300, 272, 120], [480, 212, 100], [760, 272, 130], [1050, 250, 110], [1230, 190, 90], [1500, 272, 120], [1720, 220, 110], [1920, 272, 120]],
    portals: [
      { id: 'west', x: 40, y: 350, to: 'haven', at: 'east', label: 'Haven' },
      { id: 'east', x: 2160, y: 350, to: 'road2', at: 'west', label: 'Old Bridge' },
    ],
    waystone: { id: 'road', x: 240, y: 350, name: 'Crossroads' },
    spawns: [
      { t: 'skeleton', x: 700, y: 350 }, { t: 'skeleton', x: 1150, y: 350 }, { t: 'skeleton', x: 1600, y: 350 }, { t: 'skeleton', x: 1950, y: 350 },
      { t: 'bat', x: 900, y: 200 }, { t: 'bat', x: 1420, y: 180 },
    ],
  },

  road2: {
    name: 'Old Bridge', region: 'road', theme: 'road', w: 2600, h: 620, floor: 580, lvl: 2, foe: .8,
    ground: [[0, 300, 700, 320], [1800, 300, 800, 320], [700, 580, 1100, 40]],   // cliffs and the ravine floor
    plats: [
      [700, 300, 260], [1020, 300, 240], [1330, 300, 190], [1580, 300, 220],                     // the broken bridge
      [900, 505, 80], [980, 430, 80], [900, 360, 70],                                            // climb out on the left
      [1720, 505, 80], [1640, 430, 80], [1720, 360, 70],                                         // and on the right
    ],
    portals: [
      { id: 'west', x: 40, y: 300, to: 'road1', at: 'east', label: 'Crossroads' },
      { id: 'east', x: 2560, y: 300, to: 'road3', at: 'west', label: 'Watchtower' },
    ],
    spawns: [
      { t: 'skeleton', x: 420, y: 300 }, { t: 'skeleton', x: 2050, y: 300 }, { t: 'skeleton', x: 2350, y: 300 },
      { t: 'bat', x: 1100, y: 220 }, { t: 'bat', x: 1450, y: 230 },
      { t: 'ghost', x: 1250, y: 520 }, { t: 'ghost', x: 1520, y: 520 },
      { t: 'skeleton', x: 1350, y: 580, elite: true, respawn: 90000 },
    ],
    breakables: [{ id: 'ravine_wall', x: 840, y: 440, w: 30, h: 140, hp: 5 }],
    chests: [{ id: 'ravine_chest', x: 770, y: 580, gear: ['feet', 'swift_boots'], gold: 60 }],
  },

  road3: {
    name: 'Watchtower', region: 'road', theme: 'road', w: 1200, h: 1000, floor: 960, lvl: 3, foe: .9,
    ground: [[0, 960, 1200, 40], [280, 140, 920, 30]],
    plats: [
      [600, 880, 120], [820, 800, 110], [600, 720, 110], [360, 640, 120], [140, 560, 120],
      [360, 480, 110], [600, 400, 110], [380, 320, 100], [160, 230, 110],
    ],
    portals: [
      { id: 'west', x: 40, y: 960, to: 'road2', at: 'east', label: 'Old Bridge' },
      { id: 'top', x: 1160, y: 140, to: 'keep1', at: 'west', label: 'Crimson Keep' },
    ],
    spawns: [
      { t: 'ghost', x: 700, y: 900 }, { t: 'bat', x: 300, y: 700 }, { t: 'bat', x: 900, y: 520 }, { t: 'bat', x: 500, y: 330 },
      { t: 'skeleton', x: 420, y: 640 }, { t: 'skeleton', x: 640, y: 400 },
    ],
    boss: { t: 'blood_knight', x: 820, y: 140, name: 'ROAD WARDEN', hp: 560, flag: 'road_warden', drop: ['weapon', 'twin_daggers'], mini: true },
  },

  keep1: {
    name: 'Keep Gate', region: 'keep', theme: 'keep', w: 2000, h: 390, floor: 350, lvl: 5, foe: 1,
    ground: [[0, 350, 2000, 40]],
    plats: [[80, 278, 120], [260, 230, 100], [430, 278, 120], [600, 230, 100], [760, 278, 120], [680, 170, 90], [950, 278, 120], [1100, 230, 100],
      [1260, 278, 120], [1150, 160, 90], [1450, 278, 120], [1600, 230, 100], [1760, 278, 120]],
    portals: [
      { id: 'west', x: 40, y: 350, to: 'road3', at: 'top', label: 'Watchtower' },
      { id: 'east', x: 1960, y: 350, to: 'keep2', at: 'west', label: 'Great Hall' },
    ],
    waystone: { id: 'keep', x: 300, y: 350, name: 'Keep Gate' },
    spawns: [
      { t: 'skeleton', x: 700, y: 350 }, { t: 'skeleton', x: 1300, y: 350 }, { t: 'blood_knight', x: 1000, y: 350 },
      { t: 'necromancer', x: 1650, y: 350 }, { t: 'gargoyle', x: 1200, y: 200 },
    ],
  },

  keep2: {
    name: 'Great Hall', region: 'keep', theme: 'keep', w: 2400, h: 780, floor: 740, lvl: 6, foe: 1.1,
    ground: [[0, 740, 2400, 40], [0, 400, 1950, 30]],   // lower hall and the upper gallery
    plats: [[1980, 660, 100], [2200, 580, 100], [1980, 500, 100], [2200, 420, 100],      // shaft up to the gallery
      [700, 660, 120], [1100, 640, 120], [1500, 660, 120], [1300, 320, 100], [1650, 300, 100]],
    portals: [
      { id: 'west', x: 40, y: 740, to: 'keep1', at: 'east', label: 'Keep Gate' },
      { id: 'throne', x: 1500, y: 400, to: 'keep3', at: 'west', label: 'Throne Room' },
    ],
    spawns: [
      { t: 'blood_knight', x: 900, y: 740 }, { t: 'blood_knight', x: 1600, y: 740 }, { t: 'skeleton', x: 1250, y: 740 },
      { t: 'gargoyle', x: 1400, y: 600 }, { t: 'blood_knight', x: 2150, y: 740, elite: true, respawn: 120000 },
      { t: 'necromancer', x: 1200, y: 400 }, { t: 'skeleton', x: 1750, y: 400 }, { t: 'bat', x: 1300, y: 250 },
      { t: 'necromancer', x: 600, y: 400, elite: true, respawn: 150000 },
    ],
    breakables: [{ id: 'hall_wall', x: 260, y: 430, w: 30, h: 310, hp: 6 }],
    spirit: [{ id: 'gallery_seal', x: 880, y: 0, w: 24, h: 400 }],
    chests: [
      { id: 'hall_chest', x: 120, y: 740, gear: ['chest', 'crimson_plate'], gold: 120 },
      { id: 'seal_chest_a', x: 200, y: 400, gear: ['head', 'bone_crown'], gold: 80 },
      { id: 'seal_chest_b', x: 420, y: 400, gear: ['weapon', 'reaper_scythe'], gold: 80 },
    ],
  },

  keep3: {
    name: 'Throne of the Warden', region: 'keep', theme: 'keep', w: 1200, h: 390, floor: 350, lvl: 8, foe: 1.2,
    ground: [[0, 350, 1200, 40]],
    plats: [[200, 272, 120], [880, 272, 120], [540, 200, 120]],
    portals: [{ id: 'west', x: 40, y: 350, to: 'keep2', at: 'throne', label: 'Great Hall' }],
    boss: { t: 'warden', x: 900, y: 350, name: 'THE CRIMSON WARDEN', flag: 'crimson_warden', drop: ['weapon', 'crimson_blade'] },
  },

  // The original arena, kept as the wave-survival challenge (entered from Haven).
  trial: {
    name: 'Trial of Waves', region: 'trial', theme: 'keep', w: 2400, h: 390, floor: 350, lvl: 5, foe: 1, mode: 'survival',
    ground: [[0, 350, 2400, 40]],
    plats: [[80, 278, 120], [260, 230, 100], [80, 182, 80], [220, 160, 90], [430, 278, 120], [600, 230, 100], [760, 278, 120], [530, 160, 80], [680, 190, 90],
      [950, 278, 120], [1100, 230, 100], [1260, 278, 120], [1000, 178, 80], [1150, 160, 90], [1450, 278, 120], [1600, 230, 100], [1760, 278, 120],
      [1500, 178, 80], [1650, 160, 90], [1950, 278, 120], [2100, 230, 100], [2000, 178, 80], [2150, 155, 90]],
    portals: [{ id: 'start', x: 120, y: 350, to: 'haven', at: 'trial', label: 'Leave the Trial' }],
  },
};

export const START = { map: 'haven', at: 'haven' };   // new games begin at Haven's waystone
// Gear everyone starts with; the rest is bought in Haven or found in the world.
export const STARTER_GEAR = ['rusty_sword', 'wanderer_hood', 'bare', 'leather_tunic', 'tattered_cape', 'no_cape', 'cloth_wraps', 'old_boots'];
// What Gorran the blacksmith sells (gold)
export const SMITH = { knight_sword: 150, crimson_hood: 90, iron_helm: 120, chainmail: 160, shadow_robe: 220, blood_cape: 80, royal_cape: 140, ghost_shroud: 200,
  iron_gauntlets: 90, bloodied_grips: 120, iron_greaves: 110 };
export const POTION_PRICE = { hp: 25, mp: 25 };
