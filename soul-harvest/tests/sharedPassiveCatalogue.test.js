import test from 'node:test';
import assert from 'node:assert/strict';
import {SOULS,PASSIVE,PASSIVE_SLOTS_AT} from '../src/game/combat/souls.js';
import {applyPassiveSouls} from '../src/game/combat/storyCharacterRules.js';
import {soulPassivePower,SOUL_MAX_RANK} from '../src/game/combat/soulRankRules.js';
const kit=()=>({stats:{attr:{},elem:{}}});
test('every catalogued soul has a passive and all ranks aggregate exactly',()=>{
 for(const {id} of SOULS){assert.ok(Object.hasOwn(PASSIVE,id),id);for(let rank=1;rank<=SOUL_MAX_RANK;rank++){
  const k=kit(),expected=PASSIVE[id].stats(soulPassivePower(rank));applyPassiveSouls(k,{psouls:[id]},100,()=>rank);
  for(const [key,value] of Object.entries(expected))assert.deepEqual(k.stats[key],value,id+':'+key);
 }}
});
test('duplicate, unknown, locked and fourth passive slots cannot award stats',()=>{
 const k=kit();applyPassiveSouls(k,{psouls:['bat','bat','bone','ice']},100,()=>1);assert.equal(k.stats.as,3);assert.equal(k.stats.attr.str,2);assert.equal(k.stats.def,undefined);
 const q=kit();applyPassiveSouls(q,{psouls:['unknown','bat','bone']},1,()=>1);assert.deepEqual(q,kit());assert.deepEqual(PASSIVE_SLOTS_AT,[1,8,16]);
});
