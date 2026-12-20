import {useMemo,useRef} from 'react';
import {TICK_SECONDS,type Frame} from '../shared/simulation';
import type {Settlement} from '../shared/football';
import {planShift,sampleReset,shiftTicks} from './continuity';
import {resetTarget,useResetTransition} from './useResetTransition';
/**
 * Continuous on-field action for a match screen (presentation only).
 * - `lead`: ticks of pre-snap shift played before the replay's own tick 0, planned from whatever
 *   was on screen when the replay arrived (formation, or a held penalty scene) to the replay's
 *   first frame. The screen runs its clock from 0 to replayEnd+lead and samples the replay at tick-lead.
 * - After the replay ends, players get up, huddle and jog to the next formation (useResetTransition).
 * Call `show(frame)` with the frame actually drawn each render.
 */
export function usePlayContinuity(o:{replayKey:unknown;frames:readonly Frame[]|undefined;after:Settlement|undefined;completed:boolean;hold:boolean}){
 const shown=useRef<Frame|null>(null);
 const shift=useMemo(()=>o.frames?.length&&shown.current?planShift(shown.current,o.frames[0]):null,[o.replayKey]);// eslint-disable-line react-hooks/exhaustive-deps
 const lead=shiftTicks(shift,TICK_SECONDS);
 const target=useMemo(()=>resetTarget(o.after,o.completed,o.hold),[o.after,o.completed,o.hold]);
 const reset=useResetTransition(o.completed?o.frames?.at(-1):undefined,target,o.completed&&target?o.replayKey:null);
 return {
  lead,
  /** Frame for the pre-snap shift at screen tick `t` (< lead), else null. */
  shiftFrame:(t:number)=>shift&&t<lead?sampleReset(shift,t*TICK_SECONDS,o.frames?.[0]?.tick??0):null,
  reset,
  show:(f:Frame|null)=>{if(f)shown.current=f;},
 };
}
