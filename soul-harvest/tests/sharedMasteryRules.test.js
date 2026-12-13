import test from 'node:test';
import assert from 'node:assert/strict';
import {MASTERY,mxpFor,levelOfXP,applyMasteryLevel,createMasteryRules} from '../src/game/combat/masteryRules.js';
const setup=(initial='sword',level=30)=>{
 let type=initial;const calls=[],fighter={hp:80,maxHp:100},magazine={type:'machinegun',reloadT:0,idleT:0};
 const rules=createMasteryRules({type:()=>type,lvl:()=>level,fighter:()=>fighter,magazine:()=>magazine,technique:t=>calls.push(['tech',t]),ultimate:t=>calls.push(['ult',t])});
 return {rules,calls,setType:t=>type=t};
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
