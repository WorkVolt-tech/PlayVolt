import test from 'node:test';
import assert from 'node:assert/strict';
import {MAPS,REGIONS,TRIALS} from '../src/game/world/maps.js';
test('every sign identifies its real destination and reciprocal entrance',()=>{
 for(const [id,m] of Object.entries(MAPS)){
  assert.ok(REGIONS[m.region],id);
  const ids=new Set();
  for(const p of m.portals||[]){
   assert.ok(!ids.has(p.id),id+'/'+p.id);ids.add(p.id);
   const target=MAPS[p.to];assert.ok(target,id+'/'+p.id);
   assert.equal(p.destinationName,target.name);
   assert.ok(p.label===target.name||p.label.startsWith(target.name+' · '),p.label);
   const back=target.portals.find(q=>q.id===p.at);
   assert.ok(back,id+'/'+p.id);assert.equal(back.to,id);assert.equal(back.at,p.id);
  }
 }
});
test('shortcuts, daily doors and challenge exits retain their specific labels',()=>{
 const door=(id,p)=>MAPS[id].portals.find(q=>q.id===p);
 assert.equal(door('haven','east').label,'Crossroads');
 assert.equal(door('haven','lair').label,'Hall of the Seven · Shortcut');
 assert.equal(door('clock1','west').label,'Throne of the Warden');
 assert.equal(door('boss_lair','morph').label,'Vhalor’s Chamber · Monday UTC');
 assert.equal(door('abyss1','sc_in').label,'The Descent · Shortcut to far shore');
 assert.equal(door('ascension_tower','west').label,'The Empty Throne · Ends attempt');
 assert.equal(TRIALS.keep.unlocks,'Crimson Ramparts');
});
