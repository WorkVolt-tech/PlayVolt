import test from 'node:test';
import assert from 'node:assert/strict';
import {createChallengeLifecycle} from '../src/server/storyChallengeLifecycle.js';
import {lairDay,lairBossIndex} from '../src/game/combat/lairCalendar.js';
const now=Date.UTC(2026,11,15,16),args={now,runId:'run-1',anchor:1100};
const advance=x=>{for(let i=0;i<80;i++){const a=x.tick(50);if(a.length)return a;}return [];};
test('server owns all four challenge rosters and advances only after real defeats',()=>{
 const daily=['morph','beast','speed','summon','magic','ranged','physical'][lairBossIndex(lairDay(now))];
 for(const map of ['lair_chamber_'+daily,'curse_blood','trial','ascension_tower']){
  const a=createChallengeLifecycle(map,args),first=advance(a);assert.ok(first.length,map);
  assert.equal(a.defeat(first[0].key,{hp:0,fell:true}),null);assert.deepEqual(advance(a),[]);
  for(const d of first)a.defeat(d.key,{hp:0});
  assert.equal(a.defeat(first[0].key,{hp:0}),null);
  const b=createChallengeLifecycle(map,{...args,checkpoint:a.snapshot()});
  assert.deepEqual(advance(a),advance(b));assert.equal(a.snapshot().stage,2);
 }
});
