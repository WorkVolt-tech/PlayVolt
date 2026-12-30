import test from 'node:test';
import assert from 'node:assert/strict';
import {enemyAI,targetMetrics,faceTarget} from '../src/game/combat/enemyAIRules.js';
import {stepStoryEnemyAI} from '../src/server/storyEnemyAI.js';
const attacks=(...ids)=>Object.fromEntries(ids.map(id=>[id,{id}]));
const types={skeleton:{attacks:attacks('slash','lunge')},bat:{attacks:attacks('dive')},ghost:{attacks:attacks('phase')},blood_knight:{attacks:attacks('cleave','charge')},necromancer:{attacks:attacks('summon','orb')},gargoyle:{attacks:attacks('slam')}};
const deps={types,wardenAttacks:attacks('reap','leap','bolts'),echoRush:{id:'rush'},echoVolley:{id:'volley'},random:()=>.01,climb:()=>false,minionCount:()=>0};
const E=(o={})=>({wx:0,y:0,vx:0,vy:0,dir:1,cool:0,type:{speed:1,hurtId:'skeleton'},orbit:0,hover:-80,animT:0,casts:0,jumpCD:0,onGround:true,map:'road1',begin(a){this.atk=a},walk(s){this.vx=this.dir*s},...o});
const p=(x,y=0,id='p')=>({x,y,id,map:'road1',hp:100,connected:true});
test('original base and Frontier enemy decisions',()=>{
 for(const [kind,x,y,id] of [['skeleton',30,0,'slash'],['skeleton',100,0,'lunge'],['bat',0,100,'dive'],['ghost',100,0,'phase'],['blood_knight',50,0,'cleave'],['blood_knight',200,0,'charge'],['necromancer',200,0,'orb'],['gargoyle',0,100,'slam'],['warden',50,0,'reap'],['warden',200,0,'leap'],['warden',500,0,'bolts'],['echo_knight',200,0,'rush'],['echo_knight',30,0,'cleave'],['echo_wisp',100,0,'volley'],['echo_scribe',200,0,'volley']]){
  const e=E();enemyAI[kind](e,16,p(x,y),deps);assert.equal(e.atk.id,id);
 }
 const e=E({casts:2});enemyAI.necromancer(e,16,p(40),deps);assert.equal(e.atk.id,'summon');assert.equal(e.vy,-8);assert.equal(e.jumpCD,1800);
 const f=E({casts:2});enemyAI.necromancer(f,16,p(200),{...deps,minionCount:()=>2});assert.equal(f.atk.id,'orb');
 const g=E();enemyAI.skeleton(g,16,p(100),{...deps,random:()=>.5});assert.equal(g.atk,undefined);assert.equal(g.vx,1);
 const h=E();enemyAI.skeleton(h,16,p(10),{...deps,climb:()=>true});assert.equal(h.atk,undefined);
});
test('target math and eligible party members',()=>{
 const e=E();assert.deepEqual(targetMetrics(e,p(-3,4)),{dx:-3,dy:4,dist:3,d2:5});faceTarget(e,p(-4));assert.equal(e.dir,1);faceTarget(e,p(-5));assert.equal(e.dir,-1);
 const party=[{...p(1,0,'dead'),dead:true},{...p(2,0,'off'),map:'other'},{...p(3,0,'offline'),connected:false},p(30,0,'near'),p(100,0,'far')];
 assert.equal(stepStoryEnemyAI(e,16,party,deps),'near');assert.equal(e.atk.id,'slash');assert.equal(e.dir,1);
 assert.equal(stepStoryEnemyAI(E(),16,party.slice(0,3),deps),null);
});
test('variant signature alternates with normal attack',()=>{
 const e=E({type:{speed:1,hurtId:'bramble_husk',base:'skeleton'}}),sig={when:()=>true,atk:{id:'roots',sig:'bramble_husk'}};
 const d={...deps,signatures:{bramble_husk:sig}},party=[p(30)];
 stepStoryEnemyAI(e,16,party,d);assert.equal(e.atk.id,'roots');assert.equal(e.sigDone,true);
 e.atk=null;stepStoryEnemyAI(e,16,party,d);assert.equal(e.atk.id,'slash');assert.equal(e.sigDone,false);
 e.atk=null;stepStoryEnemyAI(e,16,party,d);assert.equal(e.atk.id,'roots');
});
