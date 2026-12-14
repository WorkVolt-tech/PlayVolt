import {validTestClassSkill} from '../game/combat/storyTestClasses.js';
import {weaponSoulReady} from '../game/loot/weaponSoulEngine.js';
import {baseItem} from '../game/loot/items.js';
import {STORY_TEST_SOULS} from '../game/combat/storyTestSouls.js';
// Bridge the real headless campaign engine into a private, reward-free room.
// Map, starting positions, stats and equipment are resolved on the server.
import {MAPS} from '../game/world/maps.js';
import {createStoryPreviewCharacter,STORY_PREVIEW_WEAPONS} from './storyCharacter.js';
import {createRecoverableStoryMap,restoreRecoverableStoryMap} from './storyRecovery.js';
export const STORY_PREVIEW_VERSION='story-coop-v1';
export const STORY_PREVIEW_MAPS=Object.freeze(['road1','road2','road3']);
const defenses=['dash','guard','slide','sidestep','blink'];
export function createStoryPreviewRules({map='road1',seed=()=>crypto.getRandomValues(new Uint32Array(1))[0],character=createStoryPreviewCharacter,create=createRecoverableStoryMap,restore=restoreRecoverableStoryMap}={}){
 if(!STORY_PREVIEW_MAPS.includes(map))throw Error('unsupported preview map');
 const validate=b=>{
  if(!b||typeof b!=='object'||Array.isArray(b)||Object.keys(b).some(k=>!['weapon','defense','testSoul','testWeaponSoul','testMastery','testClassSkill'].includes(k))||!STORY_PREVIEW_WEAPONS.includes(b.weapon)||!defenses.includes(b.defense)||(b.testSoul!==undefined&&!STORY_TEST_SOULS.includes(b.testSoul)))throw Error('invalid story preview build');
  if(b.testWeaponSoul!==undefined&&(!STORY_TEST_SOULS.includes(b.testWeaponSoul)||!weaponSoulReady(baseItem('weapon',b.weapon).type,b.testWeaponSoul))||b.testMastery!==undefined&&typeof b.testMastery!=='boolean')throw Error('invalid story preview build');
  if(b.testClassSkill!==undefined&&!validTestClassSkill(b.testClassSkill))throw Error('invalid story preview build');
  return {weapon:b.weapon,defense:b.defense,...(b.testSoul?{testSoul:b.testSoul}:{}),...(b.testWeaponSoul?{testWeaponSoul:b.testWeaponSoul}:{}),...(b.testMastery?{testMastery:true}:{}),...(b.testClassSkill?{testClassSkill:b.testClassSkill}:{})};
 };
 const seats=builds=>builds.map((b,i)=>({character:character('seat-'+i,validate(b)),spawn:{x:(map==='road1'?240:100)+i*35,y:(map==='road2'?300:MAPS[map].floor)-18}}));
 const wrap=(builds,runtime)=>({builds,runtime,tick:runtime.snapshot().frame,fighters:builds.map((_,id)=>({id})),events:[],result:null});
 const checkpoint=m=>({builds:m.builds,record:m.runtime.recoveryCheckpoint(),result:m.result});
 return {
  version:STORY_PREVIEW_VERSION,catalogue:STORY_PREVIEW_WEAPONS,
  validate,create(builds){const list=builds.map(validate);return wrap(list,create(map,{seats:seats(list),seed:seed()}));},
  restore(saved){if(saved?.record?.map!==map||!Array.isArray(saved.builds)||saved.builds.length<2||saved.builds.length>4)throw Error('invalid story preview checkpoint');const list=saved.builds.map(validate),m=wrap(list,restore(saved.record,{seats:seats(list)}));m.result=saved.result??null;return m;},
  checkpoint,input(m,id,intent){return !m.result&&m.runtime.submit('seat-'+id,intent);},
  clear(m,id){m.runtime.setConnected('seat-'+id,false);m.runtime.setConnected('seat-'+id,true);},
  tick(m){const step=m.runtime.tick();m.tick=step.frame;m.events=step.defeats.map(e=>({kind:'defeat',key:e.key,frame:e.frame}));const s=m.runtime.snapshot();if(s.players.every(p=>p.dead))m.result={reason:'defeat',tick:m.tick};else if(m.tick>=14400||m.runtime.commandCount()>=8000)m.result={reason:'timeout',tick:m.tick};},
  snapshot(m){const s=m.runtime.renderSnapshot();return {version:STORY_PREVIEW_VERSION,map:s.map,width:MAPS[map].w,height:MAPS[map].h,terrain:s.terrain,tick:s.frame,fighters:s.players.map((p,id)=>({...p,...s.poses.find(v=>v.id===p.id),id,weapon:m.builds[id].weapon,defense:m.builds[id].defense,seq:p.ack})),enemies:s.enemies.map(e=>({...e,...s.enemyPoses.find(p=>p.key===e.key)})),clashes:(s.clashes||[]).map(c=>({...c,seat: s.players.findIndex(p=>p.id===c.seat)})).filter(c=>c.seat>=0),enemyShots:s.enemyShots,hazards:s.hazards,result:m.result};}
 };
}
