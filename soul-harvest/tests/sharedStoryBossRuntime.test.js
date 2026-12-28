import test from 'node:test';
import assert from 'node:assert/strict';
import {createStoryEnemyRuntime,SUPPORTED_STORY_BOSSES} from '../src/server/storyEnemyRuntime.js';
import {MAPS} from '../src/game/world/maps.js';
const setup=(map='road_sentinel',extra={})=>{
 const b=MAPS[map].boss,party=[{id:'a',map,x:b.x+45,y:b.y-40,h:34,hp:100,level:20,dir:1,onGround:true,clock:0},{id:'b',map,x:b.x+45,y:b.y-40,h:34,hp:100,level:20,dir:1,onGround:true,clock:0}],kills=[],hits=[];
 const opts={party,random:()=>.2,resolveDamage:(p,d)=>{hits.push([p.id,d]);return false;},onDefeat:k=>kills.push(k),...extra};
 const r=createStoryEnemyRuntime(map,opts),e=[...r.entities.values()].find(e=>e.isBoss);return {r,e,party,kills,hits,opts};
};
test('original static boss maps, phase and challenge identity',()=>{
 for(const map of ['road_sentinel','wood_sentinel','crypt_sentinel','keep3','wood3']){
  const {r,e}=setup(map);assert.equal(e.typeId,MAPS[map].boss.t);assert.equal(e.maxHp,e.hp);assert.equal(e.partySize,2);
  e.hp=e.maxHp*.2;assert.equal(e.phase3,true);
  const a=r.effects.deps.elite.sequence(e.type,e.challengePattern,false)[0];e.begin(a);
  const cp=r.snapshot(),r2=setup(map,{checkpoint:cp}).r;assert.equal(r2.entities.get(e.key).atk.attackId,a.attackId);
 }
});
test('lantern land dispatch and defeated source identity',()=>{
 const {r,e}=setup();e.begin(e.type.attacks.lantern);e.atk.onStart(e);
 const o=r.effects.state.shots[0];assert.equal(o.sourceKey,e.key);assert.equal(o.landEffect,'roadwarden:lantern');
 r.damageEnemy(e.key,999999,e.wx);Object.assign(o,{wx:e.homeX,y:MAPS.road_sentinel.boss.y-10,vx:0,vy:6});
 r.effects.stepShots([],{onHit:()=>{}});assert.equal(r.effects.state.hazards.length,1);assert.equal(r.effects.state.hazards[0].sourceKey,e.key);assert.equal(r.effects.state.hazards[0].tick,500);
});
test('boss defeat event once and checkpoint does not respawn slain boss',()=>{
 const {r,e,kills,party}=setup();assert.equal(r.damageEnemy(e.key,999999,e.wx),true);assert.equal(r.damageEnemy(e.key,999999,e.wx),false);assert.equal(kills.length,1);assert.equal(kills[0].bossFlag,'sentinel_road');
 const cp=r.snapshot(),restored=setup('road_sentinel',{party,checkpoint:cp});
 for(let i=0;i<80;i++)restored.r.tick(50);
 assert.equal(restored.kills.length,0);assert.equal([...restored.r.entities.values()].filter(x=>x.isBoss&&!x.dead).length,0);
});
test('boss fall restores encounter with new generation, no reward; grave summons return entities',()=>{
 const {r,e,kills}=setup('crypt_sentinel');e.hp=e.maxHp*.4;e.type.attacks.burrow.onEnd(e);
 assert.equal([...r.entities.values()].filter(x=>x.minion).length,2);
 e.dead=true;e.fell=true;e.deathT=0;for(let i=0;i<22;i++)r.tick(50);
 assert.equal(kills.length,0);const next=[...r.entities.values()].find(x=>x.isBoss&&!x.dead);assert.equal(next.generation,1);assert.equal(next.hp,next.maxHp);
});
test('ordinary secret bosses use trusted runtime; unsupported special maps and unapproved barriers remain gated',()=>{
 const secrets=Object.keys(MAPS).filter(k=>MAPS[k].boss?.secret);
 const special=Object.keys(MAPS).filter(k=>MAPS[k].boss&&(MAPS[k].mode||MAPS[k].dailyBoss||MAPS[k].curse||k.startsWith('lair_')));
 const unsupported=Object.keys(MAPS).filter(k=>MAPS[k].boss&&!SUPPORTED_STORY_BOSSES.includes(MAPS[k].boss.t));
 assert.ok(secrets.length>0);assert.ok(special.length>0);
 for(const map of secrets){const {e}=setup(map,{barrierProgress:{broken:new Set(),flags:{}}});assert.equal(e.typeId,MAPS[map].boss.t);}
 for(const map of new Set(['road3','crypt3',...special,...unsupported])){
  assert.throws(()=>setup(map),/unsupported (enemy lifecycle map|story terrain|story map)/,map);
 }
 assert.throws(()=>createStoryEnemyRuntime('unknown_test_map',{party:[],resolveDamage:()=>false}),/unsupported enemy lifecycle map/);
});
