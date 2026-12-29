import {useEffect,useMemo,useState} from 'react';
import type {Frame} from '../shared/simulation';
import type {Settlement} from '../shared/football';
import {initialPresentationFrame} from './playback';
import {planReset,sampleReset,huddleFrame} from './continuity';
/**
 * Which formation the field should walk to after a finished play, or null to hold the final frame.
 * Hold when a penalty is still awaiting the coach's accept/decline (the next spot is not final),
 * when the game is over, or when nothing has settled yet.
 */
export function resetTarget(settlement:Settlement|undefined,completed:boolean,pendingPenalty:boolean):{frame:Frame;huddle:boolean}|null{
 if(!completed||!settlement||pendingPenalty)return null;
 const m=settlement.match;
 if(m.phase==='finished'||m.phase==='overtime-pending')return null;
 const touchback=settlement.outcome==='touchback'&&m.phase==='scrimmage';
 const formation=initialPresentationFrame(m,touchback);
 // Huddle before every scrimmage down and every try. Owner feedback 2026-12-21: both teams
 // jog into their huddles and wait there for the call (the break to the line is the pre-snap shift).
 // Owner check 2026-12-21: after a touchdown both teams huddle for the try too, and line up once the try is called.
 // Owner report 2026-12-21: also after a change of possession (turnover, turnover on downs, punt, return, touchback).
 const huddle=m.phase==='try'||m.phase==='scrimmage';
 return {frame:huddle?huddleFrame(formation,m.possession):formation,huddle};
}
const reducedMotion=()=>typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches;
/**
 * Plays the between-plays reset once per finished play (identified by `key`) and returns the frame
 * to draw, or null when no reset applies (the caller keeps its own frame).
 */
export function useResetTransition(from:Frame|undefined,target:{frame:Frame;huddle:boolean}|null,key:unknown){
 // The huddle frame is itself the destination, so the walk there is a plain reset (no huddle-then-formation legs).
 const plan=useMemo(()=>from&&target&&key!==null&&key!==undefined?planReset(from,target.frame,{huddle:false}):null,[key,Boolean(from),Boolean(target)]);// eslint-disable-line react-hooks/exhaustive-deps
 // Step 131: the time belongs to its walk. When the next play was called during a walk, the old walk's clock ran on, and
 // the following walk was drawn at its end for one frame: everybody flashed to the huddle and back.
 const [clock,setClock]=useState<{plan:unknown;seconds:number}>({plan:null,seconds:0});
 const seconds=clock.plan===plan?clock.seconds:0;
 useEffect(()=>{
  if(!plan)return;
  if(reducedMotion()){setClock({plan,seconds:plan.duration});return;}
  let handle=0,prev:number|undefined,at=0,live=true;
  const step=(now:number)=>{if(!live)return;at=Math.min(plan.duration,at+(prev===undefined?0:Math.min(100,now-prev))/1000);prev=now;
   setClock({plan,seconds:at});if(at<plan.duration)handle=requestAnimationFrame(step);};
  handle=requestAnimationFrame(step);return()=>{live=false;cancelAnimationFrame(handle);};
 },[plan]);
 if(!plan||!from)return null;
 return sampleReset(plan,seconds,from.tick+seconds*10);
}
