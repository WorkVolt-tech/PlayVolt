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
  groups.get(key).doors.push({...l,from:m.id});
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
   function search(avoidUsed){
    const q=[[ax,ay]],prev=new Map([[start,null]]);
    for(let i=0;i<q.length;i++){
     const [x,y]=q[i],k=key(x,y);
     if(k===end){const route=[];for(let at=end;at!==null;at=prev.get(at))route.push(at);return route.reverse();}
     const dirs=[[1,0],[-1,0],[0,1],[0,-1]].sort((a,b)=>Math.abs(x+a[0]-bx)+Math.abs(y+a[1]-by)-Math.abs(x+b[0]-bx)-Math.abs(y+b[1]-by));
     for(const [dx,dy] of dirs){const xx=x+dx,yy=y+dy,n=key(xx,yy);if(xx< -1||yy< -1||xx>maxX||yy>maxY||prev.has(n)||(occupied.has(n)&&n!==end))continue;
      if(avoidUsed&&used.has(segment(k,n))&&k!==start&&n!==end)continue;prev.set(n,k);q.push([xx,yy]);}
    }return null;
   }
   const route=search(true)||search(false);if(!route)throw Error('Disconnected world map route '+e.key);
   for(let i=1;i<route.length;i++)used.add(segment(route[i-1],route[i]));
   out[e.key]=route.map(k=>k.split(',').map(n=>Number(n)/2));
  }return out;
 }

// All direct exits, including internal shortcuts, are retained individually.
export function areaPaths(maps,id){
 const byId=new Map(maps.map(m=>[m.id,m]));
 return (byId.get(id)?.links||[]).map(l=>({...l,internal:l.to===id,destination:byId.get(l.to)?.name||l.destination||l.to}));
}
