import {describe,it,expect} from 'vitest';
import {nextTraitRecord,freshTraitRecord,validEvolvingTraits,evolvingRatingEffects,type TraitEvidence,type TraitRecord} from './evolvingTraits';
const clean:TraitEvidence={plays:30,personalFlags:0,deliberateFlags:0,disqualified:false};
const dirty:TraitEvidence={plays:30,personalFlags:2,deliberateFlags:1,disqualified:false};
const run=(seq:[TraitEvidence,'win'|'loss'|'tie'|'none'][],r:TraitRecord=freshTraitRecord())=>seq.reduce((a,[e,res])=>nextTraitRecord(a,e,res),r);
describe('evolving traits',()=>{
 it('earns Professional after ten clean matches and loses it on the first dirty one',()=>{
  const nine=run(Array(9).fill([clean,'win']));expect(nine.traits).toEqual([]);
  const ten=nextTraitRecord(nine,clean,'win');expect(ten.traits).toEqual(['Professional']);
  expect(nextTraitRecord(ten,{...clean,personalFlags:1},'win').traits).toEqual([]);
 });
 it('Hothead from repeated personal/deliberate fouls with hysteresis, and it blocks Professional',()=>{
  const a=nextTraitRecord(freshTraitRecord(),dirty,'win');expect(a).toMatchObject({heat:10,traits:['Hothead']});
  const b=run(Array(3).fill([clean,'win']),a);expect(b.heat).toBe(5.12);expect(b.traits).toEqual(['Hothead']);
  const c=nextTraitRecord(b,clean,'win');expect(c.heat).toBe(4.1);expect(c.traits).toEqual([]);
 });
 it('Troublemaker from close ejections; Resilient from clean losses; no-contest and short appearances change nothing',()=>{
  const dq={...clean,disqualified:true};
  const t=run([[dq,'loss'],[clean,'win'],[dq,'loss']]);expect(t.dqScore).toBe(1.72);expect(t.traits).toContain('Troublemaker');
  const r=run([[clean,'loss'],[clean,'win'],[clean,'loss'],[clean,'loss']]);expect(r).toMatchObject({cleanLosses:3,traits:['Resilient']});
  expect(nextTraitRecord(r,{...clean,deliberateFlags:1},'win').traits).toEqual([]);
  expect(nextTraitRecord(r,dirty,'none')).toEqual(r);expect(nextTraitRecord(r,{...dirty,plays:0},'loss')).toEqual(r);expect(nextTraitRecord(r,{...clean,plays:1},'win').cleanStreak).toBe(r.cleanStreak+1);
 });
 it('validates and maps effects',()=>{
  expect(validEvolvingTraits(['Hothead','Resilient'])).toBe(true);
  expect(validEvolvingTraits(['Hothead','Hothead'])).toBe(false);expect(validEvolvingTraits(['Diva'])).toBe(false);
  expect(evolvingRatingEffects(['Hothead','Troublemaker','Resilient','Professional'])).toEqual({discipline:-6,composure:4,temperament:-8,reception:6});
 });
 it('a Mentor coach cools a hothead faster (Step 48)',()=>{
  const hot=nextTraitRecord(freshTraitRecord(),dirty,'win');
  expect(nextTraitRecord(hot,clean,'win',0).heat).toBe(8);
  expect(nextTraitRecord(hot,clean,'win',3).heat).toBe(6.5);
  const twice=nextTraitRecord(nextTraitRecord(hot,clean,'win',3),clean,'win',3);
  expect(twice.heat).toBe(4.23);expect(twice.traits).toEqual([]);
 });
 it('Selfish from repeated forced throws, with hysteresis; it blocks Professional (Step 53)',()=>{
  const ten=run(Array(10).fill([clean,'win']));expect(ten.traits).toEqual(['Professional']);
  const one=nextTraitRecord(ten,{...clean,forcedThrows:2},'win');expect(one).toMatchObject({selfish:2,traits:['Professional']});
  const two=nextTraitRecord(one,{...clean,forcedThrows:2},'win');expect(two).toMatchObject({selfish:3.6,traits:['Selfish']});
  const cool=run([[clean,'win'],[clean,'win']],two);expect(cool.selfish).toBe(2.3);expect(cool.traits).toEqual(['Selfish']);
  const off=nextTraitRecord(cool,clean,'win');expect(off.selfish).toBe(1.84);expect(off.traits).toEqual(['Selfish']);
  const gone=nextTraitRecord(off,clean,'win');expect(gone.selfish).toBe(1.47);expect(gone.traits).toEqual(['Professional']);
  expect(nextTraitRecord(two,{...clean,forcedThrows:5,plays:0},'win')).toEqual(two);
 });
});
