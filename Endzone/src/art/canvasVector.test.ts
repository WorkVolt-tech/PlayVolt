import {describe,expect,it} from 'vitest';
import {tracePath} from './canvasVector';

// A recording context: enough of CanvasRenderingContext2D for path tracing.
const recorder=()=>{const calls:string[]=[];
 const ctx={beginPath:()=>calls.push('begin'),moveTo:(x:number,y:number)=>calls.push(`M${x},${y}`),lineTo:(x:number,y:number)=>calls.push(`L${x},${y}`),
  quadraticCurveTo:(a:number,b:number,c:number,d:number)=>calls.push(`Q${a},${b},${c},${d}`),closePath:()=>calls.push('Z')};
 return {ctx,calls};};

describe('Canvas vector art pack (Step 95)',()=>{
 it('traces SVG paths with absolute and relative commands',()=>{
  const r=recorder();tracePath(r.ctx,'M1 2L3 4H5V6 m1 1 l2 0 v-3 h1 Z');
  expect(r.calls).toEqual(['begin','M1,2','L3,4','L5,4','L5,6','M6,7','L8,7','L8,4','L9,4','Z']);
 });
 it('gives the tight box of a quadratic curve, not its control point',()=>{
  const r=recorder();const b=tracePath(r.ctx,'M0 0 Q1 2 2 0');
  expect(b.x).toBe(0);expect(b.w).toBe(2);expect(b.y).toBe(0);expect(b.h).toBeCloseTo(1);// apex at t=.5 is y=1
 });
});
