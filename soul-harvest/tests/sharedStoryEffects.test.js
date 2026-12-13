import test from 'node:test';
import assert from 'node:assert/strict';
import {newStoryEffectState,createStoryEffects} from '../src/server/storyEffects.js';
import {stepStoryEnemyAI} from '../src/server/storyEnemyAI.js';
import {beginEnemyAttack} from '../src/game/combat/enemyAttackRules.js';
const p={id:'p',x:180,y:150,h:40,hp:100,map:'m',dir:1,onGround:true};
const E=(typeId='bramble_husk',key='s1:0',o={})=>({key,map:'m',typeId,wx:100,y:100,w:20,h:40,dir:1,vx:0,vy:0,onGround:true,dmgMul:1.5,cool:0,casts:0,face(){},begin(a){beginEnemyAttack(this,a)},...o});
function setup(state=newStoryEffectState()){
 const enemies=new Map(),terrain={platforms:[],ground:300,width:600,surfaceAt:()=>300};
 let player={...p};const minions=[],waves=[];
 const r=createStoryEffects({map:'m',state,terrain,target:()=>player,sourceKey:e=>e.key,getSource:k=>enemies.get(k),spawnMinion:(...a)=>minions.push(a),minionCount:()=>0,shockwave:(...a)=>waves.push(a),random:()=>.5});
 const add=(id,key,o)=>{const e=E(id,key,o);e.type=r.deps.types[id];enemies.set(e.key,e);return e;};
 return {...r,add,enemies,minions,waves,setTarget:v=>player=v};
}
test('combined registry selects and restores original signature and base attacks',()=>{
 const r=setup(),e=r.add('bramble_husk','s1:0');assert.equal(Object.keys(r.deps.byId).filter(id=>!id.startsWith('adaptive:')&&!id.startsWith('challenge:')&&!['roadwarden:','hollowstag:','gravekeeper:','toadking:','artificer:','turret:','rimetroll:','mirrorknight:','thornwing:','colossus:','bogmother:','clockwork:','frostwraith:','seraph:','devourer:','archivist:','sovereign:'].some(prefix=>id.startsWith(prefix))).length,40);
 assert.equal(stepStoryEnemyAI(e,16,[p],r.deps),p.id);assert.equal(e.atk.attackId,'signature:bramble_husk');
 assert.equal(r.restoreAttack(r.saveAttack(e.atk)).original,e.atk.original);
 e.atk=null; e.cool=0;const near={...p,x:125,y:100};stepStoryEnemyAI(e,16,[near],r.deps);assert.equal(e.atk.attackId,'skeleton:slash');assert.equal(e.sigDone,false);
});
test('scheduled root eruption survives checkpoint and never repeats',()=>{
 const r=setup(),e=r.add('bramble_husk','s1:0');r.deps.signatures.bramble_husk.atk.onStart(e);assert.equal(r.state.queue.length,5);
 r.advanceTimers(90);assert.equal(r.state.shots.length,2);assert.equal(r.state.queue.length,3);
 const resumed=setup(JSON.parse(JSON.stringify(r.state)));resumed.add('bramble_husk','s1:0');resumed.advanceTimers(270);assert.equal(resumed.state.shots.length,5);assert.equal(resumed.state.queue.length,0);
 resumed.advanceTimers(500);assert.equal(resumed.state.shots.length,5);
 assert.deepEqual(resumed.state.shots.map(s=>s.wx),[140,180,220,260,300]);assert.ok(resumed.state.shots.every(s=>s.dmg===17));
});
test('original landing event dispatches a bile pool and only consumes once',()=>{
 const r=setup(),e=r.add('rot_walker','s1:0');r.deps.signatures.rot_walker.atk.onStart(e);assert.equal(r.state.shots.length,3);
 r.state.shots.splice(1);Object.assign(r.state.shots[0],{wx:100,y:290,vy:4,vx:0});
 r.stepShots([],{onHit:()=>{throw Error('unexpected hit')}});
 assert.equal(r.state.shots.length,1);assert.equal(r.state.shots[0].sourceKey,'s1:0');assert.equal(r.state.shots[0].dmg,8);assert.equal(r.state.shots[0].visual.kind,'pool');
 r.stepShots([],{onHit:()=>{}});assert.equal(r.state.shots.length,1);
});
test('defeated caster and absent target are handled explicitly',()=>{
 const r=setup(),e=r.add('frost_gargoyle','s1:0');r.deps.signatures.frost_gargoyle.atk.onStart(e);e.dead=true;
 r.advanceTimers(0);assert.equal(r.state.shots.length,1);
 r.setTarget(null);r.advanceTimers(400);assert.equal(r.state.shots.length,1);assert.equal(r.state.queue.length,0);
 const b=r.add('bramble_husk','s2:0');r.setTarget(p);r.deps.signatures.bramble_husk.atk.onStart(b);b.dead=true;r.advanceTimers(500);assert.equal(r.state.shots.length,1);
});
test('missing source generation cannot be confused with a respawn',()=>{
 const r=setup(),e=r.add('bramble_husk','s1:0');r.deps.signatures.bramble_husk.atk.onStart(e);
 r.enemies.delete(e.key);r.add('bramble_husk','s1:1');assert.throws(()=>r.advanceTimers(0));assert.equal(r.state.shots.length,0);assert.equal(r.state.queue.length,5);
});
