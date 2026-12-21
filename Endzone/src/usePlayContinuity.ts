import {useMemo,useRef} from 'react';
import {TICK_SECONDS,type Frame,type SimEvent} from '../shared/simulation';
import type {Settlement} from '../shared/football';
import {planShift,sampleReset,shiftTicks,CADENCE_SECONDS,HARD_COUNT_CADENCE_SECONDS,hasHardCount} from './continuity';
import {resetTarget,useResetTransition} from './useResetTransition';
/**
 * Continuous on-field action for a match screen (presentation only).
 * - `lead`: ticks of pre-snap shift (or huddle break) plus the QB's cadence at the line, played before the replay's own tick 0, planned from whatever
 *   was on screen when the replay arrived (formation, or a held penalty scene) to the replay's
 *   first frame. The screen runs its clock from 0 to replayEnd+lead and samples the replay at tick-lead.
 * - After the replay ends, players get up, huddle and jog to the next formation (useResetTransition).
 * Call `show(frame)` with the frame actually drawn each render.
 */
export function usePlayContinuity(o:{replayKey:unknown;frames:readonly Frame[]|undefined;events?:readonly SimEvent[];after:Settlement|undefined;completed:boolean;hold:boolean}){
 const shown=useRef<Frame|null>(null);
 const shift=useMemo(()=>o.frames?.length&&shown.current?planShift(shown.current,o.frames[0]):null,[o.replayKey]);// eslint-disable-line react-hooks/exhaustive-deps
 const shiftLead=shiftTicks(shift,TICK_SECONDS);
 // Owner request 2026-12-21: set at the line for the QB's cadence before the hike — longer on a hard count.
 const hardCount=o.frames?.length?hasHardCount(o.events):false;
 const cadence=o.frames?.length?Math.round((hardCount?HARD_COUNT_CADENCE_SECONDS:CADENCE_SECONDS)/TICK_SECONDS):0;
 const lead=shiftLead+cadence;
 const target=useMemo(()=>resetTarget(o.after,o.completed,o.hold),[o.after,o.completed,o.hold]);
 const reset=useResetTransition(o.completed?o.frames?.at(-1):undefined,target,o.completed&&target?o.replayKey:null);
 return {
  lead,
  /** Frame for the pre-snap shift at screen tick `t` (< lead), else null. */
  shiftFrame:(t:number)=>shift&&t<shiftLead?sampleReset(shift,t*TICK_SECONDS,o.frames?.[0]?.tick??0):t<lead&&o.frames?.[0]?{...o.frames[0],tick:o.frames[0].tick}:null,
  /** The hard-count call while the offense is set in its cadence (shown before the snap), else null. */
  preSnapEvent:(t:number)=>hardCount&&t>=shiftLead&&t<lead?o.events?.find(e=>e.kind==='hard-count')??null:null,
  reset,
  show:(f:Frame|null)=>{if(f)shown.current=f;},
 };
}
