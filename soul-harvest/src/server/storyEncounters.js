import {STORY_ENEMY_STATS} from '../game/combat/enemyCatalogue.js';
// Server-side campaign encounter provisioning. No client seeds, HP, damage,
// XP or enemy coordinates are accepted. The trusted registry must provide
// the actual original enemy definitions; fail closed when a type is missing.
// Special encounters and dynamic map simulation are separate release gates.
import {storyEncounterCatalogue,storySpawnPosition} from '../game/world/encounterCatalogue.js';
import {enemyStats,scalePartyEncounter,enemyTarget} from '../game/combat/enemyRules.js';
export function createStoryEncounters(mapId,{types=STORY_ENEMY_STATS,party,journey=0}){
 const catalogue=storyEncounterCatalogue(mapId);
 if(!catalogue||catalogue.special)throw Error('unsupported story map');
 if(!Array.isArray(party)||party.length<1||party.length>4||new Set(party.map(p=>p.id)).size!==party.length)throw Error('invalid trusted party');
 const present=party.filter(p=>p.map===mapId&&p.connected!==false&&!p.dead&&p.hp>0&&Number.isFinite(p.level)&&p.level>=1);
 if(!present.length)throw Error('no active party members');
 // Use the highest present story level for existing difficulty pressure;
 // individual player builds and progression are not normalized like PvP.
 const playerLevel=Math.max(...present.map(p=>p.level));
 const make=(descriptor)=>{
  const type=Object.hasOwn(types,descriptor.type)?types[descriptor.type]:null;if(!type||!Number.isFinite(type.hp)||type.hp<=0)throw Error('missing trusted enemy type '+descriptor.type);
  const boss=descriptor.boss;
  const stats=scalePartyEncounter(enemyStats(type,{level:descriptor.level,playerLevel,journey,elite:descriptor.elite,boss:!!boss,hp:boss?.hp,size:boss?.size}),present.length);
  const pos=boss?{x:descriptor.x,y:descriptor.surfaceY-(type.h||40)*(boss.size||1)/2-2}:storySpawnPosition(descriptor,type);
  return {...descriptor,...stats,wx:pos.x,y:pos.y,homeX:pos.x,homeY:pos.y,generation:0,dead:false,state:'chase',isBoss:!!boss};
 };
 const h=catalogue.legendary;
 const patterns={ash:'fire',blood:'fire',thorn:'roots',grave:'bones',rot:'poison',storm:'steam',rime:'nova',sun:'pillar',void:'tentacle'};
 const hunt=h?make({key:'boss_'+h.flag,map:mapId,type:h.t,x:h.x,surfaceY:h.y,level:catalogue.level+2,boss:{...h,legendary:true,pattern:patterns[h.id]},respawnMs:null}):null;
 return {hunt,map:mapId,partySize:present.length,playerLevel,journey,terrain:catalogue.terrain,enemies:catalogue.enemies.map(make),boss:catalogue.boss?make(catalogue.boss):null,requiresDynamicTerrain:catalogue.dynamic,requiresLegendaryEncounter:!!catalogue.legendary};
}
export function selectStoryEnemyTarget(enemy,party){return enemyTarget(enemy,party);}
