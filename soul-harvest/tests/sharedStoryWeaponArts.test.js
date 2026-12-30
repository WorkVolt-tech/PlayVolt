import test from 'node:test';
import assert from 'node:assert/strict';
import {createStoryWeaponArts} from '../src/server/storyWeaponArts.js';
import {createRangedCombat} from '../src/game/combat/rangedCombatRules.js';
const STEP=1000/60;
const enemy=(x)=>({wx:x,y:80,w:24,h:40,hp:1000,dead:false,vx:0,vy:0,type:{armor:false,flying:false}});
function fixture(type,targets=[enemy(150)],stats={}){
 const fighter={x:100,y:80,w:22,h:36,dir:1,hp:80,maxHp:100,connected:true,iframes:0,vx:0,vy:0},kit={stats},moves={type},hits=[],infusions=[],statuses=[];
 const ammo=createRangedCombat({player:fighter,kit:()=>kit,moves:()=>moves,targets:()=>targets,platforms:()=>[],ammo:{},setStatus:(e,k,s)=>{statuses.push(k);e[k]=s;},hitEnemy:(e,d)=>e.hp-=d,spellPower:()=>20,bloodMult:()=>1,random:()=>.5});
 const a=createStoryWeaponArts({fighter,kit,moves,terrain:{width:1000,ground:100},targets:()=>targets,ammoHit:ammo.ammoHit,classSoul:(e,d)=>infusions.push(d),random:()=>.5});
 const cast=(mode='strike')=>a.art({mode,D:100,col:'#fff'},(e,d)=>{hits.push(d);e.hp-=d;return d;});
 const step=n=>{for(let i=0;i<n;i++)a.tick(STEP);};
 return {fighter,targets,hits,infusions,statuses,a,cast,step};
}
test('trusted melee and real class projectile delivery share original arts',()=>{
 const a=fixture('sword');assert.equal(a.a.hasTarget('strike'),true);a.cast();assert.deepEqual(a.hits,[100]);assert.deepEqual(a.infusions,[30]);
 const b=fixture('crossbow',[enemy(150),enemy(220)]);b.cast();assert.equal(b.hits.length,0);b.step(30);assert.deepEqual(b.hits,[100,100]);assert.deepEqual(b.infusions,[30]);assert.equal(b.targets[1].lastWeapon,'crossbow');
 const c=fixture('staff');c.cast();c.step(30);assert.equal(c.hits.length,1);assert.ok(c.hits[0]>0);assert.equal(c.infusions.length,1);
});
test('firearm class art uses original ammoHit and one infusion per cast',()=>{
 const f=fixture('glock',[enemy(150)],{ammo:'incendiary'});f.cast();f.step(30);
 assert.deepEqual(f.hits,[30,30,30,30]);assert.deepEqual(f.statuses,['burn','burn','burn','burn']);assert.equal(f.targets[0].burn.d,5);assert.equal(f.infusions.length,1);
 const g=fixture('glock',[enemy(150)],{ammo:'vampiric'});g.cast();g.step(30);assert.equal(g.fighter.hp,84);
});
test('per-seat cancellation clears delayed work and stale projectile contacts',()=>{
 const a=fixture('greatsword'),b=fixture('greatsword');a.cast();b.cast();a.fighter.connected=false;a.step(40);b.step(40);assert.equal(a.hits.length,0);assert.deepEqual(a.a.pending(),{effects:0,timers:0});assert.deepEqual(b.hits,[130]);
 const c=fixture('crossbow');c.cast();c.targets.length=0;c.step(40);assert.equal(c.hits.length,0);
 const d=fixture('glock');d.cast();d.step(1);assert.equal(d.hits.length,1);d.a.cancel();d.step(30);assert.equal(d.hits.length,1);
});
