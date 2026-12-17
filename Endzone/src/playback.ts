import type {Frame} from '../shared/simulation';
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

export type PresentationFrame=Frame&{contactProgress?:number};
export const TACKLE_TAIL_TICKS=6;
export function terminalTackle(frame:Frame|undefined){
 if(!frame)return undefined;
 const carrier=frame.players.find(p=>p.contactPose==='down'&&p.id===frame.ball.holder);
 const defender=carrier&&frame.players.find(p=>p.id===carrier.contactTarget&&p.contactTarget===carrier.id&&(p.contactPose==='tackle'||p.contactPose==='dive'));
 return carrier&&defender?{carrier,defender}:undefined;
}
export function presentationEnd(frames:readonly Frame[]|undefined){
 const last=frames?.at(-1);
 return last?last.tick+(terminalTackle(last)?TACKLE_TAIL_TICKS:0):0;
}
export function samplePresentationFrame(frames:readonly Frame[],tick:number):PresentationFrame{
 const frame=sampleFrame(frames,tick),last=frames.at(-1)!;
 // Use the authoritative contact frame as the anchor. No gameplay positions,
 // ball holder, event timestamps or match clock are altered by this tail.
 if(tick>=last.tick&&terminalTackle(last))return {...last,contactProgress:Math.max(0,Math.min(1,(tick-last.tick)/TACKLE_TAIL_TICKS))};
 return frame;
}
