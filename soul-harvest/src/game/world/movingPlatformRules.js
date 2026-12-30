// Original gear lift geometry, cosine motion and rider transport.
// Each caller owns the platform list and simulation clock.
export function createMovingPlatforms(definitions,platforms){
 return (definitions||[]).map(([x,y,w,dx,dy,period,phase=0])=>{
  const p={wx:x,y,w,h:14,kind:'plat',mover:true,spin:dx<0||dy<0?-1:1};platforms.push(p);
  return {p,x,y,dx,dy,period,phase};
 });
}
export function advanceMovingPlatforms(movers,clock,players=[],enemies=[]){
 for(const mv of movers){
  const k=(1-Math.cos((clock/mv.period+mv.phase)*Math.PI*2))/2,p=mv.p;
  const nx=mv.x+mv.dx*k,ny=mv.y+mv.dy*k,ddx=nx-p.wx,ddy=ny-p.y;
  const riding=(o,x)=>Math.abs(o.y+o.h/2-p.y)<2.5&&x+o.w/2>p.wx&&x-o.w/2<p.wx+p.w;
  for(const o of players)if(o.onGround&&!o.hang&&!o.climb&&riding(o,o.x)){o.x+=ddx;o.y+=ddy;}
  for(const e of enemies)if(!e.dead&&!e.type.flying&&e.onGround&&riding(e,e.wx)){e.wx+=ddx;e.y+=ddy;}
  p.wx=nx;p.y=ny;
 }
}
