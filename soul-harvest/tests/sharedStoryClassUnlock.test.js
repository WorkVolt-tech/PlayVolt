import test from 'node:test';
import assert from 'node:assert/strict';
import {CLASS_UNLOCK_LEVEL,ASCENDED_CLASS_UNLOCK_LEVEL,classLevelAllowed,normalizeClassProgress,visibleClassIds,createClassCatalogue} from '../src/game/combat/classCatalogue.js';
import {createStoryCharacterLoader,createStoryPreviewCharacter} from '../src/server/storyCharacter.js';
const {CLASSES}=createClassCatalogue();
const regular=Object.keys(CLASSES).filter(k=>!CLASSES[k].ascended);
const ascended=Object.keys(CLASSES).filter(k=>CLASSES[k].ascended);
test('normal classes hidden until 25; ascended hidden until classless level 50',()=>{
 assert.equal(CLASS_UNLOCK_LEVEL,25);assert.equal(ASCENDED_CLASS_UNLOCK_LEVEL,50);
 const p={cls:null,flags:{}};
 for(const lv of [1,15,24]){assert.equal(classLevelAllowed(lv),false);assert.deepEqual(visibleClassIds(lv,p,CLASSES),[]);}
 for(const lv of [25,26,49])assert.deepEqual(visibleClassIds(lv,p,CLASSES),regular);
 assert.equal(regular.length,3);assert.equal(ascended.length,3);
 assert.deepEqual(visibleClassIds(50,p,CLASSES),Object.keys(CLASSES));
 assert.deepEqual(visibleClassIds(50,{cls:null,flags:{hadClass:true}},CLASSES),regular);
 assert.deepEqual(visibleClassIds(50,{cls:regular[0],flags:{}},CLASSES),regular);
 assert.equal(classLevelAllowed(49,true),false);assert.equal(classLevelAllowed(50,true),true);
 assert.equal(classLevelAllowed(NaN),false);
});
test('premature class is removed while preserving unrelated progression',()=>{
 const p={cls:'gravewarden',tree:{slam:2},sp:7,flags:{hadClass:true,boss:true},gold:200};
 assert.equal(normalizeClassProgress(p,24,CLASSES),true);
 assert.deepEqual(p,{cls:null,tree:{},sp:0,flags:{boss:true},gold:200});
 const legal={cls:'gravewarden',tree:{slam:2},sp:23,flags:{}};
 assert.equal(normalizeClassProgress(legal,25,CLASSES),false);assert.equal(legal.tree.slam,2);assert.equal(legal.flags.hadClass,true);
});
test('trusted account refuses early class; private guest combat fixture still works',async()=>{
 const starter=(await createStoryCharacterLoader({readApprovedCharacter:()=>null})({id:'guest',guest:true})).progress;
 let p={...starter,cls:regular[0],level:24};
 const seat={id:'account',guest:false,userId:'u'};
 const load=createStoryCharacterLoader({readApprovedCharacter:()=>({userId:'u',approved:true,progress:p})});
 await assert.rejects(()=>load(seat),/class level requirement/);
 p={...p,level:25};assert.equal((await load(seat)).progress.cls,regular[0]);
 p={...p,cls:ascended[0],level:49};await assert.rejects(()=>load(seat),/class level requirement/);
 const fixture=createStoryPreviewCharacter('seat-0',{testClassSkill:'bastion'});
 assert.equal(fixture.fighter.rewardEligible,false);
 assert.equal(fixture.progress.cls,'gravewarden');
});
