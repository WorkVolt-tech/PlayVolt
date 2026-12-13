import {createStoryMelee} from './storyMelee.js';
// Internal trusted movement/defense slice. Melee is opt-in only with a complete trusted execution adapter.
import {stepPlayerMotion} from '../game/combat/playerMotionRules.js';
import {consumePotion} from '../game/combat/potionRules.js';
import {takeDamage,afflict,stepStatus,tickDefenseTimers,tickResources} from '../game/combat/hitRules.js';
import {guardBlock,staggerParriedEnemy} from '../game/combat/defenseRules.js';
import {createClassCatalogue} from '../game/combat/classCatalogue.js';
import {createClassRules} from '../game/combat/classRules.js';
import {createMasteryRules} from '../game/combat/masteryRules.js';
import {createGearEffectRules} from '../game/loot/gearEffectRules.js';
import {SOUL} from '../game/combat/souls.js';
import {buildMoves} from '../game/entities/movesets.js';
import {encounterBalance,journeyBalance} from '../game/combat/difficulty.js';
export const STORY_STEP=1000/60;
export const STORY_MOVEMENT_INPUTS=Object.freeze(['left','right','up','down','jump','dash','hpPotion','mpPotion']);
const catalogue=createClassCatalogue();
export function createStoryPlayerRuntime({character,terrain,spawn,regionLevel,baseDamage=1,targets=()=>[],random=Math.random,meleeExecution=null}){
 const {fighter:f,kit,progress,attributes,abilities,defense}=character||{};
 if(!f||!kit||!progress||!attributes||!(abilities instanceof Set)||!['dash','slide','sidestep','guard','blink'].includes(defense)||!terrain||!Array.isArray(terrain.platforms)||!spawn||![spawn.x,spawn.y,terrain.width,terrain.height,terrain.ground].every(Number.isFinite)||spawn.x<f.w/2||spawn.x>terrain.width-f.w/2||spawn.y<0||spawn.y>terrain.height||!Number.isFinite(regionLevel)||regionLevel<1||!Number.isFinite(baseDamage)||baseDamage<=0)throw Error('trusted character, terrain and spawn required');
 Object.assign(f,{x:spawn.x,y:spawn.y,map:terrain.map,connected:true,safe:{x:spawn.x,y:spawn.y},lastDownTap:-1e9,crouching:false,dropHold:false,dropPlat:null,hang:null,climb:null,squash:0,flip:0,plunging:false,ice:0,mire:0,bonk:0});
 const moves=buildMoves(kit.gear.weapon,kit.stats),stats=()=>kit.stats;
 const melee=meleeExecution?createStoryMelee({fighter:f,kit,moves,targets,execution:meleeExecution}):null;
 const keys=melee?[...STORY_MOVEMENT_INPUTS,'attack']:STORY_MOVEMENT_INPUTS,idle=()=>Object.fromEntries(keys.map(k=>[k,false]));
 const cr=createClassRules({catalogue,progress:()=>progress,fighter:()=>f,stats,totalAttr:attributes.totalAttr,targets,random});
 const mr=createMasteryRules({type:()=>moves.type,lvl:()=>kit.stats.mastery?.L||1,fighter:()=>f});
 const skillCD=[0,0];
 const gr=createGearEffectRules({fighter:()=>f,stats,attributes:()=>progress.attrs,targets,soul:id=>SOUL[id],weaponType:()=>moves.type,dashPctMult:cr.dashPctMult,onClassDodge:cr.onClassDodge,onMasteryDodge:mr.onMasteryDodge,reduceSkillCooldowns:m=>{for(let i=0;i<skillCD.length;i++)skillCD[i]=Math.max(0,skillCD[i]*m);},random,now:()=>f.clock});
 const input={seq:-1,held:idle(),edges:idle(),tick:0,lastInputTick:0};
 function clearInput(){input.held=idle();input.edges=idle();f.guarding=false;f.wasGuarding=false;f.buffer=0;f.queued=0;}
 function submit(msg){
  if(!f.connected||f.dead||!msg||typeof msg!=='object'||Array.isArray(msg)||Object.keys(msg).some(k=>!['seq','held'].includes(k))||!Number.isSafeInteger(msg.seq)||msg.seq<0||msg.seq<=input.seq||!msg.held||typeof msg.held!=='object'||Array.isArray(msg.held)||Object.keys(msg.held).some(k=>!keys.includes(k)||typeof msg.held[k]!=='boolean'))return false;
  const next=Object.fromEntries(keys.map(k=>[k,msg.held[k]===true]));
  for(const k of keys)if(next[k]&&!input.held[k])input.edges[k]=true;
  input.seq=msg.seq;input.held=next;input.lastInputTick=input.tick;return true;
 }
 function setConnected(connected){f.connected=connected===true;clearInput();}
 function resolveDamage({damage,sourceX,element}){
  if(!Number.isFinite(damage)||damage<=0||(sourceX!==undefined&&!Number.isFinite(sourceX)))throw Error('invalid trusted hit');
  if(!f.connected||f.dead)return false;
  const before=f.hp;
  takeDamage(f,damage,sourceX,{scaleIncoming:d=>Math.max(1,Math.round(d*encounterBalance(regionLevel,f.level,baseDamage).damage*journeyBalance(progress.journey).damage)),onDodge:gr.onDodge,guardBlock:(p,d,x)=>guardBlock(p,d,x,(p,x)=>staggerParriedEnemy(p,x,targets())),soulPhase:gr.soulPhase,damageTaken:attributes.damageTaken,guardHit:gr.guardHit,wardAbsorb:cr.wardAbsorb,cheatDeath:cr.cheatDeath,poise:attributes.poise,unstoppable:mr.unstoppable,hasArmor:()=>moves.trait.armor});
  if(f.hp<before&&element)afflict(f,element);
  return false; // true is reserved for a blade clash, not a defensive parry.
 }
 function tick(dt=STORY_STEP){
  if(!Number.isFinite(dt)||Math.abs(dt-STORY_STEP)>1e-7)throw Error('invalid fixed player step');
  if(f.dead||!f.connected)return;
  input.tick++;if(input.tick-input.lastInputTick>30)clearInput();
  for(const [key,kind] of [['hpPotion','hp'],['mpPotion','mp']])if(input.edges[key])consumePotion(f,kind);
  f.animT++;tickDefenseTimers(f,dt);tickResources(f,dt);
  if(f.coyote>0)f.coyote-=dt;if(f.jumpBuf>0)f.jumpBuf-=dt;
  f.clock+=dt;if(f.flip>0)f.flip=Math.max(0,f.flip-dt/380);f.squash*=.78;
  stepStatus(f,dt,{clearInput:()=>{input.edges=idle();}});
  const petrified=!!f.stonePose&&!f.stonePose.done;
  if(petrified){f.vx=0;f.atk=null;f.atkBox=null;f.buffer=0;f.queued=0;f.jumpBuf=0;f.guarding=false;f.coyote=0;input.edges=idle();}
  const ok=!(f.stunT>0)&&!petrified,h=input.held,e=input.edges;input.edges=idle();
  if(e.jump)f.jumpBuf=130;
  melee?.upkeep(dt,h,e,ok);
  const moved=stepPlayerMotion(f,dt,{kit,moves,abilities,defense,cdMult:gr.dashCDMult(),platforms:terrain.platforms,width:terrain.width,height:terrain.height,ground:terrain.ground,ok,left:ok&&h.left,right:ok&&h.right,down:ok&&h.down,jumpHeld:ok&&h.jump,dashHeld:h.dash,dashTap:e.dash,downTap:e.down,upTap:e.up,onPit:damage=>resolveDamage({damage}),attackFrame:(down,ok)=>melee?.advance(dt,h,down,ok),onPlungeLand:()=>melee?.plungeLand()});
  if(moved){if(melee)melee.finishPose();else if(!f.onGround)f.crouching=false;}
 }
 function tickEffects(dt=STORY_STEP){if(!f.connected||f.dead)return;gr.tickGearEffects(dt);cr.tickClass(dt);gr.tickRecovery(dt);for(let i=0;i<skillCD.length;i++)skillCD[i]=Math.max(0,skillCD[i]-dt);}
 return {fighter:f,moves,input,submit,resolveMelee:()=>melee?.resolve()??false,clearInput,setConnected,tick,tickEffects,resolveDamage,gearEffects:gr.effects,classEffects:cr.fx,masteryEffects:mr.fx};
}
