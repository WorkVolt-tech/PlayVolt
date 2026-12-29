import {describe,expect,it} from 'vitest';
import {createMatch,settle,type Match,type Result} from './football';
import {exhibitionStart} from './exhibitionScenario';
import {chooseCoachAttack} from './coachPlayAI';
import {availableAttacks} from './specialTeams';
import {EXHIBITION_RUNOFF,HURRY_RUNOFF,runClock} from './gameClock';
const base=(over:Partial<Match>={}):Match=>({...exhibitionStart(),...over});
const run=(m:Match,result:Result,endReason:'tackle'|'out-of-bounds'|'incomplete'='tackle')=>runClock(m,settle(m,result),{result,endReason});
const gain=(m:Match,yards=4):Result=>({kind:'dead-ball',spot:m.ball+yards,elapsed:4});
describe('clock between plays (Step 120)',()=>{
 it('runs after an in-bounds play, first downs included',()=>{
  const m=base();
  expect(run(m,gain(m)).match.seconds).toBe(180-4-EXHIBITION_RUNOFF);
  const first=run(m,gain(m,12));expect(first.outcome).toBe('first-down');expect(first.match.seconds).toBe(180-4-EXHIBITION_RUNOFF);
 });
 it('stops out of bounds, on incompletions, penalties, turnovers and scores',()=>{
  const m=base();
  expect(run(m,gain(m),'out-of-bounds').match.seconds).toBe(176);
  expect(run(m,{kind:'incomplete',elapsed:4},'incomplete').match.seconds).toBe(176);
  expect(run(m,{kind:'turnover',spot:50,elapsed:4}).match.seconds).toBe(176);
  expect(run(m,{kind:'dead-ball',spot:100,elapsed:4}).match.seconds).toBe(176);
  expect(run(m,{kind:'penalty',foul:{code:'offensive-holding',team:'home',player:'O1',spot:25},elapsed:4}).match.seconds).toBe(176);
  const fourth=base({down:4});expect(run(fourth,gain(fourth)).match.seconds).toBe(176); // turnover on downs
 });
 it('leaves matches without a running clock (Career) exactly as they were',()=>{
  const m:Match={...createMatch(),phase:'scrimmage',possession:'home',ball:25,lineToGain:35};
  expect(m.runoff).toBeUndefined();
  const result=gain(m),after=settle(m,result);expect(runClock(m,after,{result,endReason:'tackle'})).toBe(after);
 });
 it('can end a quarter, the half and the game',()=>{
  const q1=run(base({seconds:20}),gain(base()));expect(q1.match).toMatchObject({quarter:2,seconds:180,down:2,ball:29});expect(q1.periodEnded).toBe(true);
  const ahead=base({quarter:4,seconds:20,score:{home:7,away:0},timeouts:{home:3,away:0}});
  expect(run(ahead,gain(ahead)).match).toMatchObject({phase:'finished',seconds:0});
  const half=base({quarter:2,seconds:6,timeouts:{home:0,away:3}});
  expect(run(half,gain(half)).match).toMatchObject({quarter:3,phase:'kickoff',runoff:EXHIBITION_RUNOFF});
 });
 it('lets a trailing defense stop the clock until it has no timeouts left',()=>{
  const m=base({quarter:4,seconds:30,score:{home:7,away:0}}),s=run(m,gain(m));
  expect(s.timeout).toBe('away');expect(s.match).toMatchObject({seconds:26,timeouts:{home:3,away:2}});
  const none={...m,timeouts:{home:3,away:0}};expect(run(none,gain(none)).timeout).toBeUndefined();expect(run(none,gain(none)).match.seconds).toBe(26-EXHIBITION_RUNOFF);
 });
 it('lets a trailing offense hurry, then use its timeouts',()=>{
  const m=base({quarter:4,seconds:34,score:{home:0,away:7}});
  expect(run(m,gain(m)).match.seconds).toBe(30-HURRY_RUNOFF);
  const last={...m,seconds:14};expect(run(last,gain(last))).toMatchObject({timeout:'home',match:{seconds:10,timeouts:{home:2,away:3}}});
 });
 it('makes a trailing coach throw near the end, but not in Career',()=>{
  const m=base({quarter:4,seconds:20,score:{home:0,away:3}}),runs=['inside-run','counter-run','read-option','jet-sweep','end-around','wildcat','reverse'];
  const share=(x:Match)=>{let n=0;for(let i=0;i<400;i++)if(runs.includes(chooseCoachAttack(x,i*7919,{},availableAttacks(x))))n++;return n/400;};
  expect(share(m)).toBeLessThan(.12);expect(share({...m,runoff:undefined})).toBeGreaterThan(.2);
 });
});
