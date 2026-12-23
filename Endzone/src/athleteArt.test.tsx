import React from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {describe,it,expect} from 'vitest';
import {exhibitionStart} from '../shared/exhibitionScenario';
import {simulateScrimmage} from '../shared/simulation';
import {samplePresentationFrame} from './playback';
import {Field} from './Field';
describe('overhead vector rendering',()=>{
 it('renders exactly 22 layered athletes with unique material gradient IDs across a replay',()=>{
  const match=exhibitionStart(),replay=simulateScrimmage(match,{offense:'inside-run',defense:'zone',seed:42});
  for(const frame of [replay.frames[0],replay.frames[Math.floor(replay.frames.length/2)],replay.frames.at(-1)!]){
   const svg=renderToStaticMarkup(<Field frame={samplePresentationFrame(replay.frames,frame.tick)} match={match} label="Field" full={false}/>);
   expect(svg.match(/data-athlete=/g)).toHaveLength(22);
   expect(svg.match(/data-player-art="overhead"/g)).toHaveLength(22);
   const ids=Array.from(svg.matchAll(/<linearGradient id="([^"]+)"/g),m=>m[1]);
   expect(ids).toHaveLength(110);
   expect(new Set(ids).size).toBe(ids.length);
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
