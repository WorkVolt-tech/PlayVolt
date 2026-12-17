import test from 'node:test';
import assert from 'node:assert/strict';
import {createStoryRanged} from '../src/server/storyRanged.js';
import {RANGED} from '../src/game/combat/rangedMoves.js';
const noop=()=>{};
function setup(type,stats={}){
 const fighter={x:200,y:200,dir:1,mp:60,maxMp:60,hp:50,maxHp:100,onGround:true,connected:true},moves={type,...RANGED[type]},kit={stats,gear:{weapon:{}}},terrain={platforms:[]},targets=[],hits=[],calls={staff:0,rounds:0};
 const execution={momentum:{storm:0},shotMarks:()=>({}),recordMachineRound:()=>calls.rounds++,meleeDamage:d=>({dmg:Math.round(d),crit:false}),critMult:()=>2,bloodMult:()=>1,spellPower:()=>20,onWeaponHit:noop,onMasteryHit:noop,hitEnemy:(e,d)=>{hits.push([e.key,d]);e.hp-=d;},setStatus:(e,k,s)=>{e[k]={...s,ownerSeat:'seat-a'};},now:()=>0,staffCast:()=>calls.staff++,wandAttunement:()=>({id:'fire',col:'#f00'})};
 const r=createStoryRanged({fighter,moves,kit,terrain,targets:()=>targets,execution,random:()=>.5});
 return {fighter,moves,kit,terrain,targets,hits,calls,execution,r,fire:()=>r.fire(moves.combo[0])};
}
const foe=(key,x,y=200)=>({key,wx:x,y,w:30,h:42,size:1,type:{label:'Skeleton'},hp:1000,maxHp:1000,vx:0,vy:0,dead:false});
test('all nine ranged weapon release definitions use original shot shapes',()=>{
 for(const type of Object.keys(RANGED)){const f=setup(type);assert.equal(f.r.canFire(),true);f.fire();assert.equal(f.r.shots.length,1);assert.ok(Number.isFinite(f.r.shots[0].vx));assert.ok(Number.isFinite(f.r.shots[0].y));}
 const b=setup('bow');b.r.fire(b.moves.combo[2]);assert.equal(b.r.shots.length,3);assert.ok(b.r.shots[0].vy<b.r.shots[2].vy);
 const s=setup('staff');s.r.fire(s.moves.up);assert.equal(s.calls.staff,1);assert.equal(s.r.shots.length,0);
});
test('magazine exhaustion, timed reload and independent player ammunition',()=>{
 const a=setup('glock'),b=setup('glock');for(let i=0;i<12;i++)a.fire();
 assert.equal(a.r.ammo.left,0);assert.equal(a.r.ammo.reloadT,900);assert.equal(a.r.canFire(),false);assert.equal(b.r.canFire(),true);assert.equal(b.r.ammo.left,12);
 a.fire();assert.equal(a.r.shots.length,12);for(let i=0;i<18;i++)a.r.tick(50);assert.equal(a.r.ammo.left,12);
 const m=setup('machinegun');m.execution.momentum.storm=100;m.execution.shotMarks=()=>({free:true}); // actual release mark passed explicitly
 m.r.fire({...m.moves.combo[0],mark:{free:true,dmgMul:2}});assert.equal(m.r.ammo.left,40);assert.equal(m.calls.rounds,1);assert.equal(m.r.shots[0].dmg,10);
});
test('mana fizzle, near staff collision and owned elemental status',()=>{
 const s=setup('staff');s.fighter.mp=0;s.fire();assert.equal(s.r.shots[0].dmg,4);assert.equal(s.r.shots[0].aoe,0);
 const t=setup('staff');t.targets.push(foe('close',225,190));t.fire();t.r.tick(16);assert.equal(t.hits.length,1);assert.equal(t.fighter.mp,59);
 const g=setup('glock',{ammo:'incendiary'});g.targets.push(foe('far',280,180));g.fire();for(let i=0;i<20;i++)g.r.tick(16);assert.ok(g.hits.length>0);assert.equal(g.targets[0].burn.ownerSeat,'seat-a');
});
test('wall blocking, piercing and spear rain bolt collision',()=>{
 const a=setup('crossbow');a.targets.push(foe('a',280,180),foe('b',330,180));a.fire();for(let i=0;i<30;i++)a.r.tick(16);assert.equal(a.hits.length,2);
 const w=setup('glock');w.targets.push(foe('b',320,180));w.terrain.platforms.push({kind:'solid',wx:250,y:100,w:10,h:200});w.fire();for(let i=0;i<20;i++)w.r.tick(16);assert.equal(w.hits.length,0);
 const s=setup('crossbow');s.targets.push(foe('rain',300,200));s.r.spearBolt(300,0,0,16,50);for(let i=0;i<20;i++)s.r.tick(16);assert.equal(s.hits.length,1);assert.equal(s.hits[0][1],50);
 s.fighter.connected=false;s.r.tick(16);assert.deepEqual(s.r.pending(),{shots:0,effects:0});assert.equal(s.r.canFire(),false);
});
