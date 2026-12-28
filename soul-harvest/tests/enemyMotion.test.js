import test from 'node:test';
import assert from 'node:assert/strict';
import {beat,carry,charge,kindOf,mix} from '../src/game/entities/enemyMotion.js';
const spell={windup:600,active:60,recover:500,dmg:0},blade={windup:420,active:140,recover:480,dmg:11,swing:true},leap={windup:550,active:2000,recover:800,dmg:26},chop={windup:480,active:180,recover:600,dmg:19};
const foe=(atk,state,prog,more={})=>({atk:state==='chase'?null:atk,state,prog,animT:40,h:40,size:1,vx:0,dir:1,onGround:true,type:{},...more});
const matrix=e=>{let out=[];carry({transform:(...a)=>out.push(...a),translate:(...a)=>out.push(...a),rotate:a=>out.push(a),scale:(...a)=>out.push(...a)},e);return out;};
const near=(a,b,msg)=>{assert.equal(a.length,b.length,msg);a.forEach((v,i)=>assert.ok(Math.abs(v-b[i])<1e-6,msg+' '+a+' / '+b));};
test('every attack flows from wind-up to strike to recovery without a jump',()=>{
  for(const atk of [spell,blade,leap,chop])for(const type of [{},{flying:true}]){
    const at=(s,p)=>foe(atk,s,p,{type});
    near(matrix(at('chase',0)),matrix(at('windup',0)),'start');near(matrix(at('windup',1)),matrix(at('active',0)),'release');
    near(matrix(at('active',1)),matrix(at('recover',0)),'settle');near(matrix(at('recover',1)),matrix(at('chase',0)),'end');
    for(const s of ['windup','active','recover'])for(let p=0;p<=1;p+=.05){const {g,o}=beat(at(s,p));assert.ok(g>=0&&o>=0&&g+o<=1+1e-9);}
  }
});
test('magic attacks move the body: gather, release, then back to rest',()=>{
  assert.equal(mix(foe(spell,'windup',1),1,5,9),5);assert.equal(mix(foe(spell,'recover',.1),1,5,9),9);assert.equal(mix(foe(spell,'recover',1),1,5,9),1);
  const rest=matrix(foe(spell,'chase',0)),lean=e=>matrix(e)[2]-rest[2];
  assert.ok(lean(foe(spell,'windup',1))>.05,'leans back');assert.ok(lean(foe(spell,'recover',.1))<-.05,'thrusts forward');
  assert.ok(charge(foe(spell,'windup',1))>.5);for(const atk of [blade,leap,chop])assert.equal(charge(foe(atk,'windup',1)),0,'only spells gather light');
  assert.deepEqual([spell,blade,leap,chop].map(a=>kindOf(foe(a,'windup',.5))),['cast','swing','rush','strike']);
});
test('feet stay planted, blade swings stay true, and the same state always draws the same pose',()=>{
  for(const s of ['chase','windup','active','recover'])for(const animT of [0,17,63]){
    const e=foe(spell,s,.6,{animT,vx:s==='chase'?1:0}),[a,b,c,d,x,y]=matrix(e),floor=20;
    assert.ok(Math.abs(b)<1e-9&&Math.abs(d*floor+y-floor)<1e-6,'floor height');assert.ok(Math.abs(c*floor+x)<1e-6,'floor position');assert.deepEqual(matrix(e),[a,b,c,d,x,y]);
  }
  const m=matrix(foe(blade,'active',1));assert.ok(Math.abs(m[2]*30)<2.5,'a sword stays within a few pixels of its strike');
  assert.deepEqual(matrix(foe(spell,'chase',0,{dead:true})),[]);assert.deepEqual(matrix(foe(spell,'chase',0,{frozen:200})),[]);
});
