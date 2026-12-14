import test from 'node:test';
import assert from 'node:assert/strict';
import {advanceMapVisit,mapVisit,onMapVisit,sameMapVisit,peerVisible,sharedCombatMap} from '../src/game/mapVisit.js';
test('fresh visit fences old response even on same-map return',()=>{
 let calls=0;
 const unsubscribe=onMapVisit(()=>calls++);
 let old={map:'haven',mapVisit:mapVisit()};
 for(let i=0;i<10000;i++){
  advanceMapVisit();
  const next={map:i%3===1?'crypt':'haven',mapVisit:mapVisit()};
  assert.equal(sameMapVisit(old,next),false);
  assert.equal(sameMapVisit(next,{...next}),true);
  assert.equal(peerVisible({...next,x:1,y:2,away:true},next.map),false);
  assert.equal(peerVisible({...next,x:1,y:2},next.map),true);
  assert.equal(peerVisible({...next,x:1,y:2},'other'),false);
  old=next;
 }
 unsubscribe();advanceMapVisit();assert.equal(calls,10000);
});
test('all adventure modes can synchronize; private training remains non-rewarding',()=>{
 assert.equal(peerVisible({map:'practice_lab',x:0,y:0},'practice_lab'),false);
 for(const map of ['boss_lair','lair_chamber_morph','lair_chamber_summon','curse_blood','curse_abyss','ascension_tower','trial'])assert.equal(sharedCombatMap(map),true);
 assert.equal(sharedCombatMap('haven'),true);
});
