import {stepReloadTap} from '../game/combat/reloadTap.js';
import {twinStats} from '../game/combat/twinPistols.js';
import {visualIdentity,classBuffViews} from './storyAbilityVisuals.js';
import {createStoryVisualStream} from './storyVisualStream.js';
import {createVoidlordActives} from '../game/combat/voidlordActiveRules.js';
import {createBloodsovereignActives} from '../game/combat/bloodsovereignActiveRules.js';
import {createSoulreaverActives} from '../game/combat/soulreaverActiveRules.js';
import {createSoulweaverActives} from '../game/combat/soulweaverActiveRules.js';
import {createDuskrunnerActives} from '../game/combat/duskrunnerActiveRules.js';
import {createGravewardenActives} from '../game/combat/gravewardenActiveRules.js';
import {createStoryWeaponArts} from './storyWeaponArts.js';
import {glacierLocked,clearGlacierInputs} from '../game/combat/glacierChargeRules.js';
import {createStoryBaseEffects} from './storyBaseEffects.js';
import {BASE_ACTIVE_IDS} from '../game/combat/baseSoulRules.js';
import {createStorySkillSlots} from './storySkillSlots.js';
import {createStoryLegendaryEffects} from './storyLegendaryEffects.js';
import {createStorySummons} from './storySummons.js';
import {createStoryRanged} from './storyRanged.js';
import {createRangedMasteryActions} from '../game/combat/rangedMasteryActions.js';
import {wandElement,WAND_ELEMENTS} from '../game/combat/wandElements.js';
import {createStoryWeaponSouls} from './storyWeaponSouls.js';
import {weaponSoulReady} from '../game/loot/weaponSoulEngine.js';
import {createStoryMeleeMastery} from './storyMeleeMastery.js';
import {createAttributeRules} from '../game/combat/attributeRules.js';
import {createFormRules,FORMS} from '../game/combat/formRules.js';
import {resolveFormEcho,resolveFormShards,resolveFormQuake,createMasteryWave,advanceMasteryWave} from '../game/combat/offensiveEffectRules.js';
import {resolvePlungeLanding,knock} from '../game/combat/meleeRules.js';
import {createStoryMelee} from './storyMelee.js';
// Internal trusted movement/defense slice. Melee is opt-in only with a complete trusted execution adapter.
import {stepPlayerMotion} from '../game/combat/playerMotionRules.js';
import {consumePotion} from '../game/combat/potionRules.js';
import {takeDamage,afflict,stepStatus,tickDefenseTimers,tickResources} from '../game/combat/hitRules.js';
import {guardBlock,staggerParriedEnemy} from '../game/combat/defenseRules.js';
import {createClassCatalogue} from '../game/combat/classCatalogue.js';
import {createClassRules} from '../game/combat/classRules.js';
import {createMasteryRules} from '../game/combat/masteryRules.js';
import {createGearEffectRules} from '../game/loot/gearEffectRules.js';
import {SOUL} from '../game/combat/souls.js';
import {buildMoves} from '../game/entities/movesets.js';
import {encounterBalance,journeyBalance} from '../game/combat/difficulty.js';
export const STORY_STEP=1000/60;
export const STORY_MOVEMENT_INPUTS=Object.freeze(['left','right','up','down','jump','dash','hpPotion','mpPotion']);
const catalogue=createClassCatalogue();
export function createStoryPlayerRuntime({character,terrain,spawn,regionLevel,baseDamage=1,targets=()=>[],random=Math.random,meleeExecution=null,offenseArena=null,advancedMelee=null}){
 const {fighter:f,kit,progress,attributes,abilities,defense}=character||{};
 if(!f||!kit||!progress||!attributes||!(abilities instanceof Set)||!['dash','slide','sidestep','guard','blink'].includes(defense)||!terrain||!Array.isArray(terrain.platforms)||!spawn||![spawn.x,spawn.y,terrain.width,terrain.height,terrain.ground].every(Number.isFinite)||spawn.x<f.w/2||spawn.x>terrain.width-f.w/2||spawn.y<0||spawn.y>terrain.height||!Number.isFinite(regionLevel)||regionLevel<1||!Number.isFinite(baseDamage)||baseDamage<=0)throw Error('trusted character, terrain and spawn required');
 Object.assign(f,{x:spawn.x,y:spawn.y,map:terrain.map,connected:true,safe:{x:spawn.x,y:spawn.y},lastDownTap:-1e9,crouching:false,dropHold:false,dropPlat:null,hang:null,climb:null,squash:0,flip:0,plunging:false,ice:0,mire:0,bonk:0});
 const visual=createStoryVisualStream(f);
 const moves=buildMoves(kit.gear.weapon,kit.stats),stats=()=>kit.stats;
 if(offenseArena&&meleeExecution)throw Error('ambiguous offensive execution');
 const L=kit.stats.mastery?.L||1;
 if(offenseArena&&kit.stats.wsoul&&!weaponSoulReady(moves.type,kit.stats.wsoul.id))throw Error('unsupported weapon soul');

 // Do not expose unsupported builds as fully playable. All callbacks here are
 // supplied by the trusted map layer, never by the intent payload.
 let gr,offensive,summons=null;
 const route=offenseArena?offenseArena.bind(f,e=>gr.onKill(e)):null;
 const liveTargets=route?.targets||targets,hitEnemy=route?.hitEnemy||((e,d)=>e.hit(d)),setStatus=route?.setStatus||((e,k,s)=>{e[k]=s;});
 const waves=[],rings=[];
 const wave=(dir,dist,d,col='#ffd27a',height=18)=>waves.push({...createMasteryWave(f,dir,dist,d),col,height});
 let ranged=null,rangedMastery=null;
 const masteryTimers=[];
 const masteryActions=route&&!moves.ranged?createStoryMeleeMastery({fighter:f,moves,targets:liveTargets,terrain,hitEnemy,wave,visual,bolt:(...args)=>ranged.spearBolt(...args)}):null;
 const skillTimers=[];
 const forms=createFormRules({classId:()=>progress.cls,totalAttr:attributes.totalAttr,fighter:()=>f,quake:(x,y,d,R)=>resolveFormQuake(liveTargets(),x,y,d,R,formHit,knock),later:(ms,fn)=>skillTimers.push({t:ms,fn})});
 const cr=createClassRules({catalogue,text:visual.text,particle:visual.particle,ring:(x,y,R,col)=>visual.particle(x,y,col,12,4),progress:()=>progress,fighter:()=>f,stats,totalAttr:attributes.totalAttr,targets:liveTargets,random,hitEnemy,setStatus,bloodMult:()=>offensive.bloodMult(),armorPen:()=>offensive.armorPen(),critChance:()=>offensive.critChance(),critMult:()=>offensive.critMult(),updateAscended:dt=>{soulreaverActives?.tick(dt);bloodsovereignActives?.tick(dt);},canSpiritStrike:()=>classArts?.hasTarget('strike')??false,spiritStrike:(D,hit)=>classArts?.art({mode:'strike',D,col:'#bfe0ff',label:false,still:true},hit)});
 const mr=createMasteryRules({announce:label=>visual.text(f.x,f.y-60,label,'#ffd27a'),message:label=>visual.text(f.x,f.y-60,label,'#ffd27a'),type:()=>moves.type,lvl:()=>L,fighter:()=>f,magazine:()=>ranged?.ammo||{},setStatus,bloodMult:()=>offensive.bloodMult(),wave,technique:t=>{visual.mastery(t,'technique');return moves.ranged?rangedMastery?.technique(t):masteryActions?.technique(t);},ultimate:t=>{visual.mastery(t,'ultimate');return moves.ranged?rangedMastery?.ultimate(t):masteryActions?.ultimate(t);}});
 const skillCD=[0,0];
 const formHit=(e,d)=>{if(e.dead)return;hitEnemy(e,Math.max(1,Math.round(d)));e.hitFlash=Math.max(e.hitFlash||0,90);};
 gr=createGearEffectRules({fighter:()=>f,stats,attributes:()=>progress.attrs,targets:liveTargets,soul:id=>SOUL[id],weaponType:()=>moves.type,
  classDamageMult:cr.classDamageMult,classAttackSpeed:cr.classAttackSpeed,classOnKill:cr.classOnKill,lsMult:cr.lsMult,onMasteryKill:mr.onMasteryKill,
  dashPctMult:cr.dashPctMult,onClassDodge:cr.onClassDodge,onMasteryDodge:mr.onMasteryDodge,bloodMult:()=>offensive.bloodMult(),hitEnemy,setStatus,
  formOf:forms.formOf,form:id=>FORMS[id],shards:(x,y,d,n,skip)=>resolveFormShards(liveTargets(),x,y,d,n,skip,{random,critChance:offensive.critChance,critMult:offensive.critMult,hit:formHit}),scheduleEchoRing:(x,y,d,r)=>rings.push({x,y,d,r,t:300}),
  reduceSkillCooldowns:m=>{for(let i=0;i<skillCD.length;i++)skillCD[i]=Math.max(0,skillCD[i]*m);},random,now:()=>f.clock});
 offensive=createAttributeRules({attrs:progress.attrs,kit},{classCritDmg:cr.classCritDmg,forcedCrit:cr.forcedCrit,killshot:cr.killshot,masteryCrit:mr.masteryCrit,formCrit:forms.formCrit,gearCrit:gr.gearCrit,gearDamageMult:gr.gearDamageMult,summonAttributeScale:()=>summons?.army.summonAttributeScale()||{int:1,luk:.5},random});
 if(route&&moves.type==='staff')summons=createStorySummons({fighter:f,kit,progress,terrain,targets:liveTargets,hitEnemy,setStatus,visual,meleeDamage:offensive.meleeDamage});
 const weaponSouls=route&&kit.stats.wsoul?createStoryWeaponSouls({fighter:f,kit,moves,targets:liveTargets,terrain,hitEnemy,setStatus,now:route.now,formOf:forms.formOf,attributes:offensive,random,visual}):null;
 let spellPower=0;
 const computeSpellPower=()=>forms.formSpellPow(f.level,kit.stats.spell||0,kit.stats.spellPct||0)??Math.round((f.level*5+(kit.stats.spell||0)+offensive.spellBonus())*(1+(kit.stats.spellPct||0)/100));
 spellPower=computeSpellPower();
 const legendary=route?createStoryLegendaryEffects({fighter:f,kit,terrain,targets:liveTargets,hitEnemy,setStatus,visual,bloodMult:offensive.bloodMult}):null;
 const baseSkills=route?createStoryBaseEffects({fighter:f,kit,terrain,targets:liveTargets,forms,hitEnemy,setStatus,visual,bloodMult:offensive.bloodMult,critChance:offensive.critChance,critMult:offensive.critMult,random,now:route.now,quake:(x,y,d,R)=>resolveFormQuake(liveTargets(),x,y,d,R,formHit,knock),echoRing:(x,y,d,R)=>resolveFormEcho(liveTargets(),x,y,d,R,formHit)}):null;
 const skillEffects=legendary?{supported:id=>baseSkills.supported(id),cast:(id,...args)=>baseSkills.supported(id)?baseSkills.cast(id,...args):legendary.cast(id,...args)}:null;
 const classArts=route?createStoryWeaponArts({fighter:f,kit,moves,terrain,targets:liveTargets,ammoHit:(s,e,d)=>ranged?.ammoHit(s,e,d),classSoul:(e,d)=>weaponSouls?.classSoul(e,d),visual,random}):null;
 const gravewardenActives=classArts?createGravewardenActives({addPart:visual.particle,floatTxt:visual.text,player:f,fx:cr.fx,treeRank:id=>progress.tree?.[id]||0,skillDmg:cr.skillDmg,skillHit:cr.skillHit,art:classArts.art,hasTarget:classArts.hasTarget,later:classArts.schedule,heal:n=>{if(n>0&&!f.dead)f.hp=Math.min(f.maxHp,f.hp+n);},bloodMult:offensive.bloodMult,setStatus}):null;
 const duskrunnerActives=classArts?createDuskrunnerActives({ghost:visual.ghost,addPart:visual.particle,floatTxt:visual.text,player:f,fx:cr.fx,treeRank:id=>progress.tree?.[id]||0,skillDmg:cr.skillDmg,skillHit:cr.skillHit,attrScale:cr.attrScale,stats,art:classArts.art,hasTarget:classArts.hasTarget,later:classArts.schedule,addFx:classArts.addFx,targets:liveTargets,weaponType:()=>moves.type,platforms:()=>terrain.platforms,width:()=>terrain.width,setStatus,isCurrent:e=>liveTargets().includes(e)&&!e.dead&&!e.hidden}):null;
 const soulweaverActives=classArts?createSoulweaverActives({addPart:visual.particle,floatTxt:visual.text,player:f,fx:cr.fx,treeRank:id=>progress.tree?.[id]||0,skillDmg:cr.skillDmg,skillHit:cr.skillHit,art:classArts.art,hasTarget:classArts.hasTarget,later:classArts.schedule,addFx:classArts.addFx,targets:liveTargets,setStatus}):null;
 const soulreaverActives=classArts?createSoulreaverActives({addPart:visual.particle,floatTxt:visual.text,player:f,treeRank:id=>progress.tree?.[id]||0,skillDmg:cr.skillDmg,skillHit:cr.skillHit,art:classArts.art,later:classArts.schedule,addFx:classArts.addFx,targets:liveTargets,heal:n=>{if(n>0&&!f.dead)f.hp=Math.min(f.maxHp,f.hp+n);}}):null;
 const bloodsovereignActives=classArts?createBloodsovereignActives({addPart:visual.particle,floatTxt:visual.text,player:f,fx:cr.fx,treeRank:id=>progress.tree?.[id]||0,skillDmg:cr.skillDmg,skillHit:cr.skillHit,art:classArts.art,addFx:classArts.addFx,targets:liveTargets,heal:n=>{if(n>0&&!f.dead)f.hp=Math.min(f.maxHp,f.hp+n);},setStatus}):null;
 const voidlordActives=classArts?createVoidlordActives({addPart:visual.particle,floatTxt:visual.text,player:f,treeRank:id=>progress.tree?.[id]||0,skillDmg:cr.skillDmg,skillHit:cr.skillHit,targets:liveTargets,addFx:classArts.addFx,heal:n=>{if(n>0&&!f.dead)f.hp=Math.min(f.maxHp,f.hp+n);},platforms:()=>terrain.platforms,width:()=>terrain.width}):null;
 const classActives=classArts?{...gravewardenActives,...duskrunnerActives,...soulweaverActives,...soulreaverActives.handlers,...bloodsovereignActives.handlers,...voidlordActives}:null;
 const skillSlots=skillEffects?createStorySkillSlots({fighter:f,kit,progress,forms,classRules:cr,effects:skillEffects,classActives,spellPower:()=>spellPower,cooldowns:skillCD}):null;
 const cancelSkills=()=>{legendary?.cancel();baseSkills?.cancel();classArts?.cancel();soulreaverActives?.cancel();bloodsovereignActives?.cancel();cr.fx.spirits=null;skillTimers.length=0;};
 let attunement='fire';
 if(route&&(moves.ranged||moves.type==='spear')){
  ranged=createStoryRanged({fighter:f,kit,moves,targets:liveTargets,terrain,random,visual,execution:{
   momentum:mr.momentum,shotMarks:mr.shotMarks,recordMachineRound:mr.recordMachineRound,meleeDamage:offensive.meleeDamage,critMult:offensive.critMult,bloodMult:offensive.bloodMult,spellPower:()=>spellPower,
   onWeaponHit:gr.onWeaponHit,onMasteryHit:mr.onMasteryHit,hitEnemy,setStatus,now:route.now,
   staffCast:(p,d)=>summons?.cast(d)??false,wandAttunement:()=>wandElement(attunement),soulShot:weaponSouls?.soulShot||(()=>null),shotPayload:weaponSouls?.shotPayload||(()=>{})
  }});
  if(moves.ranged)rangedMastery=createRangedMasteryActions({player:f,roundsPerShot:()=>twinStats(moves.type,kit.stats)?2:1,moves:()=>moves,targets:liveTargets,ammo:ranged.ammo,
   fireShots:(p,d)=>ranged.fire(d),pushShot:ranged.pushShot,later:(ms,fn)=>masteryTimers.push({t:ms,fn}),rallySummons:(p,ultimate)=>summons?.rally(ultimate),random,isCurrent:e=>liveTargets().includes(e)});
 }
 const execution=route?{
  speed:()=>1+gr.gearAttackSpeed()+mr.fireRateBonus()+(moves.trait.mana?(kit.stats.castSpeed||0)/100:0),
  chargeUpdate:mr.chargeUpdate,onFinisher:d=>weaponSouls?.onFinisher(d),
  reachBonus:mr.reachBonus,meleeDamage:offensive.meleeDamage,backstabBonus:mr.backstabBonus,stunBonus:mr.stunBonus,hitEnemy,onWeaponHit:gr.onWeaponHit,onMasteryHit:mr.onMasteryHit,
  onPlungeLand:()=>resolvePlungeLanding(f,liveTargets(),kit.stats,spellPower,hitEnemy)
 }:meleeExecution;
 const melee=execution?createStoryMelee({fighter:f,kit,moves,targets:liveTargets,execution,ranged,visual}):null;
 const keys=[...STORY_MOVEMENT_INPUTS,...(melee?['attack']:[]),...(skillSlots?['skill1','skill2']:[])],idle=()=>Object.fromEntries(keys.map(k=>[k,false]));
 const input={seq:-1,held:idle(),edges:idle(),tick:0,lastInputTick:0};
 function clearInput(){input.held=idle();input.edges=idle();f.guarding=false;f.wasGuarding=false;f.buffer=0;f.queued=0;mr.cancelCharge();}
 function submit(msg){
  if(!f.connected||f.dead||!msg||typeof msg!=='object'||Array.isArray(msg)||Object.keys(msg).some(k=>!['seq','held'].includes(k))||!Number.isSafeInteger(msg.seq)||msg.seq<0||msg.seq<=input.seq||!msg.held||typeof msg.held!=='object'||Array.isArray(msg.held)||Object.keys(msg.held).some(k=>!keys.includes(k)||typeof msg.held[k]!=='boolean'))return false;
  const next=Object.fromEntries(keys.map(k=>[k,msg.held[k]===true]));
  for(const k of keys)if(next[k]&&!input.held[k])input.edges[k]=true;
  input.seq=msg.seq;input.held=next;input.lastInputTick=input.tick;return true;
 }
 function consumeClashInput(){input.tick++;if(input.tick-input.lastInputTick>30)clearInput();const edges={attack:!!input.edges.attack,dash:!!input.edges.dash};input.edges=idle();return edges;}
 function setConnected(connected){f.connected=connected===true;clearInput();if(!f.connected)cancelCombat();}
 function resolveDamage({damage,sourceX,element,enemy,kind}){
  if(!Number.isFinite(damage)||damage<=0||(sourceX!==undefined&&!Number.isFinite(sourceX)))throw Error('invalid trusted hit');
  if(!f.connected||f.dead)return false;
  const before=f.hp;
  takeDamage(f,damage,sourceX,{scaleIncoming:d=>Math.max(1,Math.round(d*encounterBalance(regionLevel,f.level,baseDamage).damage*journeyBalance(progress.journey).damage)),onDodge:gr.onDodge,guardBlock:(p,d,x)=>guardBlock(p,d,x,(p,x)=>{const ts=liveTargets().filter(e=>!e.dead&&!e.hidden);staggerParriedEnemy(p,x,kind==='melee'&&enemy?ts.filter(e=>e===enemy):ts);},visual.particle,visual.text),particle:visual.particle,text:visual.text,soulPhase:gr.soulPhase,creatureGuard:x=>baseSkills?.creatureGuard(x)??false,damageTaken:attributes.damageTaken,guardHit:gr.guardHit,wardAbsorb:cr.wardAbsorb,summonGuard:(p,d,x)=>summons?.army.protectOwner(p,d,x)??d,cheatDeath:cr.cheatDeath,poise:attributes.poise,unstoppable:mr.unstoppable,hasArmor:()=>moves.trait.armor});
  if(f.hp<before&&element)afflict(f,element);
  if(f.dead)cancelCombat();
  return false; // true is reserved for a blade clash, not a defensive parry.
 }
 function tick(dt=STORY_STEP){
  if(!Number.isFinite(dt)||Math.abs(dt-STORY_STEP)>1e-7)throw Error('invalid fixed player step');
  if(f.dead||!f.connected){cancelCombat();return;}
  input.tick++;if(input.tick-input.lastInputTick>30)clearInput();
  for(const [key,kind] of [['hpPotion','hp'],['mpPotion','mp']])if(input.edges[key])consumePotion(f,kind);
  f.animT++;tickDefenseTimers(f,dt);tickResources(f,dt,{ghost:visual.ghost});
  if(f.coyote>0)f.coyote-=dt;if(f.jumpBuf>0)f.jumpBuf-=dt;
  masteryActions?.advance(dt);weaponSouls?.advanceTimers(dt);
  for(let i=masteryTimers.length-1;i>=0;i--)if((masteryTimers[i].t-=dt)<=0){const t=masteryTimers.splice(i,1)[0];t.fn();}
  f.clock+=dt;if(f.flip>0)f.flip=Math.max(0,f.flip-dt/380);f.squash*=.78;
  stepStatus(f,dt,{particle:visual.particle,text:visual.text,clearInput:()=>{input.edges=idle();}});
  const petrified=!!f.stonePose&&!f.stonePose.done;
  if(petrified){f.vx=0;f.atk=null;f.atkBox=null;f.buffer=0;f.queued=0;f.jumpBuf=0;f.guarding=false;f.coyote=0;input.edges=idle();}
  const charging=glacierLocked(f);if(charging){clearGlacierInputs(f);input.edges=idle();}
  let ok=!(f.stunT>0)&&!petrified&&!charging;const h=input.held,e=input.edges;input.edges=idle();
  if(ok){if(e.skill1)skillSlots?.cast(0,h.up);if(e.skill2)skillSlots?.cast(1,h.up);}
  if(glacierLocked(f))ok=false;
  if(ok&&e.jump)f.jumpBuf=130;
  if(moves.ranged&&ranged)stepReloadTap(f,{up:e.up,attack:e.attack,ok},ranged.ammo,moves,kit.stats,mr.momentum.storm,visual.reload);
  if(!glacierLocked(f))melee?.upkeep(dt,h,e,ok);
  const moved=stepPlayerMotion(f,dt,{kit,moves,abilities,defense,cdMult:gr.dashCDMult(),haste:forms.formHaste(),platforms:terrain.platforms,width:terrain.width,height:terrain.height,ground:terrain.ground,ok,left:ok&&h.left,right:ok&&h.right,down:ok&&h.down,jumpHeld:ok&&h.jump,dashHeld:h.dash,dashTap:e.dash,downTap:e.down,upTap:e.up,particle:visual.particle,ghost:visual.ghost,onPit:damage=>resolveDamage({damage}),attackFrame:(down,ok)=>melee?.advance(dt,h,down,ok),onPlungeLand:()=>melee?.plungeLand()});
  terrain.barriers?.dash(f,abilities.has('breaker'));
  if(moved){if(melee)melee.finishPose();else if(!f.onGround)f.crouching=false;}
  spellPower=computeSpellPower();
 }
 function active(){return f.connected&&!f.dead&&f.hp>0;}
 function cancelCombat(){masteryActions?.cancel();weaponSouls?.cancel();ranged?.cancel();summons?.cancel();cancelSkills();masteryTimers.length=0;waves.length=0;rings.length=0;f.atk=null;f.atkBox=null;}
 function tickSummons(dt=STORY_STEP){if(active())summons?.tick(dt);else cancelCombat();}
 function tickGear(dt=STORY_STEP){if(active())gr.tickGearEffects(dt);else cancelCombat();}
 function tickClassUpkeep(dt=STORY_STEP){if(active()){gr.tickRecovery(dt);cr.tickClass(dt);}else cancelCombat();}
 function tickSpiritForms(dt=STORY_STEP){if(active()){cr.tickSpirits(dt);forms.updateForms(dt);}else cancelCombat();}
 function tickUpkeep(dt=STORY_STEP){tickGear(dt);tickClassUpkeep(dt);tickSpiritForms(dt);}
 function tickSkillEffects(dt){
  if(!active())return;
  for(let i=skillTimers.length-1;i>=0;i--)if((skillTimers[i].t-=dt)<=0){const t=skillTimers.splice(i,1)[0];t.fn();}
  legendary?.tick(dt);baseSkills?.tick(dt);classArts?.tick(dt);
  for(let i=rings.length-1;i>=0;i--){const r=rings[i];if((r.t-=dt)<=0){rings.splice(i,1);resolveFormEcho(liveTargets(),r.x,r.y,r.d,r.r,formHit);}}
  for(let i=waves.length-1;i>=0;i--)if(!advanceMasteryWave(waves[i],dt,liveTargets(),(e,d)=>{if(e.dead)return;e.lastWeapon=moves.type;formHit(e,d);}))waves.splice(i,1);
 }
 function tickProjectiles(dt=STORY_STEP){
  if(!active()){cancelCombat();return;}
  ranged?.tick(dt);tickSkillEffects(dt);weaponSouls?.advanceEffects(dt);
  for(let i=0;i<skillCD.length;i++)skillCD[i]=Math.max(0,skillCD[i]-dt);
 }
 // Standalone callers keep the original consolidated entry point.
 function tickEffects(dt=STORY_STEP){
  if(!active()){cancelCombat();return;}
  gr.tickGearEffects(dt);cr.tickClass(dt);gr.tickRecovery(dt);forms.updateForms(dt);
  tickSkillEffects(dt);cr.tickSpirits(dt);ranged?.tick(dt);summons?.tick(dt);weaponSouls?.advanceEffects(dt);
  for(let i=0;i<skillCD.length;i++)skillCD[i]=Math.max(0,skillCD[i]-dt);
 }
 return {fighter:f,visual,abilityVisuals:()=>({masteryCharge:{type:moves.type,level:L,hold:Math.max(0,mr.fx.hold),techCD:Math.max(0,mr.fx.techCD),ultCD:Math.max(0,mr.fx.ultCD),momentum:{charge:mr.momentum.charge,storm:mr.momentum.storm,cooldown:mr.momentum.cooldown,overdrive:mr.momentum.overdrive}},rangedFields:ranged?.visuals()||[],classBuffs:f.dead||f.connected===false?[]:classBuffViews(cr.fx,{eternal:soulreaverActives?.state.eternal,thralls:bloodsovereignActives?.state.thralls}),specialClass:classArts?.visuals().special||[],weaponEffects:weaponSouls?.visuals()||[],masteryWaves:waves.slice(0,16).map(w=>({visualId:visualIdentity(w),x:w.x0+w.dir*w.t*.55,y:w.y,dir:w.dir,t:w.t,col:w.col,height:w.height})),soulEffects:baseSkills?.effectVisuals()||[],legendary:legendary?.visuals()||[],summons:summons?.visuals()||[],missiles:[...(baseSkills?.visuals()||[]),...(classArts?.visuals().missiles||[])].slice(0,32),arts:classArts?.visuals().arts||[]}),moves,input,submit,resolveMelee:()=>{if(active())terrain.barriers?.strike(f.atkBox);return melee?.resolve()??false;},clearInput,consumeClashInput,setConnected,tick,tickEffects,tickSummons,tickUpkeep,tickGear,tickClassUpkeep,tickSpiritForms,tickProjectiles,resolveDamage,gearEffects:gr.effects,classEffects:cr.fx,masteryEffects:mr.fx,masteryQueue:()=>masteryActions?.snapshot()??null,weaponSoulPending:()=>weaponSouls?.pending()??null,offensiveAttributes:offensive,ammo:ranged?.ammo??null,projectiles:ranged?.shots??null,momentum:mr.momentum,rangedMasteryPending:()=>masteryTimers.length,skillCooldowns:skillCD,skillSupported:i=>skillSlots?.supported(i)??false,legendaryPending:()=>legendary?.pending()??[],baseSkillPending:()=>baseSkills?.pending()??null,classArtPending:()=>classArts?.pending()??null,ascendedEffects:()=>soulreaverActives?{eternal:soulreaverActives.state.eternal?{...soulreaverActives.state.eternal}:null,thralls:bloodsovereignActives?.state.thralls?{...bloodsovereignActives.state.thralls,cd:[...bloodsovereignActives.state.thralls.cd]}:null}:null,skillEchoPending:()=>skillTimers.length,soldiers:summons?.army.soldiers??null,summonTargets:()=>summons?.combatTargets()||[],damageSummon:(s,d)=>Number.isFinite(d)&&d>0?(summons?.damageSoldier(s,Math.max(1,Math.round(d*encounterBalance(regionLevel,f.level,baseDamage).damage*journeyBalance(progress.journey).damage)))??false):false,selectSummon:id=>summons?.select(id)??false,commandSummons:cmd=>summons?.command(cmd)??false,setSummonForm:id=>summons?.setForm(id)??false,setWandAttunement:id=>{if(moves.type!=='wand'||!f.connected||f.dead||typeof id!=='string'||!Object.hasOwn(WAND_ELEMENTS,id))return false;attunement=id;return true;}};
}
