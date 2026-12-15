import test from 'node:test';
import assert from 'node:assert/strict';
import {createStoryCharacterLoader} from '../src/server/storyCharacter.js';
import {createRecoverableStoryMap,restoreRecoverableStoryMap,STORY_RECOVERY_MAX_FRAMES} from '../src/server/storyRecovery.js';
const load=createStoryCharacterLoader({readApprovedCharacter:()=>null});
async function seats(){
 const progress=(await load({id:'template',guest:true})).progress;
 const account=createStoryCharacterLoader({readApprovedCharacter:id=>({approved:true,userId:id,progress:{...progress,soulInv:{bat:1},equip:['bat',null]}})});
 return [{character:await account({id:'account',guest:false,userId:'u'}),spawn:{x:650,y:332}},{character:await load({id:'guest',guest:true}),spawn:{x:650,y:332}}];
}
test('seeded replay restores pending bat effects, input acknowledgements and future combat',async()=>{
 const a=createRecoverableStoryMap('road1',{seats:await seats(),seed:12345});
 a.submit('account',{seq:0,held:{skill1:true}});a.submit('guest',{seq:0,held:{left:true}});
 for(let i=0;i<12;i++)a.tick();
 const cp=JSON.parse(JSON.stringify(a.recoveryCheckpoint()));
 const b=restoreRecoverableStoryMap(cp,{seats:await seats()});
 assert.deepEqual(b.recoveryCheckpoint(),cp);
 assert.equal(b.submit('account',{seq:0,held:{}}),false);
 for(let i=0;i<60;i++)assert.deepEqual(a.tick(),b.tick());
 assert.deepEqual(a.recoveryCheckpoint(),b.recoveryCheckpoint());
 assert.ok(a.snapshot().enemies.some(e=>e.hp<cp.proof.map.view.enemies.find(q=>q.key===e.key)?.hp));
});
test('same-frame disconnect/reconnect and paused ticks replay without clock advance',async()=>{
 const a=createRecoverableStoryMap('road1',{seats:await seats(),seed:0});
 a.tick();a.setConnected('account',false);a.setConnected('guest',false);assert.equal(a.tick().advanced,false);a.setConnected('guest',true);a.submit('guest',{seq:1,held:{right:true}});
 const cp=a.recoveryCheckpoint(),b=restoreRecoverableStoryMap(cp,{seats:await seats()});
 assert.deepEqual(b.recoveryCheckpoint(),cp);assert.deepEqual(a.tick(),b.tick());assert.deepEqual(a.recoveryCheckpoint(),b.recoveryCheckpoint());
});
test('reject wrong roster, unsupported version, command order and proof divergence',async()=>{
 const a=createRecoverableStoryMap('road1',{seats:await seats(),seed:7});a.tick();const cp=a.recoveryCheckpoint();
 const other=await seats();other[0].spawn.x++;
 assert.throws(()=>restoreRecoverableStoryMap(cp,{seats:other}),/roster mismatch/);
 for(const [edit,pattern] of [[c=>c.version++,/invalid recovery/],[c=>c.frame=STORY_RECOVERY_MAX_FRAMES+1,/invalid recovery/],[c=>c.commands.push({frame:2,kind:'connection',id:'guest',connected:false}),/command order/],[c=>c.proof.rng.calls++,/divergence/]]){
  const modified=structuredClone(cp);edit(modified);const fresh=await seats();assert.throws(()=>restoreRecoverableStoryMap(modified,{seats:fresh}),pattern);
 }
});
