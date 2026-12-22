import {snapFormation,FIELD_WIDTH,FORWARD_DIVE_TICKS,type Frame,type SimEvent} from '../shared/simulation';
import type {Match,Settlement} from '../shared/football';
import {kickoffFormation} from '../shared/specialTeams';
import {sampleSpriteTimings,type SpriteTimings} from './athleteMotion';
const lerp=(a:number,b:number,t:number)=>a+(b-a)*t;
export function sampleFrame(frames:readonly Frame[],tick:number):Frame{
 if(!frames.length)throw new Error('EMPTY_REPLAY');
 if(!Number.isFinite(tick))throw new Error('INVALID_TICK');
 if(tick<=frames[0].tick)return frames[0];
 const last=frames[frames.length-1];if(tick>=last.tick)return last;
 let lo=0,hi=frames.length-1;
 while(hi-lo>1){const mid=(hi+lo)>>1;if(frames[mid].tick<=tick)lo=mid;else hi=mid;}
 const a=frames[lo],b=frames[hi],t=(tick-a.tick)/(b.tick-a.tick);
 const players=a.players.map(p=>{
  const q=b.players.find(x=>x.id===p.id);if(!q)return p;
  return {...(t<.5?p:q),x:lerp(p.x,q.x,t),y:lerp(p.y,q.y,t),vx:lerp(p.vx,q.vx,t),vy:lerp(p.vy,q.vy,t),...((p.elevation!==undefined||q.elevation!==undefined)?{elevation:lerp(p.elevation??0,q.elevation??0,t)}:{})};
 });
 const holder=a.ball.holder===b.ball.holder?a.ball.holder:null;
 const carrier=holder?players.find(p=>p.id===holder):undefined;
 return {tick,players,ball:{x:carrier?.x??lerp(a.ball.x,b.ball.x,t),y:carrier?.y??lerp(a.ball.y,b.ball.y,t),holder,height:carrier?.elevation??lerp(a.ball.height??0,b.ball.height??0,t),flight:!holder&&(t<.5?a.ball.flight:b.ball.flight),loose:!holder&&(t<.5?a.ball.loose:b.ball.loose)}};
}

export type PresentationFrame=Frame&{spriteTimings?:SpriteTimings;contactProgress?:number;carrierDiveProgress?:number;missRecovery?:Record<string,{progress:number;angle:number}>};
export const TACKLE_TAIL_TICKS=6;
export function terminalTackle(frame:Frame|undefined){
 if(!frame)return undefined;
 const carrier=frame.players.find(p=>p.contactPose==='down'&&p.id===frame.ball.holder);
 const defender=carrier&&frame.players.find(p=>p.id===carrier.contactTarget&&p.contactTarget===carrier.id&&(p.contactPose==='tackle'||p.contactPose==='dive'));
 return carrier&&defender?{carrier,defender}:undefined;
}
const terminalForwardDive=(frame:Frame|undefined)=>frame?.players.find(p=>p.id===frame.ball.holder&&p.movePose==='forward-dive'&&p.contactPose==='down'&&!p.contactTarget);
export const TOUCHBACK_TAIL_TICKS=8;
export function presentationEnd(frames:readonly Frame[]|undefined,endReason?:SimEvent['kind']){
 const last=frames?.at(-1);
 const dive=terminalForwardDive(last);
 return last?last.tick+(endReason==='touchback'?TOUCHBACK_TAIL_TICKS:terminalTackle(last)?TACKLE_TAIL_TICKS:dive?Math.max(2,(dive.moveStart??last.tick)+FORWARD_DIVE_TICKS-last.tick+2):0):0;
}
export function samplePresentationFrame(frames:readonly Frame[],tick:number):PresentationFrame{
 const frame=sampleFrame(frames,tick),last=frames.at(-1)!;
 // Use the authoritative contact frame as the anchor. No gameplay positions,
 // ball holder, event timestamps or match clock are altered by this tail.
 if(tick>=last.tick&&terminalTackle(last))return {...last,contactProgress:Math.max(0,Math.min(1,(tick-last.tick)/TACKLE_TAIL_TICKS))};
 const dive=terminalForwardDive(last);
 if(tick>=last.tick&&dive)return {...last,carrierDiveProgress:Math.min(1,(tick-(dive.moveStart??last.tick))/FORWARD_DIVE_TICKS)};
 return {...frame,missRecovery:sampleMissRecovery(frames,frame),spriteTimings:sampleSpriteTimings(frames,frame)};
}

 // Presentation-only recovery after a missed dive. Stop on a new contact or ball gesture.
 // Scan only the recent replay window; do not extend play time or modify player positions.
 export function sampleMissRecovery(frames:readonly Frame[],frame:Frame){
 const result:NonNullable<PresentationFrame['missRecovery']>={};
 let hi=frames.length-1,lo=0;
 while(lo<hi){const mid=Math.ceil((lo+hi)/2);if(frames[mid].tick<=frame.tick)lo=mid;else hi=mid-1;}
 for(const p of frame.players){
  if(p.contactPose||p.ballPose&&frame.tick<(p.ballPoseUntil??0)||p.movePose&&frame.tick<(p.moveUntil??0))continue;
  for(let i=lo;i>=0&&frame.tick-frames[i].tick<=4;i--){
   const old=frames[i].players.find(q=>q.id===p.id);
   if(!old)break;
   if(old.contactPose==='dive-miss'){
    const target=frames[i].players.find(q=>q.id===old.contactTarget);
    if(target)result[p.id]={progress:Math.max(0,Math.min(1,(frame.tick-frames[i].tick)/4)),angle:Math.atan2(target.y-old.y,target.x-old.x)*180/Math.PI};
    break;
   }
   if(old.contactPose)break;
  }
 }
 return result;
}

// The selection screen must match the actual kickoff setup rather than the
// generic scrimmage formation. After a touchback the next-drive display is a
// new presentation frame, not a fabricated final replay position.
export function initialPresentationFrame(match:Match,spotBall=false):Frame{
 const kick=match.phase==='kickoff'||match.phase==='free-kick';
 // Step 59b: players line up in this snap's varied alignment (from the game state) during the reset.
 const players=(kick?kickoffFormation(match):snapFormation(match)).map(({rating:_,...p})=>p);
 return {tick:0,players,ball:kick||spotBall?{x:match.ball,y:FIELD_WIDTH/2,holder:null,flight:false}:{x:players[0].x,y:players[0].y,holder:players[0].id,flight:false}};
}
export function touchbackReadyField(settlement:Settlement|undefined,completed:boolean){
 if(!completed||settlement?.outcome!=='touchback'||settlement.match.phase!=='scrimmage')return null;
 return {frame:initialPresentationFrame(settlement.match,true),match:settlement.match};
}
