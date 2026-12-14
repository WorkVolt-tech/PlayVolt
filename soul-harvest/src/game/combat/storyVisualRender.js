// Draw confirmed short-lived effects in world coordinates. No gameplay state changes.
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const seed=(id,i)=>{let h=2166136261;for(let j=0;j<id.length;j++)h=Math.imul(h^id.charCodeAt(j),16777619);return ((Math.imul(h^i,2654435761)>>>0)%10000)/10000;};
export function visibleStoryEffects(s){
 const tick=s.visualTick??s.tick,shots=new Set(s.fighters.flatMap(f=>(f.shots||[]).map(p=>p.id)));
 return (s.visualEvents||[]).filter(e=>typeof e.id==='string'&&Number.isFinite(e.frame)&&tick>=e.frame&&tick-e.frame<=24&&!(e.kind==='shot'&&shots.has(e.shot?.id))).slice(-192).map(e=>({...e,age:tick-e.frame}));
}
export function drawStoryEffects(ctx,s,cam,w,h){
 for(const e of visibleStoryEffects(s)){
  const x=e.kind==='shot'?e.shot?.x:e.x,y=e.kind==='shot'?e.shot?.y:e.y;if(!Number.isFinite(x)||!Number.isFinite(y)||x<cam.x-150||x>cam.x+w+150||y<cam.y-150||y>cam.y+h+150)continue;
  ctx.save();
  try{
   if(e.kind==='ghost'){const k=1-e.age/e.life;if(k<=0)continue;ctx.globalAlpha=.35*k;ctx.translate(x,y);ctx.scale(e.dir,1);ctx.fillStyle='#4a6acc';ctx.beginPath();ctx.moveTo(-10,-16);ctx.quadraticCurveTo(-20,4,-14,20);ctx.lineTo(10,20);ctx.quadraticCurveTo(14,4,10,-16);ctx.closePath();ctx.fill();ctx.fillRect(-6,-26,12,12);}
   else if(e.kind==='particle'){const k=1-e.age/24;ctx.fillStyle=e.col;ctx.globalAlpha=k*.85;for(let i=0;i<Math.min(18,e.n);i++){const a=seed(e.id,i)*Math.PI*2,v=e.speed*(.35+seed(e.id,i+71)*.65);ctx.beginPath();ctx.arc(x+Math.cos(a)*v*e.age,y+Math.sin(a)*v*e.age+.045*e.age*e.age,Math.max(.7,2*k),0,Math.PI*2);ctx.fill();}}
   else if(e.kind==='text'){ctx.globalAlpha=clamp(1-e.age/24,0,1);ctx.textAlign='center';ctx.font='bold 12px sans-serif';ctx.lineWidth=3;ctx.strokeStyle='#171320';ctx.strokeText(e.label,x,y-e.age*.65);ctx.fillStyle=e.col;ctx.fillText(e.label,x,y-e.age*.65);}
   else if(e.kind==='shot'&&e.age<5){const p=e.shot;ctx.globalCompositeOperation='lighter';ctx.globalAlpha=(1-e.age/5)*.8;ctx.strokeStyle=p.col;ctx.lineWidth=p.kind==='rocket'?4:2;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+p.vx*e.age,y+p.vy*e.age);ctx.stroke();}
  }finally{ctx.restore();}
 }
}
export function drawStoryGuard(ctx,f){if(!f.guarding)return;const fresh=f.clock-f.guardStart<170;ctx.save();ctx.globalAlpha=fresh?.85:.45;ctx.strokeStyle=fresh?'#ffe8a0':'#c8d8e8';ctx.lineWidth=fresh?3:2;ctx.beginPath();ctx.arc(f.x+f.dir*6,f.y-2,24,f.dir>0?-1.1:Math.PI-1.1,f.dir>0?1.1:Math.PI+1.1);ctx.stroke();ctx.restore();}
