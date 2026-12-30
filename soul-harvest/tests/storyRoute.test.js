import test from 'node:test';
import assert from 'node:assert/strict';
import {findRoute,trackedQuest,selectedObjective,nearestObjective} from '../src/game/world/storyRoute.js';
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

test('locked Lair shortcut is never used even in prerequisite planning',()=>{
 const m={haven:{portals:[{to:'hall',label:'Lair of the Seven (shortcut)',need:'lair_gate_clear'},{to:'path'}]},path:{portals:[{to:'hall',need:'lair_gate_clear'}]},hall:{portals:[]}};
 assert.equal(findRoute(m,'haven','hall',{},true).first.to,'path');
 assert.equal(findRoute(m,'haven','hall',{lair_gate_clear:true}).first.to,'hall');
 assert.notEqual(findRoute(MAPS,'haven','boss_lair',{},true)?.first?.id,'lair');
});
test('explicit tracking selection survives other accepted quests; stop remains stopped',()=>{
 const q={a:{},b:{}},s={a:'active',b:'active'},t={road:{}};
 assert.equal(selectedObjective(q,s,t,'a'),'a');
 assert.equal(selectedObjective(q,s,t,'none'),'none');
 assert.equal(selectedObjective(q,s,t,null),'story');
 assert.equal(selectedObjective(q,{a:'done',b:'active'},t,'a'),'story');
 assert.equal(selectedObjective(q,s,t,'trial:road'),'trial:road');
 assert.equal(selectedObjective(q,s,t,'trial:missing'),'story');
});
test('objective selection ignores unreachable maps and prefers nearest reachable relic',()=>{
 const m={a:{portals:[{to:'b',need:'locked'},{to:'c',x:20}]},b:{portals:[]},c:{portals:[]}};
 assert.equal(nearestObjective(m,'a',{},[{map:'b'},{map:'c'}]).map,'c');
 assert.equal(nearestObjective(m,'a',{},[{map:'a',point:{x:90}},{map:'a',point:{x:12}}],10).point.x,12);
});
