import {applyTestClassSkill} from '../game/combat/storyTestClasses.js';
import {weaponSoulReady} from '../game/loot/weaponSoulEngine.js';
import {STORY_TEST_SOULS} from '../game/combat/storyTestSouls.js';
// Internal trusted story character initialization. Never use an imported local
// save or the user-writable cloud save as the approved record provider.
import {BACKPACK_CAP,backpackCount} from '../game/loot/rewardInbox.js';
import {resolveLoadout,DEFAULT_LOADOUT,SLOTS} from '../game/gear.js';
import {baseItem,canEquipItem,EMPTY_BASES,FAMILY,RARITY,validApprovedItem} from '../game/loot/items.js';
import {SOUL,PASSIVE,PASSIVE_SLOTS_AT} from '../game/combat/souls.js';
import {rankForCount} from '../game/combat/soulRankRules.js';
import {createAttributeRules,ATTRS} from '../game/combat/attributeRules.js';
import {createClassCatalogue,classLevelAllowed} from '../game/combat/classCatalogue.js';
import {createClassRules} from '../game/combat/classRules.js';
import {applyMasteryLevel,levelOfXP,mxpFor,MASTERY} from '../game/combat/masteryRules.js';
import {applyEquippedInstances,applyPassiveSouls,applyEvolution,storyMaxHp,storyMaxMp,xpFor,EVOLUTIONS} from '../game/combat/storyCharacterRules.js';
const catalogue=createClassCatalogue(),{CLASSES,NODE}=catalogue;
const plain=o=>o&&typeof o==='object'&&!Array.isArray(o);
const num=(n,min=0)=>Number.isSafeInteger(n)&&n>=min;
const ensure=(ok,msg)=>{if(!ok)throw Error(msg);};
function starter(){
 const gear={...DEFAULT_LOADOUT.gear,weapon:'rusty_sword'},inv=SLOTS.map(({id:slot})=>({uid:'starter:'+slot,slot,base:gear[slot],lv:1,rarity:'common',balanceV:2,affixes:[],sockets:[],elem:null,special:null}));
 return {level:1,xp:0,journey:0,inv,eq:Object.fromEntries(inv.map(i=>[i.slot,i.uid])),attrs:Object.fromEntries(ATTRS.map(k=>[k,5])),cls:null,tree:{},mastery:{},soulInv:{},psouls:[null,null,null],equip:[null,null],abilities:[],defenses:['dash'],defense:'dash',evolution:null,bonusHp:0,bonusMp:0,potions:{hp:2,mp:1},broken:[],flags:{},summonXP:{},summonForm:null};
}
function calculate(raw,testFixture=false){
 ensure(plain(raw)&&!raw.lab&&num(raw.level,1)&&raw.level<=10000&&num(raw.xp)&&raw.xp<xpFor(raw.level)&&num(raw.journey)&&raw.journey<=7,'invalid approved character');
 const p=JSON.parse(JSON.stringify(raw)),level=p.level;
 ensure(Array.isArray(p.inv)&&plain(p.eq)&&backpackCount(p.inv,p.eq)<=BACKPACK_CAP&&plain(p.attrs)&&plain(p.tree)&&plain(p.mastery)&&plain(p.soulInv),'missing approved character fields');
 ensure(ATTRS.every(k=>num(p.attrs[k],5)&&p.attrs[k]<=5+(level-1)*5)&&ATTRS.reduce((n,k)=>n+p.attrs[k]-5,0)<=5*(level-1)&&num(p.bonusHp||0)&&num(p.bonusMp||0),'invalid approved attributes');
 ensure(p.cls==null||Object.hasOwn(CLASSES,p.cls),'invalid approved class');
 ensure(p.cls==null||classLevelAllowed(level,!!CLASSES[p.cls].ascended,testFixture),'class level requirement not met');
 ensure(testFixture||!p.cls||!CLASSES[p.cls].ascended||!p.flags?.hadClass,'ascended class requires classless progression');
 for(const [id,r] of Object.entries(p.tree))ensure(Object.hasOwn(NODE,id)&&NODE[id].cls===p.cls&&num(r,1)&&r<=NODE[id].max,'invalid approved class node');
 for(const [id,n] of Object.entries(p.soulInv))ensure(Object.hasOwn(SOUL,id)&&num(n),'invalid approved soul count');
 for(const [id,n] of Object.entries(p.mastery))ensure(Object.hasOwn(MASTERY,id)&&num(n),'invalid approved mastery');
 ensure(p.evolution==null||(level>=15&&Object.hasOwn(EVOLUTIONS,p.evolution)),'invalid approved evolution');
 ensure(Array.isArray(p.abilities)&&p.abilities.every(id=>['walljump','breaker','glide','ledge'].includes(id)),'invalid approved abilities');
 ensure(Array.isArray(p.defenses)&&p.defenses.every(id=>['dash','guard','slide','sidestep','blink'].includes(id))&&p.defenses.includes(p.defense),'invalid approved defense');
 ensure(Array.isArray(p.psouls)&&p.psouls.length===3&&p.psouls.every((id,i)=>id===null||(Object.hasOwn(PASSIVE,id)&&p.soulInv[id]>0&&level>=PASSIVE_SLOTS_AT[i]))&&new Set(p.psouls.filter(Boolean)).size===p.psouls.filter(Boolean).length,'invalid approved passive souls');
 ensure(Array.isArray(p.equip)&&p.equip.length===2&&p.equip.every(id=>id===null||(typeof id==='string'&&(Object.hasOwn(SOUL,id)&&p.soulInv[id]>0||id.startsWith('c_')&&NODE[id.slice(2)]?.kind==='active'&&NODE[id.slice(2)].cls===p.cls&&p.tree[id.slice(2)]>0))),'invalid approved active skills');
 ensure(plain(p.potions)&&['hp','mp'].every(k=>num(p.potions[k])&&p.potions[k]<=5)&&Array.isArray(p.broken)&&p.broken.every(x=>typeof x==='string')&&plain(p.flags),'invalid approved progression');
 const rank=id=>rankForCount(p.soulInv[id]||0),inv=new Map();
 for(const i of p.inv){ensure(plain(i)&&typeof i.uid==='string'&&!inv.has(i.uid)&&SLOTS.some(s=>s.id===i.slot)&&baseItem(i.slot,i.base)&&Object.hasOwn(RARITY,i.rarity)&&num(i.lv,1)&&validApprovedItem(i)&&(!i.soul||(i.slot==='weapon'&&Object.hasOwn(SOUL,i.soul)&&p.soulInv[i.soul]>0)),'invalid approved item');inv.set(i.uid,i);}
 const gear={};
 for(const [slot,uid] of Object.entries(p.eq))ensure(SLOTS.some(s=>s.id===slot)&&inv.get(uid)?.slot===slot&&canEquipItem(inv.get(uid),level),'invalid approved equipment');
 for(const {id:slot} of SLOTS){const i=inv.get(p.eq[slot]);ensure(i||EMPTY_BASES[slot],'missing equipped '+slot);gear[slot]=i?i.base:EMPTY_BASES[slot];}
 const kit=resolveLoadout({gear});
 applyEquippedInstances(kit,p,level,rank);
 const cr=createClassRules({catalogue,progress:()=>p,fighter:()=>({}),family:t=>FAMILY[t]});
 cr.applyTree(kit);applyPassiveSouls(kit,p,level,rank);
 applyMasteryLevel(kit,levelOfXP(p.mastery[kit.gear.weapon.type]||0).L);applyEvolution(kit,p.evolution);
 const attrs=createAttributeRules({attrs:p.attrs,kit});
 const hp=storyMaxHp(level,kit,p.bonusHp,attrs.hpBonus()),mp=storyMaxMp(level,kit,p.bonusMp,attrs.mpBonus());
 ensure(Number.isFinite(hp)&&hp>0&&Number.isFinite(mp)&&mp>0,'invalid calculated resources');
 return {progress:p,kit,rank,attrs,hp,mp};
}
// Reward settlement derives Luck from the trusted character, including worn gear and passives.
export function approvedEquipmentLuck(progress){const {attrs}=calculate(progress);return {luck:attrs.lootMult(),rollLuck:attrs.totalAttr('luk')};}
// The provider is injected by trusted server code. Authentication of seat,
// provenance of the approved record and durable updates are separate gates.
export function createStoryCharacterLoader({readApprovedCharacter}){
 ensure(typeof readApprovedCharacter==='function','trusted character provider required');
 return async function loadCharacter(seat){
  ensure(plain(seat)&&typeof seat.id==='string'&&seat.id.length>0&&typeof seat.guest==='boolean','invalid authenticated seat');
  let raw;
  if(seat.guest){ensure(seat.userId==null,'guest cannot bind account');raw=starter();}
  else{
   ensure(typeof seat.userId==='string'&&seat.userId.length>0,'authenticated account required');
   const record=await readApprovedCharacter(seat.userId);
   ensure(record&&record.userId===seat.userId&&record.approved===true,'approved server character unavailable');raw=record.progress;
  }
  return initializeCharacter(seat,raw);
 };
}

export function initializeCharacter(seat,raw,testFixture=false){
  const {progress,kit,rank,attrs,hp,mp}=calculate(raw,testFixture);
  const f={id:seat.id,userId:seat.guest?null:seat.userId,guest:seat.guest,rewardEligible:!seat.guest,level:progress.level,xp:Math.min(progress.xp,xpFor(progress.level)-1),xpNext:xpFor(progress.level),w:22,h:36,hp,maxHp:hp,mp,maxMp:mp,vx:0,vy:0,dir:1,onGround:false,dead:false,clock:0,animT:0,iframes:0,dodgeT:0,dashCD:0,dashT:0,dashing:false,dashDir:1,guardStart:-1e9,airJumps:1,airDash:true,coyote:0,jumpBuf:0,wallKick:0,stunT:0,chillT:0,wraith:false,wraithT:0,atk:null,atkBox:null,potions:{...progress.potions},potionCD:0};
  Object.defineProperty(f,'wx',{get(){return this.x;},set(v){this.x=v;},configurable:true});
  return {fighter:f,kit,progress,rank,attributes:attrs,abilities:new Set(progress.abilities),defense:progress.defense,barrierProgress:{broken:new Set(progress.broken),flags:{...progress.flags}}};
}

// Private test fixtures are server-owned, guest-only and never reward-eligible.
export const STORY_PREVIEW_WEAPONS=Object.freeze(['rusty_sword','reaper_scythe','twin_daggers','iron_greatsword','hunter_spear','woodcutter_axe','brawler_gauntlets','thorn_whip','hunter_bow','iron_crossbow','gnarled_staff','pocket_glock','old_revolver','rattler_mg','warden_rifle','hellmouth_bazooka','ember_wand']);
export function createStoryPreviewCharacter(id,{weapon='rusty_sword',defense='dash',testSoul=null,testWeaponSoul=null,testMastery=false,testClassSkill=null}={}){
 ensure(typeof id==='string'&&/^seat-[0-3]$/.test(id),'invalid preview seat');
 ensure(STORY_PREVIEW_WEAPONS.includes(weapon)&&['dash','guard','slide','sidestep','blink'].includes(defense),'invalid preview build');
 const raw=starter();raw.inv.find(i=>i.slot==='weapon').base=weapon;raw.defenses=['dash','guard','slide','sidestep','blink'];raw.defense=defense;
 if(testSoul!==null){ensure(STORY_TEST_SOULS.includes(testSoul)&&Object.hasOwn(SOUL,testSoul),'invalid test soul');raw.soulInv[testSoul]=1;raw.equip[0]=testSoul;}
 const type=baseItem('weapon',weapon).type;
 ensure(typeof testMastery==='boolean','invalid test mastery');
 if(testWeaponSoul!==null){ensure(STORY_TEST_SOULS.includes(testWeaponSoul)&&weaponSoulReady(type,testWeaponSoul),'invalid test weapon soul');raw.soulInv[testWeaponSoul]=Math.max(1,raw.soulInv[testWeaponSoul]||0);raw.inv.find(i=>i.slot==='weapon').soul=testWeaponSoul;}
 if(testClassSkill!==null)applyTestClassSkill(raw,testClassSkill);
 if(testMastery){ensure(Object.hasOwn(MASTERY,type),'invalid mastery weapon');raw.mastery[type]=Array.from({length:29},(_,i)=>mxpFor(i+1)).reduce((a,b)=>a+b,0);}
 return initializeCharacter({id,guest:true,userId:null},raw,true);
}
