import test from 'node:test';
import assert from 'node:assert/strict';
import {createStoryOffenseArena} from '../src/server/storyOffenseArena.js';
import {createGearEffectRules} from '../src/game/loot/gearEffectRules.js';
import {createClassRules} from '../src/game/combat/classRules.js';
import {createClassCatalogue} from '../src/game/combat/classCatalogue.js';
import {createMasteryRules} from '../src/game/combat/masteryRules.js';
import {createAttributeRules} from '../src/game/combat/attributeRules.js';
import {createMasteryWave,advanceMasteryWave,resolveFormEcho,resolveFormShards} from '../src/game/combat/offensiveEffectRules.js';
import {resolvePlungeLanding} from '../src/game/combat/meleeRules.js';
const foe=(key,x=240)=>({key,map:'fixture',wx:x,y:200,w:20,h:62,hp:1000,maxHp:1000,dir:-1,vx:0,vy:0,stun:0,type:{label:'Skeleton'},dead:false});
function fixture(){
 const a={id:'a',map:'fixture',connected:true,hp:60,maxHp:100,mp:20,maxMp:60,x:200,y:200,dir:1},b={...a,id:'b',x:300};
 const e=foe('e:0'),q=foe('q:0',280),entities=new Map([[e.key,e],[q.key,q]]),hits=[],kills=[];
 const arena=createStoryOffenseArena({terrain:{map:'fixture'},entities,damageEnemy:(key,d,x)=>{const t=entities.get(key);if(!t||t.dead)return false;hits.push([key,d,x]);t.hp=Math.max(0,t.hp-d);if(!t.hp)t.dead=true;return true;}});
 const A=arena.bind(a,e=>kills.push(['a',e.key])),B=arena.bind(b,e=>kills.push(['b',e.key]));
 return {arena,a,b,e,q,entities,hits,kills,A,B};
}
test('authority routes real gear element damage, life steal and delayed echoes to current generation',()=>{
 const {a,e,q,A,hits,entities}=fixture();
 const g=createGearEffectRules({fighter:()=>a,stats:()=>({elem:{fire:10,lightning:5},ls:10,specials:['echo_blade']}),targets:A.targets,hitEnemy:A.hitEnemy,setStatus:A.setStatus,random:()=>.99});
 A.hitEnemy(e,20);g.onWeaponHit(e,20,false);
 assert.deepEqual(hits,[['e:0',20,200],['e:0',10,200],['e:0',5,200],['q:0',5,200]]);
 assert.equal(a.hp,62);assert.equal(e.burn.ownerSeat,'a');
 const replacement=foe('e:1');entities.delete(e.key);entities.set(replacement.key,replacement);
 g.tickGearEffects(150);assert.equal(replacement.hp,1000);assert.equal(hits.length,4);
 assert.equal(A.hitEnemy({...q},100),false);assert.equal(q.hp,995);
});
test('status timers tick once per enemy and retain source owner across different attackers',()=>{
 const {arena,a,b,e,A,B,hits,kills}=fixture();
 A.setStatus(e,'burn',{t:2000,d:5,k:0});B.setStatus(e,'poison',{t:3000,d:4,n:3,k:0});e.hp=17;
 for(let i=0;i<10;i++)arena.tickTargetEffects(50);
 assert.deepEqual(hits,[['e:0',5,200],['e:0',12,300]]);assert.deepEqual(kills,[['b','e:0']]);assert.equal(e.dead,true);
 arena.tickTargetEffects(50);assert.equal(hits.length,2);
});
test('real class/gear/mastery attribute hooks and independently owned bleed',()=>{
 const {arena,a,b,e,A,B,hits}=fixture(),progress={cls:'gravewarden',tree:{tide:1,edge:1}},stats={dmgPct:10,crit:5,specials:['shadow_strike']},kit={stats,gear:{weapon:{type:'sword'}}};
 const cr=createClassRules({catalogue:createClassCatalogue(),progress:()=>progress,fighter:()=>a,stats:()=>stats});
 const m=createMasteryRules({type:()=> 'sword',lvl:()=>20,fighter:()=>a});
 const g=createGearEffectRules({fighter:()=>a,stats:()=>stats,classDamageMult:cr.classDamageMult,onClassDodge:cr.onClassDodge,onMasteryDodge:m.onMasteryDodge});
 const at=createAttributeRules({attrs:{str:15,dex:5},kit},{gearDamageMult:g.gearDamageMult,gearCrit:g.gearCrit,masteryCrit:m.masteryCrit,random:()=>.5});
 g.onDodge();assert.equal(at.meleeDamage(100,e,'sword').crit,true);assert.equal(m.fx.riposte,0);assert.equal(cr.fx.edge,0);
 const axe=createMasteryRules({type:()=> 'axe',lvl:()=>20,fighter:()=>b,setStatus:B.setStatus});axe.onMasteryHit(e,100);
 assert.equal(e.bleed.ownerSeat,'b');assert.equal(e.bleed.left,40);
 for(let i=0;i<10;i++)arena.tickTargetEffects(50);assert.equal(hits[0][2],300);assert.ok(e.hp<1000);
});
test('original plunge, form ring/shards and travelling mastery wave',()=>{
 const {a,e,q,A,hits}=fixture();
 resolvePlungeLanding(a,A.targets(),{dmgMult:1,dmg:0},20,A.hitEnemy);assert.equal(e.hp,956);assert.equal(q.hp,956);
 resolveFormEcho(A.targets(),240,200,10,20,A.hitEnemy);assert.equal(e.hp,946);
 resolveFormShards(A.targets(),240,200,10,1,e,{random:()=>0,critChance:()=>.05,critMult:()=>2,hit:A.hitEnemy});assert.equal(q.hp,936);
 const w=createMasteryWave(a,1,150,20);advanceMasteryWave(w,70,A.targets(),A.hitEnemy);assert.equal(e.hp,926);advanceMasteryWave(w,5,A.targets(),A.hitEnemy);assert.equal(e.hp,926);assert.equal(e.vy,-4.5);
});
