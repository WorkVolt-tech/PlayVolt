// Attributes (MapleStory-style AP): 5 points every level, spent by hand.
import { classCritDmg, forcedCrit, killshot } from './classes.js';
import { masteryCrit } from './mastery.js';
import { formCrit } from './soulforms.js';
import { S } from '../core/state.js';
import { gearCrit, gearDamageMult } from '../loot/effects.js';
import { summonAttributeScale } from './summons.js';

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
  vit: { name: 'VIT', full: 'Vitality', what: 'Maximum health · physical defense · blood damage' },
};
// damage per point above base, per weapon type: primary A (1.0), secondary C (0.5). Any weapon can be used by anyone.
const sc = (p, s, role) => ({ [p]: 1, [s]: .5, role });
export const SCALING = {
  sword: sc('str', 'dex', 'Balanced melee'), greatsword: sc('str', 'vit', 'Heavy strikes'), scythe: sc('str', 'int', 'Wide-area attacks'),
  daggers: sc('dex', 'luk', 'Fast critical strikes'), spear: sc('dex', 'str', 'Long-reach melee'), axe: sc('str', 'vit', 'Armor penetration'),
  gauntlets: sc('str', 'dex', 'Close-range combos'), whip: sc('dex', 'int', 'Crowd control'), bow: sc('dex', 'luk', 'Precision attacks'),
  crossbow: sc('dex', 'str', 'Piercing damage'), glock: sc('dex', 'luk', 'Fast shooting'), revolver: sc('dex', 'str', 'Heavy critical shots'),
  machinegun: sc('str', 'dex', 'Sustained damage'), rifle: sc('dex', 'str', 'Versatile ranged combat'), bazooka: sc('str', 'vit', 'Explosive area damage'),
  staff: sc('int', 'luk', 'Soul soldier attacks'), wand: sc('int', 'dex', 'Elemental magic attacks'),
};
const GRADE = v => (v >= 1 ? 'A' : v >= .5 ? 'C' : '');
const weaponScale=type=>type==='staff'?summonAttributeScale():(SCALING[type]||SCALING.sword);
export const scalingText = type => Object.entries(weaponScale(type)).filter(([k]) => k !== 'role').map(([k, v]) => `${ATTR_INFO[k].name} ${GRADE(v)}`).join(' · ');

// total attribute = your allocated points + equipment + skill-tree passives + equipped passive souls (all summed into S.kit.stats.attr)
export const totalAttr = k => ((S.attrs && S.attrs[k]) || BASE_ATTR) + ((S.kit && S.kit.stats.attr && S.kit.stats.attr[k]) || 0);
const pts = k => Math.max(0, totalAttr(k) - BASE_ATTR);
export const TOUGH = { armored: .15, boss: .2 };                 // how much of a hit armored foes / bosses shrug off
export function physMult(type,scale) { const s = scale || weaponScale(type); let m = 1; for (const k of ATTRS) if (s[k]) m += pts(k) * .02 * s[k]; return m; }
export const armorPen = () => pts('str') * .01;
export const critChance = () => Math.min(.75, .05 + pts('dex') * .006 + gearCrit());
export const critMult = () => Math.min(2.2, 1.6 + pts('luk') * .012) + ((S.kit && S.kit.stats.critDmg) || 0) / 100 + classCritDmg();   // LUK: 1.6x → 2.2x at 50 points; gear / tree add on top
export const spellBonus = () => pts('int') * 3;
export const mpBonus = () => pts('int') * 4;
export const lootMult = () => 1 + pts('luk') * .03;
export const treasureChance = () => Math.min(.25, pts('luk') * .005);
export const hpBonus = () => pts('vit') * 8;
// VIT also feeds BLOOD attacks (Blood Nova, Blood Rend, bleeds, blood marbles and weapon souls, Blood Harvest,
// blood-forged weapons, vampiric rounds) — at 1.2% per point, weaker than a main attribute's 2%, since VIT also gives health and defense.
export const bloodMult = () => 1 + pts('vit') * .012;
export const defense = () => Math.min(.5, pts('vit') * .01);
export const poise = () => Math.min(.6, pts('vit') * .008 + ((S.kit && S.kit.stats.poise) || 0));   // VIT + heavy armor: stand your ground
export const armorDef = () => (S.kit && S.kit.stats.def) || 0;
// Diminishing armor returns: at most 65% reduction from DEF, then VIT.
// Keeps late-game armor valuable without making smaller enemy hits meaningless.
export function damageTaken(d) {
  const armor=Math.max(0,armorDef());const blocked=d*(1-Math.min(.65,armor/(armor+60)));
  return Math.max(1, Math.round(blocked * (1 - defense())));
}

// melee damage against one enemy: weapon scaling, armor (cut by STR), and a DEX crit roll
export function meleeDamage(base, e, type, opts={}) {
  let d = base * physMult(type,opts.scale) * gearDamageMult(e) * (.85 + Math.random() * .3);   // weapons roll within their damage range
  if (S.kit && S.kit.gear.weapon.blood) d *= 1 + pts('vit') * .006;                     // blood-forged weapons: VIT adds a little to every hit (never as much as a main attribute)
  const tough = opts.ignoreArmor ? 0 : e.isBoss ? TOUGH.boss : e.type?.armor ? TOUGH.armored : 0;
  const st = (S.kit && S.kit.stats) || {}, magic = type === 'staff' || type === 'wand';
  d *= 1 - Math.max(0, tough - armorPen() - (type === 'axe' ? .25 : 0) - (magic ? (st.mpen || 0) : (st.apen || 0)) / 100);   // axes bite through armor; armor / magic penetration
  const crit = forcedCrit() || masteryCrit() || formCrit() || Math.random() < Math.min(.75,critChance()+(opts.critBonus||0));
  if (crit) d = killshot(d * critMult());
  return { dmg: Math.max(1, Math.round(d)), crit };
}
export function summary(type) {
  return {
    phys: Math.round((physMult(type) - 1) * 100), byAttr: Object.fromEntries(ATTRS.map(k => [k, Math.round(pts(k) * 2 * (weaponScale(type)[k] || 0))])), pen: Math.round(armorPen() * 100), crit: Math.round(critChance() * 1000) / 10, critX: Math.round(critMult() * 100) / 100,
    spell: spellBonus(), mp: mpBonus(), blood: Math.round((bloodMult() - 1) * 100), loot: Math.round((lootMult() - 1) * 100), treasure: Math.round(treasureChance() * 1000) / 10,
    total: Object.fromEntries(ATTRS.map(k => [k, totalAttr(k)])), gearCrit: Math.round(gearCrit() * 1000) / 10,
    hp: hpBonus(), def: Math.round(defense() * 100), armor: armorDef(), poise: Math.round(poise() * 100), scaling: scalingText(type),
  };
}
