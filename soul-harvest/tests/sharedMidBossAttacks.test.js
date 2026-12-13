import test from 'node:test';
import assert from 'node:assert/strict';
import {createMidBossAttacks} from '../src/game/combat/midBossAttacks.js';
import {createStoryMidBosses} from '../src/server/storyMidBosses.js';
const E=(o={})=>({wx:100,y:100,h:50,size:1,dir:1,vx:0,vy:0,prog:.5,animT:2,phase2:false,cool:0,onGround:true,toPlayer:()=>({dist:150,dy:0}),face(){},walk(v){this.vx=v},begin(a){this.atk=a},strikeBox:(w,h,y)=>({w,h,y}),...o});
const setup=()=>{const p={x:220,y:100},shots=[],hazards=[],ground=[],waves=[],turrets=[],reels=[],parts=[],shakes=[],env={target:()=>p,random:()=>.2,addPart:(...a)=>parts.push(a),shake:n=>shakes.push(n),shoot:(...a)=>shots.push(a),hazard:(...a)=>hazards.push(a),groundHazard:(...a)=>ground.push(a),shockwave:(...a)=>waves.push(a),cameraY:()=>120,surfaceAt:()=>580,turretCount:()=>turrets.length,spawnTurret:(e,x,y,opts)=>{const t={x,y,wx:x,...opts};turrets.push(t);return t},reel:(...a)=>reels.push(a)};return {...createMidBossAttacks(env),env,p,shots,hazards,ground,waves,turrets,reels,parts,shakes};};
test('original Toad tongue pull, double flop and poison landing',()=>{
 const r=setup(),e=E(),A=r.groups.toadking.attacks;
 assert.equal(Object.keys(r.byId).length,11);r.groups.toadking.ai(e);assert.equal(e.atk,A.tongue);
 A.tongue.onStart(e);e.hitDone=true;A.tongue.move(e);A.tongue.move(e);assert.equal(r.reels.length,1);assert.deepEqual(r.reels[0].slice(1),[-9,-3]);assert.equal(A.tongue.box(e).w,280);
 A.flop.onStart(e);assert.equal(e.vy,-13);assert.equal(e.vx,5);e.phase2=true;e.state='active';A.flop.onLand(e);assert.equal(e.again,true);assert.equal(e.state,'recover');r.groups.toadking.ai(e);assert.equal(e.atk,A.flop);assert.deepEqual(r.waves[0].slice(1),[160,16,'#9acc4a']);
 A.spit.onStart(e);assert.equal(r.shots.length,3);assert.equal(r.shots[0][3].landEffect,'toadking:spit');r.land(e,{wx:220,y:550,landEffect:'toadking:spit'});assert.deepEqual(r.ground[0].slice(1),[220,'poison',16,{fromY:530,warn:80,active:2200,tick:600,dmg:6,w:60}]);
});
test('original Artificer turret limits, beam, bombs and bolt',()=>{
 const r=setup(),e=E(),A=r.groups.artificer.attacks;
 r.groups.artificer.ai(e);assert.equal(e.atk,A.turret);A.turret.onStart(e);assert.deepEqual(r.turrets[0],{x:140,y:110,wx:140,level:12,rise:0,alertT:30,cool:600});
 r.groups.artificer.ai(e);assert.equal(e.atk,A.arc);e.phase2=true;r.groups.artificer.ai(e);assert.equal(e.atk,A.turret);
 A.arc.onStart(e);assert.deepEqual(r.hazards[0][1],{x:220,top:566,w:360,h:14,floor:573,style:'beam',warn:800,active:350,dmg:17});
 A.bombs.onStart(e);assert.equal(r.shots.length,3);r.land(e,{wx:250,y:550,landEffect:'artificer:bomb'});assert.deepEqual(r.hazards[1][1],{x:250,top:490,w:110,h:70,style:'nova',warn:350,active:180,dmg:16});
 r.groups.turret.ai(e);assert.equal(e.atk,r.groups.turret.attacks.bolt);e.atk.onStart(e);assert.equal(r.shots[3][2],4.4);
});
test('original Rime Troll phase boulders, icicle timing and leap',()=>{
 const r=setup(),e=E({phase2:true}),A=r.groups.rimetroll.attacks;
 A.boulder.onStart(e);assert.equal(r.shots.length,2);assert.equal(r.shots[0][3].vx,120/52);assert.equal(r.shots[1][3].vx,54/52);
 r.land(e,{wx:250,y:550,landEffect:'rimetroll:boulder'});assert.equal(r.shots.length,6);assert.deepEqual(r.shots[2].slice(1),[-2.6,4.2,{dmg:10,r:5,grav:.18,col:'#cfefff',visual:'ice',life:90},{wx:250,y:554}]);
 A.pound.onStart(e);assert.equal(r.hazards.length,6);assert.deepEqual(r.hazards[0][1],{x:-14,top:120,w:18,h:460,floor:580,ceil:120,style:'icicle',warn:750,active:220,dmg:15});assert.equal(r.hazards[5][1].warn,1300);
 A.leap.onStart(e);assert.equal(e.vy,-12);e.state='active';A.leap.onLand(e);assert.equal(e.state,'recover');assert.deepEqual(r.waves[1].slice(1),[120,14,'#cfefff']);
});
test('server shrapnel retains generation identity and exact launch origin',()=>{
 const r=setup(),shots=[],s=createStoryMidBosses({...r.env,shots,sourceKey:e=>e.key}),e=E({key:'boss:0'});
 s.types.rimetroll.attacks.boulder.onStart(e);const o=JSON.parse(JSON.stringify(shots[0]));assert.equal(o.sourceKey,'boss:0');assert.equal(o.landEffect,'rimetroll:boulder');s.land(e,{...o,wx:250,y:550});assert.equal(shots.length,5);assert.equal(shots[1].sourceKey,'boss:0');assert.equal(shots[1].wx,250+Math.cos(-2.6)*14);assert.equal(shots[1].y,554-8+Math.sin(-2.6)*14);assert.equal(s.types.turret.hp,60);
 assert.throws(()=>createStoryMidBosses({}));
});
