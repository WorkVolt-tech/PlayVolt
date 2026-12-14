import {artView,missileView,soulEffectView} from './storyAbilityVisuals.js';
// Internal per-seat class weapon art scheduler. No client-supplied art descriptors.
// Class skills use the original untransformed projectile pipeline (beginCast(false)).
import {createWeaponArtRules} from '../game/combat/weaponArtRules.js';
import {launchSoulMissile,soulEnemyAt} from '../game/combat/soulMissileRules.js';
import {knock} from '../game/combat/meleeRules.js';
import {FAMILY} from '../game/loot/items.js';
export function createStoryWeaponArts({fighter,kit,moves,terrain,targets,ammoHit,classSoul,random=Math.random,visual=null}){
 if(!fighter||!kit?.stats||!moves?.type||!terrain||![terrain.width,terrain.ground].every(Number.isFinite)||typeof targets!=='function'||typeof ammoHit!=='function'||typeof classSoul!=='function')throw Error('complete trusted class art context required');
 const effects=[],timers=[];
 const active=()=>fighter.connected!==false&&!fighter.dead&&fighter.hp>0;
 const current=e=>!!e&&active()&&targets().includes(e)&&!e.dead&&!e.hidden&&e.hp>0;
 const live=()=>targets().filter(current);
 const addFx=o=>{effects.push(o);return o;};
 const schedule=(ms,fn)=>{if(active())timers.push({t:ms,fn});};
 const launch=o=>{if(!active())return;return launchSoulMissile({...o,active},{player:fighter,targets:live,enemyAt:(x,y,r,skip)=>soulEnemyAt(live(),x,y,r,skip),zap:()=>{},ground:()=>terrain.ground,worldWidth:()=>terrain.width,addFx});};
 const rules=createWeaponArtRules({player:fighter,weaponType:()=>moves.type,family:t=>FAMILY[t],ks:()=>kit.stats,targets:live,schedule,addFx,missile:launch,knock:(e,dir,k)=>{if(current(e))knock(e,dir,k);},ammoHit:(s,e,d)=>{if(active()&&targets().includes(e))ammoHit(s,e,d);},classSoul:(e,d)=>{if(active()&&targets().includes(e))classSoul(e,d);},active,isCurrent:current,ghost:visual?.ghost||(()=>{}),addPart:visual?.particle,floatTxt:visual?.text,random});
 function cancel(){effects.length=0;timers.length=0;}
 function tick(dt){
  if(!Number.isFinite(dt)||Math.abs(dt-1000/60)>1e-7)throw Error('invalid class art step');
  if(!active()){cancel();return;}
  for(let i=timers.length-1;i>=0;i--)if((timers[i].t-=dt)<=0){const t=timers.splice(i,1)[0];t.fn();}
  for(let i=effects.length-1;i>=0;i--)if(!effects[i].update(dt))effects.splice(i,1);
 }
 return {visuals:()=>({special:effects.slice(0,48).map(soulEffectView).filter(o=>o?.visualKind.startsWith('class_')),arts:effects.slice(0,32).map(artView).filter(Boolean),missiles:effects.slice(0,32).map(missileView).filter(Boolean)}),art:(o,run)=>active()?rules.art(o,run):false,hasTarget:(mode,R)=>active()&&rules.hasTarget(mode,R),schedule,addFx,tick,cancel,pending:()=>({effects:effects.length,timers:timers.length})};
}
