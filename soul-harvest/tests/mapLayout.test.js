import test from 'node:test';
import assert from 'node:assert/strict';
import {MAPS} from '../src/game/world/maps.js';
import {layoutMaps,mapEdges,isCampaignArea} from '../src/game/world/mapLayout.js';
const catalogue=Object.entries(MAPS).map(([id,m])=>({id,links:(m.portals||[]).map(p=>({to:p.to,sealed:Boolean(p.need||p.dailyBoss)}))}));
test('every actual catalogue location has a unique stable map position',()=>{
 const layout=layoutMaps(catalogue);
 assert.equal(Object.keys(layout).length,catalogue.length);
 assert.equal(new Set(Object.values(layout).map(String)).size,catalogue.length);
 assert.ok(Object.values(layout).every(p=>p.every(n=>Number.isInteger(n)&&n>=0)));
 assert.deepEqual(layout,layoutMaps(catalogue));
});
test('all ten chapter bosses and the frontier are represented',()=>{
 const flags=['crimson_warden','thornwing','bone_colossus','bog_mother','clockwork_knight','frost_wraith','seraph','devourer','echo_archivist','echo_sovereign'];
 for(const flag of flags){const id=Object.keys(MAPS).find(k=>MAPS[k].boss?.flag===flag);assert.ok(id,flag);assert.ok(isCampaignArea(id),id);}
 for(const id of ['echo_frontier','echo_archive','echo_throne','ascension_tower'])assert.ok(isCampaignArea(id));
});
test('frontier and tower seals survive unrestricted return portals',()=>{
 const edges=mapEdges(catalogue);
 for(const [from,to] of [['abyss2','echo_frontier'],['echo_archive','echo_throne'],['echo_throne','ascension_tower']]){
  const edge=edges.find(e=>e.key===[from,to].sort().join('|'));assert.ok(edge);assert.equal(edge.sealed,true);
 }
 assert.ok(edges.every(e=>e.from!==e.to));
});
test('future locations are placed automatically',()=>{
 const maps=[...catalogue,{id:'future_test_area',links:[{to:'echo_throne',sealed:false}]}];
 assert.ok(layoutMaps(maps).future_test_area);
});
