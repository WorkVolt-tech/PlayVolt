import test from 'node:test';
import assert from 'node:assert/strict';
import {createViewStore,lobbyModel,scoreModel,votingModel} from '../src/viewStore.js';
const state={players:[{id:'a',name:'A',is_host:true},{id:'b',name:'B'},{id:'c',name:'<C>'}],currentUser:{id:'b'},currentReader:'a',scores:{a:3,b:3,c:0},votes:{c:{target:'b'}},isHost:false,roomCode:'ABC123'};
test('store notification and unsubscribe',()=>{const s=createViewStore('loading');let calls=0;const stop=s.subscribe(()=>calls++);s.set('lobby');s.set('lobby');stop();s.set('game');assert.equal(calls,1);assert.equal(s.getSnapshot(),'game')});
test('lobby uses actual players and host flag',()=>{const m=lobbyModel(state,3);assert.equal(m.players.length,3);assert.equal(m.me,'b');assert.equal(m.minPlayers,3);assert.equal(m.host,false);assert.notEqual(m.players,state.players)});
test('scores retain ties and goal progress',()=>{assert.deepEqual(scoreModel(state,7).map(p=>[p.id,p.leading,p.percent]),[['a',true,43],['b',true,43],['c',false,0]])});
test('vote targets exclude instigator and reflect temporary immunity filtering',()=>{assert.deepEqual(votingModel(state).map(p=>[p.id,p.voted,p.me]),[['b',false,true],['c',true,false]]);assert.deepEqual(votingModel({...state,players:state.players.filter(p=>p.id!=='c')}).map(p=>p.id),['b'])});
