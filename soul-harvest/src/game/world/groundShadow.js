// Ground projection, not a sprite-local shadow. Never invent a floor over a pit.
export function groundShadow(platforms,x,footY,{skip=null,wraith=false}={}){
 if(!Number.isFinite(x)||!Number.isFinite(footY))return null;
 let best=null;
 for(const p of platforms){
  if(p.off||(p.spirit&&wraith)||(p.kind==='plat'&&skip?.(p))||x<p.wx||x>=p.wx+p.w||p.y<footY-3)continue;
  if(!best||p.y<best.y)best=p;
 }
 if(!best)return null;
 const distance=Math.max(0,best.y-footY);
 // Slightly smaller/lighter as the actor rises, but always on the real surface.
 return {y:best.y,left:best.wx,right:best.wx+best.w,rx:12-Math.min(5,distance*.025),ry:3-Math.min(1.4,distance*.007),alpha:Math.max(.10,.34-distance*.001)};
}
export function drawGroundShadow(ctx,platforms,wx,footY,sx,yOffset=0,options={}){
 const s=groundShadow(platforms,wx,footY,options);if(!s)return;
 const y=s.y+yOffset;
 ctx.save();
 // Clip the ellipse to the ledge's horizontal footprint so it cannot float past the edge.
 ctx.beginPath();ctx.rect(sx+s.left-wx,y-4,s.right-s.left,8);ctx.clip();
 ctx.fillStyle='rgba(0,0,0,'+s.alpha+')';ctx.beginPath();ctx.ellipse(sx,y,s.rx,s.ry,0,0,Math.PI*2);ctx.fill();ctx.restore();
}
