// Loot: every piece of gear you find is its own roll — a base item (its look and base stats), an item level,
import { CREATURE_SOULS } from '../combat/souls.js';
import { ITEMS, itemDef } from '../gear.js';
import { WSOUL_COL, wsoulDesc } from './soulweapon.js';

// a rarity, random bonus attributes, maybe an element (weapons), maybe a special effect, and sockets for gems.
// Three players can find the same Knight Sword with completely different attributes.

export const RARITIES = [
  { id: 'common', name: 'Common', col: '#c8c8c8', affix: [0, 0], special: 0, sockets: [0, 0], w: 50, dust: 1 },
  { id: 'uncommon', name: 'Uncommon', col: '#5ad85a', affix: [1, 2], special: 0, sockets: [0, 1], w: 28, dust: 2 },
  { id: 'rare', name: 'Rare', col: '#4a9aff', affix: [2, 3], special: 0, sockets: [0, 1], w: 14, dust: 4 },
  { id: 'epic', name: 'Epic', col: '#b05aff', affix: [3, 4], special: .35, sockets: [1, 2], w: 6, dust: 8 },
  { id: 'legendary', name: 'Legendary', col: '#ff9a2a', affix: [4, 5], special: 1, sockets: [1, 2], w: 1.8, dust: 16 },
  { id: 'mythic', name: 'Mythic', col: '#ff3a5a', affix: [5, 6], special: 'mythic', sockets: [2, 3], w: .2, dust: 32 },
];
export const RARITY = Object.fromEntries(RARITIES.map((r, i) => [r.id, { ...r, i }]));

const ri = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const rf = (a, b, step = 1) => Math.round((a + Math.random() * (b - a)) / step) * step;
// bonus attributes: value ranges grow with item level
export const AFFIXES = {
  str: { name: 'STR', hi: lv => 2 + Math.floor(lv * .35), fmt: v => `+${v} STR`, prefix: 'Mighty' },
  dex: { name: 'DEX', hi: lv => 2 + Math.floor(lv * .35), fmt: v => `+${v} DEX`, prefix: 'Nimble' },
  int: { name: 'INT', hi: lv => 2 + Math.floor(lv * .35), fmt: v => `+${v} INT`, prefix: 'Wise' },
  luk: { name: 'LUK', hi: lv => 2 + Math.floor(lv * .35), fmt: v => `+${v} LUK`, prefix: 'Lucky' },
  vit: { name: 'VIT', hi: lv => 2 + Math.floor(lv * .35), fmt: v => `+${v} VIT`, prefix: 'Sturdy' },
  crit: { name: 'Crit', hi: lv => 2 + lv * .15, step: .5, fmt: v => `+${v}% critical chance`, prefix: 'Keen' },
  ls: { name: 'Life steal', roll: () => rf(1, 3.5, .5), fmt: v => `+${v}% life steal`, prefix: 'Vampiric', weapon: true },
  as: { name: 'Attack speed', hi: lv => 5 + Math.floor(lv * .4), fmt: v => `+${v}% attack speed`, prefix: 'Swift' },
  hp: { name: 'Max HP', hi: lv => 10 + lv * 3, fmt: v => `+${v} max HP`, prefix: 'Hale' },
  def: { name: 'DEF', hi: lv => 2 + Math.floor(lv * .3), fmt: v => `+${v} DEF`, prefix: 'Guarding', armor: true },
  mp: { name: 'Max mana', hi: lv => 8 + Math.floor(lv * 1.5), fmt: v => `+${v} max mana`, prefix: 'Mystic' },
  spell: { name: 'Soul power', hi: lv => 4 + Math.floor(lv * .8), fmt: v => `+${v} soul power`, prefix: 'Soulbound' },
  gold: { name: 'Gold find', hi: lv => 10 + lv, fmt: v => `+${v}% gold found`, prefix: 'Gilded' },
  ms: { name: 'Move speed', roll: () => ri(2, 6), fmt: v => `+${v}% move speed`, prefix: 'Fleet', armor: true },
  // weapon bonuses — some only roll on certain weapon families (fam), reload / magazine only on guns
  critDmg: { name: 'Crit damage', hi: lv => 10 + lv, fmt: v => `+${v}% critical damage`, prefix: 'Brutal', weapon: true },
  ec: { name: 'Element chance', hi: lv => 20 + lv, fmt: v => `+${v}% elemental effect chance`, prefix: 'Charged', weapon: true },
  stagger: { name: 'Stagger', hi: lv => 20 + lv, fmt: v => `+${v}% stagger power`, prefix: 'Crushing', weapon: true },
  apen: { name: 'Armor penetration', hi: lv => 6 + Math.floor(lv * .4), fmt: v => `+${v}% armor penetration`, prefix: 'Sundering', fam: ['melee', 'firearm'] },
  mpen: { name: 'Magic penetration', hi: lv => 6 + Math.floor(lv * .4), fmt: v => `+${v}% magic penetration`, prefix: 'Arcane', fam: ['magic'] },
  reload: { name: 'Reload speed', hi: lv => 15 + Math.floor(lv * .6), fmt: v => `+${v}% reload speed`, prefix: 'Quickloading', guns: true },
  mag: { name: 'Magazine', hi: lv => 25 + lv, fmt: v => `+${v}% magazine capacity`, prefix: 'Extended', guns: true },
  pierce: { name: 'Piercing', roll: () => ri(1, 2), fmt: v => `+${v} projectile pierce`, prefix: 'Penetrating', fam: ['firearm', 'magic'] },
  radius: { name: 'Blast radius', hi: lv => 20 + Math.floor(lv * .6), fmt: v => `+${v}% explosion radius`, prefix: 'Volatile', fam: ['firearm', 'magic'] },
  manaCost: { name: 'Mana cost', hi: lv => 10 + Math.floor(lv * .4), fmt: v => `-${v}% mana cost`, prefix: 'Frugal', fam: ['magic'] },
  castSpeed: { name: 'Cast speed', hi: lv => 10 + Math.floor(lv * .5), fmt: v => `+${v}% casting speed`, prefix: 'Quickcast', fam: ['magic'] },
};
// Item level sets the numbers: each scaling bonus has a level curve (hi) and rolls within 80–100% of it,
// so a higher-level item of the same kind always rolls at least as high. Flat bonuses (life steal, move speed,
// pierce) keep their small fixed ranges.
const band = (a, lv) => { const h = a.hi(lv), step = a.step || 1, lo = Math.max(step, Math.ceil(h * .8 / step) * step); return Math.round(Math.min(h, lo + Math.random() * (h - lo)) / step) * step; };
for (const a of Object.values(AFFIXES)) if (a.hi) a.roll = lv => band(a, lv);
export const affixRange = (k, lv) => { const a = AFFIXES[k]; if (!a || !a.hi) return null; const h = a.hi(lv), step = a.step || 1; return [Math.max(step, Math.ceil(h * .8 / step) * step), Math.round(h / step) * step]; };
export const elemRange = lv => { const h = 4 + Math.floor(lv * .8); return [Math.max(2, Math.ceil(h * .8)), h]; };
// what the level itself adds: weapons hit harder (+5% damage per level), armour is tougher (+1 DEF per 2 levels, +2 max HP per level)
export const levelBonus = inst => { const n = Math.max(0, (inst.lv || 1) - 1); return inst.slot === 'weapon' ? { dmgPct: n * 5 } : { def: Math.floor(n / 2), hp: n * 2 }; };
// older saves rolled anywhere from 1 up: pull their numbers into the band for their level
export function normalizeItem(inst) {
  if (!inst || !inst.affixes) return inst;
  for (const a of inst.affixes) { const r = affixRange(a.k, inst.lv || 1); if (r) a.v = Math.min(r[1], Math.max(r[0], a.v)); }
  if (inst.elem) { const r = elemRange(inst.lv || 1); inst.elem.v = Math.min(r[1], Math.max(r[0], inst.elem.v)); }
  return inst;
}
// weapon families: what a weapon is for the purpose of family-only bonuses (bows count with firearms: they shoot)
export const FAMILY = { sword: 'melee', greatsword: 'melee', scythe: 'melee', daggers: 'melee', spear: 'melee', axe: 'melee', gauntlets: 'melee', whip: 'melee',
  bow: 'firearm', crossbow: 'firearm', glock: 'firearm', revolver: 'firearm', machinegun: 'firearm', rifle: 'firearm', bazooka: 'firearm', staff: 'magic', wand: 'magic' };
export const GUN_TYPES = new Set(['glock', 'revolver', 'machinegun', 'rifle', 'bazooka']);
export const FAMILY_NAME = { melee: 'Melee', firearm: 'Firearms', magic: 'Magic' };
// special ammunition for firearms (bows and crossbows too) — ammo itself is unlimited; you choose what it is
export const AMMO = {
  incendiary: { name: 'Incendiary', col: '#ff7a2a', desc: 'burns enemies' },
  cryo: { name: 'Cryogenic', col: '#9fe8ff', desc: 'slows enemies; 15% chance to freeze' },
  venom: { name: 'Venom', col: '#8ae03a', desc: 'poisons enemies (stacks)' },
  spectral: { name: 'Spectral', col: '#c8a0ff', desc: 'deals extra soul damage (grows with soul power)' },
  vampiric: { name: 'Vampiric', col: '#ff3a5a', desc: 'heals you for 4% of the damage' },
};
export const ammoCost = { dust: 8, gold: 60 };
// can this bonus roll on this item?
export function affixFits(k, slot, base) {
  const a = AFFIXES[k], isW = slot === 'weapon';
  if (a.armor) return !isW;
  if (a.weapon || a.fam || a.guns) { if (!isW) return false; } else return true;
  const t = (baseItem('weapon', base) || {}).type;
  if (a.fam && !a.fam.includes(FAMILY[t])) return false;
  if (a.guns && !GUN_TYPES.has(t)) return false;
  return true;
}
export const ELEMENTS = {
  fire: { name: 'fire', prefix: 'Burning', col: '#ff7a2a', what: 'sets foes burning' },
  ice: { name: 'ice', prefix: 'Frozen', col: '#9fe0ff', what: '8% chance to freeze' },
  lightning: { name: 'lightning', prefix: 'Shocking', col: '#ffee66', what: 'arcs to a second foe' },
  poison: { name: 'poison', prefix: 'Venomous', col: '#8acc4a', what: 'poison stacks over time' },
  holy: { name: 'holy', prefix: 'Blessed', col: '#ffe8a0', what: '+60% against the undead' },
  dark: { name: 'dark', prefix: 'Shadow', col: '#b05aff', what: 'heals you a little' },
};
export const SPECIALS = {
  // weapons
  blood_harvest: { name: 'Blood Harvest', prefix: 'Bloodthirsty', slot: 'weapon', desc: 'Every fifth successful strike releases a blood wave.' },
  soul_feast: { name: 'Soul Feast', prefix: 'Ravenous', slot: 'weapon', desc: 'Each kill heals 4% of your max HP.' },
  thunderstrike: { name: 'Thunderstrike', prefix: 'Stormcalled', slot: 'weapon', desc: 'Critical hits call down lightning on the target.' },
  frost_step: { name: 'Frost Step', prefix: 'Wintry', slot: 'any', desc: 'Dodging an attack freezes foes around you.' },
  shadow_strike: { name: 'Shadow Strike', prefix: 'Shadowed', slot: 'weapon', desc: 'Your first hit after a dodge deals +60% damage.' },
  executioner: { name: 'Executioner', prefix: "Headsman's", slot: 'weapon', desc: '+50% damage to foes below 30% health.' },
  frenzy: { name: 'Frenzy', prefix: 'Frenzied', slot: 'weapon', desc: 'Critical hits grant +25% attack speed for 3 s.' },
  // armor
  second_wind: { name: 'Second Wind', prefix: 'Undying', slot: 'armor', desc: 'Below 30% health you regenerate 2% of max HP each second.' },
  fleet_foot: { name: 'Fleet Foot', prefix: 'Windborne', slot: 'armor', desc: 'Your dash recovers 35% faster.' },
  guardian: { name: 'Guardian', prefix: "Warden's", slot: 'armor', desc: 'Every 8 s, the next hit against you is halved.' },
  // mythic only
  echo_blade: { name: 'Echo Blade', prefix: 'Echoing', slot: 'weapon', mythic: true, desc: 'Every strike repeats as a ghostly echo for 35% damage.' },
  devourers_hunger: { name: "Devourer's Hunger", prefix: 'Devouring', slot: 'any', mythic: true, desc: 'Kills grant +8% damage for 6 s, stacking 5 times.' },
};
export const GEMS = {
  ruby: { name: 'Ruby', col: '#ff3a4a', dk: '#7a0a18', stat: 'dmgPct', vals: [4, 7, 10], fmt: v => `+${v}% physical damage` },
  sapphire: { name: 'Sapphire', col: '#3a7aff', dk: '#0a1e6a', stat: 'spell', vals: [5, 9, 14], fmt: v => `+${v} soul power` },
  emerald: { name: 'Emerald', col: '#3ad86a', dk: '#0a5a24', stat: 'crit', vals: [2, 3.5, 5], fmt: v => `+${v}% critical chance` },
  topaz: { name: 'Topaz', col: '#ffc83a', dk: '#8a5a00', stat: 'as', vals: [4, 7, 10], fmt: v => `+${v}% attack speed` },
  amethyst: { name: 'Amethyst', col: '#b05aff', dk: '#4a1078', stat: 'ls', vals: [1, 2, 3], fmt: v => `+${v}% life steal` },
  diamond: { name: 'Diamond', col: '#e8f4ff', dk: '#6a8aa8', stat: 'def', vals: [2, 4, 6], fmt: v => `+${v} DEF` },
};
// gems are soul marbles: glass spheres with the stone's colour swirling inside
export const GEM_TIERS = ['Cloudy', 'Clear', 'Radiant'];
export const gemName = g => `${GEM_TIERS[g.tier]} ${GEMS[g.t].name} Marble${g.soul ? ' of ' + SOUL_FX[g.soul].of : ''}`;
// soul-infused marbles: a marble keeps its stat and gains the soul's effect. power = tier + 1 (Cloudy 1 · Clear 2 · Radiant 3)
export const SOUL_FX = {
  bat:       { of: 'the Bat',       col: '#8844bb', desc: p => `${4 + 2 * p}% chance on hit: bats bite foes near the target` },
  bone:      { of: 'Bone',          col: '#ccaa77', desc: p => `${5 + 2 * p}% chance on hit: a bone spike erupts under the target` },
  ghost:     { of: 'the Wraith',    col: '#aaccff', desc: p => `${4 + 2 * p}% chance when hit: you phase through it` },
  blood:     { of: 'Blood',         col: '#cc0033', desc: p => `Kills burst into ${2 + p} blood bolts` },
  shadow:    { of: 'Shadow',        col: '#5a6a9a', desc: p => `${5 + 2 * p}% chance on hit: a shadow strikes again` },
  lightning: { of: 'Storms',        col: '#ffdd33', desc: p => `${5 + 2 * p}% chance on hit: lightning chains to ${1 + p} foes` },
  ice:       { of: 'Frost',         col: '#88ddff', desc: p => `${3 + 2 * p}% chance on hit: freeze the target` },
  skull:     { of: 'the Grave',     col: '#bbbbbb', desc: p => `${4 + 2 * p}% chance on hit: a skull seeks another foe` },
  drain:     { of: 'Hunger',        col: '#cc55cc', desc: p => `${3 + p}% chance on hit: heal ${2 + p}% of your max HP` },
  fire:      { of: 'Embers',        col: '#ff6600', desc: p => `${5 + 2 * p}% chance on hit: the target bursts into flame` },
  venom:     { of: 'Venom',         col: '#7acc2a', desc: p => `${5 + 2 * p}% chance on hit: poison spreads to ${1 + p} foes nearby` },
  thorn:     { of: 'Thorns',        col: '#5aaa3a', desc: p => `${4 + 2 * p}% chance on hit: thorns root the target` },
  gear:      { of: 'Gears',         col: '#d8a040', desc: p => `${5 + 2 * p}% chance on hit: a cog ricochets to another foe` },
  holy:      { of: 'Light',         col: '#ffe08a', desc: p => `${4 + 2 * p}% chance on hit: light smites the target (+60% vs undead)` },
  void:      { of: 'the Void',      col: '#8a2aff', desc: p => `${4 + 2 * p}% chance on hit: a small rift drags foes in and bursts` },
};
for (const s of CREATURE_SOULS) {                         // creature-soul marbles: both parents' effects, at 65% each
  const [a, b] = s.parents, A = SOUL_FX[a], B = SOUL_FX[b];
  SOUL_FX[s.id] = { of: s.from, col: s.col, desc: p => (a === b ? A.desc(p) : `${A.desc(Math.max(1, Math.round(p * .65)))} · ${B.desc(Math.max(1, Math.round(p * .65)))}`) };
}
// stacking: the same soul in several marbles adds up, capped at power 5 (see loot/effects.js)
export const infuseCost = tier => ({ souls: 15 * (tier + 1), dust: 6 * (tier + 1) });
export const gemTierFor = lv => (lv >= 15 ? 2 : lv >= 8 ? 1 : 0);

// ordinary gear that drops anywhere; signature items come from their boss / chest / quest
export const WORLD_BASES = {
  weapon: ['rusty_sword', 'knight_sword', 'twin_daggers', 'reaper_scythe', 'iron_greatsword', 'hunter_spear', 'woodcutter_axe', 'sanguine_cleaver', 'brawler_gauntlets', 'thorn_whip', 'hunter_bow', 'iron_crossbow', 'gnarled_staff', 'ember_wand', 'pocket_glock', 'old_revolver', 'rattler_mg', 'warden_rifle', 'hellmouth_bazooka'],
  head: ['wanderer_hood', 'crimson_hood', 'iron_helm'],
  chest: ['leather_tunic', 'chainmail', 'shadow_robe'],
  hands: ['cloth_wraps', 'iron_gauntlets', 'bloodied_grips'],
  feet: ['old_boots', 'iron_greaves', 'swift_boots'],
  cloak: ['tattered_cape', 'blood_cape', 'royal_cape', 'ghost_shroud'],
};
export const EMPTY_BASES = { head: 'bare', cloak: 'no_cape' };         // 'nothing equipped' looks
export const baseItem = (slot, id) => ITEMS[slot].find(i => i.id === id);
export const slotOf = id => Object.keys(ITEMS).find(s => ITEMS[s].some(i => i.id === id));

// weapon base layer: damage range, attack speed, reach
const W_BASE = { sword: { hit: 20, speed: 1.2, reach: 'Medium' }, scythe: { hit: 24, speed: .85, reach: 'Long' }, daggers: { hit: 12, speed: 1.65, reach: 'Short' },
  greatsword: { hit: 40, speed: .6, reach: 'Long — can\'t be interrupted mid-swing' }, spear: { hit: 18, speed: 1.1, reach: 'Very long — thrusts' },
  axe: { hit: 30, speed: .85, reach: 'Medium — ignores 25% armor' }, gauntlets: { hit: 13, speed: 2.5, reach: 'Close — 5-punch combo, uppercut' }, whip: { hit: 19, speed: .85, reach: 'Very long — stuns' },
  bow: { hit: 15, speed: 1.0, reach: 'Long — arrows, stronger from afar' }, crossbow: { hit: 30, speed: .55, reach: 'Long — bolts pierce 3 foes' },
  glock: { hit: 9, speed: 5.9, reach: 'Long — 12-round pistol' }, revolver: { hit: 26, speed: 2.3, reach: 'Long — 6 rounds, pierces, +20% crit' },
  machinegun: { hit: 5, speed: 10.5, reach: 'Long — hold to fire, 40 rounds' }, rifle: { hit: 9, speed: 7, reach: 'Long — 3-round bursts, 24 rounds' },
  bazooka: { hit: 60, speed: 1.5, reach: 'Long — rocket, big blast' },
  staff: { hit: 22, speed: .75, reach: 'Medium — orbs burst around the target' }, wand: { hit: 8, speed: 2.1, reach: 'Medium — sparks seek foes' } };
export function weaponBase(inst) {
  const b = baseItem('weapon', inst.base), wb = W_BASE[b.type] || W_BASE.sword, m = (b.stats && b.stats.dmgMult) || 1;
  const as = sumStat(inst, 'as'), lvm = 1 + levelBonus(inst).dmgPct / 100;   // +5% per item level
  return { type: b.type, lo: Math.round(wb.hit * m * .85 * lvm), hi: Math.round(wb.hit * m * 1.15 * lvm), speed: Math.round(wb.speed * (1 + as / 100) * 100) / 100, reach: wb.reach };
}

export function rollRarity({ floor = 'common', luck = 1 } = {}) {
  const min = RARITY[floor].i;
  const pool = RARITIES.slice(min).map((r, k) => ({ r, w: r.w * (k + min >= 2 ? luck : 1) }));   // luck makes rare+ likelier
  let x = Math.random() * pool.reduce((s, p) => s + p.w, 0);
  for (const p of pool) if ((x -= p.w) <= 0) return p.r.id;
  return pool[0].r.id;
}

let uidSeq = Date.now() % 100000;
export function rollItem(slot, base, lv, { rarity, floor, luck } = {}) {
  const rar = RARITY[rarity || rollRarity({ floor, luck })];
  const inst = { uid: 'i' + (uidSeq++).toString(36) + Math.floor(Math.random() * 1e4).toString(36), slot, base, rarity: rar.id, lv: Math.max(1, lv | 0), affixes: [], elem: null, special: null, sockets: [] };
  const isWeapon = slot === 'weapon';
  let n = ri(rar.affix[0], rar.affix[1]);
  if (isWeapon && n > 0 && Math.random() < .45) {                     // an element takes one bonus slot
    const keys = Object.keys(ELEMENTS); const t = keys[ri(0, keys.length - 1)];
    inst.elem = { t, v: ri(...elemRange(inst.lv)) }; n--;
  }
  const pool = Object.keys(AFFIXES).filter(k => affixFits(k, slot, base));
  while (n-- > 0 && pool.length) { const k = pool.splice(ri(0, pool.length - 1), 1)[0]; inst.affixes.push({ k, v: AFFIXES[k].roll(inst.lv) }); }
  const fits = s => s.slot === 'any' || (isWeapon ? s.slot === 'weapon' : s.slot === 'armor');
  let spec = null;
  if (rar.special === 'mythic') spec = Object.keys(SPECIALS).filter(k => SPECIALS[k].mythic && fits(SPECIALS[k]));
  else if (rar.special && Math.random() < rar.special) spec = Object.keys(SPECIALS).filter(k => !SPECIALS[k].mythic && fits(SPECIALS[k]));
  if (spec && spec.length) inst.special = spec[ri(0, spec.length - 1)];
  if (rar.special === 'mythic' && !inst.special) inst.special = 'devourers_hunger';
  inst.sockets = Array(ri(rar.sockets[0], rar.sockets[1])).fill(null);
  return inst;
}
export function rollGem(lv) { const keys = Object.keys(GEMS); return { t: keys[ri(0, keys.length - 1)], tier: gemTierFor(lv) }; }

function sumStat(inst, stat) {
  let v = 0;
  for (const a of inst.affixes) if (a.k === stat) v += a.v;
  for (const g of inst.sockets) if (g && GEMS[g.t].stat === stat) v += GEMS[g.t].vals[g.tier];
  return v;
}
// what one item adds to the knight (on top of its base item's own stats, which the look/loadout already counts)
export function itemBonus(inst) {
  const out = { attr: { str: 0, dex: 0, int: 0, luk: 0, vit: 0 }, crit: 0, ls: 0, as: 0, hp: 0, def: 0, mp: 0, spell: 0, gold: 0, ms: 0, dmgPct: 0, elem: {}, specials: [], soulFx: {}, critDmg: 0, ec: 0, stagger: 0, apen: 0, mpen: 0, reload: 0, mag: 0, pierce: 0, radius: 0, manaCost: 0, castSpeed: 0 };
  for (const a of inst.affixes) { if (a.k in out.attr) out.attr[a.k] += a.v; else out[a.k] += a.v; }
  for (const g of inst.sockets) if (g) { out[GEMS[g.t].stat] += GEMS[g.t].vals[g.tier]; if (g.soul) out.soulFx[g.soul] = (out.soulFx[g.soul] || 0) + g.tier + 1; }
  const lb = levelBonus(inst); for (const k in lb) out[k] += lb[k];               // the item's own level
  if (inst.elem) out.elem[inst.elem.t] = (out.elem[inst.elem.t] || 0) + inst.elem.v;
  if (inst.special) out.specials.push(inst.special);
  return out;
}

// the numbers on an item, by label — the Equipment screen compares these against what you wear
const STAT_LABEL = { hp: 'Max HP', mp: 'Max MP', def: 'DEF', spell: 'Soul power', ms: 'Move speed %', dmgPct: 'Damage %', gold: 'Gold find %' };
export function itemStats(inst) {
  const b = baseItem(inst.slot, inst.base), out = {}, add = (k, v) => { if (v) out[k] = Math.round(((out[k] || 0) + v) * 100) / 100; };
  if (inst.slot === 'weapon') { const w = weaponBase(inst); add('Damage', Math.round((w.lo + w.hi) / 2)); add('Attacks per second', w.speed); add('Reach', w.reach); }
  else add('DEF', itemDef(inst.slot, b) + levelBonus(inst).def);
  const bs = (b && b.stats) || {};
  add('Max HP', (bs.hp || 0) + (inst.slot === 'weapon' ? 0 : levelBonus(inst).hp)); add('Soul power', bs.spell); add('Move speed %', Math.round((bs.speed || 0) * 100)); add('Flat damage', bs.dmg);
  for (const a of inst.affixes) { if (a.k === 'as' && inst.slot === 'weapon') continue; add(STAT_LABEL[a.k] || (AFFIXES[a.k] && AFFIXES[a.k].name) || a.k, a.v); }
  for (const g of inst.sockets) if (g) { const k = GEMS[g.t].stat; add(STAT_LABEL[k] || (AFFIXES[k] && AFFIXES[k].name) || k, GEMS[g.t].vals[g.tier]); }
  if (inst.elem) { const n = ELEMENTS[inst.elem.t].name; add(n[0].toUpperCase() + n.slice(1) + ' damage', inst.elem.v); }
  return out;
}
export function itemName(inst) {
  const b = baseItem(inst.slot, inst.base); if (!b) return inst.base;
  if (inst.special) return `${SPECIALS[inst.special].prefix} ${b.name}`;
  if (inst.elem) return `${ELEMENTS[inst.elem.t].prefix} ${b.name}`;
  if (inst.affixes.length) { const top = inst.affixes.reduce((a, c) => (c.v > a.v ? c : a)); return `${AFFIXES[top.k].prefix} ${b.name}`; }
  return b.name;
}
// the item card, Diablo style
export function itemCard(inst) {
  const r = RARITY[inst.rarity], b = baseItem(inst.slot, inst.base), lines = [];
  if (inst.slot === 'weapon') { const w = weaponBase(inst); lines.push({ t: `${w.lo}–${w.hi} physical damage`, c: '#f0e0c0' }, { t: `Attack speed: ${w.speed.toFixed(2)} · Reach: ${w.reach}`, c: '#c8b8d8' }); }
  else { const lb = levelBonus(inst), d = itemDef(inst.slot, b) + lb.def; if (d) lines.push({ t: `${d} DEF`, c: '#f0e0c0' }); if (lb.hp) lines.push({ t: `+${lb.hp} max HP (item level ${inst.lv})`, c: '#c8b8d8' }); }
  const bs = (b && b.stats) || {};
  if (bs.hp) lines.push({ t: `${bs.hp > 0 ? '+' : ''}${bs.hp} max HP`, c: '#c8b8d8' });
  if (bs.spell) lines.push({ t: `+${bs.spell} soul power`, c: '#c8b8d8' });
  if (bs.speed) lines.push({ t: `${bs.speed > 0 ? '+' : ''}${Math.round(bs.speed * 100)}% move speed`, c: '#c8b8d8' });
  if (bs.dmg) lines.push({ t: `+${bs.dmg} damage`, c: '#c8b8d8' });
  if (!inst.affixes.length && !inst.elem && !inst.special) lines.push({ t: 'No additional attributes', c: '#7a6a8a' });
  for (const a of inst.affixes) lines.push({ t: AFFIXES[a.k].fmt(a.v), c: '#8ab8ff' });
  if (inst.elem) lines.push({ t: `+${inst.elem.v} ${ELEMENTS[inst.elem.t].name} damage — ${ELEMENTS[inst.elem.t].what}`, c: ELEMENTS[inst.elem.t].col });
  if (inst.special) lines.push({ t: `${SPECIALS[inst.special].name}: ${SPECIALS[inst.special].desc}`, c: r.col });
  if (inst.slot === 'weapon' && (baseItem('weapon', inst.base) || {}).blood) lines.push({ t: 'Blood-forged: +0.6% damage per VIT point', c: '#ff4a5a' });
  if (inst.ammo && AMMO[inst.ammo]) lines.push({ t: `Loaded: ${AMMO[inst.ammo].name} rounds — ${AMMO[inst.ammo].desc}`, c: AMMO[inst.ammo].col });
  if (inst.soul && inst.slot === 'weapon') { const b = baseItem('weapon', inst.base); lines.push({ t: wsoulDesc(b.type, inst.soul), c: WSOUL_COL[inst.soul] }); }
  for (const g of inst.sockets) lines.push(g ? { t: `${gemName(g)}: ${GEMS[g.t].fmt(GEMS[g.t].vals[g.tier])}${g.soul ? ' · ' + SOUL_FX[g.soul].desc(g.tier + 1) : ''}`, c: GEMS[g.t].col, marble: { ...g, scol: g.soul ? SOUL_FX[g.soul].col : null } } : { t: 'Empty marble socket', c: '#7a6a8a', marble: 'empty' });
  return { name: itemName(inst), rarity: r.name, col: r.col, sub: `${r.name}${inst.slot === 'weapon' ? ' ' + FAMILY_NAME[FAMILY[(baseItem('weapon', inst.base) || {}).type]] : ''} · Level ${inst.lv}`, lines };
}
export const salvageValue = inst => ({ dust: RARITY[inst.rarity].dust, gold: Math.round((4 + inst.lv * 2) * (1 + RARITY[inst.rarity].i)) });
export const SLOT_ICON = { weapon: '🗡️', head: '⛑️', chest: '🛡️', hands: '🧤', feet: '👢', cloak: '🧣' };

// ── crafting (soul dust from salvage + gold) ──────
// Reforge: reroll every bonus attribute (and the element) — rarity, level, special and sockets stay.
// Enchant: reroll one bonus line into a different one. Upgrade: raise rarity one step (up to Legendary; Mythic
// only drops) — it gains bonus lines, sockets and a special to match. Add socket: up to 3. Fuse: 3 plain marbles of
// one kind and grade → 1 of the next grade. Forge: make a new piece of any base you have found, at your level.
const DUST_T = [2, 3, 5, 8, 12, 18];
export const craftCost = {
  reforge: inst => ({ dust: DUST_T[RARITY[inst.rarity].i], gold: 0 }),
  enchant: inst => ({ dust: Math.ceil(DUST_T[RARITY[inst.rarity].i] / 2), gold: 0 }),
  upgrade: inst => { const i = RARITY[inst.rarity].i; return i >= 4 ? null : { dust: 4 * DUST_T[i + 1], gold: 60 * (i + 1) }; },
  socket: inst => (inst.sockets.length >= 3 ? null : { dust: 10 * (inst.sockets.length + 1), gold: 40 * (inst.sockets.length + 1) }),
  fuse: tier => (tier >= 2 ? null : { dust: 4 * (tier + 1), gold: 0 }),
  forge: lv => ({ dust: 15, gold: 20 * lv }),
};
const affixPool = inst => Object.keys(AFFIXES).filter(k => affixFits(k, inst.slot, inst.base));
export function reforgeItem(inst) {
  const fresh = rollItem(inst.slot, inst.base, inst.lv, { rarity: inst.rarity });
  inst.affixes = fresh.affixes; inst.elem = fresh.elem;
}
// line: index into affixes, or 'elem'
export function enchantItem(inst, line) {
  if (line === 'elem') { if (!inst.elem) return false; const keys = Object.keys(ELEMENTS).filter(k => k !== inst.elem.t); inst.elem = { t: keys[ri(0, keys.length - 1)], v: ri(...elemRange(inst.lv)) }; return true; }
  const a = inst.affixes[line]; if (!a) return false;
  const pool = affixPool(inst).filter(k => !inst.affixes.some(x => x.k === k));
  const k = pool.length ? pool[ri(0, pool.length - 1)] : a.k;
  inst.affixes[line] = { k, v: AFFIXES[k].roll(inst.lv) }; return true;
}
export function upgradeItem(inst) {
  const i = RARITY[inst.rarity].i; if (i >= 4) return false;
  const r = RARITIES[i + 1]; inst.rarity = r.id;
  const pool = affixPool(inst).filter(k => !inst.affixes.some(x => x.k === k));
  while (inst.affixes.length + (inst.elem ? 1 : 0) < r.affix[0] && pool.length) { const k = pool.splice(ri(0, pool.length - 1), 1)[0]; inst.affixes.push({ k, v: AFFIXES[k].roll(inst.lv) }); }
  while (inst.sockets.length < r.sockets[0]) inst.sockets.push(null);
  if (!inst.special && r.special && (r.special === 1 || Math.random() < r.special)) {
    const fits = sp => sp.slot === 'any' || (inst.slot === 'weapon' ? sp.slot === 'weapon' : sp.slot === 'armor');
    const opts = Object.keys(SPECIALS).filter(k => !SPECIALS[k].mythic && fits(SPECIALS[k])); if (opts.length) inst.special = opts[ri(0, opts.length - 1)];
  }
  return true;
}
