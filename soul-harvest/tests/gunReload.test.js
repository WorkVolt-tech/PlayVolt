import test from 'node:test';import assert from 'node:assert/strict';
import {createAmmo,syncAmmo,canFire,stepAmmo,startReload} from '../src/game/combat/ammoRules.js';
import {stepReloadTap,RELOAD_TAP_MS} from '../src/game/combat/reloadTap.js';
import {RANGED,GUNS} from '../src/game/combat/rangedMoves.js';
import {twinPistols,TWIN_LEVEL} from '../src/game/combat/twinPistols.js';
import {applyMasteryLevel,unlocks} from '../src/game/combat/masteryRules.js';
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
