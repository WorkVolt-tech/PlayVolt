// Step 105: computer players level up, more slowly than real athletes.
import {describe,it,expect} from 'vitest';
import {aiGrowthLine,aiPointCost,growthBoostLine} from './coachRoster';
describe('computer player growth',()=>{
 it('costs more per point than a real athlete, much more above 80, up to 99',()=>{
  expect([aiPointCost(50),aiPointCost(60),aiPointCost(70),aiPointCost(79),aiPointCost(80),aiPointCost(90),aiPointCost(98),aiPointCost(99)]).toEqual([800,800,1200,1560,1600,2800,3760,null]);
  // From 60 to 80 and from 80 to 99, in full-game wins (200 XP each).
  const total=(a:number,b:number)=>{let n=0;for(let r=a;r<b;r++)n+=aiPointCost(r)!;return n;};
  expect(total(60,90)).toBe(45000);expect(total(60,99)).toBe(74520);
  // A real athlete: level k -> k+1 costs 100 + 50k XP for 5 attribute points, spent on the 4 attributes behind his match
  // stats. 50 -> 90 in those 4 is 160 points, 20 at creation, so 28 levels: about half the computer player's 60 -> 90.
  const realXp=(levels:number)=>100*levels+25*levels*(levels-1);
  expect(realXp(28)).toBe(21700);expect(total(60,90)/realXp(28)).toBeGreaterThan(2);
 });
 it('shows the progress line',()=>{
  expect(aiGrowthLine('en',{rating:62,growthXp:150,pointCostXp:440})).toBe('Next point: 150/440 XP');
  expect(aiGrowthLine('fr',{rating:99,growthXp:0,pointCostXp:null})).toBe('Maximum atteint');
  expect(aiGrowthLine('en',{rating:62,growthXp:150,pointCostXp:440},35)).toBe('Next point: 150/440 XP (+35% coach)');
  expect(aiGrowthLine('fr',{rating:62,growthXp:150,pointCostXp:440},35)).toBe('Prochain point : 150/440 XP (+35 % entraîneur)');
  expect(growthBoostLine('en',{development:0,trainingSpecialist:0,rookieDeveloper:0,superstarMaker:0})).toBe('');
  expect(growthBoostLine('en',{development:20,trainingSpecialist:15,rookieDeveloper:30,superstarMaker:10})).toBe('Your computer players’ growth: +35% for all · +30% more at 23 or younger · +10% more at 80+ (max +100%)');
  expect(growthBoostLine('fr',{development:0,trainingSpecialist:0,rookieDeveloper:15,superstarMaker:0})).toBe('Croissance de vos joueurs IA : +15 % de plus à 23 ans ou moins (max +100 %)');
 });
});
