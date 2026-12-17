// Browser adapter for the shared weapon soul engine; no combat formulas here.
import {createWeaponSoulEngine} from './weaponSoulEngine.js';
import {visible} from './soulCombatChecks.js';
import {lightningArc} from '../combat/elemFx.js';
import {drawSoulSlash,drawSoulMelee,drawSoulImpact} from './weaponSoulVisuals.js';
import {platforms} from '../world/level.js';
import {bloodMult,meleeDamage} from '../combat/attrs.js';
import {addFx} from '../combat/skills.js';
import {formPayload,formOf} from '../combat/soulforms.js';
import {S,ctx,shake,cam,VW,VH} from '../core/state.js';
import {addPart,floatTxt,worldToScreen} from '../core/util.js';
import {glow} from '../entities/enemy.js';
import {knock,player} from '../entities/player.js';
import {game} from '../game.js';
export {WSOUL_COL,PAYLOAD_TXT,SHAPE_TXT,wsoulDesc} from './soulWeaponCatalogue.js';
export {weaponSoulReady,soulPassesWalls} from './weaponSoulEngine.js';
export const wsoulCost={souls:40,dust:20};
let engine;
function rules(){
 return engine??=createWeaponSoulEngine({player,kit:()=>S.kit,moves:()=>S.ATK,targets:()=>game.enemies,platforms:()=>platforms,meleeDamage,bloodMult,formOf,formPayload,
 enqueueFx:addFx,later:(ms,fn)=>game.later(ms,fn),knock,context:()=>ctx,worldToScreen,canSee:(x,y,m)=>visible(x,y,cam,VW,VH,m),visualRandom:Math.random,
 updateHP:()=>S.updateHP?.(),updateMP:()=>S.updateMP?.(),addPart,floatTxt,impact:n=>{shake.t=Math.max(shake.t,n);},glow,lightningArc,drawSoulSlash,drawSoulMelee,drawSoulImpact});
}
export const classSoul=(...args)=>rules().classSoul(...args);
export const onFinisher=(...args)=>rules().onFinisher(...args);
export const resetSoulShots=()=>engine?.resetSoulShots();
export const soulShot=(...args)=>rules().soulShot(...args);
export const shotPayload=(...args)=>rules().shotPayload(...args);
