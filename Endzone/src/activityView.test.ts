import {describe,expect,it} from 'vitest';
import {activityText,badge,forRole,pageOf,validActivity,zoneBowlActivity,type Activity} from './activityView';
import {RECOMMENDED,focusLine,toRecommend,totalsLine,type PlayerCard} from './playerCard';
import {whoCame,type CoachPractice} from './practiceView';
const a=(section:string,code:string,state:'action'|'live',n=1,slot:number|null=null,at:string|null=null):Activity=>({section,code,state,n,slot,at});
describe('Step 135 activity',()=>{
 it('counts what waits, shows a dot for what only runs',()=>{
  expect(badge([])).toBeNull();
  expect(badge([a('zonebowl','zb-round','live',3)])).toEqual({state:'live',count:0});
  // Week 3 is one game; two challenges are two things.
  expect(badge([a('zonebowl','zb-game','action',3),a('challenges','challenge-reply','action',2),a('league','league-season','live',5)])).toEqual({state:'action',count:3});
 });
 it('puts every item on the right page and athlete',()=>{
  const items=[a('zonebowl','zb-game','action'),a('recruitment','offer','action',1,2),a('development','athlete-points','action',4,1),a('inbox','unread','action',2)];
  expect(forRole(items,'coach').map(x=>pageOf(x,'coach'))).toEqual(['competition','overview']);
  expect(forRole(items,'athlete',2).map(x=>pageOf(x,'athlete'))).toEqual(['recruitment','overview']);
 });
 it('speaks plainly in both languages and skips unknown codes',()=>{
  expect(activityText(a('zonebowl','zb-game','action',3),'en')).toBe('Season on · Week 3 of 7: your game is ready');
  expect(activityText(a('zonebowl','zb-round','live',8),'fr')).toBe('Saison en cours · Demi-finales : les autres matchs se jouent');
  expect(activityText(a('roster','draft','action',4),'en')).toBe('Draft: it’s your pick');
  expect(validActivity([a('x','brand-new','live'),a('zonebowl','zb-game','action')])).toHaveLength(1);
  expect(validActivity([{...a('x','toString','live')}])).toEqual([]);expect(validActivity({})).toBeNull();
 });
 it('finds the season without the database step',()=>{
  const season={status:'regular',round:3,fixtures:[{matchId:'m',round:3,yours:true,status:'scheduled'}]};
  expect(zoneBowlActivity({season} as never)).toMatchObject([{section:'zonebowl',code:'zb-game',n:3}]);
  expect(zoneBowlActivity({season:{...season,status:'complete'}} as never)).toEqual([]);expect(zoneBowlActivity(null)).toEqual([]);
 });
});
describe('Step 135 training and practice',()=>{
 const card=(slot:number,focus:PlayerCard['focus'],offset:number|null=null)=>({slot,focus,offset}) as PlayerCard;
 it('recommends a stat for every position and only changes the others',()=>{
  expect(Object.keys(RECOMMENDED)).toHaveLength(12);
  expect(toRecommend([card(1,'skill'),card(2,'skill'),card(3,null)],new Map([[1,'QB'],[2,'WR'],[3,'OL']]))).toEqual([{slot:2,focus:'speed'},{slot:3,focus:'strength'}]);
 });
 it('says what the next point does',()=>{
  expect(focusLine(card(1,'skill',0),'en')).toContain('+4 skill');expect(focusLine(card(1,'skill',6),'en')).toContain('+4 skill');
  expect(focusLine(card(1,'skill',7),'en')).toContain('grows in everything again');expect(focusLine(card(1,null),'fr')).toContain('Équilibré');
 });
 it('adds up football totals',()=>{
  expect(totalsLine({attempts:20,completions:12,passYards:1240,passTds:2},'en')).toBe('Passing: 12/20, 1,240 yd, 2 TD, 0 INT');expect(totalsLine({},'en')).toBe('');
 });
 it('names who came',()=>{
  const p={players:[{slot:1,name:'Arlo Vance',position:'QB',came:true},{slot:2,name:'Dax Moreno',position:'S',came:false}],athletes:[{name:'Sam Lee',position:'WR',response:'attending',checkedIn:true,outcome:'punctual'}]} as CoachPractice;
  expect(whoCame(p)).toEqual({came:['Sam Lee (WR)','Arlo Vance (QB)'],missed:['Dax Moreno (S)']});expect(whoCame({...p,players:null})).toBeNull();
 });
});
