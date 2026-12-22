import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {describe,it,expect} from 'vitest';
import {quarterbackPocketPose,quarterbackThrowPose,quarterbackReleasePoint,quarterbackTimings} from './quarterbackMotion';
import {sampleFrame,samplePresentationFrame} from './playback';
import {simulateScrimmage,type Frame,type SimEvent} from '../shared/simulation';
import {exhibitionStart} from '../shared/exhibitionScenario';
import {Field} from './Field';

describe('quarterback overhead mechanics',()=>{
 it('takes alternating short backward steps without turning away from the play',()=>{
  const a=quarterbackPocketPose(-4,0,1,1.65/4),b=quarterbackPocketPose(-4,0,1,1.65*3/4);
  expect(a.stage).toBe('dropback');expect(a.turn).toBe(0);
  expect(a.legs[0].foot.x).toBeLessThan(b.legs[0].foot.x);
  expect(a.legs[1].foot.x).toBeGreaterThan(b.legs[1].foot.x);
  expect(a.arms[0].hand.x).toBeCloseTo(a.arms[1].hand.x);
  expect(a.arms[0].hand.y).toBeCloseTo(-a.arms[1].hand.y);
  const away=quarterbackPocketPose(4,0,-1,1.65/4);
  expect(away.turn).toBe(180);expect(away.legs).toEqual(a.legs);
 });
 it('shuffles laterally, climbs and stays planted when stopped',()=>{
  const left=quarterbackPocketPose(-.2,-3,1,.4),right=quarterbackPocketPose(-.2,3,1,.4);
  expect(left.stage).toBe('shuffle');expect(left.turn).toBeLessThan(0);expect(right.turn).toBeGreaterThan(0);
  expect(left.legs[0].foot.y).not.toBe(right.legs[0].foot.y);
  expect(quarterbackPocketPose(3,0,1,1).stage).toBe('step-up');
  expect(quarterbackPocketPose(0,0,1,1).legs).toEqual(quarterbackPocketPose(0,0,1,2).legs);
 });
 it('coils, plants the opposite foot, extends the arm, then follows across the body',()=>{
  const pocket=quarterbackPocketPose(0,0,1,0),start=quarterbackThrowPose(-3,18,1,pocket),loaded=quarterbackThrowPose(-.65,18,1,pocket),release=quarterbackThrowPose(0,18,1,pocket),follow=quarterbackThrowPose(1.7,18,1,pocket);
  expect(start.arms.map(a=>a.hand)).toEqual(pocket.arms.map(a=>a.hand));
  expect(loaded.turn).toBeGreaterThan(release.turn);
  expect(loaded.arms[1].hand.x).toBeLessThan(.05);expect(release.arms[1].hand.x).toBeGreaterThan(1);
  expect(release.legs[0].foot.x).toBeGreaterThan(release.legs[1].foot.x);
  expect(release.turn).toBeCloseTo(18);expect(follow.arms[1].hand.y).toBeLessThan(0);
  expect(follow.stage).toBe('follow-through');
  const p=quarterbackReleasePoint({x:50,y:10},release);
  expect(p.x).toBeGreaterThan(50);expect(Number.isFinite(p.y)).toBe(true);
  const away=quarterbackThrowPose(0,-162,-1,quarterbackPocketPose(0,0,-1,0));
  const q=quarterbackReleasePoint({x:50,y:10},away);
  expect(q.x-50).toBeCloseTo(-(p.x-50));expect(q.y-10).toBeCloseTo(-(p.y-10));
 });
});

const qb:Frame['players'][number]={id:'O1',team:'home',role:'QB',x:20,y:26,vx:0,vy:0};
const make=(tick:number,p=qb,holder:string|null=qb.id,flight=false):Frame=>({tick,players:[p],ball:{x:p.x,y:p.y,holder,flight}});
describe('replay-timed QB presentation',()=>{
 it('keeps one ball in hand before the real release between sparse replay frames',()=>{
  const frames=[make(4),make(6,{...qb,ballPose:'throw',ballPoseUntil:11,ballPoseAngle:5},null,true),make(8,{...qb,ballPose:'throw',ballPoseUntil:11,ballPoseAngle:5},null,true)];
  const events:SimEvent[]=[{kind:'throw',tick:5,player:qb.id,spot:20}];
  const before=structuredClone(frames);
  const wind=samplePresentationFrame(frames,4.75,events),release=samplePresentationFrame(frames,5,events),follow=samplePresentationFrame(frames,6.5,events);
  expect(wind.ball.holder).toBe(qb.id);expect(wind.ball.flight).toBe(false);
  expect(wind.quarterbacks?.[qb.id]).toEqual({kind:'pass',release:5,angle:5});
  expect(release.ball.holder).toBeNull();expect(release.ball.flight).toBe(true);
  expect(follow.quarterbacks?.[qb.id]?.kind).toBe('pass');
  expect(frames).toEqual(before);expect(sampleFrame(frames,4.75).ball.holder).toBeNull();
 });
 it('does not choreograph a real release on a fake pass, keeper, or contact',()=>{
  const fake=make(5,{...qb,ballPose:'throw',ballPoseUntil:11,ballPoseAngle:5});
  expect(quarterbackTimings([fake],fake,[{kind:'fake-pass',tick:5,player:qb.id,spot:20}])[qb.id]?.kind).not.toBe('pass');
  expect(quarterbackTimings([fake],make(6),[{kind:'option-keep',tick:5,player:qb.id,spot:20}])[qb.id]).toBeUndefined();
  const tackled=make(6,{...qb,contactPose:'down'});
  expect(quarterbackTimings([fake,tackled],tackled,[{kind:'throw',tick:5,player:qb.id,spot:20}])[qb.id]).toBeUndefined();
 });
 it.each(['home','away'] as const)('renders the full real QB pass progression for %s without changing the replay',team=>{
  const match={...exhibitionStart(),possession:team,ball:team==='home'?25:75,lineToGain:team==='home'?35:65};
  const replays=Array.from({length:12},(_,i)=>simulateScrimmage(match,{offense:'short-pass',defense:'zone',seed:i+1}));
  const replay=replays.find(r=>r.events.some(e=>e.kind==='throw'&&r.frames[0].players.find(p=>p.id===e.player)?.role==='QB'))!;
  expect(replay).toBeDefined();const event=replay.events.find(e=>e.kind==='throw')!,source=JSON.stringify(replay);
  const cases:[[number,string],...[number,string][]]=[[1,'receive-snap'],[event.tick-1.5,'load'],[event.tick,'release'],[event.tick+1.7,'follow-through']];
  for(const [tick,stage] of cases){
   const f=samplePresentationFrame(replay.frames,tick,replay.events);
   const svg=renderToStaticMarkup(<Field frame={f} match={match} label="Football field" full={false}/>);
   expect(svg).toContain('data-qb-motion="'+stage+'"');
   expect(svg.match(/data-athlete=/g)).toHaveLength(22);expect(svg).not.toContain('NaN');
   expect(svg.match(/rx="\.47"/g)).toHaveLength(1);
   if(stage==='load')expect(f.ball.holder).toBe(event.player);
   if(stage==='release'||stage==='follow-through')expect(f.ball.holder).toBeNull();
  }
  expect(JSON.stringify(replay)).toBe(source);
 });
});
