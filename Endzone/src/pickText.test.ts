import {describe,expect,it} from 'vitest';
import {positions,positionAttributes} from '../shared/athleteProgress';
import {ATHLETE_PATHS,ATHLETE_SKILLS,SPECIALIZATION_BOOSTS} from '../shared/athleteSkills';
import {TRAITS} from '../shared/athleteTraining';
import {attributeText,SKILL_TEXT,TRAIT_TEXT,pathText,NOT_YET} from './pickText';
const universal=['stamina','discipline','durability','confidence','intelligence','strength','speed'];
describe('Step 140: every pick says what it does',()=>{
 it('covers every attribute of every position, in both languages',()=>{
  for(const p of positions)for(const k of [...universal,...positionAttributes[p]]){const t=attributeText(p,k);for(const s of t.text)expect(s.length,p+' '+k).toBeGreaterThan(10);if(!t.off)expect(t.text[0]).not.toBe(NOT_YET[0]);}
 });
 it('marks exactly the attributes a match does not read',()=>{
  const off=positions.flatMap(p=>[...universal,...positionAttributes[p]].filter(k=>attributeText(p,k).off&&!['discipline','confidence','intelligence'].includes(k)).map(k=>p+' '+k));
  expect(off).toEqual(['QB strength','OL awareness','K strength','P strength']);
 });
 it('covers every skill, trait and evolution path',()=>{
  for(const s of ATHLETE_SKILLS)expect(SKILL_TEXT[s.name].text.every(t=>t.length>10),s.name).toBe(true);
  for(const t of TRAITS)expect(TRAIT_TEXT[t].text.length,t).toBe(2);
  for(const p of positions)for(let i=0;i<ATHLETE_PATHS[p].length;i++)for(const t of pathText(p,i)){expect(t,p+i).not.toContain('undefined');expect(SPECIALIZATION_BOOSTS[p][i].length).toBeGreaterThan(0);}
  expect(pathText('QB',1)[0]).toBe('+2 per stage in matches: staying up when tackled and passing accuracy.');
 });
});
