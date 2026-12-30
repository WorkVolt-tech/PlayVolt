// Eclipse Nova: shared fixed-center singularity, followed by a single radiant collapse.
// Legacy duel has 950ms, 95 units/sec pull, 39 damage, and 160-unit placement.
// Story retains explicit original Holy + Void recipe scaling and wider story geometry.
export const ECLIPSE_TIMING=Object.freeze({duration:950,pullSpeed:95,guardFactor:.25,placement:160,afterglow:220});
export const ECLIPSE_STORY=Object.freeze({pullRadius:150,burstRadius:110,height:70});
export const ECLIPSE_DUEL_DAMAGE=39;
const UNDEAD=/Skeleton|Ghost|Wraith|Ghoul|Husk|Bones|Walker|Necromancer|Caller|Witch|Wisp/;
export function eclipseStoryDamage(power,k){
 return {holy:Math.round((26+power)*k*.8),void:Math.round((30+power*1.1)*k*.8)};
}
export function eclipseTargetDamage(d,e){
 return Math.round(d.holy*(UNDEAD.test(e.type?.label||'')?1.6:1))+d.void;
}
export function createEclipseNova(p,targets,damage,{width=Infinity,eligible=e=>!e.dead&&!e.hidden,clearPath=()=>true}={}){
 const dir=p.dir<0?-1:1;
 const t=targets.filter(e=>eligible(e)&&(e.wx-p.x)*dir>=0&&Math.abs(e.wx-p.x)<=480&&Math.abs(e.y-p.y)<=ECLIPSE_STORY.height&&clearPath(p.x,p.y,e.wx,e.y)).sort((a,b)=>Math.hypot(a.wx-p.x,a.y-p.y)-Math.hypot(b.wx-p.x,b.y-p.y))[0];
 const x=Math.max(0,Math.min(width,p.x+dir*Math.min(ECLIPSE_TIMING.placement,t?Math.abs(t.wx-p.x):ECLIPSE_TIMING.placement)));
 const y=t?t.y:p.y-10;
 return {x,y,damage,elapsed:0,spent:false,done:false};
}
export function stepEclipseNova(s,dt,targets,{active=()=>true,eligible=e=>!e.dead&&!e.hidden&&e.hp>0,guarded=()=>false,pullFactor=e=>e.isBoss?0:1,move,hit,clearPath=()=>true,onBurst=()=>{},profile=ECLIPSE_STORY,damageFor=e=>eclipseTargetDamage(s.damage,e)}){
 if(!Number.isFinite(dt)||dt<=0)throw Error('invalid Eclipse Nova step');
 if(s.done||!active()){s.done=true;return false;}
 if(s.spent){s.elapsed+=dt;if(s.elapsed+1e-7>=ECLIPSE_TIMING.duration+ECLIPSE_TIMING.afterglow)s.done=true;return !s.done;}
 const span=Math.min(dt,ECLIPSE_TIMING.duration-s.elapsed);
 const inside=(e,r)=>eligible(e)&&Math.abs(e.wx-s.x)<=r&&Math.abs(e.y-s.y)<=profile.height&&clearPath(s.x,s.y,e.wx,e.y);
 for(const e of targets){
  if(!active()){s.done=true;return false;}
  if(!inside(e,profile.pullRadius))continue;
  const dx=s.x-e.wx,delta=Math.sign(dx)*Math.min(Math.abs(dx),ECLIPSE_TIMING.pullSpeed*span/1000)*(guarded(e)?ECLIPSE_TIMING.guardFactor:1)*Math.max(0,Math.min(1,pullFactor(e)));
  if(delta)move(e,delta);
 }
 s.elapsed+=span;
 if(s.elapsed+1e-7<ECLIPSE_TIMING.duration)return true;
 s.elapsed=ECLIPSE_TIMING.duration;s.spent=true;onBurst(s);
 for(const e of targets){if(!active()){s.done=true;return false;}if(inside(e,profile.burstRadius))hit(e,damageFor(e));}
 return true;
}
