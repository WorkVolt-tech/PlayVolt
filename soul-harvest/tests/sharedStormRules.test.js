import test from 'node:test';
import assert from 'node:assert/strict';
import {createStormCast,stepStormCast} from '../src/game/combat/stormRules.js';
const cast=(targetX=200,total=30,casterX=100)=>createStormCast({casterX,targetX,total,minX:24,maxX:576});
test('three independent columns preserve timings, range and total damage',()=>{
 const s=cast();assert.deepEqual(s.columns.map(c=>c.x),[200,152,248]);
 assert.deepEqual(s.columns.map(c=>c.start),[350,610,870]);
 assert.deepEqual(s.columns.map(c=>c.end),[570,830,1090]);
 assert.deepEqual(s.columns.map(c=>c.damage),[10,10,10]);
 assert.deepEqual(cast(800).columns.map(c=>c.x),[400,352,400]);
 assert.deepEqual(cast(-100).columns.map(c=>c.x),[24,24,72]);
 for(const n of [0,1,2,17,145,999])assert.equal(cast(200,n).columns.reduce((sum,c)=>sum+c.damage,0),n);
});
test('telegraph, full-height hits, no repeated contact, overlapping columns',()=>{
 const s=cast(),e={wx:200,y:-500,hp:100},l={wx:152,hp:100},r={wx:248,hp:100},edge={wx:228,hp:100},hidden={wx:200,hp:100,hidden:true};
 let strikes=0,contacts=0;
 const step=dt=>stepStormCast(s,dt,[e,l,r,edge,hidden],{hit:(t,d)=>{t.hp-=d;return{damage:d};},onStrike:()=>strikes++,onContact:()=>contacts++});
 assert.equal(step(349),true);assert.equal(e.hp,100);
 step(1);assert.equal(e.hp,90);assert.equal(edge.hp,90);
 step(100);assert.equal(e.hp,90);step(160);assert.equal(l.hp,90);
 step(260);assert.equal(r.hp,90);assert.equal(edge.hp,80);assert.equal(hidden.hp,100);
 assert.equal(strikes,3);assert.equal(contacts,5);assert.equal(step(220),false);
});
test('expired windows are missed, blocked hits emit no confirmed contact',()=>{
 const s=cast(),e={wx:200,hp:100};let hits=0;
 const hooks={hit:()=>{hits++;return{damage:0};},onContact:()=>assert.fail('blocked contact')};
 stepStormCast(s,570,[e],hooks);assert.equal(hits,0);
 e.wx=152;stepStormCast(s,40,[e],hooks);assert.equal(hits,1);assert.equal(s.columns[1].spent,true);
 assert.equal(stepStormCast(cast(),350,[e],{...hooks,active:()=>false}),false);
 assert.equal(cast().columns[0].spent,false);
});
