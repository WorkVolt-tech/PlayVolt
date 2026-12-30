// Glacier Charge shared movement, contact, ward and input lock.
// Story preserves rank-scaled damage and multi-enemy hits; duel uses a single hit.
import {moveRakeLunge,rakeInterrupted} from './ghoulRakeRules.js';
export const GLACIER_TIMING=Object.freeze({duration:400,distance:190,speed:475});
export const GLACIER_STORY=Object.freeze({reach:40,backReach:10,height:40,freeze:900,knockback:6,stopOnHit:false});
export const GLACIER_DUEL=Object.freeze({reach:28,backReach:12,height:32,damage:20,stopOnHit:true,stopDistance:24});
export const glacierInterrupted=p=>rakeInterrupted(p)||p.rootT>0||p.rooted>0;
export function finishGlacierCharge(p,s=p.glacierCharge){
 if(!s)return false;s.done=true;
 if(p.glacierCharge===s){p.glacierCharge=null;p.vx=0;}
 return false;
}
export function glacierLocked(p){
 const s=p.glacierCharge;
 if(!s||s.done)return false;
 if(glacierInterrupted(p)||(Number.isFinite(p.clock)&&Number.isFinite(s.started)&&p.clock-s.started>GLACIER_TIMING.duration+50)){finishGlacierCharge(p,s);return false;}
 return true;
}
export function clearGlacierInputs(p){
 p.vx=0;p.atk=null;p.atkBox=null;p.buffer=0;p.queued=0;p.jumpBuf=0;p.guarding=false;p.coyote=0;p.dashing=false;p.plunging=false;p.sliding=false;p.hang=null;p.climb=null;p.gliding=false;p.cling=0;
}
export function createGlacierCharge(p,damage){
 if(glacierInterrupted(p)||glacierLocked(p))return null;
 const s={dir:p.dir<0?-1:1,damage,elapsed:0,travelled:0,hit:new Set(),done:false,started:p.clock};
 clearGlacierInputs(p);p.glacierCharge=s;return s;
}
export function stepGlacierCharge(s,dt,p,targets,{eligible=e=>!e.dead&&!e.hidden&&e.hp>0,platforms=[],width=Infinity,hit,control=()=>{},onMove=()=>{},profile=GLACIER_STORY,clearPath=()=>true}){
 if(!Number.isFinite(dt)||dt<=0)throw Error('invalid glacier charge step');
 if(p.glacierCharge!==s||!glacierLocked(p))return finishGlacierCharge(p,s);
 const span=Math.min(dt,GLACIER_TIMING.duration-s.elapsed);
 const requested=Math.min(GLACIER_TIMING.distance-s.travelled,GLACIER_TIMING.speed*span/1000);
 if(requested<=1e-8)return finishGlacierCharge(p,s);
 const from=p.x,dy=p.y;
 let actual=moveRakeLunge(p,s.dir*requested,platforms,width);
 const limit=p.x;
 const contacts=targets.filter(e=>eligible(e)&&!s.hit.has(e)&&(e.wx-from)*s.dir>=-profile.backReach&&Math.abs(e.y-dy)<=profile.height&&e.wx>=Math.min(from,limit)-profile.reach&&e.wx<=Math.max(from,limit)+profile.reach&&clearPath({x:from,y:dy},e)).sort((a,b)=>(a.wx-b.wx)*s.dir);
 for(const e of contacts){
  if(!glacierLocked(p))return finishGlacierCharge(p,s);
  if(!eligible(e))continue;
  if(profile.stopOnHit){const d=Math.max(0,Math.min(Math.abs(actual),(e.wx-from)*s.dir-profile.stopDistance));p.x=from+s.dir*d;actual=p.x-from;}
  s.hit.add(e);
  const hp=e.hp;hit(e,profile.damage??s.damage);if(e.hp<hp&&eligible(e))control(e,s.dir,profile);
  if(profile.stopOnHit)break;
 }
 s.elapsed+=span;s.travelled+=Math.abs(actual);p.vx=0;onMove(p,s);
 if(profile.stopOnHit&&s.hit.size||Math.abs(actual)+1e-7<requested||s.elapsed+1e-7>=GLACIER_TIMING.duration||s.travelled+1e-7>=GLACIER_TIMING.distance)return finishGlacierCharge(p,s);
 return true;
}
