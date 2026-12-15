import {uniqueGear} from './uniqueGear.js';
// Loot: every piece of gear you find is its own roll — a base item (its look and base stats), an item level,
import {GUARDIAN_SOULS,guardianSoul,guardianMarbleId,guardianFromMarble,guardianBaseChance,guardianRollChance} from './guardianSouls.js';
import { CREATURE_SOULS } from '../combat/souls.js';
import { ITEMS, itemDef, baseStats } from '../gear.js';
import { WSOUL_COL, wsoulDesc } from './soulWeaponCatalogue.js';

// a rarity, random bonus attributes, maybe an element (weapons), maybe a special effect, and sockets for gems.
// Three players can find the same Knight Sword with completely different attributes.

export const RARITIES = [
  { id: 'common', name: 'Common', col: '#c8c8c8', affix: [0, 0], special: 0, sockets: [0, 0], w: 50, dust: 1 },
  { id: 'uncommon', name: 'Uncommon', col: '#5ad85a', affix: [1, 2], special: 0, sockets: [0, 1], w: 28, dust: 2 },
  { id: 'rare', name: 'Rare', col: '#4a9aff', affix: [2, 3], special: 0, sockets: [0, 1], w: 14, dust: 4 },
  { id: 'epic', name: 'Epic', col: '#b05aff', affix: [3, 4], special: .35, sockets: [1, 2], w: 6, dust: 8 },
  { id: 'legendary', name: 'Legendary', col: '#ff9a2a', affix: [4, 5], special: 1, sockets: [1, 2], w: 2.5, dust: 16 },
  { id: 'mythic', name: 'Mythic', col: '#ff3a5a', affix: [5, 6], special: 'mythic', sockets: [2, 3], w: .35, dust: 32 },
];
export const RARITY = Object.fromEntries(RARITIES.map((r, i) => [r.id, { ...r, i, power:[1,1.12,1.28,1.50,1.95,2.55][i], affixPower:[1,1,1.05,1.10,1.20,1.35][i] }]));
export const gearLevel=lv=>Math.max(1,Math.floor(Math.max(1,Number(lv)||1)/5)*5);
export const canEquipItem=(inst,level)=>!!inst&&gearLevel(inst.lv)<=level;
export const gearPower=inst=>(1+(gearLevel(inst.lv)-1)*.055)*(RARITY[inst.rarity]||RARITY.common).power;
export const SETS={
 echo:{name:'Echoes of Royalty',min:25,region:'echo',pieces:['echo_circlet','echo_plate','echo_mantle','echo_grips','echo_steps'],bonuses:[{n:2,stats:{def:8},text:'+8 DEF'},{n:3,stats:{hp:50,mp:25},text:'+50 HP, +25 MP'},{n:4,stats:{dmgPct:10},text:'+10% physical damage'},{n:5,stats:{skillPct:12},text:'+12% skill power'}]},
  crimson:{name:'Crimson Vanguard',min:5,region:'keep',pieces:['crimson_hood','crimson_plate','bloodied_grips','warden_greaves','blood_cape'],bonuses:[{n:2,stats:{def:4},text:'+4 DEF'},{n:3,stats:{hp:25},text:'+25 max HP'},{n:4,stats:{dmgPct:8},text:'+8% attack damage'},{n:5,stats:{skillPct:8},text:'+8% skill power'}]},
  clockwork:{name:'Clockwork Arsenal',min:10,region:'clock',pieces:['brass_helm','chainmail','gilded_gauntlets','iron_greaves','clockwork_cape'],bonuses:[{n:2,stats:{def:4},text:'+4 DEF'},{n:3,stats:{as:5},text:'+5% attack speed'},{n:4,stats:{reload:10},text:'+10% reload speed'},{n:5,stats:{dmgPct:8},text:'+8% attack damage'}]},
  frost:{name:'Frozen Choir',min:10,region:'frost',pieces:['frost_crown','glacier_plate','rime_boots','ghost_shroud'],bonuses:[{n:2,stats:{def:4},text:'+4 DEF'},{n:3,stats:{mp:20},text:'+20 max mana'},{n:4,stats:{spell:12,skillPct:8},text:'+12 soul power, +8% skill power'}]}
};
// Mixed sets intentionally share some armor appearances. Each actual drop
// carries one set identity; legacy four armor sets retain automatic membership.
Object.assign(SETS,{
 blood_duelist:{"name":"Blood Duelist","min":5,"region":"keep","weapon":"crimson_blade","pieces":["crimson_blade","duelist_gloves","blood_cape"],"bonuses":[{"n":2,"stats":{"as":8},"text":"+8% attack speed"},{"n":3,"stats":{"ls":3,"dmgPct":8},"text":"+3% life steal, +8% damage"}]},
 iron_colossus:{"name":"Iron Colossus","min":5,"region":"keep","weapon":"iron_greatsword","pieces":["iron_greatsword","iron_helm","chainmail","iron_greaves"],"bonuses":[{"n":2,"stats":{"def":6},"text":"+6 DEF"},{"n":3,"stats":{"hp":45},"text":"+45 HP"},{"n":4,"stats":{"dmgPct":12},"text":"+12% damage"}]},
 night_stalker:{"name":"Night Stalker","min":10,"region":"crypt","weapon":"twin_daggers","pieces":["twin_daggers","shadow_robe","swift_boots"],"bonuses":[{"n":2,"stats":{"crit":5},"text":"+5% critical chance"},{"n":3,"stats":{"as":10,"critDmg":15},"text":"+10% attack speed, +15% critical damage"}]},
 grave_reaper:{"name":"Grave Reaper","min":10,"region":"crypt","weapon":"reaper_scythe","pieces":["reaper_scythe","bone_crown","grave_mantle","gravedigger_gloves"],"bonuses":[{"n":2,"stats":{"ls":2},"text":"+2% life steal"},{"n":3,"stats":{"spell":12},"text":"+12 soul power"},{"n":4,"stats":{"skillPct":10},"text":"+10% skill power"}]},
 thorn_lancer:{"name":"Thorn Lancer","min":5,"region":"wood","weapon":"hunter_spear","pieces":["hunter_spear","thornhide_grips","traveler_cloak"],"bonuses":[{"n":2,"stats":{"apen":8},"text":"+8% armor penetration"},{"n":3,"stats":{"dmgPct":10},"text":"+10% damage"}]},
 ravager:{"name":"Ravager","min":10,"region":"swamp","weapon":"sanguine_cleaver","pieces":["sanguine_cleaver","troll_hide","mire_treads"],"bonuses":[{"n":2,"stats":{"hp":40},"text":"+40 HP"},{"n":3,"stats":{"stagger":15,"dmgPct":8},"text":"+15% stagger, +8% damage"}]},
 iron_fist:{"name":"Iron Fist","min":5,"region":"keep","weapon":"brawler_gauntlets","pieces":["brawler_gauntlets","iron_gauntlets","iron_greaves"],"bonuses":[{"n":2,"stats":{"as":8},"text":"+8% attack speed"},{"n":3,"stats":{"stagger":15,"dmgPct":7},"text":"+15% stagger, +7% damage"}]},
 thornbinder:{"name":"Thornbinder","min":5,"region":"wood","weapon":"thorn_whip","pieces":["thorn_whip","thorn_circlet","thornhide_grips"],"bonuses":[{"n":2,"stats":{"stagger":12},"text":"+12% stagger power"},{"n":3,"stats":{"as":8,"skillPct":6},"text":"+8% attack speed, +6% skill power"}]},
 wildwood_archer:{"name":"Wildwood Archer","min":5,"region":"wood","weapon":"hunter_bow","pieces":["hunter_bow","stag_crown","traveler_cloak","swift_boots"],"bonuses":[{"n":2,"stats":{"crit":5},"text":"+5% critical chance"},{"n":3,"stats":{"as":8},"text":"+8% attack speed"},{"n":4,"stats":{"critDmg":20},"text":"+20% critical damage"}]},
 siege_marksman:{"name":"Siege Marksman","min":10,"region":"clock","weapon":"iron_crossbow","pieces":["iron_crossbow","brass_helm","gilded_gauntlets"],"bonuses":[{"n":2,"stats":{"apen":10},"text":"+10% armor penetration"},{"n":3,"stats":{"pierce":1,"dmgPct":8},"text":"+1 projectile pierce, +8% damage"}]},
 quickdraw:{"name":"Quickdraw","min":10,"region":"clock","weapon":"pocket_glock","pieces":["pocket_glock","tinker_goggles","duelist_gloves"],"bonuses":[{"n":2,"stats":{"reload":12},"text":"+12% reload speed"},{"n":3,"stats":{"as":10,"mag":10},"text":"+10% attack speed, +10% magazine"}]},
 deadeye:{"name":"Deadeye","min":10,"region":"clock","weapon":"old_revolver","pieces":["old_revolver","keeper_coat","iron_gauntlets"],"bonuses":[{"n":2,"stats":{"crit":5},"text":"+5% critical chance"},{"n":3,"stats":{"critDmg":20,"reload":8},"text":"+20% critical damage, +8% reload speed"}]},
 bulletstorm:{"name":"Bulletstorm","min":15,"region":"clock","weapon":"rattler_mg","pieces":["rattler_mg","brass_helm","chainmail","gilded_gauntlets"],"bonuses":[{"n":2,"stats":{"mag":15},"text":"+15% magazine"},{"n":3,"stats":{"reload":12},"text":"+12% reload speed"},{"n":4,"stats":{"dmgPct":10},"text":"+10% damage"}]},
 warden_sharpshooter:{"name":"Warden Sharpshooter","min":20,"region":"echo","weapon":"warden_rifle","pieces":["warden_rifle","echo_circlet","echo_grips","echo_steps"],"bonuses":[{"n":2,"stats":{"crit":5},"text":"+5% critical chance"},{"n":3,"stats":{"reload":12},"text":"+12% reload speed"},{"n":4,"stats":{"apen":12,"dmgPct":8},"text":"+12% armor penetration, +8% damage"}]},
 hellfire:{"name":"Hellfire Artillery","min":20,"region":"abyss","weapon":"hellmouth_bazooka","pieces":["hellmouth_bazooka","iron_helm","echo_plate"],"bonuses":[{"n":2,"stats":{"radius":12},"text":"+12% blast radius"},{"n":3,"stats":{"reload":10,"dmgPct":10},"text":"+10% reload speed, +10% damage"}]},
 soul_conductor:{"name":"Soul Conductor","min":15,"region":"sanctuary","weapon":"gnarled_staff","pieces":["gnarled_staff","halo_circlet","seraph_mail","royal_cape"],"bonuses":[{"n":2,"stats":{"mp":35},"text":"+35 mana"},{"n":3,"stats":{"spell":15},"text":"+15 soul power"},{"n":4,"stats":{"skillPct":10,"manaCost":8},"text":"+10% skill power, -8% mana cost"}]},
 ember_sage:{"name":"Ember Sage","min":10,"region":"swamp","weapon":"ember_wand","pieces":["ember_wand","pilgrim_hood","bogmother_veil"],"bonuses":[{"n":2,"stats":{"castSpeed":10},"text":"+10% cast speed"},{"n":3,"stats":{"spell":15,"mpen":8},"text":"+15 soul power, +8% magic penetration"}]}
});
export function setFor(inst){
 if(!inst||!RARITY[inst.rarity]||RARITY[inst.rarity].i<2)return null;
 if(inst.setId){const set=Object.hasOwn(SETS,inst.setId)?SETS[inst.setId]:null;return set&&set.pieces.includes(inst.base)&&gearLevel(inst.lv)>=set.min?inst.setId:null;}
 if(!['rare','epic'].includes(inst.rarity))return null;
 return Object.keys(SETS).find(id=>!SETS[id].weapon&&SETS[id].pieces.includes(inst.base)&&gearLevel(inst.lv)>=SETS[id].min)||null;
}
// Set membership is a display category, not an extra rarity tier.
export const SET_COLOR='#ffe34d';
export const itemColor=inst=>setFor(inst)&&RARITY[inst.rarity].i<4?SET_COLOR:(RARITY[inst.rarity]||RARITY.common).col;
export function equippedSets(items){
  const seen=new Set(),counts={},weapons=new Set();
  for(const i of items){const id=setFor(i);if(!id||seen.has(i.slot))continue;seen.add(i.slot);counts[id]=(counts[id]||0)+1;if(i.slot==='weapon'&&i.base===SETS[id].weapon)weapons.add(id);}
  return Object.entries(counts).map(([id,count])=>({id,name:SETS[id].name,count,total:SETS[id].pieces.length,requiresWeapon:!!SETS[id].weapon,bonuses:SETS[id].bonuses.map(b=>({...b,active:count>=b.n&&(!SETS[id].weapon||weapons.has(id))}))}));
}
export function regionalSetDrop(region,lv,luck=1,floor='rare'){
  const choices=Object.entries(SETS).filter(([,s])=>(region==='tower'||s.region===region)&&gearLevel(lv)>=s.min);
  if(!choices.length||Math.random()>=.20)return null;
  const [setId,set]=choices[Math.floor(Math.random()*choices.length)];
  const base=set.pieces[Math.floor(Math.random()*set.pieces.length)];
  return {slot:slotOf(base),base,setId,rarity:rollRarity({floor:RARITY[floor].i>=2?floor:'rare',luck})};
}

const ri = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const rf = (a, b, step = 1) => Math.round((a + Math.random() * (b - a)) / step) * step;
// bonus attributes: value ranges grow with item level
export const AFFIXES = {
  str: { name: 'STR', hi: lv => 2 + Math.floor(lv * .22), fmt: v => `+${v} STR`, prefix: 'Mighty' },
  dex: { name: 'DEX', hi: lv => 2 + Math.floor(lv * .22), fmt: v => `+${v} DEX`, prefix: 'Nimble' },
  int: { name: 'INT', hi: lv => 2 + Math.floor(lv * .22), fmt: v => `+${v} INT`, prefix: 'Wise' },
  luk: { name: 'LUK', hi: lv => 2 + Math.floor(lv * .22), fmt: v => `+${v} LUK`, prefix: 'Lucky' },
  vit: { name: 'VIT', hi: lv => 2 + Math.floor(lv * .22), fmt: v => `+${v} VIT`, prefix: 'Sturdy' },
  crit: { name: 'Crit', hi: lv => 2 + lv * .15, step: .5, fmt: v => `+${v}% critical chance`, prefix: 'Keen' },
  ls: { name: 'Life steal', roll: () => rf(1, 3.5, .5), fmt: v => `+${v}% life steal`, prefix: 'Vampiric', weapon: true },
  as: { name: 'Attack speed', hi: lv => 3 + Math.floor(lv * .18), fmt: v => `+${v}% attack speed`, prefix: 'Swift' },
  hp: { name: 'Max HP', hi: lv => 8 + lv * 1.2, fmt: v => `+${v} max HP`, prefix: 'Hale' },
  def: { name: 'DEF', hi: lv => 1 + Math.floor(lv * .15), fmt: v => `+${v} DEF`, prefix: 'Guarding', armor: true },
  mp: { name: 'Max mana', hi: lv => 8 + Math.floor(lv * 1.5), fmt: v => `+${v} max mana`, prefix: 'Mystic' },
  spell: { name: 'Soul power', hi: lv => 4 + Math.floor(lv * .8), fmt: v => `+${v} soul power`, prefix: 'Soulbound' },
  gold: { name: 'Gold find', hi: lv => 10 + lv, fmt: v => `+${v}% gold found`, prefix: 'Gilded' },
  ms: { name: 'Move speed', roll: () => ri(2, 4), fmt: v => `+${v}% move speed`, prefix: 'Fleet', armor: true },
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
// Each affix stays in its slot's budget; rarity increases both base power
// and the value of secondary affixes, not only their count.
export function affixRange(k,lv,rarity='common'){
  const a=AFFIXES[k];if(!a?.hi)return null;
  const step=a.step||1,hi=Math.max(step,Math.round(a.hi(gearLevel(lv))*(RARITY[rarity]||RARITY.common).affixPower/step)*step);
  return [Math.max(step,Math.ceil(hi*.8/step)*step),hi];
}
// At 200 total LUK, core attribute affixes may roll twice and keep the
// better value. From 200 to 250 total LUK, scale 5% to 10%; gear cannot increase the bonus beyond 10%.
export const luckyRollChance=luck=>Number.isFinite(luck)&&luck>=200?Math.min(.10,(luck-150)/1000):0;
export function rollLuckyAttribute(min,max,step=1,luck=0,random=Math.random){
 const roll=()=>Math.max(min,Math.min(max,Math.round((min+random()*(max-min))/step)*step));
 const first=roll(),chance=luckyRollChance(luck);
 return chance>0&&random()<chance?Math.max(first,roll()):first;
}
function rollAffix(k,lv,rarity,rollLuck=0){
  const a=AFFIXES[k],r=affixRange(k,lv,rarity);
  if(r&&['str','dex','int','luk','vit'].includes(k))return rollLuckyAttribute(r[0],r[1],a.step||1,rollLuck);
  return r?rf(r[0],r[1],a.step||1):a.roll(lv);
}
export const elemRange=(lv,rarity='common')=>{const h=Math.round((4+Math.floor(gearLevel(lv)*.65))*(RARITY[rarity]||RARITY.common).affixPower);return [Math.max(2,Math.ceil(h*.8)),h];};
// Returns increments above the normalized level-one base in gear.js.
export function levelBonus(inst){
  const lv=gearLevel(inst.lv),m=gearPower(inst),b=baseItem(inst.slot,inst.base),bs=baseStats(inst.slot,b);
  const skillPct=inst.rarity==='mythic'?8:0;
  if(inst.slot==='weapon')return {weaponMult:m,spell:FAMILY[b?.type]==='magic'?Math.round((4+lv*.55)*m)-4:0,skillPct};
  const baseDef=itemDef(inst.slot,b);
  const out={def:Math.max(0,Math.round(baseDef*m)-baseDef),skillPct};
  if(inst.slot==='chest')out.hp=Math.round((18+(lv-1)*2.4)*(RARITY[inst.rarity]||RARITY.common).power)-bs.hp;
  if(inst.slot==='hands')out.as=Math.round((3+(lv-1)*.18)*(RARITY[inst.rarity]||RARITY.common).power);
  if(inst.slot==='feet')out.ms=Math.round((3+(lv-1)*.20)*(RARITY[inst.rarity]||RARITY.common).power)-3;
  if(inst.slot==='head')out.mp=Math.round((3+(lv-1)*.65)*(RARITY[inst.rarity]||RARITY.common).power);
  if(inst.slot==='cloak')out.hp=Math.round((5+(lv-1)*.6)*(RARITY[inst.rarity]||RARITY.common).power);
  return out;
}
// Old items retain UID, base, rarity, sockets, soul, ammunition and special.
export function normalizeItem(inst){
  if(!inst||!baseItem(inst.slot,inst.base))return inst;
  inst.lv=gearLevel(inst.lv);
  inst.rarity=RARITY[inst.rarity]?inst.rarity:'common';
  const used=new Set(),pool=Object.keys(AFFIXES).filter(k=>affixFits(k,inst.slot,inst.base));
  let seed=0;for(const ch of String(inst.uid||inst.base))seed=(Math.imul(seed,31)+ch.charCodeAt(0))>>>0;
  inst.affixes=(inst.affixes||[]).flatMap((a,j)=>{
    const available=pool.filter(k=>!used.has(k));
    if(!available.length)return [];
    const k=available.includes(a.k)?a.k:available[(seed+j*17)%available.length];
    used.add(k);const r=affixRange(k,inst.lv,inst.rarity),old=Number(a.v)||0;
    const fixed=k==='ls'?[1,3.5]:k==='ms'?[2,4]:k==='pierce'?[1,2]:[1,1],range=r||fixed;
    const v=k===a.k?Math.min(range[1],Math.max(range[0],old)):range[0]+(range[1]-range[0])*.5;
    const step=AFFIXES[k].step||(k==='ls'?.5:1);
    return [{k,v:Math.round(v/step)*step}];
  });
  if(inst.elem){const r=elemRange(inst.lv,inst.rarity);inst.elem.v=Math.max(r[0],Math.min(r[1],Number(inst.elem.v)||r[0]));}
  inst.sockets=inst.sockets||[];inst.balanceV=2;return inst;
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
// Affixes reinforce the role of the slot and the weapon family.
const ARMOR_AFFIX={
  head:['def','vit','int','luk','mp','spell'],
  chest:['def','hp','vit','str','int','spell','mp'],
  hands:['def','as','dex','str','crit','vit'],
  feet:['def','ms','dex','vit','luk'],
  cloak:['def','hp','mp','luk','gold','vit','spell']
};
const WEAPON_AFFIX={
  melee:['str','dex','vit','crit','ls','as','critDmg','ec','stagger','apen'],
  firearm:['dex','luk','crit','ls','as','critDmg','ec','stagger','apen','reload','mag','pierce','radius'],
  magic:['int','luk','mp','spell','crit','as','critDmg','ec','mpen','pierce','radius','manaCost','castSpeed']
};
export function affixFits(k,slot,base){
  if(!AFFIXES[k])return false;
  if(slot!=='weapon')return !!ARMOR_AFFIX[slot]?.includes(k);
  const t=baseItem(slot,base)?.type;
  return !!WEAPON_AFFIX[FAMILY[t]]?.includes(k)&&(!AFFIXES[k].guns||GUN_TYPES.has(t));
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
  soul_resonance: {name:'Soul Resonance',prefix:'Resonant',slot:'weapon',mythic:true,desc:'Restore 3% of maximum mana on a successful hit, at most once every 1.5 seconds.'},
  immortal_resolve: {name:'Immortal Resolve',prefix:'Resolute',slot:'armor',mythic:true,desc:'When a hit would leave you below 25% health, reduce its damage by 65%. 45-second cooldown.'},
  phantom_veil: {name:'Phantom Veil',prefix:'Veiled',slot:'armor',mythic:true,desc:'A successful dodge grants 0.7 seconds of invulnerability. 8-second cooldown.'},
  astral_recovery: {name:'Astral Recovery',prefix:'Astral',slot:'armor',mythic:true,desc:'A successful dodge reduces equipped skill cooldowns by 20%. 6-second cooldown.'},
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
export const gemName = g => `${GEM_TIERS[g.tier]} ${GEMS[g.t].name} Marble${g.soul ? ' of ' + SOUL_FX[g.soul].of : ''}${guardianFromMarble(g.soul)?' · '+guardianBaseChance(g.procChance)+'%':''}`;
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
for(const [id,g] of Object.entries(GUARDIAN_SOULS))SOUL_FX[guardianMarbleId(id)]={of:g.name,col:g.col,desc:(p,base)=>`${guardianBaseChance(base)}% base chance on hit, 5-second cooldown: ${g.desc}`};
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
const W_BASE = { sword: { hit: 20, speed: 1.2, reach: 'Medium' }, scythe: { hit: 26, speed: .85, reach: 'Long' }, daggers: { hit: 9, speed: 1.65, reach: 'Short' },
  greatsword: { hit: 38, speed: .6, reach: 'Long — can\'t be interrupted mid-swing' }, spear: { hit: 15, speed: 1.1, reach: 'Very long — thrusts' },
  axe: { hit: 28, speed: .85, reach: 'Medium — ignores 25% armor' }, gauntlets: { hit: 15, speed: 2.5, reach: 'Close — 5-punch combo, uppercut' }, whip: { hit: 18, speed: .85, reach: 'Very long — stuns' },
  bow: { hit: 15, speed: 1.0, reach: 'Long — arrows, stronger from afar' }, crossbow: { hit: 30, speed: .55, reach: 'Long — bolts pierce 3 foes' },
  glock: { hit: 9, speed: 5.9, reach: 'Long — 12-round pistol' }, revolver: { hit: 26, speed: 2.3, reach: 'Long — 6 rounds, pierces, +20% crit' },
  machinegun: { hit: 5, speed: 10.5, reach: 'Long — hold to fire, 40 rounds' }, rifle: { hit: 9, speed: 7, reach: 'Long — 3-round bursts, 24 rounds' },
  bazooka: { hit: 60, speed: 1.5, reach: 'Long — rocket, big blast' },
  staff: { hit: 10, speed: .75, reach: 'Medium — orbs burst around the target' }, wand: { hit: 8, speed: 2.1, reach: 'Medium — sparks seek foes' } };
export function weaponBase(inst) {
  const b = baseItem('weapon', inst.base), wb = W_BASE[b.type] || W_BASE.sword, m = baseStats('weapon',b).dmgMult || 1;
  const as = sumStat(inst, 'as'), lvm = gearPower(inst);
  return { type: b.type, lo: Math.round(Math.round(wb.hit * m * lvm) * .85), hi: Math.round(Math.round(wb.hit * m * lvm) * 1.15), speed: Math.round(wb.speed * (1 + as / 100) * 100) / 100, reach: wb.reach };
}

// Luck is the existing loot multiplier: 1 at 5 LUK and 8.35 at 250 LUK.
// Give Mythic an extra, gradual chance; calibrate ordinary gear to exactly 5%
// at the allocation cap. Keep the relative distribution of non-Mythic tiers
// and honor minimum rarity floors (including guaranteed Mythic guardians).
const MAX_RARITY_LUCK=1+(250-5)*.03;
const baselineRarityPool=(floor,luck)=>RARITIES.slice(RARITY[floor].i).map(r=>({id:r.id,w:r.w*(RARITY[r.id].i>=2?luck:1)}));
export function rarityProbabilities({floor='common',luck=1}={}){
 const L=Math.min(MAX_RARITY_LUCK,Math.max(1,Number.isFinite(luck)?luck:1));
 const pool=baselineRarityPool(floor,L),sum=pool.reduce((n,r)=>n+r.w,0);
 const capPool=baselineRarityPool('common',MAX_RARITY_LUCK);
 const capBase=capPool.find(r=>r.id==='mythic').w/capPool.reduce((n,r)=>n+r.w,0);
 const bonus=Math.max(0,(.05-capBase)/(1-capBase))*(L-1)/(MAX_RARITY_LUCK-1);
 return Object.fromEntries(pool.map(r=>[r.id,r.w/sum*(1-bonus)+(r.id==='mythic'?bonus:0)]));
}
export function rollRarity(options={}){
 const entries=Object.entries(rarityProbabilities(options));
 let x=Math.random();
 for(const [id,p] of entries)if((x-=p)<=0)return id;
 return entries.at(-1)[0];
}

let uidSeq = Date.now() % 100000;
export function rollItem(slot, base, lv, { rarity, floor, luck, rollLuck=0, setId=null, guardian=null } = {}) {
  const named=uniqueGear(base);
  const rar = RARITY[named?.rarity || rarity || rollRarity({ floor, luck })];
  const inst = { uid: 'i' + (uidSeq++).toString(36) + Math.floor(Math.random() * 1e4).toString(36), slot, base, rarity: rar.id, lv: gearLevel(lv), balanceV:2, affixes: [], elem: null, special: null, sockets: [] };
  if(setId&&Object.hasOwn(SETS,setId)&&SETS[setId].pieces.includes(base)&&rar.i>=2&&inst.lv>=SETS[setId].min)inst.setId=setId;
  const isWeapon = slot === 'weapon';
  let n = ri(rar.affix[0], rar.affix[1]);
  if (isWeapon && n > 0 && (rar.id==='mythic'||Math.random() < (rar.id==='legendary'?.7:.45))) {                     // an element takes one bonus slot
    const keys = Object.keys(ELEMENTS); const t = keys[ri(0, keys.length - 1)];
    inst.elem = { t, v: ri(...elemRange(inst.lv,inst.rarity)) }; n--;
  }
  const pool = Object.keys(AFFIXES).filter(k => affixFits(k, slot, base));
  while (n-- > 0 && pool.length) { const k = pool.splice(ri(0, pool.length - 1), 1)[0]; inst.affixes.push({ k, v: rollAffix(k,inst.lv,inst.rarity,rollLuck) }); }
  const fits = s => s.slot === 'any' || (isWeapon ? s.slot === 'weapon' : s.slot === 'armor');
  let spec = null;
  if (rar.special === 'mythic') spec = Object.keys(SPECIALS).filter(k => SPECIALS[k].mythic && fits(SPECIALS[k]));
  else if (rar.special && Math.random() < rar.special) spec = Object.keys(SPECIALS).filter(k => !SPECIALS[k].mythic && fits(SPECIALS[k]));
  if (spec && spec.length) inst.special = spec[ri(0, spec.length - 1)];
  if (rar.special === 'mythic' && !inst.special) inst.special = 'devourers_hunger';
  inst.sockets = Array(ri(rar.sockets[0], rar.sockets[1])).fill(null);
  // Mythic weapons always have an element; some carry a native rank-one
  // weapon soul. Mythic armor includes an infused marble in an existing socket.
  if(rar.id==='mythic'){
   if(isWeapon&&Math.random()<.25){const ids=Object.keys(WSOUL_COL).filter(id=>['venom','thorn','gear','holy','void','bat','bone','ghost','blood','shadow','lightning','ice','skull','drain','fire'].includes(id));inst.soul=ids[ri(0,ids.length-1)];}
   if(!isWeapon){const keys=Object.keys(GEMS),souls=Object.keys(SOUL_FX).filter(id=>['bat','bone','ghost','blood','shadow','lightning','ice','skull','drain','fire','venom','thorn','gear','holy','void'].includes(id));inst.sockets[0]={t:keys[ri(0,keys.length-1)],tier:1,soul:souls[ri(0,souls.length-1)]};}
  }
  if(named){
   inst.special=named.special;
   if(named.element){if(!inst.elem)inst.affixes.pop();inst.elem={t:named.element,v:ri(...elemRange(inst.lv,inst.rarity))};}
   guardian=named.guardian;
  }
  const g=rar.id==='mythic'?guardianSoul(guardian):null;
  if(g){
   inst.guardian=guardian;
   if(isWeapon)inst.soul=g.base;
   if(!isWeapon||named)inst.sockets[0]={t:'sapphire',tier:2,soul:guardianMarbleId(guardian),procChance:guardianRollChance()};
  }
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
  const out = { attr: { str: 0, dex: 0, int: 0, luk: 0, vit: 0 }, crit: 0, ls: 0, as: 0, hp: 0, def: 0, mp: 0, spell: 0, gold: 0, ms: 0, dmgPct: 0, elem: {}, specials: [], soulFx: {}, guardianRates:{}, critDmg: 0, ec: 0, stagger: 0, apen: 0, mpen: 0, reload: 0, mag: 0, pierce: 0, radius: 0, manaCost: 0, castSpeed: 0, weaponMult: 0, skillPct: 0 };
  for (const a of inst.affixes) { if (a.k in out.attr) out.attr[a.k] += a.v; else out[a.k] += a.v; }
  for (const g of inst.sockets) if (g) { out[GEMS[g.t].stat] += GEMS[g.t].vals[g.tier]; if (g.soul) out.soulFx[g.soul] = (out.soulFx[g.soul] || 0) + g.tier + 1; if(guardianFromMarble(g.soul))out.guardianRates[g.soul]=Math.max(out.guardianRates[g.soul]||0,guardianBaseChance(g.procChance)); }
  const lb = levelBonus(inst); for (const k in lb) out[k] += lb[k];               // the item's own level
  if (inst.elem) out.elem[inst.elem.t] = (out.elem[inst.elem.t] || 0) + inst.elem.v;
  if (inst.special) out.specials.push(inst.special);
  return out;
}

// Shared totals for both cards and comparisons. Exactly one line per stat.
const STAT_LABEL={hp:'Max HP',mp:'Max mana',def:'DEF',spell:'Soul power',ms:'Move speed %',dmgPct:'Damage %',gold:'Gold find %',as:'Attack speed %',skillPct:'Skill power %',crit:'Critical chance %',ls:'Life steal %',critDmg:'Critical damage %',ec:'Element chance %',stagger:'Stagger %',apen:'Armor penetration %',mpen:'Magic penetration %',reload:'Reload speed %',mag:'Magazine capacity %',pierce:'Projectile pierce',radius:'Blast radius %',manaCost:'Mana cost reduction %',castSpeed:'Cast speed %'};
export function itemStats(inst){
  const b=baseItem(inst.slot,inst.base),bs=baseStats(inst.slot,b),bonus=itemBonus(inst),out={};
  const add=(name,v)=>{if(Number.isFinite(v)&&v)out[name]=Math.round(((out[name]||0)+v)*100)/100;};
  if(inst.slot==='weapon'){const w=weaponBase(inst);add('Base hit damage',Math.round((w.lo+w.hi)/2));}
  else add('DEF',itemDef(inst.slot,b)+bonus.def);
  add('Max HP',(bs.hp||0)+bonus.hp);add('Soul power',(bs.spell||0)+bonus.spell);
  add('Move speed %',Math.round((bs.speed||0)*100)+bonus.ms);add('Faster dash (ms)',-(bs.dashCD||0));
  for(const [k,v] of Object.entries(bonus.attr))add(k.toUpperCase(),v);
  for(const [k,v] of Object.entries(bonus))if(STAT_LABEL[k]&&!['hp','def','spell','ms'].includes(k))add(STAT_LABEL[k],v);
  if(inst.slot==='weapon'&&bonus.def)add('DEF',bonus.def);
  if(inst.elem)add(ELEMENTS[inst.elem.t].name+' damage',inst.elem.v);
  return out;
}
export function itemName(inst) {
  const b = baseItem(inst.slot, inst.base); if (!b) return inst.base;
  if(uniqueGear(inst.base))return b.name;
  const set=setFor(inst); if(set)return SETS[set].weapon?`${SETS[set].name} · ${b.name}`:b.name;
  if (inst.special) return `${SPECIALS[inst.special].prefix} ${b.name}`;
  if (inst.elem) return `${ELEMENTS[inst.elem.t].prefix} ${b.name}`;
  if (inst.affixes.length) { const top = inst.affixes.reduce((a, c) => (c.v > a.v ? c : a)); return `${AFFIXES[top.k].prefix} ${b.name}`; }
  return b.name;
}
// the item card, Diablo style
export function itemCard(inst) {
  const r = RARITY[inst.rarity], b = baseItem(inst.slot, inst.base), lines = [];
  const stats=itemStats(inst),set=setFor(inst);
  if(inst.slot==='weapon'){
    const w=weaponBase(inst);lines.push({t:`${w.lo}–${w.hi} base hit damage`,c:'#f0e0c0'},{t:`Reach: ${w.reach}`,c:'#c8b8d8'});
  }else if(stats.DEF)lines.push({t:`${stats.DEF} DEF`,c:'#f0e0c0'});
  for(const [label,v] of Object.entries(stats)){
    if(label==='Base hit damage'||(label==='DEF'&&inst.slot!=='weapon')||(inst.elem&&label===ELEMENTS[inst.elem.t].name+' damage'))continue;
    const pct=label.endsWith(' %'),name=pct?label.slice(0,-2):label;
    lines.push({t:`+${v}${pct?'%':''} ${name}`,c:'#c8b8d8'});
  }
  if(set){const def=SETS[set];lines.push({t:`${def.name} · ${def.pieces.length}-piece set`,c:SET_COLOR});if(def.weapon)lines.push({t:`Set bonuses require ${baseItem('weapon',def.weapon)?.name||def.weapon} from this set`,c:SET_COLOR});for(const b of def.bonuses)lines.push({t:`${b.n} pieces: ${b.text}`,c:SET_COLOR});}
  if (inst.elem) lines.push({ t: `+${inst.elem.v} ${ELEMENTS[inst.elem.t].name} damage — ${ELEMENTS[inst.elem.t].what}`, c: ELEMENTS[inst.elem.t].col });
  if(uniqueGear(inst.base))lines.push({t:'Unique · Tower of Ascension guardian exclusive',c:r.col});
  if (inst.special) lines.push({ t: `${SPECIALS[inst.special].name}: ${SPECIALS[inst.special].desc}`, c: r.col });
  if (inst.slot === 'weapon' && (baseItem('weapon', inst.base) || {}).blood) lines.push({ t: 'Blood-forged: +0.6% damage per VIT point', c: '#ff4a5a' });
  if (inst.ammo && AMMO[inst.ammo]) lines.push({ t: `Loaded: ${AMMO[inst.ammo].name} rounds — ${AMMO[inst.ammo].desc}`, c: AMMO[inst.ammo].col });
  if(inst.guardian&&guardianSoul(inst.guardian)){const g=guardianSoul(inst.guardian);lines.push({t:g.name+': '+g.desc,c:g.col});}
  if (inst.soul && inst.slot === 'weapon' && !inst.guardian) { const b = baseItem('weapon', inst.base); lines.push({ t: wsoulDesc(b.type, inst.soul), c: WSOUL_COL[inst.soul] }); }
  for (const g of inst.sockets) lines.push(g ? { t: `Socket: ${gemName(g)}${g.soul ? ' · ' + SOUL_FX[g.soul].desc(g.tier + 1,g.procChance) : ''}`, c: GEMS[g.t].col, marble: { ...g, scol: g.soul ? SOUL_FX[g.soul].col : null } } : { t: 'Empty marble socket', c: '#7a6a8a', marble: 'empty' });
  return { name: itemName(inst), rarity: r.name, col: itemColor(inst), sub: `${set?'Set ('+r.name+')':r.name}${inst.slot === 'weapon' ? ' ' + FAMILY_NAME[FAMILY[(baseItem('weapon', inst.base) || {}).type]] : ''} · Requires level ${inst.lv}`, lines };
}
export const salvageValue = inst => ({ dust: RARITY[inst.rarity].dust, gold: Math.round((4 + inst.lv * 2) * (1 + RARITY[inst.rarity].i)) });
export const SLOT_ICON = { weapon: '🗡️', head: '⛑️', chest: '🛡️', hands: '🧤', feet: '👢', cloak: '🧣' };

// ── crafting (soul dust from salvage + gold) ──────
// Reforge: reroll every bonus attribute (and the element) — rarity, level, special and sockets stay.
// Enchant: reroll one bonus line into a different one. Upgrade: raise rarity one step (up to Legendary; Mythic
// only drops) — it gains bonus lines, sockets and a special to match. Add socket: up to 3. Fuse: 3 plain marbles of
// one kind and grade → 1 of the next grade. Forge: make a new piece of any base you have found, at your level.
export function endgamePlan(inst,op,line,level){
 if(!inst||RARITY[inst.rarity].i<4||level<20)return null;
 const cost={dust:35,gold:500,essence:1};
 if(op==='perfect'){
   const a=inst.affixes[line];if(!a)return null;
   const hi=(affixRange(a.k,inst.lv,inst.rarity)||({ls:[1,3.5],ms:[2,4],pierce:[1,2]}[a.k]))?.[1];
   if(!Number.isFinite(hi)||a.v>=hi)return null;
   return {cost,patch:{affixes:inst.affixes.map((x,i)=>i===Number(line)?{...x,v:hi}:x)}};
 }
 if(op==='refine'){
   if(!inst.elem)return null;const hi=elemRange(inst.lv,inst.rarity)[1];
   if(inst.elem.v>=hi)return null;
   return {cost,patch:{elem:{...inst.elem,v:hi}}};
 }
 if(op==='ascend'){
   const lv=inst.lv<5?5:inst.lv+5;if(lv>gearLevel(level)||lv>50)return null;
   return {cost:{dust:70,gold:1200,essence:2},patch:{lv}};
 }
 if(op==='mythicReforge'){
   const s=SPECIALS[line];if(uniqueGear(inst.base)||inst.rarity!=='mythic'||!s?.mythic||inst.special===line||!(s.slot==='any'||s.slot===(inst.slot==='weapon'?'weapon':'armor')))return null;
   return {cost:{dust:100,gold:1500,essence:3},patch:{special:line}};
 }
 return null;
}
export function endgameOptions(inst,level){
 const out=[];
 const add=(op,line,label)=>{const p=endgamePlan(inst,op,line,level);if(p)out.push({op,line,label,cost:p.cost});};
 inst.affixes.forEach((a,i)=>add('perfect',i,'Perfect '+AFFIXES[a.k].fmt(a.v)));
 add('refine',null,'Refine existing element');add('ascend',null,'Ascend equipment level');
 for(const [id,s] of Object.entries(SPECIALS))if(s.mythic)add('mythicReforge',id,'Change special: '+s.name);
 return out;
}
const DUST_T = [2, 3, 5, 8, 12, 18];
export const craftCost = {
  reforge: inst => ({ dust: DUST_T[RARITY[inst.rarity].i], gold: 0 }),
  enchant: inst => ({ dust: Math.ceil(DUST_T[RARITY[inst.rarity].i] / 2), gold: 0 }),
  upgrade: inst => { const i = RARITY[inst.rarity].i; return i >= 4 || (i===3&&setFor(inst)) ? null : { dust: 4 * DUST_T[i + 1], gold: 60 * (i + 1) }; },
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
  if (line === 'elem') { if (!inst.elem) return false; const keys = Object.keys(ELEMENTS).filter(k => k !== inst.elem.t); inst.elem = { t: uniqueGear(inst.base)?.element||keys[ri(0, keys.length - 1)], v: ri(...elemRange(inst.lv,inst.rarity)) }; return true; }
  const a = inst.affixes[line]; if (!a) return false;
  const pool = affixPool(inst).filter(k => !inst.affixes.some(x => x.k === k));
  const k = pool.length ? pool[ri(0, pool.length - 1)] : a.k;
  inst.affixes[line] = { k, v: rollAffix(k,inst.lv,inst.rarity) }; return true;
}
export function upgradeItem(inst) {
  const i = RARITY[inst.rarity].i; if (i >= 4 || (i===3&&setFor(inst))) return false;
  const r = RARITIES[i + 1]; inst.rarity = r.id; normalizeItem(inst);
  const pool = affixPool(inst).filter(k => !inst.affixes.some(x => x.k === k));
  while (inst.affixes.length + (inst.elem ? 1 : 0) < r.affix[0] && pool.length) { const k = pool.splice(ri(0, pool.length - 1), 1)[0]; inst.affixes.push({ k, v: rollAffix(k,inst.lv,inst.rarity) }); }
  while (inst.sockets.length < r.sockets[0]) inst.sockets.push(null);
  if (!inst.special && r.special && (r.special === 1 || Math.random() < r.special)) {
    const fits = sp => sp.slot === 'any' || (inst.slot === 'weapon' ? sp.slot === 'weapon' : sp.slot === 'armor');
    const opts = Object.keys(SPECIALS).filter(k => !SPECIALS[k].mythic && fits(SPECIALS[k])); if (opts.length) inst.special = opts[ri(0, opts.length - 1)];
  }
  return true;
}

// Strict validation for newly approved server records, not legacy save migration.
export function validApprovedItem(i){
 const own=(o,k)=>typeof k==='string'&&Object.hasOwn(o,k);
 if(!i||typeof i.uid!=='string'||!i.uid||i.uid.length>160||!own(ITEMS,i.slot)||!baseItem(i.slot,i.base)||!own(RARITY,i.rarity)||!Number.isSafeInteger(i.lv)||i.lv<1||i.lv>10000||!Array.isArray(i.affixes)||!Array.isArray(i.sockets)||i.sockets.length>3)return false;
 const named=uniqueGear(i.base);
 if(named&&(i.slot!==named.slot||i.rarity!==named.rarity||i.special!==named.special||named.element&&i.elem?.t!==named.element||named.rarity==='mythic'&&i.guardian!==named.guardian))return false;
 const rar=RARITY[i.rarity],seen=new Set();
 if(i.affixes.length+Number(!!i.elem)>rar.affix[1])return false;
 for(const a of i.affixes){
  if(!a||!own(AFFIXES,a.k)||seen.has(a.k)||!affixFits(a.k,i.slot,i.base)||!Number.isFinite(a.v))return false;
  const range=affixRange(a.k,i.lv,i.rarity)||({ls:[1,3.5],ms:[2,4],pierce:[1,2]})[a.k];
  if(!range||a.v<range[0]||a.v>range[1])return false;
  seen.add(a.k);
 }
 if(i.elem){const range=elemRange(i.lv,i.rarity);if(i.slot!=='weapon'||!own(ELEMENTS,i.elem.t)||!Number.isFinite(i.elem.v)||i.elem.v<range[0]||i.elem.v>range[1])return false;}
 if(i.special){if(!own(SPECIALS,i.special))return false;const spec=SPECIALS[i.special];if(rar.i<3||spec.mythic&&i.rarity!=='mythic'||!(spec.slot==='any'||spec.slot===(i.slot==='weapon'?'weapon':'armor')))return false;}
 for(const g of i.sockets)if(g!==null&&(!g||!own(GEMS,g.t)||!Number.isInteger(g.tier)||g.tier<0||g.tier>2||g.soul&&!own(SOUL_FX,g.soul)||g.procChance!==undefined&&(!guardianFromMarble(g.soul)||g.procChance!==guardianBaseChance(g.procChance))))return false;
 if(i.guardian&&(!guardianSoul(i.guardian)||i.rarity!=='mythic'||i.slot==='weapon'&&i.soul!==guardianSoul(i.guardian).base))return false;
 if(i.setId&&(!own(SETS,i.setId)||setFor(i)!==i.setId))return false;
 if(i.ammo&&(i.slot!=='weapon'||!own(AMMO,i.ammo)||!GUN_TYPES.has(baseItem(i.slot,i.base).type)))return false;
 return true;
}
