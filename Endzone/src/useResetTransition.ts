import {useEffect,useMemo,useRef,useState} from 'react';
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
 // Huddle when the same team keeps the ball for another scrimmage down, or for the try. Owner feedback 2026-12-21: both teams
 // jog into their huddles and wait there for the call (the break to the line is the pre-snap shift).
 // Owner check 2026-12-21: after a touchdown both teams huddle for the try too, and line up once the try is called.
 const huddle=m.phase==='try'||m.phase==='scrimmage'&&(['first-down','next-down','penalty','offsetting'] as const).includes(settlement.outcome as 'first-down');
 return {frame:huddle?huddleFrame(formation):formation,huddle};
}
const reducedMotion=()=>typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches;
/**
 * Plays the between-plays reset once per finished play (identified by `key`) and returns the frame
 * to draw, or null when no reset applies (the caller keeps its own frame).
 */
export function useResetTransition(from:Frame|undefined,target:{frame:Frame;huddle:boolean}|null,key:unknown){
 // The huddle frame is itself the destination, so the walk there is a plain reset (no huddle-then-formation legs).
 const plan=useMemo(()=>from&&target&&key!==null&&key!==undefined?planReset(from,target.frame,{huddle:false}):null,[key,Boolean(from),Boolean(target)]);// eslint-disable-line react-hooks/exhaustive-deps
 const [seconds,setSeconds]=useState(0);const started=useRef<unknown>(null);
 useEffect(()=>{
  if(!plan){started.current=null;setSeconds(0);return;}
  if(reducedMotion()){setSeconds(plan.duration);return;}
  started.current=key;setSeconds(0);
  let handle=0,prev:number|undefined;
  const step=(now:number)=>{const dt=prev===undefined?0:Math.min(100,now-prev);prev=now;
   setSeconds(s=>{const n=Math.min(plan.duration,s+dt/1000);if(n<plan.duration)handle=requestAnimationFrame(step);return n;});};
  handle=requestAnimationFrame(step);return()=>cancelAnimationFrame(handle);
 },[plan,key]);
 if(!plan||!from)return null;
 return sampleReset(plan,seconds,from.tick+Math.round(seconds*10));
}
