/**
 * Step 95: Canvas 2D drawing of the overhead vector athlete (the default art pack).
 * A line-for-line port of AthleteArt.tsx / the athlete groups in Field.tsx: same path data, colors, stroke widths
 * and gradients, so the Phaser field looks like the SVG field. SVG gradients here use objectBoundingBox units
 * (0%,0% → 100%,100% of the painted shape's box); `bboxGradient` reproduces that exactly in user space.
 */
import {MANUFACTURER_MARKS} from '../../shared/manufacturerMarks';
import type {ManufacturerId} from '../../shared/equipment';
import type {ArtPose,AthleteSpec,Mark} from '../fieldScene';
import type {XY} from '../athleteMotion';

export type Ctx=CanvasRenderingContext2D;
type Box={x:number;y:number;w:number;h:number};

export function blend(color:string,target:number,weight:number){
 const normalized=/^#[0-9a-f]{6}$/i.test(color)?color:'#8494a8';
 const raw=parseInt(normalized.slice(1),16);
 return '#'+[raw>>16&255,raw>>8&255,raw&255].map(x=>Math.round(x+(target-x)*weight).toString(16).padStart(2,'0')).join('');
}
const angle=(a:XY,b:XY)=>Math.atan2(b.y-a.y,b.x-a.x)*180/Math.PI;
const rad=(deg:number)=>deg*Math.PI/180;

/** Traces an SVG path (M L H V Q Z, absolute or relative) on the context and returns its tight geometry box. */
export function tracePath(ctx:Pick<Ctx,'beginPath'|'moveTo'|'lineTo'|'quadraticCurveTo'|'closePath'>,d:string):Box{
 const tokens=d.match(/[MLHVQZmlhvqz]|-?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/g)??[];
 let i=0,cmd='',x=0,y=0,sx=0,sy=0,minX=Infinity,minY=Infinity,maxX=-Infinity,maxY=-Infinity;
 const grow=(px:number,py:number)=>{minX=Math.min(minX,px);maxX=Math.max(maxX,px);minY=Math.min(minY,py);maxY=Math.max(maxY,py);};
 const num=()=>Number(tokens[i++]);
 ctx.beginPath();
 while(i<tokens.length){
  if(/[a-zA-Z]/.test(tokens[i]))cmd=tokens[i++];
  const rel=cmd===cmd.toLowerCase(),c=cmd.toUpperCase();
  if(c==='Z'){ctx.closePath();x=sx;y=sy;continue;}
  if(c==='M'||c==='L'){const nx=num()+(rel?x:0),ny=num()+(rel?y:0);if(c==='M'){ctx.moveTo(nx,ny);sx=nx;sy=ny;cmd=rel?'l':'L';}else ctx.lineTo(nx,ny);x=nx;y=ny;grow(x,y);continue;}
  if(c==='H'){x=num()+(rel?x:0);ctx.lineTo(x,y);grow(x,y);continue;}
  if(c==='V'){y=num()+(rel?y:0);ctx.lineTo(x,y);grow(x,y);continue;}
  if(c==='Q'){
   const cx=num()+(rel?x:0),cy=num()+(rel?y:0),ex=num()+(rel?x:0),ey=num()+(rel?y:0);
   ctx.quadraticCurveTo(cx,cy,ex,ey);
   // Tight box: the curve's extremes, not its control point.
   for(const [p0,p1,p2,axis] of [[x,cx,ex,0],[y,cy,ey,1]] as const){
    const den=p0-2*p1+p2;if(Math.abs(den)<1e-12)continue;const t=(p0-p1)/den;
    if(t>0&&t<1){const v=(1-t)*(1-t)*p0+2*(1-t)*t*p1+t*t*p2;const bx=(1-t)*(1-t)*x+2*(1-t)*t*cx+t*t*ex,by=(1-t)*(1-t)*y+2*(1-t)*t*cy+t*t*ey;grow(axis===0?v:bx,axis===1?v:by);}
   }
   x=ex;y=ey;grow(x,y);continue;
  }
  i++;// unknown token: skip
 }
 return {x:minX,y:minY,w:maxX-minX,h:maxY-minY};
}
function ellipsePath(ctx:Ctx,cx:number,cy:number,rx:number,ry:number):Box{ctx.beginPath();ctx.ellipse(cx,cy,rx,ry,0,0,Math.PI*2);return {x:cx-rx,y:cy-ry,w:2*rx,h:2*ry};}

/** The SVG three-stop shading gradient, mapped from objectBoundingBox (0,0)→(1,1) to user space. */
export function bboxGradient(ctx:Ctx,box:Box,color:string):CanvasGradient|undefined{
 if(!(box.w>0&&box.h>0))return undefined;// SVG ignores a bounding-box paint on a box with no area
 const nx=1/box.w,ny=1/box.h,k=2/(nx*nx+ny*ny);
 const g=ctx.createLinearGradient(box.x,box.y,box.x+nx*k,box.y+ny*k);
 g.addColorStop(0,blend(color,255,.32));g.addColorStop(.36,color);g.addColorStop(1,blend(color,0,.40));
 return g;
}
type Paint=string|{shade:string};
function paint(ctx:Ctx,box:Box,p:Paint){return typeof p==='string'?p:bboxGradient(ctx,box,p.shade);}
function stroke(ctx:Ctx,box:Box,p:Paint,width:number,{cap='butt',alpha=1}:{cap?:CanvasLineCap;alpha?:number}={}){
 const s=paint(ctx,box,p);if(!s)return;
 ctx.save();ctx.globalAlpha*=alpha;ctx.strokeStyle=s;ctx.lineWidth=width;ctx.lineCap=cap;ctx.stroke();ctx.restore();
}
function fill(ctx:Ctx,box:Box,p:Paint,alpha=1){const s=paint(ctx,box,p);if(!s)return;ctx.save();ctx.globalAlpha*=alpha;ctx.fillStyle=s;ctx.fill();ctx.restore();}
const quad=(a:XY,b:XY,c:XY)=>`M${a.x} ${a.y} Q${b.x} ${b.y} ${c.x} ${c.y}`;

/** AthleteArt.tsx on a canvas, in body-local yards (x forward). */
export function drawAthleteArt(ctx:Ctx,{home,big,gear,skin,arms,legs,head,shoulderX,hipX,horizontal,handOpen=false,headRotation=0}:ArtPose){
 const jersey=gear.jersey??(home?'#245dc6':'#c52e3b'),helmet=gear.helmet??'#20334e',pants=gear.pants??'#d8e0e8',gloves=gear.gloves??'#e9edf2',cleats=gear.cleats??'#152435',accent=gear['shoulder-pads']??'#ecf4fa';
 const h=Math.max(0,Math.min(1,horizontal));
 const w=(big?.87:.76)*(1-.16*h),headW=big?.53:.50;
 ctx.save();ctx.lineJoin='round';
 for(const l of legs){
  let b=tracePath(ctx,quad(l.hip,l.knee,l.foot));stroke(ctx,b,'#182735',.32+.08*h,{cap:'round'});
  stroke(ctx,b,{shade:pants},.255+.08*h,{cap:'round'});
  ctx.save();ctx.translate(l.foot.x,l.foot.y);ctx.rotate(rad(h>.4?angle(l.knee,l.foot)+180:0));
  b=tracePath(ctx,'M-.21 -.12 Q-.27 0 -.19 .13 L.10 .14 Q.25 .10 .25 0 Q.25 -.11 .10 -.14Z');fill(ctx,b,{shade:cleats});stroke(ctx,b,'#101c28',.035);
  b=tracePath(ctx,'M-.06 -.085V.085 M.02 -.085V.085 M.1 -.075V.075');stroke(ctx,b,blend(cleats,255,.43),.022,{alpha:.7});
  ctx.restore();
 }
 // Bare, separately shaded forearms; gloves are independent material.
 for(const a of arms){
  let b=tracePath(ctx,quad(a.shoulder,a.elbow,a.hand));stroke(ctx,b,blend(skin,0,.55),.38,{cap:'round'});stroke(ctx,b,{shade:skin},.32,{cap:'round'});
  b=tracePath(ctx,`M${a.shoulder.x} ${a.shoulder.y} L${(a.shoulder.x+a.elbow.x)/2} ${(a.shoulder.y+a.elbow.y)/2}`);stroke(ctx,b,{shade:jersey},.43,{cap:'round'});
 }
 if(h>.04){
  let b=tracePath(ctx,`M${hipX} -.37 Q${hipX-.15} 0 ${hipX} .37 L${shoulderX-.15} ${w*.8} Q${shoulderX+.23} 0 ${shoulderX-.15} ${-w*.8}Z`);fill(ctx,b,{shade:jersey});stroke(ctx,b,'#102338',.055);
  b=tracePath(ctx,`M${hipX+.12} -.28 Q${shoulderX-.3} -.37 ${shoulderX-.18} -.49 M${hipX+.12} .28 Q${shoulderX-.3} .37 ${shoulderX-.18} .49`);stroke(ctx,b,blend(jersey,0,.36),.045,{alpha:.7});
  b=tracePath(ctx,`M${hipX+.15} 0 H${shoulderX-.2}`);stroke(ctx,b,blend(jersey,255,.3),.04,{alpha:.45});
 }
 // Standing: rounded shoulder pads sit directly beside the helmet, hiding the back.
 ctx.save();ctx.translate(shoulderX,0);
 let b=tracePath(ctx,'M-.49 -.34 Q-.61 0 -.49 .34 L.14 .56 Q.34 0 .14 -.56Z');fill(ctx,b,{shade:jersey});stroke(ctx,b,'#102338',.045);
 for(const s of [-1,1]){
  ctx.save();ctx.scale(1,s);
  b=tracePath(ctx,`M-.36 .27 Q-.55 .36 -.49 ${w-.06} Q-.29 ${w+.14} .09 ${w+.08} Q.35 ${w-.01} .28 .46 Q.20 .20 -.03 .25Z`);fill(ctx,b,{shade:jersey});stroke(ctx,b,'#13283b',.065);
  b=tracePath(ctx,`M-.37 ${w-.07} Q-.08 ${w+.02} .20 ${w-.08}`);stroke(ctx,b,accent,.14);
  b=tracePath(ctx,'M-.38 .34 Q-.35 .23 -.12 .30');stroke(ctx,b,blend(jersey,255,.5),.045,{alpha:.62});
  ctx.restore();
 }
 if(gear['protective-gear']){b=tracePath(ctx,'M-.45 -.39v.78');stroke(ctx,b,gear['protective-gear'],.09,{alpha:.9});}
 ctx.restore();
 ctx.save();ctx.translate(head.x,head.y);ctx.rotate(rad(headRotation));
 b=ellipsePath(ctx,0,0,.60,headW+.035);fill(ctx,b,'#0b1523');stroke(ctx,b,'#08131f',.048);
 b=ellipsePath(ctx,0,0,.545,headW);fill(ctx,b,helmet);stroke(ctx,b,blend(helmet,255,.35),.038);
 b=tracePath(ctx,`M-.46 -.18 Q-.38 ${-headW*.90} .15 ${-headW*.78} Q.37 -.28 .36 -.12 Q.11 -.34 -.46 -.18Z`);fill(ctx,b,blend(helmet,255,.40),.52);
 b=tracePath(ctx,`M-.42 .20 Q.05 ${headW*.69} .43 .13 Q.40 ${headW*.92} -.14 ${headW*.90} Q-.36 ${headW*.76} -.42 .20Z`);fill(ctx,b,blend(helmet,0,.45),.64);
 b=tracePath(ctx,'M-.43 0 Q0 -.045 .51 0');stroke(ctx,b,'#edf1f5',.115);
 b=tracePath(ctx,`M-.32 ${-headW*.72} Q-.07 ${-headW*.90} .27 ${-headW*.66}`);stroke(ctx,b,'#fff',.052,{cap:'round',alpha:.48});
 b=tracePath(ctx,`M-.42 ${-headW*.42} Q-.54 0 -.40 ${headW*.40}`);stroke(ctx,b,'#a7bed3',.03,{alpha:.42});
 const cage=`M.25 ${-headW*.86} Q.61 ${-headW*.81} .65 0 Q.61 ${headW*.81} .25 ${headW*.86}`;
 b=tracePath(ctx,cage);stroke(ctx,b,'#0a1825',.10,{alpha:.9});
 b=tracePath(ctx,cage);stroke(ctx,b,gear.visor??'#b8c8d8',.058);
 b=tracePath(ctx,`M.43 ${-headW*.61} Q.70 0 .43 ${headW*.61}`);stroke(ctx,b,gear.visor??'#e8edf1',.038);
 ctx.restore();
 for(const a of arms){
  ctx.save();ctx.translate(a.hand.x,a.hand.y);ctx.rotate(rad(angle(a.elbow,a.hand)));
  b=tracePath(ctx,'M-.18 -.115v.23');stroke(ctx,b,gear['wrist-arm']??blend(gloves,255,.1),.105,{cap:'round'});
  b=tracePath(ctx,handOpen?'M-.13 -.12Q-.04 -.17 .03 -.14L.16 -.15Q.22 -.15 .22 -.09L.15 -.05L.24 -.035 Q.28 .015 .23 .06L.14 .07L.19 .12Q.19 .17 .12 .17L.02 .125Q-.06 .19 -.13 .10Z':'M-.12 -.12 Q.02 -.17 .18 -.11 Q.25 0 .17 .13 Q.02 .18 -.13 .11Z');
  fill(ctx,b,{shade:gloves});stroke(ctx,b,'#263847',.033);
  b=tracePath(ctx,'M.06 -.08Q.11 0 .055 .085');stroke(ctx,b,blend(gloves,0,.32),.022,{alpha:.8});
  ctx.restore();
 }
 ctx.restore();
}

export function drawGearMark(ctx:Ctx,brand:ManufacturerId|undefined,x:number,y:number,size=.32){
 if(!brand||!Object.hasOwn(MANUFACTURER_MARKS,brand))return;
 ctx.save();ctx.translate(x-size/2,y-size/2);ctx.scale(size/16,size/16);ctx.lineCap='round';ctx.lineJoin='round';
 const b=tracePath(ctx,MANUFACTURER_MARKS[brand]);stroke(ctx,b,'#101c2a',3.4,{cap:'round'});stroke(ctx,b,'#fff4d9',1.55,{cap:'round'});
 ctx.restore();
}
const mark=(ctx:Ctx,m:Mark)=>drawGearMark(ctx,m.brand,m.x,m.y,m.size);

export function drawFootball(ctx:Ctx,scale=1,flight=false){
 ctx.save();ctx.scale(scale,scale);
 let b:Box;
 if(flight){b=ellipsePath(ctx,0,0,.74,.45);stroke(ctx,b,'#fff5b7',.09,{alpha:.65});}
 b=ellipsePath(ctx,0,0,.47,.27);fill(ctx,b,'#a95d30');stroke(ctx,b,'#fff2ca',.11);
 b=tracePath(ctx,'M-.19 0h.38 M-.10 -.07v.14 M0 -.07v.14 M.10 -.07v.14');stroke(ctx,b,'#ffe8ca',.035,{cap:'round'});
 ctx.restore();
}

/** The athlete's body (art, gear marks, carried ball) around his own position, the way the SVG field draws it. */
export function drawAthleteBody(ctx:Ctx,a:AthleteSpec){
 ctx.save();
 if(a.kind==='upright'){
  const [sx,sy]=typeof a.scale==='string'?a.scale.trim().split(/\s+/).map(Number):[a.scale,a.scale];
  ctx.translate(0,-a.lift);ctx.rotate(rad(a.rotate));ctx.scale(sx,sy??sx);
  drawAthleteArt(ctx,a.art);
  ctx.save();if(a.helmetRotation){ctx.translate(a.helmetRotation.x,a.helmetRotation.y);ctx.rotate(rad(a.helmetRotation.deg));ctx.translate(-a.helmetRotation.x,-a.helmetRotation.y);}mark(ctx,a.marks.helmet);ctx.restore();
  mark(ctx,a.marks.jersey);mark(ctx,a.marks.sponsor);
  if(a.ball){ctx.save();ctx.translate(a.ball.x,a.ball.y);ctx.rotate(rad(a.ball.rotate));drawFootball(ctx,.83);ctx.restore();}
 }else if(a.kind==='prone'){
  ctx.rotate(rad(a.rotate));ctx.translate(-a.retreat,0);ctx.scale(a.scale,a.scale);
  drawAthleteArt(ctx,a.art);mark(ctx,a.marks.helmet);mark(ctx,a.marks.jersey);mark(ctx,a.marks.sponsor);
  if(a.ball){ctx.save();ctx.translate(.18,.44);drawFootball(ctx,.88);ctx.restore();}
 }else{
  ctx.rotate(rad(a.rotate));ctx.scale(a.scale,a.scale);
  drawAthleteArt(ctx,a.art);mark(ctx,a.marks.helmet);mark(ctx,a.marks.jersey);mark(ctx,a.marks.sponsor);
  if(a.kind==='carrier-dive'&&a.ball){ctx.save();ctx.translate(a.ball.x,a.ball.y);drawFootball(ctx,.86);ctx.restore();}
  if(a.kind==='dive-catch'&&a.ball){ctx.save();ctx.translate(a.ball.x,0);ctx.rotate(rad(90));drawFootball(ctx,.76);ctx.restore();}
 }
 ctx.restore();
}
