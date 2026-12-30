import test from 'node:test';
import assert from 'node:assert/strict';
import {BASE_ACTIVE_IDS} from '../src/game/combat/baseSoulRules.js';
import {createStoryBaseEffects} from '../src/server/storyBaseEffects.js';
const STEP=1000/60;
function fixture(){
 const fighter={x:100,y:80,w:20,h:40,dir:1,hp:100,maxHp:200,connected:true,onGround:true,iframes:0};
 const e={wx:150,y:80,w:24,h:40,hp:100000,dead:false,stun:0,vx:0,vy:0,type:{label:'Skeleton'}},enemy2={...e,wx:200};const targets=[e,enemy2],hits=[],status=[];
 const kit={stats:{}},forms={cast:{form:null,missiles:0,n:0}};
 const runner=createStoryBaseEffects({fighter,kit,terrain:{width:1000,height:390,ground:100},targets:()=>targets,forms,hitEnemy:(e,d)=>{hits.push(d);e.hp-=d;},setStatus:(e,k,s)=>{status.push(k);e[k]=s;},quake:()=>{},echoRing:()=>{},critChance:()=>0,critMult:()=>2,bloodMult:()=>1,random:()=>.5});
 return {fighter,e,targets,hits,status,forms,runner};
}
test('all fifteen original base casts execute and advance with no browser renderer',()=>{
 assert.equal(BASE_ACTIVE_IDS.length,15);
 for(const id of BASE_ACTIVE_IDS){const a=fixture();assert.equal(a.runner.cast(id,30,1),true);for(let i=0;i<240;i++)a.runner.tick(STEP);assert.ok(a.hits.every(Number.isFinite));}
});
test('original Bat and lightning damage budgets, target rejection and generation protection',()=>{
 const a=fixture();assert.equal(a.runner.cast('bat',30,1),true);for(let i=0;i<90;i++)a.runner.tick(STEP);assert.equal(a.hits.length,6);assert.equal(a.hits.reduce((s,d)=>s+d,0),102);
 const b=fixture();b.runner.cast('lightning',30,1);for(let i=0;i<30;i++)b.runner.tick(STEP);assert.equal(b.hits.reduce((s,d)=>s+d,0),130);
 const c=fixture();c.runner.cast('ice',30,1);c.targets.length=0;for(let i=0;i<60;i++)c.runner.tick(STEP);assert.equal(c.hits.length,0);assert.equal(c.e.frozen,undefined);assert.equal(c.runner.cast('bat',30,1),false);
});
test('Wraith and class-shaped delayed Blood casts, lifecycle cancellation',()=>{
 const a=fixture();a.runner.cast('ghost',30,1);assert.equal(a.fighter.wraith,true);assert.equal(a.fighter.wraithT,2500);
 const b=fixture();b.forms.cast.form='heavy';b.runner.cast('blood',30,1);b.forms.cast.form=null;for(let i=0;i<15;i++)b.runner.tick(STEP);assert.equal(b.forms.cast.missiles,12);assert.equal(b.forms.cast.form,null);b.fighter.connected=false;b.runner.tick(STEP);assert.equal(b.runner.pending().missiles,0);
});

test('all three fusion handlers run headlessly and cancel on disconnect',()=>{
 for(const id of ['fusion_eclipse','fusion_tempest','fusion_storm']){
  const a=fixture();assert.equal(a.runner.supported(id),true);assert.equal(a.runner.cast(id,30,1),true);
  for(let i=0;i<100;i++)a.runner.tick(STEP);
  assert.ok(a.hits.length>0,id);assert.ok(a.hits.every(d=>Number.isFinite(d)&&d>0));
  a.fighter.connected=false;a.runner.tick(STEP);assert.equal(a.runner.pending().effects,0);assert.equal(a.runner.pending().missiles,0);
 }
});
test('delayed Blood damage keeps original spell power after another cast',()=>{
 const a=fixture(),b=fixture();a.runner.cast('blood',30,1);b.runner.cast('blood',30,1);
 a.runner.cast('ghost',900,1);for(let i=0;i<90;i++){a.runner.tick(STEP);b.runner.tick(STEP);}
 assert.ok(b.hits.length>0);assert.deepEqual(a.hits,b.hits);
});
