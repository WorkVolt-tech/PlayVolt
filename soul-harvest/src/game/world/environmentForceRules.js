// Original campaign wind, updraft and pendulum rules, independent of renderer.
export function createPendulums(definitions){
 return (definitions||[]).map(([x,y,len,period,phase=0])=>({x,y,len,period,phase,bx:x,by:y+len}));
}
export function applyWindAndUpdrafts(winds,updrafts,clock,players,gust=0){
 for(const [x,w,dir,force,period,phase=0] of winds){
  const g=Math.max(0,Math.sin((clock/period+phase)*Math.PI*2));gust=Math.max(gust||0,g);
  for(const p of players)if(g>.25&&p.x>x&&p.x<x+w&&!p.dashing&&!p.hang&&!p.climb)p.x+=dir*force*g*(p.onGround?.75:1);
 }
 for(const [x,y,w,h] of updrafts)for(const p of players)if(p.x>x&&p.x<x+w&&p.y>y&&p.y<y+h&&!p.hang){p.vy=Math.max(p.vy-1.8,-6.5);p.onGround=false;}
 return gust;
}
export function advancePendulums(pendulums,clock,players=[],onHit=()=>{}){
 for(const pd of pendulums){
  const a=Math.sin((clock/pd.period+pd.phase)*Math.PI*2)*1.05;
  pd.a=a;pd.bx=pd.x+Math.sin(a)*pd.len;pd.by=pd.y+Math.cos(a)*pd.len;
  for(const p of players)if(!p.dead&&Math.abs(p.x-pd.bx)<26&&Math.abs(p.y-pd.by)<30)onHit(p,18,pd.bx-Math.sign(Math.cos(a))*0,pd);
 }
}
