// Attributes (MapleStory-style AP): 5 points every level, spent by hand.
import { S } from '../core/state.js';

//   STR  physical damage (by weapon scaling) and armor penetration
//   DEX  critical chance, and finesse (dagger) damage
//   INT  soul-ability power and maximum mana
//   LUK  critical damage, soul / potion / gold drops and loot quality (treasure pouches)
//   VIT  maximum health and physical defense
// Every attribute starts at 5; bonuses count the points above that, so a fresh knight plays exactly as before.
// No weapon is locked to a build — each just scales better with some attributes (grades shown in the Armory).

export const ATTRS = ['str', 'dex', 'int', 'luk', 'vit'];
export const BASE_ATTR = 5, AP_PER_LEVEL = 5;
export const ATTR_INFO = {
  str: { name: 'STR', full: 'Strength', what: 'Physical damage · armor penetration' },
  dex: { name: 'DEX', full: 'Dexterity', what: 'Critical chance · finesse weapon damage' },
  int: { name: 'INT', full: 'Intelligence', what: 'Soul ability damage · maximum mana' },
  luk: { name: 'LUK', full: 'Luck', what: 'Critical damage · soul drop rate · loot quality' },
  vit: { name: 'VIT', full: 'Vitality', what: 'Maximum health · physical defense' },
};
// physical damage per point above base, per weapon type: S 1.2 · A 1.0 · B .7 · C .4
export const SCALING = {
  sword: { str: 1, dex: .4 },
  scythe: { str: 1.2, int: .4 },
  daggers: { dex: 1, str: .4 },
};
const GRADE = v => (v >= 1.2 ? 'S' : v >= 1 ? 'A' : v >= .7 ? 'B' : v >= .4 ? 'C' : '');
export const scalingText = type => Object.entries(SCALING[type] || SCALING.sword).map(([k, v]) => `${ATTR_INFO[k].name} ${GRADE(v)}`).join(' · ');

const pts = k => Math.max(0, ((S.attrs && S.attrs[k]) || BASE_ATTR) - BASE_ATTR);
export const TOUGH = { armored: .15, boss: .2 };                 // how much of a hit armored foes / bosses shrug off
export function physMult(type) { const sc = SCALING[type] || SCALING.sword; let m = 1; for (const k in sc) m += pts(k) * .02 * sc[k]; return m; }
export const armorPen = () => pts('str') * .01;
export const critChance = () => Math.min(.6, .05 + pts('dex') * .006);
export const critMult = () => Math.min(2.2, 1.6 + pts('luk') * .012);   // LUK: crits hit harder (1.6x → 2.2x at 50 points)
export const spellBonus = () => pts('int') * 3;
export const mpBonus = () => pts('int') * 4;
export const lootMult = () => 1 + pts('luk') * .03;
export const treasureChance = () => Math.min(.25, pts('luk') * .005);
export const hpBonus = () => pts('vit') * 8;
export const defense = () => Math.min(.5, pts('vit') * .01);
export const poise = () => Math.min(.6, pts('vit') * .008 + ((S.kit && S.kit.stats.poise) || 0));   // VIT + heavy armor: stand your ground
export const armorDef = () => (S.kit && S.kit.stats.def) || 0;
// A hit against you: armor blocks DEF/2 flat (at least 15% always gets through), then VIT takes its percentage off.
export function damageTaken(d) {
  const blocked = Math.max(Math.ceil(d * .15), d - armorDef() / 2);
  return Math.max(1, Math.round(blocked * (1 - defense())));
}

// melee damage against one enemy: weapon scaling, armor (cut by STR), and a DEX crit roll
export function meleeDamage(base, e, type) {
  let d = base * physMult(type);
  const tough = e.isBoss ? TOUGH.boss : e.type.armor ? TOUGH.armored : 0;
  d *= 1 - Math.max(0, tough - armorPen());
  const crit = Math.random() < critChance();
  if (crit) d *= critMult();
  return { dmg: Math.max(1, Math.round(d)), crit };
}
export function summary(type) {
  return {
    phys: Math.round((physMult(type) - 1) * 100), pen: Math.round(armorPen() * 100), crit: Math.round(critChance() * 1000) / 10, critX: Math.round(critMult() * 100) / 100,
    spell: spellBonus(), mp: mpBonus(), loot: Math.round((lootMult() - 1) * 100), treasure: Math.round(treasureChance() * 1000) / 10,
    hp: hpBonus(), def: Math.round(defense() * 100), armor: armorDef(), poise: Math.round(poise() * 100), scaling: scalingText(type),
  };
}
