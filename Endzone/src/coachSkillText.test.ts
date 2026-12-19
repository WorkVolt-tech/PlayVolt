import {describe,it,expect} from 'vitest';
import {SKILL_TREES} from '../shared/coachProgress';
import {TREE_LABELS,SKILL_EFFECTS} from './coachSkillText';
describe('coach skill text',()=>{
 it('labels every tree and describes every People Management skill in both languages',()=>{
  expect(Object.keys(TREE_LABELS).sort()).toEqual(Object.keys(SKILL_TREES).sort());
  for(const s of SKILL_TREES.people)expect(SKILL_EFFECTS[s]?.every(t=>t.length>10)).toBe(true);
 });
});
