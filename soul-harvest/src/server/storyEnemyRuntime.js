import {applyEndBossForce} from '../game/combat/endBossAttacks.js';
import {eliteMutationAt,elementalEnemyType,vampiricRecovery,bossChallengePattern} from '../game/combat/eliteEnemyRules.js';
// Internal enemy-only simulation, NOT a client-facing endpoint.
import {MAPS} from '../game/world/maps.js';
import {createStoryTerrain} from './storyTerrain.js';
import {createStoryEncounters} from './storyEncounters.js';
import {createStoryEffects,newStoryEffectState} from './storyEffects.js';
import {stepStoryEnemyAI} from './storyEnemyAI.js';
import {enemyStats,scalePartyEncounter,enemyTarget,enemyIncomingDamage} from '../game/combat/enemyRules.js';
import {targetMetrics,faceTarget} from '../game/combat/enemyAIRules.js';
import {walkEnemy,patrolEnemy,driftEnemy,separateGroundEnemies} from '../game/combat/enemyMovementRules.js';
import {beginEnemyAttack,enemyAttackProgress,advanceEnemyAttack,traceEnemyBlade,resolvePartyEnemyContacts} from '../game/combat/enemyAttackRules.js';
import {reactEnemy,stepEnemyState,enemyWaveContact} from '../game/combat/enemyStateRules.js';
export const SUPPORTED_STORY_BOSSES=Object.freeze(['warden','roadwarden','hollowstag','gravekeeper','toadking','artificer','rimetroll','mirrorknight','thornwing','colossus','bogmother','clockwork','frostwraith','seraph','devourer','archivist','sovereign']);
export function createStoryEnemyRuntime(map,{party,journey=0,random=Math.random,resolveDamage,onDefeat=()=>{},onCut=()=>{},checkpoint=null,barrierProgress=null,summonTargets=()=>[]}){
 const m=Object.hasOwn(MAPS,map)?MAPS[map]:null;
 if(!m||(m.boss&&(!SUPPORTED_STORY_BOSSES.includes(m.boss.t)))||m.mode||m.dailyBoss||m.curse)throw Error('unsupported enemy lifecycle map '+map);
 if(typeof resolveDamage!=='function')throw Error('trusted defense resolver required');
 const terrain=createStoryTerrain(map,checkpoint?.now??0,checkpoint?.terrain??null,barrierProgress),encounter=createStoryEncounters(map,{party,journey});
 let players=party,now=0,nextMinion=0;
 const entities=new Map(),slots=new Map(),pinned=new Map();
 const target=e=>pinned.get(e.key)||enemyTarget(e,e.isBoss?players:combatants(),e.isBoss?{range:Infinity,height:Infinity}:undefined);
 const eligible=()=>players.filter(p=>p.map===map&&p.connected!==false&&!p.dead&&p.hp>0);
 const combatants=()=>[...eligible(),...summonTargets().filter(s=>s.map===map&&s.connected!==false&&s.hp>0)];
 const effects=createStoryEffects({map,terrain,state:checkpoint?.effects||newStoryEffectState(),target,sourceKey:e=>e.key,getSource:k=>entities.get(k),spawnMinion,minionCount:()=>[...entities.values()].filter(e=>e.minion&&!e.dead).length,shockwave,spawnTurret,turretCount:()=>[...entities.values()].filter(e=>e.typeId==='turret'&&!e.dead).length,reel,force:(e,kind)=>{for(const p of eligible())applyEndBossForce(e,p,kind);},bossPatterns:[encounter.boss,encounter.hunt].filter(Boolean).map(d=>({typeId:d.type,pattern:bossChallengePattern(d.boss,m.region)})),spawnReinforcement,reinforcementCount:e=>[...entities.values()].filter(m=>!m.dead&&m.mutationOwnerKey===e.key).length,random});
 const typeFor=id=>{if(!Object.hasOwn(effects.deps.types,id))throw Error('unsupported enemy '+id);return effects.deps.types[id];};
 function hydrate(raw){
  const e={...raw};
  const baseType=typeFor(raw.typeId),type=elementalEnemyType(baseType,raw.mutation,raw.homeX??raw.wx);
  const effectiveType=raw.inheritedElem?{...type,elem:raw.inheritedElem}:type;
  Object.defineProperties(e,{
   type:{value:effectiveType,enumerable:false,writable:false,configurable:false},phase2:{get(){return this.isBoss&&this.hp<this.maxHp*.5}},phase3:{get(){return this.isBoss&&this.hp<=this.maxHp*.25}},
   mutationId:{get(){return this.mutation?.id}},combatPhase:{get(){return this.phase3?3:this.phase2?2:1}},prog:{get(){return enemyAttackProgress(this)}},
   toPlayer:{value(){const p=target(this);return p?targetMetrics(this,p):{dx:Infinity,dy:Infinity,dist:Infinity,d2:Infinity};}},
   face:{value(){const p=target(this);if(p)faceTarget(this,p)}},
   walk:{value(speed){walkEnemy(this,speed)}},patrol:{value(){patrolEnemy(this,terrain,random)}},idleDrift:{value(){driftEnemy(this,random)}},
   begin:{value(a){beginEnemyAttack(this,a)}},traceBlade:{value(){traceEnemyBlade(this)}},
   strikeBox:{value(reach,h,oy=0,back=6){return {x:this.wx+this.dir*(reach-back)/2,y:this.y+oy,w:reach+back,h}}},
   react:{value(dt){reactEnemy(this,dt)}},adaptiveAttack:{value(){const p=target(this);if(!p)return false;this.seenPotions??={};const key='seat:'+String(p.id);this.seenPotion=this.seenPotions[key]||0;const used=effects.deps.elite.choose(this,p);this.seenPotions[key]=this.seenPotion;return used;}},
   runAttack:{value(dt){advanceEnemyAttack(this,dt,{random,onActive:(e,a)=>resolvePartyEnemyContacts(e,a,combatants(),(e,p,dmg)=>{const h0=p.hp,clash=resolveDamage(p,{damage:dmg,sourceX:e.wx,element:e.type.elem,enemy:e,kind:'melee',attack:a})===true;if(!clash){vampiricRecovery(e,h0,p.hp);if(!p.summon&&a.attackId==='toadking:tongue'){e.reelSeats??=[];if(!e.reelSeats.includes(String(p.id)))e.reelSeats.push(String(p.id));}}return clash;})})}}
  });
  e.atk=effects.restoreAttack(raw.atk||null);entities.set(e.key,e);return e;
 }
 function fresh(s,typeId,key,generation=0,extra={}){
  return hydrate({...s,key,typeId,generation,map,vx:0,vy:0,dir:-1,onGround:false,dead:false,deathT:0,stun:0,hitFlash:0,animT:0,alertT:0,frozen:0,comboCount:0,comboGoal:1,comboRest:0,adaptCD:0,breakCount:0,state:'chase',stateT:0,atk:null,hitDone:false,clashCD:0,broken:0,cool:600+random()*700,jumpCD:0,casts:0,rise:0,hover:-60-random()*40,orbit:random()*Math.PI*2,...extra});
 }
 function spawnMinion(id,x,y,opts){
  const t=typeFor(id),stats=scalePartyEncounter(enemyStats({...t,hp:opts.hpOverride??t.hp},{level:opts.level??m.lvl,playerLevel:encounter.playerLevel,journey}),encounter.partySize);
  const {hpOverride,...rest}=opts;
  return fresh({...stats,wx:x,y,homeX:x,homeY:y},id,'minion:'+nextMinion++,0,{minion:true,rise:450,...rest});
 }
 function spawnTurret(e,x,y,opts){
  return spawnMinion('turret',x,y,{...opts,turretOwnerKey:e.key});
 }
 function reel(e,vx,vy){
  const struck=new Set(e.reelSeats||[]);
  for(const p of eligible())if(struck.has(String(p.id))){p.vx=vx;p.vy=vy;}
 }
 function spawnReinforcement(e,x,y,hpOverride){
  spawnMinion(e.typeId,x,y,{hpOverride,mutationOwnerKey:e.key,inheritedElem:e.type.elem,challengeElite:!!e.challengeElite,rise:0,alertT:30});
 }
 function shockwave(e,radius,dmg,col,origin=e){
  e.ring={r:0,max:radius,col,life:260};
  for(const p of combatants())if(enemyWaveContact(origin,radius,p))resolveDamage(p,{damage:dmg,sourceX:origin.wx,element:e.type.elem,enemy:e,kind:'wave'});
 }
 function spawn(slot){
  const d=slot.descriptor,e=fresh(d,d.type,d.key+':'+slot.generation,slot.generation,{mutation:d.elite?eliteMutationAt(d.wx,d.y,d.level):null,challengeElite:!!d.elite,bossDef:d.boss||null,name:d.boss?.name||null,challengeBoss:!!d.boss,challengePattern:d.boss?bossChallengePattern(d.boss,m.region):null});
  slot.current=e.key;slot.respawnAt=null;return e;
 }
 for(const d of encounter.enemies){typeFor(d.type);slots.set(d.key,{descriptor:d,generation:0,current:null,respawnAt:null});}
 for(const d of [encounter.boss,encounter.hunt].filter(Boolean)){typeFor(d.type);slots.set(d.key,{descriptor:d,generation:0,current:null,respawnAt:null});}
 if(checkpoint){
  if(checkpoint.map!==map||checkpoint.partySize!==encounter.partySize||checkpoint.playerLevel!==encounter.playerLevel||checkpoint.journey!==journey)throw Error('checkpoint encounter policy mismatch');
  now=checkpoint.now;nextMinion=checkpoint.nextMinion;
  for(const s of checkpoint.slots){const slot=slots.get(s.descriptor.key);if(!slot)throw Error('unknown checkpoint slot');Object.assign(slot,{generation:s.generation,current:s.current,respawnAt:s.respawnAt});}
  for(const e of checkpoint.entities)hydrate(e);
 }else for(const s of slots.values())spawn(s);
 function recordDeath(e){
  if(e.deathRecorded)return;e.deathRecorded=true;
  if(!e.fell&&e.hp===0)onDefeat({key:e.key,typeId:e.typeId,generation:e.generation,x:e.wx,y:e.y,minion:!!e.minion,xp:e.minion?2:Math.round((e.type.xp||8)*(e.xpMul||1)),map,...(e.bossDef?{bossFlag:e.bossDef.flag,drop:e.bossDef.drop??null,defense:e.bossDef.defense??null}:{})});
  if(!e.minion){const slot=slots.get(e.key.slice(0,e.key.lastIndexOf(':')));if(slot?.current===e.key){if(e.bossDef){if(e.fell||e.hp>0)slot.respawnAt=now+1000;}else slot.respawnAt=now+slot.descriptor.respawnMs;}}
 }
 function damageEnemy(key,damage,sourceX){
  const e=entities.get(key);if(!e||e.dead||e.hidden||!Number.isFinite(damage)||damage<=0||!Number.isFinite(sourceX))return false;
  e.hp=Math.max(0,e.hp-enemyIncomingDamage(e,damage,sourceX,now));
  if(e.hp===0){e.dead=true;e.deathT=50;recordDeath(e);}return true;
 }
 function tick(dt,nextParty=players,phases=null){
  if(!Number.isFinite(dt)||dt<=0||dt>50)throw Error('invalid fixed simulation step');
  players=nextParty;if(!eligible().length)return;
  now+=dt;effects.advanceTimers(dt);
  for(const e of entities.values()){
   if(e.dead){e.deathT--;recordDeath(e);continue;}
   if(phases?.enemyLocked?.(e))continue;
   const p=target(e);if(!p)continue;
   pinned.set(e.key,p);e.blade=null;
   try{stepEnemyState(e,dt,{target:p,terrain,ai:(e,dt)=>{const base=(e,dt)=>e.type.ai?e.type.ai(e,dt):stepStoryEnemyAI(e,dt,[p],effects.deps);if(e.challengeBoss)effects.deps.elite.step(e,dt,effects.deps.elite.sequence(e.type,e.challengePattern,false),false,base);else if(e.challengeElite)effects.deps.elite.step(e,dt,effects.deps.elite.sequence(e.type,null,true),true,base);else base(e,dt);}});}finally{pinned.delete(e.key);}
   if(e.dead)recordDeath(e);
   else if(e.bossDef&&(![e.wx,e.y,e.vx,e.vy].every(Number.isFinite)||e.y< -100||e.y>terrain.height+80))Object.assign(e,{wx:e.homeX,y:e.homeY,vx:0,vy:0,hidden:false,state:'chase',stateT:0,atk:null,cool:650,broken:0});
  }
  if(!phases)separateGroundEnemies([...entities.values()].filter(e=>!e.dead&&!e.type.flying&&!phases?.enemyLocked?.(e)&&target(e)));
  effects.stepHazards(dt,combatants(),(p,dmg,x,h)=>resolveDamage(p,{damage:dmg,sourceX:x,kind:'hazard',hazard:h}));
  if(phases){phases.afterHazards();separateGroundEnemies([...entities.values()].filter(e=>!e.dead&&!e.type.flying&&!phases?.enemyLocked?.(e)&&target(e)));}
  effects.stepShots(combatants(),{onHit:(p,dmg,x,element,o)=>resolveDamage(p,{damage:dmg,sourceX:x,element,kind:'projectile',projectile:o}),onCut});
  if(phases)phases.afterShots();
  for(const s of slots.values())if(s.respawnAt!==null&&now>=s.respawnAt){
   const near=eligible().some(p=>Math.abs(p.x-s.descriptor.x)<450&&Math.abs(p.y-s.descriptor.surfaceY)<240);
   if(s.descriptor.boss||!near||now>=s.respawnAt+s.descriptor.respawnMs){s.generation++;spawn(s);}
  }
  // Original world update carries riders after the combat and respawn step.
  terrain.advanceDynamic(dt,now,eligible(),entities.values(),(p,damage,sourceX,pd)=>resolveDamage(p,{damage,sourceX,kind:'pendulum',hazard:pd}));
  terrain.advanceSurfaces(dt,eligible(),(p,damage,sourceX,c)=>resolveDamage(p,{damage,sourceX,kind:'icicle',hazard:c}));
  const retained=new Set([...effects.state.queue.map(t=>t.sourceKey),...effects.state.shots.map(s=>s.sourceKey),...effects.state.hazards.map(h=>h.sourceKey),...[...slots.values()].map(s=>s.current)]);
  for(const [k,e] of entities)if(e.dead&&e.deathT<=0&&!retained.has(k))entities.delete(k);
 }
 function snapshot(){
  return JSON.parse(JSON.stringify({map,now,nextMinion,partySize:encounter.partySize,playerLevel:encounter.playerLevel,journey,slots:[...slots.values()],entities:[...entities.values()].map(e=>({...e,atk:effects.saveAttack(e.atk)})),effects:effects.state,terrain:terrain.snapshot()}));
 }
 return {tick,damageEnemy,snapshot,entities,effects,terrain,clock:()=>now};
}
