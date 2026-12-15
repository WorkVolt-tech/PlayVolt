// Preserve the original world topology, insert campaign approaches, and place every expansion from its portal graph.
const anchors={"trial":[0,3],"haven":[0,2],"road1":[1,2],"road2":[2,2],"road3":[3,2],"wood1":[1,1],"wood2":[2,1],"wood3":[1,0],"crypt1":[2,3],"crypt2":[3,3],"crypt3":[2,4],"swamp1":[4,3],"swamp2":[5,3],"swamp3":[4,4],"keep1":[4,2],"keep2":[5,2],"keep3":[6,2],"clock1":[6,1],"clock2":[7,1],"clock3":[7,2],"frost1":[8,1],"frost2":[9,1],"frost3":[8,0],"sanc1":[9,2],"sanc2":[9,3],"sanc3":[10,2],"abyss1":[9,4],"abyss2":[8,4]};
const approach={"road":["road2","road3"],"keep":["keep2","keep3"],"wood":["wood1","wood2"],"crypt":["crypt1","crypt2"],"swamp":["swamp1","swamp2"],"clock":["clock1","clock2"],"frost":["frost1","frost2"],"sanctuary":["sanc1","sanc2"],"abyss":["abyss1","abyss2"]};
const extended={"echo_frontier":[24,15],"echo_archive":[27,15],"echo_throne":[30,15],"ascension_tower":[33,15],"lair_pilgrimage":[21,12],"lair_gate":[18,12],"boss_lair":[15,12]};
export function layoutMaps(maps){
 const ids=new Set(maps.map(m=>m.id)),placed={},used=new Set();
 const put=(id,x,y)=>{if(!ids.has(id)||placed[id]||used.has(x+','+y))return false;placed[id]=[x,y];used.add(x+','+y);return true;};
 for(const [id,[x,y]] of Object.entries(anchors))put(id,x*3,y*3);
 for(const [region,[from,to]] of Object.entries(approach)){
  const a=placed[from],b=placed[to];if(!a||!b)continue;
  for(const [i,suffix] of [[1,'approach'],[2,'sentinel']])put(region+'_'+suffix,a[0]+(b[0]-a[0])*i/3,a[1]+(b[1]-a[1])*i/3);
 }
 for(const [id,[x,y]] of Object.entries(extended))put(id,x,y);
 // Add all remaining locations beside their actual linked area, even future additions.
 const pending=maps.filter(m=>!placed[m.id]);const neighbors=new Map(maps.map(m=>[m.id,new Set()]));
 for(const m of maps)for(const l of m.links||[])if(ids.has(l.to)&&l.to!==m.id){neighbors.get(m.id).add(l.to);neighbors.get(l.to).add(m.id);}
 function near(id,x,y){for(let r=1;r<=maps.length+2;r++)for(let dx=-r;dx<=r;dx++){const dy=r-Math.abs(dx);for(const sy of new Set([dy,-dy]))if(put(id,x+dx,y+sy))return;}}
 while(pending.length){let changed=false;
  for(let i=0;i<pending.length;){const m=pending[i],parent=[...neighbors.get(m.id)].find(id=>placed[id]);if(!parent){i++;continue;}near(m.id,...placed[parent]);pending.splice(i,1);changed=true;}
  if(!changed){const m=pending.shift();near(m.id,0,0);}
 }
 const values=Object.values(placed);if(!values.length)return placed;
 const minX=Math.min(...values.map(p=>p[0])),minY=Math.min(...values.map(p=>p[1]));
 return Object.fromEntries(Object.entries(placed).map(([id,[x,y]])=>[id,[x-minX,y-minY]]));
}

export function mapEdges(maps){
 const byId=new Map(maps.map(m=>[m.id,m])),groups=new Map(),kinds=new Map();
 for(const m of maps)for(const l of m.links||[]){if(!byId.has(l.to)||l.to===m.id)continue;const key=[m.id,l.to].sort().join('|');if(!kinds.has(key))kinds.set(key,new Set());kinds.get(key).add(Boolean(l.shortcut));}
 for(const m of maps)for(const l of m.links||[]){if(!byId.has(l.to)||l.to===m.id)continue;
  const pair=[m.id,l.to].sort(),pairKey=pair.join('|'),key=pairKey+(kinds.get(pairKey).size>1&&l.shortcut?'|shortcut':'');
  if(!groups.has(key))groups.set(key,{key,from:pair[0],to:pair[1],doors:[]});
  groups.get(key).doors.push({...l,from:m.id,side:doorSide(m,l)});
 }
 return [...groups.values()].map(e=>({...e,sealed:[e.from,e.to].some(id=>{const d=e.doors.filter(l=>l.from===id);return d.length>0&&d.every(l=>l.sealed);})}));
}

export function isCampaignArea(id){return Object.hasOwn(anchors,id)&&id!=='trial'||Object.keys(approach).some(r=>id===r+'_approach'||id===r+'_sentinel')||['echo_frontier','echo_archive','echo_throne','ascension_tower'].includes(id);}

 // Route through the half-cell lanes between room boxes. A connection must
 // never disappear under an unrelated map node or masquerade as a different door.
 // Coordinates returned in layout units; the UI projects them to room centers.
 export function routeMapEdges(layout,edges){
  const occupied=new Set(Object.values(layout).map(([x,y])=>(2*x)+','+(2*y)));
  const maxX=Math.max(0,...Object.values(layout).map(p=>p[0]))*2+1,maxY=Math.max(0,...Object.values(layout).map(p=>p[1]))*2+1;
  const key=(x,y)=>x+','+y,segment=(a,b)=>[a,b].sort().join('|'),used=new Set(),out={};
  const distance=e=>Math.abs(layout[e.from][0]-layout[e.to][0])+Math.abs(layout[e.from][1]-layout[e.to][1]);
  const sorted=edges.filter(e=>layout[e.from]&&layout[e.to]).slice().sort((a,b)=>Number(a.doors.some(d=>d.shortcut))-Number(b.doors.some(d=>d.shortcut))||distance(a)-distance(b)||a.key.localeCompare(b.key));
  for(const e of sorted){
   const [ax,ay]=layout[e.from].map(x=>x*2),[bx,by]=layout[e.to].map(x=>x*2),start=key(ax,ay),end=key(bx,by);
   const sideFor=id=>e.doors.find(d=>d.from===id)?.side;
   const aSide=sideFor(e.from),bSide=sideFor(e.to),aDx=aSide==='left'?-1:aSide==='right'?1:0,bDx=bSide==='left'?-1:bSide==='right'?1:0;
   function search(avoidUsed){
    const q=[[ax,ay]],prev=new Map([[start,null]]);
    for(let i=0;i<q.length;i++){
     const [x,y]=q[i],k=key(x,y);
     if(k===end){const route=[];for(let at=end;at!==null;at=prev.get(at))route.push(at);return route.reverse();}
     const dirs=[[1,0],[-1,0],[0,1],[0,-1]].sort((a,b)=>Math.abs(x+a[0]-bx)+Math.abs(y+a[1]-by)-Math.abs(x+b[0]-bx)-Math.abs(y+b[1]-by));
     for(const [dx,dy] of dirs){const xx=x+dx,yy=y+dy,n=key(xx,yy);
      if(k===start&&aDx&&(dx!==aDx||dy!==0))continue;
      if(n===end&&bDx&&(x!==bx+bDx||y!==by))continue;if(xx< -2||yy< -2||xx>maxX+1||yy>maxY+1||prev.has(n)||(occupied.has(n)&&n!==end))continue;
      if(avoidUsed&&used.has(segment(k,n))&&k!==start&&n!==end)continue;prev.set(n,k);q.push([xx,yy]);}
    }return null;
   }
   const shortest=search(false),unshared=search(true);
   // Avoid long detours just to dodge a shared lane; display lanes already separate them.
   const route=unshared&&(!shortest||unshared.length<=shortest.length+2)?unshared:shortest;if(!route)throw Error('Disconnected world map route '+e.key);
   for(let i=1;i<route.length;i++)used.add(segment(route[i-1],route[i]));
   out[e.key]=route.map(k=>k.split(',').map(n=>Number(n)/2));
  }return out;
 }

// All direct exits, including internal shortcuts, are retained individually.
export function areaPaths(maps,id){
 const byId=new Map(maps.map(m=>[m.id,m]));
 return (byId.get(id)?.links||[]).map(l=>({...l,internal:l.to===id,destination:byId.get(l.to)?.name||l.destination||l.to}));
}

 // Real door position measured from the physical room, never inferred from the map drawing.
 export function doorSide(map,door){
  const width=map?.width??map?.w;
  return Number.isFinite(width)&&width>0&&Number.isFinite(door?.x)?(door.x<width/2?'left':'right'):null;
 }
 // Improve the existing regional layout without changing the topology. Keep movement
 // bounded to each node's original neighborhood so region clusters stay recognizable.
 export function directionalLayout(maps){
  const original=layoutMaps(maps),pos=Object.fromEntries(Object.entries(original).map(([id,p])=>[id,[...p]]));
  const links=maps.flatMap(m=>(m.links||[]).filter(d=>d.to!==m.id&&pos[d.to]&&doorSide(m,d)).map(d=>({from:m.id,to:d.to,side:doorSide(m,d)==='left'?-1:1,weight:d.shortcut?1:4})));
  if(!links.length)return pos;
  const incident=new Map(maps.map(m=>[m.id,links.filter(d=>d.from===m.id||d.to===m.id)]));
  const score=d=>{const a=pos[d.from],b=pos[d.to],dx=b[0]-a[0],dy=b[1]-a[1];return (dx*d.side>0?0:8*d.weight)+Math.abs(dx)*.38+Math.abs(dy)*.55;};
  const drift=id=>Math.abs(pos[id][0]-original[id][0])+Math.abs(pos[id][1]-original[id][1]);
  const occupied=new Map(Object.entries(pos).map(([id,p])=>[String(p),id]));
  for(let pass=0;pass<5;pass++){
   let improved=false;
   for(const id of Object.keys(pos)){
    const from=pos[id],origin=original[id];let best=0,chosen=null;
    for(let dx=-3;dx<=3;dx++)for(let dy=-3;dy<=3;dy++){
     const to=[origin[0]+dx,origin[1]+dy];if(to[0]<0||to[1]<0||String(to)===String(from))continue;
     const other=occupied.get(String(to));
     if(other&&(Math.abs(from[0]-original[other][0])>3||Math.abs(from[1]-original[other][1])>3))continue;
     const affected=[...new Set([...(incident.get(id)||[]),...(incident.get(other)||[])])];
     const cost=()=>affected.reduce((sum,d)=>sum+score(d),0)+.9*(drift(id)+(other?drift(other):0));
     const before=cost();pos[id]=to;if(other)pos[other]=from;const gain=before-cost();pos[id]=from;if(other)pos[other]=to;
     if(gain>best+1e-7){best=gain;chosen={to,other};}
    }
    if(chosen){const {to,other}=chosen;occupied.delete(String(from));pos[id]=to;occupied.set(String(to),id);if(other){pos[other]=from;occupied.set(String(from),other);}improved=true;}
   }
   if(!improved)break;
  }
  return pos;
 }
 // Local view is a true exit diagram, not a crop of the sprawling global map.
 export function directAreaLayout(maps,id){
  const m=maps.find(m=>m.id===id);if(!m)return {};
  const groups={left:[],right:[]},seen=new Set([id]);
  const doors=(m.links||[]).slice().sort((a,b)=>Number(!!a.shortcut)-Number(!!b.shortcut)||a.x-b.x||a.y-b.y);
  for(const d of doors){if(seen.has(d.to)||!maps.some(m=>m.id===d.to))continue;seen.add(d.to);groups[doorSide(m,d)||'right'].push(d.to);}
  const center=Math.max(groups.left.length,groups.right.length,1)-1,out={[id]:[2,center]};
  for(const side of ['left','right'])groups[side].forEach((target,i)=>{out[target]=[side==='left'?0:4,center+2*i-(groups[side].length-1)];});
  return out;
 }

export const isShortcutEdge=e=>e.doors.some(d=>d.shortcut);
// Normal doors form a branching campaign tree. Allocate distinct branch rows,
// keep the largest continuation horizontal, and follow the parent door side.
export function cleanOverviewLayout(maps,edges=mapEdges(maps)){
 const graph=new Map(maps.map(m=>[m.id,[]]));
 for(const e of edges.filter(e=>!isShortcutEdge(e))){
  graph.get(e.from)?.push({id:e.to,side:e.doors.find(d=>d.from===e.from)?.side});
  graph.get(e.to)?.push({id:e.from,side:e.doors.find(d=>d.from===e.to)?.side});
 }
 const used=new Set(),occupied=new Set(),pos={};let row=0;
 function build(id,side){
  used.add(id);const children=[];
  for(const d of graph.get(id)||[])if(!used.has(d.id))children.push(build(d.id,d.side));
  return {id,side,children,size:1+children.reduce((s,c)=>s+c.size,0)};
 }
 function place(n,x){
  let y;for(const child of n.children.sort((a,b)=>b.size-a.size||a.id.localeCompare(b.id))){
   const childRow=place(child,x+(child.side==='left'?-1:1));if(y===undefined)y=childRow;
  }
  if(y===undefined||occupied.has(x+','+y))y=row++;
  pos[n.id]=[x,y];occupied.add(x+','+y);return y;
 }
 for(const id of ['haven',...maps.map(m=>m.id)])if(graph.has(id)&&!used.has(id)){place(build(id),0);row++;}
 const minX=Math.min(0,...Object.values(pos).map(p=>p[0]));
 return Object.fromEntries(Object.entries(pos).map(([id,[x,y]])=>[id,[x-minX,y]]));
}
export function visibleMapEdges(edges,{direct=false,selected=null,shortcuts=false,visibleIds=null}={}){
 return edges.filter(e=>(!visibleIds||visibleIds.has(e.from)&&visibleIds.has(e.to))&&(direct?(e.from===selected||e.to===selected):shortcuts||!isShortcutEdge(e)));
}
// Assign separate lanes to routes that share segments. Offset the entire route
// instead of introducing little zigzags at each shared segment. Coordinates are
// in display pixels; the room centers retain their actual x coordinates.
export function separateMapRoutes(routes,edges,{cw=180,ch=108,pad=100,nw=142,nh=66}={}){
 const segments=new Map(),conflicts=new Map(edges.map(e=>[e.key,new Set()]));
 for(const e of edges){
  const r=routes[e.key];if(!r)continue;
  for(let i=1;i<r.length;i++){
   const key=[String(r[i-1]),String(r[i])].sort().join('|');
   if(!segments.has(key))segments.set(key,[]);
   for(const k of segments.get(key)){conflicts.get(k).add(e.key);conflicts.get(e.key).add(k);}
   segments.get(key).push(e.key);
  }
 }
 const assigned=new Map(),order=[...edges].sort((a,b)=>conflicts.get(b.key).size-conflicts.get(a.key).size||a.key.localeCompare(b.key));
 for(const e of order){const taken=new Set([...conflicts.get(e.key)].map(k=>assigned.get(k)));let lane=0;while(taken.has(lane))lane++;assigned.set(e.key,lane);}
 const maxLane=Math.max(0,...assigned.values()),step=Math.min(7,18/Math.max(1,Math.ceil(maxLane/2)));
 const shift=i=>i===0?0:Math.ceil(i/2)*(i%2?1:-1)*step;
 const result={};
 for(const e of edges){
  const r=routes[e.key];if(!r?.length)continue;
  const offset=shift(assigned.get(e.key)),px=([x,y])=>[pad+nw/2+x*cw,pad+nh/2+y*ch];
  const points=r.map((p,i)=>{
   const [x,y]=px(p),prev=r[i-1],next=r[i+1];
   const horizontal=(prev&&prev[1]===p[1])||(next&&next[1]===p[1]);
   const vertical=(prev&&prev[0]===p[0])||(next&&next[0]===p[0]);
   return [x+(vertical?offset:0),y+(horizontal?offset:0)];
  });
  // Omit redundant collinear points, except the first and last half-step:
  // they encode the actual doorway direction for the regression checks.
  result[e.key]=points.filter((p,i)=>i<=1||i>=points.length-2||!((points[i-1][0]===p[0]&&points[i+1][0]===p[0])||(points[i-1][1]===p[1]&&points[i+1][1]===p[1])));
 }
 return {points:result,lanes:Object.fromEntries(assigned),maxLane};
}

 // Region atlas: show a small connected section of the world, plus its real
 // boundary doors. No fictitious links and no rearrangement of playable rooms.
 export function regionalMap(maps,region,shortcuts=false){
  const inside=new Set(maps.filter(m=>m.region===region).map(m=>m.id)),edges=mapEdges(maps).filter(e=>(inside.has(e.from)||inside.has(e.to))&&(shortcuts||!isShortcutEdge(e)));
  const ids=new Set([...inside,...edges.flatMap(e=>[e.from,e.to])]);
  const nodes=maps.filter(m=>ids.has(m.id));
  // Start from the region's own rooms rather than a boundary room.
  const ordered=[...nodes.filter(m=>inside.has(m.id)),...nodes.filter(m=>!inside.has(m.id))];
  return {inside,ids,edges,nodes,layout:cleanOverviewLayout(ordered,edges)};
 }
