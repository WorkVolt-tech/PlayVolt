import {describe,expect,it} from 'vitest';
import {cashLine,resultLine,rewardsLine,validRewards} from './matchRewardsView';
import {gameLine} from './ComputerTeams';

const settled={status:'settled',kind:'cpu',opponent:'Midtown Monarchs',score:{you:24,them:17},noContest:false,coachXp:240,franchiseXp:210,
 players:[{name:'Kai Kim',position:'QB',plays:70,xp:200},{name:'Reserve',position:'K',plays:0,xp:0},{name:'Bo Lee',position:'RB',plays:50,xp:190}]};

describe('match rewards view',()=>{
 it('accepts settled, pending and aborted; rejects anything else',()=>{
  expect(validRewards({status:'pending'})).toEqual({status:'pending'});
  expect(validRewards({status:'aborted'})).toEqual({status:'aborted'});
  expect(validRewards(null)).toBeNull();expect(validRewards({status:'weird'})).toBeNull();
  const v=validRewards({...settled,players:[...settled.players,{name:3}]});
  expect(v?.status==='settled'&&v.players).toHaveLength(3);
 });
 it('says who won and by how much',()=>{
  const r=validRewards(settled);if(r?.status!=='settled')throw Error();
  expect(resultLine(r,'en')).toBe('Won 24–17 vs Midtown Monarchs');
  expect(resultLine({...r,score:{you:13,them:74}},'fr')).toBe('Défaite 13–74 contre Midtown Monarchs');
  expect(resultLine({...r,score:{you:7,them:7}},'en')).toBe('Tied 7–7 vs Midtown Monarchs');
  expect(resultLine({...r,noContest:true},'en')).toBe('No contest · 24–17 vs Midtown Monarchs');
 });
 it('adds up the XP, counting only players who earned some',()=>{
  const r=validRewards(settled);if(r?.status!=='settled')throw Error();
  expect(rewardsLine(r,'en')).toBe('Coach +240 XP · Franchise +210 XP · 2 players +390 XP');
  expect(rewardsLine({...r,coachXp:1500},'en')).toContain('Coach +1,500 XP');
 });
 it('shows the money the match paid, and nothing when it paid none',()=>{
  const r=validRewards({...settled,cashCents:14000000});if(r?.status!=='settled')throw Error();
  expect(cashLine(r,'en')).toBe('+$140,000 for your team');expect(cashLine(r,'fr')).toMatch(/^\+140.000.\$ pour votre équipe$/);
  expect(cashLine({...r,cashCents:0},'en')).toBeNull();
  const old=validRewards(settled);expect(old?.status==='settled'&&cashLine(old,'en')).toBeNull();
 });
 it('lists a computer game from the coach’s side',()=>{
  expect(gameLine({matchId:'m',team:'Desert Vipers',score:{home:13,away:74},closedAt:'2026-12-27T00:00:00Z',coachXp:90},false)).toBe('L 13–74 vs Desert Vipers · coach +90 XP');
  expect(gameLine({matchId:'m',team:'Desert Vipers',score:{home:30,away:3},closedAt:'2026-12-27T00:00:00Z',coachXp:null},true)).toBe('V 30–3 contre Desert Vipers');
 });
});
