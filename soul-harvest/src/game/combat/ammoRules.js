// Original story magazine rules. Each fighter owns its own ammo object.
import {twinStats} from './twinPistols.js';
const noop=()=>{};
// A reload the player asks for (double-tap Up) takes this share of the normal time.
export const QUICK_RELOAD=.4;
export const createAmmo=()=>({type:null,left:0,mag:0,reloadT:0,idleT:0});
export function syncAmmo(ammo,moves,stats){
  const t=moves&&moves.trait&&moves.trait.mag?moves.type:null;
  const mag=t?Math.max(1,Math.round(moves.trait.mag*(1+(stats.mag||0)/100)))*(twinStats(t,stats)?2:1):0;
  if(ammo.type!==t){ammo.type=t;ammo.mag=mag;ammo.left=ammo.mag;ammo.reloadT=0;}
  else if(ammo.mag!==mag){ammo.left=Math.min(mag,ammo.left+Math.max(0,mag-ammo.mag));ammo.mag=mag;}
}
export const reloadTime=(moves,stats)=>Math.round(moves.trait.reload/(1+(stats.reload||0)/100));
export const autoFire=moves=>!!(moves&&moves.trait&&moves.trait.auto);
// chosen: the player asked for this reload, so firing (or a held trigger) does not cut it short.
export function startReload(ammo,moves,stats,onReload=noop,chosen=false){
  if(ammo.reloadT>0&&chosen&&!ammo.chosen){ammo.chosen=true;ammo.reloadT*=QUICK_RELOAD;ammo.reloadMax*=QUICK_RELOAD;return true;}   // speed up one already running
  if(ammo.reloadT>0||ammo.left>=ammo.mag)return false;
  if(chosen)ammo.chosen=true;else delete ammo.chosen;
  ammo.reloadT=ammo.reloadMax=Math.round(reloadTime(moves,stats)*(chosen?QUICK_RELOAD:1));onReload();return true;
}
export function canFire(ammo,moves,stats,storm=0,onReload=noop){
  syncAmmo(ammo,moves,stats);
  if(!ammo.type)return true;
  if(ammo.type==='machinegun'&&storm>0)return true;
  // Interrupt a partial top-up, but never an empty magazine reload.
  if(ammo.reloadT>0&&ammo.left>0&&!ammo.chosen){ammo.reloadT=0;ammo.idleT=0;}
  if(ammo.reloadT>0)return false;
  if(ammo.left<=0){startReload(ammo,moves,stats,onReload);return false;}
  return true;
}
// Called at release time, once per original scheduled volley/burst shot.
export function consumeRound(ammo,moves,stats,free,markedFree,onReload=noop){
  if(ammo.type&&!free&&!markedFree){
    if(ammo.left<=0)return false;
    ammo.left=Math.max(0,ammo.left-(twinStats(ammo.type,stats)?2:1));ammo.idleT=0;
    if(ammo.left<=0)startReload(ammo,moves,stats,onReload);
  }
  return true;
}
export function stepAmmo(ammo,moves,stats,dt,onReload=noop,onComplete=noop){
  syncAmmo(ammo,moves,stats);
  if(ammo.type){
    if(ammo.reloadT>0&&(ammo.reloadT-=dt)<=0){ammo.reloadT=0;ammo.left=ammo.mag;onComplete();}
    else if(!ammo.reloadT&&ammo.left<ammo.mag&&(ammo.idleT+=dt)>2000)startReload(ammo,moves,stats,onReload);
  }
}
export function reloadPose(ammo){
  if(!ammo.type||!(ammo.reloadT>0))return null;
  const k=1-ammo.reloadT/(ammo.reloadMax||1);
  return k<.35?.2+k/.35*.9:k<.75?1.1+Math.sin(k*40)*.05:1.1-(k-.75)/.25*.9;
}
// Resource spend for the original ranged release. A failed mana spend produces a weak shot.
export function spendShotMana(fighter,moves,stats,def){
  if(!moves.trait.mana||def.free)return {weak:false,spent:false};
  const cost=moves.trait.mana*(def.heavy?2:1)*(1-(stats.manaCost||0)/100);
  if(fighter.mp>=cost){fighter.mp-=cost;return {weak:false,spent:true};}
  return {weak:true,spent:false};
}
