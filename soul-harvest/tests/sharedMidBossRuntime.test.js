import test from 'node:test';
import assert from 'node:assert/strict';
import {createStoryEnemyRuntime,SUPPORTED_STORY_BOSSES} from '../src/server/storyEnemyRuntime.js';
import {verticalViewAnchor} from '../src/game/core/viewRules.js';
import {enemyStats,scalePartyEncounter} from '../src/game/combat/enemyRules.js';
import {MAPS} from '../src/game/world/maps.js';
const setup=(map,extra={})=>{
 const b=MAPS[map].boss,party=[{id:'a',map,x:b.x+100,y:b.y-30,h:34,hp:100,level:20,dir:1,onGround:true,clock:0,vx:0,vy:0},{id:'b',map,x:b.x-100,y:b.y-30,h:34,hp:100,level:20,dir:1,onGround:true,clock:0,vx:0,vy:0}];
 const opts={party,random:()=>.2,resolveDamage:()=>false,...extra};
 const r=createStoryEnemyRuntime(map,opts),e=[...r.entities.values()].find(e=>e.isBoss);return {r,e,party:opts.party,opts};
};
test('Toad pull applies only to contacted seats and restores pending reel',()=>{
 const {r,e,party,opts}=setup('swamp_sentinel');
 e.begin(e.type.attacks.tongue);e.atk.onStart(e);
 Object.assign(e,{state:'active',stateT:160,dir:1,vx:0});
 party[0].x=e.wx+100;party[0].y=e.y;party[1].x=e.wx-100;party[1].y=e.y;
 e.runAttack(16);assert.deepEqual(e.reelSeats,['a']);
 const cp=r.snapshot(),resumed=setup('swamp_sentinel',{...opts,checkpoint:cp}),t=resumed.r.entities.get(e.key);
 t.runAttack(16);assert.equal(party[0].vx,-9);assert.equal(party[0].vy,-3);assert.equal(party[1].vx,0);assert.equal(t.reeled,true);
 party[0].vx=0;t.runAttack(16);assert.equal(party[0].vx,0);
});
test('Artificer turret uses original level and survives checkpoint',()=>{
 const {r,e,party,opts}=setup('clock_sentinel');e.type.attacks.turret.onStart(e);
 const t=[...r.entities.values()].find(x=>x.typeId==='turret');assert.ok(t);assert.equal(t.turretOwnerKey,e.key);assert.equal(t.level,12);assert.equal(t.cool,600);
 const expected=scalePartyEncounter(enemyStats(t.type,{level:12,playerLevel:20}),2);assert.equal(t.maxHp,expected.maxHp);
 const resumed=setup('clock_sentinel',{...opts,checkpoint:r.snapshot()}).r,rt=resumed.entities.get(t.key);
 rt.begin(rt.type.attacks.bolt);rt.atk.onStart(rt);assert.equal(resumed.effects.state.shots[0].sourceKey,t.key);
});
test('Artificer raw beam and bomb hazards and Toad poison persist',()=>{
 for(const [map,key,style] of [['clock_sentinel','bombs','nova'],['swamp_sentinel','spit','poison']]){
  const {r,e}=setup(map);e.type.attacks[key].onStart(e);assert.equal(r.effects.state.shots.length,3);
  r.effects.state.shots.splice(1);Object.assign(r.effects.state.shots[0],{wx:e.wx,y:MAPS[map].floor-10,vx:0,vy:10});
  r.effects.stepShots([],{onHit:()=>{}});assert.equal(r.effects.state.hazards.length,1);assert.equal(r.effects.state.hazards[0].style,style);assert.equal(r.effects.state.hazards[0].sourceKey,e.key);
 }
 const {r,e}=setup('clock_sentinel');e.type.attacks.arc.onStart(e);assert.equal(r.effects.state.hazards[0].style,'beam');assert.equal(r.effects.state.hazards[0].w,360);
});
test('Rime Troll uses trusted logical ceiling and source-keyed shrapnel',()=>{
 const {r,e,party}=setup('frost_sentinel');e.hp=e.maxHp*.4;e.type.attacks.pound.onStart(e);assert.equal(r.effects.state.hazards.length,6);
 assert.equal(r.effects.state.hazards[0].ceil,Math.max(90,verticalViewAnchor(party[0].y,620)));
 e.type.attacks.boulder.onStart(e);assert.equal(r.effects.state.shots.length,2);
 r.effects.state.shots.splice(1);Object.assign(r.effects.state.shots[0],{wx:e.wx,y:MAPS.frost_sentinel.floor-10,vx:0,vy:10});
 r.effects.stepShots([],{onHit:()=>{}});assert.equal(r.effects.state.shots.length,4);assert.ok(r.effects.state.shots.every(o=>o.sourceKey===e.key&&o.dmg===10));
});
test('dynamic main boss maps remain gated',()=>{
 for(const map of ['swamp3','clock3','frost3'])assert.throws(()=>setup(map));
 for(const id of ['toadking','artificer','rimetroll'])assert.ok(SUPPORTED_STORY_BOSSES.includes(id));
});
