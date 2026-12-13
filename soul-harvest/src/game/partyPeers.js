import {resolveLoadout,restAngle} from './gear.js';
import {drawHero} from './hero.js';
import {S,cam,ctx,VW,VH} from './core/state.js';
import {player} from './entities/player.js';
import {addPart} from './core/util.js';
import {world} from './world/world.js';
const peers=new Map();
export function partyPose(){
 if(world.mapId==='practice_lab'||!world.mapId||!world.prog||!S.kit?.look)return null;
 const k=S.kit,l=k.look,g=k.ids;
 return {map:world.mapId,x:Math.round(player.x*10)/10,y:Math.round(player.y*10)/10,vx:player.vx,vy:player.vy,glide:!!player.gliding,plunge:!!player.plunging,guard:!!player.guarding,wraith:!!player.wraith,hang:!!player.hang,cling:!!player.cling,crouch:player.crouchAmt||0,lean:player.lean||0,flip:player.flip||0,angle:player.swordAngle(),cast:player.castT||0,dir:player.dir,ground:!!player.onGround,moving:Math.abs(player.vx)>.8,dash:!!player.dashing,dead:!!player.dead,body:l.body,skin:l.skin,hairStyle:l.hairStyle,hairColor:l.hairColor,eyes:l.eyes,weapon:g.weapon,head:g.head,chest:g.chest,cloak:g.cloak,hands:g.hands,feet:g.feet,evolution:world.prog.evolution||null};
}
export function setPartyPeers(rows){
 const now=performance.now(),seen=new Set();
 for(const r of rows){const p=r.pose;if(!p||!Number.isFinite(p.x)||!Number.isFinite(p.y)||p.map!==world.mapId)continue;seen.add(r.id);const old=peers.get(r.id);const same=old?.pose.map===p.map;const appearance=JSON.stringify([p.body,p.skin,p.hairStyle,p.hairColor,p.eyes,p.weapon,p.head,p.chest,p.cloak,p.hands,p.feet,p.evolution]);const kit=old?.appearance===appearance?old.kit:resolveLoadout({look:{body:p.body,skin:p.skin,hairStyle:p.hairStyle,hairColor:p.hairColor,eyes:p.eyes},gear:Object.fromEntries(['weapon','head','chest','cloak','hands','feet'].map(k=>[k,p[k]]))});if(p.evolution)kit.evolution={id:p.evolution,col:({light:'#ffe6a0',dark:'#ce8cff',neutral:'#9ae6dd'})[p.evolution]};const changed=!same||p.x!==old.pose.x||p.y!==old.pose.y||p.moving!==old.pose.moving||p.ground!==old.pose.ground;const snap=!same||Math.hypot(p.x-old.x,p.y-old.y)>160;peers.set(r.id,{name:r.name,pose:p,kit,appearance,x:snap?p.x:old.x,y:snap?p.y:old.y,seen:now,sample:changed?now:old.sample,frame:same?old.frame:now,fx:same?old.fx:0,ghosts:same?old.ghosts:[]});}
 for(const id of peers.keys())if(!seen.has(id))peers.delete(id);
}
export function drawPartyPeers(){
 const now=performance.now();
 for(const [id,r] of peers){if(now-r.seen>2500){peers.delete(id);continue;}const p=r.pose;if(p.map!==world.mapId||p.dead)continue;const dt=Math.min(50,Math.max(0,now-r.frame));r.frame=now;const age=Math.min(85,Math.max(0,now-r.sample));const vx=Number.isFinite(p.vx)?Math.max(-25,Math.min(25,p.vx)):0,vy=Number.isFinite(p.vy)?Math.max(-25,Math.min(25,p.vy)):0;const k=1-Math.exp(-dt/22);r.x+=(p.x+(p.moving||p.dash?vx*age/16.67:0)-r.x)*k;r.y+=(p.y+(p.ground?0:vy*age/16.67)-r.y)*k;const x=r.x-cam.x,y=r.y-cam.y;if(x< -80||x>VW+80||y< -80||y>VH+80)continue;
 const phase=now*.012,pose={dir:p.dir===-1?-1:1,onGround:p.ground,vx:Number.isFinite(p.vx)?vx:p.moving?2:0,vy,dashing:p.dash,gliding:p.glide,plunging:p.plunge,guarding:p.guard,wraith:p.wraith,hang:p.hang,cling:p.cling,castT:Number(p.cast)||0,runPhase:phase,animT:now/16,squash:0,lean:Number(p.lean)||0,flip:Number(p.flip)||0,crouchAmt:Number(p.crouch)||0,crouching:!!p.crouch,atk:null,swordAngle:()=>Number.isFinite(p.angle)?p.angle:restAngle(r.kit.gear.weapon.type,p.moving,phase)};
 if(now-r.fx>=50){r.fx=now;if(p.glide)addPart(r.x-pose.dir*8,r.y+6,Math.random()<.5?'#bfe8ff':'#ffffff',1,1);if(p.dash||p.plunge||p.wraith)r.ghosts.push({x:r.x,y:r.y,dir:pose.dir,t:now});}
 r.ghosts=r.ghosts.filter(g=>now-g.t<170);for(const g of r.ghosts){ctx.save();ctx.globalAlpha=.35*(1-(now-g.t)/170);ctx.translate(g.x-cam.x,g.y-cam.y);ctx.scale(g.dir,1);ctx.fillStyle='#4a6acc';ctx.beginPath();ctx.moveTo(-10,-16);ctx.quadraticCurveTo(-20,4,-14,20);ctx.lineTo(10,20);ctx.quadraticCurveTo(14,4,10,-16);ctx.closePath();ctx.fill();ctx.fillRect(-6,-26,12,12);ctx.restore();}
 ctx.save();try{drawHero(ctx,x,y,pose,r.kit);ctx.font='bold 10px sans-serif';ctx.textAlign='center';ctx.lineWidth=3;ctx.strokeStyle='#151024';ctx.strokeText(r.name,x,y-43);ctx.fillStyle='#8de5e0';ctx.fillText(r.name,x,y-43);}catch{ /* malformed appearance must never interrupt the local simulation */ }finally{ctx.restore();}
 }
}
