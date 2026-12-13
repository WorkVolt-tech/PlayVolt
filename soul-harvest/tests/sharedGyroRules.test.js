import test from 'node:test';
import assert from 'node:assert/strict';
import {GYRO_TIMING,createGyroCast,stepGyroCast,gyroDamage} from '../src/game/combat/gyroRules.js';
import {createStoryBaseEffects} from '../src/server/storyBaseEffects.js';
const STEP=1000/60;
const enemy=(x,y=80)=>({wx:x,y,w:20,h:40,hp:1000,dead:false,type:{label:'Skeleton'}});
test('six contacts, 220ms relaunch and original normalized duel split',()=>{
 const a=enemy(100),st=createGyroCast({x:100,y:80,target:a,damage:38}),hits=[];
 const deps={width:1000,hit:(e,d)=>hits.push(d)};
 assert.equal(stepGyroCast(st,STEP,[a],deps),true);assert.equal(st.contacts,1);assert.equal(st.wait,220);assert.equal(st.x,155);
 for(let i=0;i<13;i++)stepGyroCast(st,STEP,[a],deps);assert.equal(hits.length,1);
 for(let i=0;i<200&&!st.done;i++)stepGyroCast(st,STEP,[a],deps);
 assert.equal(st.contacts,6);assert.deepEqual(hits,[38,38,38,38,38,38]);assert.equal(st.done,true);
 assert.deepEqual(Array.from({length:6},(_,i)=>gyroDamage(17,i,'duel')),[3,3,3,3,3,2]);
 assert.equal(stepGyroCast(st,STEP,[a],deps),false);
});
test('prefers different unvisited targets, cancels on blocked hit and invalidated caster',()=>{
 const a=enemy(100),b=enemy(180),c=enemy(210),s=createGyroCast({x:100,y:80,target:a,damage:38});
 const hits=[];const deps={width:1000,hit:(e,d)=>hits.push(e)};
 stepGyroCast(s,STEP,[a,b,c],deps);assert.equal(s.target,b);
 for(let i=0;i<60&&s.contacts<2;i++)stepGyroCast(s,STEP,[a,b,c],deps);assert.equal(hits[1],b);assert.equal(s.target,c);
 const blocked=createGyroCast({x:100,y:80,target:a,damage:38});assert.equal(stepGyroCast(blocked,STEP,[a],{hit:()=>false}),false);assert.equal(blocked.contacts,0);
 const canceled=createGyroCast({x:100,y:80,target:a,damage:38});assert.equal(stepGyroCast(canceled,STEP,[a],{active:()=>false,hit:()=>{throw Error('inactive hit');}}),false);
 const wall=createGyroCast({x:50,y:80,target:a,damage:38});assert.equal(stepGyroCast(wall,STEP,[a],{wall:()=>.5,hit:()=>{throw Error('wall hit');}}),false);
});
test('trusted slot adapter repeats contacts for one enemy, no stale damage or disconnect continuation',()=>{
 function fixture(){
  const fighter={x:100,y:80,w:20,h:40,dir:1,hp:100,maxHp:100,connected:true,clock:0},e=enemy(140),targets=[e],hits=[];
  const runner=createStoryBaseEffects({fighter,kit:{stats:{}},terrain:{width:1000,height:390,ground:100,platforms:[]},targets:()=>targets,forms:{cast:{form:null,missiles:0,n:0}},hitEnemy:(e,d)=>{hits.push(d);e.hp-=d;},setStatus:()=>{},quake:()=>{},echoRing:()=>{},critChance:()=>0,critMult:()=>2,bloodMult:()=>1,random:()=>.5});
  const step=n=>{for(let i=0;i<n;i++){fighter.clock+=STEP;runner.tick(STEP);}};return {fighter,targets,hits,runner,step};
 }
 const a=fixture();assert.equal(a.runner.supported('gyro'),true);assert.equal(a.runner.cast('gyro',30,1),true);a.step(240);assert.deepEqual(a.hits,[38,38,38,38,38,38]);
 const b=fixture();b.runner.cast('gyro',30,1);b.step(10);assert.equal(b.hits.length,1);b.fighter.connected=false;b.step(240);assert.equal(b.hits.length,1);
 const c=fixture();c.runner.cast('gyro',30,1);c.targets.length=0;c.step(240);assert.equal(c.hits.length,0);
});
