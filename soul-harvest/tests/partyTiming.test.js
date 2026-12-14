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
