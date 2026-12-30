import test from 'node:test';
import assert from 'node:assert/strict';
import {createHazard,advanceHazard,storyHazardContacts,hazardBox} from '../src/game/combat/hazardRules.js';
const player=(id,x=0,opts={})=>({id,x,y:0,map:'road1',hp:100,connected:true,...opts});
const make=(o={})=>createHazard({x:0,top:-20,w:40,h:40,...o});
test('original warning, firing, active and fade boundary',()=>{
 const h=make(),hits=[],fires=[];
 const step=dt=>advanceHazard(h,dt,storyHazardContacts(h,'road1',[player('a')]),{onFire:h=>fires.push(h.t),onHit:c=>hits.push(c.player.id)});
 assert.deepEqual(hazardBox(h),{x:0,y:0,w:40,h:40});
 assert.equal(step(699),false);assert.deepEqual(hits,[]);
 assert.equal(step(1),false);assert.deepEqual(hits,['a']);assert.deepEqual(fires,[700]);
 assert.equal(step(299),false);assert.deepEqual(hits,['a']);
 assert.equal(step(1),false);assert.equal(step(260),false);assert.equal(step(1),true);
 assert.deepEqual(fires,[700]);
});
test('single-hit hazard hits each distinct living same-map member once',()=>{
 const h=make(),hits=[];
 const party=[player('a'),player('a'),player('b'),player('c',100),player('d',0,{dead:true}),player('e',0,{connected:false}),player('f',0,{map:'other'}),player('g',0,{hp:0})];
 const step=dt=>advanceHazard(h,dt,storyHazardContacts(h,'road1',party),{onHit:c=>hits.push(c.player.id)});
 step(700);assert.deepEqual(hits,['a','b']);
 party[3].x=0;step(10);assert.deepEqual(hits,['a','b','c']);
 step(10);assert.deepEqual(hits,['a','b','c']);
});
test('periodic hits have independent seat cooldowns and survive checkpoint',()=>{
 let h=make({warn:0,active:1000,tick:100}),hits=[];
 const a=player('a'),b=player('b',100),party=[a,b];
 const step=dt=>advanceHazard(h,dt,storyHazardContacts(h,'road1',party),{onHit:c=>hits.push(c.player.id)});
 step(10);assert.deepEqual(hits,['a']);
 b.x=0;step(50);assert.deepEqual(hits,['a','b']);
 h=JSON.parse(JSON.stringify(h));step(50);assert.deepEqual(hits,['a','b','a']);
 step(50);assert.deepEqual(hits,['a','b','a','b']);
});
test('original crouch and strict edge overlap are preserved',()=>{
 const h=make({top:-25,h:12}),hits=[];
 advanceHazard(h,700,storyHazardContacts(h,'road1',[player('stand'),player('crouch',0,{crouching:true})]),{onHit:c=>hits.push(c.player.id)});
 assert.deepEqual(hits,['stand']);
 const edge=make(),out=[];
 advanceHazard(edge,700,storyHazardContacts(edge,'road1',[player('edge',29),player('inside',28.99)]),{onHit:c=>out.push(c.player.id)});
 assert.deepEqual(out,['inside']);
});
test('solo adapter retains original hit and tick state including late entry',()=>{
 const h=make({tick:100,active:400}),hits=[];
 let inside=false,alive=true;
 const step=dt=>advanceHazard(h,dt,[{state:h,eligible:()=>alive,overlaps:()=>inside}],{onHit:()=>hits.push(h.t)});
 step(700);assert.deepEqual(hits,[]);inside=true;step(20);assert.deepEqual(hits,[720]);assert.equal(h.tickT,100);
 alive=false;step(60);assert.equal(h.tickT,100);alive=true;step(99);assert.deepEqual(hits,[720]);step(1);assert.deepEqual(hits,[720,880]);
});
test('onFire runs once even if a tick skips the active window',()=>{
 const h=make(),fires=[],hits=[];
 advanceHazard(h,1001,storyHazardContacts(h,'road1',[player('a')]),{onFire:()=>fires.push(1),onHit:()=>hits.push(1)});
 assert.deepEqual(fires,[1]);assert.deepEqual(hits,[]);
 advanceHazard(h,300,[],{onFire:()=>fires.push(1)});assert.deepEqual(fires,[1]);
});
