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

test('NPCs and doors have independent interaction zones; expansion entrances avoid all nearby fixtures',()=>{
 for(const [id,m] of Object.entries(MAPS)){
  for(const p of m.portals||[]){
   for(const n of m.npcs||[])if(Math.abs(n.y-p.y)<75)assert.ok(Math.abs(n.x-p.x)>=(p.id==='expedition'?160:120),id+'/'+p.id+' overlaps '+(n.quest||n.kind));
   if(p.id!=='expedition')continue;
   assert.ok(m.ground.some(([x,y,w])=>y===p.y&&p.x>=x+60&&p.x<=x+w-60),id+' unsupported entrance');
   for(const q of m.portals)if(q!==p&&Math.abs(p.y-q.y)<75)assert.ok(Math.abs(p.x-q.x)>=120,id+' door overlap');
   for(const q of [m.waystone,...(m.chests||[])].filter(Boolean))if(Math.abs(p.y-q.y)<75)assert.ok(Math.abs(p.x-q.x)>=120,id+' fixture overlap');
  }
 }
});
