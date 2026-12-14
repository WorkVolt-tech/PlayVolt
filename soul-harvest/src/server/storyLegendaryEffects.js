import {legendaryView} from './storyAbilityVisuals.js';
// Internal trusted effect scheduler. A cast coordinator must validate slots, rank/form power and payment.
import {createLegendaryEffect,LEGENDARY_ACTIVE_IDS} from '../game/combat/legendaryActiveRules.js';
import {verticalViewAnchor} from '../game/core/viewRules.js';
import * as collision from '../game/world/collisionRules.js';
export function createStoryLegendaryEffects({fighter,kit,terrain,targets,hitEnemy,setStatus,bloodMult,visual=null}){
 if(!fighter||!kit||!terrain||!Array.isArray(terrain.platforms)||![terrain.width,terrain.height,terrain.ground].every(Number.isFinite)||[targets,hitEnemy,setStatus,bloodMult].some(f=>typeof f!=='function'))throw Error('trusted legendary execution required');
 const effects=[],active=()=>fighter.connected!==false&&!fighter.dead&&fighter.hp>0;
 const current=e=>active()&&targets().includes(e)&&!e.dead&&!e.hidden;
 const visible=g=>{const x=Math.max(0,Math.min(terrain.width-960,fighter.x-480)),y=verticalViewAnchor(fighter.y,terrain.height,390);return g.enemies.filter(e=>!e.dead&&Math.abs(e.wx-(x+480))<490&&Math.abs(e.y-(y+195))<205);};
 function zap(e,d,col){if(!current(e))return;hitEnemy(e,d);visual?.text(e.wx,e.y-28,'-'+d,col);e.hitFlash=Math.max(e.hitFlash||0,90);const ls=kit.stats.spellLs;if(ls&&!fighter.dead)fighter.hp=Math.min(fighter.maxHp,fighter.hp+Math.round(d*ls/100));}
 const deps={player:fighter,visible,zap,bloodMult,addPart:visual?.particle,floatTxt:visual?.text,burst:(x,y,cols,n,spd)=>visual?.particle(x,y,cols[0],n,spd),platforms:terrain.platforms,worldWidth:terrain.width,ground:terrain.ground,
  surfaceAt:(x,y)=>collision.surfaceAt(terrain.platforms,terrain.ground,x,y),groundAt:(x,y)=>collision.groundAt(terrain.platforms,x,y),
  pushOutSolids:(e,key)=>collision.pushOutSolids(terrain.platforms,e,key),
  setStatus:(e,key,value)=>{if(current(e))setStatus(e,key,value);}
 };
 function cast(id,spellPow,k,aimUp=false){if(!active()||!LEGENDARY_ACTIVE_IDS.includes(id)||!Number.isFinite(spellPow)||spellPow<0||!Number.isFinite(k)||k<=0)return false;
  const effect=createLegendaryEffect(id,{get enemies(){return targets();},spellPow,aimUp:aimUp===true},k,deps);if(!effect)return false;effects.push({id,effect});return true;}
 function cancel(){effects.length=0;}
 function tick(dt){if(!Number.isFinite(dt)||dt<=0||dt>50)throw Error('invalid legendary step');if(!active()){cancel();return;}for(let i=effects.length-1;i>=0;i--)if(!effects[i].effect.update(dt))effects.splice(i,1);}
 return {cast,tick,cancel,visuals:()=>effects.slice(0,12).map(({id,effect})=>legendaryView(id,effect)),pending:()=>effects.map(({id,effect})=>({id,state:effect.state}))};
}
