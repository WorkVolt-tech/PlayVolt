// Original story character aggregation, independent of browser state.
import {itemBonus,canEquipItem,equippedSets} from '../loot/items.js';
import {SOUL,PASSIVE,PASSIVE_SLOTS_AT} from './souls.js';
import {soulPassivePower} from './soulRankRules.js';
const WEAPON_KEYS = ['crit', 'ls', 'as', 'dmgPct', 'gold', 'mp', 'critDmg', 'ec', 'stagger', 'apen', 'mpen', 'reload', 'mag', 'pierce', 'radius', 'manaCost', 'castSpeed', 'skillPct'];
export const EVOLUTIONS={light:{name:'Lightbound',col:'#ffe6a0',desc:'+30 max HP, +12 soul power, +6 DEF',stats:{hp:30,spell:12,def:6}},dark:{name:'Darkbound',col:'#ce8cff',desc:'+12% damage, +4% life steal',stats:{dmgPct:12,ls:4}},neutral:{name:'Equilibrium',col:'#9ae6dd',desc:'+8% attack speed, +12% movement speed, +20 max mana',stats:{as:8,speed:.12,mp:20}}};
export const PLAYER_BASE_HP = 120;
export {xpFor,MAX_PLAYER_LEVEL} from './playerLevelRules.js';
export const storyMaxHp=(level,kit,bonusHp,hpBonus)=>PLAYER_BASE_HP+kit.stats.hp+(level-1)*15+(bonusHp||0)+hpBonus;
export const storyMaxMp=(level,kit,bonusMp,mpBonus)=>60+(level-1)*6+(bonusMp||0)+mpBonus+(kit?.stats.mp||0);
export function applyEquippedInstances(kit,progress,level,rankOf,onWeaponLook=()=>{}) {
  const st = kit.stats;
  Object.assign(st, { attr: { str: 0, dex: 0, int: 0, luk: 0, vit: 0 }, elem: {}, specials: [], soulFx: {}, guardianRates:{}, wsoul: null, ammo: null }); for (const k of WEAPON_KEYS) st[k] = 0;
  if (!progress || !progress.eq) return kit;
  const worn=[];
  for (const [slot, uid] of Object.entries(progress.eq)) {
    const inst = progress.inv.find(i=>i.uid===uid); if (!canEquipItem(inst,level) || kit.ids[slot] !== inst.base) continue;              // the look and the item must agree
    worn.push(inst);
    const b = itemBonus(inst); if(slot==='weapon')st.dmgMult*=b.weaponMult||1;
    for (const k in b.attr) st.attr[k] += b.attr[k];
    for (const k of WEAPON_KEYS) st[k] = (st[k] || 0) + b[k];
    st.hp += b.hp; st.def += b.def; st.spell += b.spell; st.speed += b.ms / 100;
    for (const [t, v] of Object.entries(b.elem)) st.elem[t] = (st.elem[t] || 0) + v;
    st.specials.push(...b.specials);
    for (const [k, v] of Object.entries(b.soulFx)) st.soulFx[k] = (st.soulFx[k] || 0) + v;
    for(const [k,v] of Object.entries(b.guardianRates||{}))st.guardianRates[k]=Math.max(st.guardianRates[k]||0,v);
    if (slot === 'weapon' && inst.ammo) st.ammo = inst.ammo;
    if(slot==='weapon')onWeaponLook(kit,inst,false);
    if (slot === 'weapon' && inst.soul && SOUL[inst.soul]) {
      st.wsoul={id:inst.soul,rank:Math.max(1,rankOf(inst.soul)),...(inst.guardian?{guardian:inst.guardian}:{})};
      onWeaponLook(kit,inst,true);
    }
  }
  for(const s of equippedSets(worn))for(const b of s.bonuses)if(b.active)for(const [key,value] of Object.entries(b.stats))st[key]=(st[key]||0)+value;
  return kit;
}

export function applyPassiveSouls(kit,p,level,rankOf) {
  const st = kit.stats; if (!p || !p.psouls) return kit;
  const seen=new Set();
  p.psouls.slice(0,PASSIVE_SLOTS_AT.length).forEach((id, i) => {
    if(!id||!Object.hasOwn(PASSIVE,id)||seen.has(id)||level<PASSIVE_SLOTS_AT[i])return;
    const r=rankOf(id);if(!Number.isFinite(r)||r<=0)return;
    seen.add(id);
    for (const [k, v] of Object.entries(PASSIVE[id].stats(soulPassivePower(r)))) {
      if (k === 'attr') for (const a in v) st.attr[a] = (st.attr[a] || 0) + v[a];
      else if (k === 'elem') for (const t in v) st.elem[t] = (st.elem[t] || 0) + v[t];
      else st[k] = (st[k] || 0) + v;
    }
  });
  return kit;
}

export function applyEvolution(kit,id){
 const e=EVOLUTIONS[id];if(e){for(const [key,v] of Object.entries(e.stats))kit.stats[key]=(kit.stats[key]||0)+v;kit.evolution={id,col:e.col};}return kit;
}
