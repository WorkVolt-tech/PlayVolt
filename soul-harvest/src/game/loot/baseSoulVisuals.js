// Original 15 souls: authored material and motion profiles. Each mark and
// edge treatment is reused on weapon-shaped geometry, not a replacement spell.
// No gameplay state, DOM, random animation, or extra damage in this renderer.
export const BASE_SOUL_STYLE={
 fire:{edge:'#ffbd4e',core:'#fff4ad',dark:'#a42a0d',alpha:.95,tail:1.2},
 ice:{edge:'#bcefff',core:'#f4ffff',dark:'#3775ac',alpha:.9,tail:.7},
 lightning:{edge:'#ffde59',core:'#ffffcf',dark:'#796310',alpha:1,tail:.9},
 bat:{edge:'#b98cff',core:'#ded0ff',dark:'#321047',alpha:.87,tail:1.2},
 bone:{edge:'#dfc8a2',core:'#fff6da',dark:'#715745',alpha:.96,tail:.65},
 ghost:{edge:'#a8d9ff',core:'#e5f9ff',dark:'#385d8c',alpha:.57,tail:1.4},
 blood:{edge:'#ff5064',core:'#ff9a9c',dark:'#8e122f',alpha:.9,tail:1.1},
 shadow:{edge:'#9277d7',core:'#d6bfff',dark:'#241335',alpha:.69,tail:1.5},
 skull:{edge:'#9af8a6',core:'#e9f3ce',dark:'#345143',alpha:.87,tail:1},
 drain:{edge:'#e27ce8',core:'#ffd0ff',dark:'#65234f',alpha:.87,tail:1.4},
 venom:{edge:'#a7df43',core:'#dcff9d',dark:'#46621d',alpha:.86,tail:1.2},
 thorn:{edge:'#8bd361',core:'#e0ffba',dark:'#416329',alpha:.94,tail:.9},
 gear:{edge:'#e7b35d',core:'#ffe0a0',dark:'#6b4a27',alpha:.95,tail:.65},
 holy:{edge:'#ffe99c',core:'#ffffeb',dark:'#b79842',alpha:.94,tail:.8},
 void:{edge:'#b17bff',core:'#e0bcff',dark:'#200b3c',alpha:.87,tail:1.2}
};
const P=Math.PI,TAU=P*2;
const cap=(x,a,b)=>Math.max(a,Math.min(b,x));
function poly(c,pts){c.beginPath();pts.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath();c.fill();}
function line(c,pts){c.beginPath();pts.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.stroke();}
function oval(c,x,y,rx,ry){c.beginPath();c.ellipse(x,y,rx,ry,0,0,TAU);c.fill();}
function arc(c,x,y,r,a,b){c.beginPath();c.arc(x,y,r,a,b);c.stroke();}
function crescent(c,w,h,thick){c.beginPath();c.moveTo(-w*.7,-h);c.quadraticCurveTo(w*1.5,-h*.58,w*.65,0);c.quadraticCurveTo(w*1.5,h*.58,-w*.7,h);c.quadraticCurveTo(w*.4,h*.32,w*.65-w*thick,0);c.quadraticCurveTo(w*.4,-h*.32,-w*.7,-h);c.closePath();c.fill();}
// Draw recognizable soul objects at a local position. Normal composite for
// dark eyes, skull sockets, shadow silhouettes and portal cores.
export function baseSoulMark(c,id,x,y,size,t,i=0){
 const s=BASE_SOUL_STYLE[id];if(!s)return false;
 const q=Math.max(.25,size),a=t*.012+i*2.399;
 c.save();c.translate(x,y);c.scale(q,q);c.rotate(Math.sin(a)*.18);c.fillStyle=s.edge;c.strokeStyle=s.core;c.lineWidth=.17;
 switch(id){
 case 'fire':{
  const l=1.6+.4*Math.sin(a*1.9);c.fillStyle='#f34c1c';poly(c,[[1,-.5],[-.7,-.9],[-l,-.25],[-.75,.05],[-l*1.28,.75],[-.3,.88],[1,.35]]);
  c.fillStyle=s.edge;poly(c,[[.8,-.3],[-.65,-.4],[-l*.72,-.08],[-.75,.27],[.6,.42]]);c.fillStyle=s.core;poly(c,[[.8,-.12],[-.5,0],[.7,.16]]);break;}
 case 'ice':poly(c,[[0,-1.7],[.65,-.25],[.34,.85],[0,1.2],[-.6,.3],[-.45,-.5]]);c.fillStyle=s.core;poly(c,[[0,-1.7],[.05,1.15],[-.45,-.5]]);c.strokeStyle=s.dark;line(c,[[0,-1.2],[0,.9],[.4,.2]]);break;
 case 'lightning':c.strokeStyle=s.edge;c.lineWidth=.34;line(c,[[-1.5,.6],[-.55,-.85],[.02,.32],[.74,-.6],[1.45,.35]]);c.strokeStyle=s.core;c.lineWidth=.14;line(c,[[.02,.32],[.35,.96],[1.2,1.1]]);line(c,[[-.55,-.85],[-.3,-1.5],[.5,-1.35]]);break;
 case 'bat':{
  const flap=.35+.65*Math.sin(a*2.8);c.globalCompositeOperation='source-over';c.fillStyle=s.dark;
  poly(c,[[-2,-flap],[-1,-.35],[-.4,.05],[-.27,-.7],[0,-.39],[.27,-.7],[.4,.05],[1,-.35],[2,-flap],[1.5,.9],[.8,.45],[.45,1],[0,.55],[-.45,1],[-.8,.45],[-1.5,.9]]);
  c.strokeStyle=s.edge;line(c,[[-2,-flap],[-1,-.35],[-.4,.05],[-.27,-.7],[0,-.39],[.27,-.7],[.4,.05],[1,-.35],[2,-flap]]);c.fillStyle=s.core;oval(c,-.15,-.1,.08,.1);oval(c,.15,-.1,.08,.1);break;}
 case 'bone':c.rotate(a*.22);c.fillStyle=s.edge;oval(c,-.85,0,.36,.5);oval(c,.85,0,.36,.5);poly(c,[[-.9,-.25],[.9,-.25],[.9,.25],[-.9,.25]]);c.fillStyle=s.core;oval(c,-.85,-.25,.29,.29);oval(c,.85,-.25,.29,.29);break;
 case 'ghost':c.globalAlpha*=.66;c.beginPath();c.moveTo(-.9,.9);c.quadraticCurveTo(-1.2,-1.5,0,-1.3);c.quadraticCurveTo(1.3,-1.2,.9,.85);c.quadraticCurveTo(.45,.25,0,.95);c.quadraticCurveTo(-.4,.25,-.9,.9);c.fill();c.fillStyle=s.dark;c.globalCompositeOperation='source-over';oval(c,-.25,-.45,.12,.2);oval(c,.25,-.45,.12,.2);break;
 case 'blood':c.rotate(.5);c.fillStyle=s.dark;c.beginPath();c.moveTo(0,-1.5);c.bezierCurveTo(1.6,.4,.8,1.4,0,1.15);c.bezierCurveTo(-1.3,1.05,-1.3,.2,0,-1.5);c.fill();c.fillStyle=s.edge;oval(c,-.22,.35,.47,.66);c.fillStyle=s.core;oval(c,-.34,.05,.13,.23);break;
 case 'shadow':c.globalCompositeOperation='source-over';for(let j=2;j>=0;j--){c.globalAlpha=.25+.18*(2-j);c.fillStyle=j===0?s.edge:s.dark;poly(c,[[.8-j*.65,-.8],[-.5-j*.65,-.48],[-1.1-j*.65,.6],[.5-j*.65,.85],[0-j*.65,.1]]);}break;
 case 'skull':c.globalCompositeOperation='source-over';c.fillStyle=s.core;oval(c,0,-.25,.88,.8);poly(c,[[-.52,.1],[.52,.1],[.45,.9],[-.45,.9]]);c.fillStyle='#20322c';oval(c,-.32,-.26,.22,.24);oval(c,.32,-.26,.22,.24);poly(c,[[0,.05],[-.13,.37],[.13,.37]]);c.strokeStyle='#647362';line(c,[[-.2,.52],[-.2,.88]]);line(c,[[.2,.52],[.2,.88]]);break;
 case 'drain':c.rotate(a*.34);c.strokeStyle=s.edge;c.lineWidth=.26;c.beginPath();for(let j=0;j<=20;j++){const u=j/20,r=1.35*(1-u),b=u*TAU*1.25;j?c.lineTo(Math.cos(b)*r,Math.sin(b)*r):c.moveTo(r,0);}c.stroke();c.fillStyle=s.core;oval(c,0,0,.26,.26);break;
 case 'venom':c.globalAlpha*=.76;oval(c,0,0,.95,.77);oval(c,-.8,.65,.4,.32);c.fillStyle=s.core;oval(c,-.32,-.27,.23,.18);break;
 case 'thorn':c.strokeStyle=s.edge;c.lineWidth=.32;line(c,[[-1.6,.7],[-.7,.12],[0,-.1],[1.3,-.6]]);c.fillStyle=s.core;poly(c,[[-.9,.25],[-1.1,-.95],[-.24,.03]]);poly(c,[[.15,-.15],[.78,.8],[.68,-.34]]);poly(c,[[.65,-.4],[.6,-1.2],[1.18,-.56]]);break;
 case 'gear':c.rotate(a*.72);poly(c,Array.from({length:32},(_,j)=>{const b=j*TAU/32,r=j%4<2?1.12:.82;return [Math.cos(b)*r,Math.sin(b)*r]}));c.globalCompositeOperation='source-over';c.fillStyle=s.dark;oval(c,0,0,.53,.53);c.fillStyle=s.core;oval(c,0,0,.22,.22);break;
 case 'holy':poly(c,[[0,-1.75],[.25,-.3],[1.1,0],[.25,.3],[0,1.75],[-.25,.3],[-1.1,0],[-.25,-.3]]);c.fillStyle=s.core;poly(c,[[0,-1.1],[.18,0],[0,1.1],[-.18,0]]);break;
 case 'void':c.globalCompositeOperation='source-over';c.fillStyle=s.dark;oval(c,0,0,.95,.85);c.strokeStyle=s.edge;c.lineWidth=.2;arc(c,0,0,1.07,a,a+P*1.65);c.strokeStyle=s.core;arc(c,0,0,.68,-a,-a+P*.6);break;
 }
 c.restore();return true;
}
// Shared local path for weapon carriers. This edge is not simply a recolor:
 // tooth geometry, echoes, wing scallops, ribbons and dark cores differ per soul.
export function baseSlash(c,id,geo,t){
 const s=BASE_SOUL_STYLE[id];if(!s)return false;const w=geo.w,h=geo.h,k=cap(t/geo.ms,0,1),f=cap((geo.ms-t)/(geo.ms*.25),0,1);
 c.save();c.globalAlpha=f*s.alpha;c.globalCompositeOperation='source-over';
 if(id==='ghost'||id==='shadow'){for(let j=3;j>=1;j--){c.save();c.translate(-j*w*.42,Math.sin(t*.014+j)*2);c.globalAlpha=f*(.06+j*.04);c.fillStyle=s.edge;crescent(c,w,h*(1-j*.07),.48);c.restore();}}
 c.fillStyle=s.dark;crescent(c,w*1.05,h*1.04,1.0);c.fillStyle=s.edge;
 if(['ice','bone','thorn','gear','bat','lightning'].includes(id)){
  const count=id==='gear'?24:id==='bat'?10:18,pts=[];
  for(let i=0;i<=count;i++){const u=i/count*2-1,xx=w*(.65-1.35*u*u),tooth=(i%2===0?0:1)*w*(id==='bat'?.30:.20);pts.push([xx+tooth,u*h]);}
  for(let i=count;i>=0;i--){const u=i/count*2-1;pts.push([w*(.65-1.35*u*u)-w*.68*(1-u*u),u*h]);}poly(c,pts);
 }else crescent(c,w,h,.78);
 c.fillStyle=id==='void'||id==='shadow'?s.dark:s.core;c.globalAlpha=f*s.alpha*.83;crescent(c,w*.89,h*.93,.29);
 c.globalAlpha=f*s.alpha;c.strokeStyle=s.core;c.lineWidth=1.1;
 const n=geo.h>32?11:7;
 for(let i=0;i<n;i++){const u=i/(n-1)*2-1,yy=u*h*.86,xx=w*(.65-1.35*u*u)-w*.42,sz=cap(h*.13,2.4,5.6);
  const a=t*.014+i*2.4;let dx=xx,dy=yy;
  if(id==='bat'||id==='skull'){dx-=w*.35+Math.sin(a)*4;dy+=Math.cos(a)*3;}
  if(id==='blood'||id==='venom'){dx-=w*.35;dy+=Math.sin(a)*4+3;}
  if(id==='drain'||id==='void'){dx-=w*.6*(.5+.5*Math.sin(a));dy+=Math.sin(a)*4;}
  if(id==='lightning'){line(c,[[xx,yy],[xx-w*.45,yy-4],[xx-w*.7,yy+3],[xx-w*1.3,yy-2]]);}
  if(id==='holy'){line(c,[[xx,yy],[xx-w*.75,yy+u*12]]);}
  if(id==='thorn'){line(c,[[xx,yy],[xx-w*.7,yy-5],[xx-w,yy+3]]);}
  if(id==='bone'){line(c,[[xx,yy],[xx-w*.65,yy+u*4]]);}
  baseSoulMark(c,id,dx,dy,sz,t,i);
 }
 // Readable trailing motion on top of the blade-sized body.
 for(let i=0;i<5;i++){const u=(i-2)/2,life=(t*.003+i*.19)%1,xx=-w*.45-w*s.tail*life,yy=u*h*.76+Math.sin(t*.012+i)*3; c.globalAlpha=f*(1-life)*.65;baseSoulMark(c,id,xx,yy,Math.max(1.4,h*.10*(1-life*.45)),t,i+13);}
 c.restore();return true;
}
// Extra identity layer on the actual weapon silhouette; attached to local
// geometry (including whip path and spear length), never a detached generic ring.
export function baseCarrier(c,id,type,t,opts={}){
 const s=BASE_SOUL_STYLE[id];if(!s)return false;
 const k=cap(t/(opts.life||420),0,1),n=type==='scythe'?10:type==='spear'?9:type==='whip'?9:type==='axe'?5:3;
 c.save();c.globalAlpha*=s.alpha;c.strokeStyle=s.edge;c.lineWidth=1.4;
 for(let i=0;i<n;i++){const u=(i+.5)/n,a=t*.009+i*2.4;let x=0,y=0,q=3.6;
  if(type==='axe'){const b=u*TAU-t*.018;x=Math.cos(b)*19;y=Math.sin(b)*15;q=3.7;}
  else if(type==='daggers'){x=-9-u*19*s.tail;y=Math.sin(a)*2;q=2.5;}
  else if(type==='scythe'){const R=22+88*Math.min(1,k*2),b=u*TAU+t*.009;x=Math.cos(b)*(R-7);y=Math.sin(b)*(R-7)*.56;q=4;}
  else if(type==='spear'){x=(opts.length||260)*u;y=Math.sin(a)*5;q=3.5;}
  else if(type==='gauntlets'){x=(u-.5)*34;y=12-64*Math.min(1,k*4)*u;q=5;}
  else if(type==='whip'){x=(opts.dx||0)*u;y=(opts.dy||0)*u+Math.sin(u*P)*Math.sin(u*8-t*.025)*18;q=3;}
  if(id==='ghost'||id==='shadow'){c.save();c.globalAlpha*=.24;baseSoulMark(c,id,x-6,y-3,q,t,i);c.restore();}
  if(id==='drain'||id==='thorn'||id==='lightning'){line(c,[[x,y],[x-6,y-4],[x-12,y+3]]);}
  baseSoulMark(c,id,x,y,q,t,i);
 }
 c.restore();return true;
}
export function baseShotAccent(c,id,style,t){
 const s=BASE_SOUL_STYLE[id];if(!s)return false;
 const L=style.length,R=style.r,kind=style.kind;
 c.save();c.globalAlpha*=s.alpha;
 if(kind==='orb'||kind==='spark'){
  if(id==='void'||id==='shadow'){c.globalCompositeOperation='source-over';c.fillStyle=s.dark;oval(c,0,0,R*.65,R*.65);c.strokeStyle=s.edge;arc(c,0,0,R*.8,t*.01,t*.01+P*1.6);}
  if(id==='skull'||id==='bone'||id==='bat'||id==='gear')baseSoulMark(c,id,0,0,R*.67,t,0);
  const n=kind==='orb'?5:3;for(let i=0;i<n;i++){const a=t*.013+i*TAU/n;baseSoulMark(c,id,Math.cos(a)*R*1.23,Math.sin(a)*R*1.23,kind==='orb'?3.2:2.2,t,i);}
  if(id==='lightning'){c.strokeStyle=s.edge;c.lineWidth=.9;for(let i=0;i<4;i++){const a=i*P/2+t*.01;line(c,[[0,0],[Math.cos(a+.3)*R,Math.sin(a+.3)*R],[Math.cos(a)*R*1.9,Math.sin(a)*R*1.9]]);}}
  if(id==='holy'){c.strokeStyle=s.core;arc(c,0,0,R*1.5,0,TAU);}
 }else{
  const n=kind==='rocket'?6:kind==='lance'?5:3;
  for(let i=0;i<n;i++){const u=i/(n-1),x=-u*L*s.tail,y=Math.sin(t*.014+i*2.4)*R*.6;baseSoulMark(c,id,x,y,Math.max(1.5,R*.65*(1-u*.45)),t,i);}
  if(kind==='arrow'||kind==='bolt'||kind==='slug')baseSoulMark(c,id,3,0,R*.85,t,10);
  if(id==='ghost'||id==='shadow'){c.globalAlpha*=.38;c.strokeStyle=s.edge;c.lineWidth=R*.8;line(c,[[-L*.5,-R],[-L*1.4,0],[-L*.5,R]]);}
 }
 c.restore();return true;
}
export function baseImpact(c,id,type,t,ms,radius){
 const s=BASE_SOUL_STYLE[id];if(!s)return false;const k=cap(t/ms,0,1),f=cap((ms-t)/(ms*.25),0,1);
 const R=radius*(id==='drain'||id==='void'?1-.72*k:.18+.82*k),n=type==='bazooka'?13:type==='staff'?9:6;
 c.save();c.globalAlpha=f*s.alpha;c.strokeStyle=s.edge;c.lineWidth=1.2;
 if(id==='void'||id==='drain'){c.globalCompositeOperation='source-over';c.fillStyle=s.dark;oval(c,0,0,R*.55,R*.34);arc(c,0,0,R*.62,t*.01,t*.01+P*1.7);}
 if(id==='holy'){c.fillStyle=s.core;poly(c,[[-3,0],[-1,-R*2],[2,-R*2],[4,0]]);arc(c,0,0,R,0,TAU);}
 if(id==='venom'){c.globalAlpha*=.32;c.fillStyle=s.edge;oval(c,0,R*.25,R,R*.43);c.globalAlpha=f*s.alpha;}
 for(let i=0;i<n;i++){const a=i*TAU/n+t*.004,xx=Math.cos(a)*R,yy=Math.sin(a)*R*.66;let q=type==='bazooka'?6:3.7;
  if(id==='lightning'){line(c,[[0,0],[xx*.4+3,yy*.35-3],[xx*.65-3,yy*.7],[xx,yy]]);}
  if(id==='bone'||id==='thorn'){line(c,[[xx,yy+5],[xx,yy-10*(1-k)]]);}
  if(id==='drain'||id==='void'){line(c,[[xx,yy],[xx*.52+3,yy*.3],[0,0]]);}
  if(id==='bat'||id==='ghost'||id==='skull')q*=1.2;
  baseSoulMark(c,id,xx,yy,q*(1-k*.35),t,i);
 }
 c.restore();return true;
}
