import type {Frame,SimEvent} from '../shared/simulation';
import type {ArmPose,LegPose,XY} from './athleteMotion';

const clamp=(n:number,min=0,max=1)=>Math.max(min,Math.min(max,n));
const mix=(a:number,b:number,t:number)=>a+(b-a)*t;
const smooth=(t:number)=>t*t*(3-2*t);
const xy=(x:number,y:number):XY=>({x,y});
const mixPoint=(a:XY,b:XY,t:number)=>xy(mix(a.x,b.x,t),mix(a.y,b.y,t));
const delta=(a:number,b:number)=>((b-a+540)%360)-180;

export const QB_WINDUP_TICKS=3,QB_FOLLOW_TICKS=6;
export type QuarterbackTiming={kind:'snap'|'pocket'}|{kind:'pass';release:number;angle:number};
type QBPose={stage:string;arms:ArmPose[];legs:LegPose[];turn:number;headRotation:number;head:XY;ball:XY;ballAngle:number};
type PassClip={id:string;release:number;angle:number};
const clips=new WeakMap<readonly Frame[],{events:readonly SimEvent[];passes:PassClip[]}>();
function passClips(frames:readonly Frame[],events:readonly SimEvent[]){
 const cached=clips.get(frames);if(cached?.events===events)return cached.passes;
 const passes:PassClip[]=[];
 for(const e of events){
  // A pump fake is intentionally excluded. Only a real forward pass starts
  // the throwing clip. Backwards trick-play tosses retain their own gesture.
  if(e.kind!=='throw'||!e.player)continue;
  const f=frames.find(f=>f.tick>=e.tick&&f.tick<e.tick+3&&f.players.some(p=>p.id===e.player&&p.role==='QB'&&p.ballPose==='throw'&&p.ballPoseUntil===e.tick+6));
  const q=f?.players.find(p=>p.id===e.player);
  if(q&&q.ballPoseAngle!==undefined&&Number.isFinite(q.ballPoseAngle))passes.push({id:q.id,release:e.tick,angle:q.ballPoseAngle});
 }
 clips.set(frames,{events,passes});return passes;
}
const noEvents:readonly SimEvent[]=[];
/** Sampling is deterministic and uses the authoritative release tick, not time spent watching. */
export function quarterbackTimings(frames:readonly Frame[],frame:Frame,events:readonly SimEvent[]=noEvents,snapTicks=3){
 const out:Record<string,QuarterbackTiming>={};
 const passes=passClips(frames,events),first=frames[0],tick=frame.tick;
 for(const p of frame.players){
  if(p.role!=='QB'||p.contactPose||p.movePose&&tick<(p.moveUntil??0))continue;
  const pass=passes.find(c=>c.id===p.id&&tick>=c.release-QB_WINDUP_TICKS&&tick<c.release+QB_FOLLOW_TICKS);
  if(pass&&(tick>=pass.release||frame.ball.holder===p.id)){out[p.id]={kind:'pass',release:pass.release,angle:pass.angle};continue;}
  if(first?.tick===0&&first.ball.holder===p.id&&tick>=0&&tick<snapTicks&&!frame.ball.holder){out[p.id]={kind:'snap'};continue;}
  const runner=events.some(e=>e.player===p.id&&e.tick<=tick&&['option-keep','scramble','fake-kick-run','recovery','interception'].includes(e.kind));
  if(frame.ball.holder===p.id&&!runner&&tick>=0)out[p.id]={kind:'pocket'};
 }
 return out;
}
/** Keep the display ball held until the verified release, even between sparse replay frames.
 * Raw sampleFrame and simulation frames are never mutated. */
export function alignQuarterbackRelease(frames:readonly Frame[],frame:Frame,tick:number,events:readonly SimEvent[]=noEvents):Frame{
 const clip=passClips(frames,events).find(c=>Math.abs(tick-c.release)<2);
 if(!clip)return frame;
 const index=frames.findIndex(f=>f.tick>=clip.release);
 const before=frames[index-1],after=frames[index];
 if(!before||!after||before.ball.holder!==clip.id||after.ball.holder||!after.ball.flight||tick<before.tick||tick>after.tick)return frame;
 const p=frame.players.find(p=>p.id===clip.id);
 if(!p)return frame;
 if(tick<clip.release)return {...frame,ball:{x:p.x,y:p.y,holder:p.id,flight:false,height:p.elevation??0}};
 return {...frame,ball:{...frame.ball,holder:null,flight:true}};
}

/** Compact two-handed stance and actual distance-driven steps: short drop,
 * directional lateral shuffle, climb in the pocket, or planted read. */
export function quarterbackPocketPose(vx:number,vy:number,forward:number,gaitDistance:number,snap=false):QBPose{
 const f=vx*forward,l=vy*forward,speed=Math.hypot(vx,vy);
 const stride=clamp((speed-.12)/4.8),wave=Math.sin(gaitDistance/1.65*Math.PI*2)*stride;
 const sideWeight=clamp(Math.abs(l)/(Math.abs(f)+Math.abs(l)+.01));
 const stage=snap?'receive-snap':speed<.24?'set':sideWeight>.60?'shuffle':f<-.12?'dropback':'step-up';
 const feet:LegPose[]=[-1,1].map(side=>{
  const s=side*wave,stagger=side===-1?.22:-.19;
  const footX=-.36+stagger+(sideWeight<.95?s*.64*(1-sideWeight):0);
  const footY=side*(.38+.16*sideWeight)+Math.sign(l)*s*.42*sideWeight;
  return {hip:xy(-.36,side*.25),knee:xy(mix(-.36,footX,.55)-.08,mix(side*.28,footY,.56)),foot:xy(footX,footY)};
 });
 const lean=clamp(l*2,-12,12);
 const grip=snap?.76:.68;
 const arms:ArmPose[]=[-1,1].map(side=>({shoulder:xy(-.17,side*.65),elbow:xy(.07,side*.81),hand:xy(grip,side*(snap?.24:.20))}));
 return {stage,arms,legs:feet,turn:(forward===1?0:180)+lean,headRotation:-lean,head:xy(.12,0),ball:xy(grip+.04,0),ballAngle:90};
}

// x faces the intended receiver, y is right/left in the athlete's overhead
// coordinate system. A planted lead foot and rotating shoulders lead the
// throwing elbow, then the forearm, wrist and across-body follow-through.
type Key={t:number;coil:number;hands:[XY,XY];elbows:[XY,XY];feet:[XY,XY];ballAngle:number};
const keys:Key[]=[
 {t:-3,coil:0,hands:[xy(.68,-.20),xy(.68,.20)],elbows:[xy(.07,-.81),xy(.07,.81)],feet:[xy(-.14,-.38),xy(-.55,.38)],ballAngle:90},
 {t:-1.6,coil:30,hands:[xy(.72,-.39),xy(.01,.64)],elbows:[xy(.13,-.75),xy(-.45,.89)],feet:[xy(.16,-.46),xy(-.77,.48)],ballAngle:48},
 {t:-.65,coil:44,hands:[xy(.67,-.48),xy(-.29,.34)],elbows:[xy(.14,-.77),xy(-.53,.92)],feet:[xy(.30,-.49),xy(-.71,.51)],ballAngle:12},
 {t:0,coil:0,hands:[xy(.23,-.48),xy(1.38,.18)],elbows:[xy(.05,-.74),xy(.52,.71)],feet:[xy(.38,-.47),xy(-.62,.46)],ballAngle:0},
 {t:1.7,coil:-23,hands:[xy(.13,-.47),xy(1.01,-.48)],elbows:[xy(-.03,-.76),xy(.46,.62)],feet:[xy(.31,-.44),xy(-.44,.39)],ballAngle:0},
 {t:3.5,coil:-12,hands:[xy(.29,-.63),xy(.39,-.24)],elbows:[xy(-.12,-.79),xy(.04,.68)],feet:[xy(.05,-.40),xy(-.36,.40)],ballAngle:0},
 {t:6,coil:0,hands:[xy(.26,-.81),xy(.26,.81)],elbows:[xy(-.24,-.96),xy(-.24,.96)],feet:[xy(-.16,-.31),xy(-.16,.31)],ballAngle:0}
];
export function quarterbackThrowPose(relative:number,aim:number,forward:number,pocket:QBPose,recovery?:Pick<QBPose,'arms'|'legs'|'turn'|'head'>):QBPose{
 const t=clamp(relative,-QB_WINDUP_TICKS,QB_FOLLOW_TICKS);
 const next=keys.findIndex(k=>k.t>t),i=next<0?keys.length-2:Math.max(0,next-1);
 const start=keys[i],end=keys[i+1];
 const u=smooth(clamp((t-start.t)/(end.t-start.t)));
 const coil=mix(start.coil,end.coil,u);
 const prepare=smooth(clamp((t+QB_WINDUP_TICKS)/1.2));
 const settle=smooth(clamp((t-4.5)/1.5));
 const aimTurn=(forward===1?0:180)+delta(forward===1?0:180,aim)*smooth(clamp((t+QB_WINDUP_TICKS)/QB_WINDUP_TICKS));
 const arms:ArmPose[]=[-1,1].map((side,j)=>({shoulder:xy(-.17,side*.65),elbow:mixPoint(pocket.arms[j].elbow,mixPoint(start.elbows[j],end.elbows[j],u),prepare),hand:mixPoint(pocket.arms[j].hand,mixPoint(start.hands[j],end.hands[j],u),prepare)}));
 const legs:LegPose[]=[-1,1].map((side,j)=>{
  const foot=mixPoint(pocket.legs[j].foot,mixPoint(start.feet[j],end.feet[j],u),prepare);
  return {hip:xy(-.36,side*.25),knee:xy(mix(-.36,foot.x,.56)-.07,mix(side*.28,foot.y,.58)),foot};
 });
 const turn=pocket.turn+delta(pocket.turn,aimTurn+coil)*prepare;
 const stage=t<-.65?'load':t<=.25?'release':'follow-through';
 // Ease back into the existing locomotion cycle so follow-through doesn't
 // snap to another silhouette when the recorded throw gesture expires.
 const aOut=recovery?arms.map((arm,j)=>({shoulder:mixPoint(arm.shoulder,recovery.arms[j].shoulder,settle),elbow:mixPoint(arm.elbow,recovery.arms[j].elbow,settle),hand:mixPoint(arm.hand,recovery.arms[j].hand,settle)})):arms;
 const lOut=recovery?legs.map((leg,j)=>({hip:mixPoint(leg.hip,recovery.legs[j].hip,settle),knee:mixPoint(leg.knee,recovery.legs[j].knee,settle),foot:mixPoint(leg.foot,recovery.legs[j].foot,settle)})):legs;
 return {stage,arms:aOut,legs:lOut,turn:turn+delta(turn,recovery?.turn??pocket.turn)*settle,headRotation:-coil*(1-settle),head:mixPoint(xy(.12,0),recovery?.head??xy(.12,0),settle),ball:mixPoint(pocket.ball,arms[1].hand,prepare),ballAngle:mix(pocket.ballAngle,mix(start.ballAngle,end.ballAngle,u),prepare)};
}
/** Start the drawn flight at the releasing hand, then blend immediately to
 * the ordinary authoritative ball path. Only rendering uses this coordinate. */
export function quarterbackReleasePoint(p:XY,pose:QBPose):XY{
 const angle=pose.turn*Math.PI/180;
 return xy(p.x+pose.arms[1].hand.x*Math.cos(angle)-pose.arms[1].hand.y*Math.sin(angle),p.y+pose.arms[1].hand.x*Math.sin(angle)+pose.arms[1].hand.y*Math.cos(angle));
}
