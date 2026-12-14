// Original attribute and damage formulas. Explicit fighter context and effect hooks; no browser dependencies.
export const ATTRS = ['str', 'dex', 'int', 'luk', 'vit'];
export const BASE_ATTR = 5, AP_PER_LEVEL = 5, MAX_BASE_ATTR=250;
// Refund excess allocated points on old saves; gear and passive bonuses are separate.
export function enforceAttributeCap(p){
 let refund=0;
 for(const k of ATTRS){const n=Number(p.attrs[k]);const v=Number.isFinite(n)?Math.max(BASE_ATTR,Math.floor(n)):BASE_ATTR;refund+=Math.max(0,v-MAX_BASE_ATTR);p.attrs[k]=Math.min(MAX_BASE_ATTR,v);}
 p.ap=Math.max(0,Number(p.ap)||0)+refund;return refund;
}
export function validateAttributeAllocation(draft,available,attrs={}){
 if(!draft||typeof draft!=='object'||Array.isArray(draft)||!Number.isFinite(available)||available<0)return null;
 let total=0;const values={};
 for(const [k,n] of Object.entries(draft)){
  if(!ATTRS.includes(k)||!Number.isSafeInteger(n)||n<0||(attrs[k]??BASE_ATTR)+n>MAX_BASE_ATTR)return null;
  total+=n;if(!Number.isSafeInteger(total)||total>available)return null;
  if(n>0)values[k]=n;
 }
 return {values,total};
}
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
export const TOUGH = { armored: .15, boss: .2 };                 // how much of a hit armored foes / bosses shrug off
export function createAttributeRules(context,{
  classCritDmg=()=>0,forcedCrit=()=>false,killshot=d=>d,masteryCrit=()=>false,formCrit=()=>false,
  gearCrit=()=>0,gearDamageMult=()=>1,summonAttributeScale=()=>SCALING.staff,random=Math.random
}={}){
const weaponScale=type=>type==='staff'?summonAttributeScale():(SCALING[type]||SCALING.sword);
const scalingText = type => Object.entries(weaponScale(type)).filter(([k]) => k !== 'role').map(([k, v]) => `${ATTR_INFO[k].name} ${GRADE(v)}`).join(' · ');

// total attribute = your allocated points + equipment + skill-tree passives + equipped passive souls (all summed into context.kit.stats.attr)
const totalAttr = k => ((context.attrs && context.attrs[k]) || BASE_ATTR) + ((context.kit && context.kit.stats.attr && context.kit.stats.attr[k]) || 0);
const pts = k => Math.max(0, totalAttr(k) - BASE_ATTR);
function physMult(type,scale) { const s = scale || weaponScale(type); let m = 1; for (const k of ATTRS) if (s[k]) m += pts(k) * .02 * s[k]; return m; }
const armorPen = () => pts('str') * .01;
const critChance = () => Math.min(.75, .05 + pts('dex') * .006 + gearCrit());
const critMult = () => Math.min(2.2, 1.6 + pts('luk') * .012) + ((context.kit && context.kit.stats.critDmg) || 0) / 100 + classCritDmg();   // LUK: 1.6x → 2.2x at 50 points; gear / tree add on top
const spellBonus = () => pts('int') * 3;
const mpBonus = () => pts('int') * 4;
const lootMult = () => 1 + pts('luk') * .03;
const treasureChance = () => Math.min(.25, pts('luk') * .005);
const hpBonus = () => pts('vit') * 8;
// VIT also feeds BLOOD attacks (Blood Nova, Blood Rend, bleeds, blood marbles and weapon souls, Blood Harvest,
// blood-forged weapons, vampiric rounds) — at 1.2% per point, weaker than a main attribute's 2%, since VIT also gives health and defense.
const bloodMult = () => 1 + pts('vit') * .012;
const defense = () => Math.min(.5, pts('vit') * .01);
const poise = () => Math.min(.6, pts('vit') * .008 + ((context.kit && context.kit.stats.poise) || 0));   // VIT + heavy armor: stand your ground
const armorDef = () => (context.kit && context.kit.stats.def) || 0;
// Diminishing armor returns: at most 65% reduction from DEF, then VIT.
// Keeps late-game armor valuable without making smaller enemy hits meaningless.
function damageTaken(d) {
  const armor=Math.max(0,armorDef());const blocked=d*(1-Math.min(.65,armor/(armor+60)));
  return Math.max(1, Math.round(blocked * (1 - defense())));
}

// melee damage against one enemy: weapon scaling, armor (cut by STR), and a DEX crit roll
function meleeDamage(base, e, type, opts={}) {
  let d = base * physMult(type,opts.scale) * gearDamageMult(e) * (.85 + random() * .3);   // weapons roll within their damage range
  if (context.kit && context.kit.gear.weapon.blood) d *= 1 + pts('vit') * .006;                     // blood-forged weapons: VIT adds a little to every hit (never as much as a main attribute)
  const tough = opts.ignoreArmor ? 0 : e.isBoss ? TOUGH.boss : e.type?.armor ? TOUGH.armored : 0;
  const st = (context.kit && context.kit.stats) || {}, magic = type === 'staff' || type === 'wand';
  d *= 1 - Math.max(0, tough - armorPen() - (type === 'axe' ? .25 : 0) - (magic ? (st.mpen || 0) : (st.apen || 0)) / 100);   // axes bite through armor; armor / magic penetration
  const crit = forcedCrit() || masteryCrit() || formCrit() || random() < Math.min(.75,critChance()+(opts.critBonus||0));
  if (crit) d = killshot(d * critMult());
  return { dmg: Math.max(1, Math.round(d)), crit };
}
function summary(type) {
  return {
    phys: Math.round((physMult(type) - 1) * 100), byAttr: Object.fromEntries(ATTRS.map(k => [k, Math.round(pts(k) * 2 * (weaponScale(type)[k] || 0))])), pen: Math.round(armorPen() * 100), crit: Math.round(critChance() * 1000) / 10, critX: Math.round(critMult() * 100) / 100,
    spell: spellBonus(), mp: mpBonus(), blood: Math.round((bloodMult() - 1) * 100), loot: Math.round((lootMult() - 1) * 100), treasure: Math.round(treasureChance() * 1000) / 10,
    total: Object.fromEntries(ATTRS.map(k => [k, totalAttr(k)])), gearCrit: Math.round(gearCrit() * 1000) / 10,
    hp: hpBonus(), def: Math.round(defense() * 100), armor: armorDef(), poise: Math.round(poise() * 100), scaling: scalingText(type),
  };
}

return {scalingText,totalAttr,physMult,armorPen,critChance,critMult,spellBonus,mpBonus,lootMult,treasureChance,hpBonus,bloodMult,defense,poise,armorDef,damageTaken,meleeDamage,summary};
}
