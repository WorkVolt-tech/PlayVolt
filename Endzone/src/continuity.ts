import type {Frame} from '../shared/simulation';
import {spreadWalks} from './spacing';
// Continuous on-field action between plays (presentation only).
// After the whistle, players get up, the offense huddles when it keeps the ball, and both teams
// jog to the next pre-snap alignment, so the next snap starts exactly where they stand. Nothing
// here changes play results, the match clock, events or server state: it only interpolates from
// the authoritative final frame to the authoritative next formation frame.
export const RESET_JOG_YPS=6.5;          // jog speed in yards per second (presentation pace)
export const RESET_MIN_SECONDS=1.4,RESET_MAX_SECONDS=4.2;
export const GETUP_SECONDS=.5,HUDDLE_HOLD_SECONDS=.7,HUDDLE_DEPTH=9.7,HUDDLE_RADIUS=4.1; // Step 130: 11 bodies drawn about 2.1 yd wide need r ≥ 3.8 (they overlapped at 3)
/** Owner feedback 2026-12-21: the defense huddles too, a few yards beyond the ball. */
/** Step 132: the opening toward the line where the play caller stands, and how far he stands from the middle. */
export const HUDDLE_OPENING=1.5,CALLER_STEP=1.7;
export const DEFENSE_HUDDLE_DEPTH=8.5,DEFENSE_HUDDLE_RADIUS=4.1; // centers moved back by the added radius: same gap to the line as before
type P=Frame['players'][number];
type Leg={x0:number;y0:number;x1:number;y1:number;start:number;end:number};
type Plan={id:string;legs:Leg[];getUpUntil:number;base:P};
export type ResetPlan={duration:number;from:Frame;to:Frame;plans:Plan[];huddle:{x:number;y:number}|null;ballSpotBy:number;/** Step 130: detours around the others, every `step` seconds. */around:{step:number;by:Map<string,{x:number[];y:number[]}>}};
/** A huddle's middle: it may reach into the end zone, never off the field. */
const huddleX=(x:number)=>Math.max(HUDDLE_RADIUS-9,Math.min(109-HUDDLE_RADIUS,x));
const smooth=(t:number)=>t<=0?0:t>=1?1:t*t*(3-2*t);
const dsmooth=(t:number)=>t<=0||t>=1?0:6*t*(1-t);
const hash=(s:string)=>{let h=2166136261;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619);}return h>>>0;};
const dist=(ax:number,ay:number,bx:number,by:number)=>Math.hypot(bx-ax,by-ay);
/** Offense = team of the player holding the ball at the next formation (the snapper). */
// The ball holder's team, or — with the ball set in front of the center (no holder) — the team with an offensive line.
function offenseOf(to:Frame){const h=to.ball.holder?to.players.find(p=>p.id===to.ball.holder):undefined;return h?.team??to.players.find(p=>p.role==='OL')?.team;}
/**
 * Owner report 2026-12-21 (after an interception players walked to the wrong side, then changed uniforms): ids are
 * slots (O1 = the offense's QB), so after a change of possession the same id belongs to the other team. Pair every
 * player with a target of the same team — same position first, nearest first — and relabel him to that target's id.
 */
export function matchToTargets(from:Frame,to:Frame):Frame{
 if(from.players.every(p=>to.players.find(q=>q.id===p.id)?.team===p.team))return from;
 const rename=new Map<string,string>(),taken=new Set<string>();
 for(const team of new Set(from.players.map(p=>p.team))){
  const mine=from.players.filter(p=>p.team===team),targets=to.players.filter(q=>q.team===team);
  for(const sameRole of [true,false]){
   const pairs:[number,string,string][]=[];
   for(const p of mine)if(!rename.has(p.id))for(const q of targets)if(!taken.has(q.id)&&(!sameRole||q.role===p.role))pairs.push([dist(p.x,p.y,q.x,q.y),p.id,q.id]);
   pairs.sort((a,b)=>a[0]-b[0]||a[1].localeCompare(b[1])||a[2].localeCompare(b[2]));
   for(const [,pid,qid] of pairs)if(!rename.has(pid)&&!taken.has(qid)){rename.set(pid,qid);taken.add(qid);}
  }
 }
 const id=(x:string)=>rename.get(x)??x;
 return {...from,players:from.players.map(p=>({...p,id:id(p.id)})),ball:{...from.ball,holder:from.ball.holder?id(from.ball.holder):from.ball.holder}};
}
/**
 * Step 126: a formation between plays knows positions, not athletes, so it has no gear or skin tone. The men walking
 * there keep their own look (it used to change in the huddle and again at the next snap).
 */
function keepLooks(from:Frame,to:Frame):Frame{
 const looks=new Map(from.players.map(p=>[p.id,p]));
 return {...to,players:to.players.map(q=>{const p=looks.get(q.id);return q.appearance||!p?.appearance||p.team!==q.team?q:{...q,appearance:p.appearance};})};
}
export function planReset(from:Frame,to:Frame,opts:{huddle:boolean;minSeconds?:number;maxSeconds?:number;getUp?:boolean}):ResetPlan{
 from=matchToTargets(from,to);
 to=keepLooks(from,to);
 const MINS=opts.minSeconds??RESET_MIN_SECONDS,MAXS=opts.maxSeconds??RESET_MAX_SECONDS;
 const offense=offenseOf(to);
 let huddle:ResetPlan['huddle']=null;
 if(opts.huddle&&offense){
  // Forward = toward the defense. The offense's front line marks the line of scrimmage
  // (the ball itself may already be in the quarterback's hands, behind the line).
  const off=to.players.filter(p=>p.team===offense),def=to.players.filter(p=>p.team!==offense);
  const mean=(ps:typeof off)=>ps.reduce((s,p)=>s+p.x,0)/Math.max(1,ps.length);
  const dir=Math.sign(mean(def)-mean(off))||1;
  const los=dir>0?Math.max(...off.map(p=>p.x)):Math.min(...off.map(p=>p.x));
  huddle={x:huddleX(los-dir*HUDDLE_DEPTH),y:to.ball.y};
 }
 const target=new Map(to.players.map(p=>[p.id,p]));
 const offenseIds=huddle?to.players.filter(p=>p.team===offense).map(p=>p.id):[];
 // First pass at jog speed to find the natural duration; then scale to stay within bounds.
 const raw=from.players.map(p=>{
  const t=target.get(p.id)??p,down=(opts.getUp??true)&&(p.contactPose==='down'||p.downUntil!==undefined),delay=(hash(p.id)%7)*.04+(down?GETUP_SECONDS:0);
  const ring=offenseIds.indexOf(p.id);
  if(huddle&&ring>=0){
   const a=(ring/offenseIds.length)*Math.PI*2,hx=huddle.x+Math.cos(a)*HUDDLE_RADIUS,hy=huddle.y+Math.sin(a)*HUDDLE_RADIUS;
   return {p,t,delay,down,legs:[[p.x,p.y,hx,hy],[hx,hy,t.x,t.y]] as [number,number,number,number][]};
  }
  return {p,t,delay,down,legs:[[p.x,p.y,t.x,t.y]] as [number,number,number,number][]};
 });
 const natural=Math.max(0,...raw.map(r=>r.delay+r.legs.reduce((s,l)=>s+dist(...l),0)/RESET_JOG_YPS))+(huddle?HUDDLE_HOLD_SECONDS:0);
 const duration=Math.max(MINS,Math.min(MAXS,natural));
 const scale=natural>MAXS?MAXS/natural:1;
 // With a huddle, everyone reaches it by the same moment, holds, then breaks together.
 const arrive=huddle?Math.max(...raw.filter(r=>r.legs.length===2).map(r=>(r.delay+dist(...r.legs[0])/RESET_JOG_YPS)*scale)):0;
 const breakAt=huddle?arrive+HUDDLE_HOLD_SECONDS*scale:0;
 const plans:Plan[]=raw.map(r=>{
  const delay=r.delay*scale;
  if(r.legs.length===2){
   const l0=r.legs[0],l1=r.legs[1],d1=dist(...l1)/RESET_JOG_YPS*scale;
   return {id:r.p.id,base:r.t,getUpUntil:r.down?GETUP_SECONDS*scale:0,legs:[
    {x0:l0[0],y0:l0[1],x1:l0[2],y1:l0[3],start:delay,end:Math.max(delay+.05,arrive)},
    {x0:l1[0],y0:l1[1],x1:l1[2],y1:l1[3],start:breakAt,end:Math.min(duration,Math.max(breakAt+.05,breakAt+d1))}]};
  }
  const l=r.legs[0],travel=dist(...l)/RESET_JOG_YPS*scale;
  return {id:r.p.id,base:r.t,getUpUntil:r.down?GETUP_SECONDS*scale:0,legs:[{x0:l[0],y0:l[1],x1:l[2],y1:l[3],start:delay,end:Math.min(duration,Math.max(delay+.05,delay+travel))}]};
 });
 return {duration,from,to,plans,huddle,ballSpotBy:duration*.6,around:goAround(plans,duration)};
}
/** Where a walk has him at `s`, before any detour. */
function along(pl:Plan,s:number){
 let x=pl.legs[0].x0,y=pl.legs[0].y0,vx=0,vy=0;
 for(const l of pl.legs){
  if(s<l.start)break;
  const span=l.end-l.start,u=(s-l.start)/span,e=smooth(u),de=dsmooth(u)/span;
  x=l.x0+(l.x1-l.x0)*e;y=l.y0+(l.y1-l.y0)*e;
  if(u<1){vx=(l.x1-l.x0)*de;vy=(l.y1-l.y0)*de;}else{vx=0;vy=0;}
 }
 return {x,y,vx,vy};
}
function goAround(plans:Plan[],duration:number):ResetPlan['around']{
 const n=Math.max(4,Math.ceil(duration/.1)),step=duration/n;
 const off=spreadWalks(plans.map(pl=>{const path=Array.from({length:n+1},(_,k)=>along(pl,k*step));
  return {x:path.map(p=>p.x),y:path.map(p=>p.y),moves:path.map((_,k)=>k*step>pl.getUpUntil)};}));
 return {step,by:new Map(plans.map((pl,i)=>[pl.id,off[i]]))};
}
const clean=(p:P):P=>{const {contactPose:_c,contactTarget:_t,ballPose:_b,ballPoseUntil:_bu,ballPoseAngle:_ba,movePose:_m,moveStart:_ms,moveUntil:_mu,moveSide:_s,moveAngle:_a,elevation:_e,airStart:_as,airUntil:_au,airPeak:_ap,landingUntil:_l,downStart:_ds,downUntil:_du,downAngle:_dg,cheer:_ch,...rest}=p;return rest;};
/** Frame at `seconds` into the reset. `tick` keeps counting from the last replay tick so gaits stay smooth. */
export function sampleReset(plan:ResetPlan,seconds:number,tick:number):Frame{
 const s=Math.max(0,Math.min(plan.duration,seconds));
 if(s>=plan.duration)return {...plan.to,tick};
 const players=plan.from.players.map(fp=>{
  const pl=plan.plans.find(x=>x.id===fp.id);if(!pl)return {...fp,vx:0,vy:0};
  if(s<pl.getUpUntil)return {...fp,vx:0,vy:0};
  let {x,y,vx,vy}=along(pl,s);
  const o=plan.around.by.get(pl.id),step=plan.around.step;
  if(o){const k=Math.min(o.x.length-2,Math.floor(s/step)),f=s/step-k,dx=o.x[k+1]-o.x[k],dy=o.y[k+1]-o.y[k];x+=o.x[k]+dx*f;y+=o.y[k]+dy*f;vx+=dx/step;vy+=dy/step;}
  // Step 101: a substitution (the defense changing package) swaps the player in that slot halfway through the walk.
  const next=s>=plan.duration/2?plan.to.players.find(q=>q.id===fp.id):undefined;
  const swap=next&&(next.role!==fp.role||next.appearance!==fp.appearance)?{role:next.role,appearance:next.appearance}:{role:fp.role,...(fp.appearance?{appearance:fp.appearance}:{})};
  return {...clean({...pl.base}),team:fp.team,...swap,x,y,vx,vy};
 });
 const b=Math.min(1,smooth(s/plan.ballSpotBy)),from=plan.from.ball,to=plan.to.ball;
 const holderAtEnd=to.holder?plan.to.players.find(p=>p.id===to.holder):undefined;
 const tx=holderAtEnd?.x??to.x,ty=holderAtEnd?.y??to.y;
 return {tick,players,ball:{x:from.x+(tx-from.x)*b,y:from.y+(ty-from.y)*b,holder:null,height:0,flight:false}};
}

/**
 * Owner feedback 2026-12-21: between scrimmage downs both teams jog into their huddles and stay there while the play
 * clock runs; they break to the called alignment only once the play is picked (see planShift). Offense rings 8 yd
 * behind the line, defense 7 yd beyond it; the ball is spotted on the line. `to` is the next snap's formation.
 */
export function huddleFrame(to:Frame,team?:string):Frame{
 // `team`: the offense (from the match). Without it, the ball holder decides — none on a spotted ball (touchback).
 const offense=team??offenseOf(to);if(!offense)return to;
 const off=to.players.filter(p=>p.team===offense),def=to.players.filter(p=>p.team!==offense);
 const mean=(ps:typeof off)=>ps.reduce((s,p)=>s+p.x,0)/Math.max(1,ps.length);
 const dir=Math.sign(mean(def)-mean(off))||1;
 const los=dir>0?Math.max(...off.map(p=>p.x)):Math.min(...off.map(p=>p.x));
 // Step 132 (owner: "when in a huddle, they are not facing the center... this is supposed to look like real football"):
 // the man who calls the play — the quarterback, a linebacker on defense — stands in the opening with his back to the line;
 // the others lean in around him. Step 130: they stand in the order of their line-up spots around the middle, so breaking
 // the huddle opens it outward instead of sending everybody through the others.
 const ring=(group:typeof off,cx:number,cy:number,r:number,open:number)=>{
  const caller=group.find(p=>p.role==='QB')??group.find(p=>p.role==='LB')??group.find(p=>p.role==='S'||p.role==='P'||p.role==='K');
  const mates=group.filter(p=>p!==caller),n=Math.max(1,mates.length),gap=(Math.PI*2-HUDDLE_OPENING)/Math.max(1,n-1);
  const from=open+HUDDLE_OPENING/2,at=(i:number)=>({x:cx+Math.cos(from+i*gap)*r,y:cy+Math.sin(from+i*gap)*r});
  const ps=[...mates].sort((p,q)=>Math.atan2(p.y-cy,p.x-cx)-Math.atan2(q.y-cy,q.x-cx)||p.id.localeCompare(q.id));
  const cost=(turn:number)=>ps.reduce((s,_,i)=>{const p=ps[(i+turn)%n],q=at(i);return s+Math.hypot(q.x-p.x,q.y-p.y);},0);
  const turn=ps.map((_,i)=>i).reduce((a,b)=>cost(b)<cost(a)-1e-9?b:a,0);
  const middle={x:cx+Math.cos(open)*CALLER_STEP,y:cy+Math.sin(open)*CALLER_STEP};
  const out=new Map<string,{x:number;y:number;face:number}>();
  ps.forEach((_,i)=>{const q=at(i);out.set(ps[(i+turn)%n].id,{...q,face:Math.atan2((caller?middle.y:cy)-q.y,(caller?middle.x:cx)-q.x)*180/Math.PI});});
  if(caller)out.set(caller.id,{...middle,face:open*180/Math.PI+180});
  return out;};
 const y=to.ball.y,toLine=dir>0?0:Math.PI;
 const spots=new Map([...ring(off,huddleX(los-dir*HUDDLE_DEPTH),y,HUDDLE_RADIUS,toLine),...ring(def,huddleX(los+dir*DEFENSE_HUDDLE_DEPTH),y,DEFENSE_HUDDLE_RADIUS,Math.PI-toLine)]);
 return {tick:to.tick,players:to.players.map(p=>{const q=spots.get(p.id)!;return {...p,x:q.x,y:q.y,vx:0,vy:0,face:q.face};}),ball:{x:los,y,holder:null,height:0,flight:false}};
}
export const BREAK_MIN_SECONDS=1.2,BREAK_MAX_SECONDS=3,BREAK_FROM_YARDS=4;
export const SHIFT_MIN_SECONDS=.6,SHIFT_MAX_SECONDS=1.8,SHIFT_THRESHOLD_YARDS=.25;
/**
 * Pre-snap shift: once both calls are locked, players move from what is on screen (the huddles, or the
 * shared pre-snap formation) into the called alignment (punt unit, Wildcat, jet motion start…) before the snap. Null when nobody
 * needs to move. The replay itself is untouched; the caller just starts its clock early.
 */
export function planShift(from:Frame,to:Frame):ResetPlan|null{
 const target=new Map(to.players.map(p=>[p.id,p]));
 const far=Math.max(0,...from.players.map(p=>{const q=target.get(p.id);return q?Math.hypot(q.x-p.x,q.y-p.y):0;}));
 if(far<SHIFT_THRESHOLD_YARDS)return null;
 // Breaking the huddle (someone has 4+ yd to go) is a jog to the line, 1.2–3 s; a shift between alignments is quicker.
 const huddleBreak=far>=BREAK_FROM_YARDS;
 return planReset(from,to,{huddle:false,minSeconds:huddleBreak?BREAK_MIN_SECONDS:SHIFT_MIN_SECONDS,maxSeconds:huddleBreak?BREAK_MAX_SECONDS:SHIFT_MAX_SECONDS,getUp:false});
}
/** Whole replay ticks to start early so the shift completes exactly at the snap. */
export const shiftTicks=(plan:ResetPlan|null,tickSeconds:number)=>plan?Math.ceil(plan.duration/tickSeconds):0;

/** Owner request 2026-12-21: offense set at the line for the cadence before the hike (seconds); a hard count takes longer. */
export const CADENCE_SECONDS=.8,HARD_COUNT_CADENCE_SECONDS=1.8;
export const hasHardCount=(events:readonly {kind:string}[]|undefined)=>Boolean(events?.some(e=>e.kind==='hard-count'));

/** Linear blend of two frames of the same players (motion is drawn smoothly between its 0.1 s frames). */
export function blendFrames(a:Frame,b:Frame,f:number):Frame{
 const at=new Map(b.players.map(p=>[p.id,p]));
 return {...a,tick:a.tick+(b.tick-a.tick)*f,players:a.players.map(p=>{const q=at.get(p.id);if(!q)return p;
  // Step 101: a substitution (the defense changing package between plays) swaps the player in that slot halfway
  // through the walk to the huddle, instead of a linebacker turning into a corner at the snap.
  const swap=f>=.5&&(q.role!==p.role||q.appearance!==p.appearance)?{role:q.role,appearance:q.appearance}:{};
  return {...p,...swap,x:p.x+(q.x-p.x)*f,y:p.y+(q.y-p.y)*f,vx:q.vx,vy:q.vy,face:q.face};}),ball:{...a.ball,x:a.ball.x+(b.ball.x-a.ball.x)*f,y:a.ball.y+(b.ball.y-a.ball.y)*f}};
}
