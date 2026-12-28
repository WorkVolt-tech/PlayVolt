// Gothic redraws of the base creatures. Regional variants add their parts on top, so the
// reference points in variantBodies.js, palette keys, weapon angles and reach are unchanged.
import {glow,glowStroke,legs,swingAngle} from './enemy.js';
const pc=(e,k,d)=>(e.type.pal&&e.type.pal[k])||d;
const TAU=Math.PI*2;
function poly(c,pts,fill){c.fillStyle=fill;c.beginPath();pts.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath();c.fill();}
function ell(c,x,y,rx,ry,fill,rot=0){c.fillStyle=fill;c.beginPath();c.ellipse(x,y,rx,ry,rot,0,TAU);c.fill();}
function line(c,pts,col,w){c.strokeStyle=col;c.lineWidth=w;c.lineCap='round';c.lineJoin='round';c.beginPath();pts.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.stroke();}
function tone(col,f){                          // lighter / darker version of a #rrggbb colour
  if(!/^#[0-9a-f]{6}$/i.test(col))return col;const n=parseInt(col.slice(1),16),k=s=>Math.max(0,Math.min(255,Math.round(((n>>s)&255)*f+(f>1?(f-1)*26:0))));
  return 'rgb('+k(16)+','+k(8)+','+k(0)+')';
}
// tapered sword from the grip, same reach as the old line
function blade(c,x,y,a,len,w,col,guard){
  c.save();c.translate(x,y);c.rotate(a);
  poly(c,[[2,-w],[len-6,-w*.8],[len,0],[len-6,w*.8],[2,w]],col);poly(c,[[3,-w*.2],[len-6,-w*.1],[len-6,w*.8],[3,w]],tone(col,.62));
  c.fillStyle=guard;c.fillRect(0,-w-3,3,w*2+6);c.fillRect(-6,-1.5,6,3);c.restore();
}
const hot=e=>e.state==='active'&&!!e.atk?.swing;

export function drawSkeleton(c,e,B){
  const bone=pc(e,'bone','#d4c4a0'),dim=tone(bone,.62),t=e.animT;
  const lean=e.state==='windup'?-.12*e.prog:e.state==='active'?.18:.04;
  c.lineCap='round';c.lineWidth=3.6;legs(c,e,bone);
  c.save();c.rotate(lean);
  line(c,[[-3,-11],[-10,-3],[-9,5]],dim,3.2);                                                 // far arm and battered buckler
  ell(c,-11,4,7,9,'#4a3340');ell(c,-11,4,5,7,'#7a5040');ell(c,-11,4,2.2,2.8,'#c8a868');
  const f=Math.sin(t*.12)*1.6;
  poly(c,[[-7,9],[7,9],[8+f,21],[4,17],[1+f,24],[-3,18],[-8+f,22]],'#6a1f33');                 // torn sash
  ell(c,0,11,7,4,bone);
  poly(c,[[-9,-13],[9,-13],[7,4],[0,8],[-7,4]],'#241a30');                                      // hollow chest
  line(c,[[0,-14],[0,11]],dim,3);
  for(let i=0;i<3;i++)line(c,[[-9+i,-10+i*5],[0,-7+i*5],[9-i,-10+i*5]],bone,2.6);
  line(c,[[-10,-13],[10,-13]],bone,4);
  ell(c,-9,-13,5,4,'#6b5a63');
  ell(c,0,-23,8.4,8,bone);c.fillStyle=bone;c.fillRect(-3,-18,10,5);                             // skull and jaw
  c.fillStyle='#1a1020';c.fillRect(-2,-25,4.4,5);c.fillRect(4.2,-25,4,5);c.fillRect(-1,-15.5,8,1.6);
  c.fillStyle=e.state==='windup'?'#ff5a3a':pc(e,'eye','#ff3a3a');c.fillRect(0,-24,2.2,2.4);c.fillRect(5.4,-24,2.2,2.4);
  const a=swingAngle(e,B.rest,B.raise,B.follow),hx=Math.cos(a)*B.arm,hy=B.py+Math.sin(a)*B.arm;
  line(c,[[6,-12],[hx*.6+3,hy*.6-3],[hx,hy]],bone,3.4);
  blade(c,hx,hy,a,24,2.6,e.state==='active'?'#ffffff':pc(e,'blade','#a9b8cc'),'#8a6238');
  c.restore();
}

export function drawBat(c,e){
  const diving=e.state==='active',fl=diving?.9:Math.sin(e.animT*.35)*.55,wing=pc(e,'wing','#4a1c66'),body=pc(e,'body','#2c1038');
  if(diving)c.rotate(Math.atan2(e.vy,Math.abs(e.vx))*.6);
  for(const s of [-1,1]){
    c.save();c.scale(s,1);c.rotate(-fl);
    poly(c,[[2,-3],[12,-13],[24,-12],[32,4],[25,1],[20,8],[14,3],[9,9],[2,6]],wing);              // scalloped membrane
    line(c,[[2,-2],[12,-12],[31,3]],tone(wing,1.7),2);line(c,[[12,-12],[20,6]],tone(wing,.6),1.6);line(c,[[12,-12],[10,7]],tone(wing,.6),1.6);
    c.restore();
  }
  ell(c,0,3,8,8,body);ell(c,1,5,4.6,5,tone(body,1.8));
  poly(c,[[-7,-2],[-8,-13],[-1,-5]],body);poly(c,[[7,-2],[8,-13],[1,-5]],body);
  c.fillStyle=e.state==='windup'||diving?'#ffb03a':pc(e,'eye','#ff3a2a');c.fillRect(-5,-2,3.6,3.4);c.fillRect(2,-2,3.6,3.4);
  c.fillStyle='#fff2e0';c.fillRect(-2.6,4,1.8,3.6);c.fillRect(1.4,4,1.8,3.6);
}

export function drawGhost(c,e){
  const grow=e.state==='windup'?1+e.prog*.25:1,wv=Math.sin(e.animT*.09)*3,w2=Math.sin(e.animT*.09+1.7)*3;
  c.scale(grow,grow);if(e.state==='active')c.scale(1.25,.85);
  const g0=pc(e,'g0','rgba(170,195,255,.9)').replace(/[\d.]+\)$/,'.92)'),veil=g0.replace(/[\d.]+\)$/,'.34)');
  c.fillStyle=veil;c.beginPath();c.moveTo(-15,10);c.quadraticCurveTo(-17,-24,0,-25);c.quadraticCurveTo(17,-24,15,10);c.lineTo(6+w2,25);c.lineTo(0,14);c.lineTo(-8+wv,27);c.closePath();c.fill();
  c.fillStyle=g0;c.beginPath();c.moveTo(-12,7);c.quadraticCurveTo(-13,-19,0,-21);c.quadraticCurveTo(13,-19,12,7);          // shroud with torn hem
  c.lineTo(9+wv,19);c.lineTo(5,11);c.lineTo(1+w2,23);c.lineTo(-3,12);c.lineTo(-8+wv,20);c.closePath();c.fill();
  c.fillStyle='#141a3a';c.beginPath();c.ellipse(1,-7,8,9.5,0,0,TAU);c.fill();                                               // hollow hood
  c.fillStyle=e.state==='chase'?'#eaf4ff':'#ff4a5a';c.fillRect(-5,-9,4,4.4);c.fillRect(3,-9,4,4.4);
  c.fillRect(-1,-1,4,e.state==='active'?6:2);
  for(const s of [-1,1])line(c,[[s*10,0],[s*15,4+wv*.6],[s*(e.state==='active'?21:17),1+wv]],g0,3.6);                       // reaching hands
}

export function drawKnight(c,e){
  const charging=e.atk&&e.atk.move&&e.state!=='recover',armor=pc(e,'armor2','#6a1228'),dark=pc(e,'armor','#380a18'),helm=pc(e,'helm2','#54101f'),trim=pc(e,'trim','#c8894a');
  if(charging)c.rotate(.18);
  const sway=Math.sin(e.animT*.1)*2+(Math.abs(e.vx||0)>.3?3:0);
  poly(c,[[-6,-21],[8,-21],[2,6],[-9-sway,24],[-14-sway,17],[-20-sway,22],[-14,-8]],tone(dark,.75));                       // heavy torn cape
  c.lineCap='round';c.lineWidth=6.4;legs(c,e,tone(pc(e,'leg','#4a3440'),1.1),16,10);
  poly(c,[[-13,-19],[13,-19],[11,2],[8,12],[-8,12],[-11,2]],armor);poly(c,[[-13,-19],[-3,-19],[-4,12],[-8,12],[-11,2]],dark);
  poly(c,[[1,-16],[5,-10],[1,2],[-3,-10]],trim);c.fillStyle=trim;c.fillRect(-10,4,20,3);
  poly(c,[[-9,8],[-1,8],[-3,17],[-11,15]],armor);poly(c,[[1,8],[9,8],[11,15],[3,17]],armor);                                // tassets
  ell(c,-13,-16,7,6,armor);ell(c,12,-16,7,6,tone(armor,1.25));poly(c,[[-17,-19],[-21,-29],[-11,-21]],trim);
  poly(c,[[-8,-34],[6,-35],[10,-26],[9,-17],[-7,-17],[-10,-26]],helm);                                                      // great helm
  poly(c,[[-7,-32],[-15,-41],[-3,-34]],tone(trim,1.15));poly(c,[[4,-34],[14,-42],[9,-29]],tone(trim,1.15));
  c.fillStyle='#12060c';c.fillRect(-2,-29,12,5);c.fillStyle=e.state==='windup'?'#ffe066':pc(e,'visor','#ff2a3a');c.fillRect(0,-28,9,3);
  const sh=pc(e,'shield','#7a1a2c');poly(c,[[-21,-12],[-4,-12],[-5,3],[-12,13],[-20,3]],trim);poly(c,[[-19,-10],[-6,-10],[-7,2],[-12,9],[-18,2]],sh);
  c.fillStyle=trim;c.fillRect(-13.5,-9,3,15);c.fillRect(-18,-4,11,3);
  const a=charging?.2:swingAngle(e,1.2,-2.5,1.5),hx=6+Math.cos(a)*10,hy=-12+Math.sin(a)*10;
  line(c,[[9,-14],[hx,hy]],tone(armor,1.2),6);
  glowStroke(pc(e,'bladeGlow','#ff0044'),4,()=>{c.moveTo(hx,hy);c.lineTo(hx+Math.cos(a)*34,hy+Math.sin(a)*34);});
  blade(c,hx,hy,a,34,4,hot(e)?'#ffffff':pc(e,'blade','#e04a5a'),trim);
}

export function drawNecromancer(c,e){
  const casting=e.state==='windup',R=casting?8+e.prog*14:8,robe=pc(e,'robe','#2a1c50'),robe2=pc(e,'robe2','#46307a'),orb=pc(e,'orb','#cc00ff'),f=Math.sin(e.animT*.08)*2,floor=e.h/(2*e.size);
  poly(c,[[-9,-20],[9,-20],[14,floor-3],[8+f,floor-1],[4,floor-6],[-1+f,floor-1],[-7,floor-5],[-16+f,floor-1],[-14,2]],robe);
  poly(c,[[-2,-16],[6,-16],[9,floor-8],[1,floor-8]],robe2);c.fillStyle='#c8a050';c.fillRect(-8,-1,17,2.6);c.fillRect(2,-1,3,12);
  poly(c,[[-14,-19],[0,-24],[14,-19],[11,-11],[4,-14],[-3,-10],[-12,-11]],robe2);                                           // mantle hung with bones
  for(const x of [-8,0,8])ell(c,x,-13,2.3,2.8,'#e0d2b0');
  poly(c,[[-11,-19],[-9,-30],[-1,-39],[7,-32],[11,-19],[4,-16],[-6,-16]],robe);ell(c,2,-24,6.4,7,'#0c0616');                 // hood
  c.fillStyle=pc(e,'eye','#d8b8ff');c.fillRect(-1,-26,3.4,3);c.fillRect(4.2,-26,3.4,3);
  const sy=casting?-30-e.prog*6:-22;
  line(c,[[9,-15],[14,sy*.35-2]],robe2,6);
  line(c,[[14,sy+4],[14,floor-1]],pc(e,'staff','#8a5ac0'),3);ell(c,14,sy*.35-2,3,3,'#e0d2b0');
  poly(c,[[8,sy-6],[11,sy+6],[17,sy+6],[20,sy-6],[17,sy+2],[11,sy+2]],'#e0d2b0');
  glow(14,sy,orb,R/1.6+3);ell(c,14,sy,casting?5+e.prog*3:4.6,casting?5+e.prog*3:4.6,pc(e,'orb2','#e08aff'));
}

export function drawGargoyle(c,e){
  const falling=e.state==='active',w=falling?-.9:e.state==='windup'?.6:Math.sin(e.animT*.2)*.3,stone=pc(e,'head','#5c5c74'),body=pc(e,'body','#40405a'),wing=pc(e,'wing','#30304a');
  for(const s of [-1,1]){
    c.save();c.scale(s,1);c.rotate(w);
    poly(c,[[4,-10],[18,-24],[27,-17],[36,8],[28,3],[23,11],[17,3],[10,9],[4,2]],wing);
    line(c,[[4,-9],[18,-22],[35,7]],tone(stone,1.1),2.6);line(c,[[18,-22],[23,9]],tone(wing,.6),1.8);poly(c,[[16,-22],[19,-30],[21,-21]],'#d8d0b8');c.restore();
  }
  poly(c,[[-13,-14],[13,-14],[11,2],[7,14],[-7,14],[-11,2]],body);
  ell(c,-5,-7,6,5,stone);ell(c,6,-7,6,5,tone(stone,1.15));for(const y of [1,6])line(c,[[-4,y],[5,y]],tone(body,.6),1.6);
  line(c,[[-12,-10],[-17,0],[-13,8]],stone,5);line(c,[[12,-10],[17,0],[14,8]],tone(stone,1.15),5);
  line(c,[[-6,12],[-9,19]],stone,6);line(c,[[6,12],[9,19]],stone,6);
  c.fillStyle='#d8d0b8';for(const x of [-13,-9,6,10])c.fillRect(x,18,2.4,4);
  poly(c,[[-10,-15],[-9,-25],[8,-26],[12,-17],[9,-10],[-6,-10]],stone);
  poly(c,[[-8,-23],[-15,-35],[-3,-26]],'#d8d0b8');poly(c,[[5,-25],[13,-36],[11,-21]],'#d8d0b8');
  c.fillStyle='#14121e';c.fillRect(-2,-20,12,4);c.fillStyle=e.state==='chase'?pc(e,'eye','#ff7a1a'):'#ffe066';c.fillRect(-1,-19.4,4,3);c.fillRect(6,-19.4,4,3);
  c.fillStyle='#f0e8d0';c.fillRect(0,-13,2,3.4);c.fillRect(6,-13,2,3.4);
}

export function drawWarden(c,e){
  const p2=.8+Math.sin(e.animT*.08)*.2,f=Math.sin(e.animT*.07)*4,floor=e.h/(2*e.size),eye=e.phase2?'#ffaa00':'#ff2233';
  poly(c,[[-18,-34],[-30,-44],[-34,-6],[-42+f,floor-2],[-30,floor-9],[-20+f,floor],[0,floor-8],[20+f*.5,floor],[34,floor-6],[28,-10],[24,-42],[14,-32]],'#2a0c30');   // high-collared cloak
  poly(c,[[-16,-32],[-25,-38],[-27,-4],[-28+f*.6,floor-12],[-12,floor-14],[14,floor-14],[24,floor-12],[21,-8],[20,-37],[12,-30]],'#8a1430');                         // blood lining
  c.lineCap='round';c.lineWidth=9;legs(c,e,'#3a2838',18,22);
  poly(c,[[-17,-28],[17,-28],[14,0],[11,24],[-11,24],[-14,0]],'#5a1626');poly(c,[[-17,-28],[-5,-28],[-6,24],[-11,24],[-14,0]],'#34101c');
  poly(c,[[0,-24],[6,-12],[0,8],[-6,-12]],'#d8a840');c.fillStyle='#d8a840';c.fillRect(-14,8,28,4);
  poly(c,[[-14,14],[-2,14],[-5,30],[-17,27]],'#5a1626');poly(c,[[2,14],[14,14],[17,27],[5,30]],'#6e1c30');
  for(const s of [-1,1]){ell(c,s*18,-25,10,8,s>0?'#7a2036':'#4a1424');poly(c,[[s*16,-30],[s*27,-44],[s*25,-25]],'#d8a840');}
  poly(c,[[-11,-46],[11,-46],[12,-34],[6,-26],[-5,-26],[-11,-34]],'#cdb6b0');                                                       // pale face, long white hair
  poly(c,[[-12,-46],[-5,-47],[-8,-34],[-10,-20],[-16,-24]],'#d8d4e0');c.fillStyle='#2a1020';c.fillRect(-7,-41,16,6);
  poly(c,[[-13,-44],[-15,-60],[-8,-51],[-4,-63],[0,-52],[5,-63],[8,-51],[15,-59],[13,-44]],'#e8b63c');c.fillStyle='#ff3355';c.fillRect(-2,-50,5,4);
  glow(-3,-38,eye,4*p2,.45);glow(6,-38,eye,4*p2,.45);c.fillStyle=eye;c.fillRect(-6,-40,5,4);c.fillRect(4,-40,5,4);
  const a=swingAngle(e,1.45,-2.6,1.6),hx=14+Math.cos(a)*14,hy=-14+Math.sin(a)*14,tx=hx+Math.cos(a)*56,ty=hy+Math.sin(a)*56,b=a-Math.PI/2;
  line(c,[[17,-20],[hx,hy]],'#7a2036',9);line(c,[[hx-Math.cos(a)*14,hy-Math.sin(a)*14],[tx,ty]],'#8a6248',4.6);ell(c,hx,hy,5,5,'#d8a840');
  const at=(u,v)=>[tx+Math.cos(b)*u+Math.cos(a)*v,ty+Math.sin(b)*u+Math.sin(a)*v];
  glowStroke('#ff0055',4,()=>{c.moveTo(tx,ty);c.quadraticCurveTo(...at(22,8),...at(30,-14));});
  c.fillStyle=hot(e)?'#ffffff':'#e8405c';c.beginPath();c.moveTo(...at(-4,-4));c.lineTo(...at(-4,5));c.quadraticCurveTo(...at(24,11),...at(33,-17));c.quadraticCurveTo(...at(18,-1),...at(-4,-4));c.fill();
  glow(0,0,'#ff0033',25,.10*p2);
}
