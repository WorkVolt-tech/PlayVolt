import {missileView,soulEffectView} from './storyAbilityVisuals.js';
import {STORY_CREATURE_READY,createCreatureSoulRules} from '../game/combat/creatureSoulRules.js';
import {moveVoidSwarmTarget} from '../game/combat/voidSwarmRules.js';
import {pushOutSolids} from '../game/world/collisionRules.js';
// Internal trusted base-soul casting adapter. Draw callbacks are retained but never executed.
import {BASE_ACTIVE_IDS,FUSION_READY_IDS,createBaseSoulEffects} from '../game/combat/baseSoulRules.js';
import {aimSoulMissile} from '../game/combat/soulMissileRules.js';
import {createStorySoulMissiles} from './storySoulMissiles.js';
import {verticalViewAnchor} from '../game/core/viewRules.js';
import {knock} from '../game/combat/meleeRules.js';
const noop=()=>{};
export function createStoryBaseEffects({fighter,kit,terrain,targets,forms,hitEnemy,setStatus,quake,echoRing,critChance,critMult,bloodMult,now=()=>fighter.clock,random=Math.random,visual=null}){
 if(!fighter||!kit?.stats||!terrain||!forms?.cast||[targets,hitEnemy,setStatus,quake,echoRing,critChance,critMult,bloodMult].some(x=>typeof x!=='function'))throw Error('trusted base skill execution required');
 const effects=[],timers=[],active=()=>fighter.connected!==false&&!fighter.dead&&fighter.hp>0;
 const current=e=>active()&&targets().includes(e)&&!e.dead&&!e.hidden;
 const live=()=>targets().filter(current);
 let aimUp=false,spellPow=0;
 function zap(e,d,col){if(!current(e))return;const before=e.hp;hitEnemy(e,d);const dealt=Math.max(0,before-Math.max(0,e.hp));if(!dealt)return;visual?.text(e.wx,e.y-28,'-'+dealt,col);visual?.particle(e.wx,e.y,col,5,2);e.hitFlash=Math.max(e.hitFlash||0,90);const ls=kit.stats.spellLs;if(ls&&!fighter.dead)fighter.hp=Math.min(fighter.maxHp,fighter.hp+Math.round(dealt*ls/100));}
 const missiles=createStorySoulMissiles({fighter,terrain,targets,forms,zap,hitEnemy,setStatus,quake,echoRing,critChance,critMult,random});
 const visible=g=>{const x=Math.max(0,Math.min(terrain.width-960,fighter.x-480)),y=verticalViewAnchor(fighter.y,terrain.height,390);return g.enemies.filter(e=>Math.abs(e.wx-(x+480))<490&&Math.abs(e.y-(y+195))<205);};
 const nearest=(g,x,y,n)=>visible(g).sort((a,b)=>Math.hypot(a.wx-x,a.y-y)-Math.hypot(b.wx-x,b.y-y)).slice(0,n);
 const addFx=o=>{effects.push(o);return o;};
 const g={get enemies(){return live();},get aimUp(){return aimUp;},get spellPow(){return spellPow;},later(ms,fn){const form=forms.cast.form,power=spellPow,up=aimUp,dir=fighter.dir;timers.push({t:ms,fn:()=>{if(!active())return;const prev=forms.cast.form,prevPower=spellPow,prevAim=aimUp,prevDir=fighter.dir;forms.cast.form=form;spellPow=power;aimUp=up;fighter.dir=dir;try{fn();}finally{forms.cast.form=prev;spellPow=prevPower;aimUp=prevAim;fighter.dir=prevDir;}}});}};
 const handlers=createBaseSoulEffects({player:fighter,visible,nearest,addFx,missile:missiles.launch,aim:(vx,vy)=>aimSoulMissile(vx,vy,aimUp),burst:(x,y,cols,n,spd)=>visual?.particle(x,y,cols[0],n,spd),zap,knock:(e,d,k)=>{if(current(e))knock(e,d,k);},updateHP:noop,addPart:visual?.particle||noop,flash:noop,floatTxt:visual?.text||noop,drawBat:noop,worldToScreen:x=>x,jagged:()=>[],strokePts:noop,glow:noop,ctx:null,game:g,GROUND:terrain.ground,WORLD_W:terrain.width,random,bloodMult,platforms:()=>terrain.platforms||[],isCurrent:current,setBurn:(e,s)=>{if(current(e))setStatus(e,'burn',s);},setPoison:(e,s)=>{if(current(e))setStatus(e,'poison',s);}});
 const creature=createCreatureSoulRules({player:fighter,game:g,ground:()=>terrain.ground,ctx:null,shake:{t:0},addFx,burst:(x,y,cols,n,spd)=>visual?.particle(x,y,cols[0],n,spd),drawBat:noop,missile:missiles.launch,nearest,zap,addPart:visual?.particle||noop,floatTxt:visual?.text||noop,worldToScreen:x=>x,glow:noop,updateHP:noop,now,random,isCurrent:current,setPoison:(e,s)=>{if(current(e))setStatus(e,'poison',s);},ghost:visual?.ghost||noop,platforms:()=>terrain.platforms||[],worldWidth:()=>terrain.width,moveRiftTarget:(e,dx)=>moveVoidSwarmTarget(e,dx,terrain.width,(o,key)=>pushOutSolids(terrain.platforms||[],o,key))});
 const supported=id=>BASE_ACTIVE_IDS.includes(id)||FUSION_READY_IDS.includes(id)||STORY_CREATURE_READY.includes(id);
 function cast(id,power,k,up=false){if(!active()||!supported(id)||!Number.isFinite(power)||power<0||!Number.isFinite(k)||k<=0)return false;spellPow=power;aimUp=up===true;return (handlers[id]||creature.handlers[id])(g,k)!==false;}
 function cancel(){effects.length=0;timers.length=0;missiles.cancel();creature.cancel();}
 function tick(dt){if(!Number.isFinite(dt)||Math.abs(dt-1000/60)>1e-7)throw Error('invalid base soul step');if(!active()){cancel();return;}
  for(let i=timers.length-1;i>=0;i--)if((timers[i].t-=dt)<=0)timers.splice(i,1)[0].fn();
  creature.updateCreatureGuard(dt);missiles.tick(dt);
  for(let i=effects.length-1;i>=0;i--)if(!effects[i].update(dt))effects.splice(i,1);
 }
 return {cast,supported,tick,cancel,visuals:()=>missiles.missiles.slice(0,32).map(missileView).filter(Boolean),effectVisuals:()=>effects.slice(0,48).map(soulEffectView).filter(Boolean),creatureGuard:x=>active()&&creature.creatureGuard(x),guard:()=>({...creature.guard}),pending:()=>({effects:effects.length,timers:timers.length,...missiles.pending()})};
}
