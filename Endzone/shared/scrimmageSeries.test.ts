import {describe,it,expect} from 'vitest';
import {openRoom,expireRoom,choosePlay} from './matchRoom';
import {exhibitionStart} from './exhibitionScenario';
import {settle} from './football';
import {nextScrimmage} from './scrimmageSeries';
const locked=expireRoom(openRoom({offense:'home',defense:'away'},0,1000),1000);
describe('multi-play scrimmage progression',()=>{
 it('carries spot/down/clock and preserves sides for same possession',()=>{
 const m=settle(exhibitionStart(),{kind:'dead-ball',spot:30,elapsed:5}).match;
 const next=nextScrimmage(locked,m,'home','away',2000);
 expect(m.down).toBe(2);expect(m.ball).toBe(30);expect(m.seconds).toBe(175);
 expect(next.round).toBe(2);expect(next.version).toBeGreaterThan(locked.version);expect(next.seats).toEqual(locked.seats);expect(next.picks).toEqual({});
 });
 it('swaps play permissions after turnover without swapping team identities',()=>{
 const m=settle(exhibitionStart(),{kind:'turnover',spot:40,elapsed:3}).match;
 const next=nextScrimmage(locked,m,'home','away',2000);
 expect(next.seats).toEqual({offense:'away',defense:'home'});
 expect(()=>choosePlay(next,'home',{round:2,requestId:'a',play:'inside-run'},2001)).toThrow('INVALID_PLAY');
 expect(choosePlay(next,'away',{round:2,requestId:'a',play:'inside-run'},2001).picks.offense).toBe('inside-run');
 });
 it('rejects unsettled rounds and selects legal try plays',()=>{
 expect(()=>nextScrimmage(locked,exhibitionStart(),'home','away',2000)).toThrow('UNSETTLED_ROUND');
 const td=settle(exhibitionStart(),{kind:'dead-ball',spot:100,elapsed:3}).match;
 expect(nextScrimmage(locked,td,'home','away',2000).offenseOptions).toEqual(['extra-point','two-point']);
 expect(()=>nextScrimmage(locked,{...td,phase:'finished'},'home','away',2000)).toThrow('SERIES_COMPLETE');
 });
});
