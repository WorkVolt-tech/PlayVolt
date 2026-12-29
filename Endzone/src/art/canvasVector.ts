/**
 * Step 95: Canvas 2D drawing of the overhead vector athlete (the default art pack). Since Step 128 the athlete's shapes
 * come from athleteShapes.ts, which the SVG field draws too, so both fields show the same art.
 */
import {MANUFACTURER_MARKS} from '../../shared/manufacturerMarks';
import type {ManufacturerId} from '../../shared/equipment';
import type {ArtPose,AthleteSpec,Mark} from '../fieldScene';
import {BODY_SCALE,athleteShapes} from './athleteShapes';

export type Ctx=CanvasRenderingContext2D;
type Box={x:number;y:number;w:number;h:number};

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
function ellipsePath(ctx:Ctx,cx:number,cy:number,rx:number,ry:number){ctx.beginPath();ctx.ellipse(cx,cy,rx,ry,0,0,Math.PI*2);}

function stroke(ctx:Ctx,color:string,width:number,{cap='butt',alpha=1}:{cap?:CanvasLineCap;alpha?:number}={}){
 ctx.save();ctx.globalAlpha*=alpha;ctx.strokeStyle=color;ctx.lineWidth=width;ctx.lineCap=cap;ctx.stroke();ctx.restore();
}
function fill(ctx:Ctx,color:string){ctx.save();ctx.fillStyle=color;ctx.fill();ctx.restore();}

/** AthleteArt.tsx on a canvas, in body-local yards (x forward): the same shapes (athleteShapes.ts). */
export function drawAthleteArt(ctx:Ctx,pose:ArtPose){
 ctx.save();ctx.lineJoin='round';ctx.lineCap='round';
 for(const s of athleteShapes(pose)){
  ctx.save();if(s.at){ctx.translate(s.at.x,s.at.y);ctx.rotate(rad(s.at.deg));}
  if(s.alpha!==undefined)ctx.globalAlpha*=s.alpha;
  tracePath(ctx,s.d);
  if(s.fill){ctx.fillStyle=s.fill;ctx.fill();}
  if(s.stroke){ctx.strokeStyle=s.stroke;ctx.lineWidth=s.width??.05;ctx.stroke();}
  ctx.restore();
 }
 ctx.restore();
}

export function drawGearMark(ctx:Ctx,brand:ManufacturerId|undefined,x:number,y:number,size=.32){
 if(!brand||!Object.hasOwn(MANUFACTURER_MARKS,brand))return;
 ctx.save();ctx.translate(x-size/2,y-size/2);ctx.scale(size/16,size/16);ctx.lineCap='round';ctx.lineJoin='round';
 tracePath(ctx,MANUFACTURER_MARKS[brand]);stroke(ctx,'#101c2a',3.4,{cap:'round'});stroke(ctx,'#fff4d9',1.55,{cap:'round'});
 ctx.restore();
}

export function drawFootball(ctx:Ctx,scale=1,flight=false){
 ctx.save();ctx.scale(scale,scale);
 if(flight){ellipsePath(ctx,0,0,.74,.45);stroke(ctx,'#fff5b7',.09,{alpha:.65});}
 ellipsePath(ctx,0,0,.47,.27);fill(ctx,'#a95d30');stroke(ctx,'#fff2ca',.11);
 tracePath(ctx,'M-.19 0h.38 M-.10 -.07v.14 M0 -.07v.14 M.10 -.07v.14');stroke(ctx,'#ffe8ca',.035,{cap:'round'});
 ctx.restore();
}

/** The athlete's body (art, gear marks, carried ball) around his own position, the way the SVG field draws it. */
export function drawAthleteBody(ctx:Ctx,a:AthleteSpec,showMarks=true){
 // Maker's marks are a few pixels wide at normal zoom: only drawn when they can be read.
 const mark=(c:Ctx,m:Mark)=>{if(showMarks)drawGearMark(c,m.brand,m.x,m.y,m.size);};
 ctx.save();ctx.scale(BODY_SCALE,BODY_SCALE);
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
