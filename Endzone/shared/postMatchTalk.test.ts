import {describe,it,expect} from 'vitest';
import {eligibleTopics,talkScore,talkReaction,talkEffects} from './postMatchTalk';
const listener={respect:70,professionalism:70,temperament:70,morale:70,hothead:false};
const coach={authority:0,mediator:0,motivator:0};
describe('post-match talks',()=>{
 it('only offers topics backed by what happened',()=>{
  expect(eligibleTopics({plays:30,personalFlags:0,deliberateFlags:0,disqualified:false,result:'win'})).toEqual(['praise']);
  expect(eligibleTopics({plays:30,personalFlags:1,deliberateFlags:0,disqualified:false,result:'loss'})).toEqual(['conduct','defeat']);
  expect(eligibleTopics({plays:0,personalFlags:0,deliberateFlags:0,disqualified:false,result:'loss'})).toEqual(['playing-time']);
  expect(eligibleTopics({plays:1,personalFlags:0,deliberateFlags:0,disqualified:false,result:'loss'})).toEqual(['praise','defeat']);
  expect(eligibleTopics({plays:0,personalFlags:0,deliberateFlags:0,disqualified:true,result:'tie'})).toEqual(['conduct','playing-time']);
 });
 it('reaction depends on personality, morale, earned hothead and the coach skill for the topic',()=>{
  expect(talkScore('conduct',listener,coach)).toBe(400);expect(talkReaction(400)).toBe('neutral');
  expect(talkReaction(talkScore('conduct',listener,{...coach,authority:2}))).toBe('receptive');
  expect(talkReaction(talkScore('praise',listener,{...coach,authority:3}))).toBe('neutral');
  expect(talkReaction(talkScore('conduct',{...listener,hothead:true,temperament:45},coach))).toBe('resistant');
  expect(talkScore('defeat',{respect:90,professionalism:80,temperament:60,morale:50,hothead:false},{...coach,motivator:3})).toBe(400+80+30-30-40+90);
 });
 it('maps effects and reputation evidence',()=>{
  expect(talkEffects('conduct','receptive')).toEqual({morale:-1,heat:-3,support:0,strict:1,friction:0});
  expect(talkEffects('conduct','resistant')).toEqual({morale:-4,heat:2,support:0,strict:1,friction:1});
  expect(talkEffects('defeat','receptive')).toEqual({morale:4,heat:0,support:1,strict:0,friction:0});
 });
});
