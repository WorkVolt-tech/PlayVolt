import test from 'node:test';
import assert from 'node:assert/strict';
import {createStoryEnemyRuntime,SUPPORTED_STORY_BOSSES} from '../src/server/storyEnemyRuntime.js';
import {MAPS} from '../src/game/world/maps.js';
const setup=(map,extra={})=>{
 const b=MAPS[map].boss,party=[{id:'a',map,x:b.x+100,y:b.y-40,h:34,hp:100,level:20,dir:1,onGround:true,clock:0},{id:'b',map,x:b.x+300,y:b.y-40,h:34,hp:100,level:20,dir:1,onGround:true,clock:0}];
 const hits=[],opts={party,random:()=>.2,resolveDamage:(p,d)=>{hits.push({id:p.id,damage:d.damage,sourceX:d.sourceX,enemyKey:d.enemy?.key,kind:d.kind});return false},...extra};
 const r=createStoryEnemyRuntime(map,opts),e=[...r.entities.values()].find(e=>e.isBoss);return {r,e,party:opts.party,opts,hits};
};
test('Mirror Knight phantom queue survives checkpoint and re-aims horizontally',()=>{
 const {r,e,party,opts}=setup('keep_sentinel');e.hp=e.maxHp*.4;e.begin(e.type.attacks.phantoms);e.atk.onStart(e);
 assert.equal(r.effects.state.queue.length,3);const evt=r.effects.state.queue[0].event;
 r.effects.advanceTimers(0);assert.equal(r.effects.state.shots.length,1);
 const restored=setup('keep_sentinel',{...opts,checkpoint:r.snapshot()}),rr=restored.r;
 assert.equal(rr.entities.get(e.key).atk.attackId,'mirrorknight:phantoms');
 party[0].x+=30;party[0].y-=20;rr.effects.advanceTimers(420);
 assert.equal(rr.effects.state.shots.length,2);const s=rr.effects.state.shots[1];
 assert.equal(s.wx,party[0].x+evt.from*380);assert.equal(s.y,evt.y);assert.equal(s.sourceKey,e.key);
 rr.effects.advanceTimers(420);assert.equal(rr.effects.state.shots.length,3);rr.effects.advanceTimers(420);assert.equal(rr.effects.state.shots.length,3);
});
test('Thornwing follow-up retargets and expires on defeat',()=>{
 const {r,e,party}=setup('wood2');e.hp=e.maxHp*.4;e.type.attacks.volley.onStart(e);
 assert.equal(r.effects.state.shots.length,9);assert.equal(r.effects.state.queue.length,1);
 party[0].x=e.wx+100;party[0].y=e.y;party[1].x=e.wx+300;party[1].y=e.y;
 r.effects.advanceTimers(379);assert.equal(r.effects.state.shots.length,9);r.effects.advanceTimers(1);
 assert.equal(r.effects.state.shots.length,14);assert.equal(r.effects.state.shots[11].vx,4.2);assert.equal(r.effects.state.shots[11].vy,0);
 e.type.attacks.volley.onStart(e);const n=r.effects.state.shots.length;r.damageEnemy(e.key,999999,e.wx);r.effects.advanceTimers(380);
 assert.equal(r.effects.state.shots.length,n);assert.equal(r.effects.state.queue.length,0);
});
test('Colossus offset wave hits the correct seat and retains boss identity',()=>{
 const {r,e,party,hits}=setup('crypt2');e.dir=1;
 party[0].x=e.wx+270;party[1].x=e.wx-180;for(const p of party)p.y=e.y+e.h/2-17;
 e.type.attacks.smash.onStart(e);
 assert.deepEqual(hits,[{id:'a',damage:16,sourceX:e.wx+80,enemyKey:e.key,kind:'wave'}]);
 e.hp=e.maxHp*.4;e.type.attacks.rain.onStart(e);assert.equal(r.effects.state.hazards.length,8);
 assert.equal([...r.entities.values()].filter(x=>x.minion).length,2);assert.ok(r.effects.state.hazards.every(h=>h.sourceKey===e.key));
});
test('static map support and unsupported terrain/special gates',()=>{
 for(const map of ['keep_sentinel','sanctuary_sentinel','wood2','crypt2']){
  const {r,e}=setup(map);assert.ok(SUPPORTED_STORY_BOSSES.includes(e.typeId));assert.equal(e.typeId,MAPS[map].boss.t);
  const a=Object.values(e.type.attacks)[0];e.begin(a);
  assert.equal(r.effects.restoreAttack(r.effects.saveAttack(e.atk)).original,a);
 }
 for(const map of ['sanc3','secret_glass','lair_gate'])assert.throws(()=>setup(map));
});
test('no active target cancels delayed boss shot, without cross-generation transfer',()=>{
 const {r,e,party}=setup('keep_sentinel');e.type.attacks.phantoms.onStart(e);
 party.forEach(p=>p.connected=false);r.effects.advanceTimers(1000);
 assert.equal(r.effects.state.shots.length,0);assert.equal(r.effects.state.queue.length,0);
});
