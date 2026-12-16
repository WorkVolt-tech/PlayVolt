import {describe,it,expect} from 'vitest';
import {simulateScrimmage} from '../shared/simulation';
import {exhibitionStart} from '../shared/exhibitionScenario';
import {sampleFrame} from './playback';
const r=simulateScrimmage(exhibitionStart(),{offense:'inside-run',defense:'zone',seed:42});
describe('replay sampling',()=>{
 it('clamps before and after the recorded timeline',()=>{expect(sampleFrame(r.frames,-1)).toEqual(r.frames[0]);expect(sampleFrame(r.frames,9999)).toEqual(r.frames.at(-1));});
 it('interpolates all 22 athletes without changing source data',()=>{const a=r.frames[0],b=r.frames[1],m=sampleFrame(r.frames,(a.tick+b.tick)/2);expect(m.players).toHaveLength(22);expect(m.players[0].x).toBeCloseTo((a.players[0].x+b.players[0].x)/2);expect(a.tick).toBe(0);if(m.ball.holder){const p=m.players.find(p=>p.id===m.ball.holder)!;expect(m.ball.x).toBe(p.x);expect(m.ball.y).toBe(p.y);}});
 it('rejects empty or invalid timeline',()=>{expect(()=>sampleFrame([],0)).toThrow();expect(()=>sampleFrame(r.frames,NaN)).toThrow();});
});
