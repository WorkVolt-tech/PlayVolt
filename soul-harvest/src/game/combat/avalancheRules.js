// Shared Avalanche: leap, real landing, warning and two ground-traveling crests.
// Story preserves its original damage formula, once per enemy per cast.
// Legacy duel's 12 damage per wave remains an explicit separate balance.
export const AVALANCHE_TIMING=Object.freeze({warning:450,landingTimeout:1500,minAir:150,waveLife:650,speed:320,radius:24,groundTolerance:12,freeze:1000});
export function createAvalanche(p,damage){
 if(p.dead||p.hp<=0||p.connected===false||p.stunT>0||p.stonePose&&!p.stonePose.done)return null;
 p.vy=Math.min(p.vy||0,-9);p.onGround=false;p.coyote=0;
 return {elapsed:0,damage,landed:null,waves:[],hit:new Set(),done:false};
}
export function avalancheSurface(platforms,x,y){
 // No implicit floor across pits; only actual supporting solid or one-way platforms.
 return platforms.some(p=>!p.off&&(p.kind==='solid'||p.kind==='plat')&&x>=p.wx-1e-7&&x<=p.wx+p.w+1e-7&&Math.abs(p.y-y)<=2);
}
export function advanceAvalancheWave(w,dt,platforms,width){
 const from=w.x,span=Math.min(dt,AVALANCHE_TIMING.waveLife-w.elapsed);
 const distance=AVALANCHE_TIMING.speed*span/1000;
 const count=Math.max(1,Math.ceil(distance/2));let blocked=false;
 for(let i=0;i<count;i++){
  const nx=w.x+w.dir*distance/count;
  if(nx<0||nx>width||!avalancheSurface(platforms,nx,w.y)||platforms.some(q=>q.kind==='solid'&&!q.off&&nx>=q.wx&&nx<=q.wx+q.w&&q.y<w.y-2&&q.y+q.h>w.y-12)){blocked=true;break;}
  w.x=nx;
 }
 w.elapsed+=span;
 return {from,to:w.x,done:blocked||w.elapsed+1e-7>=AVALANCHE_TIMING.waveLife};
}
export function stepAvalanche(s,dt,p,targets,{platforms=[],width=Infinity,active=()=>!p.dead&&p.hp>0&&p.connected!==false,eligible=e=>!e.dead&&!e.hidden&&e.hp>0,hit,freeze=()=>{},onLand=()=>{},onLaunch=()=>{},clearPath=()=>true}){
 if(!Number.isFinite(dt)||dt<=0)throw Error('invalid avalanche step');
 if(s.done||!active()){s.done=true;return false;}
 s.elapsed+=dt;
 if(!s.landed){
  if(s.elapsed>AVALANCHE_TIMING.landingTimeout){s.done=true;return false;}
  if(s.elapsed+1e-7>=AVALANCHE_TIMING.minAir&&p.onGround){
   const y=p.y+p.h/2;
   if(!avalancheSurface(platforms,p.x,y)){s.done=true;return false;}
   s.landed={x:p.x,y};onLand(s.landed);
  }else return true;
 }
 if(!s.waves.length){
  if(s.elapsed+1e-7<AVALANCHE_TIMING.warning)return true;
  if(!avalancheSurface(platforms,s.landed.x,s.landed.y)){s.done=true;return false;}
  s.waves=[-1,1].map(dir=>({x:s.landed.x,y:s.landed.y,dir,elapsed:0,done:false}));
  onLaunch(s.landed);return true;
 }
 for(const w of s.waves){
  if(w.done)continue;
  const a=advanceAvalancheWave(w,dt,platforms,width);
  for(const e of targets){
   if(!active()){s.done=true;return false;}
   if(!eligible(e)||s.hit.has(e)||e.onGround===false||Math.abs(e.y+e.h/2-w.y)>AVALANCHE_TIMING.groundTolerance||(e.wx-s.landed.x)*w.dir<0||e.wx<Math.min(a.from,a.to)-AVALANCHE_TIMING.radius||e.wx>Math.max(a.from,a.to)+AVALANCHE_TIMING.radius||!avalancheSurface(platforms,e.wx,w.y)||!clearPath(w,e))continue;
   s.hit.add(e);const hp=e.hp;hit(e,s.damage);if(e.hp<hp&&eligible(e)&&!e.isBoss)freeze(e,AVALANCHE_TIMING.freeze);
  }
  w.done=a.done;
 }
 s.done=s.waves.every(w=>w.done);return !s.done;
}
