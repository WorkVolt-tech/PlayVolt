import {describe,it,expect} from 'vitest';
import {validMatchSkills,matchSkillRank} from './athleteSkills';
import {formation,breakawayScale,fumbleChance,stripChance,attemptTackle,contestCatch} from './simulation';
import {exhibitionStart} from './exhibitionScenario';
describe('earned match skills',()=>{
 it('accepts only unlocked position-eligible ranks',()=>{
  expect(validMatchSkills('RB',10,{'Iron Grip':3,'Bulldozer':1})).toBe(true);
  expect(validMatchSkills('RB',4,{'Iron Grip':1})).toBe(false);
  expect(validMatchSkills('QB',25,{'Iron Grip':1})).toBe(false);
  expect(validMatchSkills('RB',25,{'Iron Grip':4})).toBe(false);
  expect(validMatchSkills('RB',25,{'Imaginary Skill':1})).toBe(false);
  expect(matchSkillRank(undefined,'Breakaway')).toBe(0);
 });
 it('reduces fumbles and strips without eliminating them',()=>{
  const players=formation(exhibitionStart()),p=players[1],q=players[11];
  const base=fumbleChance(p,q),strip=stripChance(p,q);
  p.rating.skills={'Iron Grip':3};
  expect(fumbleChance(p,q)).toBeLessThan(base);
  expect(fumbleChance(p,q)).toBeGreaterThan(0);
  expect(stripChance(p,q)).toBeLessThan(strip);
 });
 it('uses Breakaway only with space and sufficient stamina',()=>{
  const players=formation(exhibitionStart()),p=players[1],q=players[11];
  Object.assign(p,{x:30,y:20});Object.assign(q,{x:40,y:20});
  p.rating.skills={Breakaway:3};
  expect(breakawayScale(p,[q])).toBeGreaterThan(1);
  q.x=32;expect(breakawayScale(p,[q])).toBe(1);
  q.x=40;p.rating.fatigue=70;expect(breakawayScale(p,[q])).toBe(1);
 });
 it('improves controlled tackle outcomes by a bounded amount',()=>{
  const players=formation(exhibitionStart()),p=players[1],q=players[11];
  p.rating.strength=q.rating.strength=70;p.rating.skill=q.rating.skill=70;
  expect(attemptTackle(structuredClone(p),structuredClone(q),.64)).toBe(false);
  q.rating.skills={'Sure Tackle':3};
  expect(attemptTackle(structuredClone(p),structuredClone(q),.64)).toBe(true);
  expect(attemptTackle(structuredClone(p),structuredClone(q),.99)).toBe(false);
 });
 it('improves a contested catch without automatic possession',()=>{
  const players=formation(exhibitionStart()),p=players[7],q=players[18];
  Object.assign(p,{x:30,y:20});Object.assign(q,{x:30.5,y:20});
  p.rating.catching=80;q.rating.interception=65;
  const ball={x:30,y:20,height:1};
  expect(contestCatch(p,[q],ball,()=>.65)).toBeNull();
  p.rating.skills={'Sticky Hands':3};
  expect(contestCatch(p,[q],ball,()=>.65)?.player.id).toBe(p.id);
  expect(contestCatch(p,[q],ball,()=>.99)).toBeNull();
 });
});
