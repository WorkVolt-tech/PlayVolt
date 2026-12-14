import test from 'node:test';
import assert from 'node:assert/strict';
import {createStoryInput,createStoryPlayback,createStoryDiagnostics,mixAbilityVisuals} from '../src/game/combat/storyPreviewPlayback.js';
const frame=(tick,x,map='road1')=>({tick,map,width:2200,height:390,fighters:[{id:0,x,y:330,vx:0,vy:0,hp:100},{id:1,x:x+100,y:330,hp:80}],enemies:[{key:'s0',generation:0,x:500+x,y:320,hp:50}]});
test('input sequence resumes after server ack and multiple input sources release independently',()=>{
 const sent=[],input=createStoryInput(m=>{sent.push(m);return true;});
 input.enable(5);input.press('keyboard','right');input.press('touch','right');input.release('keyboard');
 assert.equal(input.held().right,true);input.release('touch');assert.equal(input.held().right,false);assert.equal(sent.at(-1).seq,10);
 input.disable();assert.equal(Object.values(sent.at(-1).held).some(Boolean),false);
 assert.equal(input.press('key','attack'),false);
 assert.ok(sent.every(m=>Object.keys(m).sort().join(',')==='held,seq,type'));
});
test('buffered playback rejects stale frames, bounds prediction and never invents health',()=>{
 const p=createStoryPlayback();p.push(frame(1,100),0);p.push(frame(4,120),50);p.push(frame(7,140),100);
 assert.equal(p.push(frame(6,0),110),false);
 const s=p.sample(125,0,{right:true});
 assert.equal(s.fighters[1].x,210);assert.equal(s.enemies[0].x,610);assert.equal(s.fighters[0].hp,100);
 assert.ok(p.sample(1000,0,{right:true}).fighters[0].x<=163);
 p.push(frame(0,20,'road2'),1100);assert.equal(p.sample(1100,0,{},false).fighters[0].x,20);
});

test('diagnostics measure bounded input confirmation, cadence and FPS',()=>{
 const d=createStoryDiagnostics();d.sent(1,0);d.snapshot(3,1,50);d.snapshot(6,1,100);d.frame(0);d.frame(1000/60);
 assert.deepEqual(d.stats(120),{fps:60,confirmationMs:50,snapshotHz:20,maxGapMs:50,snapshotAgeMs:20,samples:1});d.reset();assert.equal(d.stats(0).confirmationMs,null);
});

test('attack time, body pose and shot position interpolate on the same render timeline',()=>{
 const p=createStoryPlayback(),a=frame(1,100),b=frame(4,120);
 for(const [m,t] of [[a,20],[b,70]])Object.assign(m.fighters[1],{atk:{id:7,t,def:{dur:200}},runPhase:t/10,shots:[{id:'shot1',x:t,y:50}],visualEvents:[{id:'ghost1',frame:1,kind:'ghost'}]});
 p.push(a,0);p.push(b,50);const s=p.sample(125,0,{});
 assert.equal(s.fighters[1].atk.t,45);assert.equal(s.fighters[1].runPhase,4.5);assert.equal(s.fighters[1].shots[0].x,45);assert.equal(s.visualTick,2.5);assert.equal(s.visualEvents.length,1);
});

test('persistent ability interpolation matches identities, not repeated soul or array order',()=>{
 const a={weaponEffects:[{visualId:1,t:20,x:100,y:300,data:{id:'fire',x1:120}},{visualId:2,t:60,x:400,y:300,data:{id:'fire'}}],summons:[{visualId:4,x:100,y:200,anim:10}],legendary:[{visualId:9,id:'sun',state:{elapsed:50,x:150}}]};
 const b={weaponEffects:[{visualId:2,t:100,x:440,y:300,data:{id:'fire'}},{visualId:1,t:60,x:140,y:300,data:{id:'fire',x1:160}},{visualId:3,t:0,x:900,y:300}],summons:[{visualId:4,x:120,y:220,anim:30}],legendary:[{visualId:9,id:'sun',state:{elapsed:100,x:150}}]};
 const s=mixAbilityVisuals(a,b,.5);
 assert.equal(s.weaponEffects[0].x,420);assert.equal(s.weaponEffects[1].x,120);assert.equal(s.weaponEffects[1].data.x1,140);assert.equal(s.weaponEffects[2].t,0);
 assert.equal(s.summons[0].anim,20);assert.equal(s.legendary[0].state.elapsed,75);
 assert.equal(mixAbilityVisuals(a,b,.25).weaponEffects.length,2);
 assert.equal(mixAbilityVisuals(a,{weaponEffects:[]},.75).weaponEffects.length,0);
 assert.equal(a.weaponEffects[0].x,100);assert.equal(b.weaponEffects[0].x,440);
});
