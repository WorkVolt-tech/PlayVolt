import assert from 'node:assert/strict';
import {contact,wallContact,enemyContact,visible,nextSoulShot,applySoulControl} from '../src/game/loot/soulCombatChecks.js';
const wall=[{kind:'solid',wx:100,y:-30,w:12,h:60}];
for(const dir of [-1,1]){const a=dir===1?0:200,b=dir===1?200:0,t=wallContact(wall,a,0,b,0);assert(t>0&&t<1);assert(enemyContact({wx:dir===1?50:150,y:0,w:12,h:22},a,0,b,0,4,15)<t);assert(enemyContact({wx:dir===1?150:50,y:0,w:12,h:22},a,0,b,0,4,15)>t);}
const counters={};for(let i=1;i<=120;i++){assert.equal(nextSoulShot(counters,'staff',3),i%3===0);assert.equal(nextSoulShot(counters,'glock',4),i%4===0);assert.equal(nextSoulShot(counters,'machinegun',6),i%6===0);}
for(const kind of ['frozen','stun']){const e={};assert(applySoulControl(e,kind,1000,10000));assert(!applySoulControl(e,kind,1000,10100));assert(applySoulControl(e,kind,1000,14000));assert(!applySoulControl({isBoss:true},kind,1000,10000));}
assert(visible(100,100,{x:0,y:0},400,390));assert(!visible(100,1000,{x:0,y:0},400,390));console.log('Soul combat helper regressions passed');
