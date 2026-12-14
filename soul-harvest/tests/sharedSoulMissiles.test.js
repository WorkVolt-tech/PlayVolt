import test from 'node:test';
import assert from 'node:assert/strict';
import {aimSoulMissile,launchSoulMissile,soulEnemyAt} from '../src/game/combat/soulMissileRules.js';
import {shapeSoulMissiles} from '../src/game/combat/soulMissileFormRules.js';
import {createStorySoulMissiles} from '../src/server/storySoulMissiles.js';
const missile=()=>({wx:10,y:50,vx:10,vy:0,r:4,dmg:100,life:1400});
function fixture(form=null){
 const fighter={x:10,y:60,dir:1,hp:100,connected:true},target={wx:45,y:50,w:10,h:20,hp:1000},forms={cast:{form,missiles:0,n:0}},hits=[],statuses=[],quakes=[],echoes=[];
 const runner=createStorySoulMissiles({fighter,terrain:{width:1000,ground:200},targets:()=>[target],forms,zap:(e,d)=>{hits.push(d);e.hp-=d;},hitEnemy:(e,d)=>{hits.push(d);e.hp-=d;},setStatus:(e,k,s)=>{statuses.push(k);e[k]=s;},quake:(...a)=>quakes.push(a),echoRing:(...a)=>echoes.push(a),critChance:()=>1,critMult:()=>2,random:()=>0});
 return {fighter,target,forms,hits,statuses,quakes,echoes,runner};
}
test('legacy aim, delay and repeated-hit suppression',()=>{
 const a=aimSoulMissile(10,0,true);assert.ok(a.vy<0);assert.ok(Math.abs(Math.hypot(a.vx,a.vy)-10)<1e-8);
 const f=fixture();const m=missile();m.pierce=true;f.runner.launch(m);
 for(let i=0;i<8;i++)f.runner.tick(1000/60);
 assert.deepEqual(f.hits,[100]);assert.equal(m.hit.size,1);
 const delayed=missile();delayed.delay=50;f.runner.launch(delayed);f.fighter.x=100;f.runner.tick(1000/60);assert.equal(delayed.wx,10);
 for(let i=0;i<3;i++)f.runner.tick(1000/60);assert.ok(delayed.wx>100);
});
test('heavy preserves exact mutation and third missile suppression',()=>{
 const f=fixture('heavy'),a=f.runner.launch(missile());f.runner.launch(missile());assert.equal(f.runner.launch(missile()),undefined);assert.equal(f.forms.cast.missiles,3);
 assert.equal(a.dmg,135);assert.equal(a.r,6);assert.equal(a.vx,8);
 for(let i=0;i<8;i++)f.runner.tick(1000/60);assert.ok(f.quakes.length>0);
});
test('swift twins use original critical and poison hooks; spectral echo cancels on disconnect',()=>{
 const f=fixture('swift');f.runner.launch(missile());assert.equal(f.runner.missiles.length,2);assert.equal(f.runner.missiles[0].dmg,45);
 for(let i=0;i<10;i++)f.runner.tick(1000/60);assert.ok(f.statuses.includes('poison'));assert.ok(f.hits.includes(45));
 const a=fixture('spectral');const m=a.runner.launch(missile());assert.equal(m.passes,2);assert.equal(m.dmg,65);
 for(let i=0;i<10;i++)a.runner.tick(1000/60);assert.equal(a.runner.pending().timers,1);a.fighter.connected=false;a.runner.tick(1000/60);assert.equal(a.runner.pending().timers,0);assert.equal(a.echoes.length,0);
});

test('delayed directional missiles keep their original trajectory after the caster turns',()=>{
 for(const dir of [-1,1]){
  const f=fixture();f.fighter.x=500;f.fighter.dir=dir;
  const m={...missile(),wx:500,vx:dir*10,delay:50};
  f.runner.launch(m);f.fighter.dir=-dir;
  for(let i=0;i<4;i++)f.runner.tick(1000/60);
  assert.equal(Math.sign(m.vx),dir);assert.ok((m.wx-500)*dir>14);
 }
});
