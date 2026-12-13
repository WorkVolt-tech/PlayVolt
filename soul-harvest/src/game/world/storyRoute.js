// Route planning uses directed portals. Never recommend a still-barred shortcut or daily challenge as a story route.
export function findRoute(maps,from,to,flags={},allowLocked=false){
 if(!maps[from]||!maps[to])return null;
 if(from===to)return {here:true,hops:0,first:null,blocked:null};
 const best=new Map([[from,0]]),queue=[{id:from,cost:0,path:[]}];
 const penalty=Object.keys(maps).length+1;
 while(queue.length){
  queue.sort((a,b)=>a.cost-b.cost);
  const curr=queue.shift();
  if(curr.cost!==best.get(curr.id))continue;
  if(curr.id===to){return {here:false,hops:curr.path.length,first:curr.path[0].portal,blocked:curr.path.find(x=>x.locked)||null};}
  for(const p of maps[curr.id].portals||[]){
   if(!maps[p.to]||p.dailyBoss)continue;
   const locked=Boolean(p.need&&!flags[p.need]);
   if(locked&&(!allowLocked||p.need.startsWith('sc_')))continue;
   const cost=curr.cost+1+(locked?penalty:0);
   if(cost>=(best.get(p.to)??Infinity))continue;
   best.set(p.to,cost);queue.push({id:p.to,cost,path:[...curr.path,{from:curr.id,portal:p,locked}]});
  }
 }
 return null;
}

export function trackedQuest(quests,states,preferred){
 const active=id=>Boolean(id&&Object.hasOwn(quests,id)&&states[id]==='active');
 return active(preferred)?preferred:Object.keys(states).reverse().find(active)||null;
}
