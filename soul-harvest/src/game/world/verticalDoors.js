// Doors follow the way they lead. A passage down is a stairwell under the floor and comes out on a high ledge;
// a passage up is a door at the top of a climb and comes out at the bottom of the next room.
// Everything is added under or above the original rooms: floors, spawns, relics, chests and gates keep their coordinates.
export const WELL_DEPTH=160,WELL_WIDTH=180;
const LANDING=40,STEP=80,ENTRY_WIDTH=160;
const OPPOSITE={left:'right',right:'left',up:'down',down:'up'};
const overlaps=(a,aw,b,bw)=>a<b+bw&&a+aw>b;

// [map, door, direction]; the door on the other side always gets the opposite direction.
export const VERTICAL_PASSAGES=[
 ['haven','trial','down'],['road1','forest','up'],['road2','crypt','down'],['road3','top','up'],
 ['wood1','canopy','up'],['keep2','throne','up'],['clock1','top','up'],
 ['crypt1','chapel','down'],['crypt2','swamp','down'],['swamp1','village','down'],
 ['frost1','pass','up'],['sanc1','spire','up'],['sanc2','abyss','down'],['abyss2','echo_frontier','up'],
 ...['road1','keep1','wood1','crypt1','swamp1','clock1','frost1','sanc1','abyss1'].map(id=>[id,'expedition','down']),
 ...['keep','crypt','clock','frost','abyss'].map(r=>[r+'_reliquary','curse','down']),
 ...['morph','beast','speed','summon','magic','ranged','physical'].map(k=>['boss_lair',k,'down']),
];
// Doors that already stand at the end of a climb or a descent.
const BUILT=new Set(['road2.crypt','road3.top','wood1.canopy','keep2.throne','clock1.top','crypt2.swamp']);
// Doors lifted onto a new landing: [door x, landing y, extra one-way steps].
const LANDINGS={
 'road1.forest':[1115,112,[[1050,112,130]]],
 'frost1.pass':[1665,320,[[1600,480,100],[1480,400,100],[1600,320,130]]],
 'sanc1.spire':[2465,300,[[2230,385,110],[2400,300,130]]],
 'abyss2.echo_frontier':[1155,300,[[940,385,110],[1090,300,130]]],
 // arrivals that only needed the door moved
 'trial.start':[120,182,[]],'wood3.west':[60,860,[]],
};

// Where the signpost stands: at the foot of the climb, or at the edge of the way down. [x, y]
const SIGNS={'road1.forest':[1170,350],'road2.crypt':[680,300],'road3.top':[590,960],'wood1.canopy':[170,580],'keep2.throne':[1930,740],
 'clock1.top':[380,1360],'crypt2.swamp':[385,200],'frost1.pass':[1590,660],'sanc1.spire':[2130,660],'abyss2.echo_frontier':[1065,580],
 'trial.start':[235,350]};

const floorSlabs=map=>map.ground.filter(g=>g[1]===map.floor);
function cutStrips(list,hx,hw){
 return list?.flatMap(([x,y,w,...rest])=>!overlaps(x,w,hx,hw)?[[x,y,w,...rest]]:[[x,y,hx-x,...rest],[hx+hw,y,x+w-hx-hw,...rest]].filter(s=>s[2]>0));
}
function digWell(map,hx,hw){
 const floor=map.floor,bottom=floor+WELL_DEPTH;
 for(const g of floorSlabs(map))g[3]=Math.max(g[3],WELL_DEPTH+LANDING);
 map.ground=map.ground.flatMap(g=>g[1]===floor?cutStrips([g],hx,hw):[g]);
 map.ground.push([hx,bottom,hw,LANDING]);
 map.h=Math.max(map.h,bottom+LANDING);
 if(map.bogs)map.bogs=cutStrips(map.bogs,hx,hw);
 if(map.ice)map.ice=cutStrips(map.ice,hx,hw);
 (map.wells??=[]).push([hx,hw]);
 return bottom;
}
// The nearest stretch of plain floor that covers no person, door, chest, hill or other stairwell.
export function wellSite(map,preferred,width=WELL_WIDTH){
 const floor=map.floor,fixtures=[...(map.npcs||[]),...(map.portals||[]),...(map.chests||[]),...(map.relics||[]).map(([x,y])=>({x,y})),...(map.qitems||[]).map(([x,y])=>({x,y})),...(map.waystone?[map.waystone]:[])].filter(o=>Math.abs(o.y-floor)<75&&o!==preferred.door);
 let best=null;
 for(const [left,,w] of floorSlabs(map))for(let x=left===0?20:left+20;x+width<=left+w;x+=10){
  if(x+width>left+w-20&&left+w!==map.w)continue;
  if(fixtures.some(o=>o.x>x-30&&o.x<x+width+30))continue;
  if(map.ground.some(([gx,gy,gw,gh])=>gy<floor&&gy+gh>floor-70&&overlaps(gx,gw,x-10,width+20)))continue;
  if((map.breakables||[]).some(b=>overlaps(b.x,b.w,x-10,width+20)))continue;
  if((map.movers||[]).some(m=>m[1]>floor-40&&overlaps(m[0],m[2],x,width)))continue;
  const wet=[...(map.bogs||[]),...(map.ice||[])].some(([sx,,sw])=>overlaps(sx,sw,x,width))?300:0;
  const cost=Math.abs(x+width/2-preferred.x)+wet;if(!best||cost<best.cost)best={x,cost};
 }
 if(!best)throw Error('No room for a stairwell in '+map.name);
 return best.x;
}
// Way down from the middle of a room: planks bridge the hole, so walkers and bosses still cross the floor.
function sinkDoor(map,door){
 const hx=wellSite(map,{x:door.x,door}),bottom=digWell(map,hx,WELL_WIDTH);
 map.plats.push([hx,map.floor,WELL_WIDTH],[hx+WELL_WIDTH-70,map.floor+STEP,70]);
 door.x=hx+WELL_WIDTH/2;door.y=bottom;
 return [hx-16,map.floor];
}
// Arriving from below: an open stairwell at the room's left end.
function arriveBelow(map,door){
 const bottom=digWell(map,0,ENTRY_WIDTH);
 map.plats.push([ENTRY_WIDTH-70,map.floor+STEP,70]);
 door.x=40;door.y=bottom;
 const sign=[ENTRY_WIDTH+16,map.floor];
 if(map.waystone&&map.waystone.y===map.floor&&map.waystone.x<ENTRY_WIDTH+40)map.waystone.x=ENTRY_WIDTH+70;
 return sign;
}
// Arriving from above: a stone ledge at the room's left end with steps down.
function arriveAbove(map,door,rise){
 const top=map.floor-rise;
 map.ground.push([0,top,130,20]);
 for(let y=top+STEP,right=true;y<map.floor-20;y+=STEP,right=!right)map.plats.push(right?[140,y,100]:[20,y,100]);
 door.x=40;door.y=top;
 return [256,map.floor];
}
export function arrangeVerticalDoors(maps){
 const find=(id,p)=>{const d=maps[id]?.portals.find(q=>q.id===p);if(!d)throw Error('Unknown passage '+id+'.'+p);return d;};
 const lift=(id,door)=>{const [x,y,steps]=LANDINGS[id+'.'+door.id];door.x=x;door.y=y;maps[id].plats.push(...steps.map(s=>[...s]));};
 for(const [id,pid,dir] of VERTICAL_PASSAGES){
  const map=maps[id],door=find(id,pid),target=maps[door.to],back=find(door.to,door.at);
  door.dir=dir;back.dir=OPPOSITE[dir];
  const sign=(m,mapId,d,at)=>{at=SIGNS[mapId+'.'+d.id]||at;if(at)(m.signs??=[]).push([...at,d.dir,maps[d.to].name]);};
  sign(map,id,door,BUILT.has(id+'.'+pid)?null:dir==='down'?sinkDoor(map,door):lift(id,door));
  sign(target,door.to,back,LANDINGS[door.to+'.'+back.id]?lift(door.to,back):dir==='down'?arriveAbove(target,back,target.mode?STEP*2:STEP*3):arriveBelow(target,back));
 }
 // Every other ordinary passage runs sideways, from one room's right end to the next one's left end.
 for(const m of Object.values(maps))for(const p of m.portals||[])if(!p.dir&&!p.shortcut&&!p.opens&&!p.need?.startsWith('sc_'))p.dir=p.x<m.w/2?'left':'right';
}
