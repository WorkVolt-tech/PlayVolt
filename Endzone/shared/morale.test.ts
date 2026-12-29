import {describe,it,expect} from 'vitest';
import {nextMorale,moraleComposure,startingMorale,validMorale} from './morale';
describe('persistent morale (Step 44)',()=>{
 it('moves once per match from result and playing time, drifting toward 70 (database parity values)',()=>{
  expect(nextMorale(70,{result:'win',plays:30})).toBe(74);
  expect(nextMorale(70,{result:'loss',plays:0})).toBe(67);
  expect(nextMorale(74,{result:'none',plays:0})).toBe(73);
  expect(nextMorale(100,{result:'win',plays:10})).toBe(100);
  expect(nextMorale(0,{result:'loss',plays:0})).toBe(0);
  expect(nextMorale(70,{result:'tie',plays:1})).toBe(70);expect(nextMorale(70,{result:'win',plays:1})).toBe(74);expect(nextMorale(60,{result:'tie',plays:1})).toBe(62);expect(nextMorale(60,{result:'tie',plays:0})).toBe(60);
  expect(nextMorale(50,{result:'tie',plays:5})).toBe(52);
  expect(()=>nextMorale(101,{result:'win',plays:1})).toThrow();expect(()=>nextMorale(70,{result:'x' as 'win',plays:1})).toThrow();
 });
 it('a losing streak lowers morale but recovery is possible; never leaves 0–100',()=>{
  let m=70;for(let i=0;i<30;i++)m=nextMorale(m,{result:'loss',plays:20});
  expect(m).toBeLessThan(70);expect(m).toBeGreaterThanOrEqual(0);
  for(let i=0;i<10;i++)m=nextMorale(m,{result:'win',plays:20});
  expect(m).toBeGreaterThan(40);
 });
 it('maps match morale to a bounded composure change and combines lifestyle',()=>{
  expect(moraleComposure(40)).toBe(-3);expect(moraleComposure(60)).toBe(-1);expect(moraleComposure(80)).toBe(1);expect(moraleComposure(90)).toBe(2);
  expect(moraleComposure(100)).toBe(3);expect(moraleComposure(0)).toBe(-3);expect(moraleComposure(70)).toBe(0);
  expect(startingMorale(74,undefined)).toBe(74);expect(startingMorale(undefined,76)).toBe(76);expect(startingMorale(95,80)).toBe(100);
  expect(validMorale(70)).toBe(true);expect(validMorale(70.5)).toBe(false);
 });
});

import {aiCareerRoster,newCareerState,chooseCareerLineup} from './careerScrimmage';
import {makeStartingRoster} from './coachRoster';
import {createMatch,settle} from './football';
describe('morale in the lineup',()=>{
 it('low starting morale lowers composure and high morale raises it, by at most 3',()=>{
  const st=newCareerState({home:aiCareerRoster('h',makeStartingRoster()),away:aiCareerRoster('a',makeStartingRoster())});
  const m=settle(createMatch(),{kind:'kickoff',spot:25,elapsed:0}).match;
  const base=chooseCareerLineup(m,st.rosters);
  st.rosters.home.forEach(p=>{p.lifestyleMorale=30;});st.rosters.away.forEach(p=>{p.lifestyleMorale=100;});
  const moved=chooseCareerLineup(m,st.rosters);
  for(const [i,p] of base.entries()){
   const d=(moved[i].ratings.composure??70)-(p.ratings.composure??70);
   if(p.team==='home')expect(d).toBeLessThan(0);else expect(d).toBeGreaterThan(0);
   expect(Math.abs(d)).toBeLessThanOrEqual(3);
  }
 });
 it('Culture Architect softens losses only (Step 48)',()=>{
  expect(nextMorale(70,{result:'loss',plays:30})).toBe(69);
  expect(nextMorale(70,{result:'loss',plays:30,cultureArchitect:3})).toBe(70);
  expect(nextMorale(70,{result:'win',plays:30,cultureArchitect:3})).toBe(nextMorale(70,{result:'win',plays:30}));
  expect(()=>nextMorale(70,{result:'loss',plays:30,cultureArchitect:4})).toThrow('INVALID_MORALE');
 });
});

