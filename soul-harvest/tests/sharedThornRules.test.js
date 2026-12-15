import test from 'node:test';
import assert from 'node:assert/strict';
import {createThornCast,stepThornCast} from '../src/game/combat/thornRules.js';
const cast=(o={})=>createThornCast({x:100,footY:100,dir:1,minX:24,maxX:576,total:30,surface:()=>100,...o});
const target=(wx,y=100,extra={})=>({wx,y,hp:100,...extra});
const hooks={hit:(t,d)=>{t.hp-=d;return {damage:d,guarded:false};},root:(t,ms)=>{t.root=ms;}};
test('five sequential eruptions and budget, no duplicate edge eruptions or pits',()=>{
 const s=cast();
 assert.deepEqual(s.phases.map(p=>p.x),[140,180,220,260,300]);
 assert.deepEqual(s.phases.map(p=>p.start),[220,360,500,640,780]);
 assert.deepEqual(s.phases.map(p=>p.end),[340,480,620,760,900]);
 assert.deepEqual(s.phases.map(p=>p.damage),[6,6,6,6,6]);
 for(const total of [0,1,2,17,31,145,999])assert.equal(cast({total}).phases.reduce((a,b)=>a+b.damage,0),total);
 assert.deepEqual(cast({dir:-1}).phases.map(p=>p.valid),[true,false,false,false,false]);
 assert.deepEqual(cast({surface:x=>x===180?null:100}).phases.map(p=>p.valid),[true,false,true,true,true]);
});
test('independent eruptions, height and root eligibility',()=>{
 const s=cast(),e=target(140),overlap=target(160),far=target(300),high=target(140,39),below=target(140,105),hidden=target(140,100,{hidden:true});
 let erupts=0,hits=0;
 const step=dt=>stepThornCast(s,dt,[e,overlap,far,high,below,hidden],{...hooks,onErupt:()=>erupts++,onContact:()=>hits++});
 assert.equal(step(219),true);assert.equal(e.hp,100);
 step(1);assert.equal(e.hp,94);assert.equal(e.root,1400);assert.equal(overlap.hp,94);
 step(50);assert.equal(e.hp,94);step(90);assert.equal(overlap.hp,88);
 step(140);step(140);step(140);assert.equal(far.hp,94);assert.equal(erupts,5);assert.equal(hits,4);
 for(const t of [high,below,hidden])assert.equal(t.hp,100);
 assert.equal(step(120),false);
});
test('missed windows and defense prevent immobilization',()=>{
 const s=cast(),e=target(140);
 stepThornCast(s,340,[e],hooks);assert.equal(s.phases[0].spent,false);
 for(const result of [{damage:2,guarded:true},{damage:0}]){
  stepThornCast(cast(),220,[e],{...hooks,hit:()=>result,root:()=>assert.fail('protected target rooted')});
 }
 assert.equal(stepThornCast(cast(),220,[e],{...hooks,active:()=>false}),false);
});
