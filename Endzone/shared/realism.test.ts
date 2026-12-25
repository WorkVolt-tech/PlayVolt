import {describe,it,expect} from 'vitest';
import {realismReportAsync,sample,realismScore,RUN} from './realism';
describe('football realism harness (Step 55)',()=>{
 it('scores bands: zero inside, growing outside',()=>{
  const ok={play:'inside-run',defense:'zone',n:1,avg:4,big:.08,neg:.15,incomplete:0,penalty:.06,turnover:0} as const;
  expect(realismScore(ok as never,RUN)).toBe(0);
  expect(realismScore({...ok,avg:40} as never,RUN)).toBeGreaterThan(realismScore({...ok,avg:10} as never,RUN));
 });
 it('engine stays at least as realistic as Step 55 across 35 play/defense pairs (lower is better)',async()=>{
  // Original engine scored 259 here; Step 55 scores ~174. Do not regress without a recorded reason.
  const r=await realismReportAsync(120);expect(r.total).toBeLessThan(3.0); // Step 88 engine scores 2.47 (linebackers read the inside run); Step 87: 2.79 (throwaways under pressure); Step 86: 3.07 (receivers sight-adjust against the blitz); Step 85: 3.30 (run-contain deep four carry vertical routes); Step 84: 3.66 (deep-coverage linebackers read the option mesh); Step 83: 4.27 (deep coverage reads the run late); Step 82: 4.79 (blitz safety spins with orbit motion); Step 81: 5.79 (counter read on the first step); Step 80: 6.49; Step 79: 7.87 (open receivers catch, off-target throws); Step 78: 8.00; Step 77: 8.31; Step 73: 8.83; Step 72: 10.00 (Step 59e: 73.78, Step 59: 70.80, Step 58: 99.05, Step 57: 109.16, Step 56: 154.35, Step 55: 174, original: 259)
 },60_000);
 it('inside runs are no longer a robotic one-yard gain',()=>{
  const s=sample('inside-run','zone',120);
  expect(s.avg).toBeGreaterThan(1.5);expect(s.big).toBeGreaterThan(0);expect(s.big).toBeLessThan(.2);
 },30_000);
});
