import {glacierLocked,clearGlacierInputs} from '../game/combat/glacierChargeRules.js';
// Trusted equipped-slot coordinator. Only supported shared soul skills are enabled.
// No client-provided skill ID, rank, spell power, cost, cooldown or target.
import {SOUL} from '../game/combat/souls.js';
import {rankForCount} from '../game/combat/soulRankRules.js';
import {BASE_ACTIVE_IDS} from '../game/combat/baseSoulRules.js';
import {LEGENDARY_ACTIVE_IDS} from '../game/combat/legendaryActiveRules.js';
import {skillCastPower,skillCastCooldown} from '../game/combat/skillCastRules.js';
import {FORMS} from '../game/combat/formRules.js';
export function createStorySkillSlots({fighter,kit,progress,forms,classRules,effects,spellPower,cooldowns=[0,0]}){
 const active=()=>fighter.connected!==false&&!fighter.dead&&fighter.hp>0;
 let aimUp=false;
 function supported(i){const id=progress.equip?.[i];return (LEGENDARY_ACTIVE_IDS.includes(id)||effects.supported?.(id)===true)&&Object.hasOwn(SOUL,id)&&rankForCount(progress.soulInv?.[id]||0)>0;}
 function cast(i,up=false){
  if((i!==0&&i!==1)||!active()||glacierLocked(fighter)||fighter.stonePose&&!fighter.stonePose.done||!supported(i)||cooldowns[i]>0)return false;
  const sk=SOUL[progress.equip[i]],rank=rankForCount(progress.soulInv[sk.id]),plan=classRules.castPlan(sk);
  if(!plan.ok)return false;
  const k=skillCastPower(sk,rank,plan,kit.stats),power=spellPower();
  aimUp=up===true;
  const form=forms.beginCast(true);let ok=false,result;
  try{ok=effects.cast(sk.id,power,k,aimUp);}finally{result=forms.endCast();}
  if(!ok)return false;
  if(form&&!result.missiles)forms.afterCast(form,(30+power)*k,()=>{
   if(!active())return;
   forms.beginCast(true);
   try{effects.cast(sk.id,spellPower(),k*.35,aimUp);}finally{forms.endCast();}
  });
  plan.pay();fighter.castT=420;fighter.castCol=form?FORMS[form].col:sk.col;fighter.castId=sk.id;fighter.castForm=form;
  cooldowns[i]=skillCastCooldown(sk,kit.stats);return true;
 }
 return {cast,supported,cooldowns};
}
