import {authorizeStoryQuest} from './storyQuestProgress.js';
import {authorizeChest} from './storyChests.js';
import {createStoryClashes} from './storyClashes.js';
// Internal fixed-roster map coordinator. Only trusted loaded characters/spawns enter here.
// No network endpoint, client-supplied damage, or durable reward processing.
import {MAPS} from '../game/world/maps.js';
import {createStoryEnemyRuntime} from './storyEnemyRuntime.js';
import {createStoryOffenseArena} from './storyOffenseArena.js';
import {createStoryPlayerRuntime,STORY_STEP} from './storyPlayerRuntime.js';

export function createStoryMapRuntime(map,{seats,random=Math.random}={}){
 const m=Object.hasOwn(MAPS,map)?MAPS[map]:null;
 if(!m||!Array.isArray(seats)||seats.length<1||seats.length>4||typeof random!=='function')throw Error('trusted map roster required');
 const ids=new Set(),accounts=new Set(),fighters=new Set();
 for(const s of seats){
  const f=s?.character?.fighter,p=s?.character?.progress;
  if(!f||!p||typeof f.id!=='string'||!f.id||ids.has(f.id)||fighters.has(f)||typeof f.guest!=='boolean'||(f.guest?f.userId!=null:typeof f.userId!=='string'||!f.userId||accounts.has(f.userId))||f.rewardEligible!==!f.guest||!Number.isFinite(f.level)||f.level<1||!(f.hp>0)||f.dead||!Number.isFinite(f.w)||!s.spawn||![s.spawn.x,s.spawn.y].every(Number.isFinite)||s.spawn.x<f.w/2||s.spawn.x>m.w-f.w/2||s.spawn.y<0||s.spawn.y>m.h||!Number.isInteger(p.journey)||p.journey<0||p.journey>7)throw Error('invalid trusted map seat');
  ids.add(f.id);fighters.add(f);if(!f.guest)accounts.add(f.userId);
 }
 const journey=seats[0].character.progress.journey;
 if(seats.some(s=>s.character.progress.journey!==journey))throw Error('mixed journey policy unsupported');
 // Stable order independent of roster arrival order. No mid-map roster changes yet.
 const ordered=[...seats].sort((a,b)=>a.character.fighter.id<b.character.fighter.id?-1:a.character.fighter.id>b.character.fighter.id?1:0);
 const party=ordered.map(s=>{const f=s.character.fighter;Object.assign(f,{map,x:s.spawn.x,y:s.spawn.y,connected:true});return f;});
 // Shared geometry is conservative: pre-open only barriers cleared by every seat.
 const progress=ordered.map(s=>s.character.progress);
 const barrierProgress={broken:new Set((progress[0].broken||[]).filter(id=>progress.every(p=>p.broken?.includes(id)))),flags:Object.fromEntries(Object.entries(progress[0].flags||{}).filter(([k,v])=>v&&progress.every(p=>p.flags?.[k])))};
 const players=new Map();let frame=0,stepping=false,faulted=false,events=[];
 let clashes;
 const enemy=createStoryEnemyRuntime(map,{party,journey,random,barrierProgress,summonTargets:()=>[...players.values()].flatMap(p=>p.summonTargets()),
  resolveDamage:(f,hit)=>{if(f.summon){players.get(f.ownerSeat)?.damageSummon(f.summon,hit.damage);return false;}const p=players.get(f.id);if(p?.fighter!==f)return false;if(clashes?.contact(p,hit)===true)return true;const before=f.hp;const result=p.resolveDamage(hit);if(f.hp<before&&clashes?.locked(p))clashes.release(f.id,true);return result;},
  onDefeat:event=>{const eligibleSeats=party.filter(f=>f.rewardEligible&&f.connected!==false&&!f.dead&&f.hp>0&&f.map===map&&Math.abs(f.x-event.x)<900&&Math.abs(f.y-event.y)<520).map(f=>f.id);events.push({...event,frame,journey,eligibleSeats});if(event.bossFlag&&!event.minion)enemy.terrain.barriers?.unlock({[event.bossFlag]:true});}
 });
 clashes=createStoryClashes({entities:enemy.entities,terrain:enemy.terrain});
 const arena=createStoryOffenseArena(enemy);
 for(const s of ordered){const p=createStoryPlayerRuntime({character:s.character,terrain:enemy.terrain,spawn:s.spawn,regionLevel:m.lvl,baseDamage:m.foe??1,offenseArena:arena,random});players.set(p.fighter.id,p);}
 const living=p=>p.fighter.connected!==false&&!p.fighter.dead&&p.fighter.hp>0;
 function submit(seatId,intent){return !faulted&&!stepping&&players.get(seatId)?.submit(intent)===true;}
 function setConnected(seatId,connected){
  if(faulted||stepping||typeof connected!=='boolean'||!players.has(seatId))return false;
  players.get(seatId).setConnected(connected);if(!connected)clashes.release(seatId,true);return true;
 }
 function tick(dt=STORY_STEP){
  if(!Number.isFinite(dt)||Math.abs(dt-STORY_STEP)>1e-7)throw Error('invalid fixed map step');
  if(faulted||stepping)throw Error('map runtime unavailable');
  if(![...players.values()].some(living))return {frame,advanced:false,defeats:[]};
  stepping=true;events=[];frame++;for(const p of players.values())p.visual.advance(frame);
  try{
   clashes.prune();const paused=new Set();
   for(const p of players.values())if(living(p)){if(clashes.step(p,dt))paused.add(p);else{p.tick(dt);if(clashes.scan(p))paused.add(p);}}
   const canAct=p=>living(p)&&!paused.has(p)&&!clashes.locked(p);
   for(const p of players.values())if(canAct(p))p.tickSummons(dt);
   enemy.tick(dt,party,{
    enemyLocked:clashes.enemyLocked,
    afterHazards(){
     for(const p of players.values())if(canAct(p))p.tickGear(dt);
     arena.tickGearTargetEffects(dt);
     for(const p of players.values())if(canAct(p))p.tickClassUpkeep(dt);
     arena.tickBleeds(dt);
     for(const p of players.values())if(canAct(p))p.tickSpiritForms(dt);
    },
    afterShots(){
     for(const p of players.values())if(canAct(p))p.resolveMelee();
     for(const p of players.values())if(canAct(p))p.tickProjectiles(dt);
     // Target statuses already advanced once in the original upkeep phase.
    }
   });
   enemy.terrain.barriers?.advance(dt);
   clashes.prune();for(const p of players.values())p.visual.advance(frame);
   return {frame,advanced:true,defeats:events.map(e=>({...e}))};
  }catch(error){faulted=true;throw error;}
  finally{stepping=false;events=[];}
 }
 // Only serializable, cosmetic fields are exposed to the renderer.
 function renderSnapshot(){
  const num=(v,f=0)=>Number.isFinite(v)?v:f;
  const attack=f=>{const a=f.atk,d=a?.def;if(!d||!Number.isFinite(a.t))return null;const def={};for(const k of ['id','from','to','a0','a1','dur','blade','aim','thrust','off','both','whipStyle','jabs','rise','heavy','masteryAction','launch','exec'])if(typeof d[k]==='string'||typeof d[k]==='boolean'||Number.isFinite(d[k]))def[k]=d[k];if(d.shot)def.shot={kind:d.shot.kind};return {t:a.t,def};};
  const pick=(o,keys)=>Object.fromEntries(keys.filter(k=>typeof o[k]==='boolean'||typeof o[k]==='string'||Number.isFinite(o[k])).map(k=>[k,o[k]]));
  const enemyPoses=[...enemy.entities.values()].slice(0,128).map(e=>({key:e.key,...pick(e,['vx','vy','w','h','size','onGround','stateT','animT','deathT','rise','hitFlash','frozen','broken','stun','hexT','elite','isBoss','minion','mound','casts']),atk:e.atk?pick(e.atk,['attackId','windup','active','recover','swing','shake','heavy','pose']):null,statusVisuals:['poison','bleed','burn','slow','chill','hex'].filter(k=>e[k]&&typeof e[k]==='object'&&Number.isFinite(e[k].t)&&e[k].t>0),mutation:e.mutation?pick(e.mutation,['color','label','id']):null,ring:e.ring?pick(e.ring,['r','max','col','life']):null}));
  const enemyShots=enemy.effects.state.shots.slice(0,96).map(o=>pick(o,['wx','y','vx','vy','r','col','rot','spin','life']));
  const hazards=enemy.effects.state.hazards.slice(0,64).map(o=>pick(o,['x','top','w','h','floor','ceil','style','t','warn','active']));
  return {...snapshot(),enemyPoses,enemyShots,hazards,poses:[...players.values()].map(({fighter:f,projectiles,visual,abilityVisuals})=>({id:f.id,w:f.w,h:f.h,onGround:!!f.onGround,dashing:!!f.dashing,gliding:!!f.gliding,guarding:!!f.guarding,plunging:!!f.plunging,wraith:!!f.wraith,crouchAmt:num(f.crouchAmt),lean:num(f.lean),flip:num(f.flip),squash:num(f.squash),animT:num(f.animT),runPhase:num(f.runPhase),castT:num(f.castT),castCol:f.castCol,castId:f.castId,castForm:f.castForm,stonePose:f.stonePose?pick(f.stonePose,['t','done']):null,clock:f.clock,guardStart:f.guardStart,hang:!!f.hang,cling:f.cling||0,climb:!!f.climb,crouching:!!f.crouching,iframes:num(f.iframes),stunT:num(f.stunT),chillT:num(f.chillT),dotActive:!!(f.dot&&f.dot.t>0),shock:f.shock?pick(f.shock,['x','y','life']):null,flashT:num(f.flashT),atk:attack(f)?{...attack(f),id:visual.attackId()}:null,visualEvents:visual.events(),abilityFX:abilityVisuals(),shots:(projectiles||[]).slice(0,32).map(visual.shot)})),terrain:enemy.terrain.platforms.slice(0,256).map(p=>({x:p.wx,y:p.y,...pick(p,['w','h','kind','pad','phase','warn','off','mover','spin','cracked'])}))};
 }
 function snapshot(){
  if(stepping||faulted)throw Error('map snapshot unavailable');
  return {map,frame,barriers:enemy.terrain.barriers?.snapshot()??null,clock:enemy.clock(),clashes:clashes.snapshot(),players:[...players.values()].map(({fighter:f,input,skillCooldowns})=>({id:f.id,guest:f.guest,connected:f.connected,dead:!!f.dead,x:f.x,y:f.y,vx:f.vx,vy:f.vy,dir:f.dir,hp:f.hp,maxHp:f.maxHp,mp:f.mp,maxMp:f.maxMp,level:f.level,ack:input.seq,cooldowns:[...skillCooldowns]})),enemies:[...enemy.entities.values()].map(e=>({key:e.key,typeId:e.typeId,generation:e.generation,x:e.wx,y:e.y,hp:e.hp,maxHp:e.maxHp,dead:!!e.dead,hidden:!!e.hidden,dir:e.dir,state:e.state}))};
 }
 // Diagnostic only: enemy checkpoint is serializable, player closures/inputs/RNG are not restored.
 // Never pass this object to a client or use it as a resumable save.
 function checkpoint(){return {version:1,resumable:false,reason:'player timers, effects, RNG and reward ledger not checkpointed',view:snapshot(),enemy:enemy.snapshot()};}
 // Internal replay verification state; not a network snapshot. Pending callback bodies
 // are reconstructed by replay, not serialized. This proof is diagnostic, not cryptographic.
 function recoveryState(){
  if(stepping||faulted)throw Error('map recovery state unavailable');
  return [...players.values()].map(p=>({
   id:p.fighter.id,clock:p.fighter.clock,input:p.input,gear:p.gearEffects,
   cls:{...p.classEffects,spirits:p.classEffects.spirits?{...p.classEffects.spirits,last:[...p.classEffects.spirits.last].map(([e,t])=>[e.key,t])}:null},
   mastery:p.masteryEffects,masteryQueue:p.masteryQueue(),weaponSoul:p.weaponSoulPending(),
   rangedMastery:p.rangedMasteryPending(),legendary:p.legendaryPending(),base:p.baseSkillPending(),classArt:p.classArtPending(),ascended:p.ascendedEffects(),echo:p.skillEchoPending(),
   summons:p.summonTargets().map(s=>({id:s.id,x:s.x,y:s.y,hp:s.hp,maxHp:s.maxHp})),potions:p.fighter.potions,potionCD:p.fighter.potionCD,iframes:p.fighter.iframes,dodgeT:p.fighter.dodgeT,stunT:p.fighter.stunT,chillT:p.fighter.chillT,dot:p.fighter.dot??null
  }));
 }
 function rescueIntent(seatId,qid){if(faulted||stepping)return null;const f=players.get(seatId)?.fighter,n=m.npcs?.find(n=>n.quest===qid);if(!f||!n||!f.rewardEligible||f.guest||!f.connected||f.dead||f.hp<=0||Math.abs(f.x-n.x)>45||Math.abs(f.y+f.h/2-n.y)>60||!enemy.terrain.barriers?.snapshot().broken.includes('cage_'+qid))return null;return {map,journey,qid};}
 function questIntent(seatId,qid,action){if(faulted||stepping)return null;return authorizeStoryQuest({map,journey,qid,action,fighter:players.get(seatId)?.fighter,party,platforms:enemy.terrain.platforms});}
 function chestIntent(seatId,id){if(faulted||stepping)return null;const p=players.get(seatId);return authorizeChest({map,id,fighter:p?.fighter,platforms:enemy.terrain.platforms,journey});}
 return {submit,setConnected,tick,snapshot,renderSnapshot,checkpoint,recoveryState,chestIntent,rescueIntent,questIntent};
}
