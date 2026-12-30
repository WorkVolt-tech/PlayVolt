import test from 'node:test';
import assert from 'node:assert/strict';
import {createStoryCharacterLoader} from '../src/server/storyCharacter.js';
const guest={id:'guest-1',guest:true};
test('guest starts with original starter gear and cannot claim account rewards',async()=>{
 let calls=0;const load=createStoryCharacterLoader({readApprovedCharacter:()=>{calls++;throw Error('unexpected');}});
 const c=await load({...guest,hp:99999,level:99,abilities:['breaker']});
 assert.equal(calls,0);assert.equal(c.fighter.level,1);assert.equal(c.kit.ids.weapon,'rusty_sword');assert.equal(c.fighter.maxHp,143);assert.equal(c.fighter.maxMp,63);assert.equal(c.fighter.rewardEligible,false);assert.equal(c.abilities.has('breaker'),false);
 const other=await load(guest);c.progress.inv[0].lv=99;assert.equal(other.progress.inv[0].lv,1);
});
test('approved account uses real progression, class, mastery, passive and evolution stats',async()=>{
 const guestLoad=createStoryCharacterLoader({readApprovedCharacter:()=>null}),starter=(await guestLoad(guest)).progress;
 const p={...starter,level:20,xp:15,attrs:{str:25,dex:10,int:15,luk:5,vit:25},soulInv:{bat:40},psouls:['bat',null,null],equip:['bat',null],mastery:{sword:500},evolution:'light',abilities:['breaker'],defenses:['dash','guard'],defense:'guard',bonusHp:10,broken:['ravine_wall'],flags:{trial_road:true}};
 const load=createStoryCharacterLoader({readApprovedCharacter:id=>({userId:id,approved:true,progress:p})}),c=await load({id:'a',guest:false,userId:'u'});
 assert.equal(c.fighter.level,20);assert.equal(c.rank('bat'),7);assert.equal(c.defense,'guard');assert.equal(c.abilities.has('breaker'),true);assert.equal(c.fighter.rewardEligible,true);
 assert.equal(c.barrierProgress.broken.has('ravine_wall'),true);assert.equal(c.barrierProgress.flags.trial_road,true);assert.equal(c.kit.evolution.id,'light');assert.ok(c.kit.stats.mastery.L>1);
 assert.equal(c.fighter.maxHp,120+c.kit.stats.hp+19*15+10+c.attributes.hpBonus());assert.equal(c.fighter.maxMp,60+19*6+c.attributes.mpBonus()+(c.kit.stats.mp||0));
 c.fighter.x=40;assert.equal(c.fighter.wx,40);assert.equal(p.inv[0].lv,1);
});
test('missing, mismatched and local lab records fail closed',async()=>{
 const seat={id:'a',guest:false,userId:'u'};
 for(const rec of [null,{approved:false,userId:'u'},{approved:true,userId:'other'},{approved:true,userId:'u',progress:{lab:true,level:50}}]){
  const load=createStoryCharacterLoader({readApprovedCharacter:()=>rec});await assert.rejects(()=>load(seat));
 }
 const load=createStoryCharacterLoader({readApprovedCharacter:()=>null});await assert.rejects(()=>load({...guest,userId:'u'}));await assert.rejects(()=>load({id:'a',guest:false}));
});
test('invalid equipment and unowned skills cannot initialize approved fighter',async()=>{
 const p=(await createStoryCharacterLoader({readApprovedCharacter:()=>null})(guest)).progress,seat={id:'a',guest:false,userId:'u'};
 const load=createStoryCharacterLoader({readApprovedCharacter:()=>({userId:'u',approved:true,progress:p})});
 p.eq.weapon='missing';await assert.rejects(()=>load(seat),/equipment/);p.eq.weapon='starter:weapon';p.equip=['bat',null];await assert.rejects(()=>load(seat),/active skills/);
});
