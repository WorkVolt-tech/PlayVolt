import test from 'node:test';
import assert from 'node:assert/strict';
import {createVoidCast,voidPullSpeed,stepVoidCast} from '../src/game/combat/voidRules.js';
const cast=(targetX=200,total=34)=>createVoidCast({casterX:100,casterY:100,targetX,minX:24,maxX:576,total});
const near=(actual,expected)=>assert.ok(Math.abs(actual-expected)<1e-8);
test('Void preserves fixed origin, reach and escalating attraction',()=>{
 assert.equal(cast(900).x,300);assert.equal(cast(-100).x,24);
 assert.equal(cast().y,100);assert.equal(cast().damage,34);
 assert.equal(voidPullSpeed(0),65);assert.equal(voidPullSpeed(750),117.5);
 assert.equal(voidPullSpeed(1500),170);assert.equal(voidPullSpeed(1900),170);
});
test('pull, guard resistance, boss immunity, evasion and one collapse',()=>{
 const s=cast(),e={wx:150,y:100,hp:100},guard={wx:250,y:100,hp:100,guard:true},boss={wx:260,y:100,hp:100,boss:true};
 const high={wx:200,y:171,hp:100},out={wx:311,y:100,hp:100},hidden={wx:200,y:100,hp:100,hidden:true},dash={wx:200,y:100,hp:100,dash:true};
 let collapses=0,contacts=0;
 const hooks={eligible:t=>!t.dead&&!t.hidden&&!t.dash&&t.hp>0,guarded:t=>!!t.guard,pullFactor:t=>t.boss?0:1,move:(t,dx)=>{t.wx+=dx;},hit:(t,d)=>{const damage=t.guard?Math.round(d*.25):d;t.hp-=damage;return {damage};},onCollapse:()=>collapses++,onContact:()=>contacts++};
 const step=dt=>stepVoidCast(s,dt,[e,guard,boss,high,out,hidden,dash],hooks);
 assert.equal(step(100),true);near(e.wx,157.2);near(guard.wx,248.2);
 assert.equal(boss.wx,260);assert.equal(high.wx,200);assert.equal(out.wx,311);assert.equal(e.hp,100);
 assert.equal(step(650),true);assert.equal(e.wx,200);near(guard.wx,236.15);assert.equal(collapses,0);
 assert.equal(step(750),true);assert.equal(e.hp,66);assert.equal(guard.hp,91);assert.equal(boss.hp,66);
 for(const t of [high,out,hidden,dash])assert.equal(t.hp,100);
 assert.equal(collapses,1);assert.equal(contacts,3);
 assert.equal(step(100),true);assert.equal(e.hp,66);assert.equal(collapses,1);assert.equal(step(150),false);
});
test('expiry, cancellation and blocked collapse',()=>{
 const e={wx:200,y:100,hp:100};
 const hooks={move:()=>{},hit:()=>({damage:0}),onContact:()=>assert.fail('blocked contact')};
 const miss=cast();assert.equal(stepVoidCast(miss,1751,[e],hooks),false);assert.equal(miss.spent,false);
 const stop=cast();assert.equal(stepVoidCast(stop,1500,[e],{...hooks,active:()=>false}),false);assert.equal(stop.spent,false);
 const blocked=cast();stepVoidCast(blocked,1500,[e],hooks);assert.equal(blocked.spent,true);assert.equal(e.hp,100);
});
