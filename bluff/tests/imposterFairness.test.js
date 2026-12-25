import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {WORD_DATA} from '../src/data.js';
import {IMPOSTER_HINT_GROUPS,imposterHintFor,privatePracticeHint} from '../src/imposterHints.js';
import {createMatch,addClue,displayedClues} from '../src/engine.js';
import {orderedOnlineClues,previousReveals} from '../src/roundView.js';
test('all 300 words have a bilingual, non-singleton private association mirrored in SQL',()=>{
 const migration=readFileSync(new URL('../supabase/migrations/20261225234524_bluff_imposter_fairness.sql',import.meta.url),'utf8');
 const mapped=new Set();
 for(const [en,fr,group] of IMPOSTER_HINT_GROUPS){
  const words=group.split(',');assert.ok(words.length>=3);assert.notEqual(en,fr);
  for(const word of words){
   assert.ok(!mapped.has(word));mapped.add(word);
   assert.deepEqual(imposterHintFor(word),{en,fr});
   assert.ok(migration.includes("'"+word.replaceAll("'","''")+"'"));
   assert.ok(!en.toLowerCase().includes(word.toLowerCase()),word);
  }
 }
 assert.deepEqual([...mapped].sort(),WORD_DATA.map(w=>w.word).sort());
});
test('practice hint is only provided to its imposter, not innocent roles or spectators',()=>{
 const m={word:'Piano',roles:{a:{role:'imposter'},b:{role:'crewmate'},c:{role:'accomplice'},d:{role:'detective'}}};
 assert.ok(privatePracticeHint(m,'a')?.fr);for(const id of ['b','c','d','spectator'])assert.equal(privatePracticeHint(m,id),null);
});
test('reveals use stable order independent of submission order and preserve swap author association',()=>{
 const p=Array.from({length:4},(_,i)=>({id:String(i)}));const m={...createMatch(p,{},()=>.2),clueOrder:{1:['2','0','3','1'],2:['1','3','2','0']}};
 const write=ids=>ids.reduce((acc,id)=>addClue(acc,id,1,'clue '+id),m);
 assert.deepEqual(displayedClues(write(['0','1','2','3']),1).map(c=>c.id),['2','0','3','1']);
 assert.deepEqual(displayedClues(write(['3','2','1','0']),1).map(c=>c.id),['2','0','3','1']);
 const swap={...write(['0','1','2','3']),chaos:{type:'swap_clues'}};
 assert.equal(displayedClues(swap,1).find(c=>c.id==='0').text,'clue 1');
 const online=[{id:'c',round:1},{id:'a',round:1},{id:'b',round:2}];
 assert.deepEqual(orderedOnlineClues(online).map(x=>x.id),['a','c','b']);assert.equal(online[0].id,'c');
});
test('second round recall contains only previously unlocked other-player clues',()=>{
 const items=[{id:'visible',round:1,text:'keyboard'},{id:'hidden',round:1,text:null},{id:'self',round:1,text:'music',own:true},{id:'future',round:2,text:'keys'}];
 assert.deepEqual(previousReveals(items).map(x=>x.id),['visible']);
});
