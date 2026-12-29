import {useMemo,useRef} from 'react';
import {TICK_SECONDS,type Frame,type SimEvent} from '../shared/simulation';
import {ballAtTheSnap} from './playback';
import type {Settlement} from '../shared/football';
import {blendFrames,planShift,sampleReset,shiftTicks,CADENCE_SECONDS,HARD_COUNT_CADENCE_SECONDS,hasHardCount} from './continuity';
import {resetTarget,useResetTransition} from './useResetTransition';
/**
 * Continuous on-field action for a match screen (presentation only).
 * - `lead`: ticks of pre-snap shift (or huddle break), the QB's cadence at the line and any pre-snap motion, played before the replay's own tick 0, planned from whatever
 *   was on screen when the replay arrived (formation, or a held penalty scene) to the replay's
 *   first frame. The screen runs its clock from 0 to replayEnd+lead and samples the replay at tick-lead.
 * - After the replay ends, players get up, huddle and jog to the next formation (useResetTransition).
 * Call `show(frame)` with the frame actually drawn each render.
 */
export function usePlayContinuity(o:{replayKey:unknown;frames:readonly Frame[]|undefined;events?:readonly SimEvent[];motion?:readonly Frame[];after:Settlement|undefined;completed:boolean;hold:boolean}){
 const shown=useRef<Frame|null>(null);
 // The line-up target is where the play really starts: the pre-snap motion's first frame when there is motion.
 // Pre-snap frames show the ball on the ground in front of the center (it reaches the QB at the snap).
 const setFrame=o.frames?.length?ballAtTheSnap(o.motion?.[0]??o.frames[0]):undefined;
 const shift=useMemo(()=>setFrame&&shown.current?planShift(shown.current,setFrame):null,[o.replayKey]);// eslint-disable-line react-hooks/exhaustive-deps
 const shiftLead=shiftTicks(shift,TICK_SECONDS);
 // Owner request 2026-12-21: set at the line for the QB's cadence before the hike — longer on a hard count.
 const hardCount=o.frames?.length?hasHardCount(o.events):false;
 const cadence=o.frames?.length?Math.round((hardCount?HARD_COUNT_CADENCE_SECONDS:CADENCE_SECONDS)/TICK_SECONDS):0;
 const motionTicks=o.frames?.length?o.motion?.length??0:0;
 const lead=shiftLead+cadence+motionTicks;
 const target=useMemo(()=>resetTarget(o.after,o.completed,o.hold),[o.after,o.completed,o.hold]);
 const reset=useResetTransition(o.completed?o.frames?.at(-1):undefined,target,o.completed&&target?o.replayKey:null);
 return {
  lead,
  /** Frame for the pre-snap shift at screen tick `t` (< lead), else null. */
  shiftFrame:(t:number)=>{
   if(shift&&t<shiftLead)return sampleReset(shift,t*TICK_SECONDS,t-lead); // Step 130: a running clock, so their legs move
   if(t>=lead||!setFrame)return null;
   const k=t-shiftLead-cadence;
   if(k<0)return setFrame;
   // Owner report 2026-12-21 (glitchy motion): motion frames are 0.1 s apart — blend between them like the play itself.
   const mo=o.motion!,i=Math.min(mo.length-1,Math.floor(k)),j=Math.min(mo.length-1,i+1),f=Math.min(1,k-i);
   return ballAtTheSnap(i===j||f<=0?mo[i]:blendFrames(mo[i],mo[j],f));
  },
  /** Pre-snap call to show: an audible or the hard count while set, then the motion (and a defender trailing it). */
  preSnapEvent:(t:number)=>{
   if(t<shiftLead||t>=lead)return null;
   const k=t-shiftLead-cadence;
   // Step 117: an audible shows while the offense is set at the line (before a hard count, which comes last).
   if(k<0)return o.events?.find(e=>e.kind==='audible')??(hardCount?o.events?.find(e=>e.kind==='hard-count')??null:null);
   const at=o.motion?.[Math.min(o.motion.length-1,Math.floor(k))]?.tick??0;
   return o.events?.filter(e=>(e.kind==='motion'||e.kind==='motion-trail')&&e.tick<=at).at(-1)??null;
  },
  reset,
  show:(f:Frame|null)=>{if(f)shown.current=f;},
 };
}
