import test from 'node:test';
import assert from 'node:assert/strict';
import {ARTS,createWeaponArtRules} from '../src/game/combat/weaponArtRules.js';
const STEP=1000/60;
const enemy=(x)=>({wx:x,y:80,w:24,h:40,hp:1000,dead:false,vx:0,vy:0});
function fixture(type,targets=[enemy(150),enemy(60)]){
 const player={x:100,y:80,dir:1,hp:100,vy:0,vx:0,iframes:0,ghosts:[]},timers=[],effects=[],shots=[],hits=[],souls=[],ammo=[];
 const r=createWeaponArtRules({player,weaponType:()=>type,family:t=>['glock','revolver','machinegun','rifle','bazooka'].includes(t)?'firearm':'melee',ks:()=>({ammo:'test'}),targets:()=>targets,schedule:(ms,fn)=>timers.push({t:ms,fn}),addFx:e=>effects.push(e),missile:m=>shots.push(m),knock:()=>{},ammoHit:(o,e,d)=>ammo.push(d),classSoul:(e,d)=>souls.push(d),random:()=>.5});
 const step=n=>{for(let i=0;i<n;i++){for(let j=timers.length-1;j>=0;j--)if((timers[j].t-=STEP)<=0)timers.splice(j,1)[0].fn();for(let j=effects.length-1;j>=0;j--)if(!effects[j].update(STEP))effects.splice(j,1);}};
 const cast=mode=>r.art({mode,D:100,col:'#fff',R:160},(e,d)=>{hits.push(d);return d;});
 return {r,player,targets,shots,hits,souls,ammo,step,cast};
}
test('every original weapon has both art modes and executes without a renderer',()=>{
 assert.equal(Object.keys(ARTS).length,17);
 for(const type of Object.keys(ARTS))for(const mode of ['strike','area']){
  const f=fixture(type);f.cast(mode);f.step(100);
  assert.ok(f.hits.length+f.shots.length>0,type+' '+mode);
  assert.ok(f.hits.every(Number.isFinite));assert.ok(f.souls.length<=1);
 }
});
test('sword, daggers, firearm and delayed target checks keep distinct art budgets',()=>{
 const a=fixture('sword');a.cast('strike');assert.deepEqual(a.hits,[100]);
 const b=fixture('daggers');b.cast('strike');assert.deepEqual(b.hits,[]);b.step(30);assert.deepEqual(b.hits,[30,30,30,30]);assert.equal(b.souls.length,1);
 const c=fixture('glock');c.cast('strike');c.step(30);assert.deepEqual(c.hits,[30,30,30,30]);assert.equal(c.ammo.length,4);
 const d=fixture('greatsword');d.cast('strike');d.player.connected=false;d.step(40);assert.equal(d.hits.length,0);
});
test('gauntlet area hit history is per cast, not shared on enemies',()=>{
 const e=enemy(150),a=fixture('gauntlets',[e]),b=fixture('gauntlets',[e]);a.cast('area');b.cast('area');a.step(30);b.step(30);
 assert.equal(a.hits.length,1);assert.equal(b.hits.length,1);assert.equal(e._gb,undefined);
});
