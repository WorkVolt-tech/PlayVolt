import {bossSnapshot,attackAge,hazardPlayback,projectilePlayback} from './combat/sharedBossRules.js';
import {notif} from './core/util.js';
import {createDamageOutbox,makeDamageHit} from './combat/damageOutbox.js';
import {nextEnemyPose,sampleEnemyPose} from './combat/enemyReplicaRules.js';
import {partyEncounterBalance} from './combat/enemyRules.js';
// Room-scoped shared combat. XP claims are separate from boss progression and loot.
import {S,enemyShots,VW,WORLD_W,GROUND} from './core/state.js';
import {hazards,bossShotRenderer} from './entities/bosses.js';
import {game} from './game.js';
import {sharedAdaptiveAttacks} from './entities/enemy.js';
import {regionalShotRenderer} from './entities/variantAttacks.js';
import {enemyVisualState,applyEnemyVisualState,enemyAttackIdentity,resolveEnemyAttackIdentity} from './combat/sharedEnemyVisuals.js';
import {world,save,grantSharedLoot,grantSharedProgress,restoreSharedEnemy,prepareSharedCandidate,createSharedTrialEnemy,restoreSharedTrialEnemy,createSharedTowerEnemy,restoreSharedTowerEnemy,updateSharedTowerFloor,createSharedSpecialEnemy,restoreSharedSpecialEnemy,updateSharedSpecialStage} from './world/world.js';
import {player} from './entities/player.js';
import {expectedEnemyKeys,confirmedEnemyRoster,retainSharedActors} from './combat/sharedEnemyRoster.js';
import {specialMap,specialPlan,specialRoster,specialLast} from './combat/sharedSpecialRules.js';
import {towerPlan,towerRoster} from './combat/sharedTowerRules.js';
import {trialPlan,trialRoster} from './combat/sharedTrialRules.js';
let context=null,serial=0,attacks=[],seen=new Map();
const damageOutbox=createDamageOutbox();
const states=new Set(['chase','windup','active','recover']);
const finite=(v,f=0)=>Number.isFinite(v)?v:f;
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,finite(v,lo)));
let partyMode=false;
export const sharedPreview=()=>partyMode;
export function setSharedPartyMode(active){partyMode=!!active;if(!partyMode)resetShared();}
export function sharedWorld(){return partyMode&&(S.mode==='world'||S.mode==='survival'||S.mode==='tower'||S.mode==='lair'||S.mode==='curse');}
export function sharedEnemyVisible(e){return !sharedWorld()||!!(context?.ready&&context.map===world.mapId&&e.sharedManaged);}
export function pruneSharedEnemies(){if(sharedWorld()&&context?.ready)game.enemies=retainSharedActors(game.enemies,context.expected);}
export function resetShared({preserveDamage=false}={}){context=null;if(!preserveDamage)damageOutbox.clear();attacks=[];seen.clear();serial++;}
export function beginShared(party,map){if(context?.party!==party||context?.map!==map){resetShared({preserveDamage:true});damageOutbox.retainParty(party);context={party,map,expected:expectedEnemyKeys(world.map),missing:expectedEnemyKeys(world.map),ready:false,suspended:true,bosses:new Map()};}return serial;}
function specialOptions(anchor=player.x){return {x:anchor,width:world.map.w,ground:world.map.floor,boss:world.map.curse?.boss,level:world.map.lvl};}
function specialCandidates(now){
 if(!specialMap(context.map)||!context.leader)return null;
 if(!context.ready)return (context.specialPlan||[]).filter(d=>context.missing.includes(d.key)).map(createSharedSpecialEnemy).filter(Boolean);
 if(context.nextStageAt!=null&&now>=context.nextStageAt){
  if(!context.pendingPlan)context.pendingPlan=specialPlan(context.map,context.period,(context.stage||0)+1,specialOptions());
  return context.pendingPlan.map(createSharedSpecialEnemy).filter(Boolean);
 }
 return null;
}
function towerCandidates(now){
 if(context.map!=='ascension_tower'||!context.leader)return null;
 if(!context.ready)return (context.towerPlan||[]).filter(d=>context.missing.includes(d.key)).map(createSharedTowerEnemy).filter(Boolean);
 if(context.nextFloorAt!=null&&now>=context.nextFloorAt){
  if(!context.pendingPlan)context.pendingPlan=towerPlan((context.floor||0)+1,{x:player.x,width:WORLD_W,ground:GROUND});
  return context.pendingPlan.map(createSharedTowerEnemy).filter(Boolean);
 }
 return null;
}
function trialCandidates(now){
 if(context.map!=='trial'||!context.leader)return null;
 if(!context.ready)return (context.trialPlan||[]).filter(d=>context.missing.includes(d.key)).slice(0,100).map(createSharedTrialEnemy).filter(Boolean);
 if(context.nextWaveAt!=null&&now>=context.nextWaveAt){
  if(!context.pendingPlan)context.pendingPlan=trialPlan(context.party,(context.wave||0)+1,{x:player.x,view:VW,width:WORLD_W,floor:GROUND});
  return context.pendingPlan.slice(0,100).map(createSharedTrialEnemy).filter(Boolean);
 }
 return null;
}
export function sharedBatch(){if(!context||!context.probed){return {events:[],seeds:[],hits:[]};}if(context.map!=='trial'&&context.map!=='ascension_tower'&&!specialMap(context.map)&&context.leader&&!context.ready)for(const key of context.missing)prepareSharedCandidate(key);const now=performance.now();attacks=attacks.filter(e=>now-e.created<5000);const events=context.ready&&context.leader?attacks.slice(0,40):[];let candidates=specialCandidates(now)??towerCandidates(now)??trialCandidates(now)??game.enemies.filter(e=>context.leader&&!e.dead&&(context.ready?e.sharedManaged&&context.expected.includes(e.partyKey):context.missing.includes(e.partyKey)));const cap=100-events.length;if(candidates.length>cap&&context.ready&&!context.pendingPlan){const start=(context.seedCursor||0)%candidates.length;candidates=candidates.slice(start).concat(candidates.slice(0,start));context.seedCursor=start+cap;}return {events,seeds:[...events.map(({created,...event})=>({key:'attack_event',event:{...event,queuedAge:Math.max(0,now-created)}})),...candidates.slice(0,cap).map(e=>({key:e.partyKey,generation:e.sharedGeneration||0,homeX:e.sharedHomeX??e.wx,homeY:e.sharedHomeY??e.y,respawn:e.sharedRespawnMs||14000,hp:e.sharedBaseHp||e.maxHp,xp:Math.max(1,Math.round((e.type.xp||8)*(e.xpMul||1))),loot:{type:e.sharedSpecialType||e.sharedTowerType||e.type.hurtId||null,boss:e.bossDef?.t||null,elite:!!e.elite},x:e.wx,y:e.y,pose:{...enemyVisualState(e),...(e.sharedSpecialType?{specialType:e.sharedSpecialType,specialAnchor:e.sharedSpecialAnchor}:{}),...(e.sharedTowerType?{towerType:e.sharedTowerType,towerAnchor:e.sharedTowerAnchor,towerFloor:e.sharedTowerFloor}:{}),...(e.sharedTrialType?{trialType:e.sharedTrialType,trialAnchor:e.sharedTrialAnchor,trialView:e.sharedTrialView,spawnDelay:e.sharedSpawnDelay||0}:{}),attackId:enemyAttackIdentity(e),dir:e.dir,state:e.state,stateT:e.stateT,animT:e.animT,hidden:!!e.hidden,ground:!!e.onGround,attack:Object.keys(e.type.attacks||{}).find(k=>e.type.attacks[k]===e.atk?.original)||null,windup:e.atk?.windup,active:e.atk?.active,recover:e.atk?.recover,heavy:!!e.atk?.heavy,swing:!!e.atk?.swing,pose:e.atk?.pose||null}}))],hits:context?damageOutbox.batch(context.party,context.map):[]};}
export function applyShared(data,token,hits,events=[]){
 if(token!==serial||!context||data?.party!==context.party||world.mapId!==context.map)return false;
 if(!Array.isArray(data.enemies))return false;
 context.probed=true;
 let input=data.enemies;
 if(specialMap(context.map)){
  if(!Number.isInteger(data.period)||!Number.isInteger(data.day))return false;
  const tr=specialRoster(input,data.period),now=performance.now();
  if(context.period!==data.period||context.stage!==tr.stage){if(context.stage!==undefined){hazards.length=0;enemyShots.length=0;attacks=[];}context.period=data.period;context.stage=tr.stage;context.pendingPlan=null;context.nextStageAt=null;}
  context.specialPlan=tr.stage?specialPlan(context.map,data.period,tr.stage,specialOptions(tr.anchor)):[];
  context.expected=context.specialPlan.map(d=>d.key);input=tr.current;
  const complete=confirmedEnemyRoster(context.expected,input).complete,cleared=complete&&input.every(r=>r.hp===0);
  if(cleared&&tr.stage<specialLast(context.map))context.nextStageAt??=now+(tr.stage?(world.lair?2200:2400):1800);
  else context.nextStageAt=null;
  updateSharedSpecialStage(tr.stage,cleared,data.period,data.day);
 }
 if(context.map==='ascension_tower'){
  const tr=towerRoster(input),now=performance.now();
  if(context.floor!==tr.floor){context.floor=tr.floor;context.pendingPlan=null;context.nextFloorAt=null;}
  context.towerPlan=tr.floor?towerPlan(tr.floor,{x:tr.anchor,width:WORLD_W,ground:GROUND}):[];
  context.expected=context.towerPlan.map(d=>d.key);input=tr.current;
  const complete=confirmedEnemyRoster(context.expected,input).complete;
  const cleared=complete&&input.every(r=>r.hp===0);
  if(cleared&&tr.floor<999999)context.nextFloorAt??=now+(tr.floor?2600:1800);
  else context.nextFloorAt=null;
  updateSharedTowerFloor(tr.floor,cleared);
 }
 if(context.map==='trial'){
  const tr=trialRoster(input),now=performance.now();
  if(context.wave!==tr.wave){context.wave=tr.wave;context.pendingPlan=null;context.nextWaveAt=null;context.seedCursor=0;}
  context.trialPlan=tr.wave?trialPlan(context.party,tr.wave,{x:tr.anchor,view:tr.view,width:WORLD_W,floor:GROUND}):[];
  context.expected=context.trialPlan.map(d=>d.key);input=tr.current;
  game.wave=tr.wave;const display=document.getElementById('wave-display');if(display)display.textContent='WAVE '+tr.wave;
  const complete=confirmedEnemyRoster(context.expected,input).complete;
  if(complete&&input.every(r=>r.hp===0)){context.nextWaveAt??=now+(tr.wave?2200:400);}
  else context.nextWaveAt=null;
 }
 const roster=confirmedEnemyRoster(context.expected,input);
 context.leader=!!data.leader;context.missing=roster.missing;
 if(!roster.complete){context.ready=false;context.suspended=true;return true;}
 damageOutbox.acknowledge(context.party,context.map,hits);
 const firstSnapshot=!context.ready;
 const now=performance.now();const rows=roster.rows;context.ready=true;context.suspended=false;context.size=clamp(data.size,1,4);context.leader=!!data.leader;context.last=performance.now();
 for(const row of rows.values()){if(context.map==='trial'||context.map==='ascension_tower'||specialMap(context.map))continue;const boss=bossSnapshot(row);if(!boss)continue;const previous=context.bosses.get(boss.flag);context.bosses.set(boss.flag,boss);if(boss.dead)context.deadBoss=boss.flag;else if(context.deadBoss===boss.flag)context.deadBoss=null;if(!data.leader&&previous?.generation===boss.generation&&previous.phase>0&&boss.phase===3&&previous.phase<3)notif('☩ Desperation phase — '+(world.map?.boss?.name||'Boss'));}
 if(data.leader){const sentEvents=new Set(events.map(e=>e.id));attacks=attacks.filter(e=>!sentEvents.has(e.id));}else{attacks=[];for(const event of data.attacks||[])receiveAttack(event);}
 if(specialMap(context.map)){for(const d of context.specialPlan)restoreSharedSpecialEnemy(d,rows.get(d.key));}
 else if(context.map==='ascension_tower'){for(const d of context.towerPlan)restoreSharedTowerEnemy(d,rows.get(d.key));}
 else if(context.map==='trial'){for(const d of context.trialPlan)restoreSharedTrialEnemy(d,rows.get(d.key));}
 else for(const [key,r] of rows)restoreSharedEnemy(key,r);
 if(firstSnapshot)game.enemies=game.enemies.filter(e=>rows.get(e.partyKey)?.hp>0);
 pruneSharedEnemies();
 for(const e of game.enemies){const r=rows.get(e.partyKey);if(!r)continue;
  const oldGeneration=e.sharedGeneration;const oldHp=e.hp;
  e.sharedGeneration=r.generation||0;
  e.sharedBaseHp??=e.maxHp;e.sharedManaged=true;e.maxHp=r.maxHp;e.hp=r.hp;
  if(oldGeneration===e.sharedGeneration&&oldHp>e.hp)e.hitFlash=Math.max(e.hitFlash||0,100);
  if(!data.leader&&!e.dead){
   const p=r.pose||{},state=states.has(p.state)?p.state:'chase',base=resolveEnemyAttackIdentity(e.type,p.attackId,sharedAdaptiveAttacks())||(typeof p.attack==='string'&&Object.hasOwn(e.type.attacks||{},p.attack)?e.type.attacks[p.attack]:null);
   const next={visual:enemyVisualState(p),spawnDelay:clamp(p.spawnDelay,0,250000),generation:e.sharedGeneration,x:finite(r.x,e.wx),y:finite(r.y,e.y),dir:p.dir===-1?-1:1,state,stateT:clamp(p.stateT,0,10000),animT:clamp(p.animT,0,1e9),hidden:!!p.hidden,ground:!!p.ground,
     atk:state==='chase'?null:{...(base||{}),original:base||null,windup:clamp(p.windup,100,10000),active:clamp(p.active,1,10000),recover:clamp(p.recover,1,10000),heavy:!!p.heavy,swing:!!p.swing,pose:typeof p.pose==='string'?p.pose:null}};
   e.remotePose=nextEnemyPose(e.remotePose,next,now);
  }else if(data.leader&&(e.remotePose||firstSnapshot)){e.wx=finite(r.x,e.wx);e.y=finite(r.y,e.y);e.vx=0;e.vy=0;e.remotePose=null;applyEnemyVisualState(e,r.pose);e.atk=null;e.state='chase';e.stateT=0;e.sharedSpawnDelay=clamp(r.pose?.spawnDelay,0,250000);e.hidden=e.sharedSpawnDelay>0||!!r.pose?.hidden;e.cool=600;}
  if(r.hp>0&&e.dead){e.dead=false;e.deathT=0;e.bossRecorded=false;}
  if(r.hp===0&&!e.dead){e.dead=true;e.deathT=firstSnapshot||oldGeneration===undefined?0:50;e.bossRecorded=true;if(e.bossDef){context.deadBoss=e.bossDef.flag;e.atk=null;e.blade=null;e.hidden=false;const bar=document.getElementById('boss-bar');if(bar)bar.style.display='none';}}
 }
 return true;
}
export function interceptSharedHit(e,d){
 if(!sharedWorld())return false;
 if(context?.ready&&!context.suspended&&world.mapId===context.map&&e.partyKey&&e.sharedManaged){const hit=makeDamageHit(e,d,crypto.randomUUID());if(hit&&damageOutbox.add(context.party,context.map,hit))e.hitFlash=Math.max(e.hitFlash||0,90);}
 return true;
}
export function pendingSharedDamage(){return damageOutbox.size();}
export function sharedRespawnBlocked(){return sharedWorld();}
export function sharedBossBlocked(){return sharedWorld();}

export function sharedFollower(e){return sharedWorld()&&(!context?.ready||context.map!==world.mapId||context.suspended||!context.leader||!e?.sharedManaged);}
export function updateSharedReplica(e,dt){
 if(!sharedFollower(e)||e.dead)return false;
 const p=e.remotePose;e.blade=null;if(!p)return true;
 const frame=sampleEnemyPose(p,performance.now());e.wx=frame.x;e.y=frame.y;e.dir=p.dir;e.state=p.state;e.atk=p.atk;e.hidden=p.hidden;e.onGround=p.ground;e.vx=frame.vx;e.vy=frame.vy;
 e.stateT=frame.stateT;e.animT=frame.animT;e.sharedSpawnDelay=p.spawnDelay||0;applyEnemyVisualState(e,p.visual,performance.now()-p.received);if(!p.visual){e.vx=frame.vx;e.vy=frame.vy;}e.hitFlash=Math.max(0,(e.hitFlash||0)-dt);
 return true;
}

const styles=new Set(['roots','bones','poison','tentacle','tendril','pillar','icicle','steam','nova','fire','beam']);
export function emitSharedAttack(kind,source,fields){
 if(!context?.ready||context.suspended||!context.leader||!sharedWorld()||world.mapId!==context.map||source&&!source.sharedManaged)return;
 if(attacks.length>=240)return;
 const now=performance.now(),id=crypto.randomUUID();attacks.push({id,kind,...fields,created:now,source:source?.partyKey||null});for(const [key,t] of seen)if(now-t>30000)seen.delete(key);seen.set(id,now);
}
function receiveAttack(a){
 if(!a||typeof a.id!=='string'||seen.has(a.id))return;
 const now=performance.now();for(const [id,t] of seen)if(now-t>30000)seen.delete(id);seen.set(a.id,now);
 if(!Number.isFinite(a.x)||!Number.isFinite(a.y))return;
 const x=clamp(a.x,-1000,100000),y=clamp(a.y,-1000,100000),dmg=clamp(a.dmg,0,1000),age=attackAge(a);
 if(a.kind==='shot'){
  const vx=clamp(a.vx,-40,40),vy=clamp(a.vy,-40,40),grav=clamp(a.grav,-2,2);const travel=projectilePlayback(age,clamp(a.life,1,600),vx,vy,grav);if(!travel)return;
  enemyShots.push({wx:x+travel.dx,y:y+travel.dy,vx,vy:travel.vy,r:clamp(a.r,1,100),dmg,col:typeof a.col==='string'?a.col.slice(0,40):'#bb55ff',life:travel.life,homing:0,grav,roll:!!a.roll,spin:!!a.spin,rot:clamp(a.rot,-100000,100000)+vx*.08*Math.floor(age/16.67),draw:typeof a.visual==='string'?bossShotRenderer(a.visual):regionalShotRenderer(a.visual),elem:typeof a.elem==='string'?a.elem:null,sharedReplica:true});
 }else if(['hazard','melee','wave'].includes(a.kind)){
  const warn=clamp(a.warn,0,10000),active=clamp(a.active,50,10000);
  const playback=hazardPlayback(age,warn,active);if(!playback)return;
  hazards.push({x,top:y,h:clamp(a.h,1,1000),w:clamp(a.w,1,2000),floor:finite(a.floor,y+finite(a.h,20)),style:styles.has(a.style)?a.style:'nova',ceil:finite(a.ceil,y-200),warn,active,dmg,...playback,tick:a.tick?clamp(a.tick,100,5000):0,contactOnly:a.kind!=='hazard',sharedReplica:true});
 }
}

export function sharedDamageMultiplier(){return context?.ready&&context.map===world.mapId&&sharedWorld()?partyEncounterBalance(context.size).damage:1;}
export function applyXPClaims(claims){
 if(!context?.ready||context.map!==world.mapId||!world.prog||!sharedWorld())return [];
 const ids=[];
 for(const claim of (Array.isArray(claims)?claims:[]).slice(0,500)){
  if(typeof claim.id!=='string'||!(/^[0-9a-f-]{36}$/i).test(claim.id)||!Number.isInteger(claim.xp)||claim.xp<=0||claim.xp>175000)continue;
  const key='shared_xp_'+claim.id;
  if(!world.prog.flags[key]){world.prog.flags[key]=true;player.gainXP(claim.xp);}
  if(grantSharedProgress(claim,context.party)&&grantSharedLoot(claim))ids.push(claim.id);
 }
 if(ids.length)save();
 return ids;
}

export function suspendShared(){
 if(!context)return;
 if(context.ready){context.ready=false;context.probed=false;context.leader=false;context.missing=context.expected.slice();}
 context.suspended=true;attacks=[];
 // Retain unacknowledged hit UUIDs; retry is idempotent and generation checked.
 for(const e of game.enemies)if(e.sharedManaged){e.remotePose=nextEnemyPose(null,{generation:e.sharedGeneration,x:e.wx,y:e.y,dir:e.dir,state:'chase',stateT:0,animT:e.animT,hidden:false,ground:e.onGround,atk:null},performance.now());}
 for(let i=enemyShots.length-1;i>=0;i--)enemyShots.splice(i,1);
 hazards.length=0;
}
export function sharedSuspended(){return sharedWorld()&&context?.map===world.mapId&&!!context.suspended;}
