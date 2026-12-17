import {describe,it,expect} from 'vitest';
import {positions,createProgress,grantXP,xpForLevel,type Position} from './athleteProgress';
import {ATHLETE_PATHS,ATHLETE_SKILLS,ACTIVE_MATCH_SKILLS,SPECIALIZATION_BOOSTS,specializationBoosts,validMatchSpecialization,availableSkills,unlockAthleteSkill,evolveAthlete,type AthleteBuild} from './athleteSkills';
const build=(position:Position,level:number):AthleteBuild=>({...grantXP(createProgress(position),xpForLevel(level)),skills:{},specialization:null,specializationRank:0});
describe('athlete skill and evolution rules',()=>{
 it('defines 36 complete paths and 18 conditional skills',()=>{expect(ATHLETE_SKILLS).toHaveLength(18);for(const p of positions){expect(ATHLETE_PATHS[p]).toHaveLength(3);expect(ATHLETE_PATHS[p].every(x=>x.length===3)).toBe(true);expect(availableSkills(p).length).toBeGreaterThanOrEqual(4);}});
 it('enforces position, level, budget and rank limits',()=>{let p=build('QB',5);expect(()=>unlockAthleteSkill(p,'Sticky Hands')).toThrow('SKILL_LOCKED');expect(()=>unlockAthleteSkill(p,'Pocket Escape')).toThrow('SKILL_LOCKED');expect(()=>unlockAthleteSkill({...p,skillPoints:0},'Eagle Eye')).toThrow('INSUFFICIENT_POINTS');const old=p;p=unlockAthleteSkill(unlockAthleteSkill(unlockAthleteSkill(p,'Eagle Eye'),'Eagle Eye'),'Eagle Eye');expect(p.skills['Eagle Eye']).toBe(3);expect(p.skillPoints).toBe(old.skillPoints-3);expect(old.skills).toEqual({});expect(()=>unlockAthleteSkill(p,'Eagle Eye')).toThrow('SKILL_CAP');});
 it('locks each path and gates all 3 stages at 15/35/60',()=>{for(const pos of positions){for(let path=0;path<3;path++){let p=build(pos,14);expect(()=>evolveAthlete(p,path)).toThrow('SPECIALIZATION_LOCKED');p=evolveAthlete({...p,level:15},path);expect(()=>evolveAthlete(p,(path+1)%3)).toThrow('INVALID_PATH');expect(()=>evolveAthlete(p,path)).toThrow('SPECIALIZATION_LOCKED');p=evolveAthlete({...p,level:35},path);expect(p.specializationRank).toBe(2);p=evolveAthlete({...p,level:60},path);expect(p.specializationRank).toBe(3);expect(()=>evolveAthlete(p,path)).toThrow('SPECIALIZATION_LOCKED');}}});
});

describe('specialization match effects',()=>{
 it('covers every position and path, scaling each bonus by the earned stage',()=>{
  expect(ACTIVE_MATCH_SKILLS).toHaveLength(18);
  for(const position of positions)for(let path=0;path<3;path++){
   expect(SPECIALIZATION_BOOSTS[position][path].length).toBeGreaterThan(0);
   expect(Object.values(specializationBoosts(position,{path,rank:1})).every(n=>n===2)).toBe(true);
   expect(Object.values(specializationBoosts(position,{path,rank:3})).every(n=>n===6)).toBe(true);
  }
  expect(specializationBoosts('RB',undefined)).toEqual({});
 });
 it('rejects invalid paths and ranks before the required level',()=>{
  expect(validMatchSpecialization(14,0,1)).toBe(false);
  expect(validMatchSpecialization(15,0,1)).toBe(true);
  expect(validMatchSpecialization(59,2,3)).toBe(false);
  expect(validMatchSpecialization(60,2,3)).toBe(true);
  expect(validMatchSpecialization(100,3,3)).toBe(false);
  expect(validMatchSpecialization(100,null,0)).toBe(true);
 });
});
