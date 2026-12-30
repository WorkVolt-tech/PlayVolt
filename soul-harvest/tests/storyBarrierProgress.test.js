import test from 'node:test';
import assert from 'node:assert/strict';
import {MAPS} from '../src/game/world/maps.js';
import {createStoryTerrain} from '../src/server/storyTerrain.js';
import {createStoryBarrierProgress} from '../src/server/storyBarrierProgress.js';
test('trusted map terrain includes unopened walls and removes them only after enough contacts',()=>{
 const [map,m]=Object.entries(MAPS).find(([id,m])=>m.breakables?.some(b=>!b.dash));
 const b=m.breakables.find(b=>!b.dash),t=createStoryTerrain(map,0,null,{broken:new Set(),flags:{}});
 assert.ok(t.platforms.some(p=>p.cracked&&p.wx===b.x));
 for(let i=0;i<b.hp;i++)t.barriers.strike({wx:b.x+b.w/2,y:b.y+b.h/2,w:8,h:8,hit:new Set()});
 assert.ok(t.barriers.snapshot().broken.includes(b.id));assert.ok(!t.platforms.some(p=>p.cracked&&p.wx===b.x));
});
test('barrier persistence is idempotent and rejects unknown walls',async()=>{
 const [map,m]=Object.entries(MAPS).find(([id,m])=>m.breakables?.length),id=m.breakables[0].id;
 let r={approved:true,userId:'u',revision:1,progress:{journey:0,broken:[]}};
 const svc=createStoryBarrierProgress({store:{async transact(u,fn){r=fn(r);return r;}}});
 const args={userId:'u',map,journey:0,broken:[id]};await svc.settle(args);await svc.settle(args);assert.deepEqual(r.progress.broken,[id]);assert.equal(r.revision,2);
 await assert.rejects(svc.settle({...args,broken:['fake']}));
});
