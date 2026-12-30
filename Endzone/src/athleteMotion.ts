import type {Frame} from '../shared/simulation';
import {AI_SKIN_TONES} from '../shared/aiIdentity';

export type SpriteTiming={contactAge?:number;catchAt?:number;catchAngle?:number;gaitDistance?:number};
export type SpriteTimings=Record<string,SpriteTiming>;
export type XY={x:number;y:number};
export type ArmPose={shoulder:XY;elbow:XY;hand:XY};
export type LegPose={hip:XY;knee:XY;foot:XY};
const clamp=(n:number,a=0,b=1)=>Math.max(a,Math.min(b,n));
const lerp=(a:number,b:number,t:number)=>a+(b-a)*t;
const smooth=(t:number)=>t*t*(3-2*t);
const xy=(x:number,y:number):XY=>({x,y});
export function skinForPlayer(id:string,team:string,selected?:string){
 if(selected)return selected;
 // Appearance is stable, varied and independent of names, roles and ratings.
 let hash=0;for(const ch of team+':'+id)hash=(Math.imul(hash,31)+ch.charCodeAt(0))|0;
 return AI_SKIN_TONES[(hash>>>0)%AI_SKIN_TONES.length];
}
const distances=new WeakMap<readonly Frame[],Map<string,number>[]>();
function replayDistances(frames:readonly Frame[]){
 let table=distances.get(frames);if(table)return table;
 table=[];let previous=new Map<string,XY>(),distance=new Map<string,number>();
 for(const frame of frames){
  const next=new Map<string,number>(),positions=new Map<string,XY>();
  for(const p of frame.players){
   const last=previous.get(p.id);
   next.set(p.id,(distance.get(p.id)??0)+(last?Math.hypot(p.x-last.x,p.y-last.y):0));
   positions.set(p.id,p);
  }
  table.push(next);previous=positions;distance=next;
 }
 distances.set(frames,table);return table;
}
const isEngagement=(p:Frame['players'][number])=>p.contactPose==='block'||p.contactPose==='blocked'||p.contactPose==='shed';
export function sampleSpriteTimings(frames:readonly Frame[],frame:Frame):SpriteTimings{
 const result:SpriteTimings={};
 if(!frames.length)return result;
 let lo=0,hi=frames.length-1;
 while(lo<hi){const mid=Math.ceil((lo+hi)/2);if(frames[mid].tick<=frame.tick)lo=mid;else hi=mid-1;}
 const paths=replayDistances(frames),next=Math.min(frames.length-1,lo+1);
 const fraction=clamp((frame.tick-frames[lo].tick)/Math.max(1,frames[next].tick-frames[lo].tick));
 // Locate the real start of contact; a new opponent or shed starts a new clip.
 for(const p of frame.players){
  const traveled=paths[lo].get(p.id)??0;
  result[p.id]={gaitDistance:lerp(traveled,paths[next].get(p.id)??traveled,fraction)};
  if(isEngagement(p)){
   let start=frame.tick;
   for(let i=lo;i>=0&&frame.tick-frames[i].tick<=48;i--){
    const q=frames[i].players.find(x=>x.id===p.id);
    if(!q||q.contactPose!==p.contactPose||(p.contactPose!=='shed'&&q.contactTarget!==p.contactTarget))break;
    start=frames[i].tick;
   }
   result[p.id]={...result[p.id],contactAge:Math.max(0,frame.tick-start)};
  }
  // The replay knows the actual catch result. Anticipate only a verified
  // diving catch, never award possession or alter ball/player coordinates.
  if(p.ballPose==='dive-catch'&&p.ballPoseUntil!==undefined){
   result[p.id]={...result[p.id],catchAt:p.ballPoseUntil-6,catchAngle:p.ballPoseAngle};
  }
 }
 if(frame.ball.flight&&!frame.ball.holder){
  for(let i=lo+1;i<frames.length&&frames[i].tick-frame.tick<=3;i++){
   const f=frames[i],receiver=f.players.find(p=>p.id===f.ball.holder&&p.ballPose==='dive-catch');
   if(receiver&&receiver.ballPoseUntil!==undefined){
    const at=receiver.ballPoseUntil-6;
    if(at>=frame.tick&&at-frame.tick<=3){
     result[receiver.id]={...result[receiver.id],catchAt:at,catchAngle:receiver.ballPoseAngle};
    }
    break;
   }
  }
 }
 return result;
}
/** Continuous pose interpolation uses replay ticks, never wall time. */
export function runLimbs(phase:number,stride:number,carrier=false){
 const wave=Math.sin(phase)*clamp(stride);
 const arms:ArmPose[]=([-1,1] as const).map(side=>{
  const s=side*wave,ballArm=carrier&&side===1;
  return {shoulder:xy(-.11,side*.67),elbow:xy(ballArm?-.13:-.24+s*.28,side*(.96-.08*Math.abs(s))),hand:xy(ballArm?.37:.26+s*.64,side*(ballArm?.56:.81-.08*s))};
 });
 const legs:LegPose[]=([-1,1] as const).map(side=>{
  const s=side*wave;
  return {hip:xy(-.3,side*.26),knee:xy(-.29-s*.36,side*.29),foot:xy(-.16-s*.87,side*.31)};
 });
 return {arms,legs};
}
/** Blocker's motion begins at contact and follows a smooth push/reload cycle. */
export function blockLimbs(age:number,blocked:boolean){
 const engage=smooth(clamp(age/2.2)),pulse=Math.sin(Math.max(0,age-2.2)*.85);
 const reach=lerp(.32,blocked?.83:1.15,engage)+pulse*.09*engage;
 const arms:ArmPose[]=([-1,1] as const).map(side=>({shoulder:xy(-.1,side*.7),elbow:xy(.12+engage*.29,side*(.89+.06*pulse)),hand:xy(reach+side*pulse*.055,side*(.60+.04*side*pulse))}));
 const legs:LegPose[]=([-1,1] as const).map(side=>({hip:xy(-.3,side*.27),knee:xy(-.48,side*.35),foot:xy(-.67+side*pulse*.12,side*.39)}));
 return {arms,legs};
}
/** A defender swats, chambers, swims over, then brings the arm back. */
export function swimLimbs(age:number,side:number){
 const keys=[
  [[.66,-.63],[.62,.63],0],
  [[.25,-1.10],[.35,.88],-9],
  [[-.02,-1.13],[.82,1.06],-15],
  [[-.19,-.82],[1.25,.42],-22],
  [[.14,-.80],[1.08,-.14],-15],
  [[.62,-.75],[.48,.68],0],
  [[.48,-.78],[.16,.85],0]
 ] as const;
 const f=clamp(age/6.5)* (keys.length-1),i=Math.min(keys.length-2,Math.floor(f)),t=smooth(f-i);
 const a=keys[i],b=keys[i+1],hands=[xy(lerp(a[0][0],b[0][0],t),lerp(a[0][1],b[0][1],t)*side),xy(lerp(a[1][0],b[1][0],t),lerp(a[1][1],b[1][1],t)*side)];
 const arms:ArmPose[]=hands.map((hand,j)=>{const sign=(j===0?-1:1)*side;return {shoulder:xy(-.12,sign*.67),elbow:xy(lerp(-.22,hand.x,.49),sign*(.92+Math.abs(hand.y)*.08)),hand};});
 return {arms,legs:runLimbs(age*.85, .55).legs,turn:lerp(a[2],b[2],t)*side};
}
/** Presentation of an actual simulated catch, in ticks relative to the catch. */
export function diveCatchPose(relative:number){
 const launch=smooth(clamp((relative+3)/3));
 const land=smooth(clamp((relative-.8)/3.3));
 const getUp=smooth(clamp((relative-4.4)/1.6));
 const reach=lerp(lerp(.32,1.66,launch)*(1-land*.53),.36,getUp);
 const horizontal=launch*(1-land*.13)*(1-getUp);
 const scale=1+.06*Math.sin(Math.PI*launch)-.13*land*(1-getUp);
 const lift=.28*Math.sin(Math.PI*clamp((relative+3)/5));
 return {horizontal,reach,scale,lift,land};
}

/** Forward dive with the ball secured on one side, separate from a two-handed catch. */
export function carrierDivePose(progress:number,grounded=false,getUp=0){
 const launch=smooth(clamp(progress/.58)),land=grounded?1:smooth(clamp((progress-.62)/.38)),rise=smooth(clamp(getUp));
 const horizontal=(grounded?1:launch)*(1-rise);
 const scale=1+.045*Math.sin(Math.PI*launch)*(1-land)-.13*land*(1-rise);
 const shoulderX=lerp(-.10,.56,horizontal),hipX=lerp(-.36,-.77,horizontal);
 const arms:ArmPose[]=[-1,1].map(side=>{
  const secured=side===1;
  return {shoulder:xy(shoulderX-.12,side*.68),elbow:xy(lerp(-.19,shoulderX+.18,horizontal),side*lerp(.93,.74,horizontal)),hand:xy(secured?lerp(.37,.91,horizontal):lerp(.32,1.55-.31*land,horizontal),secured?.45:lerp(-.81,-.44,horizontal))};
 });
 const legs:LegPose[]=[-1,1].map(side=>({hip:xy(hipX,side*.26),knee:xy(hipX-.18-.30*horizontal,side*(.29+.13*land*horizontal)),foot:xy(hipX-.12-.73*horizontal,side*(.31+.13*land*horizontal))}));
 return {arms,legs,horizontal,scale,shoulderX,hipX,head:xy(shoulderX+.21+.22*horizontal,0)};
}

/**
 * Owner report 2026-12-21 (the QB spun a full turn in place every play): facing for a moving player. Someone moving
 * backward at up to backpedal speed (6 yd/s) — a QB on his drop, a defensive back in coverage — faces forward
 * (`forward` = +1/-1, the way his team attacks) with a slight lean toward his sideways drift, instead of turning his
 * back to the play. Ball carriers other than the QB face where they run. Degrees; null when standing still.
 */
/** Step 140: `look` is where the ball is. Only a man backing away from a ball in front of him backpedals (a cornerback
 * dropping off his receiver); anyone running after a ball behind him turns and runs. Before, everyone slower than 6 yd/s
 * who moved toward his own goal was drawn running backwards, even while chasing the carrier. */
export const BACKPEDAL_SPEED=4.5;
export function facingAngle(p:{vx:number;vy:number;role:string;x?:number;y?:number},forward:number,carrier:boolean,look?:{x:number;y:number}):number|null{
 if(Math.abs(p.vx)+Math.abs(p.vy)<=.1)return null;
 const backward=p.vx*forward<0,speed=Math.hypot(p.vx,p.vy);
 const passer=p.role==='QB'&&(carrier||!look),chasing=!!look&&!passer&&p.x!==undefined&&p.y!==undefined&&((look.x-p.x)*forward<=.5||(look.x-p.x)*p.vx+(look.y-p.y)*p.vy>0);
 if(backward&&!chasing&&speed<=(passer?6:BACKPEDAL_SPEED)&&(p.role==='QB'||!carrier))return Math.atan2(p.vy*.5,forward*Math.abs(p.vx))*180/Math.PI;
 return Math.atan2(p.vy,p.vx)*180/Math.PI;
}
