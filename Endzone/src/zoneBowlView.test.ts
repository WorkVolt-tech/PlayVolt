import {describe,expect,it} from 'vitest';
import {awardsLine,eliminated,gameLine,leagueLine,suggestedLeague,nextGame,stageLabel,winnerOf,zbError,type ZbFixture,type ZbSeason,type ZbTeam} from './zoneBowlView';
const you:ZbTeam={id:'u',you:true,name:'Team B',color:'#123456',tier:2},a:ZbTeam={id:'a',you:false,name:'Prairie Thunder',color:'#c98a2b',tier:2},b:ZbTeam={id:'b',you:false,name:'Desert Vipers',color:'#b8860b',tier:3};
const fx=(o:Partial<ZbFixture>):ZbFixture=>({matchId:'m',round:1,playoffRound:null,home:you,away:a,homeSeed:null,awaySeed:null,status:'scheduled',score:null,yours:true,cpuMatchId:null,...o});
const season=(o:Partial<ZbSeason>):ZbSeason=>({seasonId:'s',status:'regular',round:1,coachTier:2,champion:null,standings:[],fixtures:[],...o});
describe('ZoneBowl season view (Step 109)',()=>{
 it('names the stage',()=>{
  expect(stageLabel(season({round:3}),'en')).toBe('Week 3 of 7');expect(stageLabel(season({round:8,status:'playoffs'}),'fr')).toBe('Demi-finales');
  expect(stageLabel(season({round:9,status:'playoffs'}),'en')).toBe('ZoneBowl');expect(stageLabel(season({status:'complete'}),'en')).toBe('Season over');
 });
 it('finds the coach’s game of the open round only',()=>{
  const s=season({round:2,fixtures:[fx({matchId:'r1',round:1,status:'settled',score:{home:21,away:7}}),fx({matchId:'r2',round:2}),fx({matchId:'o',round:2,yours:false,home:a,away:b})]});
  expect(nextGame(s)?.matchId).toBe('r2');
  expect(nextGame({...s,fixtures:s.fixtures.map(f=>f.matchId==='r2'?{...f,status:'settled' as const,score:{home:1,away:0}}:f)})).toBeNull();
  expect(nextGame({...s,status:'complete'})).toBeNull();
 });
 it('decides winners, void games to the better seed',()=>{
  expect(winnerOf(fx({status:'settled',score:{home:10,away:17}}))?.id).toBe('a');
  expect(winnerOf(fx({status:'void',homeSeed:3,awaySeed:2}))?.id).toBe('a');
  expect(winnerOf(fx({status:'locked'}))).toBeNull();
 });
 it('knows when the coach is out',()=>{
  const semi=fx({round:8,playoffRound:1,homeSeed:1,awaySeed:4});
  expect(eliminated(season({status:'regular'}))).toBe(false);
  expect(eliminated(season({status:'playoffs',round:8,fixtures:[{...semi,yours:false,home:a,away:b}]}))).toBe(true);
  expect(eliminated(season({status:'playoffs',round:8,fixtures:[semi]}))).toBe(false);
  expect(eliminated(season({status:'playoffs',round:9,fixtures:[{...semi,status:'settled',score:{home:3,away:9}}]}))).toBe(true);
 });
 it('writes game lines and errors in both languages',()=>{
  expect(gameLine(fx({status:'settled',score:{home:21,away:7}}),'en')).toBe('You vs Prairie Thunder · 21–7');
  expect(gameLine(fx({yours:false,home:a,away:b,status:'locked'}),'fr')).toBe('Prairie Thunder vs Desert Vipers · en cours');
  expect(zbError('ROUND_NOT_OPEN','en')).toBe('That game is not open yet.');expect(zbError('x','fr')).toBe('Action impossible.');
 });
 it('Step 110: sums up the season awards',()=>{
  expect(awardsLine(null,'en')).toBeNull();expect(awardsLine({place:null},'en')).toBeNull();
  expect(awardsLine({place:'champion',prizeCents:200000000,coachXp:3000,franchiseXp:2000,reputation:3,rings:33,athleteXp:300,athletes:1},'en'))
   .toBe('Champion: US$2,000,000 · +3000 coach XP · +2000 franchise XP · +3 reputation · 33 rings · +300 XP to 1 athlete(s)');
  expect(awardsLine({place:'semi-final',prizeCents:30000000,coachXp:500,franchiseXp:350,reputation:0},'fr')).toMatch(/^Demi-finaliste : 300[\s\u00a0\u202f]000/);
 });
 it('Step 111: names leagues and suggests one that fits the team',()=>{
  const lg=[[1,1,0.5],[1,2,0.75],[3,4,1],[5,6,1.5],[7,8,2],[8,8,3]].map(([a,b,m],i)=>({league:i+1,name:['Development','Bronze','Silver','Gold','Platinum','Elite'][i],tiers:[a,b] as [number,number],multiplier:m,open:true}));
  expect(leagueLine(lg[2],'en')).toBe('Silver · tiers 3–4 · rewards ×1');expect(leagueLine(lg[0],'fr')).toBe('Développement · niveau 1 · récompenses ×0,5');
  expect(suggestedLeague(lg,3)).toBe(3);expect(suggestedLeague(lg,1)).toBe(1);
  expect(suggestedLeague(lg.map(l=>({...l,open:l.league>=5})),10)).toBe(6);
 });
});
