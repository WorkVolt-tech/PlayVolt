import test from 'node:test';
import assert from 'node:assert/strict';
import {createBreakables,questCageDefinitions,strikeBreakables,dashBreakables,removeBreakablePiece,advanceBarrierShake,barrierOverlap} from '../src/game/world/barrierRules.js';
import {createStoryTerrain} from '../src/server/storyTerrain.js';
import {MAPS,QUESTS} from '../src/game/world/maps.js';
const progress=()=>({broken:new Set(),flags:{}});
const box=b=>({wx:b.x+b.w/2,y:b.y+b.h/2,w:20,h:40,hit:new Set()});
test('ordinary wall takes one hit per attack and removes collision only on final hit',()=>{
 const t=createStoryTerrain('road2',0,null,progress()),b=t.barriers.walls[0],a=box(b),events=[];
 assert.equal(b.left,5);t.barriers.strike(a);t.barriers.strike(a);assert.equal(b.left,4);assert.equal(t.platforms.includes(b.piece),true);
 for(let i=0;i<4;i++)t.barriers.strike(box(b),id=>events.push(id));
 assert.equal(b.left,0);assert.deepEqual(events,[b.id]);assert.equal(t.platforms.includes(b.piece),false);
 t.barriers.strike(box(b),id=>events.push(id));assert.equal(events.length,1);
});
test('rune cracked walls resist weapon hits and require actual breaker dash or bonk',()=>{
 const t=createStoryTerrain('wood1',0,null,progress()),b=t.barriers.walls[0],p={x:b.x-16,y:b.y+b.h/2,w:20,h:40,dashDir:1,dashing:false,dashT:0,bonk:0};
 t.barriers.strike(box(b));assert.equal(b.left,1);
 t.barriers.dash(p,true);assert.equal(b.left,1);p.bonk=3;t.barriers.dash(p,false);assert.equal(b.left,1);
 t.barriers.dash(p,true);assert.equal(b.left,0);assert.equal(p.dashing,true);assert.equal(p.dashT,60);assert.equal(p.bonk,0);
});
test('seals require trusted flags; Wraith passes only spirit barriers',()=>{
 assert.throws(()=>createStoryTerrain('road3'),/unsupported/);
 const r=createStoryTerrain('road3',0,null,progress());assert.equal(r.platforms.some(p=>p.seal==='trial_road'),true);
 r.barriers.unlock({unrelated:true});assert.equal(r.platforms.some(p=>p.seal==='trial_road'),true);
 r.barriers.unlock({trial_road:true});assert.equal(r.platforms.some(p=>p.seal==='trial_road'),false);
 const t=createStoryTerrain('keep2',0,null,progress()),s=t.platforms.find(p=>p.spirit),p={x:s.wx-4,y:s.y+s.h/2,w:20,h:40,vx:3,vy:0},q={...p};
 assert.equal(t.pushOutSolids(p,'x').wall,1);t.pushOutSolids(q,'x',true);assert.equal(q.x,s.wx-4);
});
test('quest cages, persisted progress and partial wall state survive checkpoint',()=>{
 const q=questCageDefinitions(MAPS.frost1.npcs,QUESTS);assert.equal(q[0].hp,5);assert.equal(q[0].id,'cage_yorren');
 const t=createStoryTerrain('frost1',0,null,progress()),b=t.barriers.walls.find(w=>w.id===q[0].id);t.barriers.strike(box(b));t.barriers.advance(16);
 const cp=JSON.parse(JSON.stringify(t.snapshot())),r=createStoryTerrain('frost1',16,cp,progress());assert.deepEqual(r.snapshot(),cp);
 const rb=r.barriers.walls.find(w=>w.id===b.id);assert.equal(rb.left,4);assert.equal(rb.shakeT,124);
 const gone=createStoryTerrain('frost1',0,null,{broken:new Set([b.id]),flags:{}});assert.equal(gone.barriers.walls.length,0);
 const invalid=JSON.parse(JSON.stringify(cp));invalid.barriers.walls[0].left=99;assert.throws(()=>createStoryTerrain('frost1',16,invalid,progress()),/invalid wall/);
});
