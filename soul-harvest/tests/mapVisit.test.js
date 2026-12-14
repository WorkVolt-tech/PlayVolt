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
test('private training is invisible and experimental solo combat modes remain isolated',()=>{
 assert.equal(peerVisible({map:'practice_lab',x:0,y:0},'practice_lab'),false);
 assert.equal(sharedCombatMap('boss_lair'),false);
 assert.equal(sharedCombatMap('haven'),true);
});
