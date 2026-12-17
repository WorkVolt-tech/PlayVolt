import test from 'node:test';
import assert from 'node:assert/strict';
import {ELITE_MUTATIONS,eliteMutationAt,elementalEnemyType,vampiricRecovery,createAdaptiveAttacks,createChallengeAttacks,challengeAI} from '../src/game/combat/eliteEnemyRules.js';
import {createStoryEliteAttacks} from '../src/server/storyEliteAttacks.js';
const E=(o={})=>({wx:100,y:100,h:40,dir:1,hp:40,maxHp:100,type:{hp:100,h:40,hurtId:'skeleton'},elite:true,cool:0,adaptCD:0,comboRest:0,toPlayer:()=>({dist:80,dy:0}),begin(a){this.atk=a},...o});
const setup=()=>{const p={x:180,y:100,clock:1000,potionSerial:0},shots=[],hazards=[],minions=[];const env={target:()=>p,width:()=>500,shoot:(...a)=>shots.push(a),groundHazard:(...a)=>hazards.push(a),spawnReinforcement:(...a)=>minions.push(a),reinforcementCount:()=>0};return {p,shots,hazards,minions,env,...createStoryEliteAttacks(env)};};
test('six deterministic mutations and original elemental/vampiric behavior',()=>{
 assert.equal(ELITE_MUTATIONS.length,6);
 for(let x=0;x<60;x++)assert.equal(eliteMutationAt(x,100,5),ELITE_MUTATIONS[Math.abs(Math.floor(x*13+100*7+5*17))%6]);
 const t={hp:100};assert.equal(elementalEnemyType(t,null,0),t);assert.equal(elementalEnemyType(t,{id:'elemental'},37).elem,'frost');
 assert.equal(elementalEnemyType({...t,elem:'ice'},{id:'elemental'},37).elem,'ice');
 const e=E({mutationId:'vampiric'});vampiricRecovery(e,100,80);assert.equal(e.hp,52);vampiricRecovery(e,80,80);assert.equal(e.hp,52);vampiricRecovery(e,100,0);assert.equal(e.hp,100);
});
test('original potion, guard and range responses including overlapping triggers',()=>{
 const r=setup(),p=r.p;assert.equal(r.choose(E(),p),false);
 p.potionSerial=1;p.lastHealthPotion=900;let e=E();assert.equal(r.choose(e,p),true);assert.equal(e.atk.name,'Healing pursuit');assert.equal(e.adaptCD,7000);e.atk.onStart(e);assert.equal(r.shots.length,3);assert.equal(r.shots[0][2],5.5);
 p.guarding=true;e=E({guardPressure:900});assert.equal(r.choose(e,p),true);assert.equal(e.atk.name,'Healing pursuit');assert.equal(e.atk.windup,900);e.atk.onStart(e);assert.equal(r.shots[3][2],4);assert.equal(r.shots[3][3].dmg,14);
 e=E({guardPressure:900,seenPotion:1});assert.equal(r.choose(e,p),true);assert.equal(e.atk.name,'Guard pressure');
 e=E({rangePressure:1400,toPlayer:()=>({dist:250,dy:0}),seenPotion:1});assert.equal(r.choose(e,p),true);assert.equal(e.atk.name,'Range pressure');
 assert.equal(r.choose(e,p),false);
});
test('summoner priority and original reinforcement positions',()=>{
 const r=setup(),e=E({mutationId:'summoner'});assert.equal(r.choose(e,r.p),true);assert.equal(e.atk.attackId,'adaptive:summon');assert.equal(e.summonCD,12000);e.atk.onStart(e);assert.deepEqual(r.minions[0].slice(1),[40,98,45]);
 assert.equal(r.choose(e,r.p),false);
});
test('original challenge rotation, style and stable registry identity',()=>{
 const r=setup(),e=E(),s=r.sequence(e.type,null,true);assert.equal(s.length,3);assert.equal(r.sequence(e.type,null,true),s);
 let base=0;for(let i=0;i<4;i++)r.step(e,16,s,true,()=>base++);assert.equal(base,3);assert.equal(e.atk,s[0]);assert.equal(r.byId[s[0].attackId],s[0]);e.atk.onStart(e);assert.equal(r.hazards.length,3);assert.deepEqual(r.hazards[0].slice(1),[180,'bones',65,{warn:500,active:270,dmg:9,w:38}]);
 const b=r.sequence(e.type,'fire',false);e.phase2=true;e.challengeTurn=2;r.step(e,16,b,false,()=>{});assert.equal(e.atk,b[1]);e.atk.onStart(e);assert.equal(r.hazards.length,8);assert.equal(r.hazards[3][3],20);
 b[2].onStart(e);assert.equal(r.shots.length,3);
});
