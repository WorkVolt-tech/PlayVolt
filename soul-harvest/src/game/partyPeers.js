import {resolveLoadout,restAngle} from './gear.js';
import {drawHero} from './hero.js';
import {S,cam,ctx,VW,VH} from './core/state.js';
import {player} from './entities/player.js';
import {world} from './world/world.js';
const peers=new Map();
export function partyPose(){
 if(world.mapId==='practice_lab'||!world.mapId||!world.prog||!S.kit?.look)return null;
 const k=S.kit,l=k.look,g=k.ids;
 return {map:world.mapId,x:Math.round(player.x),y:Math.round(player.y),dir:player.dir,ground:!!player.onGround,moving:Math.abs(player.vx)>.8,dash:!!player.dashing,dead:!!player.dead,body:l.body,skin:l.skin,hairStyle:l.hairStyle,hairColor:l.hairColor,eyes:l.eyes,weapon:g.weapon,head:g.head,chest:g.chest,cloak:g.cloak,hands:g.hands,feet:g.feet,evolution:world.prog.evolution||null};
}
export function setPartyPeers(rows){
 const now=performance.now(),seen=new Set();
 for(const r of rows){const p=r.pose;if(!p||!Number.isFinite(p.x)||!Number.isFinite(p.y)||p.map!==world.mapId)continue;seen.add(r.id);const old=peers.get(r.id);const same=old?.pose.map===p.map;const kit=resolveLoadout({look:{body:p.body,skin:p.skin,hairStyle:p.hairStyle,hairColor:p.hairColor,eyes:p.eyes},gear:Object.fromEntries(['weapon','head','chest','cloak','hands','feet'].map(k=>[k,p[k]]))});if(p.evolution)kit.evolution={id:p.evolution,col:({light:'#ffe6a0',dark:'#ce8cff',neutral:'#9ae6dd'})[p.evolution]};peers.set(r.id,{name:r.name,pose:p,kit,x:same?old.x:p.x,y:same?old.y:p.y,seen:now});}
 for(const id of peers.keys())if(!seen.has(id))peers.delete(id);
}
export function drawPartyPeers(){
 const now=performance.now();
 for(const [id,r] of peers){if(now-r.seen>2500){peers.delete(id);continue;}const p=r.pose;if(p.map!==world.mapId||p.dead)continue;r.x+=(p.x-r.x)*.18;r.y+=(p.y-r.y)*.18;const x=r.x-cam.x,y=r.y-cam.y;if(x< -80||x>VW+80||y< -80||y>VH+80)continue;
 const phase=now*.012,pose={dir:p.dir,onGround:p.ground,vx:p.moving?2:0,dashing:p.dash,runPhase:phase,animT:now/16,squash:0,lean:0,flip:0,crouchAmt:0,atk:null,swordAngle:()=>restAngle(r.kit.gear.weapon.type,p.moving,phase)};
 ctx.save();try{drawHero(ctx,x,y,pose,r.kit);ctx.font='bold 10px sans-serif';ctx.textAlign='center';ctx.lineWidth=3;ctx.strokeStyle='#151024';ctx.strokeText(r.name,x,y-43);ctx.fillStyle='#8de5e0';ctx.fillText(r.name,x,y-43);}catch{ /* malformed appearance must never interrupt the local simulation */ }finally{ctx.restore();}
 }
}
