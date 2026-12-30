import {snapFormation,FIELD_WIDTH,FORWARD_DIVE_TICKS,type Frame,type SimEvent} from '../shared/simulation';
import type {Match,Settlement} from '../shared/football';
import {kickoffFormation} from '../shared/specialTeams';
import {PLANT} from './stageReplay';
import {direction} from '../shared/football';
import {sampleSpriteTimings,type SpriteTimings} from './athleteMotion';
import {alignQuarterbackRelease,quarterbackTimings,type QuarterbackTiming} from './quarterbackMotion';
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

export type PresentationFrame=Frame&{spriteTimings?:SpriteTimings;quarterbacks?:Record<string,QuarterbackTiming>;contactProgress?:number;carrierDiveProgress?:number;missRecovery?:Record<string,{progress:number;angle:number}>;/** Step 96: the scorer's touchdown celebration, 0→1. */celebration?:{id:string;progress:number}};
export const TACKLE_TAIL_TICKS=6;
export function terminalTackle(frame:Frame|undefined){
 if(!frame)return undefined;
 const carrier=frame.players.find(p=>p.contactPose==='down'&&p.id===frame.ball.holder);
 const defender=carrier&&frame.players.find(p=>p.id===carrier.contactTarget&&p.contactTarget===carrier.id&&(p.contactPose==='tackle'||p.contactPose==='dive'));
 return carrier&&defender?{carrier,defender}:undefined;
}
const terminalForwardDive=(frame:Frame|undefined)=>frame?.players.find(p=>p.id===frame.ball.holder&&p.movePose==='forward-dive'&&p.contactPose==='down'&&!p.contactTarget);
export const TOUCHBACK_TAIL_TICKS=8;
/**
 * Step 96 (P03 animation states): after a touchdown the scorer celebrates in the end zone for CELEBRATION_TICKS —
 * ball raised overhead, two hops — before the teams reset for the try. Presentation only: positions, holder, clock and
 * result are the replay's. Not after a scoring dive (the scorer is on the ground).
 */
export const CELEBRATION_TICKS=14;
const celebrant=(frame:Frame|undefined,touchdown:boolean)=>{
 if(!touchdown||!frame||terminalForwardDive(frame))return undefined;
 const p=frame.players.find(q=>q.id===frame.ball.holder);
 return p&&!p.contactPose&&!p.cheer?p:undefined; // staged replays carry their own celebration (celebrate.ts)
};
export function presentationEnd(frames:readonly Frame[]|undefined,endReason?:SimEvent['kind']){
 const last=frames?.at(-1);
 const dive=terminalForwardDive(last);
 return last?last.tick+(endReason==='touchback'?TOUCHBACK_TAIL_TICKS:terminalTackle(last)?TACKLE_TAIL_TICKS:dive?Math.max(2,(dive.moveStart??last.tick)+FORWARD_DIVE_TICKS-last.tick+2):celebrant(last,endReason==='touchdown')?CELEBRATION_TICKS:0):0;
}
export function samplePresentationFrame(frames:readonly Frame[],tick:number,events?:readonly SimEvent[]):PresentationFrame{
 const frame=sampleFrame(frames,tick),last=frames.at(-1)!;
 // Use the authoritative contact frame as the anchor. No gameplay positions,
 // ball holder, event timestamps or match clock are altered by this tail.
 if(tick>=last.tick&&terminalTackle(last))return {...last,contactProgress:Math.max(0,Math.min(1,(tick-last.tick)/TACKLE_TAIL_TICKS))};
 const dive=terminalForwardDive(last);
 if(tick>=last.tick&&dive)return {...last,carrierDiveProgress:Math.min(1,(tick-(dive.moveStart??last.tick))/FORWARD_DIVE_TICKS)};
 const scorer=tick>=last.tick?celebrant(last,!!events?.some(e=>e.kind==='touchdown')):undefined;
 if(scorer)return {...last,players:last.players.map(p=>p.id===scorer.id?{...p,vx:0,vy:0}:p),celebration:{id:scorer.id,progress:Math.min(1,(tick-last.tick)/CELEBRATION_TICKS)}};
 const aligned=alignQuarterbackRelease(frames,frame,tick,events);
 const display=snapFlight(frames,tick,{...aligned,missRecovery:sampleMissRecovery(frames,frame),spriteTimings:sampleSpriteTimings(frames,frame)});
 return {...display,quarterbacks:quarterbackTimings(frames,display,events,SNAP_TICKS)};
}

/**
 * Owner report 2026-12-21 (the QB already had the ball at the hike): before the snap the ball rests on the ground in
 * front of the center; for the first SNAP_TICKS of the play it travels from there to whoever takes the snap (QB, back
 * in a direct snap, punter or holder). Presentation only — the replay's ball holder and timings are unchanged.
 */
export const SNAP_TICKS=3;
function snapper(f:Frame){
 const holder=f.players.find(p=>p.id===f.ball.holder);if(!holder)return null;
 const line=f.players.filter(p=>p.team===holder.team&&p.role==='OL');if(!line.length)return null;
 const others=f.players.filter(p=>p.team!==holder.team);
 const dir=Math.sign(others.reduce((a,p)=>a+p.x,0)/Math.max(1,others.length)-line.reduce((a,p)=>a+p.x,0)/line.length)||1;
 // Step 130: a place kicker waits to the side; the center is the one in front of the ball's spot.
 const mid=holder.role==='K'?f.ball.y:holder.y,c=line.reduce((a,b)=>Math.abs(a.y-mid)<=Math.abs(b.y-mid)?a:b);
 return {holder,spot:{x:c.x+dir*.55,y:c.y},dir};
}
/** The frame with the ball on the ground in front of the center (pre-snap), when someone is set to take a snap. */
export function ballAtTheSnap(f:Frame):Frame{
 const s=snapper(f);if(!s)return f;
 return {...f,ball:{...f.ball,x:s.spot.x,y:s.spot.y,holder:null,flight:false,height:0}};
}
function snapFlight(frames:readonly Frame[],tick:number,frame:PresentationFrame):PresentationFrame{
 const first=frames[0];if(!first||first.tick!==0||tick>=SNAP_TICKS||tick<0)return frame;
 const s=snapper(first);if(!s)return frame;
 const place=s.holder.role==='K';// snapped to the spot of the kick, not to the kicker
 if(!place&&frame.ball.holder!==first.ball.holder)return frame;
 const to=place?first.ball:frame.players.find(p=>p.id===first.ball.holder)??s.holder,u=Math.max(0,tick)/SNAP_TICKS;
 // A snap is a low, flat spiral — not a lob: drawn at the resting ball's size (owner report: it looked high in the air).
 return {...frame,ball:{...frame.ball,holder:null,flight:false,x:s.spot.x+(to.x-s.spot.x)*u,y:s.spot.y+(to.y-s.spot.y)*u,height:0}};
}

 // Presentation-only recovery after a missed dive. Stop on a new contact or ball gesture.
 // Scan only the recent replay window; do not extend play time or modify player positions.
 export function sampleMissRecovery(frames:readonly Frame[],frame:Frame){
 const result:NonNullable<PresentationFrame['missRecovery']>={};
 let hi=frames.length-1,lo=0;
 while(lo<hi){const mid=Math.ceil((lo+hi)/2);if(frames[mid].tick<=frame.tick)lo=mid;else hi=mid-1;}
 for(const p of frame.players){
  // Step 139: he lies there, then pushes himself up, for as long as the match keeps him on the ground.
  if(p.downUntil!==undefined&&p.downStart!==undefined&&!p.contactPose&&!(p.ballPose&&frame.tick<(p.ballPoseUntil??0))){
   const g=(frame.tick-p.downStart)/Math.max(1,p.downUntil-p.downStart);result[p.id]={progress:Math.max(0,Math.min(1,(g-.5)/.5))*.54,angle:p.downAngle??0};continue;
  }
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
 if(kick){const k=players[0];k.x-=direction(k.team)*PLANT;}// Step 130: he stands behind the ball on the tee, not on it
 // Owner report 2026-12-21: set for the snap, the ball rests in front of the center, not in the QB's hands.
 const frame:Frame={tick:0,players,ball:kick||spotBall?{x:match.ball,y:FIELD_WIDTH/2,holder:null,flight:false}:{x:players[0].x,y:players[0].y,holder:players[0].id,flight:false}};
 return kick||spotBall?frame:ballAtTheSnap(frame);
}
export function touchbackReadyField(settlement:Settlement|undefined,completed:boolean){
 if(!completed||settlement?.outcome!=='touchback'||settlement.match.phase!=='scrimmage')return null;
 return {frame:initialPresentationFrame(settlement.match,true),match:settlement.match};
}
