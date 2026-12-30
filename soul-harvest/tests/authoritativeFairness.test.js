import test from 'node:test';
import assert from 'node:assert/strict';
import {createPreviewMatch,tickMatch,submitInput} from '../src/server/previewMatch.js';
import {createPreviewRoom} from '../src/server/previewRoom.js';
const build=skill=>({skill,defense:'dash'});
function simultaneous(skill,reverse=false){
 const m=createPreviewMatch([build(skill),build(skill)]);
 m.fighters[0].x=240;m.fighters[1].x=320;
 for(const f of m.fighters){f.hp=1;submitInput(m,f.id,{seq:0,held:{cast:true}});}
 tickMatch(m);if(reverse)m.effects.reverse();
 for(let i=0;i<150&&!m.result;i++)tickMatch(m);
 return m;
}
for(const skill of ['grave','blood','rime','sun','storm','ash','thorn','rot','void']){
 test('simultaneous lethal '+skill+' resolves both seats regardless of cast order',()=>{
  const a=simultaneous(skill),b=simultaneous(skill,true);
  assert.equal(a.result.winner,null);assert.equal(b.result.winner,null);
  assert.equal(a.result.reason,'knockout');
  assert.deepEqual(a.fighters.map(f=>f.hp),[0,0]);
  assert.deepEqual(b.fighters.map(f=>f.hp),[0,0]);
  assert.equal(a.result.tick,b.result.tick);
 });
}
test('waiting and paused heartbeats do not write checkpoints or accept queued inputs',()=>{
 let writes=0,n=0;const peer=()=>({send(){}});
 const r=createPreviewRoom({token:()=>String(++n).padStart(64,'a'),persist:()=>writes++}),a=peer(),b=peer();
 r.receive(a,{type:'join',name:'A',build:build('grave')});
 const initial=writes;for(let i=0;i<120;i++)r.tick();assert.equal(writes,initial);
 r.receive(b,{type:'join',name:'B',build:build('grave')});
 for(let i=0;i<60;i++)r.tick();assert.ok(writes>initial);
 r.disconnect(b);const paused=writes,tick=r.publicState().match.tick;
 assert.equal(r.receive(a,{type:'input',seq:0,held:{cast:true}}),false);
 for(let i=0;i<120;i++)r.tick();assert.equal(writes,paused);assert.equal(r.publicState().match.tick,tick);
 for(let i=0;i<1080;i++)r.tick();assert.equal(r.publicState().match.result.reason,'disconnect');assert.ok(writes>paused);
 const done=writes;for(let i=0;i<120;i++)r.tick();assert.equal(writes,done);
});
