export const PLUNGE_VISUAL_MS=320;
// Original landing ellipse, shared by solo and receiving party canvas.
export function drawPlungeShock(ctx,x,y,life){
 const k=1-Math.max(0,Math.min(PLUNGE_VISUAL_MS,life))/PLUNGE_VISUAL_MS;if(k>=1)return;
 ctx.save();try{ctx.globalAlpha=1-k;ctx.strokeStyle='#ffbb55';ctx.lineWidth=4*(1-k)+1;
 ctx.beginPath();ctx.ellipse(x,y,20+k*90,6+k*14,0,0,Math.PI*2);ctx.stroke();}finally{ctx.restore();}
}
// A landing is an event, not a falling->ground pose inference. Keep a bounded
// deduplication window and give late-but-fresh arrivals an actual visible pulse.
export function createPlungePlayback(){
 const seen=new Map(),active=[];
 return {accept(events,now,elapsed=0){
  for(const [id,at] of seen)if(now-at>2500)seen.delete(id);
  for(const e of Array.isArray(events)?events.slice(-12):[]){
   if(e?.kind!=='plunge'||typeof e.id!=='string'||e.id.length>96||seen.has(e.id)||!Number.isFinite(e.x)||!Number.isFinite(e.y)||Math.abs(e.x)>30000||Math.abs(e.y)>10000||!Number.isFinite(e.age)||e.age<0||e.age+Math.max(0,elapsed)>1000)continue;
   seen.set(e.id,now);active.push({id:e.id,x:e.x,y:e.y,at:now});if(active.length>6)active.shift();
  }
  while(seen.size>64)seen.delete(seen.keys().next().value);
 },sample(now){
  while(active.length&&now-active[0].at>=PLUNGE_VISUAL_MS)active.shift();
  return active.map(e=>({...e,life:PLUNGE_VISUAL_MS-Math.max(0,now-e.at)}));
 }};
}
