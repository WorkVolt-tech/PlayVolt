import test from 'node:test';
import assert from 'node:assert/strict';
import {createStoryOnlineSession} from '../src/server/storyOnlineSession.js';
test('online adapter saves on cadence and disconnect; authenticated peer owns input',async()=>{
 let now=0,saves=0,ticks=0,inputs=[],connections=[];
 const session={snapshot:()=>({players:[{id:'a'}]}),setConnected:(...a)=>{connections.push(a);return true;},submit:(...a)=>{inputs.push(a);return true;},tick:()=>++ticks,flushRewards:async()=>{saves++;},save:async()=>{},close:async()=>{}};
 const room=createStoryOnlineSession({session,clock:()=>now});
 const peer={};await room.bind(peer,'a');assert.equal(await room.receive({}, {type:'input',seq:1,held:{}}),false);
 assert.equal(await room.receive(peer,{type:'input',seq:1,held:{}}),true);
 assert.equal(inputs[0][0],'a');room.tick(16);now=5000;room.tick(16);await room.idle();assert.equal(saves,1);
 await room.disconnect(peer);assert.equal(saves,2);assert.deepEqual(connections.at(-1),['a',false]);await room.close();assert.equal(room.isClosed(),true);
});
