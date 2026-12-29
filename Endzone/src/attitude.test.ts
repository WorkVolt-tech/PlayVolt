import {expect,it} from 'vitest';
import {adviceLine,recommendedAttitude,talkAdvice,talkLine,validAbsent,validAttitude,type Attitude} from './attitude';
import {PERSONALITY_TRAITS,type Personality} from '../shared/personality';
const person=(over:Partial<Personality>)=>({...Object.fromEntries(PERSONALITY_TRAITS.map(t=>[t,70])),...over}) as Personality;
const att=(over:Partial<Attitude>={}):Attitude=>({focus:null,gained:{professionalism:0,discipline:0,composure:0},comes:90,leader:null,...over});
it('accepts only real attitude data',()=>{
 expect(validAttitude(att({focus:'discipline',leader:'Theo Santos'}))).toBe(true);
 for(const bad of [null,{},att({focus:'luck' as never}),att({comes:1.5}),att({gained:{professionalism:21,discipline:0,composure:0}})])expect(validAttitude(bad)).toBe(false);
});
it('recommends professionalism to those who skip practice, then the weaker match trait',()=>{
 expect(recommendedAttitude(person({discipline:48}),att({comes:77}))).toBe('professionalism');
 expect(recommendedAttitude(person({discipline:48}),att())).toBe('discipline');
 expect(recommendedAttitude(person({composure:48}),att())).toBe('composure');
 expect(recommendedAttitude(person({discipline:48}),att({comes:77,gained:{professionalism:20,discipline:0,composure:0}}))).toBe('discipline');
});
it('reads his character before a talk',()=>{
 expect(talkAdvice({respect:77,temperament:74,loyalty:70})).toBe('supportive');
 expect(talkAdvice({respect:85,temperament:80,loyalty:60})).toBe('strict');
 expect(talkAdvice({respect:48,temperament:50,loyalty:60})).toBe('supportive');
 expect(adviceLine({respect:48,temperament:50,loyalty:60},'en')).toMatch(/badly/);
});
it('tells what a talk did',()=>{
 expect(talkLine({approach:'strict',reaction:'receptive',gain:5,morale:0},'en')).toBe('He took it to heart · professionalism +5');
 expect(talkLine({approach:'strict',reaction:'resistant',gain:0,morale:-4},'fr')).toBe('Il n’a rien voulu entendre · moral −4');
 const p={practiceId:'p',slot:1,name:'A',position:'QB',respect:70,temperament:70,loyalty:70,talk:null};
 expect(validAbsent([p])).toHaveLength(1);expect(validAbsent([{...p,talk:{}}])).toBeNull();
});
