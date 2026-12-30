import {BASE_ACTIVE_IDS,FUSION_READY_IDS} from '../src/game/combat/baseSoulRules.js';
import {drawBaseSoulVisual} from '../src/game/combat/baseSoulVisuals.js';
import {drawCreatureSoulVisual} from '../src/game/combat/creatureSoulVisuals.js';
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
 assert.equal(CREATURE_ACTIVE_IDS.length,29);assert.equal(STORY_CREATURE_READY.length,29);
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

test('all original base, creature and supported fusion casts expose finite visual-only draw state',()=>{
 for(const id of [...BASE_ACTIVE_IDS,...STORY_CREATURE_READY,...FUSION_READY_IDS]){
  const a=fixture();a.fighter.animT=0;
  // Keep projectile flight observable instead of spawning inside a point-blank enemy.
  if(['bone','fire','skull','venom','gear','fusion_tempest','wisp','rot','miasma','rimespear','seraph','abyssal','echo_retainer','echo_memory'].includes(id)){a.targets[0].wx=260;a.targets[1].wx=310;}
  let draws=0,seen=new Set();
  const numeric=(...args)=>{for(const v of args)if(typeof v==='number')assert.ok(Number.isFinite(v),id+' invalid draw argument '+v);draws++;};
  const ctx=new Proxy({globalAlpha:1},{get:(o,k)=>o[k]??numeric,set:(o,k,v)=>(o[k]=v,true)});
  const deps={ctx,player:a.fighter,worldToScreen:x=>x,glow:numeric,drawBat:numeric,jagged:(x,y,x1,y1)=>[[x,y],[x1,y1]],strokePts:numeric,random:()=>.5};
  assert.ok(a.runner.cast(id,30,1),id+' cast rejected');
  for(let i=0;i<420;i++){
   if(i>0){a.step(1);a.fighter.animT+=STEP;}
   if(i%3!==0&&i>30)continue;
   const effects=a.runner.effectVisuals(),missiles=a.runner.visuals();
   for(const o of [...effects,...missiles]){
    assert.equal(o.update,undefined);assert.equal(o.e,undefined);assert.equal(o.hit,undefined);
    const row=JSON.parse(JSON.stringify(o));if(!row.visualKind||!row.data){if(Number.isFinite(row.wx))seen.add('generic-projectile');continue;}
    seen.add(row.visualKind);
    try{(row.visualKind.startsWith('creature_')?drawCreatureSoulVisual:drawBaseSoulVisual)(row.visualKind,row,row.data,deps);}catch(e){throw Error(id+' '+row.visualKind+': '+e.message);}
   }
   if(a.fighter.stonePose)seen.add('stone-pose');
  }
  assert.ok(seen.size,id+' has no projected visuals');if(!['statue','echo_memory'].includes(id))assert.ok(draws>0,id+' never rendered');
 }
});
