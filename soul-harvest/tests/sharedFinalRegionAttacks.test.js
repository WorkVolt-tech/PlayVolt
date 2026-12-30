import test from 'node:test';
import assert from 'node:assert/strict';
import {createFinalRegionAttacks} from '../src/game/combat/finalRegionAttacks.js';
import {createStoryFinalRegionBosses} from '../src/server/storyFinalRegionBosses.js';
const E=(o={})=>({wx:100,y:100,w:46,h:72,size:1,dir:1,vx:0,vy:0,prog:.5,animT:6,phase2:false,cool:0,orbit:0,toPlayer:()=>({dist:200,dy:0}),face(){},walk(v){this.vx=v},begin(a){this.atk=a},strikeBox:(w,h,y)=>({w,h,y}),type:{speed:1},...o});
const setup=()=>{const p={x:300,y:150,dir:1},shots=[],hazards=[],ground=[],waves=[],summons=[],timers=[],parts=[],shakes=[];
 const env={target:()=>p,random:()=>.2,width:()=>500,surfaceAt:()=>580,cameraY:()=>120,addPart:(...a)=>parts.push(a),shake:n=>shakes.push(n),shoot:(...a)=>shots.push(a),hazard:(...a)=>hazards.push(a),groundHazard:(...a)=>ground.push(a),shockwave:(...a)=>waves.push(a),minionCount:()=>0,summon:(id,x,y)=>{const m={id,x,y};summons.push(m);return m},schedule:(ms,e,event)=>timers.push({ms,e,event})};return {...createFinalRegionAttacks(env),env,p,shots,hazards,ground,waves,summons,timers,parts,shakes}};
test('Bog Mother original submerge, poison lob, tendrils and ghost summon',()=>{
 const r=setup(),e=E({phase2:true}),A=r.groups.bogmother.attacks;
 assert.equal(Object.keys(r.byId).length,9);A.submerge.onStart(e);assert.equal(e.hidden,true);assert.equal(e.dest,420);A.submerge.move(e,.5);assert.equal(e.wx,125.6);A.submerge.onEnd(e);assert.equal(e.hidden,false);assert.deepEqual(r.waves[0].slice(1),[70,14,'#9acc4a']);
 e.wx=100;A.lob.onStart(e);assert.equal(r.shots.length,5);assert.equal(r.shots[0][3].vx,20/55);assert.equal(r.shots[0][3].landEffect,'bogmother:lob');
 r.land(e,{wx:250,y:550,landEffect:'bogmother:lob'});assert.deepEqual(r.ground[0].slice(1),[250,'poison',16,{fromY:530,warn:80,active:2600,tick:600,dmg:6,w:64}]);
 A.tendrils.onStart(e);assert.equal(r.ground.length,8);assert.equal(r.ground[7][1],640);assert.equal(r.ground[7][4].warn,1260);assert.deepEqual(r.summons,[{id:'ghost',x:40,y:40,rise:0}]);
});
test('Clockwork charge collision, phase steam and delayed rolling saws',()=>{
 const r=setup(),e=E({phase2:true}),A=r.groups.clockwork.attacks;
 A.charge.move(e);assert.equal(e.vx,10.5);A.charge.move(e);assert.equal(e.state,'recover');assert.deepEqual(r.shakes,[8]);
 r.groups.clockwork.ai(e);assert.equal(e.ventT,2600);assert.equal(r.ground.length,3);assert.equal(e.atk,A.charge);
 A.saws.onStart(e);assert.deepEqual(r.timers.map(t=>t.ms),[0,260,520]);e.wx=200;e.dir=-1;r.execute(e,JSON.parse(JSON.stringify(r.timers[2].event)));
 assert.deepEqual(r.shots[0][3],{wx:180,y:90,vx:-5.2,vy:-3,grav:.4,roll:true,spin:true,r:11,dmg:16,col:'#c8a050',visual:'saw',life:260});
 e.dead=true;r.execute(e,r.timers[0].event);assert.equal(r.shots.length,1);
});
test('Frost Wraith phase storm, two beams, blink and original hover',()=>{
 const r=setup(),e=E({phase2:true}),A=r.groups.frostwraith.attacks;
 A.storm.onStart(e);assert.equal(r.hazards.length,9);assert.deepEqual(r.hazards[0][1],{x:300,top:120,w:18,h:460,floor:580,ceil:120,style:'icicle',warn:900,active:220,dmg:16});assert.equal(r.hazards[2][1].warn,1220);
 A.beam.onStart(e);assert.equal(r.hazards.length,11);assert.equal(r.hazards[9][1].floor,138);assert.equal(r.hazards[10][1].floor,162);
 A.blink.onStart(e);assert.equal(e.hidden,true);A.blink.move(e,.6);assert.equal(e.hidden,false);assert.equal(e.wx,230);assert.equal(e.y,130);assert.equal(r.hazards[11][1].style,'nova');A.blink.move(e,.8);assert.equal(r.hazards.length,12);
 e.hidden=true;A.blink.onEnd(e);assert.equal(e.hidden,false);assert.equal(e.hiddenT,0);e.cool=100;r.groups.frostwraith.ai(e);assert.equal(e.orbit,.01);
});
test('trusted timer, landing and summon payloads survive JSON checkpoints',()=>{
 const r=setup(),shots=[],queue=[],summons=[],e=E({key:'boss:0',phase2:true});
 const s=createStoryFinalRegionBosses({...r.env,terrain:{width:500,surfaceAt:()=>580},shots,sourceKey:e=>e.key,schedule:(ms,o)=>queue.push({ms,...o}),spawnMinion:(id,x,y,opts)=>{const m={id,x,y,...opts};summons.push(m);return m}});
 s.types.clockwork.attacks.saws.onStart(e);const t=JSON.parse(JSON.stringify(queue[1]));assert.equal(t.sourceKey,e.key);s.execute(e,t.event);assert.equal(shots[0].sourceKey,e.key);assert.equal(shots[0].vx,4.6);
 s.types.bogmother.attacks.lob.onStart(e);const o=JSON.parse(JSON.stringify(shots[1]));assert.equal(o.landEffect,'bogmother:lob');assert.equal(o.sourceKey,e.key);s.land(e,o);assert.equal(r.ground.length,1);
 s.types.bogmother.attacks.tendrils.onStart(e);assert.equal(summons[0].id,'ghost');assert.equal(summons[0].rise,0);assert.equal(s.types.frostwraith.hp,1700);
 assert.throws(()=>s.execute(e,{kind:'clockworkSaw',index:4}));assert.throws(()=>createStoryFinalRegionBosses({}));
});
