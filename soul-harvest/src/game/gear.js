import {registerUniqueGear} from './loot/uniqueGear.js';
import { labKey } from './world/lab.js';
// Soul Harvest — hero appearance and equipment catalog.
// Every item changes how the knight looks (colors / shapes in hero.js) and may change stats.

export const SKIN_TONES = ['#f1d0b5', '#e0ac8a', '#c09070', '#a4704c', '#7a4a30', '#4e2f1f'];
export const HAIR_COLORS = ['#1a120e', '#4a2a18', '#8a5a2a', '#d8b060', '#e8e4dc', '#8d394b', '#3a3a7a', '#2a6a4a'];
export const EYE_COLORS = ['#ff3333', '#ffaa22', '#55aaff', '#55ee88', '#cc66ff', '#f4f4f4'];
export const BODIES = [{ id: 'male', name: 'Male' }, { id: 'female', name: 'Female' }];
export const HAIR_STYLES = [
  { id: 'none', name: 'Shaved' },
  { id: 'short', name: 'Short' },
  { id: 'swept', name: 'Swept' },
  { id: 'long', name: 'Long' },
  { id: 'braid', name: 'Braid' },
];

export const SLOTS = [
  { id: 'weapon', name: 'Weapon' },
  { id: 'head', name: 'Head' },
  { id: 'chest', name: 'Chest' },
  { id: 'cloak', name: 'Cloak' },
  { id: 'hands', name: 'Hands' },
  { id: 'feet', name: 'Feet' },
];

// stats: hp (max HP), dmg (flat melee), dmgMult, speed (fraction), spell (spell power), dashCD (ms, negative = faster)
export const ITEMS = {
  weapon: [
    {"id":"legendary_weapon_ash","name":"Cinderpiercer","type":"spear","blade":"#ef9b61","guard":"#463344","glow":"#ef9b61","trail":["#ef9b61","#ffffff"],"stats":{"dmgMult":1.16}},
    {"id":"legendary_weapon_blood","name":"Sable Fangs","type":"daggers","blade":"#e75b79","guard":"#463344","glow":"#e75b79","trail":["#e75b79","#ffffff"],"stats":{"dmgMult":1.16}},
    {"id":"legendary_weapon_thorn","name":"Ancient Rootlash","type":"whip","blade":"#9eda72","guard":"#463344","glow":"#9eda72","trail":["#9eda72","#ffffff"],"stats":{"dmgMult":1.16}},
    {"id":"legendary_weapon_grave","name":"Pallbearer's Crescent","type":"scythe","blade":"#b5b2df","guard":"#463344","glow":"#b5b2df","trail":["#b5b2df","#ffffff"],"stats":{"dmgMult":1.16}},
    {"id":"legendary_weapon_rot","name":"Tyrant's Scepter","type":"staff","blade":"#b4db56","guard":"#463344","glow":"#b4db56","trail":["#b4db56","#ffffff"],"stats":{"dmgMult":1.16}},
    {"id":"legendary_weapon_storm","name":"Thunderlock","type":"crossbow","blade":"#6edbff","guard":"#463344","glow":"#6edbff","trail":["#6edbff","#ffffff"],"stats":{"dmgMult":1.16}},
    {"id":"legendary_weapon_rime","name":"Winter's End","type":"axe","blade":"#b6e9ff","guard":"#463344","glow":"#b6e9ff","trail":["#b6e9ff","#ffffff"],"stats":{"dmgMult":1.16}},
    {"id":"legendary_weapon_sun","name":"Judgment of Ash","type":"greatsword","blade":"#ffe0a0","guard":"#463344","glow":"#ffe0a0","trail":["#ffe0a0","#ffffff"],"stats":{"dmgMult":1.16}},
    {"id":"legendary_weapon_void","name":"End of Eternity","type":"sword","blade":"#c0a0ff","guard":"#463344","glow":"#c0a0ff","trail":["#c0a0ff","#ffffff"],"stats":{"dmgMult":1.16}},
    {"id":"road_sundering_axe","name":"Quarry Sundering Axe","type":"axe","blade":"#c8b08c","guard":"#65432b","glow":"#f4b76c","trail":["#f4b76c","#ffffff"],"stats":{"dmgMult":1.06}},
    {"id":"keep_oathblade","name":"Oathbreaker Greatblade","type":"greatsword","blade":"#aa455c","guard":"#73333a","glow":"#ff6277","trail":["#ff6277","#ffffff"],"stats":{"dmgMult":1.09}},
    {"id":"wood_briar_lash","name":"Briarheart Lash","type":"whip","blade":"#739e49","guard":"#4a3621","glow":"#aaff78","trail":["#aaff78","#ffffff"],"stats":{"dmgMult":1.07}},
    {"id":"crypt_mourning_scythe","name":"Mourning Crescent","type":"scythe","blade":"#d8ccbb","guard":"#51425b","glow":"#cdb2ff","trail":["#cdb2ff","#ffffff"],"stats":{"dmgMult":1.08}},
    {"id":"swamp_venom_staff","name":"Viridian Hexstaff","type":"staff","blade":"#8fbd55","guard":"#456122","glow":"#b1ff55","trail":["#b1ff55","#ffffff"],"stats":{"dmgMult":1.08}},
    {"id":"clock_arc_crossbow","name":"Arcbolt Repeater","type":"crossbow","blade":"#b98d49","guard":"#4f4e52","glow":"#72ddff","trail":["#72ddff","#ffffff"],"stats":{"dmgMult":1.09}},
    {"id":"frost_glacial_spear","name":"Glacial Fang","type":"spear","blade":"#a9dcf4","guard":"#315c86","glow":"#d9faff","trail":["#d9faff","#ffffff"],"stats":{"dmgMult":1.1}},
    {"id":"sanc_sunfall_bow","name":"Sunfall Longbow","type":"bow","blade":"#d8b66c","guard":"#62543b","glow":"#fff2ac","trail":["#fff2ac","#ffffff"],"stats":{"dmgMult":1.11}},
    {"id":"echo_quill","name":"Archivist's Quill","type":"staff","blade":"#e5d0a5","guard":"#403246","glow":"#e9cb8b","trail":["#e9cb8b","#ffffff"],"stats":{"dmgMult":1.18}},
    {"id":"echo_crownblade","name":"Sovereign's Crownblade","type":"greatsword","blade":"#d9b46f","guard":"#30243a","glow":"#ffd17a","trail":["#ffd17a","#ffffff"],"stats":{"dmgMult":1.20}},
    {"id":"abyss_null_daggers","name":"Nullfang Twins","type":"daggers","blade":"#8b6ac9","guard":"#37204f","glow":"#c28aff","trail":["#c28aff","#ffffff"],"stats":{"dmgMult":1.12}},
    {"id":"lair_morph","name":"Chimera's Fang","type":"sword","blade":"#b699d5","guard":"#493557","glow":"#e5aaff","trail":["#e5aaff","#ffffff"],"stats":{"dmgMult":1.12}},
    {"id":"lair_beast","name":"Titan's Ruin","type":"axe","blade":"#db9865","guard":"#513020","glow":"#ffaf65","trail":["#ffaf65","#ffffff"],"stats":{"dmgMult":1.12}},
    {"id":"lair_speed","name":"Gale's Talons","type":"daggers","blade":"#a3e4e8","guard":"#35626a","glow":"#bdffff","trail":["#bdffff","#ffffff"],"stats":{"dmgMult":1.12}},
    {"id":"lair_summon","name":"Grave Sovereign","type":"scythe","blade":"#d5d3aa","guard":"#414a38","glow":"#caff9c","trail":["#caff9c","#ffffff"],"stats":{"dmgMult":1.12}},
    {"id":"lair_magic","name":"Astral Dominion","type":"staff","blade":"#b7a2f9","guard":"#453875","glow":"#e1d0ff","trail":["#e1d0ff","#ffffff"],"stats":{"dmgMult":1.12}},
    {"id":"lair_ranged","name":"Deadeye Arbalest","type":"crossbow","blade":"#b7c1cd","guard":"#403e49","glow":"#ffca7b","trail":["#ffca7b","#ffffff"],"stats":{"dmgMult":1.12}},
    {"id":"lair_physical","name":"Warborn Arsenal","type":"greatsword","blade":"#e0b68f","guard":"#643f38","glow":"#ffdfb4","trail":["#ffdfb4","#ffffff"],"stats":{"dmgMult":1.12}},
    { id: 'rusty_sword', name: 'Rusty Sword', type: 'sword', blade: '#a89a86', guard: '#5a4a30', trail: ['#e8c890', '#fff6e0'], stats: { dmgMult: .9 } },
    { id: 'knight_sword', name: 'Knight Sword', type: 'sword', blade: '#d8d4cc', guard: '#7a5a22', trail: ['#ffd27a', '#fffaf0'], stats: { dmgMult: 1 } },
    { id: 'crimson_blade', name: 'Crimson Blade', type: 'sword', blade: '#ff5a6a', guard: '#c8a040', glow: '#ff2244', trail: ['#ff4466', '#ffe0e4'], blood: true, stats: { dmgMult: 1.25 } },
    { id: 'sanguine_cleaver', name: 'Sanguine Cleaver', type: 'axe', blade: '#c8303a', guard: '#3a0a10', glow: '#ff2244', trail: ['#ff3a4a', '#ffe0e4'], blood: true, stats: { dmgMult: .95 } },
    { id: 'reaper_scythe', name: 'Reaper Scythe', type: 'scythe', blade: '#c8ccd8', guard: '#3a2a1a', trail: ['#7fe9ff', '#e8fdff'], stats: { dmgMult: 1 } },
    { id: 'abyss_blade', name: 'Abyss Blade', type: 'sword', blade: '#b088ff', guard: '#2a0a3a', glow: '#8a3aff', trail: ['#9a5aff', '#f0e4ff'], stats: { dmgMult: 1.45 } },
    { id: 'tinker_daggers', name: 'Tinker Daggers', type: 'daggers', blade: '#d8b870', guard: '#5a3a14', trail: ['#ffcc66', '#fff4d0'], stats: { dmgMult: 1.12, speed: .1 } },
    { id: 'mirror_blade', name: 'Mirror Blade', type: 'sword', blade: '#e0f4ff', guard: '#8ab8d8', glow: '#bfe6ff', trail: ['#bfe6ff', '#ffffff'], stats: { dmgMult: 1.35, spell: 8 } },
    { id: 'moonsilver_scythe', name: 'Moonsilver Scythe', type: 'scythe', blade: '#d8e4f4', guard: '#2a2a3a', glow: '#bfd8ff', trail: ['#bfd8ff', '#ffffff'], stats: { dmgMult: 1.3 } },
    { id: 'twin_daggers', name: 'Twin Daggers', type: 'daggers', blade: '#cfd6e0', guard: '#6a3a6a', trail: ['#cc88ff', '#f6eaff'], stats: { dmgMult: 1, speed: .08 } },
    { id: 'iron_greatsword', name: 'Iron Greatsword', type: 'greatsword', blade: '#c8ccd4', guard: '#5a4a2a', trail: ['#ffb060', '#fff4e0'], stats: { dmgMult: 1 } },
    { id: 'hunter_spear', name: 'Hunter Spear', type: 'spear', blade: '#d0d4dc', guard: '#6a4a2a', trail: ['#e8e0c8', '#ffffff'], stats: { dmgMult: 1 } },
    { id: 'woodcutter_axe', name: 'Woodcutter Axe', type: 'axe', blade: '#b8bcc4', guard: '#5a3a1e', trail: ['#ff9a5a', '#fff0e0'], stats: { dmgMult: 1 } },
    { id: 'brawler_gauntlets', name: 'Brawler Gauntlets', type: 'gauntlets', blade: '#9aa0a8', guard: '#4a3a2a', trail: ['#ffd27a', '#fffaf0'], stats: { dmgMult: 1 } },
    { id: 'thorn_whip', name: 'Thorn Whip', type: 'whip', blade: '#6a3a2a', guard: '#3a2014', trail: ['#c89aff', '#f6eaff'], stats: { dmgMult: 1 } },
    { id: 'hunter_bow', name: "Hunter's Bow", type: 'bow', blade: '#8a5a2a', guard: '#3a2414', trail: ['#e8d0a0', '#fff6e0'], stats: { dmgMult: 1 } },
    { id: 'iron_crossbow', name: 'Iron Crossbow', type: 'crossbow', blade: '#7a7e88', guard: '#5a3a1e', trail: ['#dfe8f0', '#ffffff'], stats: { dmgMult: 1 } },
    { id: 'gnarled_staff', name: 'Gnarled Staff', type: 'staff', blade: '#5a3a22', guard: '#8a7a5a', glow: '#b48aff', trail: ['#b48aff', '#f0e4ff'], stats: { dmgMult: 1, spell: 5 } },
    { id: 'pocket_glock', name: 'Pocket Glock', type: 'glock', blade: '#3a3e44', guard: '#1e2024', trail: ['#ffe9a0', '#ffffff'], stats: { dmgMult: 1 } },
    { id: 'old_revolver', name: 'Old Revolver', type: 'revolver', blade: '#8a8e96', guard: '#5a3a1e', trail: ['#ffe9a0', '#ffffff'], stats: { dmgMult: 1 } },
    { id: 'rattler_mg', name: 'Rattler Machine Gun', type: 'machinegun', blade: '#4a4e48', guard: '#2a2c26', trail: ['#ffe9a0', '#ffffff'], stats: { dmgMult: 1 } },
    { id: 'warden_rifle', name: 'Warden Rifle', type: 'rifle', blade: '#3e4436', guard: '#5a4228', trail: ['#ffe9a0', '#ffffff'], stats: { dmgMult: 1 } },
    { id: 'hellmouth_bazooka', name: 'Hellmouth Bazooka', type: 'bazooka', blade: '#4a5a3a', guard: '#2a3020', trail: ['#ff8a3a', '#ffffff'], stats: { dmgMult: 1 } },
    { id: 'ember_wand', name: 'Ember Wand', type: 'wand', blade: '#3a2414', guard: '#c8a040', glow: '#ff9a4a', trail: ['#ff9a4a', '#fff0e0'], stats: { dmgMult: 1, spell: 3 } },
  ],
  head: [
    {"id":"echo_circlet","name":"Memory Circlet","kind":"crown","color":"#40364c","trim":"#d9b46f","stats":{"hp":30,"spell":12}},
    {"id":"mythic_circlet","name":"Eternal Circlet","kind":"crown","color":"#c54270","trim":"#ffe0ad","stats":{"hp":30,"spell":12}},
    { id: 'wanderer_hood', name: 'Wanderer Hood', kind: 'hood', color: '#140820', stats: {} },
    { id: 'crimson_hood', name: 'Crimson Hood', kind: 'hood', color: '#5a0a1c', trim: '#c8a040', stats: { spell: 5 } },
    { id: 'pilgrim_hood', name: 'Pilgrim Hood', kind: 'hood', color: '#4a3a2a', trim: '#c8a870', stats: { hp: 15, spell: 4 } },
    { id: 'ober_helm', name: "Ober's Helm", kind: 'helm', color: '#8a8f9a', trim: '#c8a040', stats: { hp: 30, dmg: 3 } },
    { id: 'tinker_goggles', name: 'Tinker Goggles', kind: 'crown', color: '#8a6a3a', trim: '#66ddff', stats: { spell: 10, speed: .04 } },
    { id: 'iron_helm', name: 'Iron Helm', kind: 'helm', color: '#6a6f7a', trim: '#9aa0aa', stats: { hp: 20 } },
    { id: 'bone_crown', name: 'Bone Crown', kind: 'crown', color: '#e8dcc0', trim: '#aa2233', stats: { spell: 10 } },
    { id: 'halo_circlet', name: 'Halo Circlet', kind: 'crown', color: '#f4e2a0', trim: '#ffffff', stats: { spell: 18, hp: 15 } },
    { id: 'stag_crown', name: 'Stag Crown', kind: 'crown', color: '#d8c8a0', trim: '#9aff6a', stats: { hp: 20, spell: 6 } },
    { id: 'frost_crown', name: 'Frost Crown', kind: 'crown', color: '#cfefff', trim: '#6ab0e0', stats: { spell: 14, hp: 10 } },
    { id: 'brass_helm', name: 'Brass Helm', kind: 'helm', color: '#a8783a', trim: '#e8c070', stats: { hp: 30, spell: 4 } },
    { id: 'thorn_circlet', name: 'Thorn Circlet', kind: 'crown', color: '#4a6a34', trim: '#c8a040', stats: { spell: 8, hp: 10 } },
    { id: 'bare', name: 'Bare Head', kind: 'none', stats: {} },
  ],
  chest: [
    {"id":"echo_plate","name":"Retainer Plate","kind":"plate","body":"#40364c","light":"#d9b46f","trim":"#d9b46f","pauldron":"#40364c","stats":{"hp":70}},
    {"id":"mythic_plate","name":"Eternal Plate","kind":"plate","body":"#39172d","light":"#ac466a","trim":"#ffbb9f","pauldron":"#7e3658","stats":{"hp":70}},
    { id: 'leather_tunic', name: 'Leather Tunic', kind: 'tunic', body: '#221530', light: '#33204a', trim: '#7a5a22', pauldron: '#140820', stats: {} },
    { id: 'chainmail', name: 'Chainmail', kind: 'mail', body: '#4a4e58', light: '#6a6f7a', trim: '#5a3a1a', pauldron: '#5a5f6a', stats: { hp: 25 } },
    { id: 'crimson_plate', name: 'Crimson Plate', kind: 'plate', body: '#5a1020', light: '#8a2030', trim: '#c8a040', pauldron: '#7a1828', stats: { hp: 50, speed: -.08 } },
    { id: 'seraph_mail', name: 'Seraph Mail', kind: 'plate', body: '#d8cfb8', light: '#f4ecd8', trim: '#e8c060', pauldron: '#c8bc9a', stats: { hp: 60, spell: 10 } },
    { id: 'troll_hide', name: 'Troll Hide', kind: 'robe', body: '#c8d8e0', light: '#e8f0f4', trim: '#5a8ab0', pauldron: '#b8c8d0', stats: { hp: 55, speed: -.02 } },
    { id: 'glacier_plate', name: 'Glacier Plate', kind: 'plate', body: '#4a6a8a', light: '#8ab8d8', trim: '#e0f4ff', pauldron: '#5a7a9a', stats: { hp: 45, spell: 5, speed: -.04 } },
    { id: 'shadow_robe', name: 'Shadow Robe', kind: 'robe', body: '#12122a', light: '#24244e', trim: '#6a5acc', pauldron: '#0c0c1e', stats: { spell: 15, hp: -10 } },
  ],
  cloak: [
    {"id":"echo_mantle","name":"Scribe Mantle","color":"#40364c","lining":"#40364c","stats":{"hp":20}},
    {"id":"mythic_mantle","name":"Astral Mantle","color":"#49234f","lining":"#f6a8db","stats":{"hp":20}},
    { id: 'tattered_cape', name: 'Tattered Cape', color: '#140820', stats: {} },
    { id: 'blood_cape', name: 'Blood Cape', color: '#5a0a14', stats: { dmg: 2 } },
    { id: 'royal_cape', name: 'Royal Cape', color: '#1a2a6a', lining: '#c8a040', stats: { hp: 10 } },
    { id: 'ghost_shroud', name: 'Ghost Shroud', color: '#c8cce0', alpha: .7, stats: { dashCD: -200 } },
    { id: 'grave_mantle', name: 'Grave Mantle', color: '#26241e', lining: '#8a8468', stats: { hp: 15, dmg: 2 } },
    { id: 'keeper_coat', name: "Keeper's Coat", color: '#2a2418', lining: '#6a5a3a', stats: { hp: 25 } },
    { id: 'traveler_cloak', name: "Traveler's Cloak", color: '#3a4a5a', lining: '#a8b8c8', stats: { hp: 10, speed: .06 } },
    { id: 'clockwork_cape', name: 'Clockwork Cape', color: '#4a3418', lining: '#d8a84a', stats: { hp: 10, dashCD: -120 } },
    { id: 'bogmother_veil', name: 'Bog Mother Veil', color: '#2a3a22', lining: '#7aa04a', stats: { spell: 12, hp: 10 } },
    { id: 'no_cape', name: 'No Cloak', color: null, stats: { speed: .04 } },
  ],
  hands: [
    {"id":"echo_grips","name":"Royal Grips","color":"#40364c","stats":{"spell":8}},
    {"id":"mythic_grips","name":"Resonant Grips","color":"#8a3053","stats":{"spell":8}},
    { id: 'cloth_wraps', name: 'Cloth Gloves', color: '#3a2a3a', stats: {} },
    { id: 'iron_gauntlets', name: 'Iron Gloves', color: '#7a7f8a', stats: { def: 2, dmg: 4 } },
    { id: 'bloodied_grips', name: 'Bloodied Gloves', color: '#6a1018', stats: { def: 1, dmg: 2, spell: 3 } },
    { id: 'gravedigger_gloves', name: 'Gravedigger Gloves', color: '#4a3a24', stats: { dmg: 4, hp: 10 } },
    { id: 'toadhide_gloves', name: 'Toadhide Gloves', color: '#4a5a24', stats: { hp: 15, spell: 5 } },
    { id: 'duelist_gloves', name: 'Duelist Gloves', color: '#3a2a3a', stats: { dmg: 6 } },
    { id: 'gilded_gauntlets', name: 'Gilded Gloves', color: '#c8a040', stats: { def: 3, dmg: 5, spell: 2 } },
    { id: 'thornhide_grips', name: 'Thornhide Gloves', color: '#3a4a26', stats: { dmg: 3, speed: .03 } },
  ],
  feet: [
    {"id":"echo_steps","name":"Ashen Steps","kind":"swift","color":"#40364c","trim":"#d9b46f","pants":"#40364c","stats":{"speed":0.07}},
    {"id":"mythic_steps","name":"Eternal Steps","kind":"swift","color":"#692a56","trim":"#f5a6d3","pants":"#27162d","stats":{"speed":0.07}},
    { id: 'old_boots', name: 'Old Boots', kind: 'leather', color: '#3a2418', pants: '#2c1e3a', stats: {} },
    { id: 'iron_greaves', name: 'Iron Greaves', kind: 'greaves', color: '#5a5f6a', pants: '#2c2c38', stats: { hp: 10, speed: -.03 } },
    { id: 'swift_boots', name: 'Swift Boots', kind: 'swift', trim: '#b89ae8', color: '#4a3a7a', pants: '#241a3a', stats: { speed: .1 } },
    { id: 'rime_boots', name: 'Rime Boots', kind: 'swift', trim: '#cfefff', color: '#3a5a7a', pants: '#1a2a3a', stats: { speed: .06, hp: 10 } },   // also: ice doesn't make you slide
    { id: 'mire_treads', name: 'Mire Treads', kind: 'greaves', color: '#3a4a2a', pants: '#1e2a1a', stats: { hp: 15, speed: .04 } },   // also: bog water doesn't slow you
    { id: 'warden_greaves', name: 'Warden Greaves', kind: 'greaves', color: '#7a3030', pants: '#2a1418', stats: { hp: 25, dmg: 2 } },
  ],
};

registerUniqueGear(ITEMS);

export const DEFAULT_LOADOUT = {
  look: { body: 'male', skin: '#c09070', hairStyle: 'short', hairColor: '#1a120e', eyes: '#ff3333' },
  gear: { weapon: 'knight_sword', head: 'wanderer_hood', chest: 'leather_tunic', cloak: 'tattered_cape', hands: 'cloth_wraps', feet: 'old_boots' },
};

// how each weapon is carried when not attacking: length drawn, and its angle standing / running
export const REST = {
  sword: { len: 32, idle: 1.25, run: 2.35 }, scythe: { len: 40, idle: -1.25, run: 2.75 }, daggers: { len: 20, idle: 1.25, run: 2.35 },
  greatsword: { len: 50, idle: -2.35, run: -2.5 }, spear: { len: 54, idle: -1.3, run: 2.8 }, axe: { len: 40, idle: -2.3, run: -2.45 },   // heavy: carried on the shoulder like the greatsword
  gauntlets: { len: 8, idle: 1.2, run: 1.5 }, whip: { len: 22, idle: 1.45, run: 1.6 },
  bow: { len: 22, idle: 1.05, run: 1.3 }, crossbow: { len: 20, idle: .55, run: .7 }, staff: { len: 40, idle: -1.3, run: -1.1 }, wand: { len: 16, idle: 1.15, run: 2.3 },
  glock: { len: 12, idle: 1.2, run: 1.3 }, revolver: { len: 14, idle: 1.2, run: 1.3 }, machinegun: { len: 24, idle: .5, run: .6 }, rifle: { len: 26, idle: .45, run: .55 }, bazooka: { len: 26, idle: -.15, run: -.1 },
};
export const restAngle = (type, moving, phase) => { const r = REST[type] || REST.sword; return moving ? r.run + Math.sin(phase) * (r.run > 2 ? .15 : .06) : r.idle + Math.sin(phase) * .05; };

export function item(slot, id) {
  return ITEMS[slot].find(i => i.id === id) || ITEMS[slot].find(i => i.id === DEFAULT_LOADOUT.gear[slot]) || ITEMS[slot][0];
}

// All wearable armor protects. Base kind supplies a modest identity;
 // item instance level and rarity supply most of the power.
const DEF_BASE={chest:{tunic:5,robe:5,mail:7,plate:8},head:{hood:2,crown:2,helm:3},feet:{leather:2,swift:2,greaves:3}};
const POISE={plate:.2,mail:.1,helm:.05,greaves:.05};
export function itemDef(slot,it){
  if(!it||slot==='weapon'||it.id==='bare'||it.id==='no_cape')return 0;
  return DEF_BASE[slot]?.[it.kind]??(slot==='hands'?2:slot==='cloak'?1:2);
}
// No negative health or movement penalties; preserve small thematic perks.
export function baseStats(slot,it){
  const raw=it?.stats||{};
  if(slot==='weapon')return {dmgMult:Math.max(.95,Math.min(1.25,raw.dmgMult||1)),spell:Math.max(0,raw.spell||0)};
  if(!it||it.id==='bare'||it.id==='no_cape')return {};
  const out={};
  if(slot==='chest')out.hp=18;
  if(slot==='feet')out.speed=.03;
  if(raw.spell>0&&['head','chest','cloak'].includes(slot))out.spell=Math.round(raw.spell*.4);
  if(slot==='cloak'&&raw.dashCD<0)out.dashCD=Math.max(-100,raw.dashCD);
  return out;
}
export const itemPoise = (slot, it) => (slot === 'weapon' || !it ? 0 : POISE[it.kind] || 0);

// Resolve a saved loadout into concrete items + summed stats (unknown ids fall back to defaults).
export function resolveLoadout(loadout) {
  const look = { ...DEFAULT_LOADOUT.look, ...(loadout && loadout.look) };
  const gearIds = { ...DEFAULT_LOADOUT.gear, ...(loadout && loadout.gear) };
  const gear = {};
  const stats = { hp: 0, dmg: 0, dmgMult: 1, speed: 0, spell: 0, dashCD: 0, def: 0, poise: 0 };
  for (const s of SLOTS) {
    const it = item(s.id, gearIds[s.id]);
    gear[s.id] = it;
    for (const [k, v] of Object.entries(baseStats(s.id,it))) {
      if (k === 'dmgMult') stats.dmgMult *= v; else if (k !== 'def') stats[k] += v;
    }
    stats.def += itemDef(s.id, it); stats.poise += itemPoise(s.id, it);
  }
  return { look, gear, stats, ids: Object.fromEntries(SLOTS.map(s => [s.id, gear[s.id].id])) };
}

export function statText(it, slot) {
  const s = baseStats(slot||'weapon',it), out = [];
  const df = slot ? itemDef(slot, it) : 0; if (df) out.push(df + ' DEF');
  if (slot && itemPoise(slot, it)) out.push('heavy');
  if (s.dmgMult && s.dmgMult !== 1) out.push((s.dmgMult > 1 ? '+' : '') + Math.round((s.dmgMult - 1) * 100) + '% dmg');
  if (s.dmg) out.push('+' + s.dmg + ' dmg');
  if (s.hp) out.push((s.hp > 0 ? '+' : '') + s.hp + ' HP');
  if (s.speed) out.push((s.speed > 0 ? '+' : '') + Math.round(s.speed * 100) + '% speed');
  if (s.spell) out.push('+' + s.spell + ' spell');
  if (s.dashCD) out.push('faster dash');
  if (it.type === 'scythe') out.push('slow arcs, cuts behind you');
  if (it.type === 'daggers') out.push('fast stabs, backstabs');
  return out.join(' · ') || 'no bonus';
}

const KEY=labKey('soulHarvest.loadout.v1');
export function loadLoadout() {
  try { const v = JSON.parse(localStorage.getItem(KEY)); if (v && v.look && v.gear) return v; } catch (e) { /* storage unavailable */ }
  return structuredClone(DEFAULT_LOADOUT);
}
export function saveLoadout(l) {
  try { localStorage.setItem(KEY, JSON.stringify(l)); } catch (e) { /* storage unavailable */ }
}
