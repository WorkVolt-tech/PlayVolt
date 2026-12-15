import test from 'node:test';
import assert from 'node:assert/strict';
import {createRangedMasteryActions} from '../src/game/combat/rangedMasteryActions.js';
import {createMasteryRules} from '../src/game/combat/masteryRules.js';
import {createStoryMelee} from '../src/server/storyMelee.js';
import {buildMoves} from '../src/game/entities/movesets.js';
import {wandElement,WAND_ELEMENTS} from '../src/game/combat/wandElements.js';
const noop=()=>{};
const kit={stats:{dmg:0,dmgMult:1}};
function setup(type,L=1){
 const f={x:200,y:200,dir:1,vx:0,vy:0,onGround:true,connected:true,dead:false,atk:null,atkBox:null},moves=buildMoves({type},kit.stats),ammo={type,left:40,reloadT:0},shots=[],events=[],q=[],targets=[{wx:250,y:200,dead:false},{wx:300,y:200,dead:false}];
 const ranged={canFire:()=>ammo.left>0,fire:d=>{const mark=d.mark||mr.shotMarks(d);if(!d.free&&!mark.free){if(!ammo.left)return;ammo.left--;}mr.recordMachineRound();shots.push({d,mark});}};
 const actions=createRangedMasteryActions({player:f,moves:()=>moves,targets:()=>targets,ammo,fireShots:(p,d)=>ranged.fire(d),pushShot:(...args)=>events.push(args),later:(ms,fn)=>q.push({ms,fn}),rallySummons:noop,random:()=>.5,isCurrent:e=>targets.includes(e)});
 const mr=createMasteryRules({type:()=>type,lvl:()=>L,fighter:()=>f,magazine:()=>ammo,technique:actions.technique,ultimate:actions.ultimate});
 const execution={speed:()=>1+mr.fireRateBonus(),chargeUpdate:mr.chargeUpdate,onFinisher:noop,reachBonus:()=>1,meleeDamage:d=>({dmg:d,crit:false}),backstabBonus:()=>1,stunBonus:()=>1,hitEnemy:noop,onWeaponHit:noop,onMasteryHit:noop,onPlungeLand:noop};
 const r=createStoryMelee({fighter:f,kit,moves,targets:()=>targets,execution,ranged});
 function step(input={},edges={}){r.upkeep(1000/60,input,edges,true);r.advance(1000/60,input,!!input.down,true);r.finishPose();}
 return {f,r,moves,ammo,shots,events,q,targets,mr,actions,step};
}
test('rifle timeline releases each of three burst rounds with mastery final-shot crit',()=>{
 const a=setup('rifle',20);a.step({attack:true},{attack:true});
 for(let i=0;i<26;i++)a.step();
 assert.equal(a.shots.length,3);assert.equal(a.ammo.left,37);
 assert.equal(a.shots[0].mark.crit,undefined);assert.equal(a.shots[2].mark.crit,true);
});
test('automatic machinegun charges actual rounds and activates Lead Storm',()=>{
 const a=setup('machinegun',30);a.step({attack:true},{attack:true});
 for(let i=0;i<200;i++)a.step({attack:true});
 assert.ok(a.mr.momentum.storm>0);assert.ok(a.shots.some(s=>s.mark.free&&s.mark.dmgMul===2));assert.ok(a.ammo.left>0);
});
test('mastery actions retain original shot counts and current-generation targeting',()=>{
 const a=setup('wand',30);a.actions.technique('wand');assert.equal(a.shots[0].d.shot.n,6);
 a.actions.ultimate('wand');assert.equal(a.q.length,30);for(const t of a.q)t.fn();assert.equal(a.shots.length,31);
 const b=setup('rifle',30);b.actions.ultimate('rifle');assert.equal(b.q.length,2);b.targets[0]={wx:250,y:200,dead:false};for(const t of b.q)t.fn();assert.equal(b.events.length,1);
 const c=setup('bow',30);c.actions.ultimate('bow');assert.equal(c.q.length,12);for(const t of c.q)t.fn();assert.equal(c.events.length,12);
});
test('attunement catalogue and original up and air aim selection',()=>{
 assert.equal(Object.keys(WAND_ELEMENTS).length,5);assert.equal(wandElement('ice').id,'ice');assert.throws(()=>wandElement('unknown'),/attunement/);
 const a=setup('bow');a.step({attack:true,up:true},{attack:true});assert.equal(a.f.atk.def.id,'up');
 const b=setup('bow');b.f.onGround=false;b.step({attack:true},{attack:true});assert.equal(b.f.atk.def.aim,0);
});
