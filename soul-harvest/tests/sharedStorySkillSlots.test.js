import test from 'node:test';
import assert from 'node:assert/strict';
import {createStorySkillSlots} from '../src/server/storySkillSlots.js';
import {createClassRules} from '../src/game/combat/classRules.js';
import {createClassCatalogue} from '../src/game/combat/classCatalogue.js';
import {createFormRules} from '../src/game/combat/formRules.js';
const grave='legendary_soul_grave',sun='legendary_soul_sun';
function fixture(cls=null,tree={},stats={}){
 const fighter={x:100,y:80,dir:1,hp:100,maxHp:100,mp:100,connected:true,dead:false};
 const progress={cls,tree,equip:[grave,sun],soulInv:{[grave]:3,[sun]:1}},kit={stats};
 const hits=[],timers=[],quakes=[];let accepted=true,power=30;
 const effects={cast:(...args)=>{hits.push([...args,fighter.dir,forms.cast.form]);return accepted;}};
 const forms=createFormRules({classId:()=>cls,fighter:()=>fighter,quake:(...args)=>quakes.push(args),later:(ms,fn)=>timers.push({ms,fn})});
 const classRules=createClassRules({catalogue:createClassCatalogue(),progress:()=>progress,fighter:()=>fighter,stats:()=>kit.stats});
 const slots=createStorySkillSlots({fighter,kit,progress,forms,classRules,effects,spellPower:()=>power});
 return {fighter,progress,slots,hits,timers,quakes,forms,classRules,setPower:n=>{power=n;},reject:()=>{accepted=false;}};
}
test('trusted slot rank, mana reduction, speed, independent cooldowns and rejection',()=>{
 const a=fixture(null,{}, {manaCost:20,castSpeed:25,skillPct:20});
 assert.equal(a.slots.cast(2),false);assert.equal(a.slots.cast(0,true),true);
 assert.equal(a.fighter.mp,76);assert.equal(a.slots.cooldowns[0],2240);
 assert.equal(a.hits[0][0],grave);assert.equal(a.hits[0][1],30);assert.ok(Math.abs(a.hits[0][2]-1.32)<1e-9);assert.equal(a.hits[0][3],true);
 assert.equal(a.slots.cast(0),false);assert.equal(a.slots.cast(1),true);assert.equal(a.fighter.mp,52);
 const b=fixture();b.reject();assert.equal(b.slots.cast(0),false);assert.equal(b.fighter.mp,100);assert.equal(b.slots.cooldowns[0],0);assert.equal(b.classRules.fx.casts,0);
 b.progress.soulInv[grave]=0;assert.equal(b.slots.supported(0),false);b.progress.equip[1]='bat';assert.equal(b.slots.cast(1),false);
});
test('original heavy quake, swift buffs and spectral echo without extra payment',()=>{
 const h=fixture('gravewarden');assert.equal(h.slots.cast(0),true);assert.equal(h.quakes.length,1);assert.ok(Math.abs(h.quakes[0][2]-29.7)<1e-9);assert.equal(h.quakes[0][3],130);
 const s=fixture('duskrunner');s.slots.cast(0);assert.equal(s.forms.formHaste(),.2);assert.equal(s.forms.formCrit(),true);assert.equal(s.forms.formCrit(),true);assert.equal(s.forms.formCrit(),false);
 const e=fixture('soulweaver');e.slots.cast(0,true);assert.equal(e.timers[0].ms,700);e.timers[0].fn();assert.equal(e.hits.length,2);assert.ok(Math.abs(e.hits[1][2]-.385)<1e-9);assert.equal(e.fighter.mp,70);assert.equal(e.classRules.fx.casts,1);
 e.slots.cast(1);e.fighter.connected=false;e.timers[1].fn();assert.equal(e.hits.length,3);
});
test('original class payment rules including free Inferno and Lich health cost',()=>{
 const i=fixture('voidlord',{inferno:1});i.classRules.fx.casts=3;i.fighter.mp=0;assert.equal(i.slots.cast(0),true);assert.equal(i.fighter.mp,0);assert.ok(Math.abs(i.hits[0][2]-1.65)<1e-9);
 const l=fixture('voidlord',{lich:1});l.fighter.mp=0;assert.equal(l.slots.cast(0),true);assert.equal(l.fighter.hp,55);
 l.fighter.stonePose={done:false};assert.equal(l.slots.cast(1),false);
});

test('overlapping spectral echoes retain original aim, facing, form and power without extra payment',()=>{
 const a=fixture('soulweaver');
 assert.equal(a.slots.cast(0,true),true);
 a.fighter.dir=-1;a.setPower(90);
 assert.equal(a.slots.cast(1,false),true);
 a.timers[0].fn();a.timers[1].fn();
 assert.deepEqual(a.hits[2].slice(3),[true,1,'spectral']);
 assert.deepEqual(a.hits[3].slice(3),[false,-1,'spectral']);
 assert.equal(a.hits[2][1],30);assert.equal(a.hits[3][1],90);
 assert.equal(a.fighter.dir,-1);assert.equal(a.fighter.mp,40);
});
test('Reaver spectral echo does not advance its form cycle',()=>{
 const a=fixture('soulreaver');a.slots.cast(0);a.slots.cast(1,true);
 assert.equal(a.forms.formOf(),'spectral');assert.equal(a.timers.length,1);
 a.timers[0].fn();assert.equal(a.hits.at(-1)[5],'spectral');
 assert.equal(a.forms.formOf(),'spectral');a.slots.cooldowns[0]=0;a.fighter.mp=100;
 assert.equal(a.slots.cast(0),true);assert.equal(a.forms.formOf(),'heavy');
});
