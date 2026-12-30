// Visual dominance only: compare native item elemental damage to raw
// rank-scaled soul payload per release. No changes to actual damage.
import { MELEE_SOUL_SCALE,RANGED_SOUL_SCALE } from './soulBalance.js';
export const soulElement=id=>({fire:'fire',ice:'ice',lightning:'lightning',tesla:'lightning',spark:'lightning',venom:'poison',holy:'holy',blood:'blood',shadow:'dark',void:'dark'})[id]||'soul';
export function soulVisualPower(type,raw,rank=1){return Math.max(1,(Number(raw)||1)*(MELEE_SOUL_SCALE[type]||RANGED_SOUL_SCALE[type]||.32)*(1+.06*Math.max(0,Math.min(10,rank)-1)));}
export function effectScales(element,soul){
 const e=Math.max(0,Number(element)||0),s=Math.max(0,Number(soul)||0);
 if(!e||!s)return {element:1,soul:1};
 // keep the weaker identity visible, and make the stronger more prominent
 const max=Math.max(e,s);return {element:.55+.65*e/max,soul:.55+.65*s/max};
}
export function visualMix(look,type,raw,rank){if(!look?.el)return null;const power=look.elemPower||Math.max(1,raw*.25);return {el:look.el,col:look.elCol,...effectScales(power,soulVisualPower(type,raw,rank))};}
