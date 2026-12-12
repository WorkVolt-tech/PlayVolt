// Weapon-shaped soul VFX. Delivery silhouette depends on the weapon;
 // surface detail depends on the actual soul, not just its tint.
import { BASE_SOUL_STYLE, baseSlash, baseCarrier, baseShotAccent, baseImpact, baseSoulMark } from './baseSoulVisuals.js';
import { CREATURE_STYLE, creatureMark, creatureSlash, creatureCarrier, creatureShot, creatureImpact } from './creatureSoulVisuals.js';
import { elemBit, lightningArc } from '../combat/elemFx.js';
const GROUPS={
 flame:['fire'],frost:['ice','rimespear','frostwing','rimeshroud','glacier','avalanche'],
 electric:['lightning','tesla','spark'],nature:['thorn','bramble','wisp','briar'],
 poison:['venom','rot','plague','hex','miasma'],metal:['gear','brass','tinker','gyro'],
 holy:['holy','aegis','seraph','statue'],void:['void','voidphase','abyssal','voidbat','caller','husk'],
 blood:['blood','drain','ghoul'],spectral:['ghost','shadow','bat','skull','bone']
};
export const soulMaterial=id=>Object.keys(GROUPS).find(k=>GROUPS[k].includes(id))||'spectral';
export const SLASH_PROFILE={
 sword:{range:110,ms:330,launch:22,height:1.25,width:.36},
 greatsword:{range:215,ms:450,launch:30,height:1.42,width:.46}
};
export function slashGeometry(type,blade){const p=SLASH_PROFILE[type];return {...p,h:blade*p.height/2,w:blade*p.width};}
const PI=Math.PI;
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const fade=(t,ms)=>clamp((ms-t)/(ms*.25),0,1);
function poly(c,pts){c.beginPath();pts.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath();c.fill();}
function stroke(c,pts){c.beginPath();pts.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.stroke();}
function disc(c,x,y,rx,ry){c.beginPath();c.ellipse(x,y,rx,ry,0,0,2*PI);c.fill();}
function flame(c,x,y,h,w,t){
 c.save();c.translate(x,y);c.fillStyle='#ff5722';
 poly(c,[[-w,0],[-w*.75,-h*.38],[-w*.25,-h*.78],[w*.12,-h],[w*.28,-h*.46],[w*.72,-h*.66],[w,-h*.18],[w*.58,0]]);
 c.fillStyle='#ffae36';poly(c,[[-w*.65,0],[-w*.32,-h*.42],[w*.1,-h*.69],[w*.22,-h*.27],[w*.63,-h*.43],[w*.65,0]]);
 c.fillStyle='#fff1a8';poly(c,[[-w*.28,0],[0,-h*.4],[w*.3,0]]);c.restore();
}
function mark(c,material,col,x,y,size,t,i,id){
 if(id&&(baseSoulMark(c,id,x,y,size,t,i)||creatureMark(c,id,x,y,size,t,i)))return;
 const a=t*.009+i*2.4;c.save();c.translate(x,y);c.rotate(Math.sin(a)*.55);c.fillStyle=col;c.strokeStyle=col;c.lineWidth=Math.max(.7,size*.15);
 if(material==='flame'){c.rotate(-PI/2);flame(c,0,0,size*2.5,size*.65,t);}
 else if(material==='frost'){poly(c,[[0,-size*1.5],[size*.55,0],[0,size],[-size*.55,0]]);c.strokeStyle='#eafaff';stroke(c,[[0,-size],[0,size*.7]]);}
 else if(material==='electric'){c.strokeStyle='#faffb0';stroke(c,[[-size,0],[-size*.3,-size],[size*.1,size*.3],[size,0]]);}
 else if(material==='nature'){poly(c,[[-size,0],[0,-size],[size,0],[0,size*.5]]);c.strokeStyle='#d7ffa8';stroke(c,[[-size,0],[size,0]]);}
 else if(material==='poison'){c.globalAlpha*=.7;disc(c,0,0,size,size*.7);c.fillStyle='#e6ffac';disc(c,-size*.25,-size*.2,size*.22,size*.18);}
 else if(material==='metal'){poly(c,Array.from({length:16},(_,j)=>{const b=j*PI/8,r=j%2?size*.7:size;return [Math.cos(b)*r,Math.sin(b)*r]}));c.fillStyle='#352719';disc(c,0,0,size*.35,size*.35);}
 else if(material==='holy'){poly(c,[[0,-size*1.4],[size*.3,-size*.25],[size,0],[size*.3,size*.25],[0,size*1.4],[-size*.3,size*.25],[-size,0],[-size*.3,-size*.25]]);}
 else if(material==='void'){c.fillStyle='#241030';disc(c,0,0,size*.8,size);c.beginPath();c.ellipse(0,0,size*.8,size,0,0,2*PI);c.stroke();}
 else if(material==='blood'){poly(c,[[0,-size*1.3],[size*.65,0],[size*.3,size*.8],[-size*.3,size*.8],[-size*.65,0]]);}
 else {c.globalAlpha*=.65;poly(c,[[-size,0],[0,-size],[size,0],[0,size*.5]]);}
 c.restore();
}
// Closed crescent with a sharp leading edge and tapered tips; facing is mirrored.
function crescent(c,w,h,thickness=1){c.beginPath();c.moveTo(-w*.7,-h);c.quadraticCurveTo(w*1.5,-h*.58,w*.65,0);c.quadraticCurveTo(w*1.5,h*.58,-w*.7,h);c.quadraticCurveTo(w*.4,h*.32,w*.65-w*thickness,0);c.quadraticCurveTo(w*.4,-h*.32,-w*.7,-h);c.closePath();c.fill();}
// Native element follows the same weapon-shaped path, not a separate damaging attack.
function nativeBits(c,mix,pts,t,sc=1){if(!mix)return;c.save();for(let i=0;i<pts.length;i++){const [x,y]=pts[i];elemBit(c,mix.el,mix.col,x,y,(t*.002+i*.31)%1,i,t,0,1,mix.element*sc);}c.restore();}
function boltPath(c,pts,t,sc=1,col='#e5b93c'){for(let i=1;i<pts.length;i++)lightningArc(c,pts[i-1][0],pts[i-1][1],pts[i][0],pts[i][1],t,i,sc,.94,col);}
function carrierPoints(type,t,opts={}){const k=clamp(t/(opts.life||420),0,1);
 if(type==='axe')return Array.from({length:7},(_,i)=>{const a=i*PI/3+t*.024;return [Math.cos(a)*18,Math.sin(a)*14];});
 if(type==='daggers')return [[-22,0],[-10,0],[9,0]].map(([x,y])=>[x*Math.cos(opts.angle||0),x*Math.sin(opts.angle||0)]);
 if(type==='scythe'){const R=22+88*Math.min(1,k*2);return Array.from({length:13},(_,i)=>{const a=i*PI/6+t*.009;return [Math.cos(a)*R,Math.sin(a)*R*.56];});}
 if(type==='spear')return Array.from({length:9},(_,i)=>[(opts.length||260)*i/8,0]);
 if(type==='gauntlets')return [[-16,14],[-10,-28*k],[0,-64*Math.min(1,k*4)],[10,-28*k],[16,14]];
 if(type==='whip')return Array.from({length:9},(_,i)=>{const u=i/8;return [(opts.dx||0)*u,(opts.dy||0)*u+Math.sin(u*PI)*Math.sin(u*8-t*.025)*18];});
 return [[0,0]];
}

export function drawSoulSlash(c,x,y,dir,geo,id,col,t,mix=null){
 const m=soulMaterial(id),k=clamp(t/geo.ms,0,1);c.save();c.translate(x,y);c.scale(dir,1);c.globalAlpha=fade(t,geo.ms);c.globalCompositeOperation='lighter';
 const scale=mix?.soul||1,h=geo.h*(.94+.06*Math.min(1,k*5)),w=geo.w;
 if(mix){const points=Array.from({length:9},(_,i)=>{const u=i/4-1;return [w*(.65-1.35*u*u)-w*.32,u*h*.88];});nativeBits(c,mix,points,t,1.35);}
 if(id==='lightning'){const pts=Array.from({length:9},(_,i)=>{const u=i/4-1;return [w*(.65-1.35*u*u),u*h];});boltPath(c,pts,t,1.25*scale);c.restore();return;}
 // Keep the original outer attack geometry; scale the soul decoration around it.
 if(mix)c.scale(scale,scale);
 if(BASE_SOUL_STYLE[id]){baseSlash(c,id,{...geo,h},t);c.restore();return;}
 if(CREATURE_STYLE[id]){creatureSlash(c,id,{...geo,h},t);c.restore();return;}
 // Broad colored outer body, brighter cutting edge and a pale hot core.
 c.fillStyle=m==='flame'?'#bc3016':col;c.globalAlpha*=.6;crescent(c,w*1.12,h*1.08,1.1);
 c.globalAlpha=fade(t,geo.ms)*.92;c.fillStyle=m==='flame'?'#ff7427':col;crescent(c,w,h,.8);
 c.fillStyle=m==='flame'?'#ffca53':'#e5eaff';c.globalAlpha=fade(t,geo.ms)*.78;crescent(c,w*.87,h*.93,.32);
 c.fillStyle='#fff6d5';c.globalAlpha=fade(t,geo.ms)*.58;crescent(c,w*.86,h*.9,.12);
 c.globalAlpha=fade(t,geo.ms)*.85;
 for(let i=0;i<9;i++){const u=(i-4)/4,yy=u*h*.89,xx=w*(.48-.95*u*u)-w*.55,sz=(2.4+Math.sin(i*2.2+t*.022)*.8)*(geo.h/28);
  if(m==='flame'){c.save();c.translate(xx,yy);c.rotate(-PI/2+u*.42);flame(c,0,0,sz*5.1,sz*1.25,t);c.restore();}
  else mark(c,m,col,xx,yy,sz,t,i);
 }
 c.restore();
}
export function drawSoulMelee(c,type,id,col,x,y,t,opts={}){
 const m=soulMaterial(id),dir=opts.dir||1,life=opts.life||420,k=clamp(t/life,0,1),base=BASE_SOUL_STYLE[id],creature=CREATURE_STYLE[id];c.save();c.translate(x,y);c.scale(dir,1);c.globalAlpha=fade(t,life);c.globalCompositeOperation='lighter';
 if(id==='lightning'){const pts=carrierPoints(type,t,opts),sc=opts.mix?.soul||1;if(type==='whip')c.scale(dir,1);nativeBits(c,opts.mix,pts,t,1.1);boltPath(c,pts,t,1.3*sc);c.restore();return;}
 if(opts.mix){if(type==='whip')c.scale(dir,1);nativeBits(c,opts.mix,carrierPoints(type,t,opts),t,1.3);if(type==='whip')c.scale(dir,1);if(type==='spear'||type==='whip')c.scale(1,opts.mix.soul);else if(type!=='scythe')c.scale(opts.mix.soul,opts.mix.soul);}
 c.fillStyle=base?.edge||creature?.edge||col;c.strokeStyle=base?.edge||creature?.edge||col;
 if(base)c.globalAlpha*=base.alpha;
 if(type==='axe'){
  c.rotate(t*.024);c.lineWidth=3;stroke(c,[[-15,0],[7,0]]);poly(c,[[2,-3],[6,-14],[17,-9],[19,3],[7,9],[2,3]]);c.fillStyle='#fff0d6';poly(c,[[12,-11],[17,-9],[19,3],[14,5]]);for(let i=0;i<4;i++)mark(c,m,col,9+i*3,-7+i*3,3,t,i,id);
 }else if(type==='daggers'){
  c.rotate(opts.angle||0);poly(c,[[-12,0],[-4,-3],[10,0],[-4,3]]);c.fillStyle='#fff6de';poly(c,[[-4,-1],[10,0],[-4,1]]);mark(c,m,col,-11,0,3,t,0,id);mark(c,m,col,-19,0,2,t,1,id);
 }else if(type==='scythe'){
  const R=22+88*Math.min(1,k*2);c.scale(1,.56);c.rotate(t*.009);
  for(let j=0;j<2;j++){c.save();c.rotate(j*PI);c.beginPath();c.arc(0,0,R,-.9,1.8);c.arc(0,0,R-12,1.8,-.9,true);c.closePath();c.fill();c.strokeStyle='#fff1d0';c.lineWidth=2;c.beginPath();c.arc(0,0,R,-.9,1.8);c.stroke();for(let i=0;i<7;i++){const a=-.9+i*.43;mark(c,m,col,Math.cos(a)*(R-9),Math.sin(a)*(R-9),4,t,i,id);}c.restore();}
 }else if(type==='spear'){
  const L=opts.length||260;c.globalAlpha*=.83;poly(c,[[0,-4],[L-34,-7],[L,0],[L-34,7],[0,4]]);c.fillStyle='#fff7e5';poly(c,[[0,-1.5],[L-30,-2.4],[L,0],[L-30,2.4],[0,1.5]]);for(let i=0;i<12;i++)mark(c,m,col,L*(i+1)/13,-4*Math.sin(i),4,t,i,id);
 }else if(type==='gauntlets'){
  const H=64*Math.min(1,k*4);c.scale(1,1);for(let i=0;i<5;i++){const xx=(i-2)*9,hh=H*(1-Math.abs(i-2)*.14);if(m==='flame')flame(c,xx,15,hh,8,t);else{poly(c,[[xx-5,15],[xx-7,-hh*.4],[xx,-hh],[xx+7,-hh*.4],[xx+5,15]]);mark(c,m,col,xx,-hh*.7,4,t,i,id);}}
 }else if(type==='whip'){
  const dx=opts.dx||0,dy=opts.dy||0;c.scale(dir,1);const N=16,pts=Array.from({length:N+1},(_,i)=>{const u=i/N;return [dx*u,dy*u+Math.sin(u*PI)*Math.sin(u*8-t*.025)*18];});c.lineCap='round';c.lineWidth=7;stroke(c,pts);c.strokeStyle='#fff3d1';c.lineWidth=1.6;stroke(c,pts);for(let i=2;i<=N;i+=2)mark(c,m,col,pts[i][0],pts[i][1],3,t,i,id);
 }
 c.restore();
 if(base||creature){c.save();c.translate(x,y);if(type!=='whip')c.scale(dir,1);c.globalAlpha=fade(t,life)*(opts.mix?Math.min(1,opts.mix.soul):1);if(base)baseCarrier(c,id,type,t,{...opts,life});else creatureCarrier(c,id,type,t,{...opts,life});c.restore();}
}
// Unique shot silhouettes per weapon, drawn over the original projectile.
export const SHOT_STYLE={
 bow:{kind:'arrow',length:30,r:3},crossbow:{kind:'bolt',length:21,r:5},
 glock:{kind:'streak',length:15,r:2},revolver:{kind:'slug',length:22,r:5},
 machinegun:{kind:'tracer',length:28,r:2},rifle:{kind:'lance',length:42,r:3},
 bazooka:{kind:'rocket',length:34,r:8},staff:{kind:'orb',length:16,r:9},wand:{kind:'spark',length:13,r:4}
};
export function drawSoulShot(c,s,x,y,a,t){
 const soul=s.soul,p=SHOT_STYLE[soul?.weapon];if(!p)return;
 const m=soulMaterial(soul.id),col=BASE_SOUL_STYLE[soul.id]?.edge||CREATURE_STYLE[soul.id]?.edge||soul.col,L=p.length,R=p.r;c.save();c.translate(x,y);c.rotate(a);c.globalCompositeOperation='lighter';c.fillStyle=col;c.strokeStyle=col;c.globalAlpha=.86;
 if(soul.id==='lightning'){const sc=soul.mix?.soul||1;if(p.kind==='orb'||p.kind==='spark'){for(let i=0;i<5;i++){const b=i*PI*2/5+t*.008;lightningArc(c,0,0,Math.cos(b)*R*2*sc,Math.sin(b)*R*2*sc,t,i,sc);}}else{boltPath(c,[[-L,0],[-L*.45,-R*sc],[5,0]],t,sc);}c.restore();return;}
 if(soul.mix)c.scale(1,soul.mix.soul);
 if(p.kind==='orb'){disc(c,0,0,R,R);c.fillStyle='#fff5db';disc(c,0,0,R*.35,R*.35);for(let i=0;i<6;i++){const ang=t*.01+i*PI/3;mark(c,m,col,Math.cos(ang)*R,Math.sin(ang)*R,3,t,i,soul.id);}}
 else if(p.kind==='spark'){c.rotate(t*.016);poly(c,[[0,-R*1.6],[R*.35,-R*.35],[R*1.6,0],[R*.35,R*.35],[0,R*1.6],[-R*.35,R*.35],[-R*1.6,0],[-R*.35,-R*.35]]);mark(c,m,col,-L*.55,0,2.5,t,1,soul.id);}
 else if(p.kind==='rocket'){c.lineWidth=2;stroke(c,[[-L,-R*.8],[-8,-R*.8],[8,0],[-8,R*.8],[-L,R*.8]]);for(let i=0;i<4;i++)mark(c,m,col,-10-i*7,Math.sin(i*2+t*.02)*R*.55,5,t,i,soul.id);}
 else if(p.kind==='arrow'||p.kind==='bolt'){c.lineWidth=p.kind==='bolt'?3:1.8;stroke(c,[[-L,0],[5,0]]);poly(c,[[8,0],[-2,-R],[-2,R]]);for(let i=1;i<5;i++)mark(c,m,col,-i*L/5,Math.sin(i*2+t*.025)*R*.45,2.6,t,i,soul.id);}
 else{const width=p.kind==='slug'?R:R*.7;poly(c,[[-L,0],[-L*.4,-width],[3,-width*.35],[7,0],[3,width*.35],[-L*.4,width]]);c.fillStyle='#fff6d6';poly(c,[[-L*.6,0],[4,-width*.28],[7,0],[4,width*.28]]);for(let i=1;i<=3;i++)mark(c,m,col,-i*L/3,0,p.kind==='slug'?3.4:2,t,i,soul.id);}
 if(!baseShotAccent(c,soul.id,p,t))creatureShot(c,soul.id,p,t);
 c.restore();
}
export function drawSoulImpact(c,type,id,col,x,y,t,ms,radius,mix=null){
 const m=soulMaterial(id),k=clamp(t/ms,0,1),R=radius*(.25+.75*k);c.save();c.translate(x,y);
 if(mix){c.globalAlpha=fade(t,ms);nativeBits(c,mix,Array.from({length:7},(_,i)=>[Math.cos(i*PI*2/7)*R*.65,Math.sin(i*PI*2/7)*R*.5]),t,1.4);}
 if(id==='lightning'){const sc=mix?.soul||1;for(let i=0;i<7;i++){const a=i*PI*2/7+t*.002;lightningArc(c,0,0,Math.cos(a)*R*sc,Math.sin(a)*R*.7*sc,t,i,sc,fade(t,ms));}c.restore();return;}
 if(mix)c.scale(mix.soul,mix.soul);
 if(BASE_SOUL_STYLE[id]){baseImpact(c,id,type,t,ms,radius);c.restore();return;}
 if(CREATURE_STYLE[id]){creatureImpact(c,id,type,t,ms,radius);c.restore();return;}c.globalAlpha=fade(t,ms)*.82;c.globalCompositeOperation='lighter';c.strokeStyle=col;c.fillStyle=col;c.lineWidth=2.5*(1-k)+.8;
 if(type==='bazooka'||type==='staff'){for(let j=0;j<2;j++){c.beginPath();c.ellipse(0,0,R*(1-j*.25),R*(type==='bazooka'?.68:.92)*(1-j*.25),0,0,PI*2);c.stroke();}}
 const count=type==='bazooka'?15:type==='greatsword'?11:type==='staff'?9:7;
 for(let i=0;i<count;i++){const a=i*2*PI/count+t*.002,rr=R*(.55+(i%3)*.17),sz=(type==='bazooka'?7:type==='greatsword'?5:3.5)*(1-k*.45);
  if(m==='flame')flame(c,Math.cos(a)*rr,Math.sin(a)*rr*.65,sz*3.2,sz,t);
  else mark(c,m,col,Math.cos(a)*rr,Math.sin(a)*rr*.65,sz,t,i);
 }
 c.restore();
}
