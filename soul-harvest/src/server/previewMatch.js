// Preview-only authoritative vertical slice. No production rewards or progression.
// Uses original shared movement/defense and all nine legendary rule modules.
import {stepRun,stepJump,stepGravity,integrateMovement,finishLanding} from '../game/combat/movementRules.js';
import {stepDefense,stepDash,guardBlock} from '../game/combat/defenseRules.js';
import {takeDamage,tickDefenseTimers,tickResources,stepStatus} from '../game/combat/hitRules.js';
import {stepTargetEffects} from '../game/loot/gearEffectRules.js';
import {contact,wallContact} from '../game/loot/soulCombatChecks.js';
import {createGraveCast,stepGraveCast} from '../game/combat/graveRules.js';
import {createRotCast,stepRotCast} from '../game/combat/rotRules.js';
import {createStormCast,stepStormCast} from '../game/combat/stormRules.js';
import {createRimeCast,stepRimeCast} from '../game/combat/rimeRules.js';
import {createSunCast,stepSunCast} from '../game/combat/sunRules.js';
import {createVoidCast,stepVoidCast} from '../game/combat/voidRules.js';
import {createAshCast,stepAshCast,refreshAshBurn} from '../game/combat/ashRules.js';
import {createBloodCast,stepBloodCast} from '../game/combat/bloodRules.js';
import {createThornCast,stepThornCast} from '../game/combat/thornRules.js';
export const SLICE_VERSION='legendary-preview-v1';
export const STEP_MS=1000/60,ARENA_W=600,FLOOR_Y=300;
export const PROFILES=Object.freeze(Object.fromEntries(Object.entries({grave:[26,7000],rot:[29,6500],storm:[30,6500],rime:[30,6500],sun:[31,6500],void:[34,7000],ash:[30,6500],blood:[32,6500],thorn:[30,6500]}).map(([id,[damage,cd]])=>[id,Object.freeze({damage,cd,mp:30})])));
export const DEFENSES=Object.freeze(['dash','guard','slide','sidestep','blink']);
const KEYS=['left','right','up','down','jump','defense','cast'];
const idle=()=>Object.fromEntries(KEYS.map(k=>[k,false]));
const terrain=[{kind:'solid',wx:0,y:FLOOR_Y,w:ARENA_W,h:100}];
const abilities=new Set();
const kit={stats:{speed:0},ids:{}},moves={trait:{}};
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
function fighter(id,build){
 const f={id,skill:build.skill,defense:build.defense,x:id===0?200:400,y:FLOOR_Y-18,w:22,h:36,vx:0,vy:0,dir:id===0?1:-1,onGround:true,hp:120,maxHp:120,mp:60,maxMp:60,dead:false,clock:0,animT:0,iframes:0,dodgeT:0,dashCD:0,dashT:0,guardStart:-1e9,airJumps:1,airDash:true,coyote:100,jumpBuf:0,wallKick:0,squash:0,stunT:0,chillT:0,frozen:0,root:0,skillCD:0,seq:-1,input:idle(),edges:idle(),lastInputTick:0};
 return attachPosition(f);
}
// Restore the non-enumerable alias after a durable JSON checkpoint.
function attachPosition(f){Object.defineProperty(f,'wx',{get(){return this.x;},set(v){this.x=v;},configurable:true});return f;}
export function restorePreviewMatch(saved){
 if(!saved||!Array.isArray(saved.fighters)||saved.fighters.length!==2||!Number.isSafeInteger(saved.tick))throw Error('invalid checkpoint');
 const m=JSON.parse(JSON.stringify(saved));
 for(const f of m.fighters){validateBuild({skill:f.skill,defense:f.defense});attachPosition(f);f.input=idle();f.edges=idle();}
 return m;
}
export function validateBuild(build){
 if(!build||typeof build!=='object'||Array.isArray(build)||Object.keys(build).some(k=>!['skill','defense'].includes(k))||!Object.hasOwn(PROFILES,build.skill)||!DEFENSES.includes(build.defense))throw Error('invalid build');
 return {skill:build.skill,defense:build.defense};
}
export function createPreviewMatch(builds){
 if(!Array.isArray(builds)||builds.length!==2)throw Error('two builds required');
 return {tick:0,fighters:builds.map((b,i)=>fighter(i,validateBuild(b))),effects:[],events:[],result:null};
}
export function submitInput(m,id,msg){
 const f=m.fighters[id];
 if(!f||m.result||!msg||typeof msg!=='object'||Array.isArray(msg)||Object.keys(msg).some(k=>!['seq','held'].includes(k))||!Number.isSafeInteger(msg.seq)||msg.seq<=f.seq||msg.seq<0||!msg.held||typeof msg.held!=='object'||Array.isArray(msg.held)||Object.keys(msg.held).some(k=>!KEYS.includes(k)||typeof msg.held[k]!=='boolean'))return false;
 const next=Object.fromEntries(KEYS.map(k=>[k,msg.held[k]===true]));
 for(const k of KEYS)if(next[k]&&!f.input[k])f.edges[k]=true;
 f.input=next;f.seq=msg.seq;f.lastInputTick=m.tick;
 return true;
}
export function clearInput(m,id){const f=m.fighters[id];if(f){f.input=idle();f.edges=idle();}}
const emit=(m,event)=>m.events.push({tick:m.tick,...event});
const locked=f=>f.dead||f.frozen>0||f.stunT>0;
function resolveHit(m,source,target,raw,origin=source.x){
 if(target.dead||target.dodgeT>0||target.iframes>0)return {damage:0,guarded:false};
 let d=raw,guarded=false;
 const g=guardBlock(target,d,origin);
 if(g>=0){guarded=true;d=g;if(!d){emit(m,{kind:'parry',target:target.id});return {damage:0,guarded:true};}}
 if(target.frozen>0)d=Math.floor(d*1.4);
 const before=target.hp;
 // Preview multihit policy: use original HP/death rule, omit story enemy knockback
 // and long post-hit immunity. Each shared cast owns its individual hit windows.
 takeDamage(target,d,undefined);
 if(before>target.hp)target.iframes=0;
 const damage=before-target.hp;
 if(damage>0)emit(m,{kind:'hit',source:source.id,target:target.id,skill:source.skill,damage,guarded});
 return {damage,guarded};
}
function startCast(m,f,target){
 if(locked(f)||f.skillCD>0||f.mp<30||f.guarding)return;
 const total=PROFILES[f.skill].damage,base={casterX:f.x,casterY:f.y,targetX:target.x,minX:24,maxX:576,total,groundY:()=>FLOOR_Y};
 let state;
 switch(f.skill){
  case 'grave':state=createGraveCast(total);break;
  case 'rot':state=createRotCast(base);break;
  case 'storm':state=createStormCast(base);break;
  case 'rime':state=createRimeCast(base);break;
  case 'sun':state=createSunCast({...base,dir:f.dir,slope:f.input.up?-220/300:0});break;
  case 'void':state=createVoidCast(base);break;
  case 'ash':state=createAshCast({x:f.x,y:f.y,dir:f.dir,total,aimUp:f.input.up});break;
  case 'blood':state=createBloodCast({dir:f.dir,total});break;
  case 'thorn':state=createThornCast({x:f.x,footY:f.y+f.h/2,dir:f.dir,minX:24,maxX:576,total,surface:()=>FLOOR_Y});break;
 }
 f.mp-=PROFILES[f.skill].mp;f.skillCD=PROFILES[f.skill].cd;
 m.effects.push({owner:f.id,skill:f.skill,state});
 emit(m,{kind:'cast',source:f.id,skill:f.skill});
}
function advanceEffect(m,e){
 const f=m.fighters[e.owner],t=m.fighters[1-e.owner],s=e.state,targets=[t],dt=STEP_MS;
 const active=()=>!f.dead&&!m.result,hit=(victim,d)=>resolveHit(m,f,victim,d,s.x??s.x0??f.x);
 const phase=p=>emit(m,{kind:'phase',source:f.id,skill:e.skill,x:p.x??s.x??f.x,y:p.y??s.y??f.y});
 const hooks={active,hit,onPhase:phase,onPulse:phase,onStrike:phase,onSlash:phase,onErupt:phase,onCollapse:phase};
 switch(e.skill){
  case 'grave':return stepGraveCast(s,dt,f,targets,{...hooks,canCast:()=>active()&&!locked(f)});
  case 'rot':return stepRotCast(s,dt,targets,{...hooks,heightAboveGround:v=>FLOOR_Y-(v.y+v.h/2),poison:(v,ms)=>{v.poison={t:ms,d:1,k:v.poison?.k||0,n:1};}});
  case 'storm':return stepStormCast(s,dt,targets,hooks);
  case 'rime':return stepRimeCast(s,dt,targets,{...hooks,heightAboveGround:v=>FLOOR_Y-(v.y+v.h/2),freeze:(v,ms)=>{v.frozen=Math.max(v.frozen,ms);},thaw:v=>{v.frozen=0;}});
  case 'sun':return stepSunCast(s,dt,targets,hooks);
  case 'void':return stepVoidCast(s,dt,targets,{...hooks,eligible:v=>!v.dead&&v.dodgeT<=0&&v.iframes<=0,guarded:v=>v.guarding,move:(v,dx)=>{v.x=clamp(v.x+dx,v.w/2,ARENA_W-v.w/2);}});
  case 'ash':return stepAshCast(s,dt,targets,{...hooks,wall:(ax,ay,bx,by)=>wallContact(terrain,ax,ay,bx,by),contact:(v,ax,ay,bx,by)=>contact(ax,ay,bx,by,v.x-v.w/2-7,v.y-v.h/2-7,v.x+v.w/2+7,v.y+v.h/2+7),burn:(v,ms)=>{v.burn=refreshAshBurn(v.burn,ms,1);}});
  case 'blood':return stepBloodCast(s,dt,f,targets,{...hooks,active:()=>active()&&!locked(f),clearPath:(ax,ay,bx,by)=>wallContact(terrain,ax,ay,bx,by)>1});
  case 'thorn':return stepThornCast(s,dt,targets,{...hooks,feet:v=>v.y+v.h/2,root:(v,ms)=>{v.root=Math.max(v.root,ms);}});
 }
 return false;
}
// Resolve each player's outgoing casts against the same post-movement state.
// Within one player's casts, preserve chronological ordering, guard consumption,
// actual HP removed and status interactions. Across players, apply results together.
function resolveCombatFrame(m){
 if(!m.effects.length)return;
 const before=m.fighters;
 const branches=[0,1].map(owner=>{
  const fighters=before.map(f=>attachPosition(JSON.parse(JSON.stringify(f))));
  const branch={...m,fighters,events:[]};
  const effects=m.effects.filter(e=>e.owner===owner).filter(e=>advanceEffect(branch,e));
  return {fighters,effects,events:branch.events};
 });
 for(let id=0;id<2;id++){
  const incoming=branches[1-id].fighters[id],outgoing=branches[id].fighters[id];
  const healing=Math.max(0,outgoing.hp-before[id].hp);
  // Lethal incoming damage wins over healing; a dead fighter cannot resurrect.
  if(!incoming.dead)incoming.hp=Math.min(incoming.maxHp,incoming.hp+healing);
  Object.assign(before[id],incoming);
 }
 m.effects=branches.flatMap(b=>b.effects);
 m.events.push(...branches.flatMap(b=>b.events));
}
export function tickMatch(m){
 if(m.result)return;
 m.tick++;m.events=[];
 for(const f of m.fighters){
  if(f.dead)continue;
  f.clock+=STEP_MS;f.animT++;
  if(m.tick-f.lastInputTick>30)clearInput(m,f.id);
  tickDefenseTimers(f,STEP_MS);tickResources(f,STEP_MS);stepStatus(f,STEP_MS,{clearInput:()=>clearInput(m,f.id)});
  f.skillCD=Math.max(0,f.skillCD-STEP_MS);f.frozen=Math.max(0,f.frozen-STEP_MS);f.root=Math.max(0,f.root-STEP_MS);
  f.coyote=Math.max(0,f.coyote-STEP_MS);f.jumpBuf=Math.max(0,f.jumpBuf-STEP_MS);
  const i=f.input,edge=f.edges,ok=!locked(f),mobile=ok&&f.root<=0;
  const left=mobile&&i.left,right=mobile&&i.right;
  if(left!==right&&!f.dashing)f.dir=left?-1:1;
  f.crouching=mobile&&i.down&&f.onGround;
  if(edge.jump&&mobile)f.jumpBuf=100;
  stepDefense(f,STEP_MS,f.defense,0,1,ok,ok&&i.defense,mobile&&edge.defense,left,right,terrain);
  if(f.dashing&&mobile)stepDash(f,STEP_MS);
  else{if(!mobile){f.dashing=false;f.vx=0;}stepRun(f,STEP_MS,left,right,kit,moves,0);stepJump(f,!mobile,left,right,abilities);}
  stepGravity(f,STEP_MS,mobile&&i.jump,i.down,abilities);
  const r=integrateMovement(f,terrain,ARENA_W,i.down);
  finishLanding(f,terrain,ARENA_W,400,FLOOR_Y,r.wasGround,r.fallV);
 }
 // Collect casts for both seats before resolving effects. No client clock/damage.
 for(const f of m.fighters){if(f.edges.cast)startCast(m,f,m.fighters[1-f.id]);f.edges=idle();}
 resolveCombatFrame(m);
 // Use existing shared DOT clock, one advancement per fighter. Preview DOT uses
 // one damage per existing 500ms tick; competitive DOT balance is not final.
 for(const f of m.fighters){if(f.dead)continue;f.hit=d=>{takeDamage(f,d,undefined);f.iframes=0;};stepTargetEffects([f],STEP_MS);delete f.hit;}
 if(m.fighters.some(f=>f.dead)||m.tick>=60*180){
  const [a,b]=m.fighters;m.result={winner:a.hp===b.hp?null:a.hp>b.hp?0:1,reason:a.dead||b.dead?'knockout':'timeout',tick:m.tick};
 }
}
export function snapshot(m){
 return {version:SLICE_VERSION,tick:m.tick,fighters:m.fighters.map(f=>({id:f.id,skill:f.skill,defense:f.defense,x:f.x,y:f.y,dir:f.dir,hp:f.hp,maxHp:f.maxHp,mp:f.mp,maxMp:f.maxMp,seq:f.seq,skillCD:f.skillCD,dodgeT:f.dodgeT,guarding:!!f.guarding,frozen:f.frozen,root:f.root,dead:f.dead})),effects:m.effects.map(e=>({owner:e.owner,skill:e.skill,state:JSON.parse(JSON.stringify(e.state))})),events:m.events.map(e=>({...e})),result:m.result&&{...m.result}};
}
