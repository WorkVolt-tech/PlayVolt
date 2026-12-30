import {describe,it,expect} from 'vitest';
import type {Frame} from '../shared/simulation';
import {facingAngle,blockLimbs,diveCatchPose,runLimbs,sampleSpriteTimings,skinForPlayer,swimLimbs} from './athleteMotion';

const player:Frame['players'][number]={id:'O1',team:'home',role:'WR',x:0,y:0,vx:0,vy:0};
const defender:Frame['players'][number]={id:'D1',team:'away',role:'DL',x:2,y:0,vx:0,vy:0};
const frame=(tick:number,players:Frame['players'],holder:string|null=null,flight=false):Frame=>({tick,players,ball:{x:0,y:0,holder,flight}});
describe('overhead animation presentation',()=>{
 it('alternates each arm with the opposite leg and keeps the ball arm tucked',()=>{
  const a=runLimbs(Math.PI/2,1),b=runLimbs(Math.PI*1.5,1);
  expect(a.arms[0].hand.x).toBeLessThan(a.arms[1].hand.x);
  expect(a.legs[0].foot.x).toBeGreaterThan(a.legs[1].foot.x);
  expect(b.arms[0].hand.x).toBeGreaterThan(b.arms[1].hand.x);
  expect(b.legs[0].foot.x).toBeLessThan(b.legs[1].foot.x);
  expect(runLimbs(.2,1,true).arms[1].hand).toEqual(runLimbs(2.9,1,true).arms[1].hand);
  expect(runLimbs(0,0)).toEqual(runLimbs(2,0));
 });
 it('extends the block, and animates the swim as a distinct mirrored one-shot move',()=>{
  expect(blockLimbs(2.2,false).arms[0].hand.x).toBeGreaterThan(blockLimbs(0,false).arms[0].hand.x);
  const a=swimLimbs(3.2,1),b=swimLimbs(3.2,-1);
  expect(a.arms[1].hand.x).toBeGreaterThan(a.arms[0].hand.x);
  expect(a.arms[1].hand.y).toBeCloseTo(-b.arms[1].hand.y);
  expect(a.turn).toBeCloseTo(-b.turn);
 });
 it('uses actual traveled distance, matches engagement timing, and restarts a shed',()=>{
  const o={...player,contactPose:'block' as const,contactTarget:defender.id},d={...defender,contactPose:'blocked' as const,contactTarget:player.id};
  const frames=[frame(0,[player,defender]),frame(1,[o,d]),frame(2,[{...o,x:1},d]),frame(3,[{...o,x:2},{...d,contactPose:'shed' as const}])];
  const between=frame(2.5,[{...o,x:1.5},d]);
  const timing=sampleSpriteTimings(frames,between);
  expect(timing.O1.gaitDistance).toBeCloseTo(1.5);
  expect(timing.O1.contactAge).toBe(timing.D1.contactAge);
  expect(sampleSpriteTimings(frames,frames[3]).D1.contactAge).toBe(0);
 });
 it('anticipates only a verified diving catch, then lands smaller and gets up',()=>{
  const caught={...player,ballPose:'dive-catch' as const,ballPoseUntil:11,ballPoseAngle:5};
  const frames=[frame(1,[player],null,true),frame(3,[player],null,true),frame(5,[caught],player.id),frame(6,[caught],player.id)];
  const before=sampleSpriteTimings(frames,frames[1]);
  expect(before.O1.catchAt).toBe(5);
  expect(frames[1].ball.holder).toBeNull();
  expect(sampleSpriteTimings(frames,frames[2]).O1.catchAt).toBe(5);
  expect(diveCatchPose(-3).horizontal).toBe(0);
  expect(diveCatchPose(0).horizontal).toBeGreaterThan(.9);
  expect(diveCatchPose(4).scale).toBeLessThan(diveCatchPose(0).scale);
  expect(diveCatchPose(6).horizontal).toBeCloseTo(0);
  expect(sampleSpriteTimings([frames[0],frames[1]],frames[1]).O1.catchAt).toBeUndefined();
 });
 it('honors player complexion and varies default cosmetic tones deterministically',()=>{
  expect(skinForPlayer('O1','home','#593725')).toBe('#593725');
  const tones=Array.from({length:11},(_,i)=>skinForPlayer('O'+i,'home'));
  expect(new Set(tones).size).toBeGreaterThan(3);
  expect(tones[0]).toBe(skinForPlayer('O0','home'));
 });
});

describe('carrier forward dive',()=>{
 it('extends a horizontal silhouette, tucks the ball arm and shrinks on landing and rises',async()=>{
  const {carrierDivePose}=await import('./athleteMotion');
  const start=carrierDivePose(0),air=carrierDivePose(.6),land=carrierDivePose(1,true),rise=carrierDivePose(1,true,1);
  expect(start.horizontal).toBe(0);expect(air.horizontal).toBe(1);
  expect(air.arms[1].hand.x).toBeLessThan(air.arms[0].hand.x);
  expect(land.scale).toBeLessThan(air.scale);expect(rise.horizontal).toBe(0);expect(rise.scale).toBe(1);
 });
});
describe('facing (owner report 2026-12-21: QB spun in place)',()=>{
 it('a QB dropping back and a backpedalling defender face the play; runners face where they go',()=>{
  expect(facingAngle({vx:-3.4,vy:0,role:'QB'},1,true)).toBeCloseTo(0);
  expect(facingAngle({vx:3.4,vy:0,role:'QB'},-1,true)).toBeCloseTo(180);
  const lean=facingAngle({vx:-3,vy:2,role:'CB'},1,false)!;expect(lean).toBeGreaterThan(0);expect(lean).toBeLessThan(45);
  expect(facingAngle({vx:-3.4,vy:0,role:'RB'},1,true)).toBeCloseTo(180);
  expect(facingAngle({vx:-7,vy:0,role:'S'},1,false)).toBeCloseTo(180);
  expect(facingAngle({vx:2,vy:2,role:'QB'},1,true)).toBeCloseTo(45);
  expect(facingAngle({vx:0,vy:0,role:'QB'},1,true)).toBeNull();
  // Step 140: whoever runs after a ball behind him turns and runs; only dropping off a ball in front is a backpedal.
  expect(facingAngle({x:50,y:26,vx:-4,vy:0,role:'CB'},1,false,{x:42,y:26})).toBeCloseTo(180);
  expect(facingAngle({x:50,y:26,vx:-4,vy:0,role:'CB'},1,false,{x:60,y:26})).toBeCloseTo(0);
  expect(facingAngle({x:50,y:26,vx:-5.5,vy:0,role:'CB'},1,false,{x:60,y:26})).toBeCloseTo(180);
 });
});
