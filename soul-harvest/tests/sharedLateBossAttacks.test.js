import test from 'node:test';
import assert from 'node:assert/strict';
import {createLateBossAttacks} from '../src/game/combat/lateBossAttacks.js';
import {createStoryLateBosses} from '../src/server/storyLateBosses.js';
const E=(o={})=>({wx:100,y:100,w:32,h:56,size:1,dir:1,vx:0,vy:0,prog:.5,animT:2,phase2:false,cool:0,orbit:0,toPlayer:()=>({dist:150,dy:0}),face(){},walk(v){this.vx=v},begin(a){this.atk=a},strikeBox:(w,h,y)=>({w,h,y}),type:{speed:1},...o});
const setup=()=>{let p={x:220,y:150,dir:1};const shots=[],hazards=[],ground=[],waves=[],summons=[],timers=[],parts=[],shakes=[];
 const env={target:()=>p,random:()=>.2,width:()=>500,surfaceAt:()=>580,addPart:(...a)=>parts.push(a),shake:n=>shakes.push(n),shoot:(...a)=>shots.push(a),hazard:(...a)=>hazards.push(a),groundHazard:(...a)=>ground.push(a),shockwave:(...a)=>waves.push(a),minionCount:()=>0,type:()=>({h:62}),summon:(id,x,y)=>{const m={id,x,y};summons.push(m);return m},schedule:(ms,e,event)=>timers.push({ms,e,event})};return {...createLateBossAttacks(env),env,p,shots,hazards,ground,waves,summons,timers,parts,shakes,setTarget:v=>{p=v}}};
test('Mirror Knight teleport, original delayed phantoms and beam',()=>{
 const r=setup(),e=E({phase2:true}),A=r.groups.mirrorknight.attacks;
 assert.equal(Object.keys(r.byId).length,9);A.slash.onWindup(e);assert.equal(e.wx,170);assert.equal(r.parts.length,2);
 e.wx=100;A.phantoms.onStart(e);assert.deepEqual(r.timers.map(t=>t.ms),[0,420,840]);assert.deepEqual(r.timers[0].event,{kind:'mirrorPhantom',y:560,from:-1});
 r.p.x=300;r.p.y=200;r.execute(e,JSON.parse(JSON.stringify(r.timers[0].event)));
 assert.deepEqual(r.shots[0][3],{wx:-80,y:560,vx:7.5,vy:0,r:14,dmg:16,col:'#bfe6ff',visual:'phantom',life:120});
 e.dead=true;r.execute(e,r.timers[1].event);assert.equal(r.shots.length,1);
 A.lance.onStart(e);assert.deepEqual(r.hazards[0][1],{x:550,top:187,w:900,h:14,floor:194,style:'beam',warn:750,active:380,dmg:18});
});
test('Thornwing swoop, phase volley, retargeted followup and roots',()=>{
 const r=setup(),e=E({phase2:true}),A=r.groups.thornwing.attacks;
 A.swoop.onStart(e);assert.deepEqual(e.sw,{x0:100,y0:100,dir:1,len:260,depth:80});A.swoop.move(e,.5);assert.equal(e.wx,230);assert.equal(e.y,180);
 A.volley.onStart(e);assert.equal(r.shots.length,9);assert.equal(r.timers[0].ms,380);r.p.x=330;r.p.y=180;r.execute(e,r.timers[0].event);assert.equal(r.shots.length,14);assert.equal(r.shots[11][1],0);
 A.roots.onStart(e);assert.equal(r.ground.length,5);assert.deepEqual(r.ground[2].slice(1),[330,'roots',80,{warn:750,active:380,dmg:18,w:30}]);
 e.cool=100;r.groups.thornwing.ai(e);assert.equal(e.orbit,.012);assert.ok(Math.abs(e.vx)<=2.6);assert.ok(Math.abs(e.vy)<=2.6);
});
test('Colossus offset smash, phase bone rain and summons',()=>{
 const r=setup(),e=E({phase2:true,h:110}),A=r.groups.colossus.attacks;
 A.smash.onStart(e);assert.equal(r.waves[0][0],e);assert.deepEqual(r.waves[0].slice(1),[230,16,'#e8dcc0',{wx:180,y:100,h:110,type:e.type}]);assert.equal(e.ring.max,230);
 A.rain.onStart(e);assert.equal(r.ground.length,8);assert.equal(r.ground[0][1],220);assert.equal(r.ground[7][4].warn,1780);assert.equal(r.summons.length,2);assert.equal(r.summons[0].rise,450);assert.deepEqual(r.shakes,[10]);
});
test('trusted timer and projectile identity survive JSON checkpoints',()=>{
 const r=setup(),shots=[],queue=[],summons=[],e=E({key:'boss:0',phase2:true});
 const s=createStoryLateBosses({...r.env,terrain:{width:500,surfaceAt:()=>580},shots,sourceKey:e=>e.key,schedule:(ms,o)=>queue.push({ms,...o}),spawnMinion:(id,x,y,opts)=>{const m={id,x,y,...opts};summons.push(m);return m}});
 s.types.mirrorknight.attacks.phantoms.onStart(e);const t=JSON.parse(JSON.stringify(queue[0]));assert.equal(t.sourceKey,e.key);s.execute(e,t.event);assert.equal(shots[0].sourceKey,e.key);assert.equal(shots[0].dmg,16);
 s.types.colossus.attacks.rain.onStart(e);assert.equal(summons[0].hpOverride,39);assert.equal(summons[0].rise,450);
 r.setTarget(null);s.execute(e,t.event);assert.equal(shots.length,1);assert.equal(s.types.mirrorknight.hp,1300);
 assert.throws(()=>s.execute(e,{kind:'unknown'}));assert.throws(()=>createStoryLateBosses({}));
});
