import test from 'node:test';
import assert from 'node:assert/strict';
import {createMeleeMasteryActions,MELEE_MASTERY_TYPES} from '../src/game/combat/meleeMasteryActions.js';
import {createStoryMeleeMastery} from '../src/server/storyMeleeMastery.js';
import {createMasteryRules} from '../src/game/combat/masteryRules.js';
const foe=(key,x)=>({key,wx:x,y:200,hp:1000,maxHp:1000,dead:false,vx:0,vy:0,type:{armor:false},stun:0});
function setup(type){
 const fighter={x:200,y:200,dir:1,vx:0,vy:0,iframes:0,connected:true,dead:false},moves={type,combo:[{dmg:40,blade:30},{dmg:100,blade:40}]},enemies=[foe('a:0',240),foe('b:0',280)],hits=[],waves=[],bolts=[];
 const r=createStoryMeleeMastery({fighter,moves,targets:()=>enemies,terrain:{platforms:[]},hitEnemy:(e,d)=>{e.hp-=d;hits.push([e.key,d]);},wave:(...args)=>waves.push(args),bolt:(...args)=>bolts.push(args)});
 return {r,fighter,moves,enemies,hits,waves,bolts};
}
test('all eight original techniques and ultimates preserve action shapes',()=>{
 for(const type of MELEE_MASTERY_TYPES){
  const t=setup(type);t.r.technique(type);assert.equal(t.fighter.atk.def.masteryAction,'technique:'+type);assert.ok(t.fighter.atk.def.heavy);assert.ok(t.fighter.iframes>=250);
  const u=setup(type);u.r.ultimate(type);
  if(['daggers','spear','whip'].includes(type)){assert.ok(u.r.snapshot().queue.length||u.hits.length);}else assert.equal(u.fighter.atk.def.masteryAction,'ultimate:'+type);
 }
});
test('cut waves, execute, rising slash and original hold thresholds',()=>{
 const s=setup('greatsword'),m=createMasteryRules({type:()=> 'greatsword',lvl:()=>30,fighter:()=>s.fighter,technique:s.r.technique,ultimate:s.r.ultimate});
 m.chargeUpdate(450,true);m.chargeUpdate(1,false);assert.equal(m.fx.techCD,2500);assert.equal(s.fighter.atk.def.dmg,150);s.fighter.atk.def.onCut();assert.deepEqual(s.waves.map(w=>w.slice(0,3)),[[1,220,90],[-1,220,90]]);
 m.chargeUpdate(1250,true);m.chargeUpdate(1,false);assert.equal(m.fx.ultCD,20000);assert.equal(s.fighter.atk.def.dmg,300);
 const a=setup('axe');a.r.ultimate('axe');assert.equal(a.fighter.atk.def.exec,true);assert.equal(a.fighter.atk.def.dmg,400);
 const r=setup('sword');r.r.technique('sword');assert.equal(r.fighter.vy,-6);assert.equal(r.fighter.atk.def.launch,true);
});
test('dagger strikes use generation identity and cancel on disconnect',()=>{
 const s=setup('daggers');s.r.ultimate('daggers');assert.equal(s.r.snapshot().queue.length,2);s.r.advance(16);assert.deepEqual(s.hits,[['a:0',250]]);
 s.enemies[1]=foe('b:1',280);for(let i=0;i<8;i++)s.r.advance(16);assert.equal(s.hits.length,1);assert.equal(s.enemies[1].hp,1000);
 const q=setup('daggers');q.r.ultimate('daggers');q.fighter.connected=false;q.r.advance(16);assert.equal(q.hits.length,0);assert.equal(q.r.snapshot().queue.length,0);
});
test('spear rain preserves eight original bolt launches and fallback positions',()=>{
 const s=setup('spear');s.r.ultimate('spear');assert.equal(s.r.snapshot().queue.length,8);
 for(let i=0;i<40;i++)s.r.advance(16);
 assert.equal(s.bolts.length,8);assert.deepEqual(s.bolts[0],[240,-100,0,16,200]);assert.deepEqual(s.bolts[1],[280,-100,0,16,200]);
 const q=setup('spear');q.enemies.length=0;q.r.ultimate('spear');q.r.advance(16);assert.deepEqual(q.bolts[0],[260,-100,0,16,200]);
});
