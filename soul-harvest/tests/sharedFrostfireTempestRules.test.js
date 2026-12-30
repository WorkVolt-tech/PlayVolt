import test from 'node:test';
import assert from 'node:assert/strict';
import {TEMPEST_TIMING,tempestVolley,applyTempestImpact} from '../src/game/combat/frostfireTempestRules.js';
import {createBaseSoulEffects,FUSION_READY_IDS} from '../src/game/combat/baseSoulRules.js';
import {launchSoulMissile} from '../src/game/combat/soulMissileRules.js';
import {shapeSoulMissiles} from '../src/game/combat/soulMissileFormRules.js';
import {createStoryBaseEffects} from '../src/server/storyBaseEffects.js';
const STEP=1000/60;
const enemy=(x=130,y=70)=>({wx:x,y,w:24,h:40,hp:1000,dead:false,type:{label:'Skeleton'}});
test('six alternating bolts, staggered launch and explicit story/duel damage',()=>{
 const a=tempestVolley(30,1);
 assert.deepEqual(a.map(b=>b.element),['fire','ice','fire','ice','fire','ice']);
 assert.deepEqual(a.map(b=>b.delay),[0,90,180,270,360,450]);
 assert.deepEqual(a.map(b=>b.damage),[48,35,48,35,48,35]);
 assert.equal(tempestVolley(30,1,'duel').reduce((s,b)=>s+b.damage,0),35);
});
test('burn refresh preserves timer, frost never freezes bosses, blocked hits do not apply status',()=>{
 const e=enemy();assert.equal(applyTempestImpact(e,'fire',48),true);assert.equal(e.burn.t,3000);assert.equal(e.burn.d,2);
 e.burn.k=240;applyTempestImpact(e,'fire',48);assert.equal(e.burn.k,240);
 assert.equal(applyTempestImpact(e,'ice',35),true);assert.equal(e.frozen,850);
 const b={...enemy(),isBoss:true};assert.equal(applyTempestImpact(b,'ice',35),false);assert.equal(b.frozen,undefined);
 assert.equal(applyTempestImpact(b,'fire',0),false);assert.equal(b.burn,undefined);
});
test('real shared handler generates six bolts; swept impacts, independent forms and cancellation',()=>{
 const p={x:100,y:80,dir:1,hp:100},e=enemy(),out=[],hits=[],noop=()=>{};
 const h=createBaseSoulEffects({player:p,game:{enemies:[e]},missile:m=>out.push(m),aim:(vx,vy)=>({vx,vy}),burst:noop,GROUND:100,WORLD_W:1000});
 assert.equal(FUSION_READY_IDS.includes('fusion_tempest'),true);h.fusion_tempest({spellPow:30},1);assert.equal(out.length,6);
 const effects=[],launch=m=>launchSoulMissile(m,{player:p,targets:()=>[e],enemyAt:()=>null,zap:(e,d)=>{hits.push(d);e.hp-=d;},ground:()=>100,worldWidth:()=>1000,addFx:m=>effects.push(m)});
 launch(out[0]);launch(out[1]);
 for(let i=0;i<40;i++)for(let j=effects.length-1;j>=0;j--)if(!effects[j].update(STEP))effects.splice(j,1);
 assert.deepEqual(hits,[48,35]);assert.equal(e.burn.t,3000);assert.equal(e.frozen,850);
 const shaped=shapeSoulMissiles(out[2],{cast:{form:'swift',missiles:0},quake:noop,critChance:()=>0,critMult:()=>2,hitEnemy:noop,setPoison:noop,later:noop,echoRing:noop});
 assert.equal(shaped.length,2);for(const x of shaped)launch(x);assert.ok(shaped[0].hit!==shaped[1].hit);p.connected=false;assert.equal(shaped[0].update(STEP),false);
});
test('trusted scheduler delivers owned burn and frost; disconnect cancels remaining bolts',()=>{
 const fighter={x:100,y:80,w:20,h:40,dir:1,hp:100,maxHp:100,connected:true,clock:0},e=enemy(),hits=[],status=[];
 const runner=createStoryBaseEffects({fighter,kit:{stats:{}},terrain:{width:1000,height:390,ground:100,platforms:[]},targets:()=>[e],forms:{cast:{form:null,missiles:0,n:0}},hitEnemy:(e,d)=>{hits.push(d);e.hp-=d;},setStatus:(e,k,s)=>{status.push(k);e[k]=s;},quake:()=>{},echoRing:()=>{},critChance:()=>0,critMult:()=>2,bloodMult:()=>1,random:()=>.5});
 assert.equal(runner.cast('fusion_tempest',30,1),true);for(let i=0;i<20;i++)runner.tick(STEP);assert.ok(status.includes('burn'));assert.ok(e.frozen>0);const n=hits.length;fighter.connected=false;for(let i=0;i<60;i++)runner.tick(STEP);assert.equal(hits.length,n);
});
