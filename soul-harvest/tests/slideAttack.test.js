import test from 'node:test';
import assert from 'node:assert/strict';
import {stepPlayerMotion} from '../src/game/combat/playerMotionRules.js';
import {stepWeaponAttack,stepCombatBodyPose} from '../src/game/combat/weaponAttackFrame.js';
import {beginAttack,bufferAttack,tickAttackBuffer} from '../src/game/combat/attackRules.js';
import {tickDefenseTimers} from '../src/game/combat/hitRules.js';
import {SLIDE_MS} from '../src/game/combat/defenseRules.js';
import {slidingPose} from '../src/game/combat/slidePose.js';
const STEP=1000/60;
const hit=(id,extra={})=>({id,from:-1,to:1,a0:60,a1:130,dur:240,blade:30,lunge:5,dmg:10,...extra});
const moves={type:'sword',trait:{},combo:[hit('g1'),hit('g2')],up:hit('up'),air:hit('air'),crouch:hit('crouch'),plunge:hit('plunge')};
function world({floor=4000,ranged=false}={}){
 const f={x:100,y:182,w:22,h:36,dir:1,vx:0,vy:0,clock:0,animT:0,onGround:true,airDash:true,airJumps:1,coyote:0,jumpBuf:0,dashCD:0,dodgeT:0,iframes:0,squash:0,crouchAmt:0,lean:0,runPhase:0,buffer:0,queued:0,comboStep:0,hp:100,maxHp:100,mp:0,maxMp:0};
 const m=ranged?{...moves,type:'glock',ranged:true}:moves,platforms=[{kind:'solid',wx:0,y:200,w:floor,h:40}],ids=[];
 const step=(defense,keys={})=>{
  f.animT++;tickDefenseTimers(f,STEP);tickAttackBuffer(f,STEP);f.clock+=STEP;f.squash*=.78;
  if(f.jumpBuf>0)f.jumpBuf-=STEP;if(keys.jump)f.jumpBuf=130;if(keys.attack)bufferAttack(f);
  stepPlayerMotion(f,STEP,{kit:{stats:{dashCD:0,speed:0}},moves:m,abilities:new Set(),defense,platforms,width:4000,height:900,ground:200,ok:true,left:false,right:false,down:false,jumpHeld:!!keys.jump,dashHeld:!!keys.dash,dashTap:!!keys.dash,downTap:false,upTap:false,
   attackFrame:(down,ok)=>stepWeaponAttack(f,STEP,{speed:1,down,ok,attackHeld:false,autoFire:()=>false,start:()=>{beginAttack(f,m,{},down,()=>true);ids.push(f.atk.def.id);},fireShot(){},onFinisher(){},getBlades:()=>[]})});
  stepCombatBodyPose(f);
 };
 return {f,step,ids};
}
test('a slide is longer and slower than a dash and is drawn as its own pose',()=>{
 const run=defense=>{const {f,step}=world();const x=f.x;let n=0,top=0,poses=0;step(defense,{dash:true});while(f.dashing){n++;top=Math.max(top,f.vx);poses+=slidingPose(f)?1:0;step(defense);}return {n,top,d:f.x-x,poses};};
 const dash=run('dash'),slide=run('slide');
 assert.equal(dash.poses,0);assert.equal(slide.poses,slide.n);
 assert.ok(slide.n>dash.n*2);assert.ok(slide.top<dash.top*.75);assert.ok(slide.d>dash.d);
});
test('weapons work during a slide, not during a dash, and the slide keeps its speed',()=>{
 for(const ranged of [false,true]){
  const s=world({ranged});s.step('slide',{dash:true});s.step('slide');s.step('slide',{attack:true});
  assert.deepEqual(s.ids,[ranged?'g1':'crouch']);assert.equal(s.f.dashing,true);
  for(let i=0;i<6;i++){s.step('slide');assert.equal(s.f.dashing,true);assert.ok(s.f.vx>4);assert.ok(s.f.atk);}
  const d=world({ranged});d.step('dash',{dash:true});d.step('dash',{attack:true});assert.deepEqual(d.ids,[]);
 }
 const k=world();k.step('slide',{attack:true});const a=k.f.atk;k.step('slide',{dash:true});assert.equal(k.f.atk,a,'a swing carries into the slide');
});
test('nothing hits during a slide, and it cannot be chained without a gap',()=>{
 const {f,step}=world();step('slide',{dash:true,attack:true});let safe=0,open=0;
 for(let i=0;i<60;i++){step('slide',{dash:true});if(f.dashing)assert.ok(f.dodgeT>0||f.dashT<=STEP*2);f.dodgeT>0?safe++:open++;}
 assert.ok(safe>20);assert.ok(open>5);
});
test('a slide falls off a ledge and can be left with a jump',()=>{
 const e=world({floor:140});e.f.x=90;e.step('slide',{dash:true});for(let i=0;i<25;i++)e.step('slide');
 assert.equal(e.f.dashing,false);assert.ok(e.f.y>190);
 const j=world();j.step('slide',{dash:true});for(let i=0;i<5;i++)j.step('slide');j.step('slide',{jump:true});
 assert.equal(j.f.dashing,false);assert.ok(j.f.vy<0);assert.ok(j.f.dodgeT<=60);
});
