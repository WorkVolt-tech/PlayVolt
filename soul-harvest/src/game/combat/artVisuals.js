// Shared drawing for class weapon arts. The caster's own screen and every party
// peer draw the same shapes from the same {kind, x, y, t, ms, ...} record.
// Only plain canvas paths are used (no gradients or images), so it stays cheap
// and safe with any canvas-like context.
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const color=c=>typeof c==='string'&&/^#[0-9a-f]{3,8}$/i.test(c)?c:'#bdaaff';
const easeOut=t=>1-(1-t)*(1-t)*(1-t);
const WHITE='#ffffff';

// arc from angle s to e (s<e), drawn as N pieces that thicken towards the head
function taperArc(c,x,y,r,s,e,w,headAtEnd,alpha){
 const N=7;
 for(let i=0;i<N;i++){
  const u0=i/N,u1=(i+1)/N,h=headAtEnd?u1:1-u0;
  c.globalAlpha=alpha*(.25+.75*h);c.lineWidth=Math.max(.5,w*(.2+.8*h));
  c.beginPath();c.arc(x,y,r,s+(e-s)*u0,s+(e-s)*u1+.002);c.stroke();
 }
}
function dot(c,x,y,r,col,alpha){c.globalAlpha=alpha;c.fillStyle=col;c.beginPath();c.arc(x,y,Math.max(.5,r),0,Math.PI*2);c.fill();}

// sweeping crescent: the blade path opens over the first third, a white-hot
// edge rides the leading tip, then the whole arc fades and drifts outward
function slash(c,x,y,o,k,col){
 const sweep=Math.max(.12,easeOut(clamp(k/.35,0,1))),fade=k<.35?1:1-(k-.35)/.65,R=o.R*(1+.08*k),w=o.w;
 // dir>0 sweeps a0→a1; dir<0 mirrors to π-a0 → π-a1 (decreasing angle)
 const A0=o.dir>0?o.a0:Math.PI-o.a0,A1=o.dir>0?o.a1:Math.PI-o.a1,head=A0+(A1-A0)*sweep;
 const s=Math.min(A0,head),e=Math.max(A0,head),headAtEnd=head>=A0;
 if(e-s<.01)return;   // the sweep starts slightly open so its very first frame is visible to peers too
 c.strokeStyle=col;c.globalAlpha=fade*.22;c.lineWidth=w*3.2;c.beginPath();c.arc(x,y,R,s,e);c.stroke();   // soft glow
 c.strokeStyle=col;taperArc(c,x,y,R,s,e,w*1.4,headAtEnd,fade);                                          // coloured blade band
 c.strokeStyle=WHITE;taperArc(c,x,y,R-w*.15,s,e,w*.5,headAtEnd,fade*.9);                                 // hot core
 c.strokeStyle=col;c.globalAlpha=fade*.35;c.lineWidth=Math.max(.5,w*.35);c.beginPath();c.arc(x,y,R-w*1.6,s+(e-s)*.25,e-(e-s)*.05);c.stroke(); // inner echo
 const hx=x+Math.cos(head)*R,hy=y+Math.sin(head)*R;
 if(k<.45){dot(c,hx,hy,w*1.6*(1-k),col,fade*.6);dot(c,hx,hy,w*.7*(1-k),WHITE,fade);}
}

// spear-like streak: a tapered wedge shoots out, a flash pops at the tip, speed lines trail behind
function thrust(c,x,y,o,k,col){
 const out=easeOut(clamp(k*3,0,1)),fade=1-k,d=o.dir>0?1:-1,L=o.len*out,tip=x+d*L;
 if(L<1)return;
 c.globalAlpha=fade*.25;c.strokeStyle=col;c.lineWidth=12;c.beginPath();c.moveTo(x,y);c.lineTo(tip,y);c.stroke();
 c.globalAlpha=fade;c.fillStyle=col;c.beginPath();c.moveTo(x,y-2);c.lineTo(tip-d*10,y-5);c.lineTo(tip+d*14,y);c.lineTo(tip-d*10,y+5);c.lineTo(x,y+2);c.fill();
 c.globalAlpha=fade;c.strokeStyle=WHITE;c.lineWidth=1.5;c.beginPath();c.moveTo(x+d*L*.25,y);c.lineTo(tip+d*8,y);c.stroke();
 c.strokeStyle=col;c.lineWidth=1;
 for(const [off,len] of [[-9,.55],[8,.45],[-15,.3]]){c.globalAlpha=fade*.55;c.beginPath();c.moveTo(tip-d*L*len,y+off);c.lineTo(tip-d*L*(len*.15),y+off*.6);c.stroke();}
 if(k<.5){const f=1-k/.5;dot(c,tip+d*10,y,14*f,col,f*.45);dot(c,tip+d*10,y,6*f,WHITE,f);}
}

// shockwave: a flash disc, a thick leading ring with a white edge, a lagging
// second ring and short impact spokes on the ground
function ring(c,x,y,o,k,col){
 const r=8+easeOut(k)*o.R,f=o.flat,fade=1-k;
 if(k<.25){const q=1-k/.25;c.globalAlpha=q*.28;c.fillStyle=col;c.beginPath();c.ellipse(x,y,r*.9,r*.9*f,0,0,Math.PI*2);c.fill();dot(c,x,y,10*q,WHITE,q*.8);}
 c.strokeStyle=col;c.globalAlpha=fade*.3;c.lineWidth=14*(1-k)+2;c.beginPath();c.ellipse(x,y,r,r*f,0,0,Math.PI*2);c.stroke();
 c.globalAlpha=fade;c.lineWidth=5*(1-k)+1;c.beginPath();c.ellipse(x,y,r,r*f,0,0,Math.PI*2);c.stroke();
 c.strokeStyle=WHITE;c.globalAlpha=fade*.8;c.lineWidth=1.5;c.beginPath();c.ellipse(x,y,r+1,(r+1)*f,0,0,Math.PI*2);c.stroke();
 if(k>.12){const r2=8+easeOut(k-.12)*o.R*.7;c.strokeStyle=col;c.globalAlpha=fade*.5;c.lineWidth=2.5*(1-k)+.5;c.beginPath();c.ellipse(x,y,r2,r2*f,0,0,Math.PI*2);c.stroke();}
 if(k<.45){const q=1-k/.45;c.strokeStyle=col;c.globalAlpha=q*.8;c.lineWidth=2;
  for(let i=0;i<10;i++){const a=i/10*Math.PI*2+.3,ca=Math.cos(a),sa=Math.sin(a)*f;c.beginPath();c.moveTo(x+ca*r*.75,y+sa*r*.75);c.lineTo(x+ca*(r+10*q),y+sa*(r+10*q));c.stroke();}}
}

// gunshot: a bright streak with a white core, a muzzle flash and a spark at the far end
function tracer(c,o,k,col,toScreen){
 const x0=toScreen(o.x0),x1=toScreen(o.x1),fade=1-k;
 c.strokeStyle=col;c.globalAlpha=fade*.35;c.lineWidth=6;c.beginPath();c.moveTo(x0,o.y0);c.lineTo(x1,o.y1);c.stroke();
 c.globalAlpha=fade;c.lineWidth=2.5;c.beginPath();c.moveTo(x0,o.y0);c.lineTo(x1,o.y1);c.stroke();
 c.strokeStyle=WHITE;c.lineWidth=1;c.beginPath();c.moveTo(x0+(x1-x0)*.3,o.y0+(o.y1-o.y0)*.3);c.lineTo(x1,o.y1);c.stroke();
 if(k<.4){const q=1-k/.4;dot(c,x0,o.y0,9*q,col,q*.6);dot(c,x0,o.y0,4*q,WHITE,q);}
 dot(c,x1,o.y1,5*fade,WHITE,fade*.8);
}

// impact where a skill connects: white star, coloured rays thrown away from the caster
function spark(c,x,y,o,k,col){
 const q=1-k,r=6+22*(1-q*q);
 c.strokeStyle=col;c.globalAlpha=q;c.lineWidth=2.5*q+.5;
 for(let i=0;i<6;i++){const a=o.seed+i*1.047,ca=Math.cos(a),sa=Math.sin(a),push=ca*o.dir>0?1.35:.8;c.beginPath();c.moveTo(x+ca*r*.35,y+sa*r*.35);c.lineTo(x+ca*r*push,y+sa*r*push);c.stroke();}
 dot(c,x,y,5*q,WHITE,q);
}

export function drawConfirmedArt(c,o,toScreen=x=>x){
 if(!(o.ms>0)||!Number.isFinite(o.t))return;
 const k=clamp(o.t/o.ms,0,1),x=toScreen(o.x),y=o.y,col=color(o.col);
 c.save();try{
 c.globalAlpha=1-k;c.strokeStyle=c.fillStyle=col;c.globalCompositeOperation='lighter';c.lineCap='round';
 c.beginPath();
 switch(o.kind){
 case 'slash':slash(c,x,y,o,k,col);break;
 case 'thrust':thrust(c,x,y,o,k,col);break;
 case 'ring':ring(c,x,y,o,k,col);break;
 case 'spark':spark(c,x,y,o,k,col);break;
 case 'tracer':tracer(c,o,k,col,toScreen);break;
 case 'whip':c.lineWidth=3;c.moveTo(x,y-8);c.quadraticCurveTo(x+o.dir*110,y-60*(1-k),x+o.dir*225,y-4);c.stroke();
  c.strokeStyle=WHITE;c.globalAlpha=(1-k)*.7;c.lineWidth=1;c.beginPath();c.moveTo(x,y-8);c.quadraticCurveTo(x+o.dir*110,y-60*(1-k),x+o.dir*225,y-4);c.stroke();
  if(k<.5)dot(c,x+o.dir*225,y-4,8*(1-k*2),WHITE,1-k*2);break;
 case 'pinwheel':{   // a spear spun flat around the caster: blurred ghosts, two glinting heads and a dust ring
  const turn=easeOut(k)*Math.PI*2.4,fade=1-k*.7;
  c.globalAlpha=(1-k)*.3;c.lineWidth=12;c.beginPath();c.ellipse(x,y,90,30,0,0,Math.PI*2);c.stroke();
  for(let g=3;g>=0;g--){const a=turn-g*.28,ca=Math.cos(a)*90,sa=Math.sin(a)*30;c.globalAlpha=fade*(g?.16*(4-g):1);c.lineWidth=g?6:3.5;c.strokeStyle=g?col:'#d8c090';
   c.beginPath();c.moveTo(x-ca,y-sa);c.lineTo(x+ca,y+sa);c.stroke();
   if(!g){dot(c,x+ca,y+sa,4,WHITE,fade);dot(c,x+ca,y+sa,9,col,fade*.5);dot(c,x-ca*.92,y-sa*.92,2.5,col,fade*.8);}}
  break;}
 case 'nova':c.arc(x,y,Math.max(1,40*(1-k)),0,Math.PI*2);c.fill();dot(c,x,y,Math.max(1,18*(1-k)),WHITE,1-k);
  c.strokeStyle=col;c.globalAlpha=(1-k)*.8;c.lineWidth=3*(1-k)+.5;c.beginPath();c.arc(x,y,10+60*easeOut(k),0,Math.PI*2);c.stroke();break;
 }
 }finally{c.restore();}
}
