import test from 'node:test';
import assert from 'node:assert/strict';
import {createStoryWeaponSouls} from '../src/server/storyWeaponSouls.js';
import {weaponSoulReady} from '../src/game/loot/weaponSoulEngine.js';
import {SOUL} from '../src/game/combat/souls.js';
const types=['sword','greatsword','axe','scythe','daggers','spear','gauntlets','whip'];
const foe=(key,x)=>({key,wx:x,y:200,w:30,h:42,size:1,hp:1000,maxHp:1000,type:{label:'Skeleton'},vx:0,vy:0,stun:0,dead:false});
function fixture(type,id,form=null){
 let clock=0;const fighter={x:200,y:200,dir:1,hp:50,maxHp:100,mp:20,maxMp:60,dead:false,connected:true,iframes:0},kit={stats:{wsoul:{id,rank:6}},gear:{weapon:{}}},moves={type},enemies=[foe('a:0',240),foe('b:0',270),foe('c:0',305)],terrain={platforms:[]},hits=[];
 const r=createStoryWeaponSouls({fighter,kit,moves,targets:()=>enemies,terrain,hitEnemy:(e,d)=>{hits.push([e.key,d]);e.hp=Math.max(0,e.hp-d);e.dead=e.hp===0;},setStatus:(e,k,s)=>{e[k]={...s,ownerSeat:'a'};},now:()=>clock,formOf:()=>form,attributes:{meleeDamage:d=>({dmg:Math.max(1,Math.round(d)),crit:false}),bloodMult:()=>1,critChance:()=>0,critMult:()=>2},random:()=>.99});
 return {fighter,kit,enemies,terrain,hits,r,finish:()=>r.onFinisher({heavy:true,dmg:100,blade:42}),step:(n=240)=>{for(let i=0;i<n;i++){clock+=16;r.advanceTimers(16);r.advanceEffects(16);}}};
}
test('all supported original weapon souls and eight melee delivery patterns execute',()=>{
 const ids=Object.keys(SOUL).filter(id=>weaponSoulReady('sword',id));assert.equal(ids.length,50);
 for(const id of ids)for(const type of types){const f=fixture(type,id);f.finish();f.step();assert.ok(f.hits.length>0);assert.deepEqual(f.r.pending(),{effects:0,timers:0});}
 for(const id of ['echo_retainer','echo_memory','echo_scribe'])assert.equal(weaponSoulReady('sword',id),false);
});
test('solid walls stop normal crescent but ghost passes and grants guard',()=>{
 const a=fixture('sword','fire'),b=fixture('sword','ghost');
 for(const f of [a,b]){f.enemies.forEach((e,i)=>{e.wx=285+i*30;});f.terrain.platforms.push({kind:'solid',wx:225,y:100,w:5,h:200});f.finish();f.step();}
 assert.equal(a.hits.length,0);assert.ok(b.hits.length>0);assert.equal(b.fighter.iframes,300);
});
test('delayed strikes do not hit replaced generation, and disconnect cancels effects',()=>{
 const f=fixture('gauntlets','shadow');f.finish();assert.ok(f.hits.length>0);const n=f.hits.length;
 f.enemies[0]=foe('a:1',240);f.step();assert.equal(f.hits.length,n);assert.equal(f.enemies[0].hp,1000);
 const g=fixture('gauntlets','rot');g.finish();g.fighter.connected=false;g.step();assert.equal(g.hits.length,0);assert.deepEqual(g.r.pending(),{effects:0,timers:0});
});
test('owned statuses and class form bonus use original shared rules',()=>{
 const f=fixture('scythe','fire');f.finish();assert.ok(f.enemies[0].burn);assert.equal(f.enemies[0].burn.ownerSeat,'a');
 const n=fixture('gauntlets','blood'),h=fixture('gauntlets','blood','heavy');n.finish();h.finish();assert.ok(h.hits[0][1]>n.hits[0][1]);assert.ok(n.fighter.hp>50);
 const s=fixture('gauntlets','blood','spectral');s.finish();const count=s.hits.length;s.step(40);assert.ok(s.hits.length>count);
});
