import {describe,expect,it} from 'vitest';
import {diff,nextGame,pct,record,rounds,statusLabel,validOverview,type LeagueFixture,type LeagueOverview} from './leagueView';

const team=(id:string,mine=false)=>({id,name:'Team '+id,color:'#123456',mine});
const row=(rank:number,id:string,w:number,l:number,t=0,pf=0,pa=0)=>({rank,id,played:w+l+t,wins:w,losses:l,ties:t,pointsFor:pf,pointsAgainst:pa,pctMilli:w+l+t?Math.floor((w*2+t)*500/(w+l+t)):0});
const fx=(round:number,home:string,away:string,status:LeagueFixture['status'],mine=false,score?:[number,number]):LeagueFixture=>({round,notBefore:'2026-12-18T12:00:00Z',home,away,status,mine,homeScore:score?score[0]:null,awayScore:score?score[1]:null,forfeit:false});
const overview=():LeagueOverview=>({seasons:[{id:'s',name:'Spring',completed:false}],season:{id:'s',name:'Spring',completed:false},teams:[team('a',true),team('b'),team('c')],
 standings:[row(1,'a',1,0,0,21,14),row(2,'c',0,0),row(3,'b',0,1,0,14,21)],fixtures:[fx(1,'a','b','final',true,[21,14]),fx(2,'b','c','noContest'),fx(3,'c','a','scheduled',true)]});

describe('league view',()=>{
 it('formats records, percentages and differential',()=>{
  expect(record(row(1,'a',3,1))).toBe('3-1');
  expect(record(row(1,'a',3,1,1))).toBe('3-1-1');
  expect(pct(1000)).toBe('1.000');expect(pct(500)).toBe('.500');expect(pct(0)).toBe('.000');expect(pct(83)).toBe('.083');
  expect(diff(row(1,'a',1,0,0,21,14))).toBe('+7');expect(diff(row(1,'a',0,1,0,14,21))).toBe('-7');expect(diff(row(1,'a',0,0))).toBe('0');
 });
 it('accepts the server shape, including an empty account',()=>{
  expect(validOverview(overview())).toBe(true);
  expect(validOverview({seasons:[],season:null,teams:[],fixtures:[],standings:[]})).toBe(true);
 });
 it('rejects inconsistent or unsafe payloads',()=>{
  const o=overview();
  expect(validOverview({...o,season:null})).toBe(false);
  expect(validOverview({...o,fixtures:[fx(1,'a','zz','scheduled')]})).toBe(false);
  expect(validOverview({...o,fixtures:[fx(1,'a','b','final')]})).toBe(false);
  expect(validOverview({...o,fixtures:[fx(1,'a','b','scheduled',false,[1,0])]})).toBe(false);
  expect(validOverview({...o,teams:[{...team('a'),color:'red'},team('b'),team('c')]})).toBe(false);
  expect(validOverview({...o,standings:[{...row(1,'a',1,0),pctMilli:1500}]})).toBe(false);
 });
 it('finds the next unplayed game for the caller and groups rounds',()=>{
  const o=overview();
  expect(nextGame(o.fixtures)?.round).toBe(3);
  expect(nextGame(o.fixtures.filter(f=>f.round<3))).toBeNull();
  expect(rounds(o.fixtures).map(r=>r.round)).toEqual([1,2,3]);
  expect(rounds([fx(1,'a','b','scheduled'),fx(1,'c','d','scheduled')])[0].games).toHaveLength(2);
 });
 it('labels every status in both languages',()=>{
  for(const s of ['scheduled','live','final','noContest','postponed'] as const){
   expect(statusLabel(fx(1,'a','b',s),'en').length).toBeGreaterThan(3);
   expect(statusLabel(fx(1,'a','b',s),'fr').length).toBeGreaterThan(3);
   if(s!=='final')expect(statusLabel(fx(1,'a','b',s),'fr')).not.toBe(statusLabel(fx(1,'a','b',s),'en'));
  }
  expect(statusLabel({...fx(1,'a','b','final',false,[1,0]),forfeit:true},'en')).toContain('forfeit');
 });
});
