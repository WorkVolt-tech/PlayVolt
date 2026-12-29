// Double-tap Up to reload any gun. Shared by solo play and the online authority.
import {syncAmmo,startReload} from './ammoRules.js';
export const RELOAD_TAP_MS=320;
export function stepReloadTap(f,{up,attack,ok=true},ammo,moves,stats,storm=0,onReload){
  // Up + Attack is the upward shot, so an attack between two taps cancels the pair.
  if(attack||!ok||!moves?.trait?.mag||f.hang||f.climb){f.lastUpTap=-1e9;return false;}
  if(!up)return false;
  if(!(f.clock-f.lastUpTap<RELOAD_TAP_MS)){f.lastUpTap=f.clock;return false;}
  f.lastUpTap=-1e9;syncAmmo(ammo,moves,stats);
  if(ammo.type==='machinegun'&&storm>0)return false;       // Lead Storm uses no ammo
  return startReload(ammo,moves,stats,onReload,true);
}
