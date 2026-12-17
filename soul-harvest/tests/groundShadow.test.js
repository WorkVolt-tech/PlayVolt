import test from 'node:test';
import assert from 'node:assert/strict';
import {groundShadow,drawGroundShadow} from '../src/game/world/groundShadow.js';
const floor={wx:0,y:350,w:300,kind:'solid'},ledge={wx:50,y:220,w:100,kind:'plat'};
test('jump shadow stays on ground; raised ledges receive projection',()=>{
 assert.equal(groundShadow([floor],100,350).y,350);
 assert.equal(groundShadow([floor],100,200).y,350);
 assert.ok(groundShadow([floor],100,200).alpha<groundShadow([floor],100,350).alpha);
 assert.equal(groundShadow([floor,ledge],100,160).y,220);
 assert.equal(groundShadow([floor,ledge],100,240).y,350);
});
test('gaps, disabled phases, drop through and moving ledges',()=>{
 assert.equal(groundShadow([floor],350,100),null);
 assert.equal(groundShadow([floor,{...ledge,off:true}],100,160).y,350);
 assert.equal(groundShadow([floor,ledge],100,220,{skip:()=>true}).y,350);
 assert.equal(groundShadow([floor,{...ledge,y:185}],100,100).y,185);
 assert.equal(groundShadow([floor],100,400),null);
});
test('remote projection applies camera offset and clips to surface',()=>{
 let ellipse,clip;
 const ctx={save(){},restore(){},beginPath(){},rect(...v){clip=v;},clip(){},ellipse(...v){ellipse=v;},fill(){}};
 drawGroundShadow(ctx,[floor,ledge],100,160,40,-100);
 assert.equal(ellipse[0],40);assert.equal(ellipse[1],120);
 assert.equal(clip[0],-10);assert.equal(clip[2],100);
});
