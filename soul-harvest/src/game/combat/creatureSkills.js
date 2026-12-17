import {moveVoidSwarmTarget} from './voidSwarmRules.js';
import {pushOutSolids,platforms} from '../world/level.js';
// Skills of the 26 creature souls (one per regional creature). Same rules as the elemental soul skills: damage is
import { SKILL_FX, addFx, burst, drawBat, missile, nearest, zap } from './skills.js';
import { GROUND, WORLD_W, ctx, shake } from '../core/state.js';
import { addPart, floatTxt, worldToScreen } from '../core/util.js';
import { glow } from '../entities/enemy.js';
import { player } from '../entities/player.js';
import { game } from '../game.js';
import { updateHP } from '../ui/hud.js';

// (base + soul power) × rank, it runs through zap() (skill life steal, crits via soul forms), and projectiles go
// through missile() so a class's soul form (Heavy / Swift / Spectral) reshapes them too.


import {CREATURE_ACTIVE_IDS,createCreatureSoulRules} from './creatureSoulRules.js';
let currentPlayer=null,rules=null;
function getRules(){
 if(!rules||currentPlayer!==player){currentPlayer=player;rules=createCreatureSoulRules({player,game,ground:()=>GROUND,ctx,shake,addFx,burst,drawBat,missile,nearest,zap,addPart,floatTxt,worldToScreen,glow,updateHP,platforms:()=>platforms,worldWidth:()=>WORLD_W,moveRiftTarget:(e,dx)=>moveVoidSwarmTarget(e,dx,WORLD_W,pushOutSolids)});}
 return rules;
}
export function creatureGuard(fromX){return getRules().creatureGuard(fromX);}
export function updateCreatureGuard(dt){getRules().updateCreatureGuard(dt);}
export const installCreatureSkills=()=>Object.assign(SKILL_FX,Object.fromEntries(CREATURE_ACTIVE_IDS.map(id=>[id,(g,k)=>getRules().handlers[id](g,k)])));
