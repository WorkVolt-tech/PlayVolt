import {describe,it,expect} from 'vitest';
import {validTalkOptions,talkOrder,type TalkRow} from './postMatchTalkView';
const row=(slot:number,topics:TalkRow['topics'],talk:TalkRow['talk']=null):TalkRow=>({slot,name:'P'+slot,position:'LB',human:false,topics,morale:70,talk});
describe('post-match talk view',()=>{
 it('validates options',()=>{
  expect(validTalkOptions({matchId:null,players:[]})).toBe(true);
  expect(validTalkOptions({matchId:'m',players:[row(1,['praise'])]})).toBe(true);
  expect(validTalkOptions({matchId:'m',players:[row(1,[])]})).toBe(false);
  expect(validTalkOptions({matchId:'m',players:[row(1,['shout' as never])]})).toBe(false);
  expect(validTalkOptions({matchId:'m',players:[row(1,['praise'],{topic:'praise',reaction:'angry' as never})]})).toBe(false);
 });
 it('orders conduct first and finished talks last',()=>{
  expect(talkOrder([row(1,['praise']),row(2,['playing-time']),row(3,['conduct','defeat']),row(4,['conduct'],{topic:'conduct',reaction:'neutral'}),row(5,['praise','defeat'])]).map(r=>r.slot)).toEqual([3,2,5,1,4]);
 });
});
