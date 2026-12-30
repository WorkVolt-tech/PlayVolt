// First cooperative authority slice: fixed, reward-free encounter. The browser sends
// held inputs only. Server owns positions, attack windows, enemy AI and HP.
// Uses the story's shared movement, blade and defensive rules.
import {stepRun,stepJump,stepGravity,integrateMovement,finishLanding} from '../game/combat/movementRules.js';
import {stepDefense,stepDash,guardBlock} from '../game/combat/defenseRules.js';
import {takeDamage,tickDefenseTimers,tickResources} from '../game/combat/hitRules.js';
import {sweep,ptsHitRect} from '../game/combat/blade.js';
export const COOP_VERSION='coop-authority-v1',STEP_MS=1000/60;
const WIDTH=720,FLOOR=300,terrain=[{kind:'solid',wx:0,y:FLOOR,w:WIDTH,h:100}],abilities=new Set(),kit={stats:{speed:0},ids:{}},moves={trait:{}};
const KEYS=['left','right','up','down','jump','defense','attack'];
const idle=()=>Object.fromEntries(KEYS.map(k=>[k,false]));
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const DEFENSES=['dash','guard','slide','sidestep','blink'];
export function validateCoopBuild(b){if(!b||typeof b!=='object'||Array.isArray(b)||Object.keys(b).some(k=>k!=='defense')||!DEFENSES.includes(b.defense))throw Error('invalid build');return {defense:b.defense};}
function fighter(id,b){return {id,defense:b.defense,x:90+id*40,y:FLOOR-18,w:22,h:36,vx:0,vy:0,dir:1,onGround:true,hp:120,maxHp:120,mp:60,maxMp:60,dead:false,clock:0,animT:0,iframes:0,dodgeT:0,dashCD:0,dashT:0,guardStart:-1e9,airJumps:1,airDash:true,coyote:100,jumpBuf:0,wallKick:0,squash:0,stunT:0,chillT:0,frozen:0,root:0,seq:-1,input:idle(),edges:idle(),lastInputTick:0,attack:null};}
export function createCoopMatch(builds){
 if(!Array.isArray(builds)||builds.length<1||builds.length>4)throw Error('one to four builds required');
 const n=builds.length;
 return {version:COOP_VERSION,tick:0,fighters:builds.map((b,i)=>fighter(i,validateCoopBuild(b))),enemies:[{id:'sentinel',x:470,y:FLOOR-24,w:34,h:48,hp:160+60*(n-1),maxHp:160+60*(n-1),dir:-1,state:'chase',phaseTick:0,phase:1,dead:false}],events:[],result:null};
}
export function clearCoopInput(m,id){const f=m.fighters[id];if(f){f.input=idle();f.edges=idle();}}
export function submitCoopInput(m,id,msg){
 const f=m.fighters[id];
 if(!f||f.dead||m.result||!msg||typeof msg!=='object'||Array.isArray(msg)||Object.keys(msg).some(k=>!['seq','held'].includes(k))||!Number.isSafeInteger(msg.seq)||msg.seq<0||msg.seq<=f.seq||!msg.held||typeof msg.held!=='object'||Array.isArray(msg.held)||Object.keys(msg.held).some(k=>!KEYS.includes(k)||typeof msg.held[k]!=='boolean'))return false;
 const next=Object.fromEntries(KEYS.map(k=>[k,msg.held[k]===true]));for(const k of KEYS)if(next[k]&&!f.input[k])f.edges[k]=true;f.input=next;f.seq=msg.seq;f.lastInputTick=m.tick;return true;
}
function move(m,f){
 if(f.dead)return;
 if(m.tick-f.lastInputTick>30)clearCoopInput(m,f.id);
 f.clock+=STEP_MS;f.animT++;tickDefenseTimers(f,STEP_MS);tickResources(f,STEP_MS);
 f.coyote=Math.max(0,f.coyote-STEP_MS);f.jumpBuf=Math.max(0,f.jumpBuf-STEP_MS);
 const i=f.input,e=f.edges,left=i.left,right=i.right;if(left!==right&&!f.dashing&&!f.attack)f.dir=left?-1:1;
 f.crouching=i.down&&f.onGround;if(e.jump)f.jumpBuf=100;
 stepDefense(f,STEP_MS,f.defense,0,1,true,i.defense,e.defense,left,right,terrain);
 if(f.dashing){f.attack=null;stepDash(f,STEP_MS);}else{
  stepRun(f,STEP_MS,left,right,kit,moves,0);stepJump(f,false,left,right,abilities);
 }
 stepGravity(f,STEP_MS,i.jump,i.down,abilities);const r=integrateMovement(f,terrain,WIDTH,i.down);finishLanding(f,terrain,WIDTH,400,FLOOR,r.wasGround,r.fallV);
 if(e.attack&&!f.attack&&!f.dashing&&!f.guarding)f.attack={start:m.tick,dir:f.dir,hit:[]};
 f.edges=idle();
}
function swingHits(m){
 const hits=[];
 for(const f of m.fighters){const a=f.attack;if(f.dead||!a)continue;const age=m.tick-a.start;
  if(age>=26){f.attack=null;continue;}if(age<6||age>15)continue;
  const angle=t=>-1.25+2.5*clamp((t-6)/9,0,1);
  const pts=sweep({x:f.x-f.vx,y:f.y-f.vy-7,a:angle(age-1),ext:0},{x:f.x,y:f.y-7,a:angle(age),ext:0},{dir:a.dir,arm:12,r0:0,r1:35,hook:0});
  for(const e of m.enemies)if(!e.dead&&!a.hit.includes(e.id)&&ptsHitRect(pts,e.x,e.y,e.w,e.h)){
   a.hit.push(e.id);hits.push({f,e,damage:18});
  }
 }
 // Collect all hits before committing damage so simultaneous hits are deterministic.
 for(const h of hits){const d=Math.min(h.e.hp,h.damage);if(d<=0)continue;h.e.hp-=d;m.events.push({kind:'hit',source:h.f.id,target:h.e.id,damage:d});if(!h.e.hp){h.e.dead=true;h.e.state='dead';m.events.push({kind:'defeat',target:h.e.id});}}
}
function enemyStep(m,e){
 if(e.dead)return;
 const phase=e.hp<=e.maxHp*.25?3:e.hp<e.maxHp*.5?2:1;
 if(phase!==e.phase){e.phase=phase;m.events.push({kind:'phase',target:e.id,phase});}
 const targets=m.fighters.filter(f=>!f.dead).sort((a,b)=>Math.hypot(a.x-e.x,a.y-e.y)-Math.hypot(b.x-e.x,b.y-e.y)||a.id-b.id);
 const target=targets[0];if(!target)return;
 e.phaseTick++;
 if(e.state==='chase'){
  e.dir=target.x<e.x?-1:1;
  if(Math.abs(target.x-e.x)<64&&Math.abs(target.y-e.y)<55){e.state='windup';e.phaseTick=0;}
  else e.x=clamp(e.x+e.dir*(1.35+.25*e.phase),e.w/2,WIDTH-e.w/2);
 }else if(e.state==='windup'&&e.phaseTick>=Math.max(18,36-4*e.phase)){
  e.state='active';e.phaseTick=0;
  for(const f of targets){const dx=(f.x-e.x)*e.dir;if(dx<-10||dx>76||Math.abs(f.y-e.y)>50)continue;
   const hp=f.hp;takeDamage(f,8+3*e.phase,e.x,{guardBlock:(p,d,x)=>guardBlock(p,d,x)});
   if(hp>f.hp)m.events.push({kind:'enemyHit',source:e.id,target:f.id,damage:hp-f.hp});
  }
 }else if(e.state==='active'&&e.phaseTick>=8){e.state='recover';e.phaseTick=0;}
 else if(e.state==='recover'&&e.phaseTick>=36){e.state='chase';e.phaseTick=0;}
}
export function tickCoopMatch(m){
 if(m.result)return;
 m.tick++;m.events=[];for(const f of m.fighters)move(m,f);swingHits(m);for(const e of m.enemies)enemyStep(m,e);
 if(m.enemies.every(e=>e.dead))m.result={reason:'victory',tick:m.tick};
 else if(m.fighters.every(f=>f.dead))m.result={reason:'defeat',tick:m.tick};
 else if(m.tick>=60*180)m.result={reason:'timeout',tick:m.tick};
}
export function coopSnapshot(m){return {version:COOP_VERSION,tick:m.tick,fighters:m.fighters.map(({input,edges,lastInputTick,...f})=>JSON.parse(JSON.stringify(f))),enemies:m.enemies.map(e=>({...e})),events:m.events.map(e=>({...e})),result:m.result&&{...m.result}};}
export function restoreCoopMatch(saved){
 if(saved?.version!==COOP_VERSION||!Number.isSafeInteger(saved.tick)||!Array.isArray(saved.fighters)||!Array.isArray(saved.enemies)||saved.fighters.length<1||saved.fighters.length>4)throw Error('invalid checkpoint');
 const m=JSON.parse(JSON.stringify(saved));for(const f of m.fighters){clearCoopInput(m,f.id);f.attack=null;}return m;
}
