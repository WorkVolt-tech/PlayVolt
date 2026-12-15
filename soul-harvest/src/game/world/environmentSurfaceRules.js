// Original ice contact, icicle lifecycle and nonlethal bog rot.
export function createIcicles(definitions,platforms,ground){
 return (definitions||[]).map(([x,y])=>{
  const land=Math.min(ground,...platforms.filter(p=>p.kind==='solid'&&p.y>y+4&&x>p.wx&&x<p.wx+p.w).map(p=>p.y));
  return {x,y0:y,y,land,vy:0,state:'hang',t:0};
 });
}
export function markIce(ice,players){
 for(const g of ice)for(const p of players)if(p.onGround&&Math.abs(p.y+p.h/2-g[1])<2&&p.x>g[0]&&p.x<g[0]+g[2])p.ice=3;
}
export function advanceIcicles(icicles,dt,players,onHit=()=>{},onShatter=()=>{}){
 for(const c of icicles){
  c.t+=dt;
  if(c.state==='hang'){
   if(c.t>0&&players.some(p=>Math.abs(p.x-c.x)<46&&p.y>c.y&&p.y-c.y<700)){c.state='shake';c.t=0;}
  }else if(c.state==='shake'){
   if(c.t>380){c.state='fall';c.vy=0;}
  }else if(c.state==='fall'){
   c.vy=Math.min(c.vy+.55,13);c.y+=c.vy;
   // A single falling icicle shatters on first contact. Closest horizontal
   // contact, then stable seat identity, resolves simultaneous overlaps.
   const hits=players.filter(p=>!p.dead&&Math.abs(p.x-c.x)<p.w/2+5&&c.y+18>p.y-p.h/2&&c.y<p.y+p.h/2);
   hits.sort((a,b)=>Math.abs(a.x-c.x)-Math.abs(b.x-c.x)||(String(a.id)<String(b.id)?-1:String(a.id)>String(b.id)?1:0));
   if(hits.length){onHit(hits[0],16,c.x,c);c.y=c.land;}
   if(c.y+20>=c.land){c.state='gone';c.t=-6000;onShatter(c);}
  }else if(c.state==='gone'&&c.t>=0){c.state='hang';c.y=c.y0;c.t=-400;}
 }
}
export function advanceBog(bogs,dt,p,rotT,onRot=()=>{}){
 for(const g of bogs){
  const feet=p.y+p.h/2;
  if(p.x>g[0]&&p.x<g[0]+g[2]&&feet>g[1]-18&&feet<g[1]+6){
   p.mire=3;rotT=(rotT||0)+dt;
   if(rotT>900){rotT=0;if(p.iframes<=0){p.hp=Math.max(1,p.hp-3);onRot(p);}}
  }
 }
 return rotT;
}
export function snapshotIcicles(icicles){return icicles.map(c=>({y:c.y,vy:c.vy,state:c.state,t:c.t}));}
export function restoreIcicles(icicles,state){
 if(!Array.isArray(state)||state.length!==icicles.length)throw Error('invalid icicle checkpoint');
 for(let i=0;i<icicles.length;i++){
  const c=icicles[i],r=state[i];
  if(!r||![r.y,r.vy,r.t].every(Number.isFinite)||!['hang','shake','fall','gone'].includes(r.state)||r.y<c.y0||r.y>c.land+13||r.vy<0||r.vy>13||r.t< -6000)throw Error('invalid icicle state');
  Object.assign(c,{y:r.y,vy:r.vy,state:r.state,t:r.t});
 }
}
