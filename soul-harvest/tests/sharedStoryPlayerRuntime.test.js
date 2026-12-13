import test from 'node:test';
import assert from 'node:assert/strict';
import {createStoryPlayerRuntime} from '../src/server/storyPlayerRuntime.js';
import {createAttributeRules} from '../src/game/combat/attributeRules.js';
import {consumePotion} from '../src/game/combat/potionRules.js';
const terrain={map:'fixture',width:600,height:400,ground:300,platforms:[{kind:'solid',wx:0,y:300,w:600,h:100}]};
function setup(defense='dash',extra={}){
 const kit={gear:{weapon:{type:'sword'}},ids:{feet:'old_boots'},stats:{speed:0,dmgMult:1,dmg:0,dashCD:0,def:20,attr:{},specials:[],soulFx:{},mastery:{L:1},...extra.stats}};
 const progress={attrs:{str:5,dex:5,int:5,luk:5,vit:5},journey:0,tree:{},...extra.progress};
 const fighter={id:'a',level:1,w:22,h:36,hp:120,maxHp:120,mp:60,maxMp:60,clock:0,animT:0,vx:0,vy:0,dir:1,onGround:true,dead:false,iframes:0,dodgeT:0,dashCD:0,dashT:0,dashing:false,airDash:true,airJumps:1,coyote:0,jumpBuf:0,wallKick:0,stunT:0,chillT:0,potionCD:0,potions:{hp:2,mp:1},atk:null,atkBox:null,wraith:false};
 const character={fighter,kit,progress,attributes:createAttributeRules({attrs:progress.attrs,kit}),abilities:new Set(extra.abilities||[]),defense};
 return createStoryPlayerRuntime({character,terrain,spawn:{x:200,y:282},regionLevel:1,targets:()=>extra.targets||[],random:()=>.99});
}
test('intent validation, short taps and disconnect',()=>{
 const r=setup(),p=r.fighter;
 assert.equal(r.submit({seq:0,held:{right:true},x:500}),false);
 assert.equal(r.submit({seq:0,held:{attack:true}}),false);
 assert.equal(r.submit({seq:0,held:{right:true,jump:true}}),true);
 assert.equal(r.submit({seq:0,held:{left:true}}),false);
 assert.equal(r.submit({seq:1,held:{right:true}}),true);
 r.tick();assert.ok(p.y<282);assert.ok(p.x>200);assert.equal(p.airJumps,1);
 r.setConnected(false);const x=p.x;assert.equal(r.submit({seq:2,held:{right:true}}),false);r.tick();assert.equal(p.x,x);
 r.setConnected(true);assert.equal(r.submit({seq:1,held:{left:true}}),false);assert.equal(r.submit({seq:2,held:{left:true}}),true);
 assert.throws(()=>r.tick(50),/fixed/);
});
test('five original defenses, parry and preserved existing guard immunity bug',()=>{
 for(const mode of ['dash','slide','sidestep','blink']){
  const r=setup(mode),p=r.fighter;r.submit({seq:0,held:{dash:true}});r.tick();assert.ok(p.dodgeT>0);
  r.resolveDamage({damage:40,sourceX:p.x+20});assert.equal(p.hp,120);
  if(mode==='blink')assert.ok(p.x>300);if(mode==='sidestep'){assert.ok(p.x<200);assert.equal(p.dashCD,0);}
 }
 const e={wx:240,y:282,dead:false,isBoss:false,stun:0,cool:0,atk:{},state:'attack'},r=setup('guard',{targets:[e]}),p=r.fighter;
 p.mp=30;r.submit({seq:0,held:{dash:true}});r.tick();r.resolveDamage({damage:40,sourceX:240});
 assert.equal(p.hp,120);assert.equal(e.stun,900);assert.equal(e.atk,null);assert.ok(p.mp>36);
 // Existing hitRules grants 300ms iframes before applying block damage.
 // Preserve parity and track the discrepancy; fix separately in both modes.
 p.iframes=0;p.clock+=200;r.resolveDamage({damage:40,sourceX:240});assert.equal(p.hp,120);
 p.iframes=0;r.resolveDamage({damage:40,sourceX:180,element:'ice'});assert.equal(p.hp,90);assert.equal(p.chillT,1500);
});
test('per-seat potion resources, cooldown and stale input',()=>{
 const a=setup(),b=setup(),p=a.fighter;p.hp=60;b.fighter.hp=60;
 a.submit({seq:0,held:{hpPotion:true,right:true}});a.tick();assert.equal(p.hp,108);assert.equal(p.potions.hp,1);assert.equal(p.potionSerial,1);assert.equal(b.fighter.hp,60);
 for(let i=0;i<40;i++)a.tick();assert.equal(p.potions.hp,1);assert.equal(a.input.held.right,false);
 p.hp=40;assert.equal(consumePotion(p,'hp',['heal']).amount,19);assert.equal(consumePotion(p,'hp').ok,false);
});
test('gear cooldown and independent class death protection',()=>{
 const a=setup('dash',{stats:{specials:['fleet_foot'],dashPct:20},progress:{tree:{unbreakable:1}}}),b=setup();
 a.submit({seq:0,held:{dash:true}});a.tick();assert.equal(a.fighter.dashCD,312);
 a.fighter.dodgeT=0;a.fighter.iframes=0;a.resolveDamage({damage:10000,sourceX:500});assert.equal(a.fighter.hp,1);assert.equal(a.classEffects.unbreakCD,90000);assert.equal(b.classEffects.unbreakCD,0);
 a.tickEffects();assert.ok(a.classEffects.unbreakCD<90000);
});
