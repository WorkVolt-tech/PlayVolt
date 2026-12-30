// Ghoul Rake: one bounded lunge, then three independently checked strikes.
// Explicit story and normalized duel balance; legacy duel SQL is not a caller yet.
export const GHOUL_RAKE_TIMING=Object.freeze({windup:100,interval:180,strikes:3,lifetime:850,lunge:65,stopDistance:25,reach:70,backReach:12});
export const GHOUL_RAKE_STORY=Object.freeze({height:60,healFraction:.2,ward:350});
export const GHOUL_RAKE_DUEL=Object.freeze({height:32,healFraction:.5,ward:0,damage:[6,6,5]});
export const rakeInterrupted=p=>p.dead||p.hp<=0||p.connected===false||p.stunT>0||p.frozen>0||p.staggerT>0||!!p.stonePose&&!p.stonePose.done;
export function rakeLungeDistance(p,targets,eligible=()=>true){
 if(p.rootT>0||p.rooted>0)return 0;
 const ahead=targets.filter(e=>eligible(e)&&(e.wx-p.x)*p.dir>=0&&Math.abs(e.wx-p.x)<=GHOUL_RAKE_TIMING.lunge+GHOUL_RAKE_TIMING.reach&&Math.abs(e.y-p.y)<60).sort((a,b)=>Math.abs(a.wx-p.x)-Math.abs(b.wx-p.x))[0];
 return p.dir*(ahead?Math.min(GHOUL_RAKE_TIMING.lunge,Math.max(0,Math.abs(ahead.wx-p.x)-GHOUL_RAKE_TIMING.stopDistance)):GHOUL_RAKE_TIMING.lunge);
}
// Body-sized horizontal sweep, no vertical teleport or passing through solid walls.
export function moveRakeLunge(p,dx,platforms,width){
 if(!Number.isFinite(dx)||!Number.isFinite(p.w)||!Number.isFinite(p.h))return 0;
 const start=p.x,half=p.w/2,top=p.y-p.h/2,bottom=p.y+p.h/2;
 let end=Math.max(half,Math.min(width-half,start+dx));
 for(const q of platforms){
  if(q.kind!=='solid'||q.off||q.spirit&&p.wraith||bottom<=q.y+1||top>=q.y+q.h)continue;
  if(dx>0&&start+half<=q.wx&&end+half>q.wx)end=Math.min(end,q.wx-half);
  if(dx<0&&start-half>=q.wx+q.w&&end-half<q.wx+q.w)end=Math.max(end,q.wx+q.w+half);
 }
 p.x=end;return end-start;
}
export function createGhoulRake(p,damage,targets,{eligible=()=>true,move=()=>{},profile=GHOUL_RAKE_STORY}={}){
 if(rakeInterrupted(p))return null;
 const dir=p.dir<0?-1:1;
 const state={dir,damage,elapsed:0,next:GHOUL_RAKE_TIMING.windup,strikes:0,done:false,epoch:p.ghoulRakeEpoch||0};
 move(rakeLungeDistance({...p,dir},targets,eligible));
 if(profile.ward)p.iframes=Math.max(p.iframes||0,profile.ward);
 return state;
}
export function stepGhoulRake(s,dt,p,targets,{eligible=e=>!e.dead&&!e.hidden&&e.hp>0,hit,heal=()=>{},onStrike=()=>{},profile=GHOUL_RAKE_STORY,clearPath=()=>true}){
 if(!Number.isFinite(dt)||dt<=0)throw Error('invalid rake step');
 if(s.done||rakeInterrupted(p)||(p.ghoulRakeEpoch||0)!==s.epoch){s.done=true;return false;}
 s.elapsed+=dt;
 if(s.elapsed>GHOUL_RAKE_TIMING.lifetime){s.done=true;return false;}
 if(s.elapsed+1e-7<s.next)return true;
 const damage=profile.damage?.[s.strikes]??s.damage;
 let removed=0;
 for(const e of targets){
  if(rakeInterrupted(p)||(p.ghoulRakeEpoch||0)!==s.epoch){s.done=true;return false;}
  const dx=(e.wx-p.x)*s.dir;
  if(!eligible(e)||dx< -GHOUL_RAKE_TIMING.backReach||dx>GHOUL_RAKE_TIMING.reach||Math.abs(e.y-p.y)>profile.height||!clearPath(p,e))continue;
  const before=Math.max(0,e.hp);hit(e,damage);
  removed+=Math.max(0,Math.min(before,before-Math.max(0,e.hp)));
 }
 if(!rakeInterrupted(p)&&removed>0)heal(Math.floor(removed*profile.healFraction));
 onStrike(p,s.dir,s.strikes,removed);
 s.strikes++;s.next=s.elapsed+GHOUL_RAKE_TIMING.interval;
 if(s.strikes>=GHOUL_RAKE_TIMING.strikes){s.done=true;return false;}
 return true;
}
