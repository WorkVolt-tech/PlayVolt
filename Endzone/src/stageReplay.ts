/**
 * Step 130: how a replay is staged on the field. Presentation only — results, events, the ball's flight and the clock are
 * the replay's own.
 * - The kicker kicks like a kicker (owner: "does not show him running to kick the ball, or the step back before"). The
 *   simulation keeps him on the ball's spot until the kick. Kickoffs: he steps back from the tee, sets himself and runs up,
 *   before the replay's first tick. Field goals and extra points: the replay has the holder and the run-up itself (Step 137);
 *   replays from before that are staged here. Punts: he takes the snap a few yards deeper and walks into the kick.
 * - After a touchdown both teams react (Step 132, celebrate.ts).
 * - The man in pre-snap motion runs around his teammates instead of over them.
 */
import {FORWARD_DIVE_TICKS,TICK_SECONDS,type Frame,type Replay} from '../shared/simulation';
import {BODY_ROOM,spreadWalks,type Walk} from './spacing';
import {celebration,CHEER_TICKS,SHORT_CHEER_TICKS} from './celebrate';
type P=Frame['players'][number];
/** What staging needs of a replay (the Career server leaves out the seed). */
type Staged=Pick<Replay,'frames'|'events'|'motion'>&Partial<Pick<Replay,'result'|'endReason'>>;
type Spot={x:number;y:number};
const smooth=(u:number)=>u<=0?0:u>=1?1:u*u*(3-2*u),mix=(a:Spot,b:Spot,u:number):Spot=>({x:a.x+(b.x-a.x)*u,y:a.y+(b.y-a.y)*u});
/** Ticks (0.1 s) of the kickoff routine before the kick: steps back, set, run-up. */
export const STEP_BACK_TICKS=20,KICK_SET_TICKS=6,RUN_UP_TICKS=13;
/** How far behind the ball his plant foot leaves his body at the kick. */
export const PLANT=.75;
const withPlayer=(f:Frame,id:string,spot:Spot,v:Spot):Frame=>({...f,players:f.players.map(p=>p.id===id?{...p,...spot,vx:v.x,vy:v.y}:p)});
const speed=(at:(tick:number)=>Spot,tick:number):Spot=>{const a=at(tick-.5),b=at(tick+.5);return {x:(b.x-a.x)/TICK_SECONDS,y:(b.y-a.y)/TICK_SECONDS};};
function stageKick<R extends Staged>(r:R):R{
 const event=r.events.find(e=>e.kind==='kick'),first=r.frames[0],kicker=event&&first?.players.find(p=>p.id===event.player);
 if(!event||!kicker||kicker.role!=='K'&&kicker.role!=='P')return r;
 // Step 137: with a holder on the ground the replay itself has the kicker lined up behind the ball and running up.
 if(first.ball.holder&&first.ball.holder!==kicker.id&&event.tick>1)return r;
 const line=first.players.filter(p=>p.team!==kicker.team),d=Math.sign(line.reduce((s,p)=>s+p.x,0)/Math.max(1,line.length)-kicker.x)||1;
 const tee:Spot={x:kicker.x,y:kicker.y},plant:Spot={x:tee.x-d*PLANT,y:tee.y},strike=event.tick,free=strike<=1;
 // He starts on the side away from the back who stands next to him (field goals).
 const side=first.players.some(p=>p!==kicker&&p.team===kicker.team&&Math.hypot(p.x-tee.x,p.y-tee.y)<4&&p.y>tee.y)?-1:1;
 const inside=(x:number)=>Math.max(-9.5,Math.min(109.5,x));
 const back:Spot=free?{x:inside(tee.x-d*7.5),y:tee.y+side*2.6}:kicker.role==='P'?{x:inside(tee.x-d*3),y:tee.y}:{x:inside(tee.x-d*3.3),y:tee.y+side*2};
 const go=free?strike-RUN_UP_TICKS:kicker.role==='P'?Math.min(7,strike-8):3;
 // Run-up: he accelerates into the ball.
 const approach=(tick:number)=>{const u=Math.max(0,Math.min(1,(tick-go)/(strike-go)));return mix(back,plant,free||kicker.role==='K'?u*u*(1.6-.6*u):smooth(u));};
 // Follow-through on kickoffs: he runs on a little, then drops back to where the simulation has him.
 const until=free?r.frames.find(f=>f.tick>strike&&(k=>!k||!!k.contactPose||Math.hypot(k.x-tee.x,k.y-tee.y)>.05)(f.players.find(p=>p.id===kicker.id)))?.tick??r.frames.at(-1)!.tick:strike+10;
 const after=(tick:number):Spot=>{
  if(!free||until<strike+24)return mix(plant,tee,smooth((tick-strike)/8));
  const past={x:tee.x+d*1.8,y:tee.y};return tick<strike+7?mix(plant,past,1-(1-(tick-strike)/7)**2):mix(past,tee,smooth((tick-strike-10)/(until-strike-12)));
 };
 const at=(tick:number):Spot=>tick<=strike?approach(tick):after(tick);
 const spotKick=!free&&kicker.role==='K';
 const frames=r.frames.map((f):Frame=>{
  const k=f.players.find(p=>p.id===kicker.id);
  if(!k||f.tick>strike&&(k.contactPose||Math.hypot(k.x-tee.x,k.y-tee.y)>.05||f.tick>=until))return f;
  const g=withPlayer(f,kicker.id,at(f.tick),speed(at,f.tick));
  // The ball is on the tee, or set down on the spot, not in his hands.
  return f.ball.holder===kicker.id&&(free||spotKick&&f.tick>=4)?{...g,ball:{...f.ball,...tee,holder:null,flight:false,height:0}}:g;
 });
 if(!free)return {...r,frames};
 const start=go-KICK_SET_TICKS-STEP_BACK_TICKS,routine=(tick:number)=>tick<go?mix(plant,back,smooth((tick-start)/STEP_BACK_TICKS)):at(tick);
 const motion=Array.from({length:-start},(_,i):Frame=>{const tick=start+i;return {...withPlayer(frames[0],kicker.id,routine(tick),speed(routine,tick)),tick};});
 return {...r,frames,motion:[...(r.motion??[]),...motion]};
}
/** The runner in motion (and a defender who trails him) goes around the others; everyone else stands still. */
function stageMotion<R extends Staged>(r:R):R{
 const m=r.motion;if(!m||m.length<3||!r.events.some(e=>e.kind==='motion'))return r;
 const all=[...m,r.frames[0]];
 const walks=m[0].players.map((p):Walk=>{const path=all.map(f=>f.players.find(q=>q.id===p.id)??p),moving=path.some(q=>Math.hypot(q.x-p.x,q.y-p.y)>.3);return {x:path.map(q=>q.x),y:path.map(q=>q.y),moves:path.map(()=>moving)};});
 const off=spreadWalks(walks,BODY_ROOM-.1),index=new Map(m[0].players.map((p,i)=>[p.id,i]));
 return {...r,motion:m.map((f,k)=>({...f,players:f.players.map((p):P=>{const i=index.get(p.id);if(i===undefined||!walks[i].moves[k])return p;
  const o=off[i],j=Math.min(all.length-1,k+1),h=Math.max(0,k-1),s=(j-h)*TICK_SECONDS;
  return {...p,x:p.x+o.x[k],y:p.y+o.y[k],vx:p.vx+(o.x[j]-o.x[h])/s,vy:p.vy+(o.y[j]-o.y[h])/s};})}))};
}
/** Step 132: the teams' reaction to a touchdown follows the replay's last picture. */
function stageTouchdown<R extends Staged>(r:R):R{
 const last=r.frames.at(-1)!,event=r.events.filter(e=>e.kind==='touchdown').at(-1),scorer=event&&last.players.find(p=>p.id===event.player);
 if(r.endReason!=='touchdown'||!scorer)return r;
 // A scoring dive finishes first: he lands, then gets up into the celebration.
 const landed=scorer.movePose==='forward-dive'?Math.max(2,(scorer.moveStart??last.tick)+FORWARD_DIVE_TICKS-last.tick+2):0;
 const dive=Array.from({length:landed},(_,i):Frame=>({...last,tick:last.tick+i+1}));
 return {...r,frames:[...r.frames,...dive,...celebration(dive.at(-1)??last,scorer.team,scorer.id,r.events.map(e=>e.kind+e.tick).join(),r.result?.kind==='try'?SHORT_CHEER_TICKS:CHEER_TICKS)]};
}
const replays=new WeakMap<object,object>(),plays=new WeakMap<object,object>();
export function stageReplay<R extends Staged>(r:R):R{
 let s=replays.get(r) as R|undefined;if(!s){s=r.frames.length?stageTouchdown(stageMotion(stageKick(r))):r;replays.set(r,s);}
 return s;
}
/** The same play with its replay staged; always the same object for the same play (it is the replay's identity on screen). */
export function stagedPlay<T extends {replay:Staged}|null|undefined>(play:T):T{
 if(!play)return play;
 let s=plays.get(play);if(!s){s={...play,replay:stageReplay(play.replay)};plays.set(play,s);}
 return s as T;
}
