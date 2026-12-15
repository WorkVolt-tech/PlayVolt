import test from 'node:test';
import assert from 'node:assert/strict';
import {createLegendaryEffect,LEGENDARY_ACTIVE_IDS} from '../src/game/combat/legendaryActiveRules.js';
function fixture(){
 const player={x:100,y:82,w:22,h:36,dir:1,hp:50,maxHp:100,dead:false};
 const enemy={wx:150,y:82,w:20,h:36,hp:10000,dead:false,type:{label:'Skeleton'}};
 const g={enemies:[enemy],spellPow:30,aimUp:false},hits=[],statuses=[];
 const deps={player,visible:g=>g.enemies,zap:(e,d)=>{hits.push(d);e.hp-=d;},surfaceAt:()=>100,groundAt:()=>true,pushOutSolids:()=>({}),platforms:[],worldWidth:900,ground:100,bloodMult:()=>1,setStatus:(e,k,v)=>{statuses.push(k);e[k]=v;}};
 return {player,enemy,g,hits,statuses,deps};
}
test('all nine refined legendary effects advance independently',()=>{
 assert.equal(LEGENDARY_ACTIVE_IDS.length,9);
 for(const id of LEGENDARY_ACTIVE_IDS){
  const a=fixture(),b=fixture(),first=createLegendaryEffect(id,a.g,1,a.deps),second=createLegendaryEffect(id,b.g,1,b.deps);
  assert.ok(first);assert.ok(second);assert.notEqual(first.state,second.state);
  for(let i=0;i<100;i++){if(!first.update(50))break;}
  assert.ok(first.state.elapsed>0);assert.equal(second.state.elapsed,0);
 }
});
test('target-dependent casts reject missing targets; Grave and Blood retain interruption',()=>{
 const a=fixture();a.g.enemies=[];
 for(const id of ['grave','rot','storm','rime'])assert.equal(createLegendaryEffect('legendary_soul_'+id,a.g,1,a.deps),false);
 const b=fixture(),grave=createLegendaryEffect('legendary_soul_grave',b.g,1,b.deps),blood=createLegendaryEffect('legendary_soul_blood',b.g,1,b.deps);
 b.player.stunT=500;grave.update(250);blood.update(250);assert.equal(b.hits.length,0);
});
test('refined poison goes through the injected ownership writer',()=>{
 const a=fixture(),rot=createLegendaryEffect('legendary_soul_rot',a.g,1,a.deps);
 for(let i=0;i<70;i++){if(!rot.update(50))break;}
 assert.ok(a.statuses.includes('poison'));
});
