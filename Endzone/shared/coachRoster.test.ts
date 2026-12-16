import {describe,it,expect} from 'vitest';
import {makeStartingRoster,validateRoster,moveDepth,STARTER_COUNTS} from './coachRoster';
describe('starting AI roster planning',()=>{
 it('has 32 unique players, all legal starting positions, and fits level one cap',()=>{const p=makeStartingRoster(),v=validateRoster(p);expect(p).toHaveLength(32);expect(v.valid).toBe(true);expect(v.payrollCents).toBeLessThanOrEqual(2_500_000_000);expect(Object.values(STARTER_COUNTS).reduce<number>((x,y)=>x+y,0)).toBe(24);expect(makeStartingRoster()).toEqual(p);});
 it('validates cap, duplicates and missing positions',()=>{const p=makeStartingRoster();expect(validateRoster([...p,p[0]]).errors).toContain('DUPLICATE_SLOT');expect(validateRoster(p.filter(x=>x.position!=='QB')).errors).toContain('MISSING_QB');expect(validateRoster(p,1,0,100).errors).toContain('SALARY_CAP');});
 it('reorders only one position, keeps legal depth and does not mutate original',()=>{const p=makeStartingRoster(),qb=p.filter(x=>x.position==='QB'),next=moveDepth(p,qb[1].slot,1);expect(next.find(x=>x.slot===qb[1].slot)?.depth).toBe(1);expect(next.find(x=>x.slot===qb[0].slot)?.depth).toBe(2);expect(qb[0].depth).toBe(1);expect(validateRoster(next).valid).toBe(true);expect(()=>moveDepth(p,qb[0].slot,3)).toThrow();});
});
