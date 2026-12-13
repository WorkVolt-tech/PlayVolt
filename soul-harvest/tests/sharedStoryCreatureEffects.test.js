import test from 'node:test';
import assert from 'node:assert/strict';
import {CREATURE_ACTIVE_IDS,CREATURE_REFINEMENT_PENDING,STORY_CREATURE_READY} from '../src/game/combat/creatureSoulRules.js';
import {createStoryBaseEffects} from '../src/server/storyBaseEffects.js';
const STEP=1000/60;
function fixture(){
 const fighter={x:100,y:80,w:20,h:40,dir:1,hp:100,maxHp:200,connected:true,onGround:true,iframes:0,vx:0,vy:0,clock:0};
 const e={wx:130,y:80,w:24,h:40,hp:100000,dead:false,stun:0,vx:0,vy:0,type:{label:'Skeleton'}},targets=[e,{...e,wx:180}],hits=[],status=[];
 const runner=createStoryBaseEffects({fighter,kit:{stats:{}},terrain:{width:1000,height:390,ground:100},targets:()=>targets,forms:{cast:{form:null,missiles:0,n:0}},hitEnemy:(e,d)=>{hits.push(d);e.hp-=d;},setStatus:(e,k,s)=>{status.push(k);e[k]=s;},quake:()=>{},echoRing:()=>{},critChance:()=>0,critMult:()=>2,bloodMult:()=>1,random:()=>.5,now:()=>fighter.clock});
 const step=n=>{for(let i=0;i<n;i++){fighter.clock+=STEP;runner.tick(STEP);}};
 return {fighter,e,targets,hits,status,runner,step};
}
test('all ready original creature handlers advance without browser renderer, unresolved refinements gated',()=>{
 assert.equal(CREATURE_ACTIVE_IDS.length,29);assert.equal(STORY_CREATURE_READY.length,23);
 for(const id of STORY_CREATURE_READY){const a=fixture();assert.equal(a.runner.cast(id,30,1),true);a.step(500);assert.ok(a.hits.every(Number.isFinite));}
 for(const id of CREATURE_REFINEMENT_PENDING){const a=fixture();assert.equal(a.runner.cast(id,30,1),false);}
});
test('Brass blocks exactly three hits per seat and Aegis retaliates independently',()=>{
 const a=fixture(),b=fixture();assert.equal(a.runner.cast('brass',30,1),true);assert.equal(b.runner.creatureGuard(130),false);
 assert.equal(a.runner.creatureGuard(130),true);assert.equal(a.runner.creatureGuard(130),true);assert.equal(a.runner.creatureGuard(130),true);assert.equal(a.runner.creatureGuard(130),false);
 assert.equal(a.runner.cast('aegis',30,1),true);assert.equal(a.runner.creatureGuard(130),false);assert.ok(a.hits.length>0);a.step(100);assert.ok(a.fighter.hp>100);
 a.runner.cancel();assert.equal(a.runner.guard().aegis,null);
});
test('Hex uses authoritative clock and poison route; stale target flight cannot land',()=>{
 const a=fixture();a.fighter.clock=1234;a.runner.cast('hex',30,1);assert.equal(a.e.hexT,7234);assert.ok(a.status.includes('poison'));
 const b=fixture();b.runner.cast('briar',30,1);b.targets.length=0;b.step(50);assert.equal(b.hits.length,0);
 const c=fixture();c.runner.cast('statue',30,1);assert.ok(c.fighter.stonePose);c.fighter.connected=false;c.step(1);assert.equal(c.fighter.stonePose,null);
});
