import test from 'node:test';
import assert from 'node:assert/strict';
import {createBloodCast,stepBloodCast} from '../src/game/combat/bloodRules.js';
const cast=(dir=1,total=32)=>createBloodCast({dir,total});
const fighter=()=>({x:100,y:100,hp:100});
const target=(wx,y=100,extra={})=>({wx,y,hp:100,...extra});
const hooks={hit:(t,d)=>{t.hp-=d;return {damage:d};},eligible:t=>!t.hidden&&!t.ally&&t.hp>0,clearPath:(ax,ay,bx)=>bx!==220};
test('four directional strikes preserve total damage budget',()=>{
 const s=cast();assert.deepEqual(s.phases.map(p=>p.start),[220,360,500,640]);assert.deepEqual(s.phases.map(p=>p.end),[340,480,620,760]);assert.deepEqual(s.phases.map(p=>p.damage),[8,8,8,8]);
 for(const total of [0,1,2,17,31,145,999])assert.equal(cast(1,total).phases.reduce((a,b)=>a+b.damage,0),total);
});
test('one contact per phase, current caster position, direction and eligibility',()=>{
 const f=fighter(),s=cast(),e=target(200),behind=target(99),far=target(246),high=target(200,166),hidden=target(200,100,{hidden:true}),wall=target(220),ally=target(180,100,{ally:true});let slashes=0,hits=0;
 const step=dt=>stepBloodCast(s,dt,f,[e,behind,far,high,hidden,wall,ally],{...hooks,onSlash:()=>slashes++,onContact:()=>hits++});
 assert.equal(step(219),true);assert.equal(e.hp,100);step(1);assert.equal(e.hp,92);step(50);assert.equal(e.hp,92);step(90);assert.equal(e.hp,84);
 f.x=130;step(140);assert.equal(e.hp,76);assert.equal(far.hp,92);step(140);assert.equal(e.hp,68);assert.equal(far.hp,84);
 for(const t of [behind,high,hidden,wall,ally])assert.equal(t.hp,100);
 assert.equal(slashes,4);assert.equal(hits,6);assert.equal(step(120),false);
 const l=target(50),r=target(200);stepBloodCast(cast(-1),220,f,[l,r],hooks);assert.equal(l.hp,92);assert.equal(r.hp,100);
});
test('missed windows, interruption and blocked contact',()=>{
 const f=fighter(),e=target(200),s=cast();stepBloodCast(s,340,f,[e],hooks);assert.equal(s.phases[0].spent,false);
 assert.equal(stepBloodCast(cast(),220,f,[e],{...hooks,active:()=>false}),false);
 stepBloodCast(cast(),220,f,[e],{...hooks,hit:()=>({damage:0}),onContact:()=>assert.fail('blocked contact')});
});
