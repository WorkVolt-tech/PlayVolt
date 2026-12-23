import {describe,it,expect} from 'vitest';
import {realismReport,sample,realismScore,RUN} from './realism';
describe('football realism harness (Step 55)',()=>{
 it('scores bands: zero inside, growing outside',()=>{
  const ok={play:'inside-run',defense:'zone',n:1,avg:4,big:.08,neg:.15,incomplete:0,penalty:.06,turnover:0} as const;
  expect(realismScore(ok as never,RUN)).toBe(0);
  expect(realismScore({...ok,avg:40} as never,RUN)).toBeGreaterThan(realismScore({...ok,avg:10} as never,RUN));
 });
 it('engine stays at least as realistic as Step 55 across 35 play/defense pairs (lower is better)',()=>{
  // Original engine scored 259 here; Step 55 scores ~174. Do not regress without a recorded reason.
  const r=realismReport(120);expect(r.total).toBeLessThan(15); // Step 70 engine scores 12.88 (dive tackles finish, chased runners run straight); Step 69: 13.50; Step 68: 14.37; Step 67: 17.41 (Step 59e: 73.78, Step 59: 70.80, Step 58: 99.05, Step 57: 109.16, Step 56: 154.35, Step 55: 174, original: 259)
 },60_000);
 it('inside runs are no longer a robotic one-yard gain',()=>{
  const s=sample('inside-run','zone',120);
  expect(s.avg).toBeGreaterThan(1.5);expect(s.big).toBeGreaterThan(0);expect(s.big).toBeLessThan(.2);
 },30_000);
});
