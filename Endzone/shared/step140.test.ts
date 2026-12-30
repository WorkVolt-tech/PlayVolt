import {describe,expect,it} from 'vitest';
import {pursuitPoint,pursuitRead,step,type Athlete} from './simulation';
const rating={speed:80,acceleration:75,strength:70,skill:70};
const man=(id:string,x:number,y:number,r={},vx=0):Athlete=>({id,team:id[0]==='h'?'home':'away',role:'LB',x,y,vx,vy:0,rating:{...rating,...r}});
/** The carrier runs straight upfield; the defender starts 10 yd ahead and 12 yd across. How far does the run go? */
const run=(r:object)=>{const c=man('h1',20,20,{},7),d=man('a1',30,32,r);for(let t=0;t<120;t++){step(c,{x:109,y:20});step(d,pursuitPoint(d,c));if(Math.hypot(c.x-d.x,c.y-d.y)<1.2)return c.x-20;}return 99;};
describe('Step 140: chase angles',()=>{
 it('a better reader sees more of the meeting point; Pursuit counts before overall skill',()=>{
  expect(pursuitRead({...rating,skill:50})).toBeCloseTo(.4);expect(pursuitRead({...rating,skill:75})).toBeGreaterThan(.7);expect(pursuitRead({...rating,skill:99})).toBe(1);
  expect(pursuitRead({...rating,skill:50,pursuit:90})).toBeGreaterThan(pursuitRead({...rating,skill:90,pursuit:50}));
 });
 it('cuts the carrier off instead of running behind him',()=>{
  const smart=run({pursuit:95}),average=run({pursuit:60}),poor=run({pursuit:30});
  expect(smart).toBeLessThan(99);expect(smart).toBeLessThan(average);expect(average).toBeLessThanOrEqual(poor);
 });
 it('close in, goes at the man; only leads him a step when he runs away',()=>{
  const c=man('h1',50,26,{},7);expect(pursuitPoint(man('a1',51.5,26),c)).toBe(c);
  const lead=pursuitPoint(man('a1',48.5,26),c);expect(lead.x).toBeGreaterThan(50);expect(lead.x).toBeLessThan(51.5);
 });
});
