import {describe,it,expect} from 'vitest';
import {simulateScrimmage} from '../shared/simulation';
import {exhibitionStart} from '../shared/exhibitionScenario';
import {ballAtTheSnap,SNAP_TICKS,sampleFrame,presentationEnd,samplePresentationFrame,initialPresentationFrame,touchbackReadyField,TOUCHBACK_TAIL_TICKS} from './playback';
import {createMatch,settle} from '../shared/football';
import {simulatePlay} from '../shared/specialTeams';
import {ballPerspective} from './ballPerspective';
const r=simulateScrimmage(exhibitionStart(),{offense:'inside-run',defense:'zone',seed:42});
describe('replay sampling',()=>{
 it('clamps before and after the recorded timeline',()=>{expect(sampleFrame(r.frames,-1)).toEqual(r.frames[0]);expect(sampleFrame(r.frames,9999)).toEqual(r.frames.at(-1));});
 it('interpolates all 22 athletes without changing source data',()=>{const a=r.frames[0],b=r.frames[1],m=sampleFrame(r.frames,(a.tick+b.tick)/2);expect(m.players).toHaveLength(22);expect(m.players[0].x).toBeCloseTo((a.players[0].x+b.players[0].x)/2);expect(a.tick).toBe(0);if(m.ball.holder){const p=m.players.find(p=>p.id===m.ball.holder)!;expect(m.ball.x).toBe(p.x);expect(m.ball.y).toBe(p.y);}});
 it('rejects empty or invalid timeline',()=>{expect(()=>sampleFrame([],0)).toThrow();expect(()=>sampleFrame(r.frames,NaN)).toThrow();});
});

describe('tackle presentation',()=>{
 it('adds a six-tick visual tail only for a real terminal tackle pair',()=>{
  const base=r.frames.at(-1)!;
  const carrier={...base.players[0],contactPose:'down' as const,contactTarget:base.players[11].id};
  const defender={...base.players[11],contactPose:'tackle' as const,contactTarget:carrier.id};
  const end={...base,players:base.players.map(p=>p.id===carrier.id?carrier:p.id===defender.id?defender:p),ball:{...base.ball,holder:carrier.id}};
  expect(presentationEnd([end])).toBe(end.tick+6);
  const start=samplePresentationFrame([end],end.tick),mid=samplePresentationFrame([end],end.tick+3),finish=samplePresentationFrame([end],end.tick+6);
  expect(start.contactProgress).toBe(0);expect(mid.contactProgress).toBe(.5);expect(finish.contactProgress).toBe(1);
  expect(finish.players).toEqual(end.players);expect(finish.ball).toEqual(end.ball);expect(finish.tick).toBe(end.tick);
  expect(presentationEnd([{...end,ball:{...end.ball,holder:null}}])).toBe(end.tick);
 });
});

describe('missed dive recovery',()=>{
 it('recovers only the missed defender without changing gameplay state',()=>{
  const base=r.frames[0],d=base.players[11],target=base.players[0];
  const miss={...base,tick:2,players:base.players.map(p=>p.id===d.id?{...p,contactPose:'dive-miss' as const,contactTarget:target.id}:p)};
  const clear={...base,tick:3},end={...base,tick:7};
  const frames=[base,miss,clear,end],view=samplePresentationFrame(frames,3);
  expect(view.missRecovery?.[d.id]?.progress).toBe(.25);
  expect(view.missRecovery?.[target.id]).toBeUndefined();
  expect(view.players).toEqual(clear.players);
  expect(view.ball).toEqual(sampleFrame(frames,3).ball);
  expect(samplePresentationFrame(frames,7).missRecovery?.[d.id]).toBeUndefined();
  expect(presentationEnd(frames)).toBe(7);
 });
});

describe('kickoff and touchback presentation',()=>{
 it('previews the same kickoff formation as simulation and shows the ball on the tee',()=>{
  for(const receiver of ['home','away'] as const){
   const m=createMatch(receiver),r=simulatePlay(m,'kickoff','zone',4);
   // Step 130: the simulation has the kicker on the ball; on the field he starts right behind it.
   const shown=initialPresentationFrame(m),kicker=r.frames[0].players[0];
   expect({...shown,players:shown.players.slice(1)}).toEqual({...r.frames[0],players:r.frames[0].players.slice(1)});
   expect(Math.abs(shown.players[0].x-kicker.x)).toBe(.75);expect({...shown.players[0],x:kicker.x}).toEqual(kicker);
  }
 });
 it('holds the real end-zone landing briefly, then places the ball at the receiving 25 with the next-drive markers',()=>{
  for(const receiver of ['home','away'] as const){
   const m=createMatch(receiver),r=simulatePlay(m,'kickoff','zone',4),after=settle(m,r.result),terminal=r.frames.at(-1)!;
   expect(after.outcome).toBe('touchback');
   expect(presentationEnd(r.frames,r.endReason)).toBe(terminal.tick+TOUCHBACK_TAIL_TICKS);
   expect(samplePresentationFrame(r.frames,terminal.tick+3).ball).toEqual(terminal.ball);
   expect(touchbackReadyField(after,false)).toBeNull();
   const ready=touchbackReadyField(after,true)!;
   expect(ready.match.possession).toBe(receiver);expect(ready.match.down).toBe(1);expect(ready.frame.ball.holder).toBeNull();
   expect(ready.frame.ball.x).toBe(receiver==='home'?25:75);expect(ready.match.ball).toBe(ready.frame.ball.x);
   expect(ready.match.lineToGain).toBe(receiver==='home'?35:65);
   expect(ready.frame.ball.x).not.toBe(terminal.ball.x);
  }
 });
});
describe('the snap (owner report 2026-12-21: QB already had the ball at the hike)',()=>{
 it('before the snap the ball rests in front of the center; it reaches the QB over the first ticks',()=>{
  const m=exhibitionStart(),set=initialPresentationFrame(m);
  expect(set.ball.holder).toBeNull();
  const center=set.players.filter(p=>p.team===m.possession&&p.role==='OL').reduce((a,b)=>Math.abs(a.y-set.ball.y)<=Math.abs(b.y-set.ball.y)?a:b);
  expect(Math.hypot(set.ball.x-center.x,set.ball.y-center.y)).toBeLessThan(.7);
  const r=simulateScrimmage(m,{offense:'short-pass',defense:'zone',seed:5,alignmentSeed:5} as never),qb=r.frames[0].ball.holder!;
  const start=samplePresentationFrame(r.frames,0);expect(start.ball.holder).toBeNull();expect([start.ball.x,start.ball.y]).toEqual([ballAtTheSnap(r.frames[0]).ball.x,ballAtTheSnap(r.frames[0]).ball.y]);
  const mid=samplePresentationFrame(r.frames,SNAP_TICKS/2),q=mid.players.find(p=>p.id===qb)!;
  expect(Math.hypot(mid.ball.x-q.x,mid.ball.y-q.y)).toBeLessThan(Math.hypot(start.ball.x-q.x,start.ball.y-q.y));
  expect(samplePresentationFrame(r.frames,SNAP_TICKS).ball.holder).toBe(qb);
  // Owner report 2026-12-21: the snap stays low — never drawn bigger than the ball resting in front of the center.
  for(const t of [0,.5,1,1.5,2,2.5])expect(ballPerspective(samplePresentationFrame(r.frames,t).ball).scale).toBeLessThanOrEqual(ballPerspective(ballAtTheSnap(r.frames[0]).ball).scale);
 });
 it('kickoffs and spotted balls are left alone',()=>{
  const k=createMatch();const f=initialPresentationFrame(k);expect(f.ball.x).toBe(k.ball);
 });
});
