import test from 'node:test';
import assert from 'node:assert/strict';
import {buildMoves} from '../src/game/entities/movesets.js';
import {createStoryMelee} from '../src/server/storyMelee.js';
import {takeDamage} from '../src/game/combat/hitRules.js';
import {guardBlock} from '../src/game/combat/defenseRules.js';
import {resolveMeleeContacts} from '../src/game/combat/meleeRules.js';
const kit={stats:{dmgMult:1,dmg:0,stagger:0}};
function setup(type='sword'){
 const f={x:200,y:200,dir:1,w:22,h:36,onGround:true,connected:true,dead:false,vx:0,vy:0,squash:0,flip:0,atk:null,atkBox:null};
 const moves=buildMoves({type},kit.stats),events=[],targets=[];
 const execution={speed:()=>1,chargeUpdate:()=>{},onFinisher:()=>events.push('finisher'),reachBonus:()=>1,meleeDamage:d=>({dmg:d,crit:false}),backstabBonus:()=>1,stunBonus:()=>1,hitEnemy:(e,d)=>{e.hp-=d;events.push(['hit',d]);},onWeaponHit:()=>events.push('gear'),onMasteryHit:()=>events.push('mastery'),onPlungeLand:()=>events.push('plungeLand')};
 const r=createStoryMelee({fighter:f,kit,moves,targets:()=>targets,execution});
 return {r,f,moves,events,targets,execution};
}
const enemy=(x=240,y=200)=>({wx:x,y,w:20,h:62,size:1,dir:-1,hp:1000,maxHp:1000,dead:false,stun:0,type:{hurtId:'skeleton'}});
test('original sword attack timeline, actual sweep and hit deduplication',()=>{
 const {r,f,moves,events,targets}=setup(),e=enemy();targets.push(e);
 r.upkeep(16,{}, {attack:true},true);r.advance(16,{},false,true);
 assert.equal(f.atk.def.id,moves.combo[0].id);
 for(let i=0;i<30;i++){r.upkeep(16,{}, {},true);r.advance(16,{},false,true);r.finishPose();r.resolve();}
 assert.equal(events.filter(e=>Array.isArray(e)).length,1);assert.equal(events.filter(e=>e==='gear').length,1);assert.equal(events.filter(e=>e==='mastery').length,1);assert.ok(e.hp<1000);
});
test('all eight melee types generate actual blade sweeps including whip',()=>{
 for(const type of ['sword','scythe','daggers','greatsword','spear','axe','gauntlets','whip']){
  const {r,f}=setup(type);r.upkeep(16,{}, {attack:true},true);r.advance(16,{},false,true);
  let seen=false;for(let i=0;i<70&&f.atk;i++){r.upkeep(16,{}, {},true);r.advance(16,{},false,true);r.finishPose();if(f.atkBox?.pts?.length){assert.ok(f.atkBox.pts.every(Number.isFinite));seen=true;}}
  assert.ok(seen);
 }
});
test('down-air plunge and input adapter rejects incomplete or ranged execution',()=>{
 const {r,f,moves,events,execution}=setup();f.onGround=false;r.upkeep(16,{}, {attack:true},true);r.advance(16,{down:true},true,true);assert.equal(f.plunging,true);r.plungeLand();assert.equal(f.plunging,false);assert.deepEqual(events,['plungeLand']);
 assert.throws(()=>createStoryMelee({fighter:f,kit,moves,targets:()=>[],execution:{}}),/trusted/);
 assert.throws(()=>createStoryMelee({fighter:f,kit,moves:{ranged:true},targets:()=>[],execution}),/ranged/);
});
test('guard reduced damage applies before block immunity; parry and rear damage preserved',()=>{
 const f={hp:100,maxHp:100,mp:0,maxMp:60,x:200,y:200,dir:1,clock:300,guardStart:0,guarding:true,iframes:0,dodgeT:0,vx:0,vy:0};
 const env={guardBlock:(p,d,x)=>guardBlock(p,d,x)};
 takeDamage(f,50,240,env);assert.equal(f.hp,90);assert.equal(f.iframes,300);
 takeDamage(f,50,240,env);assert.equal(f.hp,90);
 f.iframes=0;f.guardStart=f.clock;takeDamage(f,50,240,env);assert.equal(f.hp,90);assert.equal(f.mp,6);
 f.iframes=0;takeDamage(f,50,160,env);assert.equal(f.hp,40);assert.equal(f.iframes,800);
});
