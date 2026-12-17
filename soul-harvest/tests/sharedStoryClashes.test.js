import {drawClashVisual} from '../src/game/combat/clashVisuals.js';
import {drawStoryStatus,drawEnemyStatus} from '../src/game/combat/storyVisualRender.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {createStoryClashes} from '../src/server/storyClashes.js';
const STEP=1000/60;
function fixture(){
 const e={key:'e:0',wx:150,y:80,w:20,h:40,hp:100,dir:-1,animT:0,clashCD:0,state:'active',stateT:20,type:{armor:false},atk:{swing:true,box:()=>{},windup:400},blade:[125,80],cool:0};
 const entities=new Map([[e.key,e]]),terrain={width:1000,platforms:[]};
 const c=createStoryClashes({entities,terrain});
 const make=id=>{const f={id,x:100,y:80,w:22,h:36,hp:100,dir:1,animT:0,connected:true,atk:{def:{id:'slash',a0:100,a1:300},t:100},atkBox:{pts:[125,80]}};let input={};return {fighter:f,moves:{type:'sword',trait:{}},press:v=>input=v,consumeClashInput:()=>{const v=input;input={};return v;},resolveDamage:({damage})=>{f.hp-=damage;}};};
 return {c,e,a:make('a'),b:make('b'),entities};
}
test('one enemy generation locks one seat, other seat continues, attack edges win',()=>{
 const {c,e,a,b}=fixture();assert.equal(c.scan(a),true);assert.equal(c.scan(b),false);assert.equal(c.locked(b),false);assert.equal(c.enemyLocked(e),true);
 for(let i=0;i<10;i++){a.press({attack:true});c.step(a,STEP);}
 assert.equal(c.snapshot()[0].result,'win');assert.equal(e.broken,1800);assert.equal(e.clashCD,2500);
 for(let i=0;i<30;i++)c.step(a,STEP);assert.equal(c.locked(a),false);assert.equal(c.enemyLocked(e),false);
});
test('enemy strike fallback, dash disengage and generation removal',()=>{
 const {c,e,a,b,entities}=fixture();assert.equal(c.contact(a,{kind:'melee',attack:{swing:true},enemy:e}),true);a.press({dash:true});c.step(a,STEP);assert.equal(c.snapshot()[0].result,'escape');assert.equal(a.fighter.dashDir,-1);entities.delete(e.key);c.prune();assert.equal(c.locked(a),false);assert.equal(c.locked(b),false);
});
test('loss and disconnect clear lock without granting rewards',()=>{
 const {c,e,a}=fixture();c.scan(a);for(let i=0;i<192&&!c.snapshot()[0]?.result;i++)c.step(a,STEP);
 assert.equal(c.snapshot()[0].result,'lose');assert.equal(a.fighter.hp,87);assert.equal(a.fighter.stunT,650);
 const q=fixture();q.c.scan(q.a);q.a.fighter.connected=false;q.c.prune();assert.equal(q.c.locked(q.a),false);assert.equal(q.e.state,'chase');
});

test('confirmed clash visuals only show local HUD for the involved player',()=>{
 const {c,a}=fixture();let events=[];a.visual={particle:(...args)=>events.push(['particle',...args]),text:(...args)=>events.push(['text',...args])};
 assert.equal(c.scan(a),true);const row=c.snapshot()[0];
 assert.ok(Number.isFinite(row.cx)&&Number.isFinite(row.y)&&Number.isFinite(row.pop));assert.equal(row.name,'SKELETON');
 const calls=[];const draw=k=>(...args)=>{assert.ok(args.filter(x=>typeof x==='number').every(Number.isFinite),k+' nonfinite');calls.push([k,...args]);};
 const ctx=new Proxy({createRadialGradient:()=>({addColorStop:draw('colorStop')})},{get:(o,k)=>o[k]??draw(k),set:(o,k,v)=>(o[k]=v,true)});
 const opts={ctx,worldToScreen:x=>x,cam:{y:0},VW:720,VH:390};
 drawClashVisual(row,{...opts,local:false});assert.ok(calls.some(x=>x[0]==='arc'));assert.ok(!calls.some(x=>x[0]==='fillText'||x[0]==='fillRect'));
 calls.length=0;drawClashVisual(row,{...opts,local:true});assert.ok(calls.some(x=>x[0]==='fillText'&&String(x[1]).includes('CLASH!')));
 a.press({dash:true});c.step(a,STEP);assert.equal(c.snapshot()[0].result,'escape');assert.ok(events.some(x=>x[0]==='text'&&x.includes('DISENGAGE')));
});
test('status overlays draw finite geometry only for living visible entities',()=>{
 let draws=0;const ctx=new Proxy({},{get:(o,k)=>o[k]??((...args)=>{assert.ok(args.filter(x=>typeof x==='number').every(Number.isFinite));if(['arc','ellipse','fillText'].includes(k))draws++;}),set:(o,k,v)=>(o[k]=v,true)});
 const f={x:100,y:120,h:36,animT:30,stunT:650,chillT:900,dotActive:true,shock:{x:100,y:138,life:160}};
 drawStoryStatus(ctx,f);assert.equal(draws,8);const before=draws;drawStoryStatus(ctx,{...f,dead:true});assert.equal(draws,before);
 const e={y:120,h:40,statusVisuals:['poison','bleed','burn','hex']};drawEnemyStatus(ctx,e,100);assert.equal(draws,before+4);
 drawEnemyStatus(ctx,{...e,hidden:true},100);assert.equal(draws,before+4);
});

test('only five blade families clash via either contact path',()=>{
 for(const type of ['sword','greatsword','daggers','axe','scythe','spear','gauntlets','whip','staff','bow','crossbow','wand','rifle','pistol','machinegun','bazooka','rapier']){
  const allowed=['sword','greatsword','daggers','axe','scythe'].includes(type);
  const q=fixture();q.a.moves.type=type;assert.equal(q.c.scan(q.a),allowed,type);
  const z=fixture();z.a.moves.type=type;assert.equal(z.c.contact(z.a,{kind:'melee',attack:{swing:true},enemy:z.e}),allowed,type);
 }
});
test('outside damage interrupts only affected lock; other actors stay active',()=>{
 const {c,e,a,b}=fixture();assert.equal(c.scan(a),true);assert.equal(c.locked(b),false);
 e.hp-=12;c.prune();assert.equal(c.locked(a),true); // teammate can damage the locked enemy
 a.fighter.hp-=10;c.prune();assert.equal(c.locked(a),false);assert.equal(c.enemyLocked(e),false);
 const q=fixture();q.c.scan(q.a);q.e.hp=0;q.e.dead=true;q.c.prune();assert.equal(q.c.locked(q.a),false);
});
