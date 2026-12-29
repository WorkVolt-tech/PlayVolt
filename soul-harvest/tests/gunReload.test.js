import test from 'node:test';import assert from 'node:assert/strict';
import {createAmmo,syncAmmo,canFire,stepAmmo,startReload} from '../src/game/combat/ammoRules.js';
import {stepReloadTap,RELOAD_TAP_MS} from '../src/game/combat/reloadTap.js';
import {RANGED,GUNS} from '../src/game/combat/rangedMoves.js';
import {twinPistols,TWIN_LEVEL} from '../src/game/combat/twinPistols.js';
import {applyMasteryLevel,unlocks} from '../src/game/combat/masteryRules.js';
import {createRangedCombat} from '../src/game/combat/rangedCombatRules.js';import {reloadTime,QUICK_RELOAD} from '../src/game/combat/ammoRules.js';
import {weaponVisual,resolvePeerKit} from '../src/game/partyAppearance.js';
const setup=type=>{const moves={type,...RANGED[type]},ammo=createAmmo();syncAmmo(ammo,moves,{});return {moves,ammo,f:{clock:1000}};};
const tap=(s,at,extra={})=>{s.f.clock=at;return stepReloadTap(s.f,{up:true,attack:false,ok:true,...extra},s.ammo,s.moves,{});};
test('double-tap Up reloads every gun that has fired, and only guns',()=>{
 for(const type of GUNS){const s=setup(type);s.ammo.left--;assert.equal(tap(s,1000),false,type);assert.equal(tap(s,1200),true,type);assert.ok(s.ammo.reloadT>0);
  const {moves,ammo}=s;assert.equal(canFire(ammo,moves,{}),false,type+' held trigger must not cancel it');stepAmmo(ammo,moves,{},ammo.reloadMax+1);assert.equal(ammo.left,ammo.mag);assert.equal(canFire(ammo,moves,{}),true);}
 for(const type of ['bow','wand']){const s=setup(type);tap(s,1000);assert.equal(tap(s,1100),false);}
});
test('slow taps, a full magazine, stun, climbing and up-attacks do not reload',()=>{
 let s=setup('glock');tap(s,1000);assert.equal(tap(s,1100),false,'full');
 s=setup('glock');s.ammo.left=3;tap(s,1000);assert.equal(tap(s,1000+RELOAD_TAP_MS),false,'slow');
 s=setup('glock');s.ammo.left=3;tap(s,1000);tap(s,1080,{up:false,attack:true});assert.equal(tap(s,1160),false,'up + attack');
 s=setup('glock');s.ammo.left=3;tap(s,1000);assert.equal(tap(s,1100,{ok:false}),false,'stunned');
 s=setup('glock');s.ammo.left=3;s.f.climb={};tap(s,1000);assert.equal(tap(s,1100),false,'climbing');
 s=setup('machinegun');s.ammo.left=3;s.f.clock=1;stepReloadTap(s.f,{up:true},s.ammo,s.moves,{},900);s.f.clock=90;assert.equal(stepReloadTap(s.f,{up:true},s.ammo,s.moves,{},900),false,'Lead Storm');
});
test('an automatic top-up can still be cut short by firing, unless the player asks for it',()=>{
 const s=setup('rifle');s.ammo.left=5;startReload(s.ammo,s.moves,{});assert.equal(canFire(s.ammo,s.moves,{}),true);assert.equal(s.ammo.left,5);
 startReload(s.ammo,s.moves,{});tap(s,1000);assert.equal(tap(s,1100),true);assert.equal(canFire(s.ammo,s.moves,{}),false);
});
test('pistols become a pair at the twin mastery level, also for party members',()=>{
 const kit=(type,L)=>applyMasteryLevel({stats:{},gear:{weapon:{type}}},L);
 for(const type of ['glock','revolver']){assert.equal(twinPistols(kit(type,TWIN_LEVEL-1)),false);assert.equal(twinPistols(kit(type,TWIN_LEVEL)),true);assert.match(unlocks(type).find(u=>u[0]===TWIN_LEVEL)[1],/^Twin/);}
 assert.equal(twinPistols(kit('rifle',30)),false);assert.equal(twinPistols(undefined),false);
 assert.equal(twinPistols(resolvePeerKit({weapon:'pocket_glock',weaponVisual:weaponVisual({blade:'#3a3e44',twin:true})})),true);
 assert.equal(twinPistols(resolvePeerKit({weapon:'pocket_glock',weaponVisual:weaponVisual({blade:'#3a3e44',twin:'yes'})})),false);
});
test('a reload the player asks for is much faster, also when one is already running',()=>{
 for(const type of GUNS){let s=setup(type);s.ammo.left=0;const normal=reloadTime(s.moves,{});tap(s,1000);tap(s,1100);assert.equal(s.ammo.reloadT,Math.round(normal*QUICK_RELOAD));assert.ok(s.ammo.reloadT<=normal/2);
  s=setup(type);s.ammo.left=0;startReload(s.ammo,s.moves,{});stepAmmo(s.ammo,s.moves,{},normal/2);tap(s,1000);assert.equal(tap(s,1100),true);assert.ok(Math.abs(s.ammo.reloadT-normal/2*QUICK_RELOAD)<1);
  const t=s.ammo.reloadT;tap(s,1200);assert.equal(tap(s,1250),false,'no stacking');assert.equal(s.ammo.reloadT,t);}
});
test('a pair fires two full bullets per shot from two muzzles and carries two magazines',()=>{
 for(const type of ['glock','revolver','rifle'])for(const aim of [0,-1.15]){
  const shoot=L=>{const moves={type,...RANGED[type]},kit={stats:{mastery:{type,L}},gear:{weapon:{}}},player={x:0,y:0,dir:1,onGround:true},ammo=createAmmo(),none=()=>{};
   const wshots=[];const q=createRangedCombat({player,kit:()=>kit,moves:()=>moves,targets:()=>[],platforms:()=>[],ammo,wshots,momentum:{},shotMarks:()=>({}),recordMachineRound:none});
   q.fireShots(player,{...moves.combo[0],aim});return {wshots,ammo};};
  const one=shoot(TWIN_LEVEL-1),two=shoot(TWIN_LEVEL),k=type==='rifle'?1:2;
  assert.equal(one.wshots.length,1);assert.equal(two.wshots.length,k,type);assert.equal(two.ammo.mag,one.ammo.mag*k);assert.equal(two.ammo.mag-two.ammo.left,k);
  if(k===2){const [a,b]=two.wshots;assert.equal(a.dmg,one.wshots[0].dmg);assert.equal(b.dmg,a.dmg);assert.deepEqual([a.x,a.y,a.vx,a.vy],[one.wshots[0].x,one.wshots[0].y,b.vx,b.vy]);assert.ok(Math.abs(Math.hypot(a.x-b.x,a.y-b.y)-10)<1e-6);assert.notEqual(a.hit,b.hit);}}
});
