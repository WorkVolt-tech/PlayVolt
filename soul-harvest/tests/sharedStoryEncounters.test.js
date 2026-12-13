import test from 'node:test';
import assert from 'node:assert/strict';
import {enemyStats,enemyIncomingDamage,partyEncounterBalance,scalePartyEncounter,enemyTarget} from '../src/game/combat/enemyRules.js';
import {encounterBalance,journeyBalance} from '../src/game/combat/difficulty.js';
import {MAPS} from '../src/game/world/maps.js';
import {storyEncounterCatalogue,regionalEnemy,storySpawnPosition} from '../src/game/world/encounterCatalogue.js';
import {createStoryEncounters} from '../src/server/storyEncounters.js';
test('original enemy scaling preserved across story levels, bosses, elites and journeys',()=>{
 const type={hp:65,w:20,h:62};
 for(const level of [1,5,12,20])for(const journey of [0,3,7])for(const elite of [false,true])for(const boss of [false,true]){
  const pl=level+10,mul=.55+.09*level,b=encounterBalance(level,pl),j=journeyBalance(journey),tough=boss?b.bossHp*j.bossHp:b.enemyHp*j.hp;
  const s=enemyStats(type,{level,playerLevel:pl,journey,elite,boss,hp:boss?560:undefined});
  assert.equal(s.hp,Math.max(1,Math.round((boss?560:type.hp*mul)*(elite?3.2:1)*tough)));
  assert.equal(s.xpMul,mul*(elite?4:1)*j.xp);
  assert.equal(s.w,type.w*(elite?1.2:1));
 }
});
test('enemy defense, freeze, hex, stagger and directional shield',()=>{
 const e={wx:100,dir:1,type:{frontGuard:true},state:'chase',mutationId:'armored',broken:0,frozen:0};
 assert.equal(enemyIncomingDamage(e,100,200,0),47);
 assert.equal(enemyIncomingDamage(e,100,0,0),78);
 e.frozen=100;e.hexT=100;e.broken=100;
 assert.equal(enemyIncomingDamage(e,100,200,0),158);
 assert.equal(enemyIncomingDamage({...e,hidden:true},100,200,0),0);
});
test('same party balance coefficients as existing co-op and no HP rescale on current generation',()=>{
 const base={hp:100,dmgMul:1,xpMul:1};
 for(let n=1;n<=4;n++){
  const b=partyEncounterBalance(n),s=scalePartyEncounter(base,n);
  assert.equal(s.hp,Math.round(100*(1+.75*(n-1))));
  assert.equal(s.dmgMul,1+.15*(n-1));assert.equal(s.xpMul,1+.25*(n-1));assert.equal(s.partySize,n);assert.equal(s.baseHp,100);assert.equal(b.size,n);
 }
 assert.equal(base.hp,100);assert.equal(partyEncounterBalance(99).size,4);assert.equal(partyEncounterBalance(0).size,1);
});
test('original map descriptors, spawn positions and boss identifiers',()=>{
 for(const [id,m] of Object.entries(MAPS)){
  const c=storyEncounterCatalogue(id);assert.equal(c.enemies.length,(m.spawns||[]).length);
  assert.equal(c.boss?.key,m.boss?'boss_'+m.boss.flag:undefined);
  for(const [i,sp] of (m.spawns||[]).entries()){const d=c.enemies[i];assert.equal(d.key,'s'+i);assert.equal(d.x,sp.x);assert.equal(d.surfaceY,sp.y);}
 }
 assert.equal(storyEncounterCatalogue('constructor'),null);
 assert.equal(regionalEnemy('wood','skeleton',0),'bramble_husk');assert.equal(regionalEnemy('wood','skeleton',2),'skeleton');
 assert.deepEqual(storySpawnPosition({x:10,surfaceY:100,elite:true},{h:50}),{x:10,y:68});
 assert.deepEqual(storySpawnPosition({x:10,surfaceY:100,elite:true},{h:50,flying:true}),{x:10,y:100});
});
test('server encounter provisioning uses source map and trusted party; target excludes unavailable members',()=>{
 const types={skeleton:{hp:65,w:20,h:62},bat:{hp:38,w:26,h:22,flying:true}};
 const party=Array.from({length:4},(_,i)=>({id:String(i),map:'road1',level:1+i,x:700+i*10,y:317,hp:120,connected:true}));
 const one=createStoryEncounters('road1',{types,party:party.slice(0,1)}),four=createStoryEncounters('road1',{types,party});
 assert.equal(one.enemies[0].wx,700);assert.equal(one.enemies[0].y,317);assert.equal(four.partySize,4);
 assert.equal(four.enemies[0].hp,Math.round(one.enemies[0].hp*3.25));assert.equal(four.playerLevel,4);
 assert.equal(enemyTarget(four.enemies[0],[{...party[0],dead:true},{...party[1],map:'haven'},{...party[2],connected:false},party[3]]).id,'3');
 assert.throws(()=>createStoryEncounters('road1',{types:{},party}));
 assert.throws(()=>createStoryEncounters('not_a_map',{types,party}));
});
