// Storm Bloom: fixed, staggered lightning/thorn zones, shared across story runtimes.
// Exact prior duel zone spacing was not available in the checked-in SQL; explicit story timing.
export const STORM_BLOOM_TIMING=Object.freeze({offsets:[55,115,175],starts:[350,550,750],window:300,radius:34,height:60,root:1400,stun:900});
export const STORM_BLOOM_DUEL_DAMAGE=Object.freeze([11,11,11]);
export function stormBloomDamage(power,k,mode='story'){
 return STORM_BLOOM_TIMING.offsets.map((_,i)=>mode==='duel'?STORM_BLOOM_DUEL_DAMAGE[i]:Math.max(1,Math.round((38+power-i*6)*k*.8)+Math.round((20+power)*k*.8)));
}
export function createStormBloom(p,power,k,{platforms=[],width=Infinity,ground,mode='story'}={}){
 const dir=p.dir<0?-1:1,foot=p.y+p.h/2,damage=stormBloomDamage(power,k,mode);
 const zones=STORM_BLOOM_TIMING.offsets.map((offset,i)=>{
  const x=p.x+dir*offset;
  const floors=platforms.filter(q=>!q.off&&(q.kind==='plat'||q.kind==='solid')&&x>=q.wx&&x<=q.wx+q.w&&Math.abs(q.y-foot)<=70).sort((a,b)=>Math.abs(a.y-foot)-Math.abs(b.y-foot));
  const y=floors[0]?.y??(!platforms.length&&Math.abs(ground-foot)<=70?ground:null);
  return {x,y,start:STORM_BLOOM_TIMING.starts[i],damage:damage[i],valid:x>=0&&x<=width&&Number.isFinite(y),spent:false};
 });
 return {elapsed:0,zones,done:false};
}
export function applyStormBloomRoot(e){
 if(e.dead||e.hidden||e.isBoss)return false;
 e.stormRootT=Math.max(e.stormRootT||0,STORM_BLOOM_TIMING.root);
 e.stun=Math.max(e.stun||0,STORM_BLOOM_TIMING.stun);
 return true;
}
export function stepStormBloom(s,dt,targets,{active=()=>true,eligible=e=>!e.dead&&!e.hidden&&e.hp>0,supported=()=>true,clearPath=()=>true,guarded=()=>false,hit,root=applyStormBloomRoot,onStrike=()=>{}}){
 if(!Number.isFinite(dt)||dt<=0)throw Error('invalid Storm Bloom step');
 if(s.done||!active()){s.done=true;return false;}
 s.elapsed+=dt;
 for(const z of s.zones){
  if(!z.valid||z.spent||s.elapsed+1e-7<z.start)continue;
  z.spent=true;
  if(!supported(z))continue;
  onStrike(z);
  for(const e of targets){
   if(!active()){s.done=true;return false;}
   if(!eligible(e)||Math.abs(e.wx-z.x)>STORM_BLOOM_TIMING.radius+e.w/2||Math.abs(e.y+e.h/2-z.y)>STORM_BLOOM_TIMING.height||!clearPath(z,e))continue;
   const before=e.hp;hit(e,z.damage);
   if(e.hp<before&&eligible(e)&&!guarded(e))root(e);
  }
 }
 s.done=s.elapsed+1e-7>=STORM_BLOOM_TIMING.starts[2]+STORM_BLOOM_TIMING.window;
 return !s.done;
}
// Applied before shared enemy locomotion: root suppresses horizontal movement and ground jumps,
// while gravity and collision still resolve. No change to boss behavior.
export function constrainStormBloomRoot(e,dt){
 if(!(e.stormRootT>0)||e.isBoss)return false;
 e.stormRootT=Math.max(0,e.stormRootT-dt);
 e.vx=0;
 if(e.onGround&&e.vy<0)e.vy=0;
 return true;
}
