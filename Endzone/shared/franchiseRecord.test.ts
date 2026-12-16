import {describe,it,expect} from 'vitest';
import {matchReward,recordResult,financeSummary} from './franchiseRecord';
describe('franchise records',()=>{
 it('separates provisional franchise and coach XP and handles ties',()=>{expect(matchReward(21,14)).toEqual({coachXP:400,franchiseXP:350,reputation:2,outcome:'win'});expect(matchReward(7,7).franchiseXP).toBe(200);expect(matchReward(0,3).coachXP).toBe(150);expect(()=>matchReward(-1,0)).toThrow();expect(()=>matchReward(1.5,0)).toThrow();});
 it('updates records and clamps reputation',()=>{const r={wins:0,losses:0,ties:0,pointsFor:0,pointsAgainst:0,reputation:99};const win=recordResult(r,21,14);expect(win.reputation).toBe(100);expect(win.wins).toBe(1);expect(recordResult(win,7,7).ties).toBe(1);expect(recordResult({...r,reputation:0},0,3).reputation).toBe(0);expect(r.wins).toBe(0);});
 it('keeps cash distinct from annual cap space, including over-cap status',()=>{expect(financeSummary(10000000000,2500000000,1950000000).capSpaceCents).toBe(550000000);expect(financeSummary(100,50,60).overCap).toBe(true);expect(()=>financeSummary(1,2,-3)).toThrow();});
});
