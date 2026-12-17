import test from 'node:test';
import assert from 'node:assert/strict';
import {createRimeCast,stepRimeCast} from '../src/game/combat/rimeRules.js';
const cast=(targetX=200,total=30)=>createRimeCast({casterX:100,targetX,minX:24,maxX:576,total,groundY:()=>100});
const hooks={hit:(t,d)=>{const damage=t.frozen>0?Math.floor(d*1.4):d;t.hp-=damage;return {damage,guarded:false};},freeze:(t,ms)=>{t.frozen=ms;},thaw:t=>{t.frozen=0;}};
test('Rime preserves two phase timings, radius, range and damage allocation',()=>{
 const s=cast();
 assert.deepEqual(s.phases.map(p=>p.start),[300,850]);
 assert.deepEqual(s.phases.map(p=>p.end),[550,1100]);
 assert.deepEqual(s.phases.map(p=>p.damage),[12,18]);
 assert.deepEqual(s.phases.map(p=>p.radius),[48,65]);
 assert.equal(cast(900).x,300);assert.equal(cast(-100).x,24);
 for(const total of [0,1,2,17,145,999])assert.equal(cast(200,total).phases.reduce((a,b)=>a+b.damage,0),total);
});
test('freeze then shatter; wider second field and existing frozen bonus',()=>{
 const s=cast(),e={wx:200,y:100,hp:100,frozen:0},edge={wx:260,y:100,hp:100,frozen:0},high={wx:200,y:20,hp:100,frozen:0},hidden={wx:200,y:100,hp:100,frozen:0,hidden:true};
 let shatters=0,phases=0;
 const step=dt=>stepRimeCast(s,dt,[e,edge,high,hidden],{...hooks,onPhase:()=>phases++,onContact:(t,d,p,shattered)=>{if(shattered)shatters++;}});
 assert.equal(step(299),true);assert.equal(e.hp,100);
 step(1);assert.equal(e.hp,88);assert.equal(e.frozen,850);
 assert.equal(edge.hp,100);assert.equal(high.hp,100);
 step(200);assert.equal(e.hp,88);
 e.frozen-=550;step(350);
 assert.equal(e.hp,63);assert.equal(e.frozen,0);
 assert.equal(edge.hp,82);assert.equal(high.hp,82);assert.equal(hidden.hp,100);
 assert.equal(shatters,1);assert.equal(phases,2);assert.equal(step(250),false);
});
test('defenses prevent status changes and missed windows cannot hit later',()=>{
 const s=cast(),e={wx:200,y:100,hp:100,frozen:0};
 stepRimeCast(s,300,[e],{...hooks,hit:()=>({damage:0,guarded:false})});
 assert.equal(e.frozen,0);e.frozen=800;
 stepRimeCast(s,550,[e],{...hooks,hit:()=>({damage:2,guarded:true})});
 assert.equal(e.frozen,800);
 const missed=cast();stepRimeCast(missed,550,[e],hooks);assert.equal(missed.phases[0].spent,false);
 assert.equal(stepRimeCast(cast(),300,[e],{...hooks,active:()=>false}),false);
});
