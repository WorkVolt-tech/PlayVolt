import test from 'node:test';
import assert from 'node:assert/strict';
import {createGearEffectRules,stepTargetEffects} from '../src/game/loot/gearEffectRules.js';
const fighter=()=>({x:100,y:100,hp:50,maxHp:100,mp:0,maxMp:60,iframes:0});
const enemy=(wx=120)=>({wx,y:100,h:36,hp:1000,maxHp:1000,type:{label:'Skeleton'},vx:0,hit(d){this.hp-=d;}});
test('gear stat bonuses and defensive effects are isolated per fighter',()=>{
 const f=fighter(),g=fighter(),e=enemy();
 const stats={dmgPct:20,crit:5,as:10,specials:['guardian','fleet_foot','shadow_strike','phantom_veil','astral_recovery']};
 let reduced=0;
 const a=createGearEffectRules({fighter:()=>f,stats:()=>stats,reduceSkillCooldowns:v=>reduced=v});
 const b=createGearEffectRules({fighter:()=>g,stats:()=>stats});
 assert.equal(a.gearDamageMult(e),1.2);assert.equal(a.gearCrit(),.05);assert.equal(a.gearAttackSpeed(),.1);assert.equal(a.dashCDMult(),.65);
 assert.equal(a.guardHit(40),20);assert.equal(a.guardHit(40),40);assert.equal(b.effects.guard,0);
 a.onDodge();assert.equal(f.iframes,700);assert.equal(reduced,.8);assert.equal(a.effects.shadow,1500);assert.equal(b.effects.shadow,0);
});
test('elemental hits, leech, resonance and echoes reuse the original rules',()=>{
 const f=fighter(),e=enemy(),other=enemy(140);
 const a=createGearEffectRules({fighter:()=>f,stats:()=>({ls:10,elem:{fire:10},specials:['soul_resonance','echo_blade','frenzy','second_wind']}),targets:()=>[e,other],random:()=>.99});
 a.onWeaponHit(e,100,true);assert.equal(f.hp,60);assert.equal(f.mp,2);assert.equal(e.hp,990);assert.equal(e.burn.d,5);
 assert.equal(a.effects.frenzy,3000);assert.equal(a.effects.echoes.length,1);
 a.tickGearEffects(150);assert.equal(e.hp,955);assert.equal(a.effects.echoes.length,0);
 stepTargetEffects([e,other],500);assert.equal(e.hp,950);assert.equal(e.burn.t,1500);
 f.hp=20;a.tickRecovery(1000);assert.equal(f.hp,22);
});
test('original fusion parent scaling, soul power cap and phasing',()=>{
 const f=fighter(),e=enemy();
 const a=createGearEffectRules({fighter:()=>f,stats:()=>({soulFx:{fusion:4,bat:4,ghost:1}}),soul:k=>k==='fusion'?{parents:['bat','bone']}:null,targets:()=>[e],random:()=>0});
 a.onWeaponHit(e,100,false);assert.equal(e.hp,836);assert.equal(e.stun,300);assert.equal(a.soulPhase(),true);
});
