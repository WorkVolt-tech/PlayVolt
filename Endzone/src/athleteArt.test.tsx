import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {describe,it,expect} from 'vitest';
import {exhibitionStart} from '../shared/exhibitionScenario';
import {simulateScrimmage} from '../shared/simulation';
import {samplePresentationFrame} from './playback';
import {Field} from './Field';
import {DEFAULT_UNIFORMS} from '../shared/teamUniform';
describe('overhead vector rendering',()=>{
 it('renders exactly 22 layered athletes in team colours with readable labels across a replay',()=>{
  const match=exhibitionStart(),replay=simulateScrimmage(match,{offense:'inside-run',defense:'zone',seed:42});
  for(const frame of [replay.frames[0],replay.frames[Math.floor(replay.frames.length/2)],replay.frames.at(-1)!]){
   const svg=renderToStaticMarkup(<Field frame={samplePresentationFrame(replay.frames,frame.tick)} match={match} label="Field" full={false}/>);
   expect(svg.match(/data-athlete=/g)).toHaveLength(22);
   expect(svg.match(/data-player-art="overhead"/g)).toHaveLength(22);
   // Step 128: flat shapes, no gradients whose IDs could clash; each side wears its own jersey.
   expect(svg).not.toContain('<linearGradient');
   for(const u of Object.values(DEFAULT_UNIFORMS))expect(svg.split(`fill="${u.jersey}"`).length-1).toBeGreaterThanOrEqual(11);
   // Labels: at most one per athlete, and never one on top of another.
   const labels=Array.from(svg.matchAll(/<text x="([-\d.]+)" y="([-\d.]+)" text-anchor="middle" font-size="0.95"/g),m=>[+m[1],+m[2]]);
   expect(labels.length).toBeGreaterThan(7);expect(labels.length).toBeLessThanOrEqual(22);
   labels.forEach((p,i)=>labels.slice(i+1).forEach(q=>expect(Math.abs(p[0]-q[0])>=.9||Math.abs(p[1]-q[1])>=.9).toBe(true)));
   expect(svg).not.toContain('NaN');
  }
 });
});

it('renders a real launch and early-touchdown landing tail with matching ball possession',async()=>{
 const {createMatch,settle}=await import('../shared/football');
 const {presentationEnd}=await import('./playback');
 const match={...settle(createMatch(),{kind:'kickoff',spot:96,elapsed:0}).match,ball:96,lineToGain:100,down:3 as const,possession:'home' as const};
 // Step 63: find a home goal-line dive that scores (as in forwardDive.test) rather than pinning a seed.
 const {findDive}=await import('../shared/forwardDiveScenarios');
 const o=findDive(match,'touchdown','touchdown');expect(o).toBeDefined();
 const replay=simulateScrimmage(match,o!);
 const dive=replay.events.find(e=>e.kind==='forward-dive')!;
 expect(dive).toBeDefined();
 const last=replay.frames.at(-1)!;const end=presentationEnd(replay.frames,replay.endReason);
 expect(end).toBeGreaterThan(last.tick);
 const launch=samplePresentationFrame(replay.frames,dive.tick);
 const landing=samplePresentationFrame(replay.frames,end);
 expect(landing.ball).toEqual(last.ball);expect(landing.carrierDiveProgress).toBe(1);
 for(const [frame,pose] of [[launch,'launch'],[landing,'land']] as const){
  const svg=renderToStaticMarkup(<Field frame={frame} match={match} label="Field" full={false}/>);
  expect(svg).toContain('data-carrier-dive="'+pose+'"');expect(svg).not.toContain('NaN');
 }
});
