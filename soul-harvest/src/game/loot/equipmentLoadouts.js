import {BACKPACK_CAP,backpackCount} from './rewardInbox.js';
export const LOADOUT_LEVEL=50;
const SLOTS=['weapon','head','chest','hands','feet','cloak'];
const optional=new Set(['head','cloak']);
export function readEquipmentLoadouts(p,level){
 const raw=p.equipmentLoadouts;
 const active=level>=LOADOUT_LEVEL&&raw?.active===1?1:0;
 const alternate=raw?.alternate&&typeof raw.alternate==='object'&&!Array.isArray(raw.alternate)?Object.fromEntries(SLOTS.filter(s=>typeof raw.alternate[s]==='string'||(optional.has(s)&&raw.alternate[s]===null)).map(s=>[s,raw.alternate[s]])):null;
 return {active,alternate};
}
export function planEquipmentSwitch(p,level,target,canEquip){
 if(level<LOADOUT_LEVEL)return {error:'Unlocks at level 50.'};
 if(target!==0&&target!==1)return {error:'Unknown equipment set.'};
 const state=readEquipmentLoadouts(p,level);
 if(target===state.active)return {unchanged:true};
 const current=Object.fromEntries(SLOTS.map(s=>[s,p.eq[s]||null]));
 // First activation copies the current outfit. Subsequent edits affect only the active set.
 const next={},missing=[];
 for(const s of SLOTS){
  const uid=state.alternate?state.alternate[s]:current[s];
  const item=p.inv.find(i=>i.uid===uid&&i.slot===s);
  if(item&&canEquip(item,level)){next[s]=uid;continue;}
  if(uid===null&&optional.has(s))continue;
  if(uid)missing.push(s);
  const fallback=p.inv.find(i=>i.uid===current[s]&&i.slot===s);
  if(fallback&&canEquip(fallback,level))next[s]=fallback.uid;
  else if(!optional.has(s))return {error:'Missing usable '+s+' in this set.'};
 }
 if(backpackCount(p.inv,next)>BACKPACK_CAP)return {error:'Free a backpack slot before switching equipment sets.'};
 return {eq:next,equipmentLoadouts:{active:target,alternate:current},missing};
}
