import test from 'node:test';
import assert from 'node:assert/strict';
import {createStorySummons} from '../src/server/storySummons.js';
import {createStoryOffenseArena} from '../src/server/storyOffenseArena.js';
function setup(){
 const terrain={map:'fixture',width:1000,height:390,platforms:[{wx:0,y:100,w:1000,h:30,kind:'solid'}]},hits=[];
 const enemy={key:'e:0',map:'fixture',wx:85,y:84,h:32,w:22,hp:100,dead:false,type:{xp:8}},entities=new Map([[enemy.key,enemy]]);
 const arena=createStoryOffenseArena({terrain,entities,damageEnemy:(key,d,x)=>{const e=entities.get(key);if(!e||e.dead)return false;hits.push([key,d,x]);e.hp=Math.max(0,e.hp-d);e.dead=e.hp===0;return true;}});
 function make(id,cls=null){
  const fighter={id,map:'fixture',x:100,y:82,h:36,dir:1,level:1,mp:100,hp:100,maxHp:100,connected:true};
  const kit={gear:{weapon:{type:'staff'}},stats:{}},progress={cls,soulInv:{bat:1,bone:1},summonXP:{}};
  const route=arena.bind(fighter,()=>{});
  const army=createStorySummons({fighter,kit,progress,terrain,...route,meleeDamage:()=>({dmg:10})});
  return {fighter,progress,army};
 }
 return {enemy,entities,hits,make};
}
test('trusted armies isolate commands, mana and training, cancel on disconnect',()=>{
 const {make,enemy,hits}=setup(),a=make('a'),b=make('b');
 assert.equal(a.army.select('unknown'),false);assert.equal(a.army.select('bat'),true);assert.equal(a.army.cast({id:'up'}),true);
 assert.equal(a.fighter.mp,89);assert.equal(b.fighter.mp,100);assert.equal(b.army.army.soldiers.length,0);
 assert.equal(a.army.command('Attack'),true);assert.equal(a.army.command('bogus'),false);assert.equal(b.army.army.mode,'Follow');
 for(let i=0;i<40;i++)a.army.tick(50);
 assert.ok(hits.length>0);assert.ok(enemy.hp<100);assert.ok(a.progress.summonXP.bat>0);assert.equal(b.progress.summonXP.bat,undefined);
 a.fighter.connected=false;a.army.tick(50);assert.equal(a.army.army.soldiers.length,0);assert.equal(a.army.cast({id:'up'}),false);
});
test('blood soldier bleed is attributed to the correct owner and target generation',()=>{
 const {make,enemy,entities}=setup(),a=make('a','bloodsovereign');
 a.army.select('bat');a.army.cast({id:'up'});for(let i=0;i<30;i++)a.army.tick(50);
 assert.equal(enemy.bleed.ownerSeat,'a');assert.equal(enemy.bleed.sourceX,100);
 const next={...enemy,hp:100,dead:false,bleed:undefined};entities.set(next.key,next);const before=enemy.hp;
 for(let i=0;i<40;i++)a.army.tick(50);
 assert.equal(enemy.hp,before);assert.ok(next.hp<100);
 a.army.rally(true);assert.equal(a.army.army.mode,'Follow');assert.equal(a.army.command('Dismiss'),true);assert.equal(a.army.army.soldiers.length,0);
});

test('authoritative melee soldier jumps toward an elevated flying enemy and emits strike animation',()=>{const {make,enemy,hits}=setup(),a=make('a');enemy.wx=125;enemy.y=22;enemy.type={xp:8,flying:true};a.army.select('bat');assert.equal(a.army.cast({id:'up'}),true);a.army.command('Attack');let airborne=false,animated=false;for(let i=0;i<360;i++){a.army.tick(1000/60);const s=a.army.army.soldiers[0];if(s?.phase==='body'&&!s.ground)airborne=true;if(a.army.visuals().some(v=>v.strike?.life>0))animated=true;}assert.ok(airborne);assert.ok(hits.length>0);assert.ok(animated);});

test('seven active soldiers sustain mixed combat and malformed targets without losing army capacity', {timeout:15000},()=>{
 const {make,enemy,entities,hits}=setup(),a=make('a');a.fighter.level=60;a.fighter.mp=10000;
 enemy.hp=10000000;enemy.wx=130;enemy.y=22;enemy.type={xp:8,flying:true};
 for(let i=0;i<48;i++){const e={...enemy,key:'crowd:'+i,wx:120+(i%12)*18,y:35+(i%3)*20};entities.set(e.key,e);}
 entities.set('invalid:0',{...enemy,key:'invalid:0',wx:Infinity});
 a.army.select('bat');for(let i=0;i<7;i++)assert.equal(a.army.cast({id:'up'}),true);a.army.command('Attack');
 let animated=false;for(let i=0;i<3600;i++){a.army.tick(1000/60);if(i%30===0){const rows=a.army.visuals();assert.equal(rows.length,7);assert.ok(rows.every(s=>Number.isFinite(s.x)&&Number.isFinite(s.y)));if(rows.some(s=>s.strike))animated=true;}}
 assert.ok(hits.length>20);assert.ok(animated);assert.equal(a.army.army.soldiers.length,7);
});
