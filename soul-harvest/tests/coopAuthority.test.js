import test from 'node:test';
import assert from 'node:assert/strict';
import {createCoopMatch,submitCoopInput,tickCoopMatch,coopSnapshot,restoreCoopMatch} from '../src/server/coopMatch.js';
import {createPreviewRoom} from '../src/server/previewRoom.js';
test('cooperative enemy damage is determined by the server and only valid inputs are accepted',()=>{
 const m=createCoopMatch([{defense:'dash'},{defense:'guard'}]),seq=[0,0];
 assert.equal(submitCoopInput(m,0,{seq:1,held:{right:true},damage:99999}),false);
 assert.equal(submitCoopInput(m,0,{seq:1,held:{x:700}}),false);
 assert.equal(submitCoopInput(m,0,{seq:1,held:{attack:true},target:'sentinel'}),false);
 for(let i=0;i<600&&!m.result;i++){
  for(let id=0;id<2;id++){
   const f=m.fighters[id],dx=m.enemies[0].x-f.x;
   if(!f.dead)assert.ok(submitCoopInput(m,id,{seq:++seq[id],held:{right:dx>40,left:dx< -40,attack:i%30===0,defense:false}}));
  }
  tickCoopMatch(m);
  assert.ok(m.fighters.every(f=>Number.isFinite(f.x)&&Number.isFinite(f.y)&&Number.isFinite(f.hp)));
 }
 assert.equal(m.result?.reason,'victory');assert.equal(m.enemies[0].hp,0);
 assert.ok(m.fighters.every(f=>f.hp>=0&&f.hp<=f.maxHp));
 assert.equal(coopSnapshot(m).fighters.some(f=>f.input),false);
 const restored=restoreCoopMatch(m);
 assert.equal(restored.tick,m.tick);assert.equal(restored.enemies[0].hp,0);
});
test('one attack cannot repeatedly damage the same enemy',()=>{
 const m=createCoopMatch([{defense:'guard'}]);
 m.fighters[0].x=m.enemies[0].x-42;
 assert.ok(submitCoopInput(m,0,{seq:1,held:{attack:true}}));
 assert.equal(submitCoopInput(m,0,{seq:1,held:{attack:true}}),false);
 for(let i=0;i<20;i++)tickCoopMatch(m);
 assert.equal(m.enemies[0].maxHp-m.enemies[0].hp,18);
});
test('cooperative room pauses on disconnect and resumes only with correct credential',()=>{
 let n=0,saved;
 const room=createPreviewRoom({mode:'coop',token:()=>String(++n).padStart(32,'0'),persist:s=>{saved=s;}});
 const messages=[],a={send:m=>messages.push(m)},b={send:()=>{}},c={send:()=>{}};
 assert.ok(room.receive(a,{type:'join',name:'A',build:{defense:'guard'}}));
 assert.ok(room.receive(b,{type:'join',name:'B',build:{defense:'dash'}}));
 const credential=messages.find(m=>m.type==='seat').credential;
 for(let i=0;i<12;i++)room.tick();
 const before=room.publicState().match.tick;room.disconnect(a);
 for(let i=0;i<60;i++)room.tick();
 assert.equal(room.publicState().match.tick,before);
 assert.equal(room.receive(c,{type:'resume',credential:'invalid'}),false);
 assert.ok(room.receive(c,{type:'resume',credential}));room.tick();
 assert.equal(room.publicState().match.tick,before+1);
 assert.equal(saved.version,'coop-authority-v1');
});
