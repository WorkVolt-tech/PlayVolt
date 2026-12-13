import test from 'node:test';
import assert from 'node:assert/strict';
import {createStoryClashes} from '../src/server/storyClashes.js';
const STEP=1000/60;
function fixture(){
 const e={key:'e:0',wx:150,y:80,w:20,h:40,hp:100,dir:-1,animT:0,clashCD:0,state:'active',stateT:20,type:{armor:false},atk:{swing:true,box:()=>{},windup:400},blade:[125,80],cool:0};
 const entities=new Map([[e.key,e]]),terrain={width:1000,platforms:[]};
 const c=createStoryClashes({entities,terrain});
 const make=id=>{const f={id,x:100,y:80,w:22,h:36,hp:100,dir:1,animT:0,connected:true,atk:{def:{id:'slash',a0:100,a1:300},t:100},atkBox:{pts:[125,80]}};let input={};return {fighter:f,moves:{trait:{}},press:v=>input=v,consumeClashInput:()=>{const v=input;input={};return v;},resolveDamage:({damage})=>{f.hp-=damage;}};};
 return {c,e,a:make('a'),b:make('b'),entities};
}
test('one enemy generation locks one seat, other seat continues, attack edges win',()=>{
 const {c,e,a,b}=fixture();assert.equal(c.scan(a),true);assert.equal(c.scan(b),false);assert.equal(c.locked(b),false);assert.equal(c.enemyLocked(e),true);
 for(let i=0;i<10;i++){a.press({attack:true});c.step(a,STEP);}
 assert.equal(c.snapshot()[0].result,'win');assert.equal(e.broken,1800);assert.equal(e.clashCD,2500);
 for(let i=0;i<30;i++)c.step(a,STEP);assert.equal(c.locked(a),false);assert.equal(c.enemyLocked(e),false);
});
test('enemy strike fallback, dash disengage and generation removal',()=>{
 const {c,e,a,b,entities}=fixture();assert.equal(c.contact(a,{kind:'melee',attack:{swing:true},enemy:e}),true);a.press({dash:true});c.step(a,STEP);assert.equal(c.snapshot()[0].result,'escape');assert.equal(a.fighter.dashDir,-1);entities.delete(e.key);c.prune();assert.equal(c.locked(a),false);assert.equal(c.locked(b),false);
});
test('loss and disconnect clear lock without granting rewards',()=>{
 const {c,e,a}=fixture();c.scan(a);for(let i=0;i<192&&!c.snapshot()[0]?.result;i++)c.step(a,STEP);
 assert.equal(c.snapshot()[0].result,'lose');assert.equal(a.fighter.hp,87);assert.equal(a.fighter.stunT,650);
 const q=fixture();q.c.scan(q.a);q.a.fighter.connected=false;q.c.prune();assert.equal(q.c.locked(q.a),false);assert.equal(q.e.state,'chase');
});
