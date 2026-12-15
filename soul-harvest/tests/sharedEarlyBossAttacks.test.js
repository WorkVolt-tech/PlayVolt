import test from 'node:test';
import assert from 'node:assert/strict';
import {createEarlyBossAttacks} from '../src/game/combat/earlyBossAttacks.js';
import {createStoryEarlyBosses} from '../src/server/storyEarlyBosses.js';
const E=(o={})=>({wx:100,y:100,h:40,size:1,dir:1,vx:0,vy:0,animT:2,phase2:false,cool:0,toPlayer:()=>({dist:60,dy:0}),face(){},walk(v){this.vx=v},begin(a){this.atk=a},strikeBox:(w,h,y)=>({w,h,y}),...o});
const setup=()=>{const p={x:180,y:100},shots=[],hazards=[],waves=[],summons=[],parts=[],shakes=[],env={target:()=>p,random:()=>.2,addPart:(...a)=>parts.push(a),shake:n=>shakes.push(n),shoot:(...a)=>shots.push(a),groundHazard:(...a)=>hazards.push(a),shockwave:(...a)=>waves.push(a),minionCount:()=>0,type:()=>({h:62}),summon:(...a)=>{const m={args:a};summons.push(m);return m}};return {...createEarlyBossAttacks(env),env,p,shots,hazards,waves,summons,parts,shakes};};
test('Road Warden original phase selection, lantern and repeated strike window',()=>{
 const r=setup(),e=E(),A=r.groups.roadwarden.attacks;
 assert.equal(Object.keys(r.byId).length,10);r.groups.roadwarden.ai(e);assert.equal(e.atk,A.chop);e.phase2=true;r.groups.roadwarden.ai(e);assert.equal(e.atk,A.whirl);
 A.lantern.onStart(e);const o=r.shots[0][3];assert.equal(o.vx,80/46);assert.equal(o.grav,.22);assert.equal(o.landEffect,'roadwarden:lantern');
 r.land(e,{...o,wx:200,y:300});assert.deepEqual(r.hazards[0].slice(1),[200,'fire',18,{fromY:280,warn:60,active:2600,tick:500,dmg:7,w:70}]);
 e.hitDone=true;e.whirlT=416;e.attackContacts={'seat:a':true};A.whirl.move(e);assert.equal(e.hitDone,false);assert.equal(Object.keys(e.attackContacts).length,0);assert.equal(e.whirlT,0);
 A.chop.onEnd(e);assert.deepEqual(r.shakes,[6]);
});
test('Hollow Stag original ram repeat, stuck recovery and shockwave',()=>{
 const r=setup(),e=E({phase2:true}),A=r.groups.hollowstag.attacks;
 A.ram.onEnd(e);assert.equal(e.again,true);assert.equal(e.dir,-1);r.groups.hollowstag.ai(e);assert.equal(e.atk,A.ram);assert.equal(e.dir,1);
 A.ram.onEnd(e);assert.equal(e.doubled,false);A.ram.move(e);A.ram.move(e);assert.equal(e.state,'recover');assert.deepEqual(r.shakes,[8]);
 A.stomp.onStart(e);assert.deepEqual(r.waves[0].slice(1),[190,18,'#9aff6a']);
});
test('Grave Keeper original burrow, clods and phase summons',()=>{
 const r=setup(),e=E({phase2:true}),A=r.groups.gravekeeper.attacks;
 A.burrow.onStart(e);assert.equal(e.hidden,true);A.burrow.move(e,.3);assert.equal(e.wx,107.2);A.burrow.onEnd(e);
 assert.equal(e.hidden,false);assert.equal(e.mound,0);assert.equal(r.summons.length,2);assert.equal(r.summons[0].rise,450);assert.deepEqual(r.waves[0].slice(1),[64,20,'#8a7a5a']);
 A.clods.onStart(e);assert.equal(r.shots.length,3);assert.equal(r.shots[0][3].visual,'clod');r.land(e,{landEffect:'gravekeeper:clod',wx:20,y:50});assert.deepEqual(r.parts.at(-1),[20,50,'#5a4a2a',6,3]);
});
test('server definitions preserve source identity and serializable landing descriptors',()=>{
 const shots=[],hazards=[],summons=[],r=createStoryEarlyBosses({target:()=>({x:180,y:100}),shots,sourceKey:e=>e.key,spawnMinion:(id,x,y,opts)=>{const m={id,x,y,...opts};summons.push(m);return m},minionCount:()=>0,shockwave:()=>{},groundHazard:(...a)=>hazards.push(a),random:()=>.2});
 const e=E({key:'boss:0',phase2:true});r.types.roadwarden.attacks.lantern.onStart(e);
 const s=JSON.parse(JSON.stringify(shots[0]));assert.equal(s.sourceKey,'boss:0');assert.equal(s.landEffect,'roadwarden:lantern');assert.equal(s.dmg,12);r.land(e,s);assert.equal(hazards.length,1);
 r.types.gravekeeper.attacks.burrow.onEnd(e);assert.equal(summons[0].hpOverride,39);assert.equal(summons[0].rise,450);assert.equal(r.types.roadwarden.hp,560);
});
