import {createClassCatalogue} from '../game/combat/classCatalogue.js';
import {glacierLocked,clearGlacierInputs} from '../game/combat/glacierChargeRules.js';
// Trusted equipped-slot coordinator. Only supported shared soul skills are enabled.
// No client-provided skill ID, rank, spell power, cost, cooldown or target.
import {SOUL} from '../game/combat/souls.js';
import {rankForCount} from '../game/combat/soulRankRules.js';
import {BASE_ACTIVE_IDS} from '../game/combat/baseSoulRules.js';
import {LEGENDARY_ACTIVE_IDS} from '../game/combat/legendaryActiveRules.js';
import {skillCastPower,skillCastCooldown} from '../game/combat/skillCastRules.js';
import {FORMS} from '../game/combat/formRules.js';
const {NODE,CLASSES,ASCEND_LEVEL}=createClassCatalogue();
export function createStorySkillSlots({fighter,kit,progress,forms,classRules,effects,classActives=null,spellPower,cooldowns=[0,0]}){
 const active=()=>fighter.connected!==false&&!fighter.dead&&fighter.hp>0;
 function entry(i){
  if(i!==0&&i!==1)return null;
  const id=progress.equip?.[i];
  if(typeof id!=='string')return null;
  if(id.startsWith('c_')){
   const node=id.slice(2),n=NODE[node],rank=progress.tree?.[node];
   if(!n||n.kind!=='active'||n.cls!==progress.cls||!Number.isInteger(rank)||rank<1||rank>n.max||typeof classActives?.[node]!=='function')return null;
   if(CLASSES[n.cls].ascended&&(!(fighter.level>=ASCEND_LEVEL)||progress.flags?.hadClass))return null;
   return {sk:{id,cls:true,node,mp:n.mp,cd:n.cd,col:CLASSES[n.cls].col},rank};
  }
  if(!(LEGENDARY_ACTIVE_IDS.includes(id)||effects.supported?.(id)===true)||!Object.hasOwn(SOUL,id))return null;
  const rank=rankForCount(progress.soulInv?.[id]||0);return rank>0?{sk:SOUL[id],rank}:null;
 }
 function supported(i){return !!entry(i);}
 function cast(i,up=false){
  if((i!==0&&i!==1)||!active()||glacierLocked(fighter)||fighter.stonePose&&!fighter.stonePose.done||!supported(i)||cooldowns[i]>0)return false;
  const {sk,rank}=entry(i),plan=classRules.castPlan(sk);
  if(!plan.ok)return false;
  const k=skillCastPower(sk,rank,plan,kit.stats),power=spellPower();
  const aimUp=up===true,dir=fighter.dir;
  const form=forms.beginCast(!sk.cls);let ok=false,result;
  try{ok=sk.cls?classActives[sk.node](rank,k)!==false:effects.cast(sk.id,power,k,aimUp);}finally{result=forms.endCast();}
  if(!ok)return false;
  if(form&&!result.missiles)forms.afterCast(form,(30+power)*k,()=>{
   if(!active())return;
   const currentDir=fighter.dir;
   fighter.dir=dir;
   forms.beginEcho(form);
   try{effects.cast(sk.id,power,k*.35,aimUp);}finally{forms.endCast();fighter.dir=currentDir;}
  });
  plan.pay();fighter.castT=420;fighter.castCol=form?FORMS[form].col:sk.col;fighter.castId=sk.id;fighter.castForm=form;
  cooldowns[i]=skillCastCooldown(sk,kit.stats);return true;
 }
 return {cast,supported,cooldowns};
}
