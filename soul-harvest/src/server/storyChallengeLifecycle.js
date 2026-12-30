// Server-owned wave progression. No client-supplied stage or defeat counter.
import {MAPS} from '../game/world/maps.js';
import {specialPlan,specialLast} from '../game/combat/sharedSpecialRules.js';
import {trialPlan} from '../game/combat/sharedTrialRules.js';
import {towerPlan} from '../game/combat/sharedTowerRules.js';
import {lairDay,lairBossIndex} from '../game/combat/lairCalendar.js';
const LAIR_IDS=['morph','beast','speed','summon','magic','ranged','physical'];
export function createChallengeLifecycle(map,{now,runId,anchor,checkpoint=null}={}){
 const m=Object.hasOwn(MAPS,map)?MAPS[map]:null;
 if(!m||!['lair','curse','survival','tower'].includes(m.mode)||!Number.isFinite(now)||typeof runId!=='string'||!runId||!Number.isFinite(anchor))throw Error('trusted challenge context required');
 const mode=m.mode,day=Math.floor(now/86400000),period=mode==='lair'?lairDay(now):mode==='curse'?Math.floor((now+3*86400000)/604800000):0;
 if(mode==='lair'&&m.dailyBoss!==LAIR_IDS[lairBossIndex(period)])throw Error('daily chamber closed');
 const limit=mode==='lair'||mode==='curse'?specialLast(map):mode==='survival'?512:999999;
 const curses=mode==='curse'?[...new Set([...m.curse.curses,['heal','mana','elite','damage'][day%4]])]:[];
 let stage=0,wait=mode==='lair'?1600:1800,done=false,roster=[],defeated=new Set();
 const plan=n=>mode==='tower'?towerPlan(n,{x:anchor,width:m.w,ground:m.floor}):mode==='survival'?trialPlan(runId,n,{x:anchor,width:m.w,floor:m.floor}):specialPlan(map,period,n,{x:anchor,width:m.w,ground:m.floor,boss:m.curse?.boss,level:m.lvl});
 if(checkpoint){
  if(checkpoint.map!==map||checkpoint.runId!==runId||checkpoint.period!==period||checkpoint.anchor!==anchor||!Number.isInteger(checkpoint.stage)||checkpoint.stage<0||checkpoint.stage>limit||!Number.isFinite(checkpoint.wait)||checkpoint.wait<0||typeof checkpoint.done!=='boolean'||!Array.isArray(checkpoint.defeated))throw Error('invalid challenge checkpoint');
  stage=checkpoint.stage;wait=checkpoint.wait;done=checkpoint.done;roster=stage?plan(stage):[];defeated=new Set(checkpoint.defeated);
  if(defeated.size!==checkpoint.defeated.length||[...defeated].some(key=>!roster.some(d=>d.key===key)))throw Error('invalid challenge defeat checkpoint');
 }
 function tick(dt){
  if(!Number.isFinite(dt)||dt<=0||dt>50)throw Error('invalid challenge step');
  if(done||roster.length&&defeated.size<roster.length)return [];
  wait=Math.max(0,wait-dt);if(wait>0)return [];
  if(stage>=limit){done=true;return [];}
  roster=plan(++stage);if(!roster.length)throw Error('empty trusted challenge roster');defeated=new Set();return roster.map(d=>({...d}));
 }
 function defeat(key,{hp,fell=false}={}){
  if(done||hp!==0||fell||!roster.some(d=>d.key===key)||defeated.has(key))return null;
  defeated.add(key);if(defeated.size!==roster.length)return null;
  if(stage===limit)done=true;else wait=mode==='tower'?2600:1800;
  return {mode,period,stage,completed:done};
 }
 return {tick,defeat,curses:Object.freeze(curses),snapshot:()=>({map,runId,period,anchor,stage,wait,done,defeated:[...defeated]}),roster:()=>roster.map(d=>({...d}))};
}
