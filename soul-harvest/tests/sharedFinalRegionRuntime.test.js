import test from 'node:test';
import assert from 'node:assert/strict';
import {createStoryEffects,newStoryEffectState} from '../src/server/storyEffects.js';
import {createStoryEnemyRuntime,SUPPORTED_STORY_BOSSES} from '../src/server/storyEnemyRuntime.js';
import {verticalViewAnchor} from '../src/game/core/viewRules.js';
import {beginEnemyAttack} from '../src/game/combat/enemyAttackRules.js';
import {MAPS} from '../src/game/world/maps.js';
// Real boss definitions in an isolated static terrain fixture; actual campaign
// maps for these types still have unsupported dynamic terrain.
function setup(state=newStoryEffectState()){
 const enemies=new Map(),terrain={platforms:[],ground:580,width:1600,height:820,surfaceAt:()=>580};
 let p={id:'a',map:'fixture',x:400,y:520,h:34,hp:100,dir:1,connected:true},minions=[],waves=[];
 const r=createStoryEffects({map:'fixture',terrain,state,target:()=>p,sourceKey:e=>e.key,getSource:k=>enemies.get(k),spawnMinion:(id,x,y,opts)=>{const m={id,x,y,...opts};minions.push(m);return m;},minionCount:()=>minions.length,shockwave:(...a)=>waves.push(a),random:()=>.2});
 function add(typeId,key,extra={}){
  const e={key,map:'fixture',typeId,type:r.deps.types[typeId],wx:200,y:500,h:72,w:46,size:1,dir:1,vx:0,vy:0,cool:0,phase2:true,isBoss:true,hp:500,maxHp:1500,dmgMul:1,animT:0,toPlayer:()=>({dist:Math.abs(p.x-200),dy:p.y-500}),face(){},walk(v){this.vx=v},begin(a){beginEnemyAttack(this,a)},...extra};
  enemies.set(key,e);return e;
 }
 return {...r,add,minions,waves,getTarget:()=>p,setTarget:v=>p=v};
}
test('registered original attacks round-trip by stable ID',()=>{
 const r=setup();
 for(const id of ['bogmother','clockwork','frostwraith']){
  const e=r.add(id,id+':0');assert.ok(SUPPORTED_STORY_BOSSES.includes(id));
  for(const a of Object.values(e.type.attacks)){e.begin(a);assert.equal(r.restoreAttack(r.saveAttack(e.atk)).original,a);}
 }
 assert.equal(Object.keys(r.deps.finalRegion.byId).length,9);
});
test('Clockwork saw queue restores, fires using current source pose without target, and stops after death',()=>{
 const r=setup(),e=r.add('clockwork','boss:0');
 e.type.attacks.saws.onStart(e);assert.deepEqual(r.state.queue.map(t=>t.due),[0,260,520]);
 r.advanceTimers(0);assert.equal(r.state.shots.length,1);assert.equal(r.state.shots[0].sourceKey,e.key);
 const rr=setup(JSON.parse(JSON.stringify(r.state))),restored=rr.add('clockwork',e.key,{wx:600,dir:-1});
 rr.setTarget(null);rr.advanceTimers(259);assert.equal(rr.state.shots.length,1);rr.advanceTimers(1);
 const s=rr.state.shots[1];assert.equal(s.wx,580);assert.equal(s.vx,-4.6);assert.equal(s.roll,true);assert.equal(s.spin,true);
 restored.dead=true;rr.advanceTimers(260);assert.equal(rr.state.shots.length,2);assert.equal(rr.state.queue.length,0);
});
test('Bog Mother poison land survives defeated source and uses fixed floor without target',()=>{
 const r=setup(),e=r.add('bogmother','boss:0');e.type.attacks.lob.onStart(e);assert.equal(r.state.shots.length,5);
 r.state.shots.splice(1);Object.assign(r.state.shots[0],{wx:400,y:570,vx:0,vy:10});e.dead=true;r.setTarget(null);
 r.stepShots([],{onHit:()=>{throw Error('unexpected player contact')}});
 assert.equal(r.state.shots.length,0);assert.equal(r.state.hazards.length,1);
 const h=r.state.hazards[0];assert.equal(h.sourceKey,e.key);assert.equal(h.style,'poison');assert.equal(h.tick,600);assert.equal(h.active,2600);assert.equal(h.w,64);
 const rr=setup(JSON.parse(JSON.stringify(r.state)));rr.add('bogmother',e.key,{dead:true});
 const hits=[],p={id:'a',map:'fixture',x:h.x,y:570,hp:100},q={...p,id:'b'};
 rr.stepHazards(80,[p,q],(p,d)=>hits.push([p.id,d]));assert.deepEqual(hits,[['a',6],['b',6]]);
});
test('Bog Mother summons and Frost Wraith canonical ceiling and phase hazards',()=>{
 const r=setup(),b=r.add('bogmother','bog:0'),f=r.add('frostwraith','frost:0');
 b.type.attacks.tendrils.onStart(b);assert.equal(r.state.hazards.length,7);assert.equal(r.minions[0].id,'ghost');assert.equal(r.minions[0].rise,0);
 f.type.attacks.storm.onStart(f);assert.equal(r.state.hazards.length,16);
 const h=r.state.hazards[7];assert.equal(h.ceil,Math.max(90,verticalViewAnchor(r.getTarget().y,820)));assert.equal(h.floor,580);assert.equal(h.sourceKey,f.key);
 f.type.attacks.beam.onStart(f);assert.equal(r.state.hazards.length,18);assert.equal(r.state.hazards[16].floor,508);assert.equal(r.state.hazards[17].floor,532);
});
test('real campaign maps stay gated until original dynamic terrain is implemented',()=>{
 for(const map of ['swamp2','clock2','frost2']){
  const b=MAPS[map].boss;const party=[{id:'a',map,x:b.x,y:b.y-40,hp:100,level:20}];
  assert.throws(()=>createStoryEnemyRuntime(map,{party,resolveDamage:()=>false}),/unsupported/);
 }
});
