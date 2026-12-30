import test from 'node:test';
import assert from 'node:assert/strict';
import {MAPS} from '../src/game/world/maps.js';
import {VERTICAL_PASSAGES} from '../src/game/world/verticalDoors.js';
import {SIDE_VECTOR,cleanOverviewLayout,mapEdges,isShortcutEdge,regionalMap,directAreaLayout,routeMapEdges,visibleMapEdges} from '../src/game/world/mapLayout.js';
import {stepRun,stepJump,stepGravity,integrateMovement} from '../src/game/combat/movementRules.js';
const OPPOSITE={left:'right',right:'left',up:'down',down:'up'};
const catalogue=Object.entries(MAPS).map(([id,m])=>({id,region:m.region,width:m.w,links:m.portals}));
const door=(id,p)=>MAPS[id].portals.find(q=>q.id===p);

test('every ordinary door leads one way and its other side leads back the opposite way',()=>{
 for(const [id,m] of Object.entries(MAPS))for(const p of m.portals){
  if(p.shortcut)continue;
  assert.ok(SIDE_VECTOR[p.dir],id+'.'+p.id);
  assert.equal(door(p.to,p.at).dir,OPPOSITE[p.dir],id+'.'+p.id);
  if(p.dir==='left')assert.ok(p.x<m.w/2,id+'.'+p.id);
  if(p.dir==='right')assert.ok(p.x>m.w/2,id+'.'+p.id);
 }
});
test('the world map draws each room on the side its door leads to',()=>{
 const check=(layout,edges)=>{for(const e of edges)if(!isShortcutEdge(e))for(const d of e.doors){const v=SIDE_VECTOR[d.side],a=layout[d.from],b=layout[d.to];assert.ok((b[0]-a[0])*v[0]+(b[1]-a[1])*v[1]>0,d.from+'.'+d.id);}};
 const edges=mapEdges(catalogue),world=cleanOverviewLayout(catalogue,edges);check(world,edges);routeMapEdges(world,visibleMapEdges(edges));
 for(const region of new Set(catalogue.map(m=>m.region))){const r=regionalMap(catalogue,region);check(r.layout,r.edges);}
 for(const m of catalogue){const local=directAreaLayout(catalogue,m.id),normal=m.links.filter(d=>!d.shortcut);assert.equal(new Set(Object.values(local).map(String)).size,Object.keys(local).length);
  for(const d of normal){const v=SIDE_VECTOR[d.dir],a=local[m.id],b=local[d.to];assert.ok((b[0]-a[0])*v[0]+(b[1]-a[1])*v[1]>0,m.id+'.'+d.id);}
 }
});
test('stairwells keep people, doors and chests of the floor above on solid ground',()=>{
 for(const [id,m] of Object.entries(MAPS))for(const [hx,hw] of m.wells||[])
  for(const o of [...(m.npcs||[]),...m.portals,...(m.chests||[]),...(m.waystone?[m.waystone]:[])])if(Math.abs(o.y-m.floor)<20)assert.ok(o.x<hx||o.x>hx+hw,id+' fixture over stairwell at '+o.x);
});

// Real movement rules: run, jump, double jump and drop, with no unlocked ability.
const kit={stats:{speed:0},ids:{}},moves={trait:{}},none=new Set();
const surfaces=m=>[...m.ground.map(([wx,y,w,h])=>({wx,y,w,h,kind:'solid'})),...m.plats.map(([wx,y,w])=>({wx,y,w,h:14,kind:'plat'}))];
function hop(platforms,width,from,x,dir,hold,second,drop){
 const f={x,y:from.y-18,w:22,h:36,vx:0,vy:0,onGround:true,coyote:0,jumpBuf:0,airJumps:1,wallT:0,kickRise:0,atk:null,dir:dir||1,ice:0,mire:0};
 if(drop){f.dropPlat=from;f.y+=3;f.vy=2;f.onGround=false;}
 for(let t=0;t<130;t++){
  const go=t<hold?dir:0;stepRun(f,16.67,go<0,go>0,kit,moves,0);
  if(!drop&&(t===0||t===second)){f.jumpBuf=100;stepJump(f,false,go<0,go>0,none);}
  stepGravity(f,16.67,!drop,false,none);integrateMovement(f,platforms,width,false);
  if(f.onGround){const p=platforms.find(p=>Math.abs(f.y+18-p.y)<1&&f.x+11>p.wx&&f.x-11<p.wx+p.w);return p||null;}
 }
 return null;
}
function reach(m,start){
 const platforms=surfaces(m),at=platforms.filter(p=>Math.abs(p.y-start.y)<1&&start.x>=p.wx&&start.x<=p.wx+p.w),seen=new Set(at),queue=[...at];
 while(queue.length){
  const from=queue.shift(),near=from.w>700?platforms.flatMap(p=>[p.wx-40,p.wx+20,p.wx+p.w/2,p.wx+p.w+40]):[];
  const xs=[from.wx+12,from.wx+from.w/2,from.wx+from.w-12,...near].filter(x=>x>from.wx+2&&x<from.wx+from.w-2);
  for(const x of new Set(xs))for(const dir of [-1,0,1])for(const hold of dir?[14,30,130]:[0])for(const second of [-1,12,20,30])for(const drop of from.kind==='plat'&&second<0?[false,true]:[false]){
   const p=hop(platforms,m.w,from,x,dir,hold,second,drop);if(p&&!seen.has(p)){seen.add(p);queue.push(p);}
  }
 }
 return target=>[...seen].some(p=>Math.abs(p.y-target.y)<1&&target.x>=p.wx&&target.x<=p.wx+p.w);
}
// Rooms whose own climb needs moving lifts, checked by playing them.
const LIFTS=new Set(['clock1.top']);
test('every door up can be climbed to and every door down can be left again, both ways, with a plain double jump',()=>{
 const failed=[];
 // The stretch of main floor nearest the door: water and voids elsewhere in the room have their own moving pads.
 const slab=(m,d)=>{const away=g=>Math.max(g[0]-d.x,d.x-g[0]-g[2],0),g=m.ground.filter(g=>g[1]===m.floor).sort((a,b)=>away(a)-away(b)||b[2]-a[2])[0];return {x:g[0]+g[2]/2,y:g[1]};};
 for(const [id,pid] of VERTICAL_PASSAGES){
  const out=door(id,pid);
  for(const [mapId,d] of [[id,out],[out.to,door(out.to,out.at)]]){
   if(LIFTS.has(mapId+'.'+d.id))continue;
   const m=MAPS[mapId],base=slab(m,d);
   if(!reach(m,base)(d))failed.push(mapId+'.'+d.id+' cannot be reached from the floor');
   if(!m.ground.some(g=>g[1]===m.floor&&reach(m,d)({x:g[0]+g[2]/2,y:g[1]})))failed.push(mapId+'.'+d.id+' cannot get back to the floor');
  }
 }
 assert.deepEqual(failed,[]);
});
