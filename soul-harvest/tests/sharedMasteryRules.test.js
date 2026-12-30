import test from 'node:test';
import assert from 'node:assert/strict';
import {MASTERY,mxpFor,levelOfXP,applyMasteryLevel,createMasteryRules} from '../src/game/combat/masteryRules.js';
import {chargeBar} from '../src/game/combat/masteryChargeVisuals.js';
const setup=(initial='sword',level=30)=>{
 let type=initial;const calls=[],fighter={hp:80,maxHp:100},magazine={type:'machinegun',reloadT:0,idleT:0};
 const rules=createMasteryRules({type:()=>type,lvl:()=>level,fighter:()=>fighter,magazine:()=>magazine,technique:t=>calls.push(['tech',t]),ultimate:t=>calls.push(['ult',t])});
 return {rules,calls,fighter,setType:t=>type=t};
};
test('all original weapon mastery types and bonuses',()=>{
 assert.equal(Object.keys(MASTERY).length,17);assert.equal(levelOfXP(0).L,1);assert.equal(levelOfXP(mxpFor(1)).L,2);
 const kit={stats:{},gear:{weapon:{type:'machinegun'}}};
 applyMasteryLevel(kit,30);assert.equal(kit.stats.mag,50);assert.equal(kit.stats.dmgPct,39);assert.equal(kit.stats.reload,25);
});
test('charge thresholds, cooldowns and independent riposte',()=>{
 const a=setup(),b=setup(),r=a.rules;
 r.chargeUpdate(450,true);r.chargeUpdate(1,false);assert.deepEqual(a.calls,[['tech','sword']]);assert.equal(r.fx.techCD,2500);assert.equal(b.rules.fx.techCD,0);
 r.chargeUpdate(1250,true);r.chargeUpdate(1,false);assert.deepEqual(a.calls[1],['ult','sword']);assert.equal(r.fx.ultCD,20000);
 r.onMasteryDodge();assert.equal(r.masteryCrit(),true);assert.equal(r.masteryCrit(),false);assert.equal(b.rules.masteryCrit(),false);
});
test('per-fighter shot counter and original machinegun storm',()=>{
 const a=setup('glock'),b=setup('glock'),r=a.rules;
 for(let i=0;i<5;i++)assert.equal(r.shotMarks({}).crit,undefined);
 assert.equal(r.shotMarks({}).crit,true);assert.equal(b.rules.shotMarks({}).crit,undefined);
 a.setType('machinegun');r.chargeUpdate(0,false);
 for(let i=0;i<30;i++){r.recordMachineRound();r.chargeUpdate(100,true);}
 assert.equal(r.fx.overdrive,true);assert.equal(r.fx.storm,4000);assert.equal(r.shotMarks({}).free,true);assert.equal(r.shotMarks({}).dmgMul,2);assert.equal(r.fireRateBonus(),.5);assert.equal(b.rules.fx.storm,0);
});
test('staff command hold is not charged as an ultimate',()=>{
 const a=setup('staff');a.rules.chargeUpdate(1500,true,true);a.rules.chargeUpdate(1,false);
 assert.equal(a.calls.length,0);assert.equal(a.rules.fx.hold,0);
});
test('the charge bar is full exactly when releasing works, also right after a technique',()=>{
 for(const level of [15,30])for(const first of ['tech','ult']){
  const a=setup('sword',level),r=a.rules;r.chargeUpdate(first==='ult'?1300:500,true);r.chargeUpdate(1,false);const fired=a.calls.length;assert.equal(fired,1);
  let last=0,full=false;
  for(let t=0;t<5000&&!full;t+=16){r.chargeUpdate(16,true);const b=chargeBar(level,r.fx);assert.ok(b.k>=last-1e-9,'never runs backwards');last=b.k;full=b.k>=1;assert.equal(full,b.canUlt?b.ult:b.ready);}
  assert.ok(full);r.chargeUpdate(1,false);assert.equal(a.calls.length,2,'a full bar always releases');
 }
});
test('a ledge pauses the charge, letting go there drops it, a dash still cancels it',()=>{
 const a=setup(),r=a.rules;r.chargeUpdate(400,true);a.fighter.climb={};r.chargeUpdate(170,true);assert.equal(r.fx.hold,400);
 a.fighter.climb=null;r.chargeUpdate(60,true);r.chargeUpdate(1,false);assert.deepEqual(a.calls,[['tech','sword']]);
 r.chargeUpdate(400,true);a.fighter.hang={};r.chargeUpdate(16,false);assert.equal(r.fx.hold,0);a.fighter.hang=null;
 r.chargeUpdate(400,true);a.fighter.dashing=true;r.chargeUpdate(16,true);assert.equal(r.fx.hold,0);
});
