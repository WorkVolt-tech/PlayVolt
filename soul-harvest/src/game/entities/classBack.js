// The class emblem worn on the hero's back: one silhouette per class, drawn behind the cape and body.
// Presentation only. Every movement comes from the pose, never from a clock, so all players see the same.
import {rampOf} from '../core/clay.js';
import {glow} from '../core/glow.js';
const cloth=c=>rampOf(c,true),plain=c=>rampOf(c);
const at=(a,r)=>[Math.cos(a)*r,Math.sin(a)*r];
const fold=(u,v)=>.34+.22*Math.sin(v*9+u*5)+.16*(1-v);

// Every wing is drawn pointing right (+x) and up (-y) from its root; b = slow beat -1..1, i = which side.
function plates(c,b){                                         // Gravewarden: iron gravestones on chains
  const iron=plain('#565262'),face=plain('#474352'),ember=plain('#d8502a'),chain=plain('#8a8494');
  [[.12,21,4.8,11],[-.84,27,6.2,14.5]].forEach(([a,L,w,h],n)=>{const d=at(a+b*.03*(n+1),1),q=[-d[1],d[0]],P=(l,s)=>[d[0]*l+q[0]*s,d[1]*l+q[1]*s];
    for(let k=2;k<L-h;k+=2.6)c.limb(P(k,-.5),.75,P(k+1.3,.5),.75,chain);
    c.shape([P(L-h,-w),P(L-2.6,-w),P(L-2.6,-w*.7),P(L,-w*.45),P(L+1,0),P(L,w*.45),P(L-2.6,w*.7),P(L-2.6,w),P(L-h,w)],iron,(u,v)=>.8-.4*v);
    c.shape([P(L-h+1.2,-w+1.2),P(L-3.4,-w+1.2),P(L-1,0),P(L-3.4,w-1.2),P(L-h+1.2,w-1.2)],face,.25,true);
    c.line(P(L-h+2,0),P(L-1.8,0),ember,3,1.9);c.line(P(L-h*.42,-w*.55),P(L-h*.42,w*.55),ember,3,1.9);});
}
function feathers(c,b){                                       // Duskrunner: a raven's wing
  const quill=cloth('#3a2f5c'),edge=plain('#8a6aff');
  for(let n=6;n>=0;n--){const k=n/6,a=.75-k*1.95+b*.07*(.4+k),L=13+k*14,d=at(a,1),q=[-d[1],d[0]],P=(l,s)=>[d[0]*l+q[0]*s,d[1]*l+q[1]*s];
    c.shape([P(1,-1.2),P(L*.55,-2.5),P(L*.86,-1.7),P(L+1.5,.9),P(L*.8,2),P(L*.45,2.2),P(1,1.4)],quill,.32+.28*(n%2)+.14*k);
    c.line(P(L*.5,0),P(L*.96,.2),edge,2+(n>3),.55);}
  c.limb([0,0],2.1,at(-1.05+b*.05,9),1.2,cloth('#2a2146'));
}
function crystals(c,b,i,t){                                   // Soulweaver: shards that hover beside the shoulders
  const ice=plain('#4ac8ff'),pale=plain('#d4f4ff');
  [[.42,13,4.6],[-.12,18,6],[-.62,21,7.2],[-1.12,21,5.6]].forEach(([a,R,h],n)=>{const o=Math.sin(t*.05+n*1.7+i*2),p=at(a+b*.04,R+o*.8),y=p[1]+o*.9,d=at(a*.8-.35,1),q=[-d[1],d[0]],P=(l,s)=>[p[0]+d[0]*l+q[0]*s,y+d[1]*l+q[1]*s],w=h*.38;
    c.shape([P(-h*.7,0),P(-.6,-w),P(h,0),P(-.6,w)],ice,.42);c.shape([P(-h*.7,0),P(-.6,-w),P(h,0)],pale,.62,true);
    if(n===2)glow(p[0],y,'#4ac8ff',9,.28+.08*o);});
}
function bones(c,b){                                          // Soulreaver: bare wing bones, the skin in rags
  const bone=plain('#e6dcc6'),skin=cloth('#7a5cb8'),wrist=at(-1.0+b*.06,13);
  const tips=[[-.98,28],[-.5,26],[-.02,22],[.5,16]].map(([a,L],n)=>at(a+b*.09*(1-n*.2),L));
  const on=(p,k)=>[wrist[0]+(p[0]-wrist[0])*k,wrist[1]+(p[1]-wrist[1])*k];
  for(let n=0;n<3;n++){const A=tips[n],B=tips[n+1],M=k=>on([A[0]*(1-k)+B[0]*k,A[1]*(1-k)+B[1]*k],1);
    const cut=(k,r)=>{const p=M(k);return [wrist[0]+(p[0]-wrist[0])*r,wrist[1]+(p[1]-wrist[1])*r];};
    c.shape([wrist,cut(0,.86),cut(.22,.6),cut(.42,.84),cut(.6,.5),cut(.8,.72),cut(1,.8)],skin,(u,v)=>.55+.3*Math.sin(v*9+u*5));}
  c.limb([0,0],1.7,wrist,1.2,bone);
  for(const p of tips){const k=on(p,.5),e=[k[0]+(p[1]-wrist[1])*.06,k[1]-(p[0]-wrist[0])*.06];c.limb(wrist,1.1,e,.85,bone);c.limb(e,.95,p,.3,bone,0,true);}
  c.limb(wrist,1.5,[wrist[0]-1,wrist[1]-3.6],.3,bone);
}
function membrane(c,b){                                       // Bloodsovereign: a whole vampire wing
  const skin=cloth('#a3152a'),rib=plain('#4a0c1a'),gold=plain('#d2a044'),wrist=at(-1.12+b*.06,15);
  const tips=[[-.72,29],[-.22,27],[.24,22],[.78,15]].map(([a,L],n)=>at(a+b*.1*(1-n*.2),L)),out=[[0,-1.5],wrist];
  tips.forEach((p,n)=>{out.push(p);const q=tips[n+1]||[0,5];for(const k of [.25,.5,.75]){const s=Math.sin(k*Math.PI)*.2;out.push([(p[0]+(q[0]-p[0])*k)*(1-s),(p[1]+(q[1]-p[1])*k)*(1-s)]);}});
  out.push([0,5]);c.shape(out,skin,fold);
  for(const p of tips)c.limb(wrist,.95,p,.35,rib);c.limb([0,0],1.9,wrist,1.3,rib);
  c.limb(wrist,1.4,[wrist[0]+1.2,wrist[1]-4.2],.3,gold);
}
function tendrils(c,b,i,t){                                   // Voidlord: the void itself, curling out
  const ink=cloth('#4a2a86'),rim=plain('#a06aff');
  [[.5,17,.9],[-.15,22,1],[-.75,26,1.1],[-1.3,22,1]].forEach(([a,L,s],n)=>{let p=[0,0],g=a+.5;const pts=[p];
    for(let k=1;k<=7;k++){g-=.2*s-Math.sin(t*.045+k*.8+n*1.4+i)*.07-b*.012;p=[p[0]+Math.cos(g)*L/7,p[1]+Math.sin(g)*L/7];pts.push(p);}
    for(let k=1;k<pts.length;k++)c.limb(pts[k-1],4.1*(1-(k-1)/7.6),pts[k],4.1*(1-k/7.6),ink,0,k>1);
    for(let k=4;k<pts.length;k++)c.line(pts[k-1],pts[k],rim,2,1.1);
    if(n===2)glow(p[0],p[1],'#a06aff',5,.22);});
}
const WINGS={gravewarden:plates,duskrunner:feathers,soulweaver:crystals,soulreaver:bones,bloodsovereign:membrane,voidlord:tendrils};
export const CLASS_BACKS=Object.freeze(Object.keys(WINGS));
export const classBackOf=id=>typeof id==='string'&&Object.hasOwn(WINGS,id)?id:null;

// drag 0..18 = how fast the hero moves (sweeps the wings back); lift -1..1 = falling opens them, rising
// presses them down; tuck 0..1 folds them away against walls and ledges.
export function classBack(c,cls,{drag=0,lift=0,tuck=0,animT=0}={}){
  if(!classBackOf(cls))return;const wing=WINGS[cls];
  const k=drag/18,b=Math.sin(animT*.055)*(1-k*.4)+lift*1.6;
  const side=(x,y,sx,s,a,i)=>{c.save();c.translate(x,y);c.scale(sx,s);c.rotate(a);wing(c,b,i,animT);c.restore();};
  side(3.5,-11,.72*(1-k*.6)*(1-tuck*.7),.88,.06-lift*.16+k*.1,1);                // far side, turned away
  side(-4.5,-11,-.92*(1-tuck*.55),.94,.02-lift*.2+k*.42+tuck*.3,0);              // near side
}
