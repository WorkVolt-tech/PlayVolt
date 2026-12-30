import test from 'node:test';
import assert from 'node:assert/strict';
import {createGhoulRake,stepGhoulRake,moveRakeLunge,GHOUL_RAKE_DUEL} from '../src/game/combat/ghoulRakeRules.js';
import {createStoryBaseEffects} from '../src/server/storyBaseEffects.js';
import {takeDamage} from '../src/game/combat/hitRules.js';
const STEP=1000/60;
const enemy=(x,y=80,hp=1000)=>({wx:x,y,w:20,h:40,hp,dead:false,type:{label:'Skeleton'}});
const fighter=()=>({x:100,y:80,w:20,h:40,dir:1,hp:100,maxHp:200,connected:true,iframes:0,vx:0,vy:0});
test('bounded lunge, three strikes, timing and actual-loss healing with story/duel balance',()=>{
 const p=fighter(),e=enemy(180,80,40),hits=[],heals=[],s=createGhoulRake(p,33,[e],{move:dx=>moveRakeLunge(p,dx,[],1000)});
 assert.equal(p.x,155);assert.equal(p.iframes,350);
 const deps={hit:(e,d)=>{hits.push(d);e.hp=Math.max(0,e.hp-d);},heal:d=>heals.push(d)};
 for(let i=0;i<5;i++)stepGhoulRake(s,STEP,p,[e],deps);assert.equal(hits.length,0);
 stepGhoulRake(s,STEP,p,[e],deps);assert.deepEqual(hits,[33]);assert.deepEqual(heals,[6]);
 for(let i=0;i<10;i++)stepGhoulRake(s,STEP,p,[e],deps);assert.equal(hits.length,1);
 stepGhoulRake(s,STEP,p,[e],deps);assert.deepEqual(hits,[33,33]);assert.deepEqual(heals,[6,1]);
 for(let i=0;i<20&&!s.done;i++)stepGhoulRake(s,STEP,p,[e],deps);assert.equal(s.strikes,3);assert.equal(hits.length,2);
 const q=fighter(),t=enemy(120),d=createGhoulRake(q,33,[t],{profile:GHOUL_RAKE_DUEL}),dh=[];
 for(let i=0;i<60&&!d.done;i++)stepGhoulRake(d,STEP,q,[t],{profile:GHOUL_RAKE_DUEL,hit:(e,v)=>{dh.push(v);e.hp-=v;}});
 assert.deepEqual(dh,[6,6,5]);
});
test('wall, root, blocked hit and real damage interruption',()=>{
 const p=fighter();assert.equal(moveRakeLunge(p,65,[{kind:'solid',wx:140,y:20,w:10,h:80}],1000),30);assert.equal(p.x,130);
 p.rootT=100;const e=enemy(150),s=createGhoulRake(p,33,[e],{move:dx=>moveRakeLunge(p,dx,[],1000)});assert.equal(p.x,130);
 let heal=0,hits=0;stepGhoulRake(s,100,p,[e],{hit:()=>hits++,heal:d=>heal+=d});assert.equal(hits,1);assert.equal(heal,0);
 p.iframes=0;takeDamage(p,10,150);assert.equal(p.ghoulRakeEpoch,1);
 assert.equal(stepGhoulRake(s,180,p,[e],{hit:()=>hits++}),false);assert.equal(hits,1);
 const c=fighter(),r=createGhoulRake(c,33,[e]);c.stunT=100;assert.equal(stepGhoulRake(r,100,c,[e],{hit:()=>hits++}),false);
});
test('trusted creature runtime checks strike range on each hit and cancels on disconnect',()=>{
 function fixture(){
 const f=fighter(),e=enemy(180),targets=[e],hits=[];
 const runner=createStoryBaseEffects({fighter:f,kit:{stats:{}},terrain:{width:1000,height:390,ground:100,platforms:[]},targets:()=>targets,forms:{cast:{form:null,missiles:0,n:0}},hitEnemy:(e,d)=>{hits.push(d);e.hp-=d;},setStatus:()=>{},quake:()=>{},echoRing:()=>{},critChance:()=>0,critMult:()=>2,bloodMult:()=>1,random:()=>.5});
 const step=n=>{for(let i=0;i<n;i++)runner.tick(STEP);};return {f,e,hits,runner,step};
 }
 const a=fixture();assert.equal(a.runner.supported('ghoul'),true);assert.equal(a.runner.cast('ghoul',30,1),true);a.step(6);assert.deepEqual(a.hits,[33]);assert.equal(a.f.hp,106);
 a.e.wx=800;a.step(15);assert.equal(a.hits.length,1);a.e.wx=180;a.step(15);assert.deepEqual(a.hits,[33,33]);
 const b=fixture();b.runner.cast('ghoul',30,1);b.step(6);b.f.connected=false;b.step(100);assert.equal(b.hits.length,1);
});
