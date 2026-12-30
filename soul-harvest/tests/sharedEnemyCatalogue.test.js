import test from 'node:test';
import assert from 'node:assert/strict';
import {STORY_ENEMY_STATS,BASE_ENEMY_STATS,BOSS_STATS,WARDEN_STATS,applyEnemyVariants} from '../src/game/combat/enemyCatalogue.js';
import {SOUL} from '../src/game/combat/souls.js';
import {MAPS} from '../src/game/world/maps.js';
import {storyEncounterCatalogue} from '../src/game/world/encounterCatalogue.js';
import {createStoryEncounters} from '../src/server/storyEncounters.js';
test('original base and variant stats and soul identity',()=>{
 assert.equal(Object.keys(BASE_ENEMY_STATS).length,6);
 assert.equal(Object.keys(STORY_ENEMY_STATS).length,53);
 assert.equal(STORY_ENEMY_STATS.skeleton.hp,65);
 assert.equal(STORY_ENEMY_STATS.bat.flying,true);
 assert.equal(STORY_ENEMY_STATS.bramble_husk.hp,75);
 assert.equal(STORY_ENEMY_STATS.crypt_ghoul.speed,1.3*1.3);
 assert.equal(STORY_ENEMY_STATS.echo_scribe.minion,'void_husk');
 assert.equal(STORY_ENEMY_STATS.frostbound_knight.frontGuard,true);
 assert.equal(STORY_ENEMY_STATS.void_wraith.soul,SOUL.voidphase);
 const augmented=applyEnemyVariants(Object.fromEntries(Object.entries(BASE_ENEMY_STATS).map(([id,t])=>[id,{...t,ai:()=>id}])));
 assert.equal(augmented.bramble_husk.ai(),'skeleton');
 assert.equal(augmented.bramble_husk.hurtId,'bramble_husk');
});
test('original boss data and inherited boss stats',()=>{
 assert.equal(Object.keys(BOSS_STATS).length,17);
 assert.equal(WARDEN_STATS.hp,900);assert.equal(WARDEN_STATS.blade.len,56);
 assert.equal(BOSS_STATS.roadwarden.hp,560);assert.equal(BOSS_STATS.archivist.hp,BOSS_STATS.gravekeeper.hp);
 assert.equal(BOSS_STATS.sovereign.flying,true);assert.equal(BOSS_STATS.sovereign.hurtId,'sovereign');
 assert.equal(BOSS_STATS.turret.isBoss,undefined);
});
test('all existing campaign descriptors resolve to real original types',()=>{
 let ordinary=0,bossCount=0,provisioned=0;
 for(const id of Object.keys(MAPS)){
  const c=storyEncounterCatalogue(id);
  for(const s of c.enemies){assert.ok(STORY_ENEMY_STATS[s.type]?.hp>0);ordinary++;}
  if(c.boss){assert.ok(STORY_ENEMY_STATS[c.boss.type]?.hp>0);bossCount++;}
  if(c.special)continue;
  const r=createStoryEncounters(id,{party:[{id:'a',map:id,level:1,hp:100,connected:true}]});
  assert.equal(r.enemies.length,c.enemies.length);
  assert.equal(r.boss?.key,c.boss?.key);
  for(const e of [...r.enemies,...(r.boss?[r.boss]:[])]){assert.ok(Number.isFinite(e.hp)&&e.hp>0);assert.equal(e.hp,e.maxHp);}
  provisioned++;
 }
 assert.equal(ordinary,644);assert.equal(bossCount,30);assert.ok(provisioned>0);
});
