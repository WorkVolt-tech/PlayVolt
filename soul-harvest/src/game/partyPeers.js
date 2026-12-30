import {dizzy} from './combat/clash.js';
import {drawCastMark} from './combat/soulforms.js';
import {capturePartyAbilities,drawPartyAbilities} from './partyAbilities.js';
import {sanitizeAbilityFX,boundPartyPose} from './partyAbilityRules.js';
import {captureVisualEvents,createVisualPlayback} from './combat/visualEvents.js';
import {visualLimits,inView} from './core/visualBudget.js';
import {drawPartyFx,capturePartyFx} from './partyFx.js';
import {createPlungePlayback,drawPlungeShock} from './combat/plungeVisual.js';
import {sanitizeArtList} from './partyArtRules.js';
import {sanitizeFxList,EVENT_LIMIT} from './partyFxRules.js';
import {weaponVisual,appearanceKey,resolvePeerKit} from './partyAppearance.js';
import {drawHero} from './hero.js';
import {TWIN_TYPES,twinPistols} from './combat/twinPistols.js';
import {platforms} from './world/level.js';
import {drawGroundShadow} from './world/groundShadow.js';
import {pixelSprite,HERO_BOX} from './core/pixelSprite.js';
import {S,cam,ctx,VW,VH} from './core/state.js';
import {player} from './entities/player.js';
import {addPart} from './core/util.js';
import {world,trackInfo,questList} from './world/world.js';
import {cleanObjective} from './partyCampaignView.js';
import {normalizeRemoteAttack,remoteHeroPose} from './combat/remoteAttackPose.js';
import {moveAngle,moveExt} from './combat/bladeRules.js';
import {mapVisit,peerVisible,shareableMap} from './mapVisit.js';
import {partyCrouching,samplePartyVisualPose,partyAttackState} from './partyVisualPlayback.js';
const peers=new Map();let localVisit=-1;
function resetLocalVisit(){const v=mapVisit();if(localVisit!==v){localVisit=v;peers.clear();events=[];lastAttack=null;attackEvent=null;lastShock=null;lastDash=lastGlide=false;}}
// Render between confirmed snapshots instead of repeatedly predicting and correcting jumps.
// Use monotone Hermite interpolation: smooth acceleration without overshooting a landing or apex.
function axisBetween(a,b,k,span,axis,velocity){
 const delta=b[axis]-a[axis];if(Math.abs(delta)<.001)return b[axis];
 const slope=delta/span;
 const tangent=v=>Number.isFinite(v)?Math.max(0,Math.min(3,(v/16.67)/slope))*delta:delta;
 let m0=tangent(a[velocity]),m1=tangent(b[velocity]);
 const norm=Math.hypot(m0/delta,m1/delta);if(norm>3){m0*=3/norm;m1*=3/norm;}
 const k2=k*k,k3=k2*k;
 return (2*k3-3*k2+1)*a[axis]+(k3-2*k2+k)*m0+(-2*k3+3*k2)*b[axis]+(k3-k2)*m1;
}
function samplePeer(r,now,dt){
 const q=r.samples;
 // Playback clock stays monotonic even when network jitter changes the target delay.
 const target=now-(r.transport==='ws'?Math.max(65,Math.min(140,r.interval*1.6+15)):Math.max(100,Math.min(230,r.interval*1.25+25)));
 if(!Number.isFinite(r.playhead))r.playhead=target;
 if(target-r.playhead>180)r.playhead=target;else r.playhead+=Math.max(0,Math.min(dt*1.5,target-r.playhead));
 while(q.length>2&&q[1].t<=r.playhead)q.shift();
 const a=q[0],b=q[1];
 if(!b||r.playhead<=a.t){r.x=a.x;r.y=a.y;return samplePartyVisualPose(a,null,0,r.playhead);}
 if(r.playhead>=b.t){r.x=b.x;r.y=b.y;return samplePartyVisualPose(b,null,0,r.playhead);}
 const span=Math.max(1,b.t-a.t),k=(r.playhead-a.t)/span;
 r.x=axisBetween(a,b,k,span,'x','vx');
 r.y=axisBetween(a,b,k,span,'y','vy');
 return samplePartyVisualPose(a,b,k,r.playhead);
}

let events=[],lastAttack=null,attackEvent=null,lastShock=null,lastDash=false,lastGlide=false,lastMap=null,serial=0;
const session=Math.random().toString(36).slice(2);
export function capturePartyActions(){
 resetLocalVisit();const now=performance.now();
 if(lastMap!==world.mapId){events=[];lastAttack=null;attackEvent=null;lastShock=null;lastDash=false;lastGlide=false;lastMap=world.mapId;}
 const emit=(kind,extra={})=>{const e={id:session+':'+(++serial),kind,at:now,x:player.x,y:player.y,dir:player.dir,...extra};events.push(e);return e;};
 if(player.atk&&player.atk!==lastAttack){const d=player.atk.def;const def={};for(const k of ['from','to','a0','a1','dur','blade','thrust','jabs','off','both','heavy','aim','whipStyle','id'])if(d[k]!==undefined)def[k]=d[k];if(d.shot)def.shot=true;attackEvent=emit('attack',{def,weapon:S.kit?.ids.weapon});}
 if(player.dashing&&!lastDash)emit('dash',{duration:player.dashT||150});
 if(player.gliding&&!lastGlide)emit('glide');
 if(player.shock&&player.shock!==lastShock)emit('plunge',{x:player.shock.x,y:player.shock.y});
 lastShock=player.shock;
 lastAttack=player.atk;lastDash=!!player.dashing;lastGlide=!!player.gliding;
 events=events.filter(e=>now-e.at<1400).slice(-12);
}
let objectiveCache=null,objectiveAt=-Infinity,objectiveVisit=-1;
function partyObjective(){
 const now=performance.now(),visit=mapVisit();
 if(visit!==objectiveVisit||now-objectiveAt>=1000){
  objectiveAt=now;objectiveVisit=visit;
  objectiveCache=cleanObjective({main:trackInfo()?.main,quests:questList().filter(q=>q.state==='active'||q.state==='ready')});
 }
 return objectiveCache;
}
export function partyPose(){
 resetLocalVisit();
 if(!shareableMap(world.mapId)||!world.prog||!S.kit?.look)return null;
 const k=S.kit,l=k.look,g=k.ids;
 return boundPartyPose({objective:partyObjective(),...capturePartyFx(),abilityFX:capturePartyAbilities(),visualEvents:captureVisualEvents(),mapVisit:mapVisit(),weaponVisual:weaponVisual(TWIN_TYPES.has(k.gear.weapon.type)?{...k.gear.weapon,twin:twinPistols(k)}:k.gear.weapon),attackState:player.atk&&attackEvent?{id:attackEvent.id,def:attackEvent.def,t:player.atk.t,dir:player.dir,weapon:g.weapon}:null,actions:events.map(({at,...e})=>({...e,age:Math.round(performance.now()-at)})),map:world.mapId,x:Math.round(player.x*10)/10,y:Math.round(player.y*10)/10,vx:player.vx,vy:player.vy,glide:!!player.gliding,plunge:!!player.plunging,guard:!!player.guarding,wraith:!!player.wraith,hang:!!player.hang,cling:!!player.cling,wallSide:player.cling===-1?-1:player.cling===1?1:0,climb:!!player.climb,squash:player.squash||0,runPhase:player.runPhase||0,animT:player.animT||0,crouch:player.crouchAmt||0,crouching:!!player.crouching,lean:player.lean||0,flip:player.flip||0,angle:player.swordAngle(),cast:player.castT||0,castSeq:player.castSeq||0,castCol:player.castCol,castId:player.castId,castForm:player.castForm,dir:player.dir,ground:!!player.onGround,moving:Math.abs(player.vx)>.8,dash:!!player.dashing,dead:!!player.dead,stunT:Math.max(0,player.stunT||0),guardFresh:player.guarding&&player.clock-player.guardStart<170,ghostPoses:player.ghosts.slice(-12).map(g=>({x:g.x,y:g.y,dir:g.dir,life:g.life})),stonePose:player.stonePose?{t:player.stonePose.t}:null,body:l.body,skin:l.skin,hairStyle:l.hairStyle,hairColor:l.hairColor,eyes:l.eyes,weapon:g.weapon,head:g.head,chest:g.chest,cloak:g.cloak,hands:g.hands,feet:g.feet,evolution:world.prog.evolution||null,cls:world.prog.cls||null});
}
export function setPartyPeers(rows){
 resetLocalVisit();const now=performance.now(),seen=new Set();
 for(const r of rows){const p=r.pose;if(!peerVisible(p,world.mapId))continue;seen.add(r.id);const old=peers.get(r.id);if(p.cls===undefined&&old)p.cls=old.pose.cls;/* the database relay leaves class out */if(p.weaponVisual&&p.weaponVisual.twin===undefined&&old?.pose.weapon===p.weapon&&typeof old.pose.weaponVisual?.twin==='boolean')p.weaponVisual.twin=old.pose.weaponVisual.twin;const transport=r.transport||'rpc';const same=old?.pose.map===p.map&&old.pose.mapVisit===p.mapVisit&&old.transport===transport&&old.stream===r.stream;if(same&&r.seq!==undefined&&old.seq===r.seq)continue;const received=Number.isFinite(r.received)?r.received:now;const appearance=appearanceKey(p);const kit=old?.appearance===appearance?old.kit:resolvePeerKit(p);const changed=!same||appearance!==old.appearance||p.x!==old.pose.x||p.y!==old.pose.y||p.vx!==old.pose.vx||p.vy!==old.pose.vy||p.moving!==old.pose.moving||p.dir!==old.pose.dir||p.crouching!==old.pose.crouching||p.castSeq!==old.pose.castSeq||p.ground!==old.pose.ground||p.attackState?.id!==old.pose.attackState?.id||p.attackState?.t!==old.pose.attackState?.t||p.plunge!==old.pose.plunge||p.guard!==old.pose.guard||p.castId!==old.pose.castId||p.cast!==old.pose.cast||p.wraith!==old.pose.wraith||p.dash!==old.pose.dash||p.glide!==old.pose.glide||p.hang!==old.pose.hang||p.cling!==old.pose.cling||p.wallSide!==old.pose.wallSide||p.climb!==old.pose.climb||p.crouch!==old.pose.crouch||p.flip!==old.pose.flip||p.squash!==old.pose.squash||p.stonePose?.t!==old.pose.stonePose?.t||p.stunT!==old.pose.stunT||p.guardFresh!==old.pose.guardFresh||Boolean(p.ghostPoses?.length||old.pose.ghostPoses?.length)||Boolean(Object.keys(p.abilityFX||{}).length||Object.keys(old.pose.abilityFX||{}).length)||Boolean(p.arts?.length||p.fx?.length||p.fxEvents?.length||old.pose.arts?.length||old.pose.fx?.length||old.pose.fxEvents?.length);const snap=!same||(transport==='ws'&&received-(old.samples.at(-1)?.t??received)>350)||Math.hypot(p.x-old.pose.x,p.y-old.pose.y)>320;const samples=snap?[]:old.samples;const last=samples[samples.length-1];const gap=last?received-last.t:80;const interval=snap?(transport==='ws'?34:80):gap>10?old.interval*.85+Math.min(200,gap)*.15:old.interval;if(!last||received>last.t&&(transport==='ws'||changed||received-last.t>=Math.max(100,interval*1.5))){samples.push({...p,t:received,appearanceKey:appearance,fx:sanitizeFxList(p.fx),fxEvents:sanitizeFxList(p.fxEvents,EVENT_LIMIT),arts:sanitizeArtList(p.arts),abilityFX:sanitizeAbilityFX(p.abilityFX)});while(samples.length>2&&(samples.length>24||received-samples[0].t>500))samples.shift();}peers.set(r.id,{name:r.name,pose:p,kit,appearance,renderAppearance:same?old.renderAppearance:null,renderKit:same?old.renderKit:null,transport,stream:r.stream,seq:r.seq,receivedTime:received,samples,interval,playhead:snap?NaN:old.playhead,x:snap?p.x:old.x,y:snap?p.y:old.y,seen:Number.isFinite(r.seen)&&transport==='ws'?r.seen:now,sample:changed?received:old.sample,frame:same?old.frame:now,fx:same?old.fx:0,ghosts:same?old.ghosts:[],actions:same?old.actions:new Set(),runPhase:same?old.runPhase:0,dashUntil:same?old.dashUntil:0,glideUntil:same?old.glideUntil:0,visualPlayback:old?.pose.map===p.map&&old.pose.mapVisit===p.mapVisit?old.visualPlayback:createVisualPlayback(),plungePlayback:old?.pose.map===p.map&&old.pose.mapVisit===p.mapVisit?old.plungePlayback:createPlungePlayback()});}
 for(const id of peers.keys())if(!seen.has(id))peers.delete(id);
}
export function drawPartyPeers(){
 resetLocalVisit();const now=performance.now();
 for(const [id,r] of peers){if(now-r.seen>2500){peers.delete(id);continue;}const latest=r.pose;if(latest.map!==world.mapId||latest.dead)continue;const dt=Math.min(50,Math.max(0,now-r.frame));r.frame=now;const p=samplePeer(r,now,dt);const key=p.appearanceKey||r.appearance;if(r.renderAppearance!==key){r.renderKit=key===r.appearance?r.kit:resolvePeerKit(p);r.renderAppearance=key;}const kit=r.renderKit;const vx=Number.isFinite(p.vx)?p.vx:0,vy=Number.isFinite(p.vy)?p.vy:0;const x=r.x-cam.x,y=r.y-cam.y;
 const actionSource=p;
 r.visualPlayback.accept(p.visualEvents,now,Math.max(0,r.playhead-p.t));r.visualPlayback.draw(ctx,now,cam.x,cam.y);
 r.plungePlayback.accept(p.actions,now,Math.max(0,r.playhead-p.t));
 for(const shock of r.plungePlayback.sample(now))drawPlungeShock(ctx,shock.x-cam.x,shock.y-cam.y,shock.life);
 for(const e of Array.isArray(actionSource.actions)?actionSource.actions.slice(-12):[]){
 if(!e||typeof e.id!=='string'||r.actions.has(e.id))continue;r.actions.add(e.id);
 if(e.kind==='dash'){r.dashUntil=now+Math.max(160,Math.min(350,Number(e.duration)||150));if(!Array.isArray(latest.ghostPoses))for(let j=0;j<5;j++)r.ghosts.push({x:r.x-(p.dir===-1?-1:1)*j*9,y:r.y,dir:p.dir,t:now-j*12});}
 if(e.kind==='glide')r.glideUntil=now+200;
 }
 if(r.actions.size>128)r.actions=new Set([...r.actions].slice(-64));
 const dash=!!p.dash||(r.transport!=='ws'&&now<r.dashUntil&&!p.ground),glide=!p.ground&&!p.plunge&&!p.hang&&!p.cling&&!p.climb&&!dash&&!!p.glide;
 // Match the sender's displayed attack, not an independently replayed combo.
 const live=partyAttackState(p,r.playhead);const attack=live?normalizeRemoteAttack(live.def,live.t):null;
 if(p.moving&&p.ground)r.runPhase+=dt*.012*Math.max(.6,Math.min(2,Math.abs(vx)/3.7));
 const phase=Number.isFinite(p.runPhase)?p.runPhase:r.runPhase,pose=remoteHeroPose({partyRemote:true,dir:((attack?live?.dir:null)??p.dir)===-1?-1:1,onGround:p.ground,vx:Number.isFinite(p.vx)?vx:p.moving?2:0,vy,dashing:dash,gliding:glide,plunging:p.plunge,guarding:p.guard,wraith:p.wraith,hang:p.hang,cling:p.cling,wallSide:p.wallSide,climb:p.climb,castT:Number(p.cast)||0,castCol:typeof p.castCol==='string'&&/^#[0-9a-f]{6}$/i.test(p.castCol)?p.castCol:'#ffffff',castId:typeof p.castId==='string'?p.castId.slice(0,48):null,castForm:typeof p.castForm==='string'?p.castForm.slice(0,48):null,runPhase:phase,animT:Number.isFinite(p.animT)?p.animT:now/16,squash:Math.max(-1,Math.min(1,Number(p.squash)||0)),lean:Number(p.lean)||0,flip:Number(p.flip)||0,crouchAmt:Number(p.crouch)||0,crouching:partyCrouching(p),atk:attack,stonePose:Number.isFinite(p.stonePose?.t)&&p.stonePose.t>=0&&p.stonePose.t<=1600?{t:p.stonePose.t}:null,angle:p.angle},kit);
 const rendered=now-r.receivedTime<600?drawPartyAbilities(p.abilityFX,{...pose,x:r.x,y:r.y,h:36,dead:!!p.dead}):new Set();
 drawPartyFx(p.fx||[],p.fxEvents||[],Math.max(0,r.playhead-p.t),p.arts||[],rendered);
 const visible=inView(r.x,r.y,cam,VW,VH,100);if(visible&&now-r.fx>=33+16*(S.visualTier||0)){r.fx=now;if(glide&&!Array.isArray(latest.visualEvents))addPart(r.x-pose.dir*8,r.y+6,Math.random()<.5?'#bfe8ff':'#ffffff',1,1);if(!Array.isArray(latest.ghostPoses)&&(dash||p.plunge||p.wraith))r.ghosts.push({x:r.x,y:r.y,dir:pose.dir,t:now});}
 r.ghosts=r.ghosts.filter(g=>now-g.t<240).slice(-visualLimits(S.visualTier||0).ghosts);const remoteGhosts=Array.isArray(p.ghostPoses)?p.ghostPoses.slice(-12).filter(g=>g&&Number.isFinite(g.x)&&Number.isFinite(g.y)&&Number.isFinite(g.life)&&g.life>0&&g.life<=16).map(g=>({...g,dir:g.dir===-1?-1:1})):r.ghosts;for(const g of remoteGhosts){if(!inView(g.x,g.y,cam,VW,VH,80))continue;ctx.save();ctx.globalAlpha=Number.isFinite(g.life)?g.life/12*.35:.5*(1-(now-g.t)/240);ctx.translate(g.x-cam.x,g.y-cam.y);ctx.scale(g.dir,1);ctx.fillStyle='#4a6acc';ctx.beginPath();ctx.moveTo(-10,-16);ctx.quadraticCurveTo(-20,4,-14,20);ctx.lineTo(10,20);ctx.quadraticCurveTo(14,4,10,-16);ctx.closePath();ctx.fill();ctx.fillRect(-6,-26,12,12);ctx.restore();}
 if(x< -80||x>VW+80||y< -80||y>VH+80)continue;
 ctx.save();try{ctx.save();try{ctx.translate(0,-cam.y);drawCastMark({...pose,x:r.x,y:r.y});}finally{ctx.restore();}drawGroundShadow(ctx,platforms,r.x,r.y+player.h/2,x,-cam.y,{wraith:pose.wraith});pixelSprite(ctx,x,y,HERO_BOX,(c,trail)=>drawHero(c,0,0,pose,kit,{shadow:false,trail}),{owner:r});if(p.guard){ctx.save();ctx.globalAlpha=p.guardFresh?.85:.45;ctx.strokeStyle=p.guardFresh?'#ffe8a0':'#c8d8e8';ctx.lineWidth=p.guardFresh?3:2;ctx.beginPath();ctx.arc(x+pose.dir*6,y-2,24,pose.dir>0?-1.1:Math.PI-1.1,pose.dir>0?1.1:Math.PI+1.1);ctx.stroke();ctx.restore();}if(p.stunT>0)dizzy(x,y-40,pose.animT);ctx.font='bold 10px sans-serif';ctx.textAlign='center';ctx.lineWidth=3;ctx.strokeStyle='#151024';ctx.strokeText(r.name,x,y-43);ctx.fillStyle='#8de5e0';ctx.fillText(r.name,x,y-43);}catch{ /* malformed appearance must never interrupt the local simulation */ }finally{ctx.restore();}
 }
}
