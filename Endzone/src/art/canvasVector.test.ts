import {describe,expect,it} from 'vitest';
import {bboxGradient,blend,tracePath} from './canvasVector';

// A recording context: enough of CanvasRenderingContext2D for path tracing and gradients.
const recorder=()=>{const calls:string[]=[];const stops:[number,string][]=[];let line:number[]=[];
 const ctx={beginPath:()=>calls.push('begin'),moveTo:(x:number,y:number)=>calls.push(`M${x},${y}`),lineTo:(x:number,y:number)=>calls.push(`L${x},${y}`),
  quadraticCurveTo:(a:number,b:number,c:number,d:number)=>calls.push(`Q${a},${b},${c},${d}`),closePath:()=>calls.push('Z'),
  createLinearGradient:(...v:number[])=>{line=v;return {addColorStop:(o:number,c:string)=>stops.push([o,c])};}};
 return {ctx,calls,stops,line:()=>line};};

describe('Canvas vector art pack (Step 95)',()=>{
 it('traces SVG paths with absolute and relative commands',()=>{
  const r=recorder();tracePath(r.ctx,'M1 2L3 4H5V6 m1 1 l2 0 v-3 h1 Z');
  expect(r.calls).toEqual(['begin','M1,2','L3,4','L5,4','L5,6','M6,7','L8,7','L8,4','L9,4','Z']);
 });
 it('gives the tight box of a quadratic curve, not its control point',()=>{
  const r=recorder();const b=tracePath(r.ctx,'M0 0 Q1 2 2 0');
  expect(b.x).toBe(0);expect(b.w).toBe(2);expect(b.y).toBe(0);expect(b.h).toBeCloseTo(1);// apex at t=.5 is y=1
 });
 it('maps the SVG bounding-box gradient (0,0)→(1,1) to user space',()=>{
  const r=recorder();const box={x:2,y:3,w:4,h:1};
  bboxGradient(r.ctx as unknown as CanvasRenderingContext2D,box,'#336699');
  const [x0,y0,x1,y1]=r.line();
  // Along the gradient, t = ((x−bx)/w + (y−by)/h)/2 in SVG; check a few points against the canvas projection.
  const t=(x:number,y:number)=>((x-x0)*(x1-x0)+(y-y0)*(y1-y0))/((x1-x0)**2+(y1-y0)**2);
  for(const [x,y] of [[2,3],[6,4],[6,3],[2,4],[4,3.5]])expect(t(x,y)).toBeCloseTo(((x-2)/4+(y-3)/1)/2);
  expect(r.stops).toEqual([[0,blend('#336699',255,.32)],[.36,'#336699'],[1,blend('#336699',0,.40)]]);
 });
 it('paints nothing on a box with no area, like SVG',()=>{
  expect(bboxGradient(recorder().ctx as unknown as CanvasRenderingContext2D,{x:0,y:0,w:0,h:3},'#336699')).toBeUndefined();
 });
});
