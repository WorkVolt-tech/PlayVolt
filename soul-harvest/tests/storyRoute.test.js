import test from 'node:test';
import assert from 'node:assert/strict';
import {findRoute,trackedQuest} from '../src/game/world/storyRoute.js';
import {MAPS} from '../src/game/world/maps.js';
const maps={a:{portals:[{to:'d',need:'sc_shortcut'},{to:'b'}]},b:{portals:[{to:'c',need:'trial_road'}]},c:{portals:[{to:'d'}]},d:{portals:[]}};
test('locked shortcut is not recommended; identify first actual gate',()=>{
 assert.equal(findRoute(maps,'a','d'),null);
 const r=findRoute(maps,'a','d',{},true);
 assert.equal(r.first.to,'b');assert.equal(r.blocked.from,'b');assert.equal(r.blocked.portal.need,'trial_road');
});
test('unlocked route and opened shortcut',()=>{
 assert.equal(findRoute(maps,'a','d',{trial_road:true}).hops,3);
 assert.equal(findRoute(maps,'a','d',{sc_shortcut:true}).hops,1);
});
test('frontier and tower remain gated',()=>{
 for(const [from,to,flag] of [['abyss2','echo_frontier','devourer'],['echo_archive','echo_throne','echo_archivist'],['echo_throne','ascension_tower','echo_sovereign']]){
  assert.equal(findRoute(MAPS,from,to),null);
  assert.equal(findRoute(MAPS,from,to,{},true).blocked.portal.need,flag);
  assert.equal(findRoute(MAPS,from,to,{[flag]:true}).hops,1);
 }
});
test('invalid tracked quest is ignored, active ready-to-return quests remain tracked',()=>{
 assert.equal(trackedQuest({q:{}},{q:'active',bad:'active'},'bad'),'q');
 assert.equal(trackedQuest({q:{}},{q:'done'},'q'),null);
});
