import test from 'node:test';
import assert from 'node:assert/strict';
import {MAPS} from '../src/game/world/maps.js';
import {createStoryBarrierProgress} from '../src/server/storyBarrierProgress.js';
test('rescue cage persists and original quest rewards are paid once',async()=>{
 const map=Object.keys(MAPS).find(id=>MAPS[id].npcs?.some(n=>n.quest==='mortimer'));
 let r={approved:true,userId:'u',revision:1,progress:{journey:0,level:1,xp:0,broken:[],gold:0}};
 const svc=createStoryBarrierProgress({store:{async transact(id,fn){r=fn(r);return r;}}});
 const args={userId:'u',map,journey:0,qid:'mortimer'};
 await assert.rejects(svc.turnIn(args));
 await svc.settle({...args,broken:['cage_mortimer']});
 assert.equal(r.progress.quests.mortimer,'active');
 await svc.turnIn(args);await svc.turnIn(args);
 assert.equal(r.progress.quests.mortimer,'done');assert.equal(r.progress.gold,100);assert.equal(r.revision,3);
});
