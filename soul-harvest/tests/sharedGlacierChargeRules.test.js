import test from 'node:test';
import assert from 'node:assert/strict';
import {createGlacierCharge,stepGlacierCharge,glacierLocked,finishGlacierCharge,GLACIER_DUEL} from '../src/game/combat/glacierChargeRules.js';
import {takeDamage} from '../src/game/combat/hitRules.js';
import {createStoryBaseEffects} from '../src/server/storyBaseEffects.js';
const STEP=1000/60;
const fighter=()=>({x:100,y:80,w:20,h:40,dir:1,hp:100,maxHp:100,connected:true,iframes:0,vx:0,vy:0,clock:0,atk:{},dashing:true,jumpBuf:100});
const enemy=(x,y=80)=>({wx:x,y,w:20,h:40,hp:1000,dead:false,vx:0,type:{label:'Skeleton'}});
test('400ms, 190-unit maximum, ward and single contact per enemy',()=>{
 const p=fighter(),a=enemy(140),b=enemy(230),s=createGlacierCharge(p,50),hits=[];
 assert.equal(glacierLocked(p),true);assert.equal(p.atk,null);assert.equal(p.dashing,false);assert.equal(p.jumpBuf,0);
 takeDamage(p,20,150);assert.equal(p.hp,100);
 const deps={width:1000,hit:(e,d)=>{hits.push([e,d]);e.hp-=d;},control:(e,dir,profile)=>{e.frozen=profile.freeze;e.vx=dir*profile.knockback;}};
 for(let i=0;i<24;i++){p.clock+=STEP;stepGlacierCharge(s,STEP,p,[a,b],deps);}
 assert.ok(Math.abs(p.x-290)<1e-7);assert.equal(hits.length,2);assert.equal(a.frozen,900);assert.equal(b.vx,6);assert.equal(glacierLocked(p),false);
 takeDamage(p,20,150);assert.equal(p.hp,80);
});
test('walls and root cancel; explicit duel profile stops on first contact',()=>{
 const p=fighter(),a=enemy(200),s=createGlacierCharge(p,50);let hits=0;
 for(let i=0;i<30&&!s.done;i++)stepGlacierCharge(s,STEP,p,[a],{width:1000,platforms:[{kind:'solid',wx:140,y:20,w:10,h:80}],clearPath:()=>false,hit:()=>hits++});
 assert.equal(p.x,130);assert.equal(hits,0);assert.equal(glacierLocked(p),false);
 const q=fighter(),r=createGlacierCharge(q,50);q.rootT=100;assert.equal(stepGlacierCharge(r,STEP,q,[a],{hit:()=>hits++}),false);assert.equal(q.x,100);
 const d=fighter(),t=enemy(150),st=createGlacierCharge(d,50),ds=[];
 for(let i=0;i<30&&!st.done;i++)stepGlacierCharge(st,STEP,d,[t],{profile:GLACIER_DUEL,width:1000,hit:(e,v)=>{ds.push(v);e.hp-=v;}});
 assert.deepEqual(ds,[20]);assert.equal(glacierLocked(d),false);
});
test('trusted adapter activates charge, freezes non-boss once and clears on disconnect',()=>{
 const p=fighter(),a=enemy(140),boss={...enemy(220),isBoss:true},targets=[a,boss],hits=[];
 const runner=createStoryBaseEffects({fighter:p,kit:{stats:{}},terrain:{width:1000,height:390,ground:100,platforms:[]},targets:()=>targets,forms:{cast:{form:null,missiles:0,n:0}},hitEnemy:(e,d)=>{hits.push(d);e.hp-=d;},setStatus:()=>{},quake:()=>{},echoRing:()=>{},critChance:()=>0,critMult:()=>2,bloodMult:()=>1,random:()=>.5});
 assert.equal(runner.supported('glacier'),true);assert.equal(runner.cast('glacier',30,1),true);
 for(let i=0;i<24;i++){p.clock+=STEP;runner.tick(STEP);}
 assert.deepEqual(hits,[50,50]);assert.equal(a.frozen,900);assert.equal(boss.frozen,undefined);assert.equal(p.glacierCharge,null);
 assert.equal(runner.cast('glacier',30,1),true);p.connected=false;runner.tick(STEP);assert.equal(p.glacierCharge,null);
});
