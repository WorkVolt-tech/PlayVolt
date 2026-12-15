import test from 'node:test';
import assert from 'node:assert/strict';
import {createStoryEnemyRuntime,SUPPORTED_STORY_BOSSES} from '../src/server/storyEnemyRuntime.js';
import {MAPS} from '../src/game/world/maps.js';
const setup=(map,extra={})=>{
 const b=MAPS[map].boss,party=[{id:'a',map,x:b.x+100,y:b.y-40,h:34,hp:100,level:20,dir:1,onGround:true,clock:0,vx:0,vy:0},{id:'b',map,x:b.x-100,y:b.y-40,h:34,hp:100,level:20,dir:1,onGround:true,clock:0,vx:0,vy:0}];
 const kills=[],opts={party,random:()=>.2,resolveDamage:()=>false,onDefeat:k=>kills.push(k),...extra};
 const r=createStoryEnemyRuntime(map,opts),e=[...r.entities.values()].find(e=>e.isBoss);return {r,e,party:opts.party,opts,kills};
};
test('Seraph applies gust independently and restores pending feather rows',()=>{
 const {r,e,party,opts}=setup('sanc2');e.hp=e.maxHp*.4;e.begin(e.type.attacks.gust);e.atk.onStart(e);
 e.dir=1;party[0].x=e.wx+100;party[1].x=e.wx-100;party[1].dashing=true;
 e.atk.move(e);assert.equal(party[0].vx,.35);assert.equal(party[1].vx,0);
 party[0].x=e.wx+420;e.atk.move(e);assert.equal(party[0].vx,.35);
 party[0].x=e.wx+100;r.effects.advanceTimers(0);assert.equal(r.effects.state.shots.length,2);
 const rr=setup('sanc2',{...opts,checkpoint:r.snapshot()}).r,restored=rr.entities.get(e.key);
 assert.equal(restored.atk.attackId,'seraph:gust');party[0].y-=20;party[1].connected=false;
 rr.effects.advanceTimers(120);assert.equal(rr.effects.state.shots.length,4);
 assert.equal(rr.effects.state.shots[2].y,party[0].y);assert.equal(rr.effects.state.shots[3].y,party[0].y+26);
 assert.ok(rr.effects.state.shots.every(s=>s.sourceKey===e.key));rr.effects.advanceTimers(120);assert.equal(rr.effects.state.shots.length,6);
});
test('Devourer attracts each eligible seat toward source and honors dash immunity',()=>{
 const {r,e,party}=setup('abyss2');
 party[0].x=e.wx+100;party[1].x=e.wx-100;e.type.attacks.devour.move(e);
 assert.equal(party[0].vx,-.55);assert.equal(party[1].vx,.55);
 party[0].dashing=true;party[1].connected=false;e.type.attacks.devour.move(e);
 assert.equal(party[0].vx,-.55);assert.equal(party[1].vx,.55);
 party[0].dashing=false;party[0].x=e.wx+520;e.type.attacks.devour.move(e);assert.equal(party[0].vx,-.55);
});
test('Sovereign inherited barrage checkpoints and cancels on defeat',()=>{
 const {r,e,opts}=setup('echo_throne');
 const A=e.type.attacks;assert.equal(A.barrage,r.effects.deps.types.devourer.attacks.barrage);
 e.hp=e.maxHp*.4;e.begin(A.barrage);e.atk.onStart(e);assert.equal(r.effects.state.queue.length,4);
 r.effects.advanceTimers(0);assert.equal(r.effects.state.shots.length,4);
 const rr=setup('echo_throne',{...opts,checkpoint:r.snapshot()}).r,re=rr.entities.get(e.key);
 assert.equal(re.atk.attackId,'devourer:barrage');rr.effects.advanceTimers(260);assert.equal(rr.effects.state.shots.length,8);
 assert.ok(rr.effects.state.shots.every(o=>o.sourceKey===e.key&&o.homing===.025));
 rr.damageEnemy(re.key,999999,re.wx);rr.effects.advanceTimers(520);assert.equal(rr.effects.state.shots.length,8);assert.equal(rr.effects.state.queue.length,0);
});
test('Archivist uses original inherited attacks and special IDs',()=>{
 const {r,e,opts}=setup('echo_archive');assert.equal(e.type.attacks.burrow,r.effects.deps.types.gravekeeper.attacks.burrow);
 e.begin(e.type.attacks.archiveSeal);e.atk.onStart(e);assert.equal(r.effects.state.hazards.length,5);
 assert.ok(r.effects.state.hazards.every(h=>h.sourceKey===e.key&&h.dmg===26));
 const rr=setup('echo_archive',{...opts,checkpoint:r.snapshot()}).r,re=rr.entities.get(e.key);
 assert.equal(re.atk.attackId,'archivist:archiveSeal');re.begin(re.type.attacks.archivePages);re.atk.onStart(re);
 assert.equal(rr.effects.state.shots.length,7);
});
test('ordinary endgame maps provision with original challenge and special secret stays gated',()=>{
 for(const map of ['sanc2','abyss2','abyss_sentinel','echo_archive','echo_throne']){
  const {r,e}=setup(map);assert.ok(SUPPORTED_STORY_BOSSES.includes(e.typeId));assert.equal(e.typeId,MAPS[map].boss.t);
  const a=r.effects.deps.elite.sequence(e.type,e.challengePattern,false)[0];e.begin(a);
  assert.equal(r.effects.restoreAttack(r.effects.saveAttack(e.atk)).original,a);
 }
 assert.throws(()=>setup('secret_star'),/unsupported/);
});
