import test from 'node:test';
import assert from 'node:assert/strict';
import {MAPS} from '../src/game/world/maps.js';
import {layoutMaps,mapEdges,isCampaignArea,routeMapEdges,areaPaths,directionalLayout,directAreaLayout,doorSide} from '../src/game/world/mapLayout.js';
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

test('every portal pair routes around unrelated room boxes, including Bone Pit exits',()=>{
 const maps=Object.entries(MAPS).map(([id,m])=>({id,links:m.portals}));
 const layout=layoutMaps(maps),edges=mapEdges(maps),routes=routeMapEdges(layout,edges);
 assert.equal(Object.keys(routes).length,edges.length);
 for(const e of edges){
  const r=routes[e.key];assert.deepEqual(r[0],layout[e.from]);assert.deepEqual(r.at(-1),layout[e.to]);
  for(let i=1;i<r.length;i++)assert.equal(Math.abs(r[i][0]-r[i-1][0])+Math.abs(r[i][1]-r[i-1][1]),.5);
  for(const [id,p] of Object.entries(layout))if(id!==e.from&&id!==e.to)assert.ok(!r.some(q=>q[0]===p[0]&&q[1]===p[1]),e.key+' obscured by '+id);
 }
 for(const target of ['crypt1','swamp1','crypt_sentinel'])assert.ok(routes[['crypt2',target].sort().join('|')],target);
 assert.ok(routes['crypt1|crypt2'].some(p=>p[1]!==layout.crypt2[1]),'Ossuary shortcut must bypass intervening rooms');
 assert.ok(routes['crypt2|swamp1'].some(p=>p[1]!==layout.crypt2[1]),'Rotting Mire connection must bypass intervening rooms');
});

test('all physical doors are represented exactly once, including parallel and internal shortcuts',()=>{
 const maps=Object.entries(MAPS).map(([id,m])=>({id,name:m.name,links:m.portals}));
 const edges=mapEdges(maps),actual=new Set(edges.flatMap(e=>e.doors.map(d=>d.from+'|'+d.id)));
 for(const m of maps){const paths=areaPaths(maps,m.id);assert.equal(paths.length,m.links.length);
  for(const p of paths){assert.equal(p.destination,MAPS[p.to].name);assert.equal(p.internal,p.to===m.id);assert.equal(actual.has(m.id+'|'+p.id),!p.internal);}
 }
 assert.equal(actual.size,maps.reduce((n,m)=>n+m.links.filter(p=>p.to!==m.id).length,0));
 const sanctuary=edges.filter(e=>e.from==='sanc1'&&e.to==='sanc3');assert.equal(sanctuary.length,2);
 assert.ok(sanctuary.some(e=>e.doors.every(d=>d.shortcut)));assert.ok(sanctuary.some(e=>e.doors.every(d=>!d.shortcut)));
 const r=routeMapEdges(layoutMaps(maps),edges);assert.notDeepEqual(r['sanc1|sanc3'],r['sanc1|sanc3|shortcut']);
});

test('direction-aware map and local diagrams match physical door sides',()=>{
 const maps=Object.entries(MAPS).map(([id,m])=>({id,width:m.w,links:m.portals}));
 const layout=directionalLayout(maps),edges=mapEdges(maps),routes=routeMapEdges(layout,edges);
 assert.equal(new Set(Object.values(layout).map(String)).size,maps.length);
 assert.deepEqual(layout,directionalLayout(maps));
 for(const e of edges){const r=routes[e.key];for(const [id,point,next] of [[e.from,r[0],r[1]],[e.to,r.at(-1),r.at(-2)]]){
  const side=e.doors.find(d=>d.from===id)?.side;if(side)assert.equal(next[0]-point[0],side==='left'?-.5:.5,e.key+' '+id);
 }for(const [id,p] of Object.entries(layout))if(id!==e.from&&id!==e.to)assert.ok(!r.some(q=>String(q)===String(p)),e.key+' overlap '+id);}
 for(const m of maps){const local=directAreaLayout(maps,m.id);const seen=new Set([m.id]);for(const d of m.links.slice().sort((a,b)=>Number(!!a.shortcut)-Number(!!b.shortcut)||a.x-b.x||a.y-b.y)){if(seen.has(d.to))continue;seen.add(d.to);assert.equal(Math.sign(local[d.to][0]-local[m.id][0]),doorSide(m,d)==='left'?-1:1);}}
});
