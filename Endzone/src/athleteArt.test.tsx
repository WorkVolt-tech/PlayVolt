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
