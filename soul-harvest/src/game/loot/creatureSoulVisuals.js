// Creature soul delivery art: 26 individual identities, on the 17 weapon
// carriers. The attack payload and its timing are still owned by creatureWeapon.js.
// Profiles describe silhouette, motion and palette; all drawing is deterministic.
export const CREATURE_STYLE={
 bramble:{edge:'#82b84d',core:'#d8efad',dark:'#30451a',form:'cage',motion:'weave'},
 wisp:{edge:'#b2f6a0',core:'#efffe0',dark:'#325e37',form:'wisps',motion:'orbit'},
 briar:{edge:'#81bc55',core:'#d7f1ab',dark:'#324929',form:'wings',motion:'flock'},
 ghoul:{edge:'#c5d8a0',core:'#eee9ca',dark:'#484631',form:'rake',motion:'rake'},
 rot:{edge:'#a6bf39',core:'#e7e991',dark:'#4b5922',form:'cloud',motion:'billow'},
 plague:{edge:'#b8dc55',core:'#dfef9a',dark:'#39451a',form:'swarm',motion:'flock'},
 hex:{edge:'#b2da72',core:'#e5ffc1',dark:'#324b25',form:'sigil',motion:'orbit'},
 miasma:{edge:'#c8ff88',core:'#f5ffd9',dark:'#496c32',form:'bubbles',motion:'billow'},
 brass:{edge:'#e8bd66',core:'#fff0c0',dark:'#70502b',form:'shield',motion:'spin'},
 tesla:{edge:'#88ddff',core:'#e8faff',dark:'#355d86',form:'coil',motion:'pulse'},
 spark:{edge:'#fff080',core:'#ffffd4',dark:'#8f7830',form:'sparks',motion:'orbit'},
 tinker:{edge:'#d8b070',core:'#f8e4bb',dark:'#765239',form:'trap',motion:'snap'},
 gyro:{edge:'#e8c070',core:'#ffedbd',dark:'#72512d',form:'wings',motion:'spin'},
 rimespear:{edge:'#bfeaff',core:'#f2ffff',dark:'#3e769e',form:'lances',motion:'streak'},
 frostwing:{edge:'#9fd8ff',core:'#ecfaff',dark:'#305d89',form:'wings',motion:'dive'},
 rimeshroud:{edge:'#dff4ff',core:'#f9ffff',dark:'#42678b',form:'veil',motion:'echo'},
 glacier:{edge:'#a8d8f0',core:'#e6faff',dark:'#396a92',form:'shield',motion:'streak'},
 avalanche:{edge:'#c8e0f0',core:'#ffffff',dark:'#58738e',form:'mass',motion:'fall'},
 aegis:{edge:'#ffe8a0',core:'#fffde3',dark:'#a98332',form:'shield',motion:'pulse'},
 seraph:{edge:'#fff4d0',core:'#ffffff',dark:'#beaa68',form:'feathers',motion:'flock'},
 statue:{edge:'#e0dcd4',core:'#fff0b7',dark:'#77736d',form:'mass',motion:'fall'},
 voidphase:{edge:'#c080ff',core:'#e8cdff',dark:'#28123b',form:'portals',motion:'echo'},
 abyssal:{edge:'#aa60ff',core:'#eac2ff',dark:'#280b42',form:'cleave',motion:'weave'},
 voidbat:{edge:'#b080ff',core:'#e8ccff',dark:'#28123d',form:'wings',motion:'flock'},
 caller:{edge:'#d080ff',core:'#f4d2ff',dark:'#38134c',form:'eye',motion:'pulse'},
 husk:{edge:'#a78adf',core:'#ddc7ff',dark:'#35254a',form:'spikes',motion:'streak'}
};
const PI=Math.PI,TAU=PI*2;
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
function poly(c,p){c.beginPath();p.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath();c.fill();}
function line(c,p){c.beginPath();p.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.stroke();}
function oval(c,x,y,rx,ry,fill=true){c.beginPath();c.ellipse(x,y,rx,ry,0,0,TAU);fill?c.fill():c.stroke();}
function arc(c,x,y,r,a,b){c.beginPath();c.arc(x,y,r,a,b);c.stroke();}
function shield(c,s,kind){c.fillStyle=s.dark;poly(c,[[0,-1.5],[1.1,-.9],[.9,.6],[0,1.4],[-.9,.6],[-1.1,-.9]]);c.fillStyle=s.edge;poly(c,[[0,-1.25],[.85,-.75],[.67,.5],[0,1.1],[-.67,.5],[-.85,-.75]]);c.strokeStyle=s.core;c.lineWidth=.12;line(c,[[0,-1],[0,.9]]);
 if(kind==='brass'){for(const a of [-.5,.5]){c.fillStyle=s.dark;oval(c,a,-.5,.14,.14);oval(c,a,.15,.14,.14);}c.fillStyle=s.core;oval(c,0,0,.27,.27);}
 else if(kind==='glacier'){line(c,[[-.7,-.5],[0,-.15],[.7,-.5]]);line(c,[[-.65,.42],[0,.05],[.65,.42]]);}
 else {line(c,[[-.65,0],[.65,0]]);c.fillStyle=s.core;oval(c,0,0,.24,.24);}
}
function wing(c,s,kind,a){const f=.3+.65*Math.sin(a*2.7);c.fillStyle=s.dark;poly(c,[[-2,-f],[-1.05,-.4],[-.32,-.04],[-.25,-.7],[0,-.4],[.25,-.7],[.32,-.04],[1.05,-.4],[2,-f],[1.48,.92],[.88,.42],[.42,1],[0,.65],[-.42,1],[-.88,.42],[-1.48,.92]]);
 c.strokeStyle=s.edge;c.lineWidth=.18;line(c,[[-2,-f],[-1.05,-.4],[-.32,-.04],[0,.35],[.32,-.04],[1.05,-.4],[2,-f]]);
 c.fillStyle=s.core;oval(c,0,-.15,.14,.16);
 if(kind==='briar'){for(const x of [-1.2,1.2])poly(c,[[x-.25,.4],[x,-.9],[x+.25,.4]]);}
 else if(kind==='gyro'){c.strokeStyle=s.core;oval(c,0,.25,.4,.4,false);line(c,[[-.7,.1],[.7,.1]]);}
 else if(kind==='frostwing'){c.fillStyle=s.edge;for(const x of [-1.3,1.3])poly(c,[[x-.2,.15],[x+.2,.15],[x,.95]]);}
 else {c.strokeStyle=s.edge;oval(c,0,.3,.48,.43,false);}
}
function crystal(c,s,kind){c.fillStyle=s.dark;poly(c,[[0,-1.9],[.74,-.35],[.48,1],[-.48,1],[-.74,-.35]]);c.fillStyle=s.edge;poly(c,[[0,-1.9],[.54,-.25],[.35,.8],[0,.53]]);c.fillStyle=s.core;poly(c,[[0,-1.9],[-.4,-.15],[0,.53]]);if(kind==='husk'){c.fillStyle=s.edge;poly(c,[[-.4,.8],[-1.06,-.7],[-.95,.9]]);poly(c,[[.4,.8],[1.06,-.7],[.95,.9]]);}}
export function creatureMark(c,id,x,y,size,t,i=0){
 const s=CREATURE_STYLE[id];if(!s)return false;
 const a=t*.011+i*2.399,q=Math.max(.25,size);c.save();c.translate(x,y);c.scale(q,q);c.rotate(Math.sin(a)*.16);c.globalCompositeOperation='source-over';c.fillStyle=s.edge;c.strokeStyle=s.core;c.lineWidth=.14;
 switch(id){
 case 'bramble':for(const j of [-1,1]){c.strokeStyle=s.edge;c.lineWidth=.26;line(c,[[j*.9,.9],[j*.4,.2],[j*.9,-.65],[j*.3,-1.4]]);c.fillStyle=s.core;poly(c,[[j*.55,.25],[j*1.3,-.25],[j*.75,.6]]);poly(c,[[j*.65,-.55],[j*1.35,-1],[j*.3,-.75]]);}line(c,[[-.8,.8],[.8,.8]]);break;
 case 'wisp':c.fillStyle=s.dark;oval(c,0,.1,.8,.95);c.fillStyle=s.edge;oval(c,0,-.1,.62,.76);c.fillStyle=s.core;oval(c,0,-.28,.24,.35);poly(c,[[-.5,.35],[-1,1.2],[.3,.5]]);break;
 case 'briar':case 'gyro':case 'frostwing':case 'voidbat':wing(c,s,id,a);break;
 case 'ghoul':for(let j=-1;j<=1;j++){c.fillStyle=s.dark;poly(c,[[j*.55-.3,1],[j*.55+.14,-1.4],[j*.55+.5,-.9],[j*.55+.05,1.1]]);c.fillStyle=s.core;poly(c,[[j*.55,1],[j*.55+.14,-1.4],[j*.55+.35,-.9]]);}break;
 case 'rot':c.globalAlpha*=.66;for(let j=0;j<4;j++){const b=j*TAU/4+a*.2;c.fillStyle=j%2?s.dark:s.edge;oval(c,Math.cos(b)*.55,Math.sin(b)*.42,.75,.62);}c.fillStyle=s.core;oval(c,-.25,-.4,.2,.15);break;
 case 'plague':{const f=.35+.3*Math.abs(Math.sin(a*5));c.fillStyle=s.core;oval(c,-.42,-.2,.6,f);oval(c,.42,-.2,.6,f);c.fillStyle='#35451c';oval(c,0,.15,.32,.65);oval(c,0,-.55,.23,.25);c.strokeStyle=s.edge;for(const j of [-1,1])line(c,[[0,.15],[j*.6,.52],[j*.7,.9]]);break;}
 case 'hex':c.rotate(a*.18);c.strokeStyle=s.edge;oval(c,0,0,1.2,1.2,false);line(c,[[0,-1.15],[1,.58],[-1,.58],[0,-1.15]]);line(c,[[0,1.15],[1,-.58],[-1,-.58],[0,1.15]]);c.fillStyle=s.core;oval(c,0,0,.16,.16);break;
 case 'miasma':c.globalAlpha*=.62;oval(c,0,0,1.05,.96);c.globalAlpha*=.85;c.strokeStyle=s.core;oval(c,0,0,1.07,.98,false);c.fillStyle=s.core;oval(c,-.32,-.37,.23,.16);break;
 case 'brass':case 'glacier':case 'aegis':shield(c,s,id);break;
 case 'tesla':c.fillStyle=s.dark;poly(c,[[-.85,1],[.85,1],[.6,.55],[.2,-.95],[-.2,-.95],[-.6,.55]]);c.fillStyle=s.edge;for(let j=0;j<3;j++)oval(c,0,.5-j*.45,.62,.15);c.fillStyle=s.core;oval(c,0,-1,.63,.27);c.strokeStyle=s.edge;line(c,[[0,-1],[.72,-1.4],[.48,-1.7],[1.1,-1.8]]);break;
 case 'spark':c.rotate(a);for(let j=0;j<3;j++){const b=j*TAU/3;c.fillStyle=s.edge;oval(c,Math.cos(b)*.85,Math.sin(b)*.85,.28,.28);}c.fillStyle=s.core;poly(c,[[0,-.65],[.18,-.18],[.65,0],[.18,.18],[0,.65],[-.18,.18],[-.65,0],[-.18,-.18]]);break;
 case 'tinker':c.fillStyle=s.dark;poly(c,[[-1.2,.85],[-1.2,-.7],[-.65,-.05],[-.3,-.72],[0,-.05],[.3,-.72],[.65,-.05],[1.2,-.7],[1.2,.85]]);c.strokeStyle=s.core;line(c,[[-1.2,-.7],[-.65,-.05],[-.3,-.72],[0,-.05],[.3,-.72],[.65,-.05],[1.2,-.7]]);c.strokeStyle=s.edge;line(c,[[-.8,.45],[-.4,.22],[0,.55],[.4,.22],[.8,.45]]);break;
 case 'rimespear':c.rotate(PI/2);crystal(c,s,id);c.strokeStyle=s.edge;line(c,[[0,.6],[0,2.1]]);break;
 case 'rimeshroud':c.globalAlpha*=.64;c.beginPath();c.moveTo(-1.2,1);c.quadraticCurveTo(-1.2,-1.6,0,-1.35);c.quadraticCurveTo(1.2,-1.5,1.2,1);c.quadraticCurveTo(.45,.1,0,1.15);c.quadraticCurveTo(-.45,.1,-1.2,1);c.fill();c.fillStyle=s.dark;oval(c,0,-.37,.4,.28);c.fillStyle=s.core;oval(c,-.16,-.4,.11,.1);oval(c,.16,-.4,.11,.1);break;
 case 'avalanche':case 'statue':c.fillStyle=s.dark;poly(c,[[-1,.65],[-.85,-.65],[-.1,-1.25],[.86,-.75],[1.15,.45],[.35,1],[-.6,1]]);c.fillStyle=s.edge;poly(c,[[-.85,-.65],[-.1,-1.25],[.5,-.6],[.2,.05],[-.62,.38]]);c.strokeStyle=s.core;line(c,[[-.1,-1.15],[.12,-.42],[-.21,.05],[.34,.55],[.35,1]]);if(id==='statue'){line(c,[[-.7,.6],[.8,.6]]);c.fillStyle=s.core;oval(c,0,.05,.15,.15);}break;
 case 'seraph':c.rotate(.5);c.fillStyle=s.edge;poly(c,[[-.66,1],[-.83,.17],[-.5,-.85],[.9,-1.65],[.68,-.45],[.05,.64]]);c.strokeStyle=s.core;line(c,[[-.83,1.2],[.65,-1.3]]);for(let j=0;j<3;j++)line(c,[[.12-j*.23,-.5+j*.43],[.55-j*.25,-.12+j*.4]]);break;
 case 'voidphase':c.fillStyle=s.dark;oval(c,-.55,0,.55,1.1);oval(c,.55,0,.55,1.1);c.strokeStyle=s.edge;oval(c,-.55,0,.55,1.1,false);oval(c,.55,0,.55,1.1,false);c.strokeStyle=s.core;line(c,[[-.45,0],[.4,0]]);break;
 case 'abyssal':c.fillStyle=s.dark;c.beginPath();c.moveTo(-.8,-1.4);c.quadraticCurveTo(2,0,-.8,1.4);c.quadraticCurveTo(.2,0,-.8,-1.4);c.fill();c.strokeStyle=s.edge;c.beginPath();c.moveTo(-.8,-1.4);c.quadraticCurveTo(2,0,-.8,1.4);c.stroke();c.fillStyle='#e69aff';oval(c,.65,0,.24,.24);break;
 case 'caller':c.fillStyle=s.edge;c.beginPath();c.moveTo(-1.4,0);c.quadraticCurveTo(0,-1.65,1.4,0);c.quadraticCurveTo(0,1.65,-1.4,0);c.fill();c.fillStyle=s.dark;oval(c,Math.sin(a)*.22,0,.39,.65);c.fillStyle=s.core;oval(c,-.18,-.23,.12,.17);break;
 case 'husk':crystal(c,s,id);break;
 }
 c.restore();return true;
}
function position(s,u,t,i,w,h){
 const a=t*.014+i*2.4;let x=w*(.65-1.35*u*u)-w*.48,y=u*h;
 switch(s.motion){
 case 'weave':x-=Math.sin(a)*w*.25;y+=Math.cos(a)*3;break;
 case 'orbit':x-=w*.3*(1+Math.sin(a));y+=Math.cos(a)*4;break;
 case 'flock':x-=w*.3+Math.sin(a)*w*.35;y+=Math.cos(a*1.2)*5;break;
 case 'rake':x-=w*.32*(i%3);break;
 case 'billow':x-=w*.6*(.5+.5*Math.sin(a));y+=Math.sin(a)*5;break;
 case 'spin':x-=Math.cos(a)*w*.3;y+=Math.sin(a)*4;break;
 case 'pulse':x-=w*.2*(1+Math.sin(a*2));break;
 case 'snap':x-=w*.4*(.5+.5*Math.sin(a*3));break;
 case 'streak':x-=w*.3;break;
 case 'dive':x-=w*.4;y+=Math.sin(a)*6;break;
 case 'echo':x-=w*.55*(1+Math.sin(a));break;
 case 'fall':y+=Math.sin(a)*5;break;
 }
 return [x,y];
}
function edgeBody(c,s,w,h){
 const n=24,points=[];for(let i=0;i<=n;i++){
  const u=i/n*2-1,base=w*(.65-1.35*u*u);let tooth=0;
  if(['cage','lances','spikes','trap','mass'].includes(s.form))tooth=(i%2)*w*.26;
  else if(s.form==='wings'||s.form==='swarm'||s.form==='cloud')tooth=Math.sin(i*PI/2)*w*.16;
  else if(s.form==='rake')tooth=(i%4===1?w*.32:0);
  else if(s.form==='shield')tooth=(i%6===3?w*.18:0);
  points.push([base+tooth,u*h]);
 }for(let i=n;i>=0;i--){const u=i/n*2-1;points.push([w*(.65-1.35*u*u)-w*.77*(1-u*u),u*h]);}
 c.fillStyle=s.dark;poly(c,points);c.strokeStyle=s.edge;c.lineWidth=2;line(c,points.slice(0,n+1));
 c.strokeStyle=s.core;c.lineWidth=.9;line(c,points.slice(0,n+1).map(([x,y])=>[x-.8,y*.98]));
}
export function creatureSlash(c,id,geo,t){
 const s=CREATURE_STYLE[id];if(!s)return false;const w=geo.w,h=geo.h,f=clamp((geo.ms-t)/(geo.ms*.25),0,1);
 c.save();c.globalCompositeOperation='source-over';c.globalAlpha=f*.92;
 // Fragmented veil / insects keep a readable thin edge; shield, stone and ice
 // retain a visibly solid blade mass. Range and hitbox are unchanged.
 if(['echo','flock','billow'].includes(s.motion)){c.save();c.translate(-w*.5,0);c.globalAlpha*=.29;edgeBody(c,s,w*.85,h*.92);c.restore();}
 edgeBody(c,s,w,h);
 const n=h>32?11:7;
 for(let i=0;i<n;i++){const u=i/(n-1)*2-1,[x,y]=position(s,u,t,i,w,h*.86),q=clamp(h*.13,2.9,5.5);creatureMark(c,id,x,y,q,t,i);}
 if(id==='caller'||s.form==='shield'||s.form==='sigil'){creatureMark(c,id,w*.15,0,clamp(h*.24,5,9),t,15);}
 for(let i=0;i<4;i++){const u=(i-1.5)/1.5,phase=(t*.003+i*.23)%1; c.globalAlpha=f*(1-phase)*.6;creatureMark(c,id,-w*.5-w*phase,u*h*.75+Math.sin(t*.01+i)*4,Math.max(1.7,h*.09),t,i+20);}
 c.restore();return true;
}
export function creatureCarrier(c,id,type,t,opts={}){
 const s=CREATURE_STYLE[id];if(!s)return false;const k=clamp(t/(opts.life||420),0,1),n=type==='scythe'?8:type==='spear'?7:type==='whip'?7:type==='axe'?4:3;
 c.save();c.globalCompositeOperation='source-over';c.strokeStyle=s.edge;c.lineWidth=1.2;
 for(let i=0;i<n;i++){
  const u=(i+.5)/n,a=t*.01+i*2.4;let x=0,y=0,q=3.4;
  if(type==='axe'){const b=u*TAU-t*.024;x=Math.cos(b)*19;y=Math.sin(b)*15;}
  else if(type==='daggers'){x=-9-u*18;y=Math.sin(a)*3;q=2.5;}
  else if(type==='scythe'){const R=22+88*Math.min(1,k*2),b=u*TAU+t*.009;x=Math.cos(b)*(R-8);y=Math.sin(b)*(R-8)*.56;q=4;}
  else if(type==='spear'){x=(opts.length||260)*u;y=Math.sin(a)*4;}
  else if(type==='gauntlets'){x=(u-.5)*32;y=12-64*Math.min(1,k*4)*u;q=5;}
  else if(type==='whip'){x=(opts.dx||0)*u;y=(opts.dy||0)*u+Math.sin(u*PI)*Math.sin(u*8-t*.025)*18;}
  if(s.motion==='flock'||s.motion==='billow')y+=Math.sin(a)*4;
  if(s.motion==='weave'||s.motion==='pulse')line(c,[[x-7,y-3],[x,y],[x+5,y+3]]);
  creatureMark(c,id,x,y,q,t,i);
 }
 c.restore();return true;
}
export function creatureShot(c,id,p,t){
 const s=CREATURE_STYLE[id];if(!s)return false;const L=p.length,R=p.r,k=p.kind;c.save();c.globalCompositeOperation='source-over';
 if(k==='orb'||k==='spark'){
  // Make the soul itself readable in the center of the magic carrier.
  c.fillStyle=s.dark;oval(c,0,0,R*.8,R*.8);creatureMark(c,id,0,0,R*.72,t,0);
  const n=k==='orb'?4:2;for(let i=0;i<n;i++){const a=t*.012+i*TAU/n;creatureMark(c,id,Math.cos(a)*R*1.24,Math.sin(a)*R*1.24,k==='orb'?2.8:2,t,i+1);}
 }else{
  const n=k==='rocket'?5:k==='lance'?4:2;
  for(let i=0;i<n;i++){const u=i/Math.max(1,n-1);creatureMark(c,id,-u*L*.85,Math.sin(t*.016+i*2.4)*R*.7,Math.max(1.5,R*.62*(1-u*.3)),t,i);}
  if(k==='bolt'||k==='arrow'||k==='slug'||k==='rocket')creatureMark(c,id,3,0,Math.max(2,R*.8),t,9);
 }
 c.restore();return true;
}
export function creatureImpact(c,id,type,t,ms,radius){
 const s=CREATURE_STYLE[id];if(!s)return false;const k=clamp(t/ms,0,1),f=clamp((ms-t)/(ms*.25),0,1);
 const collapsing=['voidphase','abyssal','voidbat','husk'].includes(id),R=radius*(collapsing?1-.62*k:.25+.75*k),n=type==='bazooka'?12:type==='staff'?8:6;
 c.save();c.globalCompositeOperation='source-over';c.globalAlpha=f*.78;c.strokeStyle=s.edge;c.lineWidth=1.5;
 if(s.form==='sigil'||s.form==='portals'||s.form==='shield'||s.form==='eye'){creatureMark(c,id,0,0,Math.max(3,R*.25),t,0);}
 if(s.form==='mass'||s.form==='spikes'||s.form==='cage'){for(let j=0;j<5;j++){const x=(j-2)*R*.34;line(c,[[x,R*.3],[x,-R*.35*(1-k)]]);}}
 if(s.motion==='pulse'||s.motion==='orbit'){arc(c,0,0,R,t*.007,t*.007+PI*1.8);}
 for(let i=0;i<n;i++){const a=i*TAU/n+t*.004,x=Math.cos(a)*R,y=Math.sin(a)*R*.65;
  if(collapsing||id==='tesla'){line(c,[[x,y],[x*.5+3,y*.5-4],[0,0]]);}
  creatureMark(c,id,x,y,(type==='bazooka'?5.8:3.4)*(1-k*.25),t,i+1);
 }
 c.restore();return true;
}
