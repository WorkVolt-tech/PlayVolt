/**
 * Step 132 (owner: "when a touchdown is scored, usually all players celebrate, some more than others at the end zone...
 * I don't see that at all"). After a touchdown the scorer goes to the ball spike, the arms or a dance; his teammates run to
 * him — the receivers and backs fastest, some linemen only pump a fist where they are — and the other team slows down and
 * hangs its heads. Presentation only: these pictures follow the replay's last one; result, events and clock are untouched.
 */
import {FIELD_WIDTH,TICK_SECONDS,type Cheer,type Frame} from '../shared/simulation';
import type {Team} from '../shared/football';
import {BODY_ROOM} from './spacing';
type P=Frame['players'][number];
type Spot={x:number;y:number};
/** Length of the celebration, and of the shorter one after a two-point conversion. */
export const CHEER_TICKS=44,SHORT_CHEER_TICKS=26;
const ACCELERATION=11,GET_UP_TICKS=8;
const hash=(s:string)=>{let h=2166136261;for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),16777619);return ((h^h>>>13)>>>0)/4294967296;};
const clean=(p:P):P=>{const {contactPose:_c,contactTarget:_t,ballPose:_b,ballPoseUntil:_bu,ballPoseAngle:_ba,movePose:_m,moveStart:_ms,moveUntil:_mu,moveSide:_s,moveAngle:_a,elevation:_e,airStart:_as,airUntil:_au,airPeak:_ap,landingUntil:_l,downStart:_ds,downUntil:_du,downAngle:_dg,...rest}=p;return rest;};
/** How much he joins in, 0–1: skill players more, big men less, and every man a little different on every touchdown. */
const spirit=(p:P,key:string)=>Math.max(0,Math.min(1,hash(key+p.id)*.6+(p.role==='WR'||p.role==='RB'||p.role==='TE'?.4:p.role==='OL'||p.role==='DL'?.12:.28)));
export function celebration(last:Frame,scoring:Team,scorerId:string,key:string,ticks=CHEER_TICKS):Frame[]{
 const scorer=last.players.find(p=>p.id===scorerId);if(!scorer)return [];
 const d=scoring==='home'?1:-1,goal=scoring==='home'?100:0;
 // The party is where he scored, a few steps inside the end zone and off the sideline.
 const party:Spot={x:goal+d*4.6,y:Math.max(6,Math.min(FIELD_WIDTH-6,scorer.y))};
 const act:Cheer['kind']=(['spike','arms','dance'] as const)[Math.floor(hash(key+'act')*3)];
 const mates=last.players.filter(p=>p.team===scoring&&p.id!==scorerId).map(p=>({p,e:spirit(p,key),far:Math.hypot(p.x-party.x,p.y-party.y)}));
 // The keenest and nearest reach him; each gets his own place in the ring so nobody runs into anybody.
 const joining=mates.filter(m=>m.e>.34).sort((a,b)=>a.far-a.e*14-(b.far-b.e*14)).slice(0,8);
 const places=joining.map((_,i)=>{const inner=i<5,a=inner?Math.PI*2*i/5:Math.PI*2*(i-5+.5)/3,r=inner?2.6:4.9;
  return {x:Math.max(goal===100?98:-9,Math.min(goal===100?109:2,party.x+Math.cos(a)*r)),y:Math.max(1.5,Math.min(FIELD_WIDTH-1.5,party.y+Math.sin(a)*r))};});
 const taken=new Set<number>(),place=new Map<string,Spot>();
 for(const m of joining){let best=-1;places.forEach((q,i)=>{if(!taken.has(i)&&(best<0||Math.hypot(q.x-m.p.x,q.y-m.p.y)<Math.hypot(places[best].x-m.p.x,places[best].y-m.p.y)))best=i;});taken.add(best);place.set(m.p.id,places[best]);}
 const who=last.players.map(p=>{
  const own=p.team===scoring,e=own?spirit(p,key):hash(key+p.id),down=p.contactPose==='down'||p.contactPose==='dive'||p.contactPose==='tackle'||p.contactPose==='dive-miss'||p.downUntil!==undefined;
  const at=place.get(p.id),up=down?GET_UP_TICKS+Math.floor(e*3):0;
  const goTo:Spot=p.id===scorerId?party:at??(own?{x:p.x+d*(2+e*5),y:p.y+(party.y-p.y)*.15}:{x:p.x-d*(1+e*3),y:p.y+(p.y<party.y?-1:1)*e*1.5});
  const kind:Cheer['kind']=p.id===scorerId?act:!own?'dejected':at?(['jump','arms','pump','jump'] as const)[Math.floor(hash(key+p.id+'k')*4)]:hash(key+p.id+'k')<.6?'pump':'clap';
  return {p,goTo,up,kind,pace:p.id===scorerId?3.4:at?5.2+e*2.8:own?3:1.5,x:p.x,y:p.y,vx:down?0:p.vx,vy:down?0:p.vy};
 });
 const frames:Frame[]=[];let ball={...last.ball};const spikeAt=(who.find(w=>w.p.id===scorerId)!.up)+13;
 for(let t=1;t<=ticks;t++){
  const before=who.map(w=>({x:w.x,y:w.y}));
  for(const w of who){
   if(t<=w.up)continue;
   const dx=w.goTo.x-w.x,dy=w.goTo.y-w.y,far=Math.hypot(dx,dy),want=far<.15?0:Math.min(w.pace,far*2.2),k=far||1;
   const ax=dx/k*want-w.vx,ay=dy/k*want-w.vy,a=Math.hypot(ax,ay),step=Math.min(1,ACCELERATION*TICK_SECONDS/(a||1));
   w.vx+=ax*step;w.vy+=ay*step;w.x+=w.vx*TICK_SECONDS;w.y+=w.vy*TICK_SECONDS;
  }
  // Room between bodies; a pile opens slowly instead of bursting.
  for(let round=0;round<3;round++)for(let i=0;i<who.length;i++)for(let j=i+1;j<who.length;j++){
   const a=who[i],b=who[j],free=t>a.up,other=t>b.up;if(!free&&!other)continue;
   let dx=b.x-a.x,dy=b.y-a.y,len=Math.hypot(dx,dy);if(len>=BODY_ROOM)continue;if(len<.05){dx=.05;dy=.05*(j%2?1:-1);len=.07;}
   const push=Math.min(.12,(BODY_ROOM-len)/(free&&other?2:1));
   if(free){a.x-=dx/len*push;a.y-=dy/len*push;}if(other){b.x+=dx/len*push;b.y+=dy/len*push;}
  }
  const tick=last.tick+t,scorerNow=who.find(w=>w.p.id===scorerId)!;
  const players=who.map((w,i):P=>{
   w.x=Math.max(-9.3,Math.min(109.3,w.x));w.y=Math.max(.3,Math.min(FIELD_WIDTH-.3,w.y));
   if(t<=w.up)return {...w.p,vx:0,vy:0};
   const vx=(w.x-before[i].x)/TICK_SECONDS,vy=(w.y-before[i].y)/TICK_SECONDS,still=Math.hypot(vx,vy)<1.1;
   const look=w.p.id===scorerId?Math.atan2(last.players.reduce((s,p)=>s+p.y,0)/last.players.length-w.y,-d*6)*180/Math.PI:w.p.team===scoring?Math.atan2(scorerNow.y-w.y,scorerNow.x-w.x)*180/Math.PI:d===1?180:0;
   return {...clean(w.p),x:w.x,y:w.y,vx:still?0:vx,vy:still?0:vy,face:look,cheer:{kind:w.kind,at:last.tick+w.up,seed:hash(key+w.p.id)}};
  });
  if(act==='spike'&&t>spikeAt){
   // Thrown down at his feet: two bounces, then it lies there.
   const u=(t-spikeAt)/14,from={x:scorerNow.goTo.x-d*.9,y:scorerNow.goTo.y+1.1};
   ball={...from,x:from.x-d*Math.min(1,u)*1.6,holder:null,flight:false,height:u>=1?0:Math.abs(Math.sin(u*Math.PI*2))*(1-u)*1.1};
  }else ball={...last.ball,x:scorerNow.x,y:scorerNow.y,holder:scorerId,flight:false,height:0};
  frames.push({tick,players,ball});
 }
 return frames;
}
