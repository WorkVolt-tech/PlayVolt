// The individual look of an item, worked out once from the item itself and its unique id, so the portrait
import { RARITY, itemColor, weaponBase } from './items.js';
import { WSOUL_COL } from './soulweapon.js';
export { elementBlade } from './elementBlade.js';
import { visualMix } from './dualWeaponVisuals.js';

// (ui/itemArt.js) and the weapon in your hand (hero.js weaponExtras) show the same piece: crossguard style,
// pommel gem, glowing runes, element (flames, frost, arcs, drips, light, smoke, blood), rarity aura, infused soul.


export const EL_COL = { fire: ['#ff7a2a', '#ffd08a'], ice: ['#7fd4ff', '#e8f8ff'], lightning: ['#ffe04a', '#fffbd0'], poison: ['#7acc2a', '#d8ff9a'], holy: ['#ffe08a', '#fff8e0'], dark: ['#9a4aff', '#e0c0ff'], blood: ['#ff2a3a', '#ffb0b8'] };
export const SPECIAL_EL = { blood_harvest: 'blood', soul_feast: 'blood', thunderstrike: 'lightning', frost_step: 'ice', shadow_strike: 'dark' };
const GEM_COLS = ['#ff3a5a', '#4a9aff', '#5ad85a', '#ffcc33', '#b05aff', '#e8f4ff'];

export function seeded(seed) { let h = 2166136261; for (const ch of String(seed)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); return () => { h += 0x6D2B79F5; let t = h; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

export function itemLook(inst,rank=1) {
  const R = seeded((inst.uid || inst.base) + ':look'), r = RARITY[inst.rarity] || RARITY.common;
  const el = (inst.elem && inst.elem.t) || SPECIAL_EL[inst.special] || null;
  const style = Math.floor(R() * 3), gemPick = GEM_COLS[Math.floor(R() * GEM_COLS.length)];
  return {
    style,                                                   // crossguard: 0 straight · 1 swept · 2 winged
    gem: el ? EL_COL[el][0] : gemPick,                       // pommel gem
    socketGem: el ? EL_COL[el][0] : itemColor(inst),                   // gem set in the guard (rare and up)
    runes: r.i >= 2 ? 2 + r.i : 0,                           // glowing runes along the blade (rare and up)
    runeCol: el ? EL_COL[el][1] : itemColor(inst),
    el, elCol: el ? EL_COL[el] : null,
    tier: r.i, rarCol: itemColor(inst),
    soul: inst.soul ? WSOUL_COL[inst.soul] : null,
    soulId:inst.soul||null, elemPower:Math.max(0,Number(inst.elem?.v)||0),
    mix:inst.soul&&el&&inst.slot==='weapon'?(()=>{const b=weaponBase(inst);return visualMix({el,elCol:EL_COL[el],elemPower:inst.elem?.v},b.type,(b.lo+b.hi)/2,rank);})():null,
  };
}
