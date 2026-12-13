// Opt-in shared HP experiment. Never grants story rewards for server deaths.
import {S} from './core/state.js';
import {game} from './game.js';
import {world} from './world/world.js';
let context=null,queue=[],serial=0;
const states=new Set(['chase','windup','active','recover']);
const finite=(v,f=0)=>Number.isFinite(v)?v:f;
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,finite(v,lo)));
export const sharedPreview=()=>new URLSearchParams(location.search).get('sharedCombat')==='1';
export function resetShared(){context=null;queue=[];serial++;}
export function beginShared(party,map){if(context?.party!==party||context?.map!==map){resetShared();context={party,map,ready:false};}return serial;}
export function sharedBatch(){return {seeds:game.enemies.filter(e=>e.partyKey&&!e.dead).slice(0,100).map(e=>({key:e.partyKey,hp:e.sharedBaseHp||e.maxHp,x:e.wx,y:e.y,pose:{dir:e.dir,state:e.state,stateT:e.stateT,animT:e.animT,hidden:!!e.hidden,ground:!!e.onGround,attack:Object.keys(e.type.attacks||{}).find(k=>e.type.attacks[k]===e.atk?.original)||null,windup:e.atk?.windup,active:e.atk?.active,recover:e.atk?.recover,heavy:!!e.atk?.heavy,swing:!!e.atk?.swing,pose:e.atk?.pose||null}})),hits:queue.slice(0,100)};}
export function applyShared(data,token,hits){
 if(token!==serial||!context||data?.party!==context.party||world.mapId!==context.map)return false;
 const sent=new Set(hits.map(h=>h.id));queue=queue.filter(h=>!sent.has(h.id));
 const rows=new Map((data.enemies||[]).map(r=>[r.key,r]));context.ready=true;context.leader=!!data.leader;context.last=performance.now();
 for(const e of game.enemies){const r=rows.get(e.partyKey);if(!r)continue;
  e.sharedBaseHp??=e.maxHp;e.sharedManaged=true;e.maxHp=r.maxHp;e.hp=r.hp;
  if(!data.leader&&!e.dead){
   const p=r.pose||{},state=states.has(p.state)?p.state:'chase',base=typeof p.attack==='string'&&Object.hasOwn(e.type.attacks||{},p.attack)?e.type.attacks[p.attack]:null;
   e.remotePose={x:finite(r.x,e.wx),y:finite(r.y,e.y),dir:p.dir===-1?-1:1,state,stateT:clamp(p.stateT,0,10000),animT:clamp(p.animT,0,1e9),hidden:!!p.hidden,ground:!!p.ground,
     atk:state==='chase'?null:{...(base||{}),windup:clamp(p.windup,100,10000),active:clamp(p.active,1,10000),recover:clamp(p.recover,1,10000),heavy:!!p.heavy,swing:!!p.swing,pose:typeof p.pose==='string'?p.pose:null}};
  }else if(data.leader&&e.remotePose){e.remotePose=null;e.atk=null;e.state='chase';e.stateT=0;e.hidden=false;e.cool=600;}
  if(r.hp===0&&!e.dead){e.dead=true;e.deathT=50;e.bossRecorded=true;if(e.bossDef)context.deadBoss=e.bossDef.flag;}
 }
 return true;
}
export function interceptSharedHit(e,d){
 if(!sharedPreview()||S.mode!=='world'||!context||world.mapId!==context.map||!e.partyKey)return false;
 if(context.ready&&e.sharedManaged&&Number.isFinite(d)&&d>0&&queue.length<1000)queue.push({id:crypto.randomUUID(),key:e.partyKey,damage:Math.min(10000,Math.max(1,Math.round(d)))});
 return true;
}
export function sharedRespawnBlocked(e){return sharedPreview()&&!!context&&world.mapId===context.map&&!!e?.sharedManaged;}
export function sharedBossBlocked(flag){return sharedPreview()&&!!context&&world.mapId===context.map&&context.deadBoss===flag;}

export function sharedFollower(e){return sharedPreview()&&S.mode==='world'&&context?.map===world.mapId&&context.ready&&!context.leader&&!!e?.sharedManaged;}
export function updateSharedReplica(e,dt){
 if(!sharedFollower(e)||e.dead)return false;
 const p=e.remotePose;e.blade=null;if(!p)return true;
 const k=Math.min(1,dt/65);e.wx+=(p.x-e.wx)*k;e.y+=(p.y-e.y)*k;e.dir=p.dir;e.state=p.state;e.atk=p.atk;e.hidden=p.hidden;e.onGround=p.ground;e.vx=0;e.vy=0;
 e.stateT=p.stateT;e.animT=p.animT;e.hitFlash=Math.max(0,(e.hitFlash||0)-dt);
 return true;
}
