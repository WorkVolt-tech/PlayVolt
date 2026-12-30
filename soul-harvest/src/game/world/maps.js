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
//   boss          { t, x, y, name, hp, flag, drop: [slot, id], defense? } — unique drop on the first kill only (defense: a defensive move, combat/defense.js)
//   chests        { id, x, y, gear: [slot, id], gold, defense? } — opened once per save
//   breakables    { id, x, y, w, h, hp } — cracked walls hiding secrets; break them with your weapon
//   breakables    …dash: true = rune-cracked stone that only a Breaker Dash shatters
//   spirit        { id, x, y, w, h } — spirit barriers: only passable while Wraith Form is active
//   movers        [x, y, w, dx, dy, period, phase?] — gear lifts gliding between (x,y) and (x+dx,y+dy)
//   ice           [x, y, w] — slick floor at y (Rime Boots grip)
//   icicles       [x, y] — hang from a ceiling at y; drop when you pass under, regrow
//   phase         [x, y, w, set] — phase platforms: set 0 and set 1 take turns being solid
//   dark          radius of the light around the knight (pitch-dark maps)
//   portal.dir    left / right / up / down: where the door leads, set by verticalDoors.js; the world map uses it too
//   signs         [x, y, dir, name] — signposts for doors reached by climbing up or down (verticalDoors.js)
//   portal.need   boss flag that unseals it (sealMsg shown until then)
//   portal.opens  using this door sets that flag: one side of a shortcut unbars the other (need: same flag)
//   relics        [x, y] — a region's trial relics, standing on the surface at y
//   seals         [x, y, w, h, need] — a barrier that stands until a trial (flag) is done
//   winds         [x, w, dir, force, period, phase?] — blizzard gusts that come and go
//   updrafts      [x, y, w, h] — columns of rising light that lift you
//   npcs          quest givers: { kind: 'quest', quest, x, y } (see QUESTS); 'free' quests get a cage / ice block around them
//   qitems        [x, y, quest] — a 'find' quest's lost item (appears once the quest is accepted)
//   bogs          [x, y, w] — bog water lying on the ground at y: slows you and slowly rots your HP
import {arrangeVerticalDoors} from './verticalDoors.js';
export const REGIONS = {
  haven: { name: 'Haven', lvl: 'Town' },
  road: { name: 'Forgotten Road', lvl: 'Lv. 1–5' },
  keep: { name: 'Crimson Keep', lvl: 'Lv. 5–10' },
  wood: { name: 'Darkwood', lvl: 'Lv. 5–10' },
  crypt: { name: 'Catacombs', lvl: 'Lv. 8–12' },
  swamp: { name: 'Cursed Swamp', lvl: 'Lv. 10–14' },
  clock: { name: 'Clockwork Tower', lvl: 'Lv. 12–16' },
  frost: { name: 'Frozen Crypt', lvl: 'Lv. 14–18' },
  sanctuary: { name: 'Soul Sanctuary', lvl: 'Lv. 17–20' },
  abyss: { name: 'The Abyss', lvl: 'Lv. 20+' },
  trial: { name: 'Trial of Waves', lvl: 'Survival' },
};

export const MAPS = {
  haven: {
    name: 'Haven', region: 'haven', theme: 'haven', w: 1600, h: 390, floor: 350, lvl: 1, foe: 1, safe: true,
    ground: [[0, 350, 1600, 40], [1440, 130, 60, 150]],   // street; the old bell tower over an archway you walk through (climb it with Wall Jump / Ledge Grab for the chest on top)
    plats: [[540, 272, 120], [930, 262, 110]],
    portals: [
      { id: 'trial', x: 1330, y: 350, to: 'trial', at: 'start', label: 'Trial of Waves' },
      { id: 'east', x: 1560, y: 350, to: 'road1', at: 'west', label: 'Forgotten Road' },
    ],
    waystone: { id: 'haven', x: 1080, y: 350, name: 'Haven' },
    npcs: [
      { kind: 'adventures', x: 200, y: 350, name: "Adventurer's Board" },
      { kind: 'elder', x: 880, y: 350, name: 'Elder Maren' },   // the story (world/story.js)
      { kind: 'merchant', x: 1200, y: 350, name: 'Mortimer · Rare Goods', need: 'mortimer' },
      { kind: 'potions', x: 360, y: 350, name: 'Mira · Potions' },
      { kind: 'smith', x: 720, y: 350, name: 'Gorran · Blacksmith' },
      { kind: 'stash', x: 990, y: 350, name: 'Personal storage chest' },
    ],
    chests: [{ id: 'belltower_chest', x: 1470, y: 130, gear: ['hands', 'gilded_gauntlets'], gold: 200 }],
  },

  road1: {
    name: 'Crossroads', region: 'road', theme: 'road', w: 2200, h: 390, floor: 350, lvl: 1, foe: .7,
    npcs: [{ kind: 'quest', quest: 'aldric', x: 1600, y: 350 }],
    relics: [[1275, 190]],
    ground: [[0, 350, 2200, 40]],
    plats: [[300, 272, 120], [480, 212, 100], [760, 272, 130], [1050, 250, 110], [1230, 190, 90], [1500, 272, 120], [1720, 220, 110], [1920, 272, 120]],
    portals: [
      { id: 'west', x: 40, y: 350, to: 'haven', at: 'east', label: 'Haven' },
      { id: 'forest', x: 1110, y: 350, to: 'wood1', at: 'west', label: 'Darkwood' },
      { id: 'east', x: 2160, y: 350, to: 'road2', at: 'west', label: 'Old Bridge' },
      { id: 'sc_in', x: 380, y: 350, to: 'road3', at: 'sc_out', label: 'Watchtower roof (shortcut)', need: 'sc_road', sealMsg: 'Barred from the other side.' },
    ],
    waystone: { id: 'road', x: 240, y: 350, name: 'Crossroads' },
    spawns: [
      { t: 'skeleton', x: 700, y: 350 }, { t: 'skeleton', x: 1150, y: 350 }, { t: 'skeleton', x: 1600, y: 350 }, { t: 'skeleton', x: 1950, y: 350 },
      { t: 'bat', x: 900, y: 200 }, { t: 'bat', x: 1420, y: 180 },
    ],
  },

  road2: {
    name: 'Old Bridge', region: 'road', theme: 'road', w: 2600, h: 620, floor: 580, lvl: 2, foe: .8,
    relics: [[935, 360]],
    ground: [[0, 300, 700, 320], [1800, 300, 800, 320], [700, 580, 1100, 40]],   // cliffs and the ravine floor
    plats: [
      [700, 300, 260], [1020, 300, 240], [1330, 300, 190], [1580, 300, 220],                     // the broken bridge
      [900, 505, 80], [980, 430, 80], [900, 360, 70],                                            // climb out on the left
      [1720, 505, 80], [1640, 430, 80], [1720, 360, 70],                                         // and on the right
    ],
    portals: [
      { id: 'west', x: 40, y: 300, to: 'road1', at: 'east', label: 'Crossroads' },
      { id: 'crypt', x: 1460, y: 580, to: 'crypt1', at: 'west', label: 'Catacombs' },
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
    ground: [[0, 960, 1200, 40], [280, 140, 920, 30], [1050, 885, 150, 20]],   // floor, top floor, roof of the cellar (Breaker Dash secret)
    plats: [
      [600, 880, 120], [820, 800, 110], [600, 720, 110], [360, 640, 120], [140, 560, 120],
      [360, 480, 110], [600, 400, 110], [380, 320, 100], [160, 230, 110],
    ],
    portals: [
      { id: 'west', x: 40, y: 960, to: 'road2', at: 'east', label: 'Old Bridge' },
      { id: 'top', x: 1160, y: 140, to: 'keep1', at: 'west', label: 'Crimson Keep' },
      { id: 'sc_out', x: 1050, y: 140, to: 'road1', at: 'sc_in', label: 'Shortcut: Crossroads waystone', opens: 'sc_road' },
    ],
    spawns: [
      { t: 'ghost', x: 700, y: 900 }, { t: 'bat', x: 300, y: 700 }, { t: 'bat', x: 900, y: 520 }, { t: 'bat', x: 500, y: 330 },
      { t: 'skeleton', x: 420, y: 640 }, { t: 'skeleton', x: 640, y: 400 },
    ],
    seals: [[330, 0, 20, 140, 'trial_road']],
    boss: { t: 'roadwarden', x: 820, y: 140, name: 'ROAD WARDEN', hp: 560, flag: 'road_warden', drop: ['weapon', 'twin_daggers'], defense: 'guard', mini: true },
    breakables: [{ id: 'tower_cellar', x: 1050, y: 905, w: 22, h: 55, dash: true }],
    chests: [{ id: 'cellar_chest', x: 1140, y: 960, gear: ['feet', 'warden_greaves'], gold: 120 }],
  },

  keep1: {
    name: 'Keep Gate', region: 'keep', theme: 'keep', w: 2000, h: 390, floor: 350, lvl: 5, foe: 1,
    npcs: [{ kind: 'quest', quest: 'ober', x: 1050, y: 350 }],
    relics: [[725, 170], [1195, 160]],
    ground: [[0, 350, 2000, 40]],
    plats: [[80, 278, 120], [260, 230, 100], [430, 278, 120], [600, 230, 100], [760, 278, 120], [680, 170, 90], [950, 278, 120], [1100, 230, 100],
      [1260, 278, 120], [1150, 160, 90], [1450, 278, 120], [1600, 230, 100], [1760, 278, 120]],
    portals: [
      { id: 'west', x: 40, y: 350, to: 'road3', at: 'top', label: 'Watchtower' },
      { id: 'east', x: 1960, y: 350, to: 'keep2', at: 'west', label: 'Great Hall' },
      { id: 'sc_in', x: 440, y: 350, to: 'keep3', at: 'sc_out', label: 'Throne Room (shortcut)', need: 'sc_keep', sealMsg: 'Barred from the other side.' },
    ],
    waystone: { id: 'keep', x: 300, y: 350, name: 'Keep Gate' },
    spawns: [
      { t: 'skeleton', x: 700, y: 350 }, { t: 'skeleton', x: 1300, y: 350 }, { t: 'blood_knight', x: 1000, y: 350 },
      { t: 'necromancer', x: 1650, y: 350 }, { t: 'gargoyle', x: 1200, y: 200 },
    ],
  },

  keep2: {
    name: 'Great Hall', region: 'keep', theme: 'keep', w: 2400, h: 780, floor: 740, lvl: 6, foe: 1.1,
    relics: [[1700, 300]],
    ground: [[0, 740, 2400, 40], [0, 400, 1950, 30]],   // lower hall and the upper gallery
    plats: [[1980, 660, 100], [2200, 580, 100], [1980, 500, 100], [2200, 420, 100],      // shaft up to the gallery
      [700, 660, 120], [1100, 640, 120], [1500, 660, 120], [1300, 320, 100], [1650, 300, 100]],
    portals: [
      { id: 'west', x: 40, y: 740, to: 'keep1', at: 'east', label: 'Keep Gate' },
      { id: 'throne', x: 1500, y: 400, to: 'keep3', at: 'west', label: 'Throne Room', need: 'trial_keep' },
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
    portals: [
      { id: 'west', x: 40, y: 350, to: 'keep2', at: 'throne', label: 'Great Hall' },
      { id: 'tower', x: 1150, y: 350, to: 'clock1', at: 'west', label: 'Clockwork Tower' },
      { id: 'sc_out', x: 560, y: 350, to: 'keep1', at: 'sc_in', label: 'Shortcut: Keep Gate waystone', opens: 'sc_keep' },
    ],
    boss: { t: 'warden', x: 900, y: 350, name: 'THE CRIMSON WARDEN', flag: 'crimson_warden', drop: ['weapon', 'crimson_blade'] },
  },

  // ── Darkwood: a dark forest off the Crossroads. Its boss teaches the Wall Jump.
  wood1: {
    name: 'Whispering Trees', region: 'wood', theme: 'forest', w: 2400, h: 620, floor: 580, lvl: 6, foe: 1.05,
    qitems: [[2010, 420, 'aldric']],
    relics: [[1805, 330], [610, 340]],
    ground: [[0, 580, 2400, 40], [600, 490, 300, 90], [1500, 505, 260, 75], [1990, 505, 170, 20], [2140, 525, 20, 55]],   // floor, two mossy hills, a fallen-log den
    plats: [[200, 500, 110], [380, 420, 110], [560, 340, 100], [760, 300, 120], [980, 380, 110], [1150, 300, 100], [1350, 420, 110],
      [1550, 400, 120], [1750, 330, 110], [1950, 420, 120], [2190, 470, 100]],
    portals: [
      { id: 'west', x: 40, y: 580, to: 'road1', at: 'forest', label: 'Crossroads' },
      { id: 'east', x: 2360, y: 580, to: 'wood2', at: 'west', label: 'Hollow Grove', need: 'trial_wood' },
      { id: 'canopy', x: 1200, y: 300, to: 'wood3', at: 'west', label: 'Canopy Walk' },
      { id: 'sc_in', x: 380, y: 580, to: 'wood2', at: 'sc_out', label: 'Hollow Grove (shortcut)', need: 'sc_wood', sealMsg: 'Barred from the other side.' },
    ],
    waystone: { id: 'darkwood', x: 240, y: 580, name: 'Darkwood Edge' },
    spawns: [
      { t: 'ghost', x: 700, y: 430 }, { t: 'ghost', x: 1700, y: 440 }, { t: 'bat', x: 1000, y: 250 }, { t: 'bat', x: 1800, y: 260 },
      { t: 'skeleton', x: 1200, y: 580 }, { t: 'skeleton', x: 380, y: 420 }, { t: 'blood_knight', x: 1850, y: 580 }, { t: 'gargoyle', x: 1400, y: 300 },
      { t: 'blood_knight', x: 2250, y: 580, elite: true, respawn: 120000 },
    ],
    breakables: [{ id: 'log_den', x: 1990, y: 525, w: 22, h: 55, dash: true }],
    chests: [{ id: 'den_chest', x: 2080, y: 580, gear: ['hands', 'thornhide_grips'], gold: 160 }],
  },
  wood2: {
    name: 'Hollow Grove', region: 'wood', theme: 'forest', w: 1400, h: 900, floor: 860, lvl: 7, foe: 1.1,
    ground: [[0, 860, 1400, 40], [1000, 150, 30, 650], [1100, 150, 30, 650], [1000, 130, 130, 30]],   // floor; a hollow trunk (wall-jump shaft)
    plats: [[150, 780, 120], [350, 700, 110], [150, 620, 110], [350, 540, 110], [580, 600, 120], [780, 700, 110], [1250, 760, 110], [1030, 230, 70]],
    portals: [
      { id: 'west', x: 40, y: 860, to: 'wood1', at: 'east', label: 'Whispering Trees' },
      { id: 'sc_out', x: 1300, y: 860, to: 'wood1', at: 'sc_in', label: 'Shortcut: Darkwood Edge waystone', opens: 'sc_wood' },
    ],
    spawns: [{ t: 'ghost', x: 300, y: 650 }, { t: 'skeleton', x: 380, y: 540 }, { t: 'bat', x: 700, y: 500 }],
    boss: { t: 'thornwing', x: 560, y: 700, size: 1.45, hp: 900, name: 'THORNWING', flag: 'thornwing', drop: ['ability', 'walljump'] },
    chests: [{ id: 'hollow_chest', x: 1065, y: 230, gear: ['head', 'thorn_circlet'], gold: 150 }],   // inside the trunk: Wall Jump up
  },

  wood3: {
    name: 'Canopy Walk', region: 'wood', theme: 'forest', w: 2400, h: 900, floor: 860, lvl: 8, foe: 1.15,
    relics: [[1075, 400]],
    ground: [[0, 860, 2400, 40], [0, 300, 320, 20],                                         // forest floor; the branch you arrive on
      [880, 520, 30, 290], [980, 520, 30, 290], [880, 500, 130, 20],                         // a hollow between two trunks (Wall Jump)
      [1700, 560, 700, 300]],                                                                // the stag's mossy rise
    plats: [[420, 340, 110], [620, 380, 110], [820, 330, 100], [1020, 400, 110], [1220, 450, 110], [1420, 500, 110], [1600, 540, 90],   // branches east
      [150, 760, 100], [300, 660, 100], [150, 560, 100], [300, 460, 100], [150, 380, 100],   // a way back up from the floor
      [910, 560, 70]],                                                                       // the nook at the top of the hollow
    portals: [{ id: 'west', x: 60, y: 300, to: 'wood1', at: 'canopy', label: 'Whispering Trees' }],
    spawns: [{ t: 'bat', x: 700, y: 280 }, { t: 'bat', x: 1300, y: 380 }, { t: 'ghost', x: 1100, y: 340 }, { t: 'skeleton', x: 1300, y: 860 },
      { t: 'skeleton', x: 600, y: 860 }, { t: 'gargoyle', x: 1500, y: 360 }],
    boss: { t: 'hollowstag', x: 2150, y: 560, hp: 650, name: 'THE HOLLOW STAG', flag: 'hollow_stag', drop: ['head', 'stag_crown'], mini: true },
    chests: [{ id: 'hollow_nook', x: 945, y: 560, gold: 240, defense: 'slide' }, { id: 'floor_cache', x: 2330, y: 560, gold: 90 }],
  },

  // ── Catacombs: down from the Old Bridge ravine
  crypt1: {
    name: 'Ossuary', region: 'crypt', theme: 'crypt', w: 2400, h: 620, floor: 580, lvl: 8, foe: 1.2,
    npcs: [{ kind: 'quest', quest: 'mortimer', x: 1000, y: 580 }],
    relics: [[1305, 400], [1955, 400]],
    ground: [[0, 580, 700, 40], [800, 580, 600, 40], [1500, 580, 900, 40], [0, 0, 2400, 120]],   // floor with two pits; low ceiling
    plats: [[300, 470, 110], [520, 400, 110], [1000, 470, 120], [1250, 400, 110], [1650, 470, 120], [1900, 400, 110], [2150, 470, 110]],
    portals: [
      { id: 'west', x: 40, y: 580, to: 'road2', at: 'crypt', label: 'Old Bridge' },
      { id: 'east', x: 2360, y: 580, to: 'crypt2', at: 'west', label: 'Bone Pit', need: 'trial_crypt' },
      { id: 'chapel', x: 1950, y: 580, to: 'crypt3', at: 'west', label: 'Sunken Chapel' },
      { id: 'sc_in', x: 340, y: 580, to: 'crypt2', at: 'sc_out', label: 'Bone Pit (shortcut)', need: 'sc_crypt', sealMsg: 'Barred from the other side.' },
    ],
    waystone: { id: 'catacombs', x: 200, y: 580, name: 'Ossuary Gate' },
    spawns: [
      { t: 'skeleton', x: 500, y: 580 }, { t: 'skeleton', x: 1100, y: 580 }, { t: 'skeleton', x: 1700, y: 580 }, { t: 'skeleton', x: 2000, y: 580 },
      { t: 'necromancer', x: 1300, y: 580 }, { t: 'ghost', x: 900, y: 440 }, { t: 'ghost', x: 1800, y: 440 },
      { t: 'skeleton', x: 2250, y: 580, elite: true, respawn: 120000 },
    ],
  },
  crypt2: {
    name: 'Bone Pit', region: 'crypt', theme: 'crypt', w: 1200, h: 1000, floor: 960, lvl: 9, foe: 1.25,
    ground: [[0, 960, 1200, 40], [0, 200, 400, 30], [1060, 250, 30, 650], [1170, 250, 30, 650]],     // floor, entry ledge, bone shaft walls
    plats: [[450, 280, 110], [650, 360, 110], [450, 440, 110], [250, 520, 110], [450, 600, 110], [700, 680, 110], [900, 760, 110], [700, 840, 110], [1090, 250, 80]],
    portals: [
      { id: 'west', x: 40, y: 200, to: 'crypt1', at: 'east', label: 'Ossuary' },
      { id: 'swamp', x: 960, y: 960, to: 'swamp1', at: 'west', label: 'Cursed Swamp' },
      { id: 'sc_out', x: 300, y: 960, to: 'crypt1', at: 'sc_in', label: 'Shortcut: Ossuary Gate waystone', opens: 'sc_crypt' },
    ],
    spawns: [{ t: 'skeleton', x: 480, y: 440 }, { t: 'ghost', x: 600, y: 520 }, { t: 'necromancer', x: 480, y: 600 }, { t: 'bat', x: 800, y: 400 }],
    boss: { t: 'colossus', x: 600, y: 960, hp: 1100, name: 'BONE COLOSSUS', flag: 'bone_colossus', drop: ['cloak', 'grave_mantle'] },
    chests: [{ id: 'shaft_chest', x: 1130, y: 250, gold: 300 }],                                  // top of the bone shaft: Wall Jump up
  },

  crypt3: {
    name: 'Sunken Chapel', region: 'crypt', theme: 'crypt', w: 2000, h: 620, floor: 580, lvl: 10, foe: 1.25,
    relics: [[575, 420]],
    ground: [[0, 580, 2000, 40], [0, 0, 2000, 110],                                         // floor and vault
      [1100, 360, 140, 30],                                                                  // the choir loft, a balcony 220 up (Ledge Grab)
      [1100, 390, 24, 130],                                                                  // a stone pillar hangs under its edge (walk under it)
      [1880, 450, 120, 20]],                                                                 // roof of the ossuary niche
    breakables: [{ id: 'niche_seal', x: 1880, y: 470, w: 24, h: 110, dash: true }],        // rune stone (Breaker Dash)
    plats: [[300, 480, 110], [520, 420, 110]],
    bogs: [[650, 580, 380]],                                                                 // flooded nave
    portals: [{ id: 'west', x: 40, y: 580, to: 'crypt1', at: 'chapel', label: 'Ossuary' }],
    spawns: [{ t: 'skeleton', x: 400, y: 580 }, { t: 'ghost', x: 700, y: 440 }, { t: 'necromancer', x: 900, y: 580 }],
    boss: { t: 'gravekeeper', x: 1500, y: 580, hp: 800, name: 'THE GRAVE KEEPER', flag: 'grave_keeper', drop: ['cloak', 'keeper_coat'], defense: 'sidestep', mini: true },
    chests: [{ id: 'loft_chest', x: 1170, y: 360, gold: 260 }, { id: 'niche_chest', x: 1950, y: 580, gold: 120, gear: ['hands', 'gravedigger_gloves'] }],
  },

  // ── Cursed Swamp: below the Catacombs. Its boss teaches the Breaker Dash.
  swamp1: {
    name: 'Rotting Mire', region: 'swamp', theme: 'swamp', w: 2800, h: 620, floor: 580, lvl: 10, foe: 1.3,
    npcs: [{ kind: 'quest', quest: 'hagga', x: 1790, y: 510 }],
    relics: [[1375, 380], [2235, 370]],
    ground: [[0, 580, 2800, 40], [900, 520, 160, 60], [1700, 510, 180, 70]],          // floor and two mud banks
    plats: [[260, 500, 110], [450, 430, 100], [700, 470, 110], [1100, 440, 120], [1320, 380, 110], [1520, 450, 110], [1950, 440, 120], [2180, 370, 110], [2420, 460, 120]],
    bogs: [[380, 580, 480], [1080, 580, 600], [1900, 580, 700]],
    portals: [
      { id: 'west', x: 40, y: 580, to: 'crypt2', at: 'swamp', label: 'Bone Pit' },
      { id: 'east', x: 2760, y: 580, to: 'swamp2', at: 'west', label: 'Drowned Hollow', need: 'trial_swamp' },
      { id: 'village', x: 980, y: 520, to: 'swamp3', at: 'west', label: 'Sunken Village' },
      { id: 'sc_in', x: 340, y: 580, to: 'swamp2', at: 'sc_out', label: 'Drowned Hollow (shortcut)', need: 'sc_swamp', sealMsg: 'Barred from the other side.' },
    ],
    waystone: { id: 'swamp', x: 200, y: 580, name: 'Mire Lantern' },
    spawns: [
      { t: 'ghost', x: 600, y: 460 }, { t: 'ghost', x: 1400, y: 440 }, { t: 'ghost', x: 2300, y: 450 },
      { t: 'skeleton', x: 980, y: 520 }, { t: 'skeleton', x: 1780, y: 510 }, { t: 'necromancer', x: 1250, y: 580 }, { t: 'necromancer', x: 2100, y: 580 },
      { t: 'bat', x: 800, y: 330 }, { t: 'bat', x: 1650, y: 300 }, { t: 'gargoyle', x: 2000, y: 280 },
      { t: 'necromancer', x: 2550, y: 580, elite: true, respawn: 120000 },
    ],
  },
  swamp2: {
    name: 'Drowned Hollow', region: 'swamp', theme: 'swamp', w: 1700, h: 620, floor: 580, lvl: 11, foe: 1.35,
    ground: [[0, 580, 1700, 40], [1450, 470, 250, 20], [1680, 490, 20, 90]],           // floor; the sunken shrine's roof and back wall
    plats: [[200, 490, 110], [420, 420, 110], [650, 470, 120], [900, 420, 110], [1150, 480, 110], [1480, 400, 120]],
    bogs: [[300, 580, 400], [900, 580, 380]],
    portals: [
      { id: 'west', x: 40, y: 580, to: 'swamp1', at: 'east', label: 'Rotting Mire' },
      { id: 'sc_out', x: 1350, y: 580, to: 'swamp1', at: 'sc_in', label: 'Shortcut: Mire Lantern waystone', opens: 'sc_swamp' },
    ],
    spawns: [{ t: 'ghost', x: 500, y: 450 }, { t: 'bat', x: 900, y: 320 }],
    boss: { t: 'bogmother', x: 1000, y: 580, size: 1.3, hp: 1300, name: 'THE BOG MOTHER', flag: 'bog_mother', drop: ['ability', 'breaker'] },
    breakables: [{ id: 'shrine_seal', x: 1450, y: 490, w: 22, h: 90, dash: true }],
    chests: [{ id: 'shrine_chest', x: 1580, y: 580, gear: ['feet', 'mire_treads'], gold: 220 }, { id: 'veil_chest', x: 1540, y: 400, gear: ['cloak', 'bogmother_veil'], gold: 0 }],
  },

  swamp3: {
    name: 'Sunken Village', region: 'swamp', theme: 'swamp', w: 2500, h: 620, floor: 580, lvl: 12, foe: 1.35,
    relics: [[1600, 400]],
    ground: [[0, 580, 800, 40], [1550, 580, 950, 40],                                   // two banks; between them, deep water
      [300, 260, 30, 280], [390, 260, 30, 280], [300, 240, 120, 20],                     // a drowned hut's chimney (Wall Jump)
      [1550, 400, 160, 20]],                                                             // a hut roof (relic)
    plats: [[120, 480, 110], [520, 470, 100], [1400, 470, 90], [1750, 480, 110], [330, 300, 60]],
    sinkers: [[860, 540, 70], [1000, 520, 70], [1140, 540, 70], [1280, 520, 70], [1420, 540, 70]],   // lily pads across the water
    bogs: [[0, 580, 800], [1550, 580, 400]],
    portals: [{ id: 'west', x: 40, y: 580, to: 'swamp1', at: 'village', label: 'Rotting Mire' }],
    spawns: [{ t: 'ghost', x: 600, y: 450 }, { t: 'necromancer', x: 650, y: 580 }, { t: 'skeleton', x: 1700, y: 580 }, { t: 'bat', x: 1100, y: 360 }, { t: 'ghost', x: 1250, y: 420 }],
    boss: { t: 'toadking', x: 2200, y: 580, hp: 900, name: 'THE TOAD KING', flag: 'toad_king', drop: ['hands', 'toadhide_gloves'], mini: true },
    chests: [{ id: 'chimney_chest', x: 360, y: 300, gold: 260 }],
  },

  // ── Clockwork Tower: behind the Warden's throne. Ride the gear lifts up; its boss teaches the Ledge Grab.
  clock1: {
    name: 'Gear Works', region: 'clock', theme: 'clock', w: 1400, h: 1400, floor: 1360, lvl: 12, foe: 1.4,
    npcs: [{ kind: 'quest', quest: 'tink', x: 900, y: 1360 }],
    relics: [[1225, 690], [1095, 580]],
    ground: [[0, 1360, 1400, 40], [0, 1140, 90, 220], [900, 200, 500, 30]],     // floor, a sealed pillar (Ledge Grab), the top landing
    plats: [[560, 960, 120], [780, 870, 110], [1180, 690, 90], [1040, 580, 110], [620, 300, 110], [770, 250, 80], [40, 200, 90]],   // last: Soul Glide ledge
    movers: [[400, 1346, 90, 0, -390, 6000], [950, 800, 90, 230, 0, 4500, .5], [800, 560, 90, 0, -260, 5200]],
    portals: [
      { id: 'west', x: 300, y: 1360, to: 'keep3', at: 'tower', label: 'Throne Room' },
      { id: 'hall', x: 1250, y: 1360, to: 'clock3', at: 'west', label: 'Pendulum Hall' },
      { id: 'top', x: 1360, y: 200, to: 'clock2', at: 'west', label: 'Bell Chamber', need: 'trial_clock' },
      { id: 'sc_in', x: 600, y: 1360, to: 'clock2', at: 'sc_out', label: 'Bell Chamber (shortcut)', need: 'sc_clock', sealMsg: 'Barred from the other side.' },
    ],
    waystone: { id: 'clocktower', x: 200, y: 1360, name: 'Tower Foot' },
    spawns: [
      { t: 'skeleton', x: 700, y: 1360 }, { t: 'blood_knight', x: 1100, y: 1360 }, { t: 'gargoyle', x: 900, y: 1150 },
      { t: 'bat', x: 600, y: 900 }, { t: 'bat', x: 1100, y: 700 }, { t: 'necromancer', x: 1080, y: 580 }, { t: 'ghost', x: 700, y: 420 },
      { t: 'blood_knight', x: 1150, y: 200, elite: true, respawn: 120000 },
    ],
    chests: [{ id: 'pillar_chest', x: 45, y: 1140, gear: ['cloak', 'clockwork_cape'], gold: 250 }, { id: 'glide_chest', x: 85, y: 200, gear: ['feet', 'rime_boots'], gold: 200 }],
  },
  clock2: {
    name: 'Bell Chamber', region: 'clock', theme: 'clock', w: 1300, h: 620, floor: 580, lvl: 13, foe: 1.45,
    ground: [[0, 580, 1300, 40], [1150, 360, 150, 220]],                         // floor; the bell platform (Ledge Grab up)
    plats: [[300, 480, 110], [680, 470, 110]],
    movers: [[460, 400, 80, 120, 0, 3800]],
    portals: [
      { id: 'west', x: 40, y: 580, to: 'clock1', at: 'top', label: 'Gear Works' },
      { id: 'frost', x: 1090, y: 580, to: 'frost1', at: 'west', label: 'Frozen Crypt' },
      { id: 'sc_out', x: 300, y: 580, to: 'clock1', at: 'sc_in', label: 'Shortcut: Tower Foot waystone', opens: 'sc_clock' },
    ],
    boss: { t: 'clockwork', x: 850, y: 580, size: 1.25, hp: 1500, name: 'THE CLOCKWORK KNIGHT', flag: 'clockwork_knight', drop: ['ability', 'ledge'] },
    chests: [{ id: 'bell_chest', x: 1225, y: 360, gear: ['head', 'brass_helm'], gold: 300 }],
  },

  clock3: {
    name: 'Pendulum Hall', region: 'clock', theme: 'clock', w: 2600, h: 620, floor: 580, lvl: 13, foe: 1.4,
    qitems: [[1130, 470, 'tink']],
    relics: [[1300, 380]],
    ground: [[0, 580, 2600, 40], [0, 0, 2600, 90], [2380, 460, 220, 20]],               // floor, vault, roof of a maintenance niche
    breakables: [{ id: 'hall_niche', x: 2380, y: 480, w: 24, h: 100, dash: true }],      // rune-cracked panel (Breaker Dash)
    plats: [[1240, 380, 120], [1080, 470, 100], [1420, 470, 100]],
    pendulums: [[500, 90, 458, 2600], [800, 90, 458, 2600, .5], [1100, 90, 458, 2300, .25], [1700, 90, 458, 2200], [2000, 90, 458, 2200, .5]],
    portals: [{ id: 'west', x: 40, y: 580, to: 'clock1', at: 'hall', label: 'Gear Works' }],
    spawns: [{ t: 'skeleton', x: 950, y: 580 }, { t: 'blood_knight', x: 1500, y: 580 }, { t: 'bat', x: 1250, y: 250 }, { t: 'gargoyle', x: 1850, y: 250 }],
    boss: { t: 'artificer', x: 2200, y: 580, hp: 1000, name: 'THE ARTIFICER', flag: 'artificer', drop: ['weapon', 'tinker_daggers'], mini: true },
    chests: [{ id: 'niche_cache', x: 2480, y: 580, gold: 300 }],
  },

  // ── Frozen Crypt: beyond the Bell Chamber. Ice floors, falling icicles; its boss teaches Soul Glide.
  frost1: {
    name: 'Rime Halls', region: 'frost', theme: 'frost', w: 2600, h: 700, floor: 660, lvl: 14, foe: 1.5,
    npcs: [{ kind: 'quest', quest: 'yorren', x: 1200, y: 660 }],
    relics: [[2105, 420], [355, 380]],
    ground: [[0, 660, 2600, 40], [0, 0, 2600, 90]],                                   // floor and an icy ceiling
    plats: [[300, 560, 110], [480, 470, 110], [300, 380, 110], [480, 290, 110],         // a climb on the left…
      [1050, 280, 90],                                                                // …to a shelf only Soul Glide reaches
      [820, 560, 120], [1150, 540, 110], [1450, 560, 120], [1800, 500, 110], [2050, 420, 110], [2300, 520, 110]],
    ice: [[700, 660, 900], [1900, 660, 500]],
    icicles: [[760, 90], [900, 90], [1060, 90], [1240, 90], [1400, 90], [1980, 90], [2140, 90], [2320, 90]],
    portals: [
      { id: 'west', x: 40, y: 660, to: 'clock2', at: 'frost', label: 'Bell Chamber' },
      { id: 'east', x: 2560, y: 660, to: 'frost2', at: 'west', label: 'Frozen Throne', need: 'trial_frost' },
      { id: 'pass', x: 1500, y: 660, to: 'frost3', at: 'west', label: 'Howling Pass' },
      { id: 'sc_in', x: 330, y: 660, to: 'frost2', at: 'sc_out', label: 'Frozen Throne (shortcut)', need: 'sc_frost', sealMsg: 'Barred from the other side.' },
    ],
    waystone: { id: 'frost', x: 180, y: 660, name: 'Rime Gate' },
    spawns: [
      { t: 'skeleton', x: 900, y: 660 }, { t: 'skeleton', x: 1700, y: 660 }, { t: 'blood_knight', x: 1300, y: 660 }, { t: 'blood_knight', x: 2200, y: 660 },
      { t: 'ghost', x: 1100, y: 450 }, { t: 'ghost', x: 2000, y: 360 }, { t: 'gargoyle', x: 1600, y: 300 }, { t: 'necromancer', x: 2400, y: 660 },
      { t: 'blood_knight', x: 2450, y: 660, elite: true, respawn: 120000 },
    ],
    chests: [{ id: 'shelf_chest', x: 1095, y: 280, gear: ['chest', 'glacier_plate'], gold: 250 }],
  },
  frost2: {
    name: 'Frozen Throne', region: 'frost', theme: 'frost', w: 1500, h: 620, floor: 580, lvl: 15, foe: 1.55,
    ground: [[0, 580, 1500, 40], [0, 0, 1500, 90]],
    plats: [[250, 460, 110], [450, 340, 100], [1050, 330, 100]],     // [1050,330]: Soul Glide shelf
    ice: [[600, 580, 700]],
    icicles: [[650, 90], [820, 90], [990, 90], [1160, 90]],
    portals: [
      { id: 'west', x: 40, y: 580, to: 'frost1', at: 'east', label: 'Rime Halls' },
      { id: 'east', x: 1460, y: 580, to: 'sanc1', at: 'west', label: 'Soul Sanctuary' },
      { id: 'sc_out', x: 1300, y: 580, to: 'frost1', at: 'sc_in', label: 'Shortcut: Rime Gate waystone', opens: 'sc_frost' },
    ],
    boss: { t: 'frostwraith', x: 900, y: 420, size: 1.2, hp: 1700, name: 'THE FROST WRAITH', flag: 'frost_wraith', drop: ['ability', 'glide'] },
    chests: [{ id: 'throne_chest', x: 1100, y: 330, gear: ['head', 'frost_crown'], gold: 300 }],
  },

  frost3: {
    name: 'Howling Pass', region: 'frost', theme: 'frost', w: 2800, h: 620, floor: 580, lvl: 15, foe: 1.5,
    relics: [[1640, 330]],
    ground: [[0, 580, 900, 40], [1050, 580, 500, 40], [1700, 580, 1100, 40],             // a ridge broken by two crevasses
      [1600, 330, 90, 20],                                                               // an outcrop (relic)
      [2300, 280, 30, 260], [2400, 280, 30, 260], [2300, 260, 130, 20]],                 // a frozen chimney (Wall Jump)
    plats: [[300, 480, 110], [600, 430, 110], [930, 500, 90], [1250, 450, 110], [1450, 400, 100], [1780, 470, 110], [2330, 330, 70]],
    ice: [[1050, 580, 500]],
    winds: [[0, 2290, -1, 1.3, 3600], [2440, 360, -1, 1.3, 3600], [900, 900, 1, 1.5, 2900, .5]],   // (no wind inside the chimney)                       // gusts blowing back down the pass, and a crosswind over the crevasses
    portals: [{ id: 'west', x: 40, y: 580, to: 'frost1', at: 'pass', label: 'Rime Halls' }],
    spawns: [{ t: 'ghost', x: 700, y: 440 }, { t: 'skeleton', x: 1300, y: 580 }, { t: 'blood_knight', x: 1900, y: 580 }, { t: 'bat', x: 1150, y: 320 }, { t: 'gargoyle', x: 2000, y: 300 }],
    boss: { t: 'rimetroll', x: 2600, y: 580, hp: 1100, name: 'THE RIME TROLL', flag: 'rime_troll', drop: ['chest', 'troll_hide'], mini: true },
    chests: [{ id: 'chimney_ice', x: 2365, y: 330, gold: 320, defense: 'blink' }],
  },

  // ── Soul Sanctuary: past the Frozen Throne. Phase platforms; the Seraph guards the seal on the Abyss.
  sanc1: {
    name: 'Hall of Echoes', region: 'sanctuary', theme: 'sanctuary', w: 2700, h: 700, floor: 660, lvl: 17, foe: 1.6,
    npcs: [{ kind: 'quest', quest: 'lumen', x: 500, y: 660 }],
    relics: [[655, 480], [1300, 610]],
    ground: [[0, 660, 900, 40], [1950, 660, 750, 40]],                               // two marble floors across a bottomless nave
    plats: [[300, 560, 110], [600, 480, 110], [2150, 560, 110], [2400, 470, 110]],
    phase: [[950, 610, 100, 0], [1100, 560, 100, 1], [1250, 610, 100, 0], [1400, 560, 100, 1], [1550, 610, 100, 0], [1700, 560, 100, 1], [1850, 610, 90, 0],
      [1100, 380, 90, 0], [1260, 330, 90, 1], [1420, 300, 90, 0]],                     // upper run: to the halo shelf
    portals: [
      { id: 'west', x: 40, y: 660, to: 'frost2', at: 'east', label: 'Frozen Throne' },
      { id: 'east', x: 2660, y: 660, to: 'sanc2', at: 'west', label: "Seraph's Choir", need: 'trial_sanctuary' },
      { id: 'spire', x: 2300, y: 660, to: 'sanc3', at: 'west', label: 'Ascension Spire' },
      { id: 'sc_in', x: 330, y: 660, to: 'sanc3', at: 'sc_out', label: 'Spire summit (shortcut)', need: 'sc_sanctuary', sealMsg: 'Barred from the other side.' },
    ],
    waystone: { id: 'sanctuary', x: 180, y: 660, name: 'Echo Altar' },
    spawns: [
      { t: 'ghost', x: 1200, y: 450 }, { t: 'ghost', x: 1650, y: 450 }, { t: 'bat', x: 1400, y: 380 }, { t: 'gargoyle', x: 2200, y: 400 },
      { t: 'blood_knight', x: 500, y: 660 }, { t: 'necromancer', x: 2300, y: 660 }, { t: 'blood_knight', x: 2550, y: 660 },
      { t: 'ghost', x: 760, y: 420, elite: true, respawn: 120000 },
    ],
    chests: [{ id: 'halo_chest', x: 1465, y: 300, gear: ['head', 'halo_circlet'], gold: 300 }],
  },
  sanc2: {
    name: "Seraph's Choir", region: 'sanctuary', theme: 'sanctuary', w: 1400, h: 620, floor: 580, lvl: 18, foe: 1.7,
    ground: [[0, 580, 1400, 40]],
    plats: [[220, 470, 120], [560, 400, 120], [900, 470, 120]],
    portals: [
      { id: 'west', x: 40, y: 580, to: 'sanc1', at: 'east', label: 'Hall of Echoes' },
      { id: 'abyss', x: 1340, y: 580, to: 'abyss1', at: 'west', label: 'The Abyss', need: 'seraph', sealMsg: "The Seraph's light seals the way down. Defeat the Seraph." },
    ],
    boss: { t: 'seraph', x: 950, y: 480, size: 1.2, hp: 2400, name: 'THE SERAPH', flag: 'seraph', aura: '#ffe6a0', drop: ['chest', 'seraph_mail'], unseal: 'The seal on the Abyss is broken. The way down is open.' },
  },

  sanc3: {
    name: 'Ascension Spire', region: 'sanctuary', theme: 'sanctuary', w: 1300, h: 1500, floor: 1460, lvl: 18, foe: 1.65,
    relics: [[1180, 640]],
    ground: [[0, 1460, 1300, 40], [0, 300, 560, 30], [700, 300, 600, 30],                // the spire's foot and its summit floor (open in the middle)
      [1100, 640, 160, 20]],                                                             // a sill outside the stained window (relic)
    plats: [[150, 1360, 120], [500, 1250, 120], [900, 1150, 120], [600, 1000, 110], [250, 880, 110], [700, 760, 110], [1000, 640, 80], [400, 560, 100], [150, 440, 110]],
    updrafts: [[330, 960, 80, 500], [585, 190, 100, 650]],                                 // rising light: ride it up (the second through the summit)
    portals: [
      { id: 'west', x: 60, y: 1460, to: 'sanc1', at: 'spire', label: 'Hall of Echoes' },
      { id: 'sc_out', x: 1200, y: 300, to: 'sanc1', at: 'sc_in', label: 'Shortcut: Echo Altar waystone', opens: 'sc_sanctuary' },
    ],
    spawns: [{ t: 'ghost', x: 700, y: 1200 }, { t: 'bat', x: 400, y: 900 }, { t: 'ghost', x: 900, y: 700 }, { t: 'gargoyle', x: 500, y: 500 }, { t: 'blood_knight', x: 1000, y: 1460 }],
    boss: { t: 'mirrorknight', x: 900, y: 300, hp: 1300, name: 'THE MIRROR KNIGHT', flag: 'mirror_knight', drop: ['weapon', 'mirror_blade'], mini: true },
  },

  // ── The Abyss: the end of the world. The descent needs every ability; the Soul Devourer waits at the bottom.
  abyss1: {
    name: 'The Descent', region: 'abyss', theme: 'abyss', w: 3000, h: 900, floor: 860, lvl: 20, foe: 1.8, dark: 270,
    relics: [[300, 760], [1200, 400], [2500, 300]],
    ground: [[0, 860, 1600, 40], [0, 0, 3000, 90],                                    // floor and the void-roof
      [480, 90, 40, 670],                                                              // 1 · a wall of rune stone: dash through its foot
      [900, 400, 30, 410], [1000, 400, 600, 460],                                      // 2 · a shaft: wall-jump up to the cliff
      [1350, 180, 250, 220],                                                           // 3 · a high step: grab the ledge
      [2300, 300, 700, 600]],                                                          // 4 · across the void: glide to the far shore
    breakables: [{ id: 'abyss_rune', x: 480, y: 760, w: 40, h: 100, dash: true }],
    plats: [[250, 760, 100]],
    portals: [
      { id: 'west', x: 40, y: 860, to: 'sanc2', at: 'abyss', label: "Seraph's Choir" },
      { id: 'east', x: 2950, y: 300, to: 'abyss2', at: 'west', label: 'Heart of the Abyss', need: 'trial_abyss' },
      { id: 'sc_in', x: 300, y: 860, to: 'abyss1', at: 'sc_out', label: 'the far shore (shortcut)', need: 'sc_abyss', sealMsg: 'Barred from the other side.' },
      { id: 'sc_out', x: 2400, y: 300, to: 'abyss1', at: 'sc_in', label: 'Shortcut: Last Light waystone', opens: 'sc_abyss' },
    ],
    waystone: { id: 'abyss', x: 160, y: 860, name: 'Last Light' },
    spawns: [
      { t: 'ghost', x: 700, y: 760 }, { t: 'blood_knight', x: 750, y: 860 }, { t: 'skeleton', x: 1200, y: 400 }, { t: 'necromancer', x: 1100, y: 400 },
      { t: 'bat', x: 1900, y: 300 }, { t: 'bat', x: 2100, y: 250 }, { t: 'blood_knight', x: 2600, y: 300 }, { t: 'ghost', x: 2750, y: 200, elite: true, respawn: 120000 },
    ],
  },
  abyss2: {
    name: 'Heart of the Abyss', region: 'abyss', theme: 'abyss', w: 1500, h: 620, floor: 580, lvl: 22, foe: 1.9, dark: 380,
    ground: [[0, 580, 1500, 40]],
    plats: [[250, 470, 110], [650, 420, 120], [1080, 470, 110]],
    portals: [{ id: 'west', x: 40, y: 580, to: 'abyss1', at: 'east', label: 'The Descent' }],
    boss: { t: 'devourer', x: 1000, y: 460, hp: 3600, name: 'THE SOUL DEVOURER', flag: 'devourer', aura: '#8a2aff', drop: ['weapon', 'abyss_blade'], ending: true },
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


// Campaign expansion: two connected, hand-configured encounters before each regional boss.
// Existing map IDs, portal IDs, relic IDs and trial flags stay stable for older saves.
const APPROACHES = [
  ['road','road2','east','road3','west','Ashen Barricades','Ruined Garrison','roadwarden','THE EXILED CAPTAIN',240,['skeleton','bat','skeleton'], 'bones'],
  ['keep','keep2','throne','keep3','west','Crimson Ramparts','Execution Court','mirrorknight','THE EXECUTIONER',520,['blood_knight','skeleton','necromancer'],'fire'],
  ['wood','wood1','east','wood2','west','Briar Labyrinth','Moonlit Glade','hollowstag','THE BRIAR BEAST',650,['skeleton','bat','ghost'],'roots'],
  ['crypt','crypt1','east','crypt2','west','Burial Galleries','Oathbreakers Vault','gravekeeper','THE OSSUARY SENTINEL',760,['skeleton','necromancer','ghost'],'bones'],
  ['swamp','swamp1','east','swamp2','west','Drowned Causeway','Venom Court','toadking','THE PLAGUE MAW',920,['necromancer','skeleton','bat'],'poison'],
  ['clock','clock1','top','clock2','west','Broken Foundry','Furnace Bastion','artificer','THE IRON ENGINEER',1100,['blood_knight','gargoyle','skeleton'],'steam'],
  ['frost','frost1','east','frost2','west','Glacial Bastion','Whiteout Arena','rimetroll','THE ICEBOUND GIANT',1300,['blood_knight','bat','ghost'],'nova'],
  ['sanctuary','sanc1','east','sanc2','west','Fallen Cloister','Judgment Court','mirrorknight','THE GILDED JUDGE',1650,['blood_knight','gargoyle','ghost'],'pillar'],
  ['abyss','abyss1','east','abyss2','west','Forsaken Depths','Void Bastion','devourer','THE VOID HERALD',2200,['necromancer','blood_knight','ghost'],'tentacle'],
];
for (const [region,from,exit,to,entry,outerName,arenaName,bossType,bossName,hp,foes,pattern] of APPROACHES) {
  const source=MAPS[from], target=MAPS[to], out=source.portals.find(p=>p.id===exit), back=target.portals.find(p=>p.id===entry);
  const outer=region+'_approach', arena=region+'_sentinel', flag='sentinel_'+region;
  const originalLabel=out.label, floor=580, width=10800, lv=Math.max(source.lvl,target.lvl-1);
  Object.assign(out,{to:outer,at:'west',label:outerName});
  // Keep the existing trial requirement at the original door. The return door is never locked.
  Object.assign(back,{to:arena,at:'east',label:arenaName});
  const spawns=[];
  for(const [i,x] of [420,760,1080,1460,1850,2220,2640,3050,3310].entries()){
    const t=foes[i%foes.length], flying=['bat','ghost','gargoyle'].includes(t);
    spawns.push({t,x,y:flying?floor-115:floor,elite:i===3||i===7,respawn:i===3||i===7?120000:18000});
  }
  const plats=[[260,500,130],[470,430,130],[680,350,130],[950,480,150],[1200,400,150],[1450,320,140],[1700,480,150],[1920,400,140],[2180,320,140],[2430,480,130],[2650,400,150],[2900,320,140],[3170,480,140]];
  // Three distinct terrain sectors: ramparts, broken crossing and elite stronghold.
  const ground=[[0,floor,4320,40],[4480,floor,2720,40],[7380,floor,3420,40],
    [3860,500,280,20],[4140,430,180,20],[4660,500,260,20],
    [5260,490,320,90],[6060,500,260,80],[7760,490,300,90],[9140,500,260,80]];
  plats.push([4180,540,110],[4310,500,180],[4480,540,110],
    [4840,420,140],[5050,350,130],[5360,410,140],[5580,330,140],
    [5820,410,150],[6100,420,120],[6360,340,140],[6580,420,140],
    [7000,510,140],[7160,490,220],[7380,540,120],
    [7630,420,120],[7900,410,130],[8140,330,140],[8380,410,140],
    [8620,490,140],[8850,420,130],[9080,420,120],[9320,410,140],
    [9550,330,140],[9800,410,150],[10050,490,140],[10300,420,140]);
  for(const [i,x] of [3650,4010,4750,5120,5450,5730,5960,6200,6480,6750,6980,7510,7860,8200,8530,8890,9270,9600,9940,10380,10600].entries()){
    const t=foes[(i+1)%foes.length], flying=['bat','ghost','gargoyle'].includes(t);
    const surface=ground.filter(([gx,gy,gw])=>x>=gx&&x<=gx+gw).reduce((y,g)=>Math.min(y,g[1]),floor);
    spawns.push({t,x,y:flying?surface-105:surface,elite:[2,8,14,19].includes(i),respawn:[2,8,14,19].includes(i)?120000:18000});
  }
  MAPS[outer]={name:outerName,region,theme:source.theme,w:width,h:620,floor,lvl:lv,foe:source.foe,
    ground,plats,spawns,
    portals:[{id:'west',x:40,y:floor,to:from,at:exit,label:source.name},{id:'east',x:width-40,y:floor,to:arena,at:'west',label:arenaName}],
    waystone:{id:outer,x:160,y:floor,name:outerName},
    chests:[{id:outer+'_cache',x:1520,y:320,gold:80+lv*12},{id:outer+'_high_cache',x:2970,y:320,gold:100+lv*14},{id:outer+'_crossing_cache',x:5110,y:350,gold:140+lv*16},{id:outer+'_bastion_cache',x:8210,y:330,gold:180+lv*18},{id:outer+'_last_cache',x:9620,y:330,gold:200+lv*20}],
    ...(region==='swamp'?{bogs:[[820,floor,220],[2300,floor,240]]}:region==='frost'?{ice:[[900,floor,300],[2400,floor,300]]}:region==='abyss'?{dark:350}:{}),
  };
  MAPS[arena]={name:arenaName,region,theme:source.theme,w:1700,h:620,floor,lvl:lv,foe:target.foe,
    ground:[[0,floor,1700,40]],plats:[[300,500,120],[740,470,140],[1210,500,120]],
    portals:[{id:'west',x:40,y:floor,to:outer,at:'east',label:outerName},{id:'east',x:1660,y:floor,to,at:entry,label:originalLabel,need:flag,sealMsg:'Defeat '+bossName+' to open the passage.'}],
    waystone:{id:arena,x:130,y:floor,name:arenaName},
    boss:{t:bossType,x:1120,y:floor-(bossType==='devourer'?120:0),name:bossName,hp,flag,mini:true,pattern,appearance:region,drop:null},
    chests:[{id:arena+'_cache',x:800,y:470,gold:120+lv*16}],
  };
}


 // Optional expeditions, each with a different terrain route and signature equipment.
 const EXPEDITIONS=[
 ['road','Ashfall Quarry','road1','road_sundering_axe','axe', 'skeleton','bat'],
 ['keep','The Forgotten Armory','keep1','keep_oathblade','greatsword','blood_knight','necromancer'],
 ['wood','The Thornroot Depths','wood1','wood_briar_lash','whip','skeleton','ghost'],
 ['crypt','The Hollow Mausoleum','crypt1','crypt_mourning_scythe','scythe','skeleton','necromancer'],
 ['swamp','The Alchemist’s Ruins','swamp1','swamp_venom_staff','staff','necromancer','ghost'],
 ['clock','The Lost Machine Vault','clock1','clock_arc_crossbow','crossbow','blood_knight','gargoyle'],
 ['frost','The Buried Glacier','frost1','frost_glacial_spear','spear','blood_knight','bat'],
 ['sanctuary','The Fallen Observatory','sanc1','sanc_sunfall_bow','bow','gargoyle','ghost'],
 ['abyss','The Nameless Cathedra','abyss1','abyss_null_daggers','daggers','blood_knight','necromancer'],
 ];
// Pick a supported, accessible doorway site without covering an NPC or another interaction.
export function expeditionEntrance(map,preferred){
 const center=preferred[0]+Math.min(preferred[2]-60,Math.max(60,preferred[2]*.43));
 const objects=[...(map.npcs||[]).map(n=>({...n,clearance:160})),...(map.portals||[]).map(p=>({...p,clearance:120})),...(map.waystone?[{...map.waystone,clearance:120}]:[]),...(map.chests||[]).map(c=>({...c,clearance:120}))];
 const candidates=[];
 for(const [left,y,width] of map.ground){
  if(y!==map.floor||width<120)continue;
  const start=left+60,end=left+width-60;
  for(const x of new Set([Math.max(start,Math.min(end,center)),...Array.from({length:Math.floor((end-start)/10)+1},(_,i)=>start+i*10),end])){
   if(objects.some(o=>Math.abs(o.y-y)<75&&Math.abs(o.x-x)<o.clearance))continue;
   if(map.ground.some(([gx,gy,gw,gh])=>gx<x+24&&gx+gw>x-24&&gy<y&&gy+gh>y-65))continue;
   candidates.push({x,y,d:Math.abs(x-center)});
  }
 }
 candidates.sort((a,b)=>a.d-b.d||a.x-b.x);
 if(!candidates.length)throw Error('No clear expedition doorway in '+map.name);
 return candidates[0];
}
 for(const [region,name,sourceId,gear,weapon,walker,flyer] of EXPEDITIONS){
   const src=MAPS[sourceId],id=region+'_expedition', deep=region+'_reliquary',floor=760,w=6800;
   // Add an entrance to an existing surface, never alter its geometry or portal IDs.
   const g=src.ground.filter(a=>a[1]===src.floor&&a[2]>=200).sort((a,b)=>b[2]-a[2])[0]||src.ground[0];
   const {x,y}=expeditionEntrance(src,g);
   src.portals.push({id:'expedition',x,y,to:id,at:'west',label:name});
   const ground=[[0,floor,1800,40],[1920,floor,1780,40],[3820,floor,2980,40],[750,680,360,80],[2600,660,350,100],[4700,680,320,80],[5500,600,380,160]];
   const plats=[[160,680,120],[370,600,120],[580,520,140],[850,490,150],[1100,570,140],[1400,680,150],[1700,690,180],[1880,650,180],
     [2200,680,130],[2450,580,140],[2700,500,140],[2950,580,150],[3200,670,150],[3560,690,180],[3740,650,180],
     [4050,680,130],[4300,600,150],[4550,520,150],[4800,600,140],[5100,680,130],[5350,680,150],[5600,520,140],[5850,440,150],[6100,520,140],[6350,600,150]];
   const spawns=[];
   const flying=t=>['bat','ghost','gargoyle'].includes(t);
   for(let i=0;i<18;i++){const x=350+i*350,t=i%3===1?flyer:walker;
     const g=ground.filter(a=>x>=a[0]&&x<=a[0]+a[2]);if(!g.length)continue;
     const y=Math.min(...g.map(a=>a[1]));spawns.push({t,x,y:flying(t)?y-100:y,elite:i%5===4,respawn:i%5===4?120000:25000});}
   MAPS[id]={name,region,theme:src.theme,w,h:800,floor,lvl:src.lvl+1,foe:src.foe,ground,plats,spawns,
     portals:[{id:'west',x:40,y:floor,to:sourceId,at:'expedition',label:src.name},{id:'east',x:w-40,y:floor,to:deep,at:'west',label:'Sealed Reliquary'}],
     waystone:{id,x:150,y:floor,name},
     chests:[{id:id+'_cliff',x:925,y:490,gold:150+src.lvl*10},{id:id+'_vault',x:5925,y:440,gold:200+src.lvl*15}],
     ...(region==='swamp'?{bogs:[[3000,floor,350],[4200,floor,280]]}:region==='frost'?{ice:[[3000,floor,400],[4000,floor,500]]}:region==='abyss'?{dark:360}:region==='clock'?{pendulums:[[1500,420,280,2800],[4500,420,280,3400,.5]]}:{})};
   MAPS[deep]={name:name+' · Reliquary',region,theme:src.theme,w:3200,h:620,floor:580,lvl:src.lvl+2,foe:src.foe,
     ground:[[0,580,3200,40]],plats:[[300,500,140],[550,420,140],[800,340,150],[1200,500,140],[1450,420,140],[1700,340,140],[2200,500,140],[2450,420,140]],
     portals:[{id:'west',x:40,y:580,to:id,at:'east',label:name}],
     spawns:[{t:walker,x:420,y:580,elite:true,respawn:150000},{t:flyer,x:900,y:flying(flyer)?350:580},{t:walker,x:1600,y:580},{t:walker,x:2150,y:580,elite:true,respawn:150000},{t:flyer,x:2500,y:flying(flyer)?350:580}],
     breakables:[{id:deep+'_wall',x:2820,y:440,w:28,h:140,hp:6}],
     chests:[{id:deep+'_weapon',x:3030,y:580,gear:['weapon',gear],rarity:'rare',gold:200+src.lvl*18},{id:deep+'_high',x:1770,y:340,gold:180+src.lvl*10}]};
 }
 REGIONS.lair={name:'Lair of the Seven',lvl:'Daily challenge'};

// Endgame access: the Abyss opens the pilgrimage; the guardian unlocks the hall permanently.
MAPS.abyss2.portals.push({id:'lair',x:1430,y:580,to:'lair_pilgrimage',at:'west',label:'Path of the Seven',need:'devourer',sealMsg:'Defeat the Soul Devourer first.'});
MAPS.lair_pilgrimage={name:'Path of the Seven',region:'lair',theme:'abyss',w:8800,h:800,floor:760,lvl:22,foe:1.7,dark:420,
 ground:[[0,760,2800,40],[2940,760,2800,40],[5880,760,2920,40],[1100,680,350,80],[3750,680,350,80],[6800,680,400,80]],
 plats:[[260,680,160],[490,600,160],[720,520,160],[1100,600,160],[1450,520,160],[2650,680,200],[2840,650,200],[3100,680,160],[3500,600,160],[4100,600,160],[4400,520,160],[5550,680,200],[5760,650,200],[6050,680,160],[6500,600,160],[7200,600,160],[7500,520,160],[7900,680,160]],
 portals:[{id:'west',x:40,y:760,to:'abyss2',at:'lair',label:'Heart of the Abyss'},{id:'east',x:8760,y:760,to:'lair_gate',at:'west',label:'The Severed Gate'}],
 spawns:Array.from({length:24},(_,i)=>{const x=350+i*340,t=['blood_knight','necromancer','gargoyle','ghost'][i%4];const y=(x>=1100&&x<=1450)||(x>=3750&&x<=4100)||(x>=6800&&x<=7200)?680:760;return {t,x,y:['gargoyle','ghost'].includes(t)?y-115:y,elite:i%3===2,respawn:120000};}).filter(e=>!(e.x>2800&&e.x<2940)&&!(e.x>5740&&e.x<5880)),
 waystone:{id:'lair_pilgrimage',x:160,y:760,name:'Path of the Seven'},
 chests:[{id:'lair_path_cache',x:4480,y:520,gold:550},{id:'lair_path_cache2',x:7580,y:520,gold:700}]};
MAPS.lair_gate={name:'The Severed Gate',region:'lair',theme:'keep',w:2200,h:620,floor:580,lvl:23,foe:1.8,ground:[[0,580,2200,40]],plats:[[350,500,150],[850,480,160],[1500,500,160]],
 portals:[{id:'west',x:40,y:580,to:'lair_pilgrimage',at:'east',label:'Path of the Seven'},{id:'east',x:2160,y:580,to:'boss_lair',at:'west',label:'Hall of the Seven',need:'lair_gate_clear',sealMsg:'Defeat the Gatekeeper to enter.'}],
 boss:{t:'mirrorknight',x:1460,y:580,name:'THE SEVERED GATEKEEPER',hp:2800,flag:'lair_gate_clear',mini:true,appearance:'abyss',pattern:'tentacle',drop:null}};
MAPS.haven.portals.push({id:'lair',x:80,y:350,to:'boss_lair',at:'shortcut',label:'Lair of the Seven (shortcut)',need:'lair_gate_clear',sealMsg:'Find the Lair beyond the Soul Devourer and defeat its Gatekeeper.'});
const LAIR_DOORS=[
 ['morph','Monday · Vhalor','abyss',2300],
 ['beast','Tuesday · Grommaw','forest',2600],
 ['speed','Wednesday · Sylith','clock',2000],
 ['summon','Thursday · Morvane','crypt',2200],
 ['magic','Friday · Astrael','sanctuary',2400],
 ['ranged','Saturday · Kaelix','keep',2500],
 ['physical','Sunday · Draeven','keep',2300]
];
MAPS.boss_lair={name:'Hall of the Seven',region:'lair',theme:'abyss',w:2600,h:620,floor:580,lvl:23,foe:1,ground:[[0,580,2600,40]],plats:[],safe:true,
 waystone:{id:'lair_hall',x:200,y:580,name:'Hall of the Seven'},
 portals:[{id:'west',x:40,y:580,to:'lair_gate',at:'east',label:'The Severed Gate'},{id:'shortcut',x:2560,y:580,to:'haven',at:'lair',label:'Return to Haven'}],spawns:[]};
for(const [i,[key,label,theme,w]] of LAIR_DOORS.entries()){
 const id='lair_chamber_'+key;
 MAPS.boss_lair.portals.push({id:key,x:380+i*310,y:580,to:id,at:'west',label,dailyBoss:key});
 MAPS[id]={name:label.split(' · ')[1]+'’s Chamber',region:'lair',theme,w,h:620,floor:580,lvl:23,foe:1,mode:'lair',dailyBoss:key,ground:[[0,580,w,40]],
 plats:key==='beast'?[]:key==='ranged'?[[420,500,180],[1050,480,180],[1800,500,180]]:key==='speed'?[[700,500,160],[1300,500,160]]:[[400,500,140],[w/2-70,480,140],[w-540,500,140]],
 portals:[{id:'west',x:40,y:580,to:'boss_lair',at:key,label:'Return to Hall'}],spawns:[]};
}
// Optional legendary patrols: one per region, away from mandatory progression.
export const LEGENDARY_HUNTS=[{"region":"road","id":"ash","name":"Ashen Huntsman","t":"roadwarden","weapon":"spear","item":"Cinderpiercer","element":"fire","col":"#ef9b61","hp":650,"flag":"legendary_ash","reward":"legendary_weapon_ash","soul":"legendary_soul_ash"},{"region":"keep","id":"blood","name":"The Sable Duelist","t":"mirrorknight","weapon":"daggers","item":"Sable Fangs","element":"blood","col":"#e75b79","hp":1100,"flag":"legendary_blood","reward":"legendary_weapon_blood","soul":"legendary_soul_blood"},{"region":"wood","id":"thorn","name":"Rootbound Leviathan","t":"hollowstag","weapon":"whip","item":"Ancient Rootlash","element":"thorn","col":"#9eda72","hp":1450,"flag":"legendary_thorn","reward":"legendary_weapon_thorn","soul":"legendary_soul_thorn"},{"region":"crypt","id":"grave","name":"The Nameless Pallbearer","t":"gravekeeper","weapon":"scythe","item":"Pallbearer's Crescent","element":"drain","col":"#b5b2df","hp":1800,"flag":"legendary_grave","reward":"legendary_weapon_grave","soul":"legendary_soul_grave"},{"region":"swamp","id":"rot","name":"The Mire Tyrant","t":"toadking","weapon":"staff","item":"Tyrant's Scepter","element":"venom","col":"#b4db56","hp":2100,"flag":"legendary_rot","reward":"legendary_weapon_rot","soul":"legendary_soul_rot"},{"region":"clock","id":"storm","name":"The Broken Automaton","t":"artificer","weapon":"crossbow","item":"Thunderlock","element":"lightning","col":"#6edbff","hp":2500,"flag":"legendary_storm","reward":"legendary_weapon_storm","soul":"legendary_soul_storm"},{"region":"frost","id":"rime","name":"The White Colossus","t":"rimetroll","weapon":"axe","item":"Winter's End","element":"ice","col":"#b6e9ff","hp":2900,"flag":"legendary_rime","reward":"legendary_weapon_rime","soul":"legendary_soul_rime"},{"region":"sanctuary","id":"sun","name":"The Fallen Inquisitor","t":"mirrorknight","weapon":"greatsword","item":"Judgment of Ash","element":"holy","col":"#ffe0a0","hp":3400,"flag":"legendary_sun","reward":"legendary_weapon_sun","soul":"legendary_soul_sun"},{"region":"abyss","id":"void","name":"The Hollow Emperor","t":"devourer","weapon":"sword","item":"End of Eternity","element":"void","col":"#c0a0ff","hp":4100,"flag":"legendary_void","reward":"legendary_weapon_void","soul":"legendary_soul_void"}];
for(const hunt of LEGENDARY_HUNTS){
 const m=MAPS[hunt.region+'_expedition'];
 m.legendary={...hunt,x:6550,y:m.floor-(hunt.t==='devourer'?120:0),mini:true,appearance:hunt.region};
}
// Repeatable optional cursed arenas; weekly first-clear rewards are separate from story flags.
export const CURSED_DUNGEONS=[{"id":"blood","name":"The Blood Prison","region":"keep","source":"keep_reliquary","lvl":9,"boss":"physical","reward":"crimson_blade","curses":["heal"]},{"id":"hollow","name":"The Hollow Crypt","region":"crypt","source":"crypt_reliquary","lvl":13,"boss":"summon","reward":"moonsilver_scythe","curses":["mana"]},{"id":"citadel","name":"The Shattered Citadel","region":"clock","source":"clock_reliquary","lvl":17,"boss":"ranged","reward":"mirror_blade","curses":["elite"]},{"id":"night","name":"The Endless Night","region":"frost","source":"frost_reliquary","lvl":20,"boss":"speed","reward":"abyss_blade","curses":["damage"]},{"id":"abyss","name":"The Forgotten Abyss","region":"abyss","source":"abyss_reliquary","lvl":23,"boss":"magic","reward":"abyss_null_daggers","curses":["heal","mana","elite","damage"]}];
for(const d of CURSED_DUNGEONS){
 const src=MAPS[d.source],id='curse_'+d.id,w=2300;
 src.portals.push({id:'curse',x:2650,y:580,to:id,at:'west',label:d.name});
 MAPS[id]={name:d.name,region:d.region,theme:src.theme,w,h:620,floor:580,lvl:d.lvl,foe:1,mode:'curse',curse:d,ground:[[0,580,w,40]],
 plats:[[400,500,140],[950,480,160],[1600,500,140]],portals:[{id:'west',x:40,y:580,to:d.source,at:'curse',label:'Abandon / leave dungeon'}],spawns:[]};
}
export const SECRET_BOSSES=[{"id":"echo","name":"The Unremembered King","source":"crypt_reliquary","region":"crypt","t":"gravekeeper","pattern":"bones","lvl":28,"hp":5600,"reward":"mythic_circlet"},{"id":"glass","name":"The Glass Saint","source":"sanctuary_reliquary","region":"sanctuary","t":"mirrorknight","pattern":"pillar","lvl":30,"hp":6800,"reward":"mythic_mantle"},{"id":"star","name":"The Last Star","source":"abyss_reliquary","region":"abyss","t":"devourer","pattern":"tentacle","lvl":33,"hp":8200,"reward":"mythic_plate"}];
for(const d of SECRET_BOSSES){const src=MAPS[d.source],id='secret_'+d.id,x=src.w-180,y=src.floor;src.portals.push({id:'secret',x,y,to:id,at:'west',label:'Sealed Echo',need:'devourer',sealMsg:'The final harvest must end first.'});MAPS[id]={name:d.name+' — Hidden Sanctum',region:d.region,theme:src.theme,w:2000,h:620,floor:580,lvl:d.lvl,foe:1.35,ground:[[0,580,2000,40]],plats:[[360,500,150],[900,460,160],[1450,500,150]],portals:[{id:'west',x:40,y:580,to:d.source,at:'secret',label:'Return'}],spawns:[],boss:{t:d.t,x:1100,y:580,hp:d.hp,name:d.name,flag:id,pattern:d.pattern,appearance:d.region,secret:true,reward:d.reward}};}
// Post-harvest campaign: the Echoing Frontier.
REGIONS.echo={name:'The Echoing Frontier',lvl:'24–30'};
MAPS.abyss2.portals.push({id:'echo_frontier',x:1050,y:580,to:'echo_frontier',at:'west',label:'The Echoing Frontier',need:'devourer',sealMsg:'End the original harvest first.'});
MAPS.echo_frontier={name:'The Ashen Crossing',region:'echo',theme:'abyss',w:5600,h:800,floor:760,lvl:24,foe:1.45,
 ground:[[0,760,1750,40],[1880,760,1820,40],[3830,760,1770,40]],plats:[[350,680,160],[650,600,160],[1000,520,180],[1500,680,180],[1720,650,200],[2050,680,150],[2450,600,160],[2850,520,160],[3400,680,200],[3660,650,200],[4100,680,160],[4450,600,180],[4850,520,180]],
 portals:[{id:'west',x:40,y:760,to:'abyss2',at:'echo_frontier',label:'Heart of the Abyss'},{id:'east',x:5560,y:760,to:'echo_archive',at:'west',label:'Archive of Lost Names'}],
 waystone:{id:'echo_frontier',x:160,y:760,name:'The Ashen Crossing'},
 npcs:[{x:320,y:760,kind:'quest',quest:'echo_scout'},{x:460,y:760,kind:'quest',quest:'echo_guard'}],
 spawns:[{t:'echo_knight',x:650,y:760},{t:'echo_wisp',x:1050,y:400},{t:'gargoyle',x:1500,y:570},{t:'echo_scribe',x:2400,y:760,elite:true},{t:'echo_knight',x:2950,y:760},{t:'echo_wisp',x:3450,y:550},{t:'echo_scribe',x:4100,y:760},{t:'echo_knight',x:4900,y:760,elite:true},{t:'gargoyle',x:5300,y:580}],
 chests:[{id:'echo_crossing_cache',x:1080,y:520,gold:900}]};
MAPS.echo_archive={name:'Archive of Lost Names',region:'echo',theme:'crypt',w:3600,h:620,floor:580,lvl:27,foe:1.6,
 ground:[[0,580,3600,40]],plats:[[420,500,160],[780,420,160],[1200,340,180],[1600,500,180],[2100,420,160],[2600,500,180]],
 portals:[{id:'west',x:40,y:580,to:'echo_frontier',at:'east',label:'The Ashen Crossing'},{id:'east',x:3560,y:580,to:'echo_throne',at:'west',label:'The Empty Throne',need:'echo_archivist',sealMsg:'Defeat the Archivist first.'}],
 spawns:[{t:'echo_wisp',x:550,y:370},{t:'echo_scribe',x:850,y:580},{t:'echo_knight',x:1450,y:580,elite:true}],
 boss:{t:'archivist',x:2850,y:580,name:'THE NAMELESS ARCHIVIST',hp:7400,flag:'echo_archivist',pattern:'bones',appearance:'crypt',drop:['weapon','echo_quill']},
 chests:[{id:'echo_archive_cache',x:1280,y:340,gold:1200}]};
MAPS.echo_throne={name:'The Empty Throne',region:'echo',theme:'abyss',w:2600,h:620,floor:580,lvl:30,foe:1.8,
 ground:[[0,580,2600,40]],plats:[[420,500,160],[1050,480,180],[1830,500,160]],
 portals:[{id:'west',x:40,y:580,to:'echo_archive',at:'east',label:'Archive of Lost Names'}],
 spawns:[],boss:{t:'sovereign',x:1550,y:580,name:'THE HOLLOW SOVEREIGN',hp:10500,flag:'echo_sovereign',pattern:'tentacle',appearance:'abyss',drop:['weapon','echo_crownblade']}};
// Repeatable Tower of Ascension, unlocked after the original campaign.
REGIONS.tower={name:'Tower of Ascension',lvl:'Endless challenge'};
MAPS.echo_throne.portals.push({id:'tower',x:2460,y:580,to:'ascension_tower',at:'west',label:'Tower of Ascension',need:'echo_sovereign',sealMsg:'Defeat the Hollow Sovereign first.'});
MAPS.ascension_tower={name:'Tower of Ascension',region:'tower',theme:'clock',w:2200,h:620,floor:580,lvl:25,foe:1,mode:'tower',
 ground:[[0,580,2200,40]],plats:[[400,500,170],[950,460,200],[1600,500,170]],
 portals:[{id:'west',x:40,y:580,to:'echo_throne',at:'tower',label:'Leave tower — end attempt'}],spawns:[]};
// Adventures: each boss region has a trial. Hunt its monsters, find its relics and reach its level to unseal the way to the boss.
export const TRIALS = {
  road:      { name: 'Clear the Forgotten Road', kills: 12, relic: 'Pilgrim Token', relics: 2, level: 3, boss: 'road_warden', unlocks: 'the Watchtower roof', gold: 100 },
  keep:      { name: 'Breach the Crimson Keep', kills: 15, relic: 'Warden Seal', relics: 3, level: 6, boss: 'crimson_warden', unlocks: 'the Throne Room', gold: 150 },
  wood:      { name: 'The Darkwood Hunt', kills: 15, relic: 'Moonpetal', relics: 3, level: 8, boss: 'thornwing', unlocks: 'the Hollow Grove', gold: 180 },
  crypt:     { name: 'Rites of the Dead', kills: 18, relic: 'Grave Candle', relics: 3, level: 11, boss: 'bone_colossus', unlocks: 'the Bone Pit', gold: 220 },
  swamp:     { name: "The Witch's Due", kills: 18, relic: 'Witch Charm', relics: 3, level: 13, boss: 'bog_mother', unlocks: 'the Drowned Hollow', gold: 260 },
  clock:     { name: 'Wind the Great Clock', kills: 20, relic: 'Brass Cog', relics: 3, level: 15, boss: 'clockwork_knight', unlocks: 'the Bell Chamber', gold: 300 },
  frost:     { name: 'The Long Winter', kills: 20, relic: 'Frost Sigil', relics: 3, level: 17, boss: 'frost_wraith', unlocks: 'the Frozen Throne', gold: 340 },
  sanctuary: { name: 'Trial of Echoes', kills: 22, relic: 'Soul Feather', relics: 3, level: 19, boss: 'seraph', unlocks: "the Seraph's Choir", gold: 380 },
  abyss:     { name: 'Into the Dark', kills: 25, relic: 'Void Shard', relics: 3, level: 21, boss: 'devourer', unlocks: 'the Heart of the Abyss', gold: 500 },
};
// Side quests from the people you meet out in the world.
//   find:  bring back something they lost (it only shows up once you've agreed to look)
//   hunt:  slay a number of one kind of monster, anywhere
//   free:  break them out of a cage or a block of ice
export const QUESTS = {
 echo_guard:{name:'The Last Oath',who:'The Broken Guard',look:'knight',kind:'hunt',type:'echo_knight',count:8,intro:'The retainers still obey a dead king. Break their oath. Defeat eight of them.',active:'Eight retainers. Free them from their oath.',ready:'The oath is broken. Take my circlet, and let the old kingdom rest.',done:'The crown has no claim upon us.',reward:{gold:1400,xp:2200,gear:['head','echo_circlet']}},
  echo_scout:{name:'Names in the Ash',who:'The Forgotten Scout',look:'scout',kind:'hunt',type:'echo_wisp',count:12,
    intro:'The Devourer is gone, but something beyond the breach is erasing the names of the dead. Free twelve wandering souls. Their memories may survive.',
    active:'Twelve wandering ghosts. Let their names return to the world.',
    ready:'Their voices are returning. The Archivist must be stopped before the Sovereign can claim them again.',
    done:'Remember the dead. Do not let the silence win.',reward:{gold:1200,xp:1800}},
  aldric: { name: 'The Lost Beads', who: 'Brother Aldric', look: 'pilgrim', kind: 'find', item: 'Prayer Beads', where: 'in Darkwood',
    intro: 'Bless you, traveller. Thieving bats took my prayer beads into Darkwood. I am too old for those woods… would you look for them?',
    active: 'The beads are somewhere in Darkwood — up high, I think. The bats like high places.',
    ready: 'My beads! The road feels shorter already. Take this — and this hood, it kept me warm for forty winters.',
    done: 'Walk in the light, knight.', reward: { gold: 150, xp: 120, gear: ['head', 'pilgrim_hood'] } },
  ober: { name: 'A Knight\'s Vengeance', who: 'Sir Ober', look: 'knight', kind: 'hunt', type: 'blood_knight', count: 6,
    intro: 'Blood Knights cut down my whole company in these halls. My leg is broken. Slay six of them for me — for my brothers.',
    active: 'More of them still walk. Six, knight. I am counting.',
    ready: 'Six. It is done. My brothers can rest. Wear my helm — it has no more use on a man who cannot stand.',
    done: 'I will limp home now. Thank you.', reward: { gold: 220, xp: 260, gear: ['head', 'ober_helm'] } },
  mortimer: { name: 'The Caged Merchant', who: 'Mortimer', look: 'merchant', kind: 'free', cage: 'cage',
    intro: 'Psst! You there! The dead locked me in here with my wares. Break these bars and I\'ll make it worth your while!',
    active: 'The bars! Hit the bars! They\'re old — a few good blows will do it.',
    ready: 'Free! Ha! I\'m setting up shop in Haven, by the waystone. Come see me — I have things the smith has never heard of.',
    done: 'Find me in Haven, friend.', reward: { gold: 100, xp: 200, unlock: 'merchant' } },
  hagga: { name: 'Bones for the Brew', who: 'Old Hagga', look: 'witch', kind: 'hunt', type: 'necromancer', count: 5,
    intro: 'Heh. A knight in my swamp. Necromancers steal my dead and spoil my brews. Bring down five of them and I\'ll brew you something that thickens the blood.',
    active: 'Five necromancers, dearie. Their kind are all over the Catacombs and my swamp.',
    ready: 'Ohh, lovely. Drink this — bog-blood draught. You\'ll find it harder to die now. Heh heh.',
    done: 'Mind the toads.', reward: { gold: 120, xp: 300, maxHp: 25 } },
  tink: { name: 'The Missing Mainspring', who: 'Tink', look: 'apprentice', kind: 'find', item: 'Mainspring', where: 'in the Pendulum Hall',
    intro: 'Oh no, oh no — the great clock\'s mainspring flew off down the Pendulum Hall! The Artificer will dismantle me! Can you fetch it?',
    active: 'It rolled somewhere in the Pendulum Hall. Watch the blades — they don\'t stop for anyone.',
    ready: 'The mainspring! You saved my gears. Here, my spare goggles — they see right through smoke.',
    done: 'Tick, tock, thank you!', reward: { gold: 260, xp: 380, gear: ['head', 'tinker_goggles'] } },
  yorren: { name: 'Frozen Solid', who: 'Scout Yorren', look: 'scout', kind: 'free', cage: 'ice',
    intro: 'Mmmph! Mmmph!! (A scout is frozen inside a block of ice. Break it!)',
    active: 'Mmmph! (Keep hitting the ice!)',
    ready: '*gasp* I thought I\'d be a statue forever. I mapped these crypts — take my pay, I owe you my life.',
    done: 'Stay out of the wind, friend.', reward: { gold: 400, xp: 500 } },
  lumen: { name: 'Rest for the Lingering', who: 'A lingering soul', look: 'soul', kind: 'hunt', type: 'ghost', count: 8,
    intro: '…the ghosts here were people once… they wail and cannot rest… set eight of them free… and I will give you what little light I have left…',
    active: '…eight… they drift through every sanctuary hall…',
    ready: '…they are quiet now… take my light… may it fill you when you need it most…',
    done: '…', reward: { gold: 200, xp: 650, maxMp: 20 } },
};
export const MERCHANT = { traveler_cloak: 450, duelist_gloves: 700, moonsilver_scythe: 1400 };
export const START = { map: 'haven', at: 'haven' };   // new games begin at Haven's waystone
// Gear everyone starts with; the rest is bought in Haven or found in the world.
export const STARTER_GEAR = ['rusty_sword', 'wanderer_hood', 'bare', 'leather_tunic', 'tattered_cape', 'no_cape', 'cloth_wraps', 'old_boots'];
// What Gorran the blacksmith sells (gold)
// Gorran stocks one of every weapon type (so every weapon, gun and its mastery can be tried); finds in the world roll better
export const SMITH = { knight_sword: 150, hunter_bow: 180, ember_wand: 200, pocket_glock: 220, hunter_spear: 170, woodcutter_axe: 190,
  brawler_gauntlets: 170, thorn_whip: 190, iron_greatsword: 210, gnarled_staff: 210, iron_crossbow: 230, old_revolver: 260,
  warden_rifle: 360, rattler_mg: 420, hellmouth_bazooka: 500, sanguine_cleaver: 450, crimson_hood: 90, iron_helm: 120, chainmail: 160, shadow_robe: 220, blood_cape: 80, royal_cape: 140, ghost_shroud: 200,
  iron_gauntlets: 90, bloodied_grips: 120, iron_greaves: 110 };
export const POTION_PRICE = { hp: 25, mp: 25 };

// Doors that lead up stand at the top of a climb, doors that lead down at the bottom of a stairwell.
arrangeVerticalDoors(MAPS);

// Resolve sign names only after every map and approach has been registered.
// Portal IDs, coordinates, destinations and gates are save-compatible.
export function labelWorldPortals(maps){
 for(const [id,map] of Object.entries(maps))for(const p of map.portals||[]){
  const target=maps[p.to];if(!target)continue;
  const old=p.label||'',shortcut=Boolean(p.opens||p.need?.startsWith('sc_')||p.id==='sc_in'||p.id==='sc_out'||/shortcut/i.test(old)||p.id==='shortcut');
  p.destinationName=target.name;
  p.shortcut=shortcut;
  if(p.dailyBoss)p.weekday=old.split(' · ')[0];
  const note=p.dailyBoss?p.weekday+' ET':shortcut?(id===p.to?(p.id==='sc_in'?'Shortcut to far shore':'Shortcut to waystone'):'Shortcut'):map.mode==='tower'?'Ends attempt':map.mode==='curse'?'Leave dungeon':map.mode==='survival'?'Leave trial':null;
  p.label=target.name+(note?' · '+note:'');
 }
}
labelWorldPortals(MAPS);
// Adventures unlock the entrance of the approach, not the distant final boss room.
for(const [region,t] of Object.entries(TRIALS)){
 const gate=Object.values(MAPS).flatMap(m=>m.portals||[]).find(p=>p.need==='trial_'+region);
 if(gate)t.unlocks=MAPS[gate.to].name;
}
