import test from 'node:test';
import assert from 'node:assert/strict';
import {createEclipseNova,stepEclipseNova,eclipseStoryDamage,eclipseTargetDamage} from '../src/game/combat/eclipseNovaRules.js';
import {createBaseSoulEffects,FUSION_READY_IDS} from '../src/game/combat/baseSoulRules.js';
import {createStoryBaseEffects} from '../src/server/storyBaseEffects.js';
const STEP=1000/60;
const enemy=(x,y=80,label='Beast')=>({wx:x,y,w:20,h:40,hp:1000,dead:false,type:{label}});
test('fixed center, 950ms pull, one collapse and original combined damage budget',()=>{
 const p={x:100,y:80,dir:1},a=enemy(160),b=enemy(250,80,'Skeleton'),outside=enemy(500),boss={...enemy(210),isBoss:true},hits=[];
 const d=eclipseStoryDamage(30,1),s=createEclipseNova(p,[a,b],d,{width:1000});
 assert.equal(s.x,160);assert.equal(eclipseTargetDamage(d,a),95);assert.equal(eclipseTargetDamage(d,b),122);
 const deps={move:(e,d)=>e.wx+=d,hit:(e,d)=>hits.push([e,d])};
 for(let i=0;i<56;i++)stepEclipseNova(s,STEP,[a,b,outside,boss],deps);
 assert.equal(hits.length,0);assert.ok(b.wx<250);assert.equal(boss.wx,210);assert.equal(outside.wx,500);
 stepEclipseNova(s,STEP,[a,b,outside,boss],deps);assert.equal(hits.length,3);assert.equal(s.spent,true);
 for(let i=0;i<20;i++)stepEclipseNova(s,STEP,[a,b,boss],deps);assert.equal(hits.length,3);assert.equal(s.done,true);
});
test('quarter guard pull, placement cap, wall and cancellation',()=>{
 const p={x:100,y:80,dir:1},a=enemy(400),s=createEclipseNova(p,[a],{holy:1,void:1},{width:1000});
 assert.equal(s.x,260);
 const q=enemy(300),r=enemy(300),blocked=enemy(320),hits=[];
 stepEclipseNova(s,100,[q,r,blocked],{move:(e,d)=>e.wx+=d,hit:(e,d)=>hits.push(d),guarded:e=>e===r,clearPath:(x,y,bx)=>bx!==320});
 assert.equal(q.wx,290.5);assert.equal(r.wx,297.625);assert.equal(blocked.wx,320);
 assert.equal(stepEclipseNova(s,950,[q],{active:()=>false,move:()=>{},hit:()=>{throw Error('inactive hit');}}),false);assert.equal(hits.length,0);
});
test('shared base handler creates one fusion effect with no parent casts',()=>{
 const player={x:100,y:80,dir:1,hp:100},e=enemy(160),effects=[],hits=[],noop=()=>{};
 const g={enemies:[e],spellPow:30};
 const h=createBaseSoulEffects({player,game:g,addFx:f=>effects.push(f),zap:(e,d)=>hits.push(d),burst:noop,flash:noop,WORLD_W:1000,platforms:()=>[]});
 assert.equal(FUSION_READY_IDS.includes('fusion_eclipse'),true);
 h.fusion_eclipse(g,1);assert.equal(effects.length,1);
 for(let i=0;i<56;i++)effects[0].update(STEP);assert.equal(hits.length,0);
 effects[0].update(STEP);assert.deepEqual(hits,[95]);
});
test('trusted slot dispatch executes delayed collapse and cancels on disconnect',()=>{
 function fixture(){
 const fighter={x:100,y:80,w:20,h:40,dir:1,hp:100,maxHp:100,connected:true,clock:0},e=enemy(160),hits=[];
 const runner=createStoryBaseEffects({fighter,kit:{stats:{}},terrain:{width:1000,height:390,ground:100,platforms:[]},targets:()=>[e],forms:{cast:{form:null,missiles:0,n:0}},hitEnemy:(e,d)=>{hits.push(d);e.hp-=d;},setStatus:()=>{},quake:()=>{},echoRing:()=>{},critChance:()=>0,critMult:()=>2,bloodMult:()=>1,random:()=>.5});
 return {fighter,hits,runner,step:n=>{for(let i=0;i<n;i++)runner.tick(STEP);}};
 }
 const a=fixture();assert.equal(a.runner.supported('fusion_eclipse'),true);assert.equal(a.runner.cast('fusion_eclipse',30,1),true);a.step(56);assert.equal(a.hits.length,0);a.step(20);assert.deepEqual(a.hits,[95]);
 const b=fixture();b.runner.cast('fusion_eclipse',30,1);b.step(20);b.fighter.connected=false;b.step(60);assert.equal(b.hits.length,0);
});
