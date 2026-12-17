import test from 'node:test';
import assert from 'node:assert/strict';
import {bossSnapshot,attackAge,hazardPlayback,projectilePlayback,settleDefeatedActor,enemyWindupVisible} from '../src/game/combat/sharedBossRules.js';
test('confirmed boss HP determines phase and death',()=>{
 for(let hp=1000;hp>=0;hp--){
  const b=bossSnapshot({key:'boss_warden',hp,maxHp:1000,generation:1});
  assert.equal(b.phase,hp===0?0:hp<=250?3:hp<500?2:1);
  assert.equal(b.dead,hp===0);
 }
 assert.equal(bossSnapshot({key:'s0',hp:0,maxHp:100}),null);
});
test('late hazards use elapsed time and expire rather than restarting',()=>{
 for(let age=0;age<=1400;age++){
  const t=attackAge({age,queuedAge:100}),h=hazardPlayback(t,700,300);
  if(t>=1260){assert.equal(h,null);continue;}
  assert.equal(h.t,t);assert.equal(h.fired,t>=700);assert.equal(h.hit,t>=1000);
 }
});
test('projectiles account for queued time, gravity and expiry',()=>{
 for(let i=0;i<220;i++){
  const p=projectilePlayback(i*16.67+.001,220,2,-3,.2);
  assert.equal(p.life,220-i);
  assert.ok(Math.abs(p.dy-(-3*i+.2*i*(i+1)/2))<1e-6);
 }
 assert.equal(projectilePlayback(4000,220,2,0,0),null);
});

test('shared boss dies during any attack phase without retaining stale attack state',()=>{
 for(const state of ['windup','active','recover']){
  const e={hp:10,state,stateT:200,atk:{windup:850},blade:[1,2],bladePrev:{},hitFlash:100,hidden:false};
  settleDefeatedActor(e,50);assert.equal(e.hp,0);assert.equal(e.dead,true);assert.equal(e.atk,null);assert.equal(e.state,'chase');assert.equal(enemyWindupVisible(e),false);
 }
 assert.equal(enemyWindupVisible({dead:false,state:'windup',atk:null}),false);
 assert.equal(enemyWindupVisible({dead:false,state:'windup',atk:{windup:850}}),true);
});
