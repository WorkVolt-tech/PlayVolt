import {beforeEach,describe,expect,it} from 'vitest';
import {compareSeen,focusCounts,improvedLine,nextPointLine,readSeen,winXp,writeSeen,type Seen} from './trainingProgress';
const stats=(speed:number,acceleration=speed,strength=speed,skill=speed)=>({speed,acceleration,strength,skill});
const p=(over={})=>({rating:70,position:'WR' as const,depth:1,growthXp:0,pointCostXp:1200,...over});
beforeEach(()=>{const m=new Map<string,string>();Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:(k:string)=>m.get(k)??null,setItem:(k:string,v:string)=>m.set(k,v)}});});
describe('training progress (Step 142)',()=>{
 it('follows the database limits of a focus',()=>{
  expect(focusCounts({focus:'speed',stats:stats(70)},70)).toBe(true);
  expect(focusCounts({focus:'speed',stats:stats(76,68,68,68)},70)).toBe(true);
  expect(focusCounts({focus:'speed',stats:stats(77,68,68,67)},70)).toBe(false);
  expect(focusCounts({focus:'speed',stats:stats(96)},96)).toBe(false);
  expect(focusCounts({focus:'speed',stats:stats(70,55,70,70)},70)).toBe(false);
  expect(focusCounts({focus:null,stats:stats(70)},70)).toBe(false);
 });
 it('estimates wins from his role and the coach bonus',()=>{
  expect(winXp(p(),0)).toBe(150);expect(winXp(p({depth:9}),0)).toBe(100);expect(winXp({position:'K',depth:1},0)).toBe(100);expect(winXp(p(),20)).toBe(180);
  expect(nextPointLine(p(),0,{focus:'speed',stats:stats(70)},'en')).toBe('About 8 wins until +4 speed');
  expect(nextPointLine(p({growthXp:1100}),0,{focus:null,stats:stats(70)},'en')).toBe('About 1 win until +1 in everything');
  expect(nextPointLine(p(),0,{focus:'speed',stats:stats(70)},'fr')).toBe('Environ 8 victoires avant +4 en vitesse');
  expect(nextPointLine(p(),0,undefined,'en')).toBe('About 8 wins until +1 rating');
  expect(nextPointLine(p({rating:99,pointCostXp:null}),0,undefined,'en')).toBe('');
 });
 it('tells who improved until it is read, never for a new man or a first visit',()=>{
  const a:Seen={slot:1,name:'A',rating:70,stats:stats(70)},b:Seen={slot:2,name:'B',rating:60,stats:stats(60)};
  expect(compareSeen(null,[a,b])).toEqual({improved:[],kept:[a,b]});
  const a2={...a,rating:71,stats:stats(74,70,70,70)},old={...b,rating:59,stats:stats(59)},r=compareSeen([a,b],[a2,old]);
  expect(r.improved.map(i=>improvedLine(i,'en'))).toEqual(['A: 70 → 71 (+4 speed)']);expect(r.kept).toEqual([a,old]);
  expect(compareSeen(r.kept,[a2,old]).improved).toHaveLength(1);
  expect(compareSeen([a],[{...a,stats:a2.stats}]).kept).toEqual([a]);
  expect(compareSeen([a],[{...a2,name:'New'}]).improved).toEqual([]);
  expect(improvedLine(compareSeen([b],[{...b,rating:61,stats:stats(61)}]).improved[0],'fr')).toBe('B : 60 → 61 (+1 partout)');
  expect(readSeen('u')).toBeNull();writeSeen('u',[a]);expect(readSeen('u')).toEqual([a]);expect(readSeen('other')).toBeNull();
  localStorage.setItem('endzone-training-seen:u','{bad');expect(readSeen('u')).toBeNull();
 });
});
