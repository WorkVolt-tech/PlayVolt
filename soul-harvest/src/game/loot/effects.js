// What your gear does in a fight: elemental damage and its effects, life steal, and special effects.
import { bloodMult } from '../combat/attrs.js';
import { classAttackSpeed, classDamageMult, classOnKill, dashPctMult, lsMult, onClassDodge } from '../combat/classes.js';
import { onMasteryDodge, onMasteryKill } from '../combat/mastery.js';
import { FORMS, echoRing, formOf, shards } from '../combat/soulforms.js';
import { SOUL } from '../combat/souls.js';
import { lightningArc } from '../combat/elemFx.js';
import { addFx } from '../combat/skills.js';
import { S, shake, ctx } from '../core/state.js';
import { addPart, floatTxt, worldToScreen } from '../core/util.js';
import { player } from '../entities/player.js';
import { game } from '../game.js';
import { ELEMENTS } from './items.js';

// All of it reads S.kit.stats (summed from equipped items by applyInstances in keep.js).

import {createGearEffectRules,stepTargetEffects} from './gearEffectRules.js';

function arc(a,b){const x=a.wx,y=a.y,tx=b.wx,ty=b.y;addFx({t:0,visualKind:'weapon_element_arc',visualData:()=>({x,y,tx,ty}),update(dt){this.t+=dt;return this.t<220;},draw(){lightningArc(ctx,worldToScreen(x),y,worldToScreen(tx),ty,this.t,3,1.15,1-this.t/220);}});}


// Keep original story export and effect order. Online fighters instantiate separate rules.
const rules=createGearEffectRules({
 fighter:()=>player,stats:()=>S.kit?.stats||{},attributes:()=>S.attrs,targets:()=>game.enemies,
 soul:id=>SOUL[id],element:id=>ELEMENTS[id],form:id=>FORMS[id],formOf:()=>formOf(),
 weaponType:()=>S.ATK&&S.ATK.type,classDamageMult:e=>classDamageMult(e),classAttackSpeed:()=>classAttackSpeed(),
 classOnKill:e=>classOnKill(e),dashPctMult:()=>dashPctMult(),lsMult:()=>lsMult(),onClassDodge:()=>onClassDodge(),
 onMasteryDodge:()=>onMasteryDodge(),onMasteryKill:e=>onMasteryKill(e),bloodMult:()=>bloodMult(),
 shards:(...args)=>shards(...args),echoRing:(...args)=>echoRing(...args),later:(...args)=>game.later(...args),arc,
 reduceSkillCooldowns:m=>{game.skillCD=game.skillCD.map(t=>Math.max(0,t*m));},
 updateHP:()=>S.updateHP?.(),updateMP:()=>S.updateMP?.(),impact:n=>{shake.t=Math.max(shake.t,n);},
 particle:(...args)=>addPart(...args),text:(...args)=>floatTxt(...args)
});
export const {effects,gearDamageMult,gearCrit,gearAttackSpeed,onWeaponHit,soulPhase,onKill,onDodge,guardHit,dashCDMult}=rules;
export function updateEffects(dt){
 rules.tickGearEffects(dt);
 stepTargetEffects(game.enemies,dt,{text:floatTxt,particle:addPart});
 rules.tickRecovery(dt);
}
