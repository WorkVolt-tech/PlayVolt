// The hero as a platform-game sprite: sturdy build about 4.5 heads tall, chest and face turned
// three-quarters to the viewer, feet planted wide. Gothic coat, cape and every equipped piece.
// hero.js still owns every pose, hand and weapon position; these functions only paint them.
import {rampOf} from '../core/clay.js';
const CRIMSON='#8a1730',GOLD='#c08a34',LEATHER='#5a3220',STEEL='#707e9c',INK='#0b0712';
const cloth=c=>rampOf(c,true),plain=c=>rampOf(c),flat=c=>rampOf(c,false,true);
const wave=(f,p,b,a)=>(u,v)=>b+a*Math.sin(u*f+p+v*2.4)+.16*u;
const mix=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];
// Closed smooth outline through the points; a third value of 1 keeps that corner sharp.
function round(pts,steps=5){const out=[],n=pts.length;for(let i=0;i<n;i++){const a=pts[(i+n-1)%n],b=pts[i],c=pts[(i+1)%n],d=pts[(i+2)%n];
  const p=b[2]?0:(c[0]-a[0])/2,q=b[2]?0:(c[1]-a[1])/2,r=c[2]?0:(d[0]-b[0])/2,s=c[2]?0:(d[1]-b[1])/2;
  for(let k=0;k<steps;k++){const t=k/steps,t2=t*t,t3=t2*t,A=2*t3-3*t2+1,B=t3-2*t2+t,C=3*t2-2*t3,E=t3-t2;out.push([A*b[0]+B*p+C*c[0]+E*r,A*b[1]+B*q+C*c[1]+E*s]);}}
  return out;}
// Silver hair gets cool shadows; every other colour keeps its own.
const hairRamp=c=>c.toLowerCase()==='#e8e4dc'?rampOf('#dcdee4'):cloth(c);
// Where the arms join the turned chest: weapon arm towards the viewer, free arm on the far side.
export const NEAR_ROOT=[-6.4,-11.6],FAR_ROOT=[6,-11.8];
let fit=null;
// drag/flow describe this pose's cloth; both come from the pose itself, never from a clock.
export function dress(kit,female,drag,flow){const g=kit.gear;fit={chest:g.chest,look:kit.look,cloak:g.cloak,head:g.head,female,drag,flow,
  lining:g.cloak.lining||(g.cloak.color&&g.cloak.color.toLowerCase()==='#5a0a14'?GOLD:CRIMSON)};}

export function cape(c,hemX,hemY,LIFT){const {cloak,drag,lining}=fit,torn=cloak.lining?.4:1,low=Math.min(6+LIFT-Math.min(8,drag*.45),hemY-4),x=hemX-1;
  c.shape(round([[-6,-13],[6,-13],[6.5-drag*.3,0],[5-drag*.48,low,1],[1-drag*.6,low+2.4],[-3-drag*.5,low+.6-torn*2],[-6-drag*.6,hemY-1,1],[x+4,hemY-3*torn],[x+1,hemY-1,1],[-9,0]]),cloth(lining),(u,v)=>.2+.2*Math.sin(u*11+1+v*2)+.14*u-.08*v);
  c.shape(round([[-1,-15],[-8,-14.4],[-11-drag*.3,-6],[-13.4-drag*.6,hemY-10],[x-3,hemY-3*torn,1],[x-1,hemY-2*torn],[x,hemY,1],[x+3,hemY-4*torn],[x+6,hemY-1,1],[-6-drag*.55,hemY-5*torn],[-4.4-drag*.5,low+1,1],[-3-drag*.3,2]]),cloth(cloak.color),(u,v)=>.4+.3*Math.sin(u*12+.2+v*2.6)*(.35+.65*v)+.14*u-.06*v);
  if(cloak.lining){const e=plain(lining),p=[[x-2.6,hemY-1.8],[x,hemY-.6],[x+3,hemY-2.2],[x+6,hemY-1.4],[-6-drag*.55,hemY-2.6]];for(let i=1;i<p.length;i++)c.line(p[i-1],p[i],e,3,.9);}}

// Thick thigh, knee guard, tall boot with a cuff, strap and a real sole.
export function leg(c,hip,knee,foot,pants,feet,f,pitch){const far=f<.8,k=far?-.24:0,w=fit.female?.9:1,cl=cloth(pants),iron=feet.kind==='greaves',boot=iron?plain(feet.color):cloth(feet.color),trim=plain(iron?feet.color:feet.kind==='leather'?GOLD:feet.trim||feet.color),dim=s=>far?Math.max(0,s-2):s;
  const ankle=[foot[0]-.4,foot[1]-3.4],top=mix(knee,ankle,.26);
  c.limb(hip,4.3*w,knee,3.1*w,cl,k);c.limb(knee,3.1*w,top,2.9*w,cl,k,true);
  const fold=mix(hip,knee,.6);c.line([fold[0]-2.6*w,fold[1]+.6],[fold[0]+1.4*w,fold[1]-.6],cl,dim(1),.7);
  c.save();if(pitch){c.translate(foot[0],foot[1]-1.4);c.rotate(pitch);c.translate(-foot[0],-foot[1]+1.4);}
  const x=foot[0],y=foot[1];c.shape(round([[x-3.3,y-4.4],[x+2.4,y-4.6],[x+4.2,y-2.8],[x+6.2,y-1.7],[x+6.5,y+.3,1],[x-3.5,y+.3,1]]),boot,(u,v)=>.34+.42*u-.3*v+k);
  c.line([x-3.2,y+.1],[x+6.2,y+.1],flat(INK),1,1.1);c.line([x+3.6,y-2.6],[x+4.2,y-.5],boot,dim(1),.6);c.restore();
  c.limb(top,3.3*w,ankle,2.7*w,boot,k);
  const a=Math.atan2(ankle[1]-top[1],ankle[0]-top[0]),nx=-Math.sin(a),ny=Math.cos(a),band=(t,r,ramp,s,n)=>{const q=mix(top,ankle,t);c.line([q[0]-nx*r,q[1]-ny*r],[q[0]+nx*r,q[1]+ny*r],ramp,s,n);};
  band(0,3.1*w,trim,dim(3),1.7);band(.62,2.7*w,boot,dim(1),.8);if(!iron)band(.72,2.6*w,plain(LEATHER),dim(3),.9);
  const kx=knee[0]+.9,ky=knee[1]+.2,guard=iron?boot:plain(feet.kind==='leather'?STEEL:feet.trim||feet.color);                                // knee guard
  c.shape(round([[kx-2.2,ky-1.8],[kx+.2,ky-2.7],[kx+2.4,ky-1.6],[kx+2.3,ky+1.4],[kx+.2,ky+2.9],[kx-2,ky+1.5]]),guard,(u,v)=>.4+.45*u-.35*v+k);
  if(iron){const q=mix(top,ankle,.16),e=mix(top,ankle,.94);c.line([q[0]+1,q[1]],[e[0]+1,e[1]],boot,dim(4),.8);}}

// Two joints from the painted shoulder to the hand the pose asks for; the elbow stays low and close.
// If the hand is far out the shoulder turns with it, as a swinging body does.
// Everything here moves continuously with the hand: a stepped shoulder or a sudden change of
// elbow side shows up as one odd armor frame while breathing or running.
export function joints(near,hand){const from=near?NEAR_ROOT:FAR_ROOT,to=near?[1.6,-11.2]:[-3.4,-11.8],SEG=10.4,room=22.6;
  const wx=to[0]-from[0],wy=to[1]-from[1],hx=hand[0]-from[0],hy=hand[1]-from[1],w2=wx*wx+wy*wy,near2=(hx*wx+hy*wy)/w2,gap=Math.max(0,hx*hx+hy*hy-near2*near2*w2);
  const turn=hx*hx+hy*hy<=room*room?0:Math.max(0,Math.min(1,near2-Math.sqrt(Math.max(0,room*room-gap)/w2))),r=mix(from,to,turn);
  const dx=hand[0]-r[0],dy=hand[1]-r[1],d=Math.hypot(dx,dy)||.01,seg=Math.max(SEG,d/2+.05),h=Math.sqrt(Math.max(0,seg*seg-d*d/4)),mx=r[0]+dx/2,my=r[1]+dy/2;
  const side=k=>[mx-dy/d*h*k,my+dx/d*h*k],cost=e=>-e[1]+(near?.7:-.45)*e[0]+Math.max(0,6-Math.hypot(e[0]-1,e[1]+20))*4;
  // between the two possible bends the elbow swings past the viewer, so the arm straightens for a moment
  const q=Math.max(-1,Math.min(1,(cost(side(-1))-cost(side(1)))/(h*2+.01)/.45));
  return [r,side(q*(1.5-.5*q*q))];}
export function arm(c,near,hand,glove,behind,big){const ch=fit.chest,[sh,elbow]=joints(near,hand),k=behind?-.22:-.02,plate=ch.kind==='plate',w=fit.female?.84:1,sleeve=plate?plain(ch.pauldron):ch.kind==='mail'?plain(ch.body):cloth(ch.body),dim=s=>behind?Math.max(0,s-2):s;
  c.limb(sh,3.5*w,mix(sh,elbow,.45),3.4*w,sleeve,k);c.limb(mix(sh,elbow,.45),3.4*w,elbow,2.6*w,sleeve,k,true);c.limb(elbow,2.7*w,hand,2*w,sleeve,k,true);
  const across=(a,b,t,r,ramp,s,n)=>{const p=mix(a,b,t),d=Math.hypot(b[0]-a[0],b[1]-a[1])||1,nx=-(b[1]-a[1])/d,ny=(b[0]-a[0])/d;c.line([p[0]-nx*r,p[1]-ny*r],[p[0]+nx*r,p[1]+ny*r],ramp,s,n);};
  if(plate)across(sh,elbow,.72,2.4*w,plain(ch.trim),behind?2:3,.9);else{across(sh,elbow,.7,2.2*w,sleeve,dim(1),.7);across(sh,elbow,.9,2*w,sleeve,dim(1),.7);}
  const g=cloth(glove),guard=big?plain(glove):ch.kind==='tunic'?plain(STEEL):g,edge=ch.kind==='tunic'?plain(GOLD):g,cuff=mix(elbow,hand,.2),wrist=mix(elbow,hand,.8);
  c.limb(cuff,big?3.8:3*w,wrist,big?3.4:2.2*w,guard,k+.04);
  if(!big){across(cuff,wrist,.04,2.7*w,edge,dim(3),1);across(cuff,wrist,.98,2*w,edge,dim(3),.9);}
  c.limb(hand,big?3.5:2.4*w,[hand[0]+.3,hand[1]+.2],big?3.5:2.3*w,g,k+.1);if(!big)for(const o of [-.9,.2,1.2])c.line([hand[0]+.5,hand[1]+o],[hand[0]+2,hand[1]+o+.1],g,dim(1),.5);
  shoulder(c,ch,sh[0]+(near?-.3:.3),sh[1]-.6,behind);}
// Fingers of the supporting hand, closed over the weapon it holds.
export function fingers(c,hand,glove,ang){const g=cloth(glove),w=fit.female?.84:1,x=Math.cos(ang),y=Math.sin(ang);
  c.limb([hand[0]-x*.9,hand[1]-y*.9],1.75*w,[hand[0]+x*.9,hand[1]+y*.9],1.75*w,g,.02);for(const o of [-1,.2,1.3])c.line([hand[0]+x*o-y*1.3,hand[1]+y*o+x*1.3],[hand[0]+x*o+y*1.2,hand[1]+y*o-x*1.2],g,1,.45);}
// Index finger laid on a pistol's trigger.
export function finger(c,from,to,glove){const g=cloth(glove);c.limb(from,1.15,to,.85,g,.12);}
function shoulder(c,chest,x,y,far){const k=far?-.24:.02,s=far?2:3,kind=chest.kind,w=fit.female?.86:1;
  if(kind==='robe'){c.shape(round([[x-3.6*w,y+3.6],[x-3.9*w,y-.4],[x-.8,y-3.2],[x+2.8*w,y-2],[x+3.6*w,y+3.2]]),cloth(chest.body),(u,v)=>.4+.4*u-.24*v+k);return;}
  const r=plain(kind==='tunic'?STEEL:chest.pauldron),gold=plain(kind==='tunic'?GOLD:chest.trim),z=(kind==='plate'?1.36:kind==='tunic'?1.12:1.18)*w,dome=(o,q)=>round([[x-3.3*z*q,y+2.2+o,1],[x-3.2*z*q,y-1+o],[x-.4,y-3.1*z*q+o],[x+2.9*z*q,y-1.4+o],[x+3.2*z*q,y+2.3+o,1],[x,y+3+o]]);
  if(kind==='plate'){c.shape(dome(2.6,.86),r,(u,v)=>.24+.5*u-.2*v+k);c.line([x-3.4*w,y+4.9],[x+3.4*w,y+5],gold,far?1:2,.9);}
  c.shape(dome(0,1),r,(u,v)=>.3+.62*Math.sin(Math.min(1,u+.1)*2.4)-.4*v+k);c.line([x-3.2*z,y+2.1],[x,y+2.8],gold,s,1);c.line([x,y+2.8],[x+3.1*z,y+2.2],gold,s,1);if(kind!=='mail')c.dot(x,y-.3,gold,s,1.5);}

// Chest turned to the viewer: broad shoulders, narrow waist, the closing seam right of centre.
export function torso(c,ch,breath){const F=fit.female,s=-Math.min(9,fit.drag*.62)+fit.flow*.35,k=ch.kind,body=k==='mail'||k==='plate'?plain(ch.body):cloth(ch.body),gold=plain(k==='tunic'?GOLD:ch.trim),b=breath*.35,belt=plain(k==='robe'?ch.trim:LEATHER);
  // chain rings are fixed to the body, so they do not slide when the outline changes
  const [ox,oy]=c.at(0,0),[ex]=c.at(1,0),unit=(ex<ox?-1:1)/c.k,rings=(x,y)=>Math.sin((x-ox)*unit*2.75)*Math.cos((y-oy)/c.k*2.3);
  // hem over the hips; short enough that the stance stays readable
  if(k==='robe'){c.shape(round([[-6,2],[6.4,2],[8.4+s*.2,10],[9+s*.5,17.4,1],[5.4+s*.5,16.4],[3.2+s*.3,8,1],[.6+s*.6,17],[-4+s*.8,18],[-9.6+s,17,1],[-7.8+s*.4,9]]),body,wave(13,1.4,.42,.28));c.line([-9.2+s,16.2],[-4+s*.8,17.2],gold,3,1);c.line([-4+s*.8,17.2],[.5+s*.6,16.2],gold,3,1);c.line([5.4+s*.5,15.6],[8.7+s*.5,16.6],gold,3,1);}
  else if(k==='tunic'){c.shape(round([[2.6,2.4],[6,2.4],[7.8+s*.2,7],[7.6+s*.4,11,1],[5+s*.3,9.6],[3.4+s*.2,6]]),body,wave(7,0,.4,.22));
    c.shape(round([[-6,2.4],[2.8,2.4],[1.6+s*.2,7],[-.6+s*.5,11,1],[-3.6+s*.7,10],[-7.4+s,13,1],[-9+s,10.4],[-7+s*.4,6]]),body,wave(11,2,.42,.26));c.line([2.4+s*.1,4.6],[-.5+s*.5,10.4],gold,3,.9);c.line([3.4+s*.1,5],[7.2+s*.4,10.4],gold,3,.8);}
  else if(k==='mail'){const ring=(u,v,x,y)=>.3+.35*u+.2*rings(x,y);c.shape([[-6,2.4],[6.2,2.4],[7.4+s*.1,8.4],[5,7.6],[2.6,9],[.2,7.8],[-2.4,9.2],[-4.8,7.8],[-7.6+s*.3,9]],body,ring);}
  else for(const [x0,x1,sh] of [[2.8,6.8,.06],[-6.8,-2.4,-.08],[-2.8,3.2,0]]){c.shape(round([[x0,2.4,1],[x1,2.4,1],[x1+.7,7.4],[(x0+x1)/2+.2,9.4,1],[x0-.7+s*.05,7.4]]),plain(ch.pauldron),(u,v)=>.32+.5*u-.25*v+sh);c.line([x0-.5,7.4],[(x0+x1)/2+.2,9.1],gold,3,.8);c.line([(x0+x1)/2+.2,9.1],[x1+.5,7.4],gold,3,.8);}
  const pts=F?[[-5.6,-13.4],[-1,-15],[3.8,-15],[6.4,-13],[6.8+b,-8.6],[5.4,-4],[4.6,-.6],[5.8,3.6],[-5.6,3.6],[-4.4,-.8],[-5.8,-5],[-7-b,-9]]
    :[[-7.4,-13],[-3,-15.2],[4.6,-15.2],[7.4,-13],[8.2+b,-9],[7,-4],[5.8,.4],[6,3.8],[-5.8,3.8],[-5.6,.4],[-7.2,-4],[-8.6-b,-9]];
  const chestLit=(u,v)=>.2+.58*Math.sin(Math.min(1,u*.82+.16)*2.7)-.2*v;
  c.shape(round(pts),body,k==='mail'?(u,v,x,y)=>chestLit(u,v)+.17*rings(x,y):k==='plate'?(u,v)=>chestLit(u,v)*1.12:(u,v)=>chestLit(u,v)+.06*Math.sin(u*7+v*11));
  if(k==='tunic'){c.shape(round([[-.8,-14.8,1],[5.4,-14.8,1],[5.2+b,-9],[4.8,-3],[4.6,2,1],[.4,2,1],[.2,-4],[-.4+b,-9]]),cloth(fit.lining),(u,v)=>.36+.44*u-.12*v,true);
    c.line([-1,-14.4],[-.2,-6],gold,3,1);c.line([-.2,-6],[.3,1.6],gold,2,1);c.line([5.6,-14],[5.4+b,-8],gold,3,1);c.line([5.4+b,-8],[4.8,1.6],gold,2,1);for(let i=0;i<3;i++)c.dot(2.7-(i===2?.2:0),-7.6+i*3.4,gold,4,1.3);
    c.shape(round([[.4,-15.4],[4.4,-15.4],[4.8,-12.6],[3.6,-9.4,1],[2.4,-10.6],[1.4,-9.2,1],[.2,-12.6]]),plain('#e6dccb'),(u,v)=>.8-.42*v+.2*Math.sin(u*14));
    c.line([-7,-10.4],[-.4,1],plain(LEATHER),2,1.5);}
  else if(k==='plate'){c.shape(round([[-7,-13],[2.4,-14.4],[2.6,-5],[-1.6,-3.4],[-7.4,-6]]),body,(u,v)=>.34+.44*u-.3*v,true);c.shape(round([[2.4,-14.4],[6.8,-13],[7.4,-6.4],[5.4,-3.8],[2.6,-5]]),body,(u,v)=>.62+.3*u-.34*v,true);
    c.line([2.4,-14],[2.5,1.6],gold,3,1);c.line([-7,-5.8],[-1.6,-3.2],gold,3,.9);c.line([-1.6,-3.2],[2.6,-4.8],gold,3,.9);c.line([2.6,-4.8],[5.2,-3.6],gold,3,.9);c.line([5.2,-3.6],[7.2,-6],gold,3,.9);c.line([-5.4,-.6],[5.8,-.8],body,1,.8);
    c.shape(round([[-3.4,-16.4],[5.6,-16.4],[6.4,-13.4],[2.4,-12.2,1],[-4,-13.2]]),plain(ch.light),(u,v)=>.4+.45*u-.2*v);}
  else if(k==='mail'){c.shape(round([[-4,-16.2],[5.8,-16.2],[7,-12.6],[1.6,-11.4,1],[-5.4,-12.4]]),plain(ch.trim),(u,v)=>.34+.42*u-.15*v);c.line([-7.2,-10],[5,1],plain(LEATHER),3,2);c.dot(-1,-4.6,plain(GOLD),4,1.8);}
  else{c.shape(round([[-.6,-15,1],[5.6,-15,1],[4,-9],[2.8,2,1],[.4,2,1],[1.6,-8]]),plain(ch.trim),(u,v)=>.4+.4*u-.1*v,true);c.line([-4.4,-10],[-3.6,.6],body,1,.8);c.line([6,-10],[5,.6],body,1,.7);}
  c.line([-5.6,2.4],[6,2.4],belt,2,2.8);c.shape([[1.2,.8],[4.2,.8],[4.2,4],[1.2,4]],plain(GOLD),(u,v)=>.9-.5*v);c.dot(2.2,1.9,flat(INK),1,1.2);if(k==='tunic')c.shape(round([[-5.4,2.2],[-2.6,2.2],[-2.4,5.4],[-5.6,5.4]]),plain(LEATHER),(u,v)=>.6-.3*v);
  if(k==='robe')c.shape(round([[-4.4,3.4],[-2.2,3.4],[-3+s*.5,11.6,1],[-5.4+s*.5,10.6,1]]),plain(ch.trim),(u,v)=>.7-.4*v);}

// ---- head, three-quarters to the viewer: both eyes show, the nose points along +x
const at=(x,y,pts)=>round(pts.map(p=>[x+p[0],y+p[1],p[2]]));
function strands(c,x,y,rows,ramp,s,n=.7){for(const r of rows)for(let i=1;i<r.length;i++)c.line([x+r[i-1][0],y+r[i-1][1]],[x+r[i][0],y+r[i][1]],ramp,s,n);}
const lock=(f,p)=>(u,v)=>.5+.32*Math.sin(u*f+p+v*1.7)+.12*u-.2*v;
function face(c,x,y,look,female,shut,shaded){const skin=rampOf(look.skin,false,'skin'),ink=flat(INK),hair=hairRamp(look.hairColor),d=shaded?-.14:0,jaw=female?.86:1;
  c.shape(at(x,y,[[-4.6,-1.2],[-3.6,-1],[-3.4,1.6],[-4.2,2]]),skin,.4+d);                                                        // ear
  c.shape(at(x,y,[[-3.9,-3.6],[0,-6],[3.8,-4.8],[4.9,-1.6],[4.6,1],[4.7*jaw,3],[3.4*jaw,5.4],[1.6,6.2],[-1.2*jaw,5.4],[-3.3*jaw,3],[-4,0]]),skin,(u,v)=>.42+.42*Math.sin(Math.min(1,u*.9+.12)*2.5)-.22*v+d);
  c.shape(at(x,y,[[-3.8,.8],[-2.2,2.2],[-.6,4],[1.4,6],[-1.4*jaw,5.3],[-3.2*jaw,3]]),skin,.3+d,true);                                    // jaw in shadow
  c.shape(at(x,y,[[-1.8,-1.6],[4.6,-1.7],[4.5,.1],[3,.5],[2.2,-.2],[1.2,.6],[-1.4,.4]]),skin,.34+d,true);                                 // brow shadow
  for(const [e,w] of [[-.4,1.7],[3.4,1.2]]){if(shut){c.line([x+e-w*.55,y-.2],[x+e+w*.55,y-.2],ink,0,.8);continue;}
    c.line([x+e-w*.4,y-.25],[x+e+w*.4,y-.25],flat('#f4eee6'),2,1.5);c.dot(x+e+.3,y-.25,flat(look.eyes),2,1.15);c.line([x+e-w*.65,y-1],[x+e+w*.65,y-1.1],ink,0,female?1:.8);}
  if(female)c.line([x-1.5,y-.9],[x-2.2,y-1.6],ink,0,.7);
  const brow=look.hairStyle==='none'?ink:hair;c.line([x-1.8,y-2.6],[x+1.1,y-1.9],brow,0,female?.8:1.2);c.line([x+2.7,y-1.9],[x+4.5,y-2.5],brow,0,female?.8:1.2);
  c.line([x+2.3,y-.6],[x+2.9,y+1.6],skin,4,.9);c.line([x+1.7,y+2],[x+3,y+2.1],skin,0,.8);
  c.line([x+.9,y+3.9],[x+3.3,y+3.8],female?rampOf('#b04a58'):skin,female?2:0,female?1.3:.9);if(!female)c.line([x+1.4,y+4.8],[x+2.8,y+4.8],skin,1,.6);}
const TOP={
  none:[[-4.3,.2],[-4.4,-3.6],[-1.6,-6.5],[2.6,-6.4],[4.8,-3.8],[3.4,-4.8],[.4,-5],[-2.2,-3.8],[-3.3,-1]],
  short:[[-3.6,2.4,1],[-4.8,1],[-5.6,-2.6],[-4,-6.8],[-.4,-8.4],[3.8,-7.6],[5.8,-4.6],[5,-1.8,1],[4.2,-3.8],[3,-2.6,1],[1.8,-4.2],[.2,-2.7,1],[-1,-4],[-2.4,-2,1],[-3.2,-.6]],
  swept:[[-3.4,2.2,1],[-5,1.4],[-7.6,.6,1],[-6.2,-1.4],[-8.8,-3.4,1],[-6,-4.6],[-7.4,-7.6,1],[-3.4,-7.6],[-1.4,-9.8,1],[1.4,-8.4],[5.6,-8.8,1],[5.8,-5.4],[4.8,-3],[2.6,-4.6],[-.6,-4.4],[-2.6,-2.4],[-3.3,-.2]],
  long:[[-3.6,1.6],[-4.4,5.4],[-6,8.6,1],[-6.6,3],[-6,-2.6],[-4.2,-6.8],[-.2,-8.3],[3.6,-7.6],[5.8,-4.4],[6,.6],[5.4,5.4,1],[4.8,1],[4.6,-2.4],[2.6,-5],[.6,-5.4],[-1.4,-3.8],[-3,-1.2]],
  braid:[[-3.4,2.6],[-5,2],[-5.8,-2.4],[-4,-6.8],[-.2,-8.2],[3.6,-7.5],[5.6,-4.4],[5,-1.4,1],[4.2,-3.6],[2,-5.2],[-.4,-4.4],[-2.6,-2.4],[-3.4,0]]};
const STRANDS={none:[],short:[[[1.6,-7.6],[-1.8,-6.4],[-3.8,-3]],[[3.4,-6.8],[.8,-5.6],[-1.6,-4.6]]],swept:[[[4.6,-7.6],[.4,-7.4],[-3.8,-5.6]],[[3.4,-5.6],[-1,-5.8],[-5.4,-2.8]],[[-2.4,-3.6],[-4.8,-.8]]],
  long:[[[2,-7.2],[-2,-6],[-4.4,-2],[-5,4.6]],[[2,-6.4],[4.4,-4.6],[5.4,.6]],[[1.4,-6],[-1.4,-4.8],[-3.2,-2]]],braid:[[[2,-7.2],[-2,-6],[-4.2,-2.4],[-4.2,1.4]],[[2,-6.4],[-.8,-5.2],[-3,-2]]]};
function hairTop(c,x,y,look){const st=TOP[look.hairStyle]?look.hairStyle:'short',hair=hairRamp(look.hairColor);
  c.shape(at(x,y,TOP[st]),hair,st==='none'?.24:(u,v)=>.32+.44*Math.sin(Math.min(1,u*.85+.16)*2.6)-.3*v+.12*Math.sin(u*13+v*5));
  strands(c,x,y,STRANDS[st],hair,1);if(st!=='none'){c.line([x-1.8,y-6.9],[x+2.2,y-7.1],hair,4,1);c.line([x-4.4,y-3.4],[x-3.2,y-5.6],hair,4,.8);}}

// Every helm, crown and hood has its own outline, so what is equipped can be told apart in play.
function hood(c,x,y,g,look){const h=cloth(g.color),t=plain(g.trim||g.color),lit=g.trim?4:3;
  if(look.hairStyle!=='none'){const hair=hairRamp(look.hairColor);c.shape(at(x,y,[[-3.8,2.8,1],[-4.4,-2],[-1.6,-6],[2.6,-6.2],[5,-3.6],[4.8,-.6,1],[3.8,-3],[2,-4],[.4,-2.2,1],[-1.2,-3.6],[-2.6,-1.4],[-3,.8]]),hair,lock(9,.5));}
  const edge=[[-2.6,6.6],[-4.2,3],[-4.6,-1.4],[-3,-5],[.8,-6.7],[4,-5.6],[5.6,-2.6],[5.3,2],[3.8,6.2]];
  const outer=[[-9.6,9.4],[-7.8,5],[-7.4,-1],[-6.8,-6.4],[-4.6,-10.4,1],[-.4,-10],[4.4,-8.8],[7,-4.4],[7,1.4],[6.8,5.4],[8.6,9]];
  const cloak=(a,b)=>at(x,y,[...a,[3,10.8],[-3.6,11],...b.map(p=>p)]);
  // left and right halves meet over the brow, leaving the face open
  c.shape(cloak([],[...outer.slice(0,7),...edge.slice(1,6).reverse(),[-2.8,6.8],[-.6,8.4]]),h,(u,v)=>.3+.46*u-.2*v+.16*Math.sin(u*9+v*5));
  c.shape(at(x,y,[...outer.slice(5),[3.6,10.6],[-.6,9],[2.4,7.6],...edge.slice(4).reverse()]),h,(u,v)=>.6-.3*u-.22*v+.12*Math.sin(u*8+v*4),true);
  strands(c,x,y,[edge],flat(INK),1,1.3);strands(c,x,y,[edge.map(p=>[p[0]*1.13-.1,p[1]*1.1])],t,lit,.95);
  strands(c,x,y,[[[-3,-9],[-5.8,-4],[-6,2],[-7.6,8]],[[-5,1],[-4.8,5],[-3.6,9.6]]],h,1,.8);strands(c,x,y,[[[-9,9.2],[-3.6,10.6],[3,10.4],[8,8.8]]],t,g.trim?3:4,.9);
  c.dot(x+.8,y+8,plain(g.trim||GOLD),4,2.4);}
function helm(c,x,y,g,look,shut){const m=plain(g.color),t=plain(g.trim),ink=flat(INK),eye=flat(look.eyes),id=g.id||'';
  if(id==='ober_helm')c.shape(at(x,y,[[2.6,-8],[.4,-12.4],[-4.6,-13.2],[-9.2,-10],[-12,-3.4,1],[-9,-5.4],[-10,.6,1],[-6.6,-4],[-4,-7.4]]),cloth(CRIMSON),lock(9,0));
  c.shape(at(x,y,[[-5.4,3],[-7,8.4],[-2,10],[3.6,10],[7,8.2],[5.4,3]]),plain('#4a4e56'),(u,v)=>.32+.24*u+.16*Math.sin(u*30)*Math.cos(v*16));
  c.shape(at(x,y,[[-6,0],[-5.6,-5],[-2.6,-8.4],[1.8,-9],[5.2,-6.4],[6.4,-1.6],[6.2,3.4],[4.4,7],[2,8.2,1],[-2,7.4],[-5.2,4.8]]),m,(u,v)=>.26+.62*Math.sin(Math.min(1,u*.9+.12)*2.5)-.28*v);
  c.shape(at(x,y,[[-3.4,-1.2],[2.4,-2.4],[6.2,-1.4],[6.3,3],[4.4,6.6],[2.2,7.8,1],[-1.6,6.6],[-3.6,3]]),m,(u,v)=>.5+.4*Math.sin(u*2.6)-.42*v);                      // face plate
  c.shape(at(x,y,[[-3.2,-1.2,1],[2.2,-1.5],[6,-1.3,1],[5.9,.7,1],[2.6,.9],[-3,.9,1]]),ink,0,true);
  if(!shut){c.line([x-1.4,y-.2],[x+.1,y-.2],eye,2,1.15);c.line([x+3.8,y-.2],[x+4.8,y-.2],eye,2,1.15);}
  c.line([x+2.5,y-8.6],[x+2.6,y-1.6],t,3,1.1);c.line([x+2.6,y+1.2],[x+2.3,y+7.4],m,4,.9);
  for(const [a,b] of [[-.8,3],[.6,3.2],[4,3.1],[-.4,4.8],[.9,5],[3.9,4.8]])c.dot(x+a,y+b,ink,0,.9);
  strands(c,x,y,[[[-3.4,-1.5],[2.4,-2.6],[6.2,-1.7]]],t,3,1);strands(c,x,y,[[[-4.8,-5],[-2.2,-7.8],[1.4,-8.4]]],m,4,.9);c.dot(x-4.4,y+.2,t,4,2);
  if(id==='brass_helm')c.shape(at(x,y,[[3.4,-7.6],[2.8,-12.2],[-2,-13],[-6.8,-9.6],[-7.4,-4.4,1],[-5,-7],[-1,-8.8]]),t,(u,v)=>.6-.4*v+.25*Math.sin(u*30));
  if(id==='iron_helm')c.limb([x+2.2,y-9.2],1.3,[x+1.9,y-10.6],.6,t);}
function crown(c,x,y,g){const m=plain(g.color),t=flat(g.trim),tl=plain(g.trim),id=g.id||'',spike=(a,b,h,l,w=1.2)=>c.shape([[x+a-w,y+b],[x+a+l,y+b-h],[x+a+w,y+b]],m,(u,v)=>.55+.5*u-.3*v),gem=(s=2.2)=>{c.dot(x+2.2,y-4.4,t,2,s);c.dot(x+2,y-4.8,flat('#ffffff'),2,.7);};
  if(id==='tinker_goggles'){strands(c,x,y,[[[-5.6,-3.4],[-1,-4.6],[5.6,-4.4]]],cloth(LEATHER),2,1.6);for(const a of [-.2,3.8]){c.limb([x+a,y-4.8],2.2,[x+a,y-4.8],2.2,m,.1);c.dot(x+a,y-4.8,t,2,2.7);c.dot(x+a+.4,y-5.4,flat('#ffffff'),2,.9);}return;}
  const band=()=>c.shape(at(x,y,[[-5.7,-4.6],[-2,-5.6],[2.4,-5.7],[5.7,-4.8],[5.6,-2.9],[2.4,-3.5],[-2,-3.4],[-5.6,-2.4]]),m,(u,v)=>.36+.52*Math.sin(Math.min(1,u*.85+.16)*2.6)-.2*v);
  if(id==='halo_circlet'||id==='crown_eternity'){const n=[];for(let i=0;i<20;i++){const a=i/20*6.283;n.push([x+.6+Math.cos(a)*7,y-11.4+Math.sin(a)*1.9]);}for(let i=0;i<20;i++)c.line(n[i],n[(i+1)%20],m,4,1.6);band();gem();return;}
  if(id==='stag_crown'){for(const [r,k] of [[[[-3.6,-5],[-6.4,-10],[-5.4,-15]],-1],[[[3.8,-5.2],[6.2,-10],[5,-15.4]],1]]){for(let i=1;i<3;i++)c.limb([x+r[i-1][0],y+r[i-1][1]],1.2-i*.2,[x+r[i][0],y+r[i][1]],.9-i*.2,m,.1,i>1);c.limb([x+r[1][0],y+r[1][1]],.8,[x+r[1][0]+k*3.4,y+r[1][1]-3],.4,m,.1,true);}band();gem();return;}
  if(id==='frost_crown'){for(const [a,h,l] of [[-4.6,5,-1.8],[-1.8,8,-1],[1.6,10,.2],[4.6,6.4,1.6]])spike(a,-4.6,h,l,1.5);band();gem();return;}
  if(id==='thorn_circlet'){band();for(const [a,h,l] of [[-4.8,2.8,-1.8],[-2.4,3.2,1],[0,3,-1],[2.6,3.2,1.2],[4.8,2.6,1.6]])spike(a,-4.4,h,l,.8);c.dot(x+1.8,y-4.4,tl,4,1.8);return;}
  if(id==='bone_crown'){for(const [a,h,l] of [[-4.8,5.4,-1.4],[-2.2,4.4,-.4],[.6,6.8,0],[3,4.8,.4],[5,5.8,1.2]])spike(a,-4.6,h,l,1.15);band();gem();return;}
  for(const [a,h] of [[-4.4,2.6],[-1.4,3.2],[2.2,4.6],[4.8,3]])spike(a,-4.8,h,0,1.35);band();strands(c,x,y,[[[-5.4,-2.8],[-1.4,-3.7],[5.4,-3.2]]],tl,4,.8);gem();}

export function head(c,headY,tilt,time,sway){const {look,head:gear,female,cloak,lining}=fit,x=1.2,y=-21.2+headY*.66,hair=hairRamp(look.hairColor),skin=rampOf(look.skin,false,'skin');
  const up=gear.kind==='hood',closed=gear.kind==='helm',st=up||closed?null:look.hairStyle,shut=time%230<7;
  c.save();c.translate(.6,-14);if(tilt)c.rotate(-tilt*.65);c.translate(-.6,14);
  if(cloak.color&&!up){const r=cloth(cloak.color),l=cloth(lining);c.shape(round([[-7.4,-12],[-8.2,-19.4,1],[-4.6,-17.6],[-1,-15.4],[-2,-12]]),l,(u,v)=>.3+.4*u-.2*v);c.shape(round([[7,-12.4],[8.4,-18.6,1],[5.4,-17],[3.6,-14.6],[4,-12.4]]),l,.34);c.line([-7.7,-12.4],[-8.1,-19],r,3,1.7);c.line([7.2,-12.8],[8.3,-18.2],r,3,1.4);}      // high collar
  if(st==='long')c.shape(at(x,y,[[-2,-5],[-5.4,-3],[-6.6+sway*.2,3],[-7.6+sway*.6,9],[-8.6+sway,14.6,1],[-6+sway*.9,12.6],[-4.8+sway,16,1],[-3+sway*.7,10],[-1,6],[5,5],[5.6+sway*.3,9.6,1],[6.4,3],[5.6,-2.6],[2,-5]]),hair,(u,v)=>.38+.3*Math.sin(u*12+v*3+.6)-.14*v);
  else if(st==='braid'){let a=[x-4.6,y+3];for(let i=0;i<6;i++){const n=[a[0]-.5+sway*.17,a[1]+2.4];c.limb([a[0]-.8,a[1]],1.8-i*.12,[a[0]+.8,a[1]+.8],1.7-i*.12,hair,i%2?-.06:.1);a=n;}c.limb([a[0]-1,a[1]-.6],.9,[a[0]+1,a[1]-.6],.9,plain(GOLD));c.limb(a,1.2,[a[0]+sway*.2,a[1]+2.6],.5,hair);}
  c.limb([.8,-13.6],3,[x+.2,y+4],2.7,skin,-.26);
  if(closed){helm(c,x,y,gear,look,shut);c.restore();return;}
  face(c,x,y,look,female,shut,up);
  if(up)hood(c,x,y,gear,look);
  else{hairTop(c,x,y,look);if(gear.kind==='crown')crown(c,x,y,gear);}
  c.restore();}
// long hair or a braid falling out of a raised hood, over the near shoulder
export function locks(c,headY,sway){const {look,head:gear}=fit;if(gear.kind!=='hood')return;const hair=hairRamp(look.hairColor),y=headY*.66;
  if(look.hairStyle==='long'){c.shape(round([[-2.6,-14.6+y],[-.6,-13.8+y],[-.8+sway*.3,-10],[-1.6+sway*.8,-6],[-2.6+sway,-2,1],[-3+sway*.8,-5],[-4.4+sway,-3.6,1],[-3.8+sway*.4,-8.4]]),hair,lock(7,.2));c.line([-1.9,-13+y],[-2.6+sway*.6,-5.4],hair,1,.6);}
  else if(look.hairStyle==='braid')for(let i=0;i<5;i++)c.limb([-3+sway*.17*i,-13.6+i*2.4+y*.5],1.7-i*.13,[-1.6+sway*.17*i,-13+i*2.4+y*.5],1.6-i*.13,hair,i%2?-.06:.1);}

// sword, greatsword or dagger along +x from the grip; the reach is exactly the game's own blade length
export function blade(c,w,len,live){const big=w.type==='greatsword',dag=w.type==='daggers',a=big?5:3,W=big?3.9:dag?1.9:2.5,tip=big?9:dag?5:7,L=Math.max(a+tip+1,len),steel=plain(live?'#f4ead2':w.blade),gold=plain(w.guard),wrap=plain(LEATHER);
  const grip=big?8:dag?4.8:5.8,guard=big?7.5:dag?3.6:5.4;
  c.limb([-grip+1,0],1.1,[a,0],1.1,wrap);for(let i=-grip+2;i<a-1;i+=1.5)c.line([i,-.9],[i+.6,.9],wrap,1,.5);c.limb([-grip,0],1.45,[-grip,0],1.45,gold);
  c.shape([[a,-W],[L-tip,-W*.86],[L,0],[L-tip,W*.86],[a,W]],steel,.44);
  c.shape([[a,-W],[L-tip,-W*.86],[L,0],[a,0]],steel,.88,true);
  if(!dag)c.line([a+2,.2],[L-tip-3,.2],steel,1);
  c.limb([a-.4,0],1.1,[a+.5,-guard],.7,gold);c.limb([a-.4,0],1.1,[a+.5,guard],.7,gold,0,true);for(const e of [-guard,guard])c.limb([a+.5,e],1,[a+.5,e],1,gold,.08,true);c.limb([a-.4,0],1.5,[a-.4,0],1.5,gold,.1);c.dot(a-.4,0,cloth(CRIMSON),3,1.3);}
