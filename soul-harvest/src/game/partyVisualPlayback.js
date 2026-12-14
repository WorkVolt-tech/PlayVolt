// Shared display-only pose sampling. Never mutate source snapshots or simulate combat.
import {mixAbilityVisuals} from './combat/storyPreviewPlayback.js';
import {interpolateFx} from './partyFxRules.js';
const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
const lerp=(a,b,k)=>a+(b-a)*k;
const castMs=p=>Number.isFinite(p?.cast)?clamp(p.cast,0,420):0;
const age=(p,at)=>Number.isFinite(p?.t)&&Number.isFinite(at)?Math.max(0,at-p.t):0;
// Crouch blend is fractional and may never reach exact zero. It is NOT the input flag.
// Legacy polling may omit the flag: the sender's actual crouch angle is the best clue.
export function partyCrouching(p){
 if(typeof p.crouching==='boolean')return p.crouching;
 if(!p.ground||!(p.crouch>0))return false;
 if(Number.isFinite(p.angle))return p.angle>=.40&&p.angle<=.50&&!p.attackState&&!p.dash&&!p.guard&&!p.plunge&&!p.hang;
 return p.crouch>=.5;
}
function sameCast(a,b){
 if(castMs(a)<=0||castMs(b)<=0||a.castId!==b.castId||a.castForm!==b.castForm)return false;
 if(Number.isSafeInteger(a.castSeq)&&Number.isSafeInteger(b.castSeq))return a.castSeq===b.castSeq;
 return castMs(b)<=castMs(a);
}
function liveAttack(p,at){
 const a=p.attackState;if(!a||a.weapon!==p.weapon||!Number.isFinite(a.t)||!Number.isFinite(a.def?.dur))return null;
 const t=Math.max(0,a.t+age(p,at));
 return t<a.def.dur?{...a,t}:null;
}
export function samplePartyVisualPose(a,b,k,at){
 if(!a)return b;if(!b)b=a;
 const f=clamp(k,0,1),chosen=f<.5?a:b;
 const p={...chosen,cast:Math.max(0,castMs(chosen)-age(chosen,at))};
 if(a!==b&&f>0&&f<1){
  for(const n of ['animT','runPhase','squash','lean','crouch'])if(Number.isFinite(a[n])&&Number.isFinite(b[n]))p[n]=lerp(a[n],b[n],f);
  // Two different casts (including consecutive casts of the same skill) never blend.
  if(sameCast(a,b))p.cast=lerp(castMs(a),castMs(b),f);
  p.abilityFX=mixAbilityVisuals(a.abilityFX,b.abilityFX,f);
  p.fx=interpolateFx(a.fx,b.fx,f);
 }
 // Preserve explicit null: a current sender knows it has finished the attack.
 if(Object.hasOwn(chosen,'attackState')){
  p.attackState=liveAttack(chosen,at);
  if(a!==b&&f>0&&f<1&&a.attackState?.id&&a.attackState.id===b.attackState?.id&&a.attackState.weapon===b.attackState.weapon&&a.attackState.weapon===p.weapon&&Number.isFinite(a.attackState.t)&&Number.isFinite(b.attackState.t)&&Number.isFinite(a.attackState.def?.dur)&&Number.isFinite(b.attackState.def?.dur)){
   const t=lerp(a.attackState.t,b.attackState.t,f);
   p.attackState=t<a.attackState.def.dur?{...a.attackState,t}:null;
  }
 }
 return p;
}
// Legacy RPC lacks attackState. Render only a still-live sender event at the playback
// clock, never replay a completed strike from frame zero after an idle snapshot.
export function partyAttackState(p,at){
 if(Object.hasOwn(p,'attackState'))return p.attackState||null;
 const actions=Array.isArray(p.actions)?p.actions.slice(-12):[];
 for(let i=actions.length-1;i>=0;i--){
  const e=actions[i];if(!e||e.kind!=='attack'||e.weapon!==p.weapon||!Number.isFinite(e.age)||!Number.isFinite(e.def?.dur))continue;
  const t=Math.max(0,e.age+(Number.isFinite(p.t)&&Number.isFinite(at)?at-p.t:0));
  if(t>=e.def.dur)continue;
  return {...e,t};
 }
 return null;
}
