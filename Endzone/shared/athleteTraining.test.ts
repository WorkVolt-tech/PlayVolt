import {describe,it,expect} from 'vitest';
import {createProgress,grantXP,xpForLevel} from './athleteProgress';
import {aiTalent,AI_RARITY,filmStudy,FILM_STUDY_COOLDOWN_MS,USER_POTENTIAL,TRAITS} from './athleteTraining';
describe('athlete talent and film study',()=>{
 it('preserves proposed exact AI rarity distribution without rolling user potential',()=>{const counts:Record<string,number>={};for(let i=0;i<10000;i++){const t=aiTalent(i);counts[t.name]=(counts[t.name]??0)+1;}for(const r of AI_RARITY)expect(counts[r.name]).toBe(r.weight);expect(USER_POTENTIAL).toBe(75);expect(TRAITS).toHaveLength(7);expect(()=>aiTalent(10000)).toThrow();});
 it('enforces rolling cooldown and grants level points once',()=>{const a=filmStudy(createProgress('QB'),1000,null);expect(a.awardedXP).toBe(50);expect(()=>filmStudy(a.progress,1001,1000)).toThrow('TRAINING_COOLDOWN');const b=filmStudy(a.progress,a.nextAt,1000);expect(b.progress.level).toBe(2);expect(b.progress.attributePoints).toBe(25);expect(b.progress.skillPoints).toBe(2);expect(b.nextAt).toBe(1000+2*FILM_STUDY_COOLDOWN_MS);});
 it('clamps training XP at level 100',()=>{const a=grantXP(createProgress('P'),xpForLevel(100));const r=filmStudy(a,1000,null);expect(r.awardedXP).toBe(0);expect(r.progress).toEqual(a);});
});
