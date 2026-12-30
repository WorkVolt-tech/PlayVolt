import test from 'node:test';
import assert from 'node:assert/strict';
import {createEndBossAttacks,applyEndBossForce} from '../src/game/combat/endBossAttacks.js';
import {createEarlyBossAttacks} from '../src/game/combat/earlyBossAttacks.js';
import {createStoryEndBosses} from '../src/server/storyEndBosses.js';
const E=(o={})=>({wx:100,y:100,w:50,h:76,size:1,dir:1,vx:0,vy:0,prog:.5,animT:2,phase2:false,cool:0,orbit:0,state:'chase',toPlayer:()=>({dist:200,dy:0}),face(){},walk(v){this.vx=v},begin(a){this.atk=a},type:{speed:1},...o});
const setup=()=>{let p={x:300,y:150,dir:1,vx:0},shots=[],ground=[],waves=[],timers=[],parts=[];
 const env={target:()=>p,random:()=>.2,surfaceAt:()=>580,addPart:(...a)=>parts.push(a),shake:()=>{},shoot:(...a)=>shots.push(a),groundHazard:(...a)=>ground.push(a),shockwave:(...a)=>waves.push(a),force:(e,k)=>applyEndBossForce(e,p,k),schedule:(ms,e,event)=>timers.push({ms,e,event}),minionCount:()=>0,type:()=>({h:62}),summon:()=>({})};
 const gravekeeper=createEarlyBossAttacks(env).groups.gravekeeper;
 return {...createEndBossAttacks(env,gravekeeper),env,gravekeeper,p,shots,ground,waves,timers,parts,setTarget:v=>p=v};};
test('Seraph original pillars, dive and feather row scheduling',()=>{
 const r=setup(),e=E({phase2:true}),A=r.groups.seraph.attacks;
 assert.equal(Object.keys(r.byId).length,10);A.pillars.onStart(e);assert.equal(r.ground.length,7);assert.equal(r.ground[0][1],-10);assert.equal(r.ground[6][4].warn,1670);
 A.dive.onStart(e);assert.equal(e.dv.ty,542);assert.equal(Math.round(Math.hypot(e.dv.vx,e.dv.vy)),13);
 e.y=541;A.dive.move(e);assert.equal(e.state,'recover');assert.deepEqual(r.waves[0].slice(1),[120,14,'#ffe6a0']);
 A.gust.onStart(e);assert.deepEqual(r.timers.map(t=>t.ms),[0,120,240,0,120,240]);assert.deepEqual(r.timers.map(t=>t.event.offset),[0,0,0,26,26,26]);
 r.p.y=200;r.execute(e,r.timers[3].event);assert.equal(r.shots[0][3].y,226);assert.equal(r.shots[0][3].vx,6.5);
 A.gust.move(e);assert.equal(r.p.vx,.35);r.p.dashing=true;A.gust.move(e);assert.equal(r.p.vx,.35);
});
test('Devourer original attraction, tentacles and homing barrage',()=>{
 const r=setup(),e=E({phase2:true,size:1.2}),A=r.groups.devourer.attacks;
 A.devour.move(e);assert.equal(r.p.vx,-.55);assert.equal(e.vy,(150-14*1.2-100)*.1);
 A.tentacles.onStart(e);assert.equal(r.ground.length,7);assert.equal(r.ground[0][1],60);assert.equal(r.ground[0][4].warn,1084);
 A.barrage.onStart(e);assert.deepEqual(r.timers.map(t=>t.ms),[0,260,520,780]);r.execute(e,r.timers[0].event);assert.equal(r.shots.length,4);assert.equal(r.shots[0][3].homing,.025);
 e.dead=true;r.execute(e,r.timers[1].event);assert.equal(r.shots.length,4);
 e.cool=800;r.groups.devourer.ai(e);assert.equal(e.cool,300);
});
test('inherited attacks keep exact definition identity and original rotation',()=>{
 const r=setup(),e=E(),A=r.groups.archivist,S=r.groups.sovereign;
 assert.equal(A.attacks.burrow,r.gravekeeper.attacks.burrow);assert.equal(S.attacks.barrage,r.groups.devourer.attacks.barrage);
 A.ai(e,16);assert.equal(e.atk,r.gravekeeper.attacks.clods);A.ai(e,16);assert.equal(e.atk,A.attacks.archiveSeal);
 e.phase2=true;A.ai(e,16);assert.equal(e.atk,A.attacks.archivePages);e.atk.onStart(e);assert.equal(r.shots.length,7);
 A.attacks.archiveSeal.onStart(e);assert.equal(r.ground.length,5);
 e.echoTurn=0;S.ai(e,16);assert.equal(e.atk,S.attacks.crownBurst);S.ai(e,16);assert.equal(e.atk,S.attacks.throneLanes);
 e.atk.onStart(e);assert.equal(r.ground.length,11);assert.ok(!r.ground.slice(5).some(h=>h[1]===385));
 S.attacks.crownBurst.onStart(e);assert.equal(r.shots.length,19);
 assert.equal(r.byId['archivist:archiveSeal'].name,'seal of silence');
});
test('trusted timed shots retain source identity and inherited stats',()=>{
 const r=setup(),shots=[],queue=[],e=E({key:'boss:0',phase2:true});
 const s=createStoryEndBosses({...r.env,gravekeeper:r.gravekeeper,terrain:{surfaceAt:()=>580},shots,sourceKey:e=>e.key,schedule:(ms,o)=>queue.push({ms,...o})});
 s.types.sovereign.attacks.barrage.onStart(e);const t=JSON.parse(JSON.stringify(queue[1]));assert.equal(t.sourceKey,e.key);s.execute(e,t.event);assert.equal(shots.length,4);assert.equal(shots[0].sourceKey,e.key);
 assert.equal(s.types.archivist.label,'The Nameless Archivist');assert.equal(s.types.sovereign.label,'The Hollow Sovereign');assert.equal(s.types.sovereign.attacks.barrage,s.types.devourer.attacks.barrage);
 r.setTarget(null);s.execute(e,t.event);assert.equal(shots.length,4);
 assert.throws(()=>s.execute(e,{kind:'unknown'}));assert.throws(()=>createStoryEndBosses({}));
 const p={x:521,vx:0};applyEndBossForce({wx:0,dir:1},p,'devour');assert.equal(p.vx,0);
});
