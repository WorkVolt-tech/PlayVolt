// Source map catalogue, shared by the existing story and future authoritative co-op.
import {MAPS,QUESTS} from './maps.js';
import {questCageDefinitions} from './barrierRules.js';
export const REGION_FOES = {
  wood: { skeleton: 'bramble_husk', ghost: 'forest_wisp', bat: 'briar_bat' },
  crypt: { skeleton: 'crypt_ghoul' },
  swamp: { skeleton: 'rot_walker', bat: 'plague_bat', necromancer: 'bog_witch', ghost: 'bog_wisp' },
  clock: { blood_knight: 'brass_sentinel', gargoyle: 'tesla_drone', ghost: 'spark_wisp', skeleton: 'tinker_bones', bat: 'brass_bat' },
  frost: { skeleton: 'frost_skeleton', bat: 'frost_bat', ghost: 'rime_wraith', blood_knight: 'frostbound_knight', gargoyle: 'frost_gargoyle' },
  sanctuary: { blood_knight: 'radiant_sentinel', ghost: 'seraph_wisp', gargoyle: 'marble_gargoyle' },
  abyss: { ghost: 'void_wraith', blood_knight: 'abyssal_knight', bat: 'void_bat', necromancer: 'abyss_caller', skeleton: 'void_husk' },
};

export function regionalEnemy(region,type,index){
 const variants=REGION_FOES[region];
 return variants?.[type]&&index%3!==2?variants[type]:type;
}
export function storySpawnDescriptor(mapId,index){
 const map=Object.hasOwn(MAPS,mapId)?MAPS[mapId]:null,spawn=map?.spawns?.[index];
 if(!spawn||!Number.isInteger(index)||index<0)return null;
 return {key:'s'+index,map:mapId,type:regionalEnemy(map.region,spawn.t,index),x:spawn.x,surfaceY:spawn.y,level:map.lvl,elite:!!spawn.elite,respawnMs:spawn.respawn||14000};
}
export function storySpawnPosition(descriptor,type){
 const height=(type.h||36)*(descriptor.elite?1.2:1);
 return {x:descriptor.x,y:type.flying?descriptor.surfaceY:descriptor.surfaceY-height/2-2};
}
export function storyEncounterCatalogue(mapId){
 if(!Object.hasOwn(MAPS,mapId))return null;
 const m=MAPS[mapId],enemies=(m.spawns||[]).map((_,i)=>storySpawnDescriptor(mapId,i));
 const boss=m.boss?{key:'boss_'+m.boss.flag,map:mapId,type:m.boss.t,x:m.boss.x,surfaceY:m.boss.y,level:m.lvl,boss:{...m.boss},respawnMs:null}:null;
 // Special encounters have separate lifecycle and reward gates, not ordinary spawns.
 return {map:mapId,level:m.lvl,region:m.region,width:m.w,height:m.h,floor:m.floor,terrain:[...(m.ground||[]).map(([wx,y,w,h])=>({kind:'solid',wx,y,w,h})),...(m.plats||[]).map(([wx,y,w])=>({kind:'plat',wx,y,w,h:14}))],movers:(m.movers||[]).map(row=>[...row]),phases:(m.phase||[]).map(row=>[...row]),sinkers:(m.sinkers||[]).map(row=>[...row]),winds:(m.winds||[]).map(row=>[...row]),updrafts:(m.updrafts||[]).map(row=>[...row]),pendulums:(m.pendulums||[]).map(row=>[...row]),bogs:(m.bogs||[]).map(row=>[...row]),ice:(m.ice||[]).map(row=>[...row]),icicles:(m.icicles||[]).map(row=>[...row]),breakables:(m.breakables||[]).map(b=>({...b})),seals:(m.seals||[]).map(row=>[...row]),spirit:(m.spirit||[]).map(b=>({...b})),questCages:questCageDefinitions(m.npcs,QUESTS),unsupportedDynamic:!!(m.breakables?.length||m.seals?.length||m.spirit?.length),enemies,boss,legendary:m.legendary?JSON.parse(JSON.stringify(m.legendary)):null,dynamic:!!(m.bogs?.length||m.ice?.length||m.icicles?.length||m.winds?.length||m.updrafts?.length||m.pendulums?.length||m.movers?.length||m.sinkers?.length||m.phase?.length||m.breakables?.length||m.seals?.length||m.spirit?.length),special:/^(curse_|lair_|ascension_tower)/.test(mapId)};
}
