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
   else if(e.kind==='mastery'){
    const k=e.age/24,ult=e.stage==='ultimate',col=ult?'#ffd27a':'#c8a0ff';
    ctx.globalCompositeOperation='lighter';ctx.globalAlpha=(1-k)*.8;ctx.strokeStyle=col;ctx.lineWidth=(ult?5:3)*(1-k)+1;
    if(e.stage==='strike'){ctx.beginPath();ctx.moveTo(x-18,y+20);ctx.lineTo(x+18,y-20);ctx.moveTo(x-18,y-20);ctx.lineTo(x+18,y+20);ctx.stroke();}
    else {const rad=12+k*(ult?64:40);ctx.beginPath();ctx.ellipse(x,y,rad,rad*.65,0,0,Math.PI*2);ctx.stroke();}
   }
   else if(e.kind==='muzzle'&&e.age<8){
    const k=1-e.age/8,r=e.r*(1+k),ang=Math.atan2(e.vy,e.vx);ctx.translate(x,y);ctx.rotate(ang);ctx.globalCompositeOperation='lighter';ctx.globalAlpha=k;ctx.fillStyle=e.col;ctx.beginPath();ctx.moveTo(-r,0);ctx.lineTo(0,-r*.65);ctx.lineTo(r*2,0);ctx.lineTo(0,r*.65);ctx.closePath();ctx.fill();ctx.fillStyle='#ffffff';ctx.beginPath();ctx.arc(0,0,r*.35,0,Math.PI*2);ctx.fill();
   }
   else if(e.kind==='reload'){
    const k=e.age;ctx.translate(x-e.dir*1.2*k,y-1.5*k+.175*k*k);ctx.rotate(k*.2);ctx.globalAlpha=1-k/24;ctx.fillStyle='#3a3a3a';ctx.fillRect(-2,-4,4,8);ctx.fillStyle='#c8a050';ctx.fillRect(-2,-4,4,1.5);
   }
   else if(e.kind==='shot'&&e.age<5){const p=e.shot;ctx.globalCompositeOperation='lighter';ctx.globalAlpha=(1-e.age/5)*.8;ctx.strokeStyle=p.col;ctx.lineWidth=p.kind==='rocket'?4:2;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+p.vx*e.age,y+p.vy*e.age);ctx.stroke();}
  }finally{ctx.restore();}
 }
}
export function drawStoryGuard(ctx,f){if(!f.guarding)return;const fresh=f.clock-f.guardStart<170;ctx.save();ctx.globalAlpha=fresh?.85:.45;ctx.strokeStyle=fresh?'#ffe8a0':'#c8d8e8';ctx.lineWidth=fresh?3:2;ctx.beginPath();ctx.arc(f.x+f.dir*6,f.y-2,24,f.dir>0?-1.1:Math.PI-1.1,f.dir>0?1.1:Math.PI+1.1);ctx.stroke();ctx.restore();}

 // Confirmed status presentation; no local timers alter combat.
export function drawStoryStatus(ctx,f){
 if(f.dead)return;
 ctx.save();try{
 const t=Number.isFinite(f.animT)?f.animT:0,h=Number.isFinite(f.h)?f.h:36;
 if(f.stunT>0){ctx.fillStyle='#ffdd55';ctx.font='9px serif';ctx.textAlign='center';for(let i=0;i<3;i++){const a=t*.12+i*2.1;ctx.fillText('✦',f.x+Math.cos(a)*10,f.y-h/2-22+Math.sin(a)*3);}}
 if(f.chillT>0){ctx.strokeStyle='#9fe0ff';ctx.globalAlpha=.6;ctx.beginPath();ctx.ellipse(f.x,f.y,12,h/2+3,0,0,Math.PI*2);ctx.stroke();}
 if(f.dotActive){ctx.fillStyle='#c675f5';for(let i=0;i<3;i++){const a=t*.06+i*2.1;ctx.beginPath();ctx.arc(f.x+Math.cos(a)*12,f.y+Math.sin(a)*14,1.8,0,Math.PI*2);ctx.fill();}}
 if(f.shock&&f.shock.life>0){const k=clamp(1-f.shock.life/320,0,1);ctx.globalAlpha=1-k;ctx.strokeStyle='#ffbb55';ctx.lineWidth=4*(1-k)+1;ctx.beginPath();ctx.ellipse(f.shock.x,f.shock.y,20+k*90,6+k*14,0,0,Math.PI*2);ctx.stroke();}
 }finally{ctx.restore();}
}
export function drawEnemyStatus(ctx,e,x){
 if(e.dead||e.hidden)return;
 const colors={poison:'#79db55',bleed:'#ff5168',burn:'#ff984a',slow:'#8bd4ee',chill:'#a9edff',hex:'#cf88ff'};
 ctx.save();try{let i=0;for(const k of e.statusVisuals||[]){if(!colors[k])continue;ctx.fillStyle=colors[k];ctx.beginPath();ctx.arc(x-10+i++*7,e.y-e.h/2-6,2.4,0,Math.PI*2);ctx.fill();}}finally{ctx.restore();}
}
