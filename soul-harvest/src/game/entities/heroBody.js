// The hero as a gothic sprite: long coat, flowing cape, tall boots, fine face and every equipped piece.
// hero.js still owns every pose, joint and weapon position; these functions only paint them.
import {rampOf} from '../core/clay.js';
const CRIMSON='#8a1730',GOLD='#c08a34',LEATHER='#5a3220',STEEL='#707e9c',INK='#0b0712';
const cloth=c=>rampOf(c,true),plain=c=>rampOf(c);
const wave=(f,p,b,a)=>(u,v)=>b+a*Math.sin(u*f+p+v*2.4)+.16*u;
const mix=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];
// Closed smooth outline through the points; a third value of 1 keeps that corner sharp.
function round(pts,steps=5){const out=[],n=pts.length;for(let i=0;i<n;i++){const a=pts[(i+n-1)%n],b=pts[i],c=pts[(i+1)%n],d=pts[(i+2)%n];
  const p=b[2]?0:(c[0]-a[0])/2,q=b[2]?0:(c[1]-a[1])/2,r=c[2]?0:(d[0]-b[0])/2,s=c[2]?0:(d[1]-b[1])/2;
  for(let k=0;k<steps;k++){const t=k/steps,t2=t*t,t3=t2*t,A=2*t3-3*t2+1,B=t3-2*t2+t,C=3*t2-2*t3,E=t3-t2;out.push([A*b[0]+B*p+C*c[0]+E*r,A*b[1]+B*q+C*c[1]+E*s]);}}
  return out;}
// Silver hair gets cool shadows; every other colour keeps its own.
const hairRamp=c=>c.toLowerCase()==='#e8e4dc'?rampOf('#dcdee4'):cloth(c);
let fit=null;
// drag/flow describe this pose's cloth; both come from the pose itself, never from a clock.
export function dress(kit,female,drag,flow){const g=kit.gear;fit={chest:g.chest,look:kit.look,cloak:g.cloak,head:g.head,female,drag,flow,
  lining:g.cloak.lining||(g.cloak.color&&g.cloak.color.toLowerCase()==='#5a0a14'?GOLD:CRIMSON)};}

export function cape(c,hemX,hemY,LIFT){const {cloak,drag,lining}=fit,torn=cloak.lining?.4:1,low=Math.min(14+LIFT-Math.min(8,drag*.45),hemY-4);
  c.shape(round([[-5,-13],[5,-13],[6-drag*.3,0],[7-drag*.48,low,1],[2-drag*.6,low+3],[-2-drag*.5,low+1-torn*2],[-5-drag*.6,hemY-1,1],[hemX+4,hemY-3*torn],[hemX+1,hemY-1,1],[-9,0]]),cloth(lining),wave(11,1,.34,.26));
  c.shape(round([[-1,-15],[-7,-14.5],[-10-drag*.3,-6],[-13-drag*.6,hemY-10],[hemX-3,hemY-3*torn,1],[hemX-1,hemY-2*torn],[hemX,hemY,1],[hemX+3,hemY-4*torn],[hemX+6,hemY-1,1],[-4-drag*.55,hemY-5*torn],[-1-drag*.5,low+1,1],[-1-drag*.3,2]]),cloth(cloak.color),(u,v)=>.42+.3*Math.sin(u*12+.2+v*2.6)*(.35+.65*v)+.14*u-.06*v);
  if(cloak.lining){const e=plain(lining),p=[[hemX-2.6,hemY-1.8],[hemX,hemY-.6],[hemX+3,hemY-2.2],[hemX+6,hemY-1.4],[-4-drag*.55,hemY-2.6],[-1.6-drag*.5,low+.6]];for(let i=1;i<p.length;i++)c.line(p[i-1],p[i],e,3,.9);}}

export function leg(c,hip,knee,foot,pants,feet,f,pitch){const k=f<.8?-.2:0,w=fit.female?.92:1,tall=feet.kind==='leather'?.12:feet.kind==='greaves'?.02:.24;
  c.limb(hip,3.2*w,knee,2.3*w,cloth(pants),k);
  const top=mix(knee,foot,tall),boot=feet.kind==='greaves'?plain(feet.color):cloth(feet.color);
  c.limb(knee,2.3*w,top,2.2*w,cloth(pants),k,true);
  c.limb(top,2.7*w,[foot[0],foot[1]-2],1.8,boot,k);
  c.save();if(pitch){c.translate(foot[0],foot[1]-1.4);c.rotate(pitch);c.translate(-foot[0],-foot[1]+1.4);}
  c.limb([foot[0]-.5,foot[1]-1.6],1.9,[foot[0]+4.2,foot[1]-.8],1.3,boot,k,true);c.line([foot[0]-2.4,foot[1]+.1],[foot[0]+4.6,foot[1]+.1],boot,0);c.restore();
  c.line([foot[0]-1.6,foot[1]-3.2],[foot[0]+2,foot[1]-3],boot,f<.8?0:1,.8);if(feet.kind!=='greaves'){const e=mix(top,foot,.5);c.line([e[0]-1.9,e[1]+.3],[e[0]+2,e[1]-.2],boot,f<.8?0:1,.7);}
  const trim=plain(feet.kind==='leather'?GOLD:feet.trim||feet.color),s=f<.8?1:3;
  c.line([top[0]-2.4*w,top[1]+.4],[top[0]+2.2*w,top[1]-.4],trim,s);
  if(feet.kind==='greaves'){c.limb([knee[0]+.6,knee[1]],2.7,[knee[0]+.7,knee[1]+.2],2.6,boot,k+.12);c.line(mix(top,foot,.25).map((v,i)=>v+(i?0:1)),mix(top,foot,.8).map((v,i)=>v+(i?0:1)),boot,s+1);}}

// Near and far arm: sleeve with folds, bracer or glove, a closed hand, and the shoulder piece on top.
export function arm(c,sh0,elbow,hand,glove,far,big){const ch=fit.chest,k=far?-.22:-.04,plate=ch.kind==='plate',w=fit.female?.88:1,sleeve=plate?plain(ch.pauldron):ch.kind==='mail'?plain(ch.body):cloth(ch.body),sh=[sh0[0]-.5,sh0[1]+1.5];
  c.limb(sh,2.5*w,elbow,1.75*w,sleeve,k);
  c.limb(elbow,1.8*w,hand,1.5*w,sleeve,k,true);
  const dx=elbow[0]-sh[0],dy=elbow[1]-sh[1],d=Math.hypot(dx,dy)||1,nx=-dy/d,ny=dx/d,across=(t,r,ramp,s,n)=>{const p=mix(sh,elbow,t);c.line([p[0]-nx*r,p[1]-ny*r],[p[0]+nx*r*.7+dx/d*.8,p[1]+ny*r*.7+dy/d*.8],ramp,s,n);};
  if(!plate){across(.62,1.6*w,sleeve,far?0:1,.7);across(.84,1.4*w,sleeve,far?0:1,.7);}else across(.7,1.7*w,plain(ch.trim),far?1:3,.8);
  const g=cloth(glove),cuff=mix(elbow,hand,.24),wrist=mix(elbow,hand,.86),guard=big?plain(glove):ch.kind==='tunic'?plain(STEEL):g;
  c.limb(cuff,big?3.3:2.15*w,wrist,big?3:1.5*w,guard,k);
  if(!big){const q=mix(cuff,wrist,.08),e=mix(cuff,wrist,.92),fx=hand[0]-elbow[0],fy=hand[1]-elbow[1],f=Math.hypot(fx,fy)||1,ax=-fy/f,ay=fx/f,edge=ch.kind==='tunic'?plain(GOLD):g;
    c.line([q[0]-ax*1.9*w,q[1]-ay*1.9*w],[q[0]+ax*1.9*w,q[1]+ay*1.9*w],edge,far?1:4,.9);c.line([e[0]-ax*1.3*w,e[1]-ay*1.3*w],[e[0]+ax*1.3*w,e[1]+ay*1.3*w],edge,far?1:3,.8);}
  c.limb(hand,big?3.2:1.75,hand,big?3.2:1.75,g,k+.08);if(!big){c.line([hand[0]+.2,hand[1]-.9],[hand[0]+1.3,hand[1]-.5],g,1,.55);c.line([hand[0]+.2,hand[1]+.4],[hand[0]+1.4,hand[1]+.6],g,1,.55);}
  shoulder(c,ch,sh[0]-.1,sh[1]-.2,far?.7:1);}

export function shoulder(c,chest,x,y,f){const far=f<1,k=far?-.22:.02,s=far?1:3,kind=chest.kind;
  if(kind==='robe'){const r=cloth(chest.body);c.shape(round([[x-2.6,y+2.8],[x-2.9,y-.4],[x-.6,y-2.4],[x+2,y-1.6],[x+2.7,y+2.4]]),r,(u,v)=>.38+.4*u-.2*v+k);return;}
  const r=plain(kind==='tunic'?STEEL:chest.pauldron),gold=plain(kind==='tunic'?GOLD:chest.trim),z=kind==='plate'?1.2:kind==='tunic'?.95:1.02,dome=(o,q)=>round([[x-3*z*q,y+1.6+o,1],[x-2.9*z*q,y-1+o],[x-.4,y-2.8*z*q+o],[x+2.5*z*q,y-1.4+o],[x+2.9*z*q,y+1.8+o,1],[x,y+2.5+o]]);
  if(kind==='plate'){c.shape(dome(2.4,.86),r,(u,v)=>.24+.5*u-.2*v+k);c.line([x-2.7,y+4],[x+2.8,y+4.2],gold,far?1:2,.8);}
  c.shape(dome(0,1),r,(u,v)=>.3+.62*Math.sin(Math.min(1,u+.1)*2.4)-.4*v+k);c.line([x-2.9*z,y+1.5],[x,y+2.3],gold,s,.9);c.line([x,y+2.3],[x+2.8*z,y+1.7],gold,s,.9);if(kind!=='mail')c.dot(x+.2,y-.4,gold,s,1.1);}

export function torso(c,ch,breath){const F=fit.female,s=-Math.min(9,fit.drag*.62)+fit.flow*.35,k=ch.kind,body=k==='mail'||k==='plate'?plain(ch.body):cloth(ch.body),gold=plain(k==='tunic'?GOLD:ch.trim),b=breath*.35;
  // coat tails / robe / armour skirt hang from the belt, over the legs
  if(k==='robe'){c.shape(round([[-5,2],[5,2],[7+s*.2,11],[8+s*.5,20,1],[3+s*.6,19],[-1+s*.7,20.6],[-5+s*.9,19],[-9+s,20,1],[-7+s*.4,10]]),body,wave(13,1.4,.42,.28));c.line([-8.6+s,19.2],[-1+s*.7,19.8],gold,3,.9);c.line([-1+s*.7,19.8],[7.6+s*.5,19.2],gold,3,.9);}
  else if(k==='tunic'){c.shape(round([[1,3],[5,3],[6.6+s*.2,9],[6+s*.4,14.6,1],[3+s*.4,11],[1+s*.2,7]]),body,wave(7,0,.42,.24));c.line([6.4+s*.25,8.6],[5.8+s*.4,13.8],gold,2,.7);
    c.shape(round([[-5,2.6],[2.4,2.6],[1.4+s*.2,8],[-1+s*.6,14.6,1],[-3+s*.8,12.6],[-6+s,17.4,1],[-9+s*1.1,14.5],[-7+s*.5,8]]),body,wave(11,2,.44,.28));c.line([1.6+s*.2,7.4],[-.9+s*.6,13.8],gold,2,.7);}
  else if(k==='mail')c.shape([[-5,3],[5,3],[6+s*.1,9],[4,8.2],[2,9.6],[0,8.4],[-2,9.8],[-4,8.4],[-6.4+s*.3,9.6]],body,(u,v)=>.3+.35*u+.2*Math.sin(u*40)*Math.cos(v*22));
  else for(let r=1;r>=0;r--)c.shape([[-5.4+r*.3,2.6+r*2.6],[5.2,2.6+r*2.6],[6.4,6.6+r*2.8],[-6.2+r*.3+s*.1,6.6+r*2.8]],(c.line([-6+s*.1,9.6],[6.2,9.4],gold,3,.9),plain(ch.pauldron)),(u,v)=>.28+.5*u-.25*v+(Math.abs(u-.5)<.03?-.25:0));
  const pts=F?[[-4.6,-13.6],[-1,-14.8],[3,-14.2],[4.8+b,-11],[6.4+b,-8],[4.4,-4.4],[3,-.6],[4.8,3],[5,4.6],[-5,4.6],[-4.6,2.6],[-3.2,-1],[-4.8,-7]]
    :[[-5.2,-13.6],[-1,-15],[3.4,-14.6],[5.6+b,-11.4],[5.5+b,-8],[4.2,-3.6],[3.4,.4],[4.2,4.6],[-4.2,4.6],[-3.6,.4],[-5.4,-6]];
  c.shape(round(pts),body,k==='mail'?(u,v)=>.24+.5*u-.12*v+.2*Math.sin(u*34)*Math.cos(v*50):k==='plate'?(u,v)=>.18+.75*Math.sin(Math.min(1,u*1.12)*2.2)*(1-v*.35):(u,v)=>.2+.62*u-.16*v+.07*Math.sin(u*7+v*11));
  if(k==='tunic'){c.shape(round(F?[[1.4,-14],[3.4,-13.8],[5.6+b,-8.4],[3.8,-4],[2.6,1.8,1],[.8,1.8,1],[1.6,-6]]:[[1.2,-14.6],[3.4,-14.2],[4.8+b,-9],[3.5,-3],[3,1.8,1],[.8,1.8,1],[1.6,-6]]),cloth(fit.lining),(u)=>.4+.42*u,true);
    c.line([1.4,-14],[1.6,-6],gold,3,.8);c.line([1.6,-6],[.9,1.6],gold,2,.8);for(let i=0;i<4;i++)c.dot(3-(i===3?.7:0)+(i===1?.5:0),-11.2+i*3.4,gold,4,1.1);
    c.shape(round([[1.6,-15],[4.2,-14.8],[4.6,-12.4],[3.6,-9.6,1],[2.4,-12]]),plain('#e6dccb'),(u,v)=>.75-.4*v+.2*Math.sin(u*14));}         // cravat
  else if(k==='plate'){c.line([-4.6,-1.4],[4.4,-2],gold,3);c.line([2.4,-13.6],[4.6,-7],gold,3);c.line([4.6,-7],[3.6,-2],gold,2);c.shape([[-4.4,-15.4],[3.8,-15.6],[4.2,-13.2],[-4.6,-13.2]],plain(ch.light),(u)=>.35+.5*u);}
  else if(k==='mail'){c.shape([[-5,-15],[4,-15],[4.6,-12.4],[-5.4,-12.4]],plain(ch.trim),(u)=>.3+.45*u);c.line([-5,-7],[5,-3],plain(LEATHER),3,2);}
  else{c.shape([[1,-14.6],[3.6,-14.4],[5,-7],[2.4,2],[.6,2],[2.6,-7]],plain(ch.trim),(u)=>.4+.4*u,true);c.line([-2.4,-11],[-2,1],body,1);}
  c.line([-4.2,2.2],[3.8,2.2],plain(k==='robe'?ch.trim:LEATHER),2,2);c.dot(2,2.2,plain(GOLD),4,2,2);
  if(k==='robe')c.shape([[-3.4,4],[-1.6,4],[-2.4+s*.5,12],[-4.6+s*.5,11]],plain(ch.trim),.5);
  shoulder(c,ch,F?-2.8:-3.4,-12.4,.8);}

// ---- head: smooth shapes around the centre of the skull; the face looks along +x
const at=(x,y,pts)=>round(pts.map(p=>[x+p[0],y+p[1],p[2]]));
function strands(c,x,y,rows,ramp,s){for(const r of rows)for(let i=1;i<r.length;i++)c.line([x+r[i-1][0],y+r[i-1][1]],[x+r[i][0],y+r[i][1]],ramp,s,.62);}
const lock=(f,p)=>(u,v)=>.5+.34*Math.sin(u*f+p+v*1.7)+.12*u-.2*v;
function face(c,x,y,look,female,shut,shaded){const skin=rampOf(look.skin,false,'skin'),ink=rampOf(INK,false,true),d=shaded?-.16:0;
  c.shape(at(x,y,female?[[-3.4,-4.4],[.6,-5.8],[3.6,-4.2],[4.2,-1.8],[4,-.6],[5,1.2,1],[4.1,1.8],[4.6,2.7],[4,3.3],[3.9,4.4],[2.8,5.2],[.6,4],[-1.2,1.4],[-3.2,0]]
    :[[-3.4,-4.4],[.6,-5.8],[3.7,-4.4],[4.4,-2],[4.1,-.8],[5.7,1.4,1],[4.4,1.9],[4.9,2.8],[4.5,3.4],[4.7,4.8],[3.4,5.8],[.6,4.5],[-1.1,1.6],[-3.2,0]]),skin,(u,v)=>.34+.52*u-.26*v+d);
  c.shape(at(x,y,[[-.6,.8],[1,1.6],[2.6,2.4],[2.4,3.8],[2.2,5],[.4,4.3],[-1,1.8]]),skin,(u,v)=>.2+.2*u+d*.6,true);           // hollow under the cheekbone
  c.shape(at(x,y,[[1,-1.7],[4,-1.8],[4,-.5],[2.8,.3],[1.2,0]]),skin,.26+d*.5,true);                                      // eye socket
  if(shut)c.line([x+1.6,y-.2],[x+3.7,y-.3],ink,0,.8);
  else{c.dot(x+2.7,y-.5,rampOf('#f4eee6',false,true),2,1.5,1);c.dot(x+3.1,y-.5,rampOf(look.eyes,false,true),2,1.15);c.line([x+1.4,y-1],[x+4,y-1.2],ink,0,female?1:.8);if(female)c.line([x+1.5,y-1],[x+.7,y-1.7],ink,0,.6);}
  c.line([x+1.2,y-2.4],[x+4.2,y-2],hairRamp(look.hairColor),look.hairStyle==='none'?0:1,female?.6:.95);                  // brow
  c.line([x+4.1,y-.4],[x+4.9,y+1],skin,4,.6);c.line([x+4,y+1.9],[x+5,y+1.6],skin,0,.6);
  c.line([x+3,y+3.1],[x+4.6,y+2.9],female?rampOf('#b04a58'):skin,female?2:0,female?1.1:.7);}
const BACK={
  none:[[-3.9,-3.6],[-1,-6.1],[2.4,-5.6],[3.8,-3.6],[1.4,-4],[-.8,-2.4],[-1.4,1],[-2.8,1.8],[-4.4,-.4]],
  short:[[4.6,-3.4,1],[4.2,-5.6],[2.2,-7.4],[-.6,-7.6],[-3.6,-6.6],[-5.4,-3.8],[-5.4,0],[-4.6,3.6,1],[-3.6,2],[-2.6,4.4,1],[-1.6,1.4],[-1,-.6],[0,-2.6],[1,-1.8,1],[1.8,-4.2],[2.8,-2.6,1],[3.4,-4.4]],
  swept:[[4.2,-4],[4.8,-6.6],[2.4,-8.6],[-1.6,-8],[-5,-6.4],[-8.2,-5.8,1],[-6.2,-4],[-8.2,-1.8,1],[-5.6,-.8],[-6.6,2.4,1],[-3.8,1.6],[-1.8,2.2],[-1,-1],[.8,-3.4]],
  long:[[4,-4],[3.4,-6.3],[.8,-7.5],[-2.8,-7],[-5.4,-4.4],[-6,0],[-6,5],[-4.4,8.4],[-2.2,7],[-1.4,3.4],[-1.4,.4],[0,-2.4],[2,-4.2]],
  braid:[[4,-4],[3.2,-6.4],[.6,-7.4],[-2.8,-6.8],[-5.2,-4],[-5.4,.4],[-4,3.4],[-2.2,2.4],[-1.4,0],[0,-2.6],[2,-4.2]]};
const STRANDS={none:[],short:[[[3,-6],[.4,-6],[-2.4,-4],[-4,0]],[[1.6,-4.4],[-.8,-4],[-2.8,0],[-3.2,2.6]]],swept:[[[3.6,-6.6],[0,-6.8],[-4,-5],[-7,-5.4]],[[2.4,-5.2],[-1.4,-5],[-4.8,-2.6],[-7,-2.2]],[[0,-3.4],[-3,-1],[-5,1.4]]],
  long:[[[3,-5.6],[-.6,-6],[-3.8,-3.4],[-4.6,2],[-4.6,6]],[[1.8,-4.6],[-1.4,-4],[-3,0],[-3.4,6]]],braid:[[[3,-5.6],[-.6,-5.8],[-3.6,-3],[-4.2,1.6]],[[1.6,-4.6],[-1.4,-3.4],[-2.8,1]]]};
function hairTop(c,x,y,look){const st=BACK[look.hairStyle]?look.hairStyle:'short',hair=hairRamp(look.hairColor);
  c.shape(at(x,y,BACK[st]),hair,st==='none'?.2:(u,v)=>.34+.5*u-.34*v+.2*Math.sin(u*9+v*6));
  strands(c,x,y,STRANDS[st],hair,1);if(st!=='none'){c.line([x-2.6,y-5.8],[x+1.4,y-6.5],hair,4,.8);c.line([x-4.4,y-2.8],[x-3,y-5.2],hair,4,.7);}
  if(st==='long'){c.shape(at(x,y,[[2.2,-4.8],[.8,-2.6],[-.2,1],[-.4,5],[.4,8.6,1],[1.1,5],[.9,1],[2,-2.6]]),hair,lock(5,.4));}       // a lock beside the cheek
  if(st==='short')c.shape(at(x,y,[[2,-6.6],[4.8,-5.4],[5,-3,1],[3.8,-4],[3,-2.4,1],[1.8,-4.6]]),hair,(u,v)=>.7-.5*v);}

// Every helm, crown and hood has its own outline, so what is equipped can be told apart in play.
function hood(c,x,y,g,look){const h=cloth(g.color),t=plain(g.trim||g.color),lit=g.trim?4:3;
  if(look.hairStyle!=='none'){const hair=hairRamp(look.hairColor);c.shape(at(x,y,[[-1.4,-5],[2,-6],[4.3,-4.4],[3.8,-2.8,1],[2.4,-4],[1,-2.4,1],[.4,-.2],[-1.2,1.8],[-2.4,-1]]),hair,lock(8,.5));}
  c.shape(at(x,y,[[5.6,-3.2,1],[5,-6.6],[1.8,-9.2],[-2.8,-9.8],[-7.2,-8.8,1],[-7.4,-4],[-7,1],[-8.4,5.4],[-9.4,8.6],[-4,10.6],[2,10.4],[5,8.4],[3.2,6.8],[.4,5.8],[-1.6,3],[-2.2,-.6],[-.8,-3.8],[2.2,-5.2]]),h,(u,v)=>.3+.5*u-.24*v+.17*Math.sin(u*8+v*5));
  c.shape(at(x,y,[[-1.8,-1],[-.6,-3.8],[2.2,-5.2],[4.6,-4],[1.8,-4.2],[.2,-2.8],[-.7,0],[-.4,3],[1,5.4],[-1.2,3.6]]),h,.06,true);         // dark inside of the cowl
  strands(c,x,y,[[[-1,-8.6],[-4.4,-5],[-4.8,1],[-5.4,7]],[[-3.2,-3],[-3.2,2],[-2.4,7.6]]],h,1);
  strands(c,x,y,[[[-1.7,3],[-2.3,-.6],[-.9,-3.9],[2.2,-5.4],[5.6,-3.5]]],t,lit);strands(c,x,y,[[[-9,8.4],[-4,10.2],[2,10],[4.6,8.4]]],t,g.trim?3:4);
  c.dot(x+.6,y+6.8,plain(g.trim||GOLD),4,1.9);}                                                                            // clasp
function helm(c,x,y,g,look,shut){const m=plain(g.color),t=plain(g.trim),ink=rampOf(INK,false,true),eye=rampOf(look.eyes,false,true),id=g.id||'';
  if(id==='ober_helm'){const r=cloth(CRIMSON);c.shape(at(x,y,[[1.6,-8],[-.6,-11.6],[-5,-12],[-9,-8.6],[-11.4,-2.4,1],[-8.6,-4.4],[-9.4,1.6,1],[-6.4,-3],[-4.6,-7]]),r,lock(9,0));}
  c.shape(at(x,y,[[-6.4,3],[-7.4,8],[-3,9.4],[2.4,9],[3.6,6.4],[0,4.6]]),plain('#4a4e56'),(u,v)=>.3+.3*u+.16*Math.sin(u*26)*Math.cos(v*16));             // mail at the neck
  c.shape(at(x,y,[[5.2,-2],[4.4,-6],[1,-8.4],[-3,-8],[-6,-5],[-6.6,0],[-6,4.6],[-3,6.2],[.6,6.2],[3.6,5.6]]),m,(u,v)=>.22+.7*Math.sin(Math.min(1,u*1.05+.05)*2.5)-.3*v);
  c.shape(at(x,y,[[-.4,-2.6],[3,-3.4],[5.6,-2.6],[7.6,1.6,1],[5.6,4.6],[3.2,6.6],[.2,5.4],[-1,1.4]]),m,(u,v)=>.42+.5*u-.4*v);                          // pointed visor
  c.shape(at(x,y,[[.4,-1.8],[5.8,-2,1],[6.4,-.5,1],[.6,-.2]]),ink,0,true);
  if(!shut){c.line([x+2.2,y-1],[x+3.2,y-1],eye,2,.95);c.line([x+4.7,y-1],[x+5.6,y-1],eye,2,.95);}
  for(const [a,b] of [[2.4,1.6],[4,1.8],[2.8,3.2],[4.4,3.3]])c.line([x+a,y+b],[x+a+.8,y+b],ink,0,.65);
  strands(c,x,y,[[[-5.6,-5],[-2.6,-8],[1,-8.3],[4.4,-6],[5.4,-2.7]]],m,4);strands(c,x,y,[[[-.6,-2.7],[3,-3.4],[5.8,-2.6]],[[-6,4.2],[-3,5.8],[.4,5.8]]],t,3);
  c.dot(x-1.2,y+.2,t,4,2);
  if(id==='brass_helm'){c.shape(at(x,y,[[4.4,-6.2],[2,-10.4],[-3,-11.2],[-7.4,-7.6],[-7.6,-2.6,1],[-5.4,-5.6],[-1.6,-8.2],[1.4,-8.2]]),t,(u,v)=>.6-.4*v+.25*Math.sin(u*30));}
  if(id==='ober_helm')strands(c,x,y,[[[-3,-8],[-1,-4.4],[-.6,-2.6]]],t,4);}
function crown(c,x,y,g){const m=plain(g.color),t=rampOf(g.trim,false,true),tl=plain(g.trim),id=g.id||'',spike=(a,b,h,l,w=1.1)=>c.shape([[x+a-w,y+b],[x+a+l,y+b-h],[x+a+w,y+b]],m,(u,v)=>.55+.5*u-.3*v);
  if(id==='tinker_goggles'){strands(c,x,y,[[[-5.6,-2.6],[-1,-3.8],[4,-4.6]]],cloth(LEATHER),2);for(const a of [1.2,4.2]){c.limb([x+a,y-4.6],2.1,[x+a,y-4.6],2.1,m,.1);c.dot(x+a,y-4.6,t,2,2.5);c.dot(x+a+.4,y-5.1,rampOf('#ffffff',false,true),2,.8);}return;}
  const band=(ramp=m)=>c.shape(at(x,y,[[-5.8,-3.6],[-1,-4.4],[4.3,-5.4],[4.4,-3.7],[-1,-2.6],[-5.7,-1.8]]),ramp,(u,v)=>.4+.5*u-.2*v);
  if(id==='halo_circlet'||id==='crown_eternity'){c.shape(at(x,y,[[-6.4,-10.4],[0,-12.4],[6.2,-11],[5.6,-9.6],[0,-8.6],[-6,-9]]),m,.85);c.shape(at(x,y,[[-4.4,-10.2],[0,-11.2],[4.4,-10.5],[0,-9.6]]),cloth('#2a1c34'),.2,true);band();c.dot(x+2.4,y-4,t,2,1.8);return;}
  if(id==='stag_crown'){for(const [r,k] of [[[[-3.6,-4],[-6,-9],[-5,-14]],-1],[[[2,-5],[4,-10],[2.6,-15]],1]]){for(let i=1;i<3;i++)c.limb([x+r[i-1][0],y+r[i-1][1]],1.1-i*.2,[x+r[i][0],y+r[i][1]],.8-i*.2,m,.1,i>1);c.limb([x+r[1][0],y+r[1][1]],.7,[x+r[1][0]+k*3.4,y+r[1][1]-3],.35,m,.1,true);}band();c.dot(x+2.4,y-4,t,2,1.8);return;}
  if(id==='frost_crown'){for(const [a,h,l] of [[-4.6,5,-1.6],[-2,8,-1],[1,10,.2],[3.6,6.4,1.4]])spike(a,-4,h,l,1.3);band();c.dot(x+2.4,y-4,t,2,1.8);return;}
  if(id==='thorn_circlet'){band();for(const [a,h,l] of [[-4.6,2.6,-1.6],[-2.4,3,1],[0,2.8,-1],[2.2,3,1.2],[4,2.2,1.4]])spike(a,-3.8,h,l,.7);c.dot(x+1.4,y-3.8,tl,4,1.5);return;}
  if(id==='bone_crown'){for(const [a,h,l] of [[-4.8,5.4,-1.2],[-2.4,4.2,-.4],[0,6.6,0],[2.2,4.6,.4],[3.9,6,1]])spike(a,-3.8,h,l,1);band();c.dot(x+2.4,y-4,t,2,2);return;}
  for(const [a,h] of [[-4.4,2.4],[-1.8,3],[1,4],[3.6,3]])spike(a,-4,h,0,1.2);band();strands(c,x,y,[[[-5.6,-2],[-1,-2.8],[4.3,-3.9]]],tl,4);c.dot(x+2.4,y-4,t,2,2);}

export function head(c,headY,tilt,time,sway){const {look,head:gear,female,cloak,lining}=fit,x=.9,y=-20.9+headY*.66,hair=hairRamp(look.hairColor),skin=rampOf(look.skin,false,'skin');
  const up=gear.kind==='hood',closed=gear.kind==='helm',st=up||closed?null:look.hairStyle,shut=time%230<7;
  c.save();c.translate(.6,-14);if(tilt)c.rotate(-tilt*.65);c.translate(-.6,14);
  if(st==='long'){c.shape(at(x,y,[[-1,-4.6],[-4.8,-4],[-6.8+sway*.2,1],[-7.6+sway*.5,7],[-9.4+sway,13.6],[-10+sway*1.2,18,1],[-7+sway*1.05,16.4],[-6.4+sway*1.1,20,1],[-4+sway*.9,15],[-3+sway*.8,16.8,1],[-1.8+sway*.4,9],[-.6,3]]),hair,(u,v)=>.48+.36*Math.sin(u*10+v*3+.6)-.12*v);
    strands(c,x,y,[[[-4.6,-1],[-5.4+sway*.4,6],[-7+sway*.9,14]],[[-2.8,1],[-3.6+sway*.4,8],[-4.8+sway*.9,14.6]]],hair,1);}
  else if(st==='braid'){let a=[x-4.4,y+2.6];for(let i=0;i<6;i++){const n=[a[0]-.6+sway*.17,a[1]+2.5];c.limb([a[0]-.7,a[1]],1.7-i*.12,[a[0]+.7,a[1]+.8],1.6-i*.12,hair,i%2?-.06:.1);a=n;}c.limb([a[0]-1,a[1]-.6],.8,[a[0]+1,a[1]-.6],.8,plain(GOLD));c.limb(a,1.1,[a[0]+sway*.2,a[1]+2.6],.4,hair);}
  c.limb([.1,-13],2.1,[x-.4,y+4],1.9,skin,-.26);
  if(cloak.color&&!up){const r=cloth(cloak.color);c.shape(round([[-6,-11.4],[-7.8,-18.6,1],[-4.2,-17.2],[-1.8,-14.8],[2.4,-13.7],[4.8,-16,1],[4.4,-11.2]]),cloth(lining),(u,v)=>.3+.5*u-.2*v);c.line([-6.4,-11.8],[-7.7,-18.4],r,3,1.5);c.line([4.5,-11.6],[4.8,-15.8],r,3,1);}                 // high collar
  if(closed){helm(c,x,y,gear,look,shut);c.restore();return;}
  face(c,x,y,look,female,shut,up);
  if(up)hood(c,x,y,gear,look);
  else{hairTop(c,x,y,look);if(gear.kind==='crown')crown(c,x,y,gear);}
  c.restore();}
// long hair or a braid falling out of a raised hood, over the near shoulder
export function locks(c,headY,sway){const {look,head:gear}=fit;if(gear.kind!=='hood')return;const hair=hairRamp(look.hairColor),y=headY*.66;
  if(look.hairStyle==='long'){c.shape(round([[-1.4,-15+y],[.8,-14.6+y],[.9+sway*.3,-10.6],[.4+sway*.8,-6.4],[-.8+sway,-1.8,1],[-1.4+sway*.8,-4.6],[-2.8+sway,-3.4,1],[-2.4+sway*.4,-8],[-2,-12]]),hair,lock(7,.2));c.line([-.5,-13.6+y],[-.9+sway*.6,-5.4],hair,1,.6);}
  else if(look.hairStyle==='braid')for(let i=0;i<6;i++)c.limb([-1.6+sway*.17*i,-14.4+i*2.4+y*.5],1.7-i*.13,[-.4+sway*.17*i,-13.8+i*2.4+y*.5],1.6-i*.13,hair,i%2?-.06:.1);}

// sword, greatsword or dagger along +x from the grip; the reach is exactly the game's own blade length
export function blade(c,w,len,live){const big=w.type==='greatsword',dag=w.type==='daggers',a=big?5:3,W=big?3.9:dag?1.9:2.5,tip=big?9:dag?5:7,L=Math.max(a+tip+1,len),steel=plain(live?'#f4ead2':w.blade),gold=plain(w.guard),wrap=plain(LEATHER);
  const grip=big?8:dag?4.8:5.8,guard=big?7.5:dag?3.6:5.4;
  c.limb([-grip+1,0],1.1,[a,0],1.1,wrap);for(let i=-grip+2;i<a-1;i+=1.5)c.line([i,-.9],[i+.6,.9],wrap,1,.5);c.limb([-grip,0],1.45,[-grip,0],1.45,gold);
  c.shape([[a,-W],[L-tip,-W*.86],[L,0],[L-tip,W*.86],[a,W]],steel,.44);
  c.shape([[a,-W],[L-tip,-W*.86],[L,0],[a,0]],steel,.88,true);
  if(!dag)c.line([a+2,.2],[L-tip-3,.2],steel,1);
  c.limb([a-.4,0],1.1,[a+.5,-guard],.7,gold);c.limb([a-.4,0],1.1,[a+.5,guard],.7,gold,0,true);for(const e of [-guard,guard])c.limb([a+.5,e],1,[a+.5,e],1,gold,.08,true);c.limb([a-.4,0],1.5,[a-.4,0],1.5,gold,.1);c.dot(a-.4,0,cloth(CRIMSON),3,1.3);}
