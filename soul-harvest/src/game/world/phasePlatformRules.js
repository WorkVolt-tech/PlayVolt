// Original timed phase ledges and sinking lily pads, shared by solo and story server.
export const PHASE_MS=1700;
export function createPhasePlatforms(definitions,platforms){
 return (definitions||[]).map(([x,y,w,g])=>{const p={wx:x,y,w,h:14,kind:'plat',phase:g+1};platforms.push(p);return p;});
}
export function createSinkingPads(definitions,platforms){
 return (definitions||[]).map(([x,y,w])=>{const p={wx:x,y,w,h:12,kind:'plat',pad:true};platforms.push(p);return {p,y0:y,t:0,gone:0};});
}
export function advancePhasePlatforms(phases,clock){
 const cyc=clock%(PHASE_MS*2),live=cyc<PHASE_MS?1:2,left=PHASE_MS-(cyc%PHASE_MS);
 for(const p of phases){p.off=p.phase!==live;p.warn=!p.off&&left<450;}
}
export function advanceSinkingPads(sinkers,dt,players,onSink=()=>{}){
 for(const s of sinkers){
  const p=s.p;
  if(s.gone>0){if((s.gone-=dt)<=0){p.y=s.y0;p.off=false;s.t=0;}continue;}
  const riders=players.filter(o=>o.onGround&&Math.abs(o.y+o.h/2-p.y)<2.5&&o.x+o.w/2>p.wx&&o.x-o.w/2<p.wx+p.w);
  if(riders.length||s.t>0)s.t+=dt;
  if(s.t>450){p.y+=1.2;for(const o of riders)o.y+=1.2;
   if(p.y>s.y0+40){p.off=true;s.gone=2600;onSink(s);}
  }
 }
}
// Only mutable pad state is checkpointed; geometry is always from trusted maps.
export function snapshotSinkingPads(sinkers){return sinkers.map(s=>({y:s.p.y,t:s.t,gone:s.gone,...(s.p.off!==undefined?{off:s.p.off}:{})}));}
export function restoreSinkingPads(sinkers,state){
 if(!Array.isArray(state)||state.length!==sinkers.length)throw Error('invalid sinking pad checkpoint');
 for(let i=0;i<sinkers.length;i++){
  const s=sinkers[i],r=state[i];
  if(!r||![r.y,r.t,r.gone].every(Number.isFinite)||r.y<s.y0||r.y>s.y0+41.200001||r.t<0||r.gone>2600||r.gone< -50||(r.off!==undefined&&typeof r.off!=='boolean')||Boolean(r.off)!==(r.gone>0))throw Error('invalid sinking pad state');
  s.p.y=r.y;s.t=r.t;s.gone=r.gone;
  if(r.off!==undefined)s.p.off=r.off;else delete s.p.off;
 }
}
