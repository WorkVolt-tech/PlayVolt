import test from 'node:test';
import assert from 'node:assert/strict';
import {createSnapshotClock,sendDecision,reconcilePeerAttackWeapon,eligiblePeerAttack} from '../src/game/partyTiming.js';
test('30 minute session: reject repeated 450ms backlog, bound clock history',()=>{
 const c=createSnapshotClock();let accepted=0,dropped=0,last=-Infinity;
 for(let i=0;i<54000;i++){
  const stamp=100000+i*1000/30,burst=i%900>=300&&i%900<320;
  const v=c.accept(stamp,stamp+120020+(i%7)*2+(burst?450:0),'session1');
  if(burst)assert.equal(v,null);
  if(v){assert.ok(v.time>last);last=v.time;accepted++;}else dropped++;
  assert.ok(c.size()<=13);
 }
 assert.equal(accepted,52800);assert.equal(dropped,1200);
 assert.ok(c.accept(1,2000000,'session2'));
});
test('backpressure: skip stale poses, reconnect on persistent congestion',()=>{
 const first=sendDecision(9000,100,null);
 assert.equal(first.send,false);
 assert.equal(sendDecision(9000,1001,first.blockedSince).reconnect,true);
 assert.deepEqual(sendDecision(0,1100,first.blockedSince),{send:true,blockedSince:null,reconnect:false});
});

test('weapon swap discards old sword animation and preserves queued whip strikes',()=>{
 const r={attack:{weapon:'rusty_sword'},attackTime:220,attackQueue:[{weapon:'rusty_sword'},{weapon:'thorn_whip',id:'w1'},{weapon:'thorn_whip',id:'w2'}]};
 reconcilePeerAttackWeapon(r,'thorn_whip');
 assert.equal(r.attack,null);assert.equal(r.attackTime,0);
 assert.deepEqual(r.attackQueue.map(e=>e.id),['w1','w2']);
 r.attack=r.attackQueue.shift();r.attackTime=40;
 reconcilePeerAttackWeapon(r,'thorn_whip');
 assert.equal(r.attack.id,'w1');assert.equal(r.attackTime,40);
 reconcilePeerAttackWeapon(r,'hunter_bow');
 assert.equal(r.attack,null);assert.deepEqual(r.attackQueue,[]);
});
test('sampled equipment gates attacks and stale backlog is never replayed',()=>{
 const sword={kind:'attack',weapon:'rusty_sword',age:20};
 const whip={kind:'attack',weapon:'thorn_whip',age:30};
 const p={weapon:'thorn_whip',t:1000};
 assert.equal(eligiblePeerAttack(sword,p,1100),false);
 assert.equal(eligiblePeerAttack(whip,p,1100),true);
 assert.equal(eligiblePeerAttack(whip,p,1870),false);
 assert.equal(eligiblePeerAttack({...whip,kind:'dash'},p,1100),false);
});

import {detectWallAndLedge,stepRun,stepGravity,stepJump} from '../src/game/combat/movementRules.js';
import {wallGripPose} from '../src/game/combat/wallGripPose.js';
test('wall grip faces the actual wall on either side, slides slowly and kicks away',()=>{
 const abilities=new Set(['walljump','glide']),kit={stats:{speed:0},ids:{}},moves={trait:{}};
 for(const side of [-1,1]){
  const p={x:100,y:100,w:22,h:36,dir:-side,vx:0,vy:4,onGround:false,animT:1,cling:0,wallT:0,clingCD:0,jumpBuf:0,coyote:0,airJumps:0};
  const wall=[{kind:'solid',wx:side===1?111:59,y:0,w:30,h:250}];
  const left=side===-1,right=side===1;
  detectWallAndLedge(p,16.67,left,right,wall,abilities);
  assert.equal(p.cling,side);assert.equal(p.dir,side);assert.equal(p.vy,0);
  stepRun(p,16.67,left,right,kit,moves,0);
  assert.equal(p.dir,side);assert.equal(p.vx,side*.6);
  for(let i=0;i<15;i++)stepGravity(p,16.67,true,false,abilities);
  assert.equal(p.vy,1.6);assert.equal(p.gliding,false);
  const local=wallGripPose(p,'sword'),remote=wallGripPose({...p,cling:true,wallSide:side,dir:-side},'sword');
  assert.deepEqual(remote,local);assert.equal(local.side,side);
  assert.ok(local.hand[0]+2.3>=10.9);assert.ok(local.nearFoot[0]+4.8>=10);
  assert.equal(wallGripPose({...p,cling:true,dir:side},'sword').side,side);
  assert.equal(wallGripPose({...p,onGround:true},'sword'),null);
  assert.equal(wallGripPose({...p,hang:true},'sword'),null);
  p.jumpBuf=100;
  stepJump(p,false,false,false,abilities);
  assert.equal(p.cling,0);assert.equal(p.dir,-side);assert.equal(p.vx,-side*5.4);assert.ok(p.vy<0);
  assert.equal(wallGripPose(p,'sword'),null);
 }
});

import {partyCrouching,samplePartyVisualPose,partyAttackState} from '../src/game/partyVisualPlayback.js';
import {remoteHeroPose} from '../src/game/combat/remoteAttackPose.js';
import {resolveLoadout} from '../src/game/gear.js';
test('sender crouch flag and both facing directions preserve upright idle ready pose',()=>{
 const kit=resolveLoadout({gear:{weapon:'knight_sword'}});
 for(const dir of [-1,1]){
  const p={dir,ground:true,crouch:.00000001,crouching:false,angle:1.25,cast:0,attackState:null};
  assert.equal(partyCrouching(p),false);
  assert.equal(partyCrouching({...p,crouching:undefined}),false);
  assert.equal(partyCrouching({...p,crouching:undefined,crouch:.7,angle:.45}),true);
  assert.equal(partyCrouching({...p,crouching:true}),true);
  const f=remoteHeroPose({dir,onGround:true,crouching:partyCrouching(p),angle:p.angle,atk:partyAttackState(p,100)},kit);
  assert.equal(f.dir,dir);assert.equal(f.crouching,false);assert.equal(f.atk,null);assert.equal(f.swordAngle(),1.25);
 }
});
test('same cast interpolates smoothly; different and expired casts never hold the weapon down',()=>{
 const a={t:100,cast:420,castSeq:1,castId:'fire',castForm:'heavy',crouch:.4,animT:10},b={...a,t:180,cast:340,crouch:.0,animT:15};
 const p=samplePartyVisualPose(a,b,.5,140);assert.equal(p.cast,380);assert.equal(p.animT,12.5);assert.equal(p.crouch,.2);
 assert.equal(samplePartyVisualPose(b,null,0,520).cast,0);
 const next={...b,cast:420,castSeq:2};assert.equal(samplePartyVisualPose(a,next,.75,160).cast,420);
 assert.equal(samplePartyVisualPose({...a,cast:0},b,.25,120).cast,0);
});
test('same visual identity interpolates skill clocks and shots; unrelated effects never merge',()=>{
 const a={t:100,abilityFX:{shots:[{visualId:1,x:10,y:10}],soulEffects:[{visualId:2,t:20,wx:10,data:{elapsed:20}},{visualId:3,t:30}]}};
 const b={t:180,abilityFX:{shots:[{visualId:1,x:50,y:30}],soulEffects:[{visualId:2,t:100,wx:50,data:{elapsed:100}},{visualId:4,t:1}]}};
 const p=samplePartyVisualPose(a,b,.5,140);
 assert.equal(p.abilityFX.shots[0].x,30);assert.equal(p.abilityFX.soulEffects[0].t,60);assert.equal(p.abilityFX.soulEffects[0].data.elapsed,60);assert.equal(p.abilityFX.soulEffects[1].visualId,4);assert.equal(p.abilityFX.soulEffects[1].t,1);
 assert.equal(a.abilityFX.soulEffects[0].t,20);
});
test('attack playback uses sender phase, expires stale attack and never resurrects explicit idle',()=>{
 const def={a0:60,a1:150,dur:240,blade:32,from:-1,to:1},e={id:'s',kind:'attack',weapon:'knight_sword',dir:-1,age:80,def};
 const p={t:100,weapon:e.weapon,dir:1,actions:[e]};
 assert.equal(partyAttackState(p,140).t,120);
 assert.equal(partyAttackState(p,300),null);
 assert.equal(partyAttackState({...p,attackState:null},140),null);
 const a={...p,attackState:{...e,t:80}},b={...p,t:180,attackState:{...e,t:160}};
 assert.equal(samplePartyVisualPose(a,b,.5,140).attackState.t,120);
 assert.equal(samplePartyVisualPose(b,null,0,270).attackState,null);
});

test('malformed attack descriptor cannot crash sampled peer renderer',()=>{
 const a={t:100,weapon:'knight_sword',attackState:{id:'a',weapon:'knight_sword',t:10}};
 const b={...a,t:180,attackState:{...a.attackState,t:80}};
 assert.equal(samplePartyVisualPose(a,b,.5,140).attackState,null);
});

import {whipMotion,whipChain} from '../src/game/combat/heroCombatGeometry.js';
test('whip fully retracts, deploys, sweeps five times and retracts without reverse rotation',()=>{
 const d={id:'tech',whipStyle:'spin',a0:110,a1:1310,dur:1420,from:-Math.PI/2,to:-Math.PI/2+Math.PI*10,blade:105};
 const chain=t=>{const m=whipMotion({def:d,t},0,0,d.blade);return {m,c:whipChain(...m.hand,m.angle,d.blade,m)};};
 const idle=whipMotion(null,0,0,22);assert.equal(whipChain(...idle.hand,idle.angle,22,idle).exposed,0);
 assert.equal(chain(0).c.exposed,0);assert.equal(chain(d.a0).c.exposed,101);assert.equal(chain(d.dur).c.exposed,0);
 assert.ok(Math.abs(chain(d.a1).m.angle-chain(d.a0).m.angle-10*Math.PI)<1e-8);
 assert.ok(chain(d.a1+20).m.angle>=d.to-1);assert.ok(chain(d.a1+20).m.angle<=d.to+1);
 for(let t=d.a0+60;t<d.a1;t+=20){const {c}=chain(t);assert.ok(Math.hypot(c.D[0]-c.A[0],c.D[1]-c.A[1])>80);assert.equal(c.nodes.length,21);}
});
