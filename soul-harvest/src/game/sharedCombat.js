// Opt-in shared HP experiment. Never grants story rewards for server deaths.
import {S} from './core/state.js';
import {game} from './game.js';
import {world} from './world/world.js';
let context=null,queue=[],serial=0;
export const sharedPreview=()=>new URLSearchParams(location.search).get('sharedCombat')==='1';
export function resetShared(){context=null;queue=[];serial++;}
export function beginShared(party,map){if(context?.party!==party||context?.map!==map){resetShared();context={party,map,ready:false};}return serial;}
export function sharedBatch(){return {seeds:game.enemies.filter(e=>e.partyKey&&!e.dead).slice(0,100).map(e=>({key:e.partyKey,hp:e.sharedBaseHp||e.maxHp,x:e.wx,y:e.y})),hits:queue.slice(0,100)};}
export function applyShared(data,token,hits){
 if(token!==serial||!context||data?.party!==context.party||world.mapId!==context.map)return false;
 const sent=new Set(hits.map(h=>h.id));queue=queue.filter(h=>!sent.has(h.id));
 const rows=new Map((data.enemies||[]).map(r=>[r.key,r]));context.ready=true;
 for(const e of game.enemies){const r=rows.get(e.partyKey);if(!r)continue;
  e.sharedBaseHp??=e.maxHp;e.sharedManaged=true;e.maxHp=r.maxHp;e.hp=r.hp;
  if(!data.leader&&!e.dead){e.wx=r.x;e.y=r.y;}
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
