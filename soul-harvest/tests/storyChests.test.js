import test from 'node:test';
import assert from 'node:assert/strict';
import {authorizeChest,createStoryChestService} from '../src/server/storyChests.js';
const f={map:'haven',x:1470,y:112,h:36,hp:100,rewardEligible:true,connected:true};
test('trusted chest interaction denies distant, blocked, guest and disconnected players',()=>{
 const args={map:'haven',id:'belltower_chest',fighter:f,platforms:[],journey:0};
 assert.ok(authorizeChest(args));
 for(const patch of [{x:1300},{guest:true},{connected:false},{dead:true}])assert.equal(authorizeChest({...args,fighter:{...f,...patch}}),null);
 assert.equal(authorizeChest({...args,platforms:[{kind:'solid',wx:1460,y:100,w:20,h:25}]}),null);
});
test('legacy treasure claims are not paid again, even across sessions',async()=>{
 let record={approved:true,userId:'u',revision:1,progress:{journey:0,chests:['belltower_chest'],gold:200,inv:[],eq:{},abilities:[],defenses:[]}};
 const service=createStoryChestService({store:{async transact(id,fn){record=fn(record);return record;}}});
 const args={userId:'u',event:{map:'haven',id:'belltower_chest',journey:0}};
 assert.equal((await service.settle(args)).legacy,true);await service.settle(args);assert.equal(record.progress.gold,200);assert.equal(record.revision,2);
});
