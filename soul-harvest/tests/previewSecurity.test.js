import test from 'node:test';
import assert from 'node:assert/strict';
import {createInputBudget,safePreviewEnvelope,boundedClockStep} from '../src/server/previewSecurity.js';
import {rollItem,validApprovedItem,WORLD_BASES,RARITIES} from '../src/game/loot/items.js';
test('input flood, repeated sequences and excessive sequence jumps are bounded',()=>{
 const b=createInputBudget();let count=0;
 for(let i=0;i<10000;i++){const m={seq:i};if(b.accept(m,0,0)){b.commit(m);count++;}}
 assert.equal(count,4);
 b.reset(100);assert.equal(b.accept({seq:100},100,1),false);
 assert.equal(b.accept({seq:999999},100,1),false);
 assert.equal(b.accept({seq:101},100,1),true);b.commit({seq:101});
 assert.equal(b.accept({seq:101},101,1),false);
 const normal=createInputBudget();for(let i=0;i<3600;i++){const m={seq:i};assert.ok(normal.accept(m,i*100,i*6));normal.commit(m);}
});
test('only intent messages are accepted; excessive fixed-step catch-up is bounded',()=>{
 for(const v of [null,[],{type:'input',seq:1,held:{attack:true},damage:99},{type:'input',seq:1,held:{attack:999}},{type:'join',name:'\u0000',build:{}},{type:'__proto__'},{type:'input',seq:1,held:{},dt:100}])assert.equal(safePreviewEnvelope(JSON.stringify(v)),null);
 assert.ok(safePreviewEnvelope(JSON.stringify({type:'input',seq:1,held:{attack:true}})));
 assert.deepEqual(boundedClockStep(0,250,1000/60),{steps:5,remainder:0});
});
test('original item rolls pass validation and impossible modifiers are rejected',()=>{
 for(const [slot,bases] of Object.entries(WORLD_BASES))for(const base of bases)for(const rar of RARITIES)for(let j=0;j<5;j++)assert.ok(validApprovedItem(rollItem(slot,base,15,{rarity:rar.id})));
 const w=rollItem('weapon','rusty_sword',10,{rarity:'rare'});
 for(const patch of [{affixes:[{k:'str',v:999999}]},{sockets:[null,null,null,null]},{elem:{t:'fire',v:999999}},{rarity:'__proto__'},{ammo:'fake'},{lv:999999}])assert.equal(validApprovedItem({...w,...patch}),false);
});
